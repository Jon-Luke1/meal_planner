import { createClient } from "@/lib/supabase/client";

export const RECIPE_IMAGES_BUCKET = "recipe-images";

/**
 * Shrinks a photo from the camera or library to at most 1600px on the long side, as JPEG.
 * Keeps uploads small (a few hundred KB) and turns iPhone HEIC photos into a format every
 * browser shows.
 */
async function shrink(file: File, max = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That file isn’t a photo this browser can read.");
  });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn’t prepare the photo."))), "image/jpeg", 0.82),
  );
}

/** Uploads a recipe photo into the household's folder and returns its public URL. */
export async function uploadRecipePhoto(file: File, householdId: string): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo.");
  const blob = await shrink(file);
  const path = `${householdId}/${crypto.randomUUID()}.jpg`;
  try {
    const storage = createClient().storage.from(RECIPE_IMAGES_BUCKET);
    const { error } = await storage.upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (error) throw error;
    return storage.getPublicUrl(path).data.publicUrl;
  } catch (e) {
    console.error("Recipe photo upload failed", e);
    throw new Error("Couldn’t upload the photo. Check your connection and try again.");
  }
}
