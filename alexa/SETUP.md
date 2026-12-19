# Alexa skill setup ("Alexa, ask Get Groceries to add milk")

The skill's code lives in the app (`/api/alexa`, `/alexa/link`, `/api/oauth/token`). These steps
create the skill in Amazon's console and connect the two. Stage 1 keeps the skill in **development**,
which works on Echo devices signed in to the developer account's Amazon login, with no review.

## 1. Make up a client id and secret
Two values that only Amazon and the app know:
- **Client ID**: e.g. `groceries-alexa`
- **Client secret**: a long random password (use your password manager's generator, 40+ characters).

## 2. Vercel → Settings → Environment Variables (Production)
- `ALEXA_CLIENT_ID` = the client ID
- `ALEXA_CLIENT_SECRET` = the client secret (mark **Sensitive**)
- `ALEXA_SKILL_ID` = the skill ID from step 3 (`amzn1.ask.skill....`), added once you have it
Redeploy afterwards.

## 3. Create the skill (developer.amazon.com → Alexa → Alexa Skills Kit → Console)
1. **Create Skill**: name `Get Groceries`, locale **English (US)**, type **Other** → **Custom** model,
   hosting **Provision your own**, template **Start from Scratch**.
2. **Build → Interaction Model → JSON Editor**: paste the whole of `alexa/interaction-model.json`,
   **Save**, then **Build skill**.
3. **Build → Endpoint**: **HTTPS**, Default Region:
   `https://www.groceries.cooking/api/alexa`
   SSL certificate type: *My development endpoint has a certificate from a trusted certificate authority*. Save.
4. **Build → Account Linking**: turn on *Do you allow users to create an account or link to an existing account with you?*
   - Authorization Grant Type: **Auth Code Grant**
   - Web Authorization URI: `https://www.groceries.cooking/alexa/link`
   - Access Token URI: `https://www.groceries.cooking/api/oauth/token`
   - Your Client ID / Your Secret: the values from step 1
   - Your Authentication Scheme: **HTTP Basic (Recommended)**
   - Scope: add `groceries`
   - Save.
5. Copy the **Skill ID** (shown under the skill name / in "Copy Skill ID") into Vercel as `ALEXA_SKILL_ID`, redeploy.

## 4. Test it
1. **Test** tab: switch "Skill testing is enabled in" to **Development**.
2. Alexa app on your phone → More → Skills & Games → Your Skills → **Dev** → Get Groceries →
   **Enable** → sign in → **Allow**.
3. Say: "Alexa, ask Get Groceries to add milk and eggs", "Alexa, ask Get Groceries what's on my list",
   or "Alexa, open Get Groceries" then "add bananas".

Everyone in your household can link with their own login, on Echos signed in to your Amazon account.
To unlink: Home → Account → Unlink (or disable the skill in the Alexa app).

## Stage 2 (later): publish for everyone
Distribution tab: description, example phrases, 108px and 512px icons (`public/icons/gc-512.png`),
privacy policy `https://www.groceries.cooking/privacy`, terms `https://www.groceries.cooking/terms`,
and a test account for Amazon's reviewers. Then **Certification → Submit**.
