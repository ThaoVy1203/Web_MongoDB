import { useEffect, useState } from "react";
import { ArrowUpRight, Sparkles, Star } from "lucide-react";
import { apiClient } from "../api/client";

export function BranchReviews({store,provider,onReview}) {
  const {id,street,city,lat,lng}=store;
  const [request,setRequest]=useState(0);
  const [data,setData]=useState();
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(true);
  useEffect(()=>{
    if (!street || !city) return;
    const controller=new AbortController();
    let timer;
    async function load(cacheOnly,attempt=0) {
      try {
        const response=await apiClient.post("/warranty/branch-reviews",{
          id,street,city,lat,lng,provider,cacheOnly
        },{signal:controller.signal,timeout:42000});
        if (controller.signal.aborted) return;
        const result=response.data.data;
        setData(result);
        if (result?.matched && !result.pending) onReview?.(id,result);
        if (result?.pending && attempt<13) timer=setTimeout(()=>load(true,attempt+1),5000);
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    load(!request);
    return ()=>{controller.abort();clearTimeout(timer);};
  },[id,street,city,lat,lng,provider,request,onReview]);

  if (!street || !city) return <small>Bản đồ thiếu số nhà, đường hoặc thành phố. Hãy kiểm tra địa chỉ trên Google Maps.</small>;
  if (!data) return <div className="branch-review">
    <strong>Google Maps · {street}</strong>
    {error && <p role="alert">{error}</p>}
    <button className="branch-fetch" disabled={busy} onClick={()=>{setError("");setBusy(true);setRequest(n=>n+1);}}>
      <Star size={16}/>{busy ? (request ? "Đang đối chiếu và tải đánh giá…" : "Đang kiểm tra dữ liệu…") : "Xem phản hồi 1–4 sao"}
    </button>
    <small>Chỉ lấy đánh giá khi xác định được đúng chi nhánh.</small>
  </div>;
  if (!data.matched) return <small>Chưa xác định được duy nhất một địa điểm khớp địa chỉ này trên Google Maps. Chưa lấy đánh giá.</small>;
  return <ReviewSummary data={data}/>;
}

const themes={parts:"Linh kiện",speed:"Thời gian chờ",staff:"Nhân viên",policy:"Chính sách và đổi trả",cost:"Chi phí",contact:"Khó liên hệ"};

export function ReviewSummary({data:initial,verifiedId,onRefresh,storeId}) {
  const [updated,setUpdated]=useState();
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const data=updated || initial;
  const low=data.sample==="lowest_rating";
  async function refresh() {
    setError("");
    setBusy(true);
    try {
      const response=await apiClient.post("/warranty/verified-reviews",{id:verifiedId},{timeout:22000});
      setUpdated(response.data.data);
      if(response.data.data) onRefresh?.(storeId,response.data.data);
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  useEffect(()=>{
    if(!updated?.pending || !verifiedId || Date.now()-Date.parse(updated.updatedAt)>70000) return;
    const timer=setTimeout(async()=>{
      try {
        const response=await apiClient.post("/warranty/verified-reviews",{id:verifiedId,cacheOnly:true});
        setUpdated(response.data.data);
      if(response.data.data) onRefresh?.(storeId,response.data.data);
      } catch {setUpdated({...updated,pending:false});}
    },5000);
    return ()=>clearTimeout(timer);
  },[updated,verifiedId,onRefresh,storeId]);
  const [one,two,three,four,five]=data.stars || [];
  return <article className="branch-review">
    <strong>Google Maps · {data.name}</strong>
    <small>{data.address}</small>
    {data.rating!=null && <div className="branch-score">
      <strong>{data.rating}</strong>
      <span><b><Star size={15} fill="currentColor"/>Điểm Google Maps</b>
        {Number.isInteger(data.total) && data.total.toLocaleString("vi-VN")+" lượt đánh giá chung"}
      </span>
    </div>}
    {low ? <>
      <strong>Phản hồi 1–4 sao · {data.count}/{data.scanned} bài có nội dung phù hợp</strong>
      <small>Lấy điểm thấp nhất trước. Mẫu này không đại diện cho toàn bộ khách hàng.</small>
      <div className="review-themes">
        {Object.entries(data.mentions).sort((a,b)=>b[1]-a[1]).map(([key,n])=>
          <div key={key}><span>{themes[key]}</span><span aria-hidden="true"><i style={{width:100*n/Math.max(1,data.count)+"%"}}/></span><b>{n} bài</b></div>)}
      </div>
      <p>{data.warranty} bài nhắc đến bảo hành hoặc đổi trả. Một bài có thể nhắc nhiều chủ đề.</p>
    </> : <>
      {data.sample!=="directory" && <p>Mẫu cũ · {data.warranty}/{data.count} đánh giá gần nhất nhắc đến bảo hành hoặc đổi trả.</p>}
      {verifiedId && <button className="branch-fetch" disabled={busy} onClick={refresh}>
        {busy ? "Đang tải…" : "Xem phản hồi 1–4 sao · 1 lượt"}
      </button>}
      {error && <small role="alert">{error}</small>}
    </>}
    {!!data.warranty && <div className="signal-counts">
      <span>{low?"4":"4–5"} sao · {four+five}</span><span>3 sao · {three}</span><span>1–2 sao · {one+two}</span>
    </div>}
    {data.brief && <div className="branch-brief">
      <b><Sparkles size={17}/>AI tổng hợp</b>
      <p>{data.brief.summary}</p>
      <details><summary>Gợi ý câu hỏi cho chi nhánh</summary>
        <ol>{data.brief.questions.map(q=><li key={q}>{q}</li>)}</ol>
      </details>
    </div>}
    {data.pending && Date.now()-Date.parse(data.updatedAt)<70000 && <small>Đang tổng hợp chủ đề bằng AI…</small>}
    <a href={data.url} target="_blank" rel="noreferrer">Đọc đánh giá trên Google Maps <ArrowUpRight size={14}/></a>
    <small>Qua SearchApi · Cập nhật {new Date(data.updatedAt).toLocaleDateString("vi-VN")}</small>
  </article>;
}
