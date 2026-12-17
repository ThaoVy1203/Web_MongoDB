import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Laptop, Smartphone, Headphones, Monitor, Search, Plus } from "lucide-react";
import { recordsApi } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { orderedDevices } from "../../utils/storeSearch";
import { deviceFilter, uniqueDevice } from "../../utils/deviceSearch";
import { getRecordStatusMeta } from "../../utils/format";
import "./devicePicker.css";

export function useSavedDevices(enabled = true) {
  const { user } = useAuth();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled || !user) return;
    let active = true;
    recordsApi.list({ status: "all", mine: "true" }).then(({ data }) => {
      if (active) setResult({ user, devices: orderedDevices(data || []) });
    }).catch(() => {
      if (active) setResult({ user, failed: true });
    });
    return () => { active = false; };
  }, [enabled, user, attempt]);
  return {
    ...(result?.user === user ? result : {}),
    retry() { setResult(null); setAttempt(n => n + 1); },
  };
}

function deviceIcon(record) {
  const name = record.category + " " + record.productName;
  if (/laptop|macbook|máy tính/i.test(name)) return Laptop;
  if (/tai nghe|airpods/i.test(name)) return Headphones;
  if (/điện thoại|iphone|phone/i.test(name)) return Smartphone;
  return Monitor;
}

export function DevicePicker({ devices, failed, retry, onPick }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(6);
  const matches = (devices || []).filter(deviceFilter(query));
  const selected = uniqueDevice(matches, query);
  const searching = !!query.trim();
  if (devices?.length === 0) return (
    <div className="device-empty">
      <p>Bạn chưa lưu thiết bị nào.</p>
      <Link className="ops-text-link" to="/my-devices?add=1"><Plus size={16}/> Thêm thiết bị đầu tiên</Link>
    </div>
  );

  return <div className="device-picker">
    <form onSubmit={e => {
      e.preventDefault();
      if (selected) onPick(selected.serialNumber);
      else if (failed && searching) onPick(query.trim());
      else e.currentTarget.querySelector("button[data-device]")?.focus();
    }}>
      <label className="device-field">
        <Search size={19}/>
        <input type="search" aria-label="Tìm thiết bị" value={query}
          placeholder={failed ? "Serial, IMEI, mã hoặc số điện thoại" : "Tên máy, nơi bảo hành hoặc mã…"}
          onChange={e => { setQuery(e.target.value); setLimit(6); }}/>
      </label>
      {failed && <div className="device-empty">Chưa tải được danh sách. <button type="button" onClick={retry}>Thử lại</button>
        <button type="submit" disabled={!searching}>Tra bằng mã</button></div>}
      {!failed && <div className="device-caption" role="status">
        {!devices ? "Đang tải thiết bị…" : searching ? matches.length + " kết quả" : "Thiết bị đã lưu (" + devices.length + ")"}
        {matches.length > 1 && !searching && <span>Ưu tiên sắp hết hạn</span>}
      </div>}
      {devices && !matches.length && <div className="device-empty">
        Không tìm thấy thiết bị. Thử tên ngắn hơn hoặc <button type="button" onClick={() => setQuery("")}>xem tất cả</button>.
      </div>}
      {matches.slice(0, limit).map(r => {
        const Icon = deviceIcon(r);
        const status = getRecordStatusMeta(r.computedStatus, r.daysRemaining);
        return <button type="button" data-device="" className="device-choice" key={r._id} onClick={() => onPick(r.serialNumber)}>
          <span className="device-icon"><Icon size={21}/></span>
          <span className="device-info"><strong>{r.productName}</strong>
            <small>{[r.warrantyProvider, "SN ···" + r.serialNumber.slice(-6)].filter(Boolean).join(" · ")}</small>
          </span>
          <span className={"device-status " + status.badgeClass}>{status.label}</span>
          <ChevronRight size={17}/>
        </button>;
      })}
      {matches.length > limit && <button type="button" className="device-more" onClick={() => setLimit(limit + 6)}>
        Xem thêm ({matches.length - limit})
      </button>}
    </form>
  </div>;
}
