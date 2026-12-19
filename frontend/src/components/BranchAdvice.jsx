import { useState } from "react";
import GuideBot from "./GuideBot";
import { ArrowUpRight, MapPin, Search, Navigation, Star, MessageSquareText, Phone } from "lucide-react";
import { branchReasons } from "../utils/branchReasons";
import { apiClient } from "../api/client";
import "./branchAdvice.css";

export function DiscoverBranches({provider,origin,reload}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function discover(){
    setBusy(true);
    setError("");
    try {
      await apiClient.post("/warranty/discover",{
        provider,lat:+origin.lat.toFixed(2),lng:+origin.lng.toFixed(2)
      },{timeout:25000});
      reload();
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  return <div className="discover-branches">
    <button disabled={busy} onClick={discover}><Search size={16}/>{busy?"Đang đối chiếu…":"Tìm thêm chi nhánh trên Maps"}</button>
    <small>{error || "Gửi tên chuỗi và vị trí làm tròn đến SearchApi. Tối đa 1 lượt khi chưa có dữ liệu lưu."}</small>
  </div>;
}

const topics={staff:"nhân viên",policy:"đổi trả",speed:"thời gian chờ",parts:"linh kiện",cost:"chi phí",contact:"liên hệ"};
export function BranchAdvice({stores,provider,origin,onPick,onReview,enabled}) {
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const [answer,setAnswer]=useState(null);
  const verified=stores.filter(s=>s.verifiedId);
  const choices=verified.filter(s=>s.reviews?.sample==="lowest_rating" && s.reviews.count).slice(0,6);
  const missing=verified.filter(s=>s.reviews?.sample!=="lowest_rating").slice(0,Math.max(0,2-choices.length));
  const ids=choices.map(s=>s.verifiedId);
  const signature=ids.join(",");
  const winner=answer?.signature===signature && choices.find(s=>s.verifiedId===answer.id);
  async function run(){
    setError("");
    try {
      if(choices.length<2){
        setBusy("Đang lấy phản hồi…");
        for(const store of missing){
          const {data}=await apiClient.post("/warranty/verified-reviews",{id:store.verifiedId},{timeout:25000});
          onReview(store.id,data.data);
        }
        return;
      }
      setBusy("AI đang đối chiếu các chi nhánh…");
      const {data}=await apiClient.post("/warranty/compare",{
        provider,ids,lat:+origin.lat.toFixed(4),lng:+origin.lng.toFixed(4)
      },{timeout:65000});
      setAnswer({...data,signature});
      onPick(stores.findIndex(s=>s.verifiedId===data.id));
    }catch(e){setError(e.message);}
    finally{setBusy("");}
  }
  const canLoad=enabled && verified.length>=2 && missing.length>0;
  const ready=Boolean(winner);
  const enough=choices.length>=2;
  return <section className="branch-advice" data-state={busy?"busy":ready?"ready":"idle"} aria-label="So sánh bằng AI">
    <div className="advice-stage">
      <GuideBot busy={busy} ready={ready}/>
      <div className="advice-copy">
        <div className="advice-head">
          <div aria-live="polite">
            <span className="guide-label">Trợ lý AI · {provider}</span>
            <h2>{busy || (winner ? winner.street : "Nên đến chi nhánh nào?")}</h2>
            {!winner && <p>{busy ? "Đang kiểm tra khoảng cách, điểm Maps và phản hồi của khách hàng." :
              enough ? "Có "+choices.length+" chi nhánh đủ phản hồi để so sánh với nhau về vị trí và dịch vụ." :
              "Cần phản hồi từ ít nhất hai chi nhánh. Hiện có "+choices.length+" điểm đủ dữ liệu."}</p>}
          </div>
          {winner ? <button onClick={()=>onPick(stores.indexOf(winner),true)}><MapPin size={17}/>Xem trên bản đồ</button> :
            (enough||canLoad) && <button disabled={!!busy} onClick={run}>{busy?"Đang xử lý…":enough?"Nhờ AI chọn":"Lấy phản hồi · "+missing.length+" lượt"}<ArrowUpRight size={17}/></button>}
        </div>
        {error && <p role="alert">{error}</p>}
        {winner && <>
          <h3 className="advice-why">Vì sao chọn chi nhánh này?</h3>
          <ul className="advice-reasons">
            {branchReasons(winner, choices).map(({title,value,detail},i)=>{
              const Icon=[Navigation,Star,MessageSquareText][i];
              return <li key={title}><Icon size={17} aria-label={title}/><strong>{value}</strong><span>{detail}</span></li>;
            })}
          </ul>
          <div className="advice-call"><Phone size={16}/><div><b>Nên hỏi trước khi đi</b> {answer.question}</div></div>
        </>}
      </div>
    </div>
    {winner && <footer className="advice-foot">
      <details className="advice-details">
      <summary>So sánh chi tiết {choices.length} chi nhánh</summary>
      <div className="advice-stores">{choices.map(s=>{
        const r=s.reviews;
        const tags=Object.entries(r.mentions||{}).sort((a,b)=>b[1]-a[1]).slice(0,3);
        return <button key={s.id} aria-pressed={s===winner} onClick={()=>onPick(stores.indexOf(s),true)}>
          <b>{s.street}{s===winner?" · AI chọn":""}</b>
          <span>{s.km.toLocaleString("vi-VN",{maximumFractionDigits:1})} km · {s.rating?s.rating+" ★ ("+s.votes+" lượt)":"Chưa có điểm"}</span>
          <span>{r.warranty}/{r.count} bài nhắc bảo hành hoặc đổi trả</span>
          <span>{tags.map(([key,n])=>topics[key]+" ("+n+")").join(" · ")}</span>
        </button>;
      })}</div>
      </details>
      <small>So sánh {choices.length}/{stores.length} điểm theo đường thẳng. Mẫu 1–4 sao ưu tiên điểm thấp, không đại diện cho mọi khách hàng.</small>
    </footer>}
  </section>;
}
