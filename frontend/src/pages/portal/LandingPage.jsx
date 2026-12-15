import { NewsPreview } from "./NewsStories";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BellRing, ChevronDown, CirclePlus,
  MapPin, MessageCircle, Plus, ScanLine, Search, X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { recordsApi } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useDeviceInsights } from "../../hooks/useDeviceInsights";
import { formatDateVN } from "../../utils/format";
import "./landing.css";

const scenes = [
  {
    image: "headphones", alt: "Tai nghe không dây màu bạc", label: "Bảo hành", caption: "Hồ sơ thiết bị",
    eyebrow: "Sổ bảo hành điện tử", title: ["Mọi thiết bị.", "Một sổ bảo hành"],
    body: "Lưu giấy tờ, tra cứu bằng mã QR và nhận nhắc nhở trước khi bảo hành hết hạn 30 ngày.",
    action: "Thêm thiết bị", to: "/my-devices?add=1", icon: Plus,
    note: "Nhắc trước 30 ngày", noteIcon: BellRing, noteLink: "/home?filter=expiring",
  },
  {
    image: "city", alt: "Mô hình minh họa đường đi đến cửa hàng", label: "Bản đồ", caption: "Cửa hàng gần bạn",
    eyebrow: "Bản đồ bảo hành", title: ["Đúng cửa hàng.", "Gần nơi bạn ở"],
    body: "Chọn thiết bị và khu vực để tìm cửa hàng theo tên đơn vị bảo hành ghi trên giấy.",
    action: "Tìm cửa hàng", to: "/stores", icon: MapPin,
    note: "GPS hoặc khu vực", noteIcon: MapPin, noteLink: "/stores",
  },
  {
    image: "assistant", alt: "Robot trợ lý thiết bị", label: "Trợ lý", caption: "Lỗi thường gặp",
    eyebrow: "Trợ lý thiết bị", title: ["Máy gặp lỗi?", "Tra theo tên máy"],
    body: "Xem các lỗi thường gặp và những bài viết liên quan đến dòng thiết bị bạn đang dùng.",
    action: "Hỏi trợ lý", icon: MessageCircle,
    note: "Xem bản tin lỗi", noteIcon: MessageCircle, noteLink: "/news",
  },
];

const questions = [
  ["Làm sao để thêm giấy bảo hành?", "Chọn Thêm thiết bị, nhập tên máy, serial, ngày mua, thời hạn và đơn vị bảo hành. Bạn có thể bổ sung tên đơn vị cho hồ sơ cũ ở mục Tìm cửa hàng."],
  ["Khi nào tôi được nhắc hết hạn?", "Khi còn từ 0 đến 30 ngày, thiết bị sẽ xuất hiện trong mục Sắp hết hạn ở Hồ sơ và Thiết bị. Bạn cũng có thể tải lịch nhắc từ thẻ thiết bị."],
  ["Có thể tìm cửa hàng mà không bật GPS không?", "Có. Nhập tên phường, quận hay thành phố rồi chọn một khu vực. Khoảng cách hiển thị được tính theo đường thẳng. Hãy xác nhận cửa hàng có tiếp nhận sản phẩm trước khi đến."],
  ["Tôi lưu thẻ QR về điện thoại thế nào?", "Vào Hồ sơ, chọn Thẻ QR trên thiết bị rồi tải ảnh PNG. Bạn cũng có thể in thẻ hoặc sao chép liên kết tra cứu."],
];

