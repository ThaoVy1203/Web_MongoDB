import { useEffect, useState } from "react";
import { ArrowUpRight, MessagesSquare, Star, ArrowLeft, Sparkles } from "lucide-react";
import { apiClient } from "../api/client";
import { BranchReviews, ReviewSummary } from "./BranchReviews";


import "./warrantySignals.css";

const labels = {positive:"Tích cực",negative:"Tiêu cực",neutral:"Trung lập",link:"Bài liên quan"};
const topics = {speed:"Thời gian xử lý",staff:"Nhân viên",parts:"Linh kiện",policy:"Chính sách",other:"Dịch vụ"};

function Brief({data,scope}) {
  if (!data?.facts?.count) return null;
  const {brief,facts} = data;
  return <div className="signal-brief">
    <strong><Sparkles size={17}/>{brief ? "AI tổng hợp" : "Tổng hợp nguồn"} · {scope}</strong>
    <small>{facts.count} bài trong 12 tháng · {Object.entries(facts.channels).map(([k,v])=>
      v+" "+(k==="other"?"nguồn khác":k)).join(" · ")}</small>
    <div className="signal-counts">{Object.entries(facts.topics).map(([k,v])=>
      <span key={k}>{topics[k] || (k==="exchange" ? "Đổi trả" : "Bảo hành")} · {v}</span>)}</div>
    {brief && <>
      <p>{brief.summary}</p>
      <details><summary>Hai câu nên hỏi trước khi đi</summary>
        <ol>{brief.questions.map((q,i)=><li key={i}>{q}</li>)}</ol>
      </details>
    </>}
    {data.total < facts.count && <small>Có bài chỉ đọc được tiêu đề. Số bài không phản ánh mức độ hài lòng.</small>}
  </div>;
}

function Sources({data,title}) {
  if (!data?.links?.length) return null;
  return <div className="signal-groups">
    <small>{title}</small>
    {["VOZ","Facebook","Khác"].map(channel=>{
      const links = data.links.filter(row=> (["VOZ","Facebook"].includes(row.channel) ? row.channel : "Khác") === channel);
      if (!links.length) return null;
      return <details key={channel}>
        <summary>{channel} · {links.length} bài gần đây</summary>
        {links.map(row=><a key={row.url} href={row.url} target="_blank" rel="noreferrer">
          {new Date(row.published).toLocaleDateString("vi-VN")} · {row.label === "link" && row.subject ? (topics[row.subject] || (row.subject === "exchange" ? "Đổi trả" : "Bảo hành")) : labels[row.label]}
          {channel==="Khác" && " · "+new URL(row.url).hostname}
          {row.topic && " · " + topics[row.topic]} <ArrowUpRight size={14}/>
        </a>)}
      </details>;
    })}
  </div>;
}

