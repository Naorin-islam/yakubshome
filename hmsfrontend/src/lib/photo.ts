/**
 * Shrinks a photo in the browser. This makes pages load faster and drops the
 * hidden camera data (such as GPS location). `square` crops to the middle.
 */
export async function preparePhoto(
  file: File,
  { maxSide, square = false }: { maxSide: number; square?: boolean }
): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This photo format cannot be opened here. Use JPG, PNG or WebP.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const width = square ? side : bitmap.width;
  const height = square ? side : bitmap.height;
  const scale = Math.min(1, maxSide / Math.max(width, height));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot prepare the photo.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    bitmap,
    (bitmap.width - width) / 2,
    (bitmap.height - height) / 2,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height
  );
  bitmap.close();

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("This browser cannot prepare the photo.");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
