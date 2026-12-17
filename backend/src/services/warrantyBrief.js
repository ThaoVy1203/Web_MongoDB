import { ask } from "./assistantClient.js";
import { digest,day } from "./warrantyFeed.js";

export function evidence(rows) {
  const topics = {}, channels = {};
  const sentiment = {positive:0,negative:0,neutral:0};
  for (const row of rows) {
    const key = row.topic || row.subject || "other";
    topics[key] = (topics[key] || 0) + 1;
    const channel = ["VOZ","Facebook"].includes(row.channel) ? row.channel : "other";
    channels[channel] = (channels[channel] || 0) + 1;
    if (Object.hasOwn(sentiment,row.label)) sentiment[row.label]++;
  }
  return { count:rows.length, channels, topics, sentiment };
}

export function briefId(facts,branch) {
  return digest(JSON.stringify([Boolean(branch),facts.count,...[facts.channels,facts.topics,facts.sentiment].map(x=>Object.entries(x).sort())]));
}

export async function writeBrief(facts,branch,call=ask) {
  const {positive,negative,neutral} = facts.sentiment;
  const canAssess = Boolean(branch) && positive+negative+neutral>=5;
  const data = await call("TEXT",JSON.stringify({
    task:'Viết cho khách sắp đi bảo hành. Trả JSON {"summary":"1 đến 2 câu nhận xét ngắn bằng tiếng Việt về những chủ đề được nhắc tới","questions":["câu hỏi cụ thể nên hỏi cửa hàng trước khi đi?","câu hỏi thứ hai?"]}. Dữ liệu tổng hợp đã lọc theo từ khóa, không đại diện tất cả khách hàng. Không bịa chi phí, nguyên nhân, xác suất, trích dẫn hay địa chỉ. Không dùng số, phần trăm hoặc cho điểm. Không nói rằng đã đọc bình luận. Diễn đạt tự nhiên. exchange là đổi trả, warranty là bảo hành, speed là thời gian xử lý, parts là linh kiện, policy là chính sách, staff là nhân viên.',
    scope:branch?"Riêng chi nhánh":"Toàn chuỗi, không suy diễn cho chi nhánh.",
    rule:facts.sample==="lowest_rating" ? "Mẫu chủ động chọn điểm thấp từ một đến bốn sao. Chỉ nói chủ đề nào cần kiểm tra, không kết luận tốt xấu hay suy ra tần suất chung. Một bài có thể có nhiều chủ đề. cost là chi phí, contact là khó liên hệ. Không coi tất cả là phản ánh về bảo hành." :
      canAssess?"Có thể nhận xét xu hướng cảm xúc chỉ dựa vào sentiment đã phân loại.":"Chỉ nhận xét chủ đề, không kết luận chất lượng, tốt xấu hoặc thái độ. Tiêu đề không phải đánh giá trực tiếp.",
    facts
  }),[]);
  const valid = (s,max)=>typeof s==="string" && s.trim().length>=10 && s.length<=max && !/https?:|[<>%]|\d/.test(s);
  const questions = Array.isArray(data?.questions) ? [...new Set(data.questions.filter(s=>valid(s,220)))].slice(0,2) : [];
  if(!valid(data?.summary,420) || questions.length!==2) throw Error("Invalid AI briefing");
  return {summary:data.summary,questions};
}

// Precompute summaries outside the request path. Only counts leave the server.
export async function refreshBriefs(db,call=ask) {
  if (process.env.WARRANTY_BRIEFS==="off") return 0;
  const cache=db.collection("warrantyBriefs");
  await cache.createIndex({expiresAt:1},{expireAfterSeconds:0});
  const posts=db.collection("warrantySignals");
  const filter={published:{$gte:new Date(Date.now()-365*day)},label:{$ne:"skip"}};
  const groups=await posts.aggregate([{$match:filter},{$group:{_id:{brand:"$brand",branch:"$branch"},last:{$max:"$published"}}},
    {$sort:{last:-1}},{$limit:100}]).toArray();
  const busy=new Set((await cache.find({retryAt:{$gt:new Date()}},{projection:{_id:1}}).toArray()).map(d=>d._id));
  let calls=0, written=0;
  for (const {_id:{brand,branch}} of groups) {
    const rows=await posts.find({...filter,brand,branch},{projection:{channel:1,subject:1,topic:1,label:1}})
      .sort({published:-1}).limit(100).toArray();
    if (!rows.length) continue;
    const facts=evidence(rows), _id=briefId(facts,branch);
    if (busy.has(_id)) continue;
    busy.add(_id);
    const now=Date.now();
    try {
      await cache.findOneAndUpdate({_id,retryAt:{$lte:new Date(now)}},
        {$set:{retryAt:new Date(now+3600000),expiresAt:new Date(now+7*day)}},{upsert:true});
    } catch (err) {
      if(err.code===11000) continue;
      throw err;
    }
    calls++;
    try {
      const brief=await writeBrief(facts,branch,call);
      await cache.updateOne({_id},{$set:{brief,retryAt:new Date(now+7*day),createdAt:new Date(now)}});
      written++;
    } catch (err) {
      console.warn("[warranty] AI summary unavailable",err.statusCode || err.name);
      if (err.statusCode) break;
    }
    if (calls>=8) break;
  }
  return written;
}
