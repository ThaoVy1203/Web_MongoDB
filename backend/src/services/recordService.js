import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import ApiError from "../utils/apiError.js";
import { addMonthsSafe, decorateRecord } from "../utils/formatters.js";
import { WarrantyRecord } from "../models/warrantyRecordModel.js";

function owner(user) {
  if (!user?.customerCode || user.role !== "customer") {
    throw new ApiError(StatusCodes.FORBIDDEN, "Tài khoản chưa có mã khách hàng hợp lệ.");
  }
  return { customerCode: user.customerCode };
}

const stripDigits = (str = "") => String(str).replace(/\D/g, "");

const findRawRecordByIdOrCode = async (idOrCode, user) => {
  const q = String(idOrCode || "").trim();
  if (!q) return null;
  if (mongoose.Types.ObjectId.isValid(q)) {
    const byId = await WarrantyRecord.findOne({ _id: q, ...owner(user) });
    if (byId) return byId;
  }
  const upper = q.toUpperCase();
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return WarrantyRecord.findOne({
    ...owner(user),
    $or: [{ wbCode: upper }, { serialNumber: upper }, { imei: new RegExp(`^${escaped}$`, "i") }],
  });
};

const generateUniqueWbCode = async (preferred = "") => {
  const clean = String(preferred || "").trim().toUpperCase();
  if (clean) return clean;
  const year = new Date().getFullYear();
  for (let i = 0; i < 6; i += 1) {
    const code = `WB-${year}-${Math.floor(1000 + Math.random() * 8999)}`;
    const exists = await WarrantyRecord.exists({ wbCode: code });
    if (!exists) return code;
  }
  return `WB-${year}-${Date.now().toString().slice(-5)}`;
};

const listRecords = async ({ status = "all", q = "" }, user) => {
  const docs = await WarrantyRecord.find(owner(user)).sort({ createdAt: -1 });
  const scoped = docs.map(decorateRecord);

  const counts = {
    all: scoped.length,
    active: scoped.filter((r) => r.computedStatus === "active").length,
    expiring: scoped.filter((r) => r.computedStatus === "expiring").length,
    expired: scoped.filter((r) => r.computedStatus === "expired").length,
    rejected: scoped.filter((r) => r.computedStatus === "rejected").length,
  };

  let filtered = [...scoped];
  if (status && status !== "all") {
    filtered = filtered.filter((r) => r.computedStatus === status);
  }
  if (typeof q === "string" && q.trim()) {
    const keyword = q.trim().toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.wbCode.toLowerCase().includes(keyword) ||
        r.serialNumber.toLowerCase().includes(keyword) ||
        r.productName.toLowerCase().includes(keyword) ||
        r.customerName.toLowerCase().includes(keyword) ||
        (r.customerPhone || "").toLowerCase().includes(keyword)
    );
  }

  return { records: filtered, counts };
};

const getRecordDetail = async (idOrCode, user) => {
  const doc = await findRawRecordByIdOrCode(idOrCode, user);
  if (!doc) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Không tìm thấy hồ sơ chứng nhận bảo hành.");
  }
  return decorateRecord(doc);
};

const lookupDevice = async (rawQuery, user) => {
  const query = String(rawQuery || "").trim();
  if (!query) {
    return null;
  }

  const upper = query.toUpperCase();
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let recordDoc = await WarrantyRecord.findOne({
    ...owner(user),
    $or: [{ serialNumber: upper }, { wbCode: upper }, { imei: new RegExp(`^${escaped}$`, "i") }],
  });

  // Hỗ trợ tra cứu bằng SĐT khách hàng (>= 9 chữ số)
  const digits = stripDigits(query);
  if (!recordDoc && digits.length >= 9) {
    const allRecs = await WarrantyRecord.find(owner(user)).sort({ createdAt: -1 });
    recordDoc = allRecs.find((r) => stripDigits(r.customerPhone) === digits) || null;
  }

  return decorateRecord(recordDoc);
};

const batchCheckSerials = async (serialsInput, user) => {
  const rawList = Array.isArray(serialsInput)
    ? serialsInput
    : String(serialsInput || "").split(/[\n,;]+/);

  const list = rawList
    .map((s) => (typeof s === "string" ? s.trim() : ""))
    .filter(Boolean);

  const results = [];
  for (const item of list.slice(0, 40)) {
    const found = await lookupDevice(item, user);
    results.push({
      query: item.toUpperCase(),
      found: Boolean(found),
      wbCode: found ? found.wbCode : "—",
      serialNumber: found ? found.serialNumber : item.toUpperCase(),
      productName: found ? found.productName : "Chưa đăng ký trong kho chứng từ",
      customerName: found ? found.customerName : "—",
      computedStatus: found ? found.computedStatus : "not_found",
      daysRemaining: found ? found.daysRemaining : null,
      endDate: found ? found.endDate : null,
    });
  }
  return results;
};

