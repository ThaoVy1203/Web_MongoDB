import express from "express";
import Joi from "joi";
import { authMiddleware, authorize } from "../../middlewares/authMiddleware.js";
import { recordService } from "../../services/recordService.js";
import ApiError from "../../utils/apiError.js";

export const assistantRouter = express.Router();
assistantRouter.use(authMiddleware, authorize("customer"));
const active = new Set();
const image = Joi.string().max(4300000).pattern(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/);
const text = Joi.string().trim().max(4000).allow("").default("");
export const extractSchema = Joi.object({ image: image.required() });
export const prepareSchema = Joi.object({
  recordId: Joi.string().max(100).required(), description: Joi.string().trim().min(10).max(4000).required(),
  started: text, steps: text, tried: text, answers: text,
  images: Joi.array().items(image).max(2).default([]), ai: Joi.boolean().default(false)
});
export { provider } from "../../services/assistantClient.js";
import { ask } from "../../services/assistantClient.js";
export const fieldsSchema = Joi.object({
  productName:Joi.string().max(200).allow(""),serialNumber:Joi.string().max(120).allow(""),
  purchaseDate:Joi.string().isoDate().allow(""),periodMonths:Joi.number().valid(12,24,36),
  warrantyProvider:Joi.string().max(120).allow(""),customerName:Joi.string().max(150).allow(""),
  customerPhone:Joi.string().max(40).allow("")
});
async function run(req,res,next,schema,fn) {
  if(active.has(req.user.userId)) return next(new ApiError(429,"Một yêu cầu đang xử lý. Hãy chờ kết quả."));
  try {
    const body=await schema.validateAsync(req.body,{stripUnknown:true});
    active.add(req.user.userId);
    res.json({data:await fn(body)});
  } catch(e){next(e.isJoi?new ApiError(400,"Kiểm tra nội dung. Ảnh JPEG, PNG hoặc WebP tối đa 3 MB, mô tả tối thiểu 10 ký tự."):e);}
  finally{active.delete(req.user.userId);}
}
assistantRouter.post("/extract",(req,res,next)=>run(req,res,next,extractSchema,async body=>{
  const data=await ask("VISION",'Đọc phiếu bảo hành hoặc hóa đơn. Trả JSON {"fields":{"productName":"","serialNumber":"","purchaseDate":"YYYY-MM-DD","periodMonths":12,"warrantyProvider":"","customerName":"","customerPhone":""},"review":["mục cần xác minh"]}. Chỉ xuất periodMonths nếu ghi rõ 12,24 hoặc 36. Bỏ trường không đọc được. Phân biệt nơi bán và nơi tiếp nhận bảo hành. Không coi thời hạn mặc định là dữ liệu đã đọc.',[body.image]);
  const fields=await fieldsSchema.validateAsync(data.fields || {},{stripUnknown:true});
  if(fields.purchaseDate) fields.purchaseDate=fields.purchaseDate.slice(0,10);
  return {fields,review:Array.isArray(data.review)?data.review.filter(x=>typeof x==="string").slice(0,12).map(x=>x.slice(0,300)):[]};
}));
assistantRouter.post("/prepare",(req,res,next)=>run(req,res,next,prepareSchema,async body=>{
  const record=await recordService.getRecordDetail(body.recordId,req.user);
  const details={productName:record.productName,serialNumber:record.serialNumber,warrantyProvider:record.warrantyProvider,endDate:record.endDate};
  if(!body.ai) return {record:details};
  const data=await ask(body.images.length ? "VISION" : "TEXT",JSON.stringify({task:'Viết bản tóm tắt lỗi để mang bảo hành. Trả {"summary":"tóm tắt từ mô tả đã cung cấp","questions":["tối đa 3 câu hỏi còn thiếu"]}. Không đưa hướng dẫn tháo máy hay tự sửa điện.',device:details,description:body.description,started:body.started,steps:body.steps,tried:body.tried,answers:body.answers}),body.images);
  return {record:details,summary:typeof data.summary==="string"?data.summary.slice(0,5000):"",questions:Array.isArray(data.questions)?data.questions.filter(x=>typeof x==="string").slice(0,3).map(x=>x.slice(0,300)):[]};
}));
