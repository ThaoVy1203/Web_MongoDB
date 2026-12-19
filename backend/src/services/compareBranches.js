import { ask } from "./assistantClient.js";
import { digest } from "./warrantyFeed.js";
import { nearby } from "./storeDirectory.js";
import ApiError from "../utils/apiError.js";

const cache=new Map();
export async function compareBranches(db,{provider,lat,lng,ids},call=ask) {
  const rows=await nearby(db,provider,{lat,lng});
  const choices=ids.map(id=>rows.find(r=>r._id===id));
  if(choices.length<2 || new Set(ids).size!==ids.length ||
     choices.some(r=>r?.result.sample!=="lowest_rating" || !r.result.count))
    throw new ApiError(409,"Cần ít nhất hai chi nhánh còn dữ liệu phản hồi 1–4 sao. Hãy tải lại danh sách.");
  const facts=choices.map(({verified:v,result:r},i)=>({
    id:i+1, km:+(111.32*Math.hypot(lat-v.lat,(lng-v.lng)*Math.cos(lat*Math.PI/180))).toFixed(2),
    rating:r.rating, votes:r.total, sampleCount:r.count, mentions:r.mentions,
    warrantyCount:r.warranty, warrantyStars:r.stars, warrantyTopics:r.topics,
    lowWarranty:(r.stars?.[0]||0)+(r.stars?.[1]||0)
  }));
  const key=digest(JSON.stringify([ids,facts]));
  const found=cache.get(key);
  if(found?.until>Date.now())return found.value;
  async function evaluate(){
    const response=await call("TEXT",JSON.stringify({
      task:'Tư vấn bằng tiếng Việt cho khách cần bảo hành. Chọn đúng một id. Trả JSON {"id":1,"reason":"hai câu so sánh lựa chọn với phương án khác","question":"một câu cụ thể cần hỏi trước khi đi"}. Viết tự nhiên, ngắn, gọi nơi được chọn là chi nhánh này. Không ghi số thứ tự, địa chỉ hay tên cửa hàng.',
      rules:'Cân bằng km đường thẳng, rating trên votes lượt, độ tin cậy và chủ đề trong nhận xét. Nêu rõ đánh đổi khi chọn xa hơn. mentions là số bình luận nhắc từng chủ đề trong mẫu lấy điểm thấp trước, không phải tỷ lệ khiếu nại. staff nhân viên, speed thời gian chờ, parts linh kiện, contact liên hệ, policy đổi trả, cost chi phí. Chỉ warrantyCount, warrantyStars (1 đến 5), warrantyTopics thuộc nhóm bảo hành hoặc đổi trả. Nêu ít nhất một chủ đề có dữ liệu tại điểm chọn, phân biệt phản hồi chung và bảo hành. Nếu ít dữ liệu hãy nói rõ. Không suy diễn hài lòng, thái độ, mức độ nhanh chậm, không khẳng định chất lượng, không dùng số liệu ngoài dữ liệu.',
      decision:"Không cộng điểm vì có nhiều phản hồi về bảo hành trong mẫu điểm thấp. lowWarranty là số phản hồi bảo hành 1–2 sao, chỉ là tín hiệu cần xác minh. Không có phản hồi không chứng minh tốt hay xấu. Khi điểm chung chênh tối đa 0,1 sao và các nơi đều có ít nhất 30 lượt, ưu tiên nơi gần nhất trừ khi có nhiều dấu hiệu bất lợi rõ ràng ở đó. Không chọn xa hơn chỉ vì nhiều lượt. Nếu các mẫu quá ít hãy dựa vào quãng đường và ghi rõ giới hạn.",
      style:"reason tối đa 55 từ, hai câu. Mở đầu bằng lợi thế cụ thể so với lựa chọn khác. Câu sau nêu điều cần kiểm tra từ phản hồi. Dùng từ điểm thay cho rating. Không liệt kê số liệu, không dùng dấu chấm phẩy, không lặp ý.",
      choices:facts
    }),[]);
    const index=response?.id-1;
    const valid=(s,max)=>typeof s==="string" && s.trim().length>8 && s.length<=max && !/https?:|[<>]/i.test(s);
    if(!Number.isInteger(index)|| !choices[index] || !valid(response.reason,680)||!valid(response.question,300))
      throw new ApiError(502,"AI chưa trả được so sánh hợp lệ. Vui lòng thử lại.");
    return {id:ids[index],reason:response.reason,question:response.question};
  }
  if(cache.size>=150)cache.delete(cache.keys().next().value);
  const value=evaluate().catch(err=>{cache.delete(key);throw err;});
  cache.set(key,{value,until:Date.now()+3600000});
  return value;
}