const createRecord = async (payload, currentUser) => {
  const serialUpper = payload.serialNumber.trim().toUpperCase();
  const existing = await WarrantyRecord.findOne({ serialNumber: serialUpper });
  if (existing) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      `Số Serial ${serialUpper} đã được cấp giấy chứng nhận.`
    );
  }

  const parsedP = payload.purchaseDate ? new Date(payload.purchaseDate) : new Date();
  if (Number.isNaN(parsedP.getTime())) {
    throw new ApiError(StatusCodes.BAD_REQUEST, "Ngày mua / kích hoạt không hợp lệ.");
  }

  const months = Number(payload.periodMonths) || 12;
  const endDate = addMonthsSafe(parsedP, months);
  const wbCode = await generateUniqueWbCode(payload.wbCode);

  const categoryImages = {
    "Điện thoại": "https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=800&q=80",
    "Màn hình": "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80",
    "Thiết bị âm thanh": "https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?auto=format&fit=crop&w=800&q=80",
    "Laptop/Máy tính": "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=800&q=80",
  };

  const doc = await WarrantyRecord.create({
    wbCode,
    serialNumber: serialUpper,
    imei: payload.imei || "",
    modelCode: payload.modelCode || "",
    productSku: payload.productSku || "",
    productName: payload.productName,
    category: payload.category || "Laptop/Máy tính",
    categoryTag: (payload.category || "CHỨNG NHẬN CHÍNH HÃNG").toUpperCase(),
    origin: payload.origin || "Chính hãng VN",
    ...owner(currentUser),
    customerName: payload.customerName || currentUser.fullname || "Khách hàng Thành viên",
    customerPhone: payload.customerPhone || currentUser.phone || "",
    customerEmail: currentUser.email,
    customerAddress: payload.customerAddress || "",
    warrantyProvider: payload.warrantyProvider,
    purchaseDate: parsedP,
    activatedAt: new Date(),
    endDate,
    periodMonths: months,
    packageName: payload.packageName || `Bảo hành ${months} tháng`,
    packageDesc:
      payload.packageDesc ||
      "Điều kiện tiếp nhận theo giấy bảo hành gốc.",
    purchasePlace: payload.purchasePlace || "",
    commitText: "Kiểm tra điều kiện tiếp nhận trên giấy bảo hành gốc.",
    exclusionText: "",
    activationChannel: payload.activationChannel || "WEB",
    notes: payload.notes || "",
    image:
      payload.image ||
      categoryImages[payload.category] ||
      "https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=800&q=80",
    benefits: [],
  });

  return decorateRecord(doc);
};

const renewRecord = async (idOrCode, { months = 12, note = "" }, user) => {
  const doc = await findRawRecordByIdOrCode(idOrCode, user);
  if (!doc) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Không tìm thấy hồ sơ bảo hành cần gia hạn.");
  }
  if (doc.statusOverride === "rejected") {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Chứng nhận đã bị thu hồi hiệu lực, không thể gia hạn. Vui lòng khôi phục trước."
    );
  }

  const addedMonths = Number(months) || 12;
  const baseDate = doc.endDate && new Date(doc.endDate) > new Date() ? new Date(doc.endDate) : new Date();
  const newEndDate = addMonthsSafe(baseDate, addedMonths);

  doc.renewalHistory.push({
    addedMonths,
    previousEndDate: doc.endDate,
    newEndDate,
    renewedAt: new Date(),
    note: note || `Gia hạn gói bảo vệ mở rộng thêm ${addedMonths} tháng`,
  });
  doc.endDate = newEndDate;
  doc.periodMonths = (doc.periodMonths || 12) + addedMonths;

  await doc.save();
  return decorateRecord(doc);
};

const updateRecord = async (idOrCode, updates, user) => {
  const doc = await findRawRecordByIdOrCode(idOrCode, user);
  if (!doc) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Không tìm thấy hồ sơ bảo hành.");
  }
  doc.warrantyProvider = updates.warrantyProvider;
  await doc.save();
  return decorateRecord(doc);
};

const deleteRecord = async (idOrCode, user) => {
  const doc = await findRawRecordByIdOrCode(idOrCode, user);
  if (!doc) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Không tìm thấy hồ sơ bảo hành.");
  }
  await WarrantyRecord.deleteOne({ _id: doc._id, ...owner(user) });
  return { deleted: true };
};

export const recordService = {
  listRecords,
  getRecordDetail,
  lookupDevice,
  batchCheckSerials,
  createRecord,
  renewRecord,
  updateRecord,
  deleteRecord,
};
