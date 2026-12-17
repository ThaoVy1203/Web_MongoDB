import { DevicePicker, useSavedDevices } from "../../components/common/DevicePicker";
import { NewsPreview } from "./NewsStories";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, ChevronDown, CirclePlus, X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

import { useAuth } from "../../context/AuthContext";
import { useDeviceInsights } from "../../hooks/useDeviceInsights";
import { formatDateVN } from "../../utils/format";
import "./landing.css";

import { WarrantyDesk } from "./WarrantyDesk";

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
      <img src="/assets/hero-repair-144.webp" alt="" />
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
  const saved = useSavedDevices();
  const record = saved.devices?.[0];
  const [assistantRecord, setAssistantRecord] = useState(null);
  const [panel, setPanel] = useState("");
  const dialog = useRef(null);
  const open = type => {
    setPanel(type);
    dialog.current.showModal();
  };

  useEffect(() => {
    if (panel === "lookup" && window.matchMedia("(pointer: coarse)").matches) return;
    if (panel) dialog.current.querySelector("input")?.focus();
  }, [panel]);



  const target = record?.serialNumber ? "/lookup?q=" + encodeURIComponent(record.serialNumber) : "/lookup";

  return (
    <div className="ops-landing">
      <WarrantyDesk saved={saved} user={user}
        lookup={() => user ? open("lookup") : navigate("/lookup")}
        assistant={item => {setAssistantRecord(item); open("assistant");}}/>

      <div className="ops-container">
        <NewsPreview devices={saved.devices} />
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
          {panel === "assistant" ? <Assistant record={assistantRecord}/> : panel === "lookup" && <>
            <DevicePicker {...saved} onPick={serial => navigate("/lookup?q=" + encodeURIComponent(serial))}/>
            <Link className="ops-text-link" to="/my-devices"><CirclePlus size={18}/> Xem sổ thiết bị</Link>
          </>}
        </div>
      </dialog>
    </div>
  );
}
