import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isFromAlexa } from "@/lib/alexa-verify";
import { handleAlexa, type AlexaRequest } from "@/lib/alexa";

/** The Alexa skill's endpoint. Every request is checked as really coming from Amazon first. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  let body: AlexaRequest;
  try {
    body = JSON.parse(raw);
  } catch {
    return new NextResponse("Bad request", { status: 400 });
  }
  if (!(await isFromAlexa(raw, req.headers, body.request?.timestamp))) {
    return new NextResponse("Not from Alexa", { status: 400 });
  }
  const skillId = process.env.ALEXA_SKILL_ID;
  if (skillId && body.context?.System?.application?.applicationId !== skillId) {
    return new NextResponse("Wrong skill", { status: 400 });
  }
  try {
    return NextResponse.json(await handleAlexa(createAdminClient(), body));
  } catch (e) {
    console.error("Alexa request failed", e);
    return NextResponse.json({
      version: "1.0",
      response: { outputSpeech: { type: "PlainText", text: "Sorry, something went wrong. Please try again." }, shouldEndSession: true },
    });
  }
}
