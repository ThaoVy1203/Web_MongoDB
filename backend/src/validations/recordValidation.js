import Joi from "joi";
import { StatusCodes } from "http-status-codes";
import ApiError from "../utils/apiError.js";

const validate = (schema) => async (req, _res, next) => {
  try {
    req.body = await schema.validateAsync(req.body || {}, { abortEarly: false, stripUnknown: true });
    return next();
  } catch (error) {
    const message = error.details?.map((d) => d.message).join(", ") || error.message;
    return next(new ApiError(StatusCodes.BAD_REQUEST, message));
  }
};

const provider = Joi.string().trim().min(2).max(120).pattern(/[\p{L}\p{N}]/u).messages({
  "string.base": "Tên đơn vị bảo hành không hợp lệ.",
  "string.empty": "Vui lòng nhập đơn vị bảo hành.",
  "string.min": "Tên đơn vị bảo hành cần ít nhất 2 ký tự.",
  "string.max": "Tên đơn vị bảo hành tối đa 120 ký tự.",
  "string.pattern.base": "Tên đơn vị bảo hành cần có chữ hoặc số.",
  "any.required": "Vui lòng nhập đơn vị bảo hành.",
});

const createRecordSchema = Joi.object({
  warrantyProvider: provider.required(),
  wbCode: Joi.string().trim().allow("").optional(),
  serialNumber: Joi.string().trim().min(3).required().messages({
    "string.min": "Số Serial/IMEI cần tối thiểu 3 ký tự.",
    "any.required": "Vui lòng nhập Số Serial/IMEI.",
  }),
  imei: Joi.string().trim().allow("").optional(),
  modelCode: Joi.string().trim().allow("").optional(),
  productSku: Joi.string().trim().allow("").optional(),
  productName: Joi.string().trim().min(2).required().messages({
    "string.min": "Tên thiết bị cần tối thiểu 2 ký tự.",
    "any.required": "Vui lòng nhập tên thiết bị.",
  }),
  category: Joi.string().trim().allow("").optional(),
  origin: Joi.string().trim().allow("").optional(),
  customerCode: Joi.string().trim().allow("").optional(),
  customerName: Joi.string().trim().allow("").optional(),
  customerPhone: Joi.string().trim().allow("").optional(),
  customerEmail: Joi.string().trim().allow("").optional(),
  customerAddress: Joi.string().trim().allow("").optional(),
  purchaseDate: Joi.date().iso().allow("", null).optional().messages({
    "date.format": "Ngày mua/kích hoạt không đúng định dạng ngày.",
  }),
  periodMonths: Joi.number().integer().min(1).max(120).default(12),
  packageName: Joi.string().trim().allow("").optional(),
  packageDesc: Joi.string().trim().allow("").optional(),
  purchasePlace: Joi.string().trim().allow("").optional(),
  activationChannel: Joi.string().valid("QR", "API", "WEB", "ADMIN").default("WEB"),
  notes: Joi.string().trim().allow("").optional(),
  image: Joi.string().trim().allow("").optional(),
});

const renewSchema = Joi.object({
  months: Joi.number().integer().min(1).max(60).default(12),
  note: Joi.string().trim().allow("").optional(),
});

const batchCheckSchema = Joi.object({
  serials: Joi.alternatives()
    .try(Joi.string().allow(""), Joi.array().items(Joi.string().allow("")))
    .required()
    .messages({
      "any.required": "Vui lòng nhập danh sách mã Serial cần kiểm tra.",
    }),
});

export const recordValidation = {
  create: validate(createRecordSchema),
  update: validate(Joi.object({ warrantyProvider: provider }).unknown(true)),
  renew: validate(renewSchema),
  batchCheck: validate(batchCheckSchema),
};
