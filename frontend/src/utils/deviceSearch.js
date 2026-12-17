function normalize(value) {
  return String(value ?? "").toLowerCase().normalize("NFD")
    .replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function deviceFilter(query) {
  const words = normalize(query).split(" ");
  if (!query.trim()) return () => true;
  if (!words[0]) return () => false;
  return r => {
    const fields = [r.productName, r.warrantyProvider, r.category, r.serialNumber,
      r.wbCode, r.imei, r.customerPhone, r.customerName]
      .map(value => normalize(value).replaceAll(" ", ""));
    return words.every(word => fields.some(field => field.includes(word)));
  };
}

export function uniqueDevice(matches, query) {
  if (matches.length === 1) return matches[0];
  const key = query.trim().toUpperCase();
  const exact = matches.filter(r => [r.serialNumber, r.wbCode, r.imei]
    .some(value => value && value.toUpperCase() === key));
  return exact.length === 1 ? exact[0] : null;
}
