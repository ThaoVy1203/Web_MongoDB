import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Camera,
  ChevronDown,
  Clock3,
  Cpu,
  FileCheck2,
  Headphones,
  House,
  Laptop,
  MapPin,
  Monitor,
  Newspaper,
  QrCode,
  ShieldCheck,
  Smartphone,
  Watch,
} from "lucide-react";
import { formatDateVN, getRecordStatusMeta } from "../../utils/format";
import { useState } from "react";

export function FolioTitle({ number, label, children, accent }) {
  return (
    <div className="folio-title">
      <div className="folio-index">
        <span>{number}</span>
        {label}
      </div>
      <h1>
        {children} <em>{accent}</em>
      </h1>
    </div>
  );
}

export function ExpiryFold({ records, children }) {
  const [open, setOpen] = useState(false);
  if (!records.length) return null;
  return (
    <details className="expiry-fold" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <Clock3 size={19} />
        <strong>{records.length} thiết bị sắp hết hạn</strong>
        <span>Tìm nơi bảo hành</span>
        <ChevronDown size={18} />
      </summary>
      {open && children}
    </details>
  );
}

export function ArchiveList({ records, onQR }) {
  return (
    <div className="archive">
      {records.map((r) => {
        const status = getRecordStatusMeta(r.computedStatus, r.daysRemaining);
        const serial = encodeURIComponent(r.serialNumber);
        return (
          <article key={r._id} data-status={r.computedStatus}>
            <div className="archive-identity">
              <FileCheck2 aria-hidden="true" />
              <div>
                <small>{r.wbCode}</small>
                <h2>
                  <Link to={"/lookup?q=" + serial}>{r.productName}</Link>
                </h2>
                <p>
                  {r.customerName} · {r.serialNumber}
                </p>
              </div>
            </div>
            <div className="archive-period">
              <strong className={status.badgeClass}>
                {r.daysRemaining === 0 && r.computedStatus === "expiring" ? "Hết hạn hôm nay" : status.label}
              </strong>
              <progress value={r.percentPassed ?? 0} max="100" aria-label="Thời hạn đã qua" />
              <p>
                {formatDateVN(r.purchaseDate)} – {formatDateVN(r.endDate)}
              </p>
            </div>
            <div className="archive-links">
              <Link to={"/stores?serial=" + serial}>
                <MapPin size={16} />
                {r.warrantyProvider || "Tìm cửa hàng"}
              </Link>
              <Link to={"/news?device=" + encodeURIComponent(r.productName)}>
                <Newspaper size={16} />
                Lỗi hay gặp
              </Link>
            </div>
            <div className="archive-stub">
              <button onClick={() => onQR(r)}>
                <QrCode size={17} />
                Thẻ QR
              </button>
              <Link to={"/lookup?q=" + serial}>
                Chi tiết <ArrowUpRight size={15} />
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function deviceIcon(record) {
  const name = record.productName + " " + record.category;
  if (/điện thoại|iphone|galaxy s|pixel|phone/i.test(name)) return Smartphone;
  if (/tai nghe|headphone|airpods|âm thanh|\b(?:wh|wf)-\d/i.test(name)) return Headphones;
  if (/đồng hồ|watch/i.test(name)) return Watch;
  if (/máy ảnh|camera|canon|nikon/i.test(name)) return Camera;
  if (/màn hình|monitor|tivi/i.test(name)) return Monitor;
  if (/linh kiện|cpu|gpu/i.test(name)) return Cpu;
  if (/gia dụng/i.test(name)) return House;
  return Laptop;
}

// The API supplies generic stock photos even for unrelated products.
export function DeviceArtwork({ record }) {
  const Icon = deviceIcon(record);
  const stock =
    /^https:\/\/images\.unsplash\.com\/photo-(1695048133142-1a20484d2569|1527443224154-c4a3942d3acf|1618366712010-f4ae9c647dcb|1593642632823-8f785ba67e45)\?/.test(
      record.image,
    );
  const [failed, setFailed] = useState(null);
  if (record.image && !stock && record.image !== failed)
    return (
      <img
        src={record.image}
        alt={record.productName}
        loading="lazy"
        onError={() => setFailed(record.image)}
      />
    );
  return <Icon className="device-sketch" strokeWidth={1.25} aria-hidden="true" />;
}

export function DevicePortrait({ record, label }) {
  return (
    <div className="device-portrait" data-status={record.computedStatus}>
      <DeviceArtwork record={record} />
      <strong>{label}</strong>
      <small>{record.wbCode}</small>
    </div>
  );
}

export function PaperMark({ type = "auth" }) {
  const Icon = type === "stores" ? MapPin : type === "lookup" ? QrCode : ShieldCheck;
  return (
    <div className="paper-mark" aria-hidden="true">
      <div className="mark-sheet">
        <FileCheck2 />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="mark-seal">
        <Icon strokeWidth={1.8} />
      </div>
    </div>
  );
}
