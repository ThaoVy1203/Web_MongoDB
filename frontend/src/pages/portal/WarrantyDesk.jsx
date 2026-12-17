import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  FolderOpen,
  MapPin,
  MessageCircle,
  Plus,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { formatDateVN } from "../../utils/format";
import "./warrantyDesk.css";

const pad = (n) => String(n).padStart(2, "0");
const sample = (name, provider, days, duration) => {
  const end = new Date();
  end.setDate(end.getDate() + days);
  const start = new Date(end);
  start.setMonth(start.getMonth() - duration);
  return {
    productName: name,
    warrantyProvider: provider,
    daysRemaining: days,
    endDate: end,
    purchaseDate: start,
    percentPassed: (100 * (Date.now() - start)) / (end - start),
    computedStatus: days < 0 ? "expired" : days <= 30 ? "expiring" : "active",
  };
};

function Certificate({ item, position, demo }) {
  const revoked = item.computedStatus === "rejected";
  const expired = item.computedStatus === "expired";
  const remaining = item.daysRemaining;
  const status = revoked
    ? "Đã thu hồi"
    : expired
      ? "Đã hết hạn"
      : remaining === 0
        ? "Hết hạn hôm nay"
        : item.computedStatus === "expiring"
          ? "Sắp hết hạn"
          : "Còn hiệu lực";
  const target = demo ? "/my-devices?add=1" : "/lookup?q=" + encodeURIComponent(item.serialNumber);
  return (
    <Link
      className="wd-sheet"
      to={target}
      data-status={item.computedStatus}
      aria-label={demo ? "Thêm thiết bị của bạn" : "Mở hồ sơ " + item.productName}
    >
      <div className="wd-id">
        <ShieldCheck /> {demo ? "Phiếu minh họa" : "Phiếu bảo hành"} <span>№ {pad(position + 1)}</span>
      </div>
      <strong title={item.productName}>{item.productName}</strong>
      <div className="wd-provider">{item.warrantyProvider || "Chưa có đơn vị bảo hành"}</div>
      <div className="wd-time">
        {!revoked && !expired && remaining > 0 && (
          <>
            <b>{pad(remaining)}</b>
            <span>
              ngày
              <br />
              còn lại
            </span>
          </>
        )}
        <em>{status}</em>
      </div>
      <div className="wd-progress" aria-hidden="true">
        <i style={{ width: Math.max(0, Math.min(100, item.percentPassed)) + "%" }} />
      </div>
      <div className="wd-dates">
        <div>
          Ngày mua<b>{formatDateVN(item.purchaseDate)}</b>
        </div>
        <div>
          Hết hạn<b>{formatDateVN(item.endDate)}</b>
        </div>
      </div>
      <div className="wd-stub">
        <QRCodeSVG value={window.location.origin + target} size={72} fgColor="#162959" marginSize={1} />
        <span>{demo ? "Tạo phiếu của bạn" : "Mở hồ sơ thiết bị"}</span>
        <ArrowUpRight />
      </div>
    </Link>
  );
}