export function WarrantySignals({provider,store,result,onRatings,origin,retry,onReview}) {
  const branch=store?.feedback;
  const search = encodeURIComponent(store ? store.name + " " + (store.address || [store.lat,store.lng].join(",")) : provider+" gần "+(origin.gps ? [origin.lat,origin.lng].join(",") : origin.label));
  return <section className="signal-layout">
    <div className="warranty-signals">
      <h3><MessagesSquare size={19}/> Phản hồi tại chi nhánh</h3>
      {store?.reviews ? <ReviewSummary key={store.id} data={store.reviews} verifiedId={store.verifiedId} onRefresh={onReview} storeId={store.id}/> :
        store && result?.searchEnabled ? <BranchReviews key={store.id} store={store} provider={provider} onReview={onReview}/> :
        <p>Chưa có mẫu đánh giá riêng cho địa chỉ này.</p>}
      <Sources key={"sources-"+store?.id} data={branch} title="Nguồn tại chi nhánh"/>
      {result?.placesEnabled && <button onClick={onRatings}>Xem thêm trên Google Maps</button>}
      {result?.placesEnabled && <small>Khi xem sao, tên đơn vị và vị trí làm tròn sẽ được gửi cho Google.</small>}
    </div>
    <div className="warranty-signals">
    <h3>Thông tin tham khảo · {provider}</h3>
    {branch?.facts?.count ? <Brief data={branch} scope="Chi nhánh này"/> :
      <Brief data={result?.general} scope={"Toàn chuỗi "+provider}/>}
    {result === undefined ? <p role="status">Đang kiểm tra nguồn…</p> :
      !result ? <p>Chưa tải được phản hồi. <button onClick={retry}>Thử lại</button></p> :
      <>
        {branch?.total > 0 ? <>
          <p>AI phân loại {branch.total} bài gần nhất trong 12 tháng tại địa chỉ này. Phản hồi chưa được xác minh độc lập.</p>
          <div className="signal-counts">{["positive","neutral","negative"].map(key=>
            <span key={key}><b>{branch[key]}</b> {labels[key]}</span>)}</div>
        </> : <p>{store ? "Bài viết về toàn chuỗi không tính vào điểm của từng địa chỉ." : "Chưa xác định được chi nhánh. Bạn có thể tìm thêm ở các nguồn dưới đây."}</p>}
        <Sources data={result.general} title={"Về "+provider+" · không tính vào điểm chi nhánh"}/>
      </>}
    <div className="signal-actions">
      <a href={"https://www.google.com/maps/search/?api=1&query="+search} target="_blank" rel="noreferrer">Tìm trên Google Maps <ArrowUpRight size={14}/></a>
      <a href={"https://www.google.com/search?q="+encodeURIComponent('site:voz.vn "'+provider+'" "bảo hành" '+(store?.city || ""))} target="_blank" rel="noreferrer">Tìm bài VOZ <ArrowUpRight size={14}/></a>
      <a href={"https://www.facebook.com/search/posts/?q="+encodeURIComponent(provider+" "+(store?.street || store?.city || "")+" bảo hành")} target="_blank" rel="noreferrer">Tìm bài Facebook <ArrowUpRight size={14}/></a>
    </div>
    </div>
  </section>;
}

export function GoogleRatings({provider,origin,onBack}) {
  const [places,setPlaces] = useState();
  useEffect(()=>{
    const controller = new AbortController();
    const timer = setTimeout(()=>apiClient.post("/warranty/ratings",{
      provider,lat:+origin.lat.toFixed(3),lng:+origin.lng.toFixed(3)
    },{signal:controller.signal,timeout:12000}).then(({data})=>setPlaces(data.places))
      .catch(()=>{if(!controller.signal.aborted) setPlaces(null);}),100);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[provider,origin]);
  return <section className="locator-results"><div className="warranty-signals">
    <button onClick={onBack}><ArrowLeft size={15}/> Quay lại bản đồ</button>
    <h3>Đánh giá trên Google Maps</h3>
    <p>Đây là điểm chung của cửa hàng, bao gồm cả mua bán. Hãy kiểm tra địa chỉ trước khi mở nhận xét.</p>
    {places === undefined ? <p role="status">Đang tải đánh giá…</p> : !places ? <p>Chưa lấy được đánh giá. Thử lại sau.</p> :
      !places.length ? <p>Không tìm thấy địa điểm phù hợp.</p> :
      places.map((p,i)=><article key={i}>
        <strong>{p.name}</strong><p>{p.address}</p>
        <a href={p.url} target="_blank" rel="noreferrer"><Star size={16}/>
          {p.count ? p.rating+" / 5 · "+p.count.toLocaleString("vi-VN")+" lượt đánh giá" : "Chưa có điểm"} <ArrowUpRight size={14}/>
        </a>
        {p.credits.map((c,j)=><a key={j} href={c.url} target="_blank" rel="noreferrer">{c.name}</a>)}
      </article>)}
    <small translate="no">Google Maps</small>
  </div></section>;
}
