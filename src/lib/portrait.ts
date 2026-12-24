import sharp from "sharp";

export async function portrait(bytes: Buffer, type: string) {
  if (!["image/jpeg","image/webp","image/png"].includes(type) || !bytes.length || bytes.length>2097152)
    throw new Error("Unsupported upload");
  const image = sharp(bytes, {limitInputPixels: 16000000, failOn:"warning"});
  const info = await image.metadata();
  if ("image/"+info.format !== type || (info.pages ?? 1)>1) throw new Error("Invalid photo");
  // Decoding, rotating then re-encoding strips EXIF (including GPS).
  return image.rotate().resize(768,768,{fit:"cover",withoutEnlargement:true}).webp({quality:85}).toBuffer();
}