export function WarrantyDesk({ saved, user, lookup, assistant }) {
  const [samples] = useState(() => [
    sample("MacBook Air M3", "FPT Shop", 18, 12),
    sample("iPhone 15 Pro", "CellphoneS", 126, 12),
    sample("Sony WH-1000XM5", "Sony", 242, 12),
  ]);
  const demo = !saved.devices?.length;
  const items = demo ? samples : saved.devices;
  const [index, setIndex] = useState(0);
  const current = index % items.length;
  const item = items[current];
  const turn = (delta) => setIndex((i) => (i + delta + items.length) % items.length);
  const start = useRef(null);
  const expiring = items.filter((d) => d.computedStatus === "expiring").length;
  const pending = user && !saved.failed && !saved.devices;
  const date = new Date();
  const store = demo ? "/stores" : "/stores?serial=" + encodeURIComponent(item.serialNumber);
  return (
    <section className="wd" aria-label="Sổ bảo hành">
      <div className="ops-container">
        <div className="wd-main">
          <div className="wd-copy">
            <div className="wd-today">
              <CalendarDays size={17} />
              {date.toLocaleDateString("vi-VN", { weekday: "long" })} <i />
              {formatDateVN(date)}
            </div>
            <h1>
              Sổ bảo hành
              <br />
              <em>
                của bạn<span>.</span>
                <svg viewBox="0 0 310 24" aria-hidden="true">
                  <path pathLength="1" d="M4 20Q131 -3 304 8Q258 9 235 16" />
                </svg>
              </em>
            </h1>
            {demo && (
              <p>
                {pending ? "Đang tải hồ sơ…" : saved.failed ? (
                  <>Chưa tải được hồ sơ. <button onClick={saved.retry}>Thử lại</button></>
                ) : "Lưu phiếu, nhắc hạn trước 30 ngày."}
              </p>
            )}
            <div className="wd-actions">
              <Link to="/my-devices?add=1">
                <Plus size={19} />
                Thêm thiết bị
              </Link>
              <button className="ops-ghost" onClick={lookup}>
                <ScanLine size={19} />
                Tra cứu nhanh
              </button>
            </div>
            {!demo && (
              <div className="wd-stats">
                <Link to="/home">
                  <b>{pad(items.length)}</b> hồ sơ
                </Link>
                <Link to="/home?filter=expiring">
                  <b>{pad(expiring)}</b> sắp hết hạn
                </Link>
              </div>
            )}
          </div>
          <div
            className="wd-view"
            role="group"
            aria-label="Xem từng phiếu"
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                turn(e.key === "ArrowRight" ? 1 : -1);
              }
            }}
          >
            <div
              className="wd-art"
              onTouchStart={(e) => {
                start.current = e.touches[0];
              }}
              onTouchEnd={(e) => {
                if (!start.current) return;
                const point = e.changedTouches[0],
                  dx = start.current.clientX - point.clientX;
                if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(start.current.clientY - point.clientY))
                  turn(Math.sign(dx));
                start.current = null;
              }}
            >
              <svg className="wd-clock" aria-hidden="true" viewBox="0 0 540 470">
                <circle
                  cx="270"
                  cy="235"
                  r="222"
                  pathLength="120"
                  strokeDasharray=".12 .88"
                  strokeWidth="8"
                />
                <circle
                  cx="270"
                  cy="235"
                  r="222"
                  pathLength="12"
                  strokeDasharray=".02 .98"
                  strokeWidth="21"
                />
                <circle cx="270" cy="235" r="206" opacity=".5" />
              </svg>
              <div className="wd-folder" aria-hidden="true">
                <span>{date.getFullYear()}</span>
              </div>
              <div className="wd-carbon" aria-hidden="true" />
              <div className="wd-stack" aria-live="polite">
                <Certificate
                  key={item._id || item.productName}
                  item={item}
                  position={current}
                  demo={demo}
                />
              </div>
              <div className="wd-clip" aria-hidden="true" />
              <div className="wd-seal" aria-hidden="true">
                <svg viewBox="0 0 100 100">
                  <defs>
                    <path id="seal-circle" d="M50,50m-35,0a35,35 0 1,1 70,0a35,35 0 1,1 -70,0" />
                  </defs>
                  <text>
                    <textPath href="#seal-circle" textLength="218">
                      WARRANTYOPS • WARRANTYOPS •{" "}
                    </textPath>
                  </text>
                </svg>
                <ShieldCheck />
              </div>
            </div>
            <div className="wd-pager">
              <button aria-label="Phiếu trước" disabled={items.length < 2} onClick={() => turn(-1)}>
                <ArrowLeft size={18} />
              </button>
              <span>
                {demo ? "Minh họa" : "Hồ sơ"} <b>{pad(current + 1)}</b> / {pad(items.length)}
              </span>
              <button aria-label="Phiếu tiếp theo" disabled={items.length < 2} onClick={() => turn(1)}>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
        <div className="wd-links">
          <Link to="/home">
            <FolderOpen />
            Kho giấy tờ
            <ArrowUpRight />
          </Link>
          <Link to={store}>
            <MapPin />
            Tìm cửa hàng
            <ArrowUpRight />
          </Link>
          <button onClick={() => assistant(demo ? null : item)}>
            <MessageCircle />
            Hỏi trợ lý
            <ArrowUpRight />
          </button>
        </div>
      </div>
    </section>
  );
}
