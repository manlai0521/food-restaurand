const MAX_SIDE = 1600;
const SMALL_ENOUGH = 1024 * 1024;

// Утасны том зургийг илгээхийн өмнө багасгана. Хөтөч дэмжихгүй, эсвэл багасгаад хэмнэлтгүй бол анхны файлыг буцаана.
export default async function shrinkImage(file) {
  if (typeof createImageBitmap !== "function") return file;
  const bitmap = await createImageBitmap(file); // зураг эвдэрсэн бол алдаа шиднэ
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= SMALL_ENOUGH) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // JPEG тунгалаг дэвсгэрийг хар болгодог тул бусад төрлийг WebP болгоно.
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
  const smaller = await new Promise((resolve) => { canvas.toBlob(resolve, type, 0.85); });
  return smaller && smaller.size < file.size ? smaller : file;
}
