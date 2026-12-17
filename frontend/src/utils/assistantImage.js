// Reserve space for base64 expansion, instructions and user text under 4 MB.
export async function readAssistantImage(file, count = 1) {
  const budget = 2_800_000 / count;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024)
    throw Error("Chọn ảnh JPEG, PNG hoặc WebP tối đa 12 MB.");
  if (file.size <= budget) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(Error("Không đọc được ảnh."));
      reader.readAsDataURL(file);
    });
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw Error("Không đọc được ảnh. Vui lòng chọn ảnh khác.");
  try {
    const canvas = document.createElement("canvas");
    for (const edge of [2400, 1800, 1280, 960]) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", 0.9);
      if (url.startsWith("data:image/jpeg;") && url.length <= budget * 4 / 3) return url;
    }
    throw Error("Ảnh vẫn quá lớn. Hãy cắt bớt phần nền và thử lại.");
  } finally {
    bitmap.close();
  }
}