function Assistant({ record }) {
  const { analyze, loading, error, insight } = useDeviceInsights();
  const [model, setModel] = useState(record?.productName || "");
  const [submitted, setSubmitted] = useState("");
  return <>
    <div className="ops-bot-intro">
      <img src="/assets/assistant.webp" alt="" />
      <p>Nhập tên máy để mình tìm các lỗi thường gặp trong 6 tháng qua.</p>
    </div>
    <form className="ops-search" onSubmit={e => {
      e.preventDefault();
      setSubmitted(model.trim());
      analyze(model, model === record?.productName ? record.category : "", { timeframeMonths: 6 });
    }}>
      <input required minLength={2} aria-label="Tên dòng thiết bị" placeholder="Ví dụ MacBook Air M3" value={model} onChange={e => setModel(e.target.value)} />
      <button disabled={loading || model.trim().length < 2} aria-label="Tìm lỗi"><ArrowRight /></button>
    </form>
    <div className="ops-answer" aria-live="polite">
      {loading ? "Đang tổng hợp thông tin…" : error ? error : submitted && <>
        <strong>{submitted}</strong>
        {insight?.articleCount === 0 && <p>Chưa có bài viết khớp với dòng máy này. Dưới đây là các mục kiểm tra chung.</p>}
        {insight?.topCommonIssues?.length ? <ul>{insight.topCommonIssues.slice(0,3).map((issue,i) => <li key={i}>{issue.title}</li>)}</ul>
          : <p>Chưa có đủ thông tin về thiết bị này.</p>}
        {/^https?:\/\//i.test(insight?.sources?.[0]?.url) && <a href={insight.sources[0].url} target="_blank" rel="noreferrer">Đọc bài viết liên quan ↗</a>}
      </>}
    </div>
    <Link className="ops-text-link" to={submitted ? "/news?device=" + encodeURIComponent(submitted) : "/news"}>Mở bản tin thiết bị <ArrowUpRight size={17}/></Link>
  </>;
}

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [index, setIndex] = useState(0);
  const [panel, setPanel] = useState("");
  const dialog = useRef(null);
  const touch = useRef(null);
  const scene = scenes[index];
  const step = direction => setIndex(i => (i + direction + scenes.length) % scenes.length);
  const open = type => {
    setPanel(type);
    dialog.current.showModal();
  };

  useEffect(() => {
    if (panel) dialog.current.querySelector("input")?.focus();
  }, [panel]);

  useEffect(() => {
    let active = true;
    setRecord(null);
    if (user?.role === "customer") recordsApi.list({ status: "all", mine: "true" }).then(({ data }) => {
      if (active) setRecord(data?.find(r => r.computedStatus === "expiring") || data?.[0]);
    }).catch(() => {});
    return () => { active = false; };
  }, [user]);

  const target = record?.serialNumber ? "/lookup?q=" + encodeURIComponent(record.serialNumber) : "/lookup";

  return (
    <div className="ops-landing">
      <section className="ops-hero" aria-label="Khám phá WarrantyOps" aria-roledescription="Trình chiếu"
        onKeyDown={e => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}>
        <div className="ops-container">
          <div className="ops-stage">
            <div className="ops-copy" key={index} aria-live="polite">
              <div className="ops-kicker">{scene.eyebrow}</div>
              <h1>{scene.title[0]}<br/>{scene.title[1]}<span>.</span></h1>
              <p>{scene.body}</p>
              <div className="ops-actions">
                {scene.to ? <Link to={scene.to} className="ops-cta"><scene.icon size={19}/>{scene.action}</Link>
                  : <button onClick={() => open("assistant")} className="ops-cta"><scene.icon size={19}/>{scene.action}</button>}
                <button className="ops-ghost" onClick={() => open("lookup")}><ScanLine size={19}/> Tra cứu nhanh</button>
              </div>
            </div>
            <div className="ops-product" key={scene.image}
              onTouchStart={e => {touch.current = e.touches[0].clientX;}}
              onTouchEnd={e => {
                const delta = touch.current - e.changedTouches[0].clientX;
                if (Math.abs(delta) > 60) step(Math.sign(delta));
              }}>
              <img className={"ops-visual " + scene.image} src={"/assets/" + scene.image + ".webp"} alt={scene.alt} fetchPriority="high" />
              <Link to={scene.noteLink} className="ops-note">
                <span className="ops-hotspot" />
                <svg viewBox="0 0 100 50" fill="none" aria-hidden="true"><path d="M0 0L48 49H100" stroke="currentColor" vectorEffect="non-scaling-stroke"/></svg>
                <span className="ops-note-label"><scene.noteIcon size={16}/>{scene.note}</span>
              </Link>
            </div>
          </div>
          <div className="ops-switch">
            <div className="ops-scenes" role="group" aria-label="Chọn tính năng">
              {scenes.map((s,i) => <button key={s.image} aria-pressed={index === i} onClick={() => setIndex(i)}>
                <img src={"/assets/" + s.image + ".webp"} alt=""/>
                <span><small>0{i+1} / {s.label}</small><b>{s.caption}</b></span>
              </button>)}
            </div>
            <div className="ops-arrows">
              <button aria-label="Nội dung trước" onClick={() => step(-1)}><ArrowLeft size={20}/></button>
              <button aria-label="Nội dung tiếp theo" onClick={() => step(1)}><ArrowRight size={20}/></button>
            </div>
          </div>
        </div>
      </section>

      <div className="ops-container">
        <NewsPreview />
        <section className="ops-pass">
          <div>
            <div className="ops-kicker">Tra cứu bảo hành</div>
            <h2>Một lần quét.<br/>Đủ thông tin.</h2>
            <p>Đăng nhập và mở thẻ QR để xem thời hạn, số serial và đơn vị bảo hành. Lưu thẻ vào điện thoại để dùng khi cần.</p>
            <Link to="/home" className="ops-text-link">Mở hồ sơ <ArrowUpRight size={18}/></Link>
          </div>
          <Link to={target} className="ops-card">
            <div><span>WarrantyOps</span><ArrowUpRight size={23}/></div>
            <div><div><small>{record ? "Thiết bị của bạn" : "Tra cứu bằng QR"}</small>
              <strong>{record?.productName || "Sổ bảo hành"}</strong>
              <span>{record ? "Hết hạn " + formatDateVN(record.endDate) : "Quét để mở trang tra cứu"}</span></div>
              <QRCodeSVG value={window.location.origin + target} size={100} marginSize={3} />
            </div>
          </Link>
        </section>
        <section className="ops-help">
          <h2>Câu hỏi thường gặp</h2>
          <div>{questions.map(([q,a]) => <details key={q} name="questions">
            <summary>{q}<ChevronDown size={20}/></summary><p>{a}</p>
          </details>)}</div>
        </section>
      </div>
      <dialog ref={dialog} aria-labelledby="ops-title" className="ops-dialog" onClose={() => setPanel("")}
        onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
        <div>
          <div className="ops-dialog-title">
            <h2 id="ops-title">{panel === "assistant" ? "Trợ lý thiết bị" : "Tra cứu nhanh"}</h2>
            <button aria-label="Đóng" onClick={() => dialog.current.close()}><X size={22}/></button>
          </div>
          {panel === "assistant" ? <Assistant record={record}/> : panel === "lookup" && <>
            <p>Nhập serial, IMEI, số điện thoại hoặc mã bảo hành.</p>
            <form className="ops-search" onSubmit={e => {
              e.preventDefault();
              const query = e.currentTarget.elements.query.value.trim();
              if (query) navigate("/lookup?q=" + encodeURIComponent(query));
            }}>
              <input name="query" aria-label="Mã tra cứu" required pattern=".*\S.*" placeholder="Serial, IMEI hoặc mã bảo hành"/>
              <button aria-label="Tra cứu"><Search size={20}/></button>
            </form>
            <Link className="ops-text-link" to="/my-devices"><CirclePlus size={18}/> Xem sổ thiết bị</Link>
          </>}
        </div>
      </dialog>
    </div>
  );
}
