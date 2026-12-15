import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LocateFixed, MapPin, Navigation, Search, Store, Clock3, Pencil, ChevronDown, ChevronRight, Copy, ArrowUpRight, Headphones, Laptop, Smartphone } from "lucide-react";
import { recordsApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { formatDateVN } from "../utils/format";
import { orderedDevices, searchAreas, searchStores } from "../utils/storeSearch";
import { ProviderField } from "./common/ProviderField";

import "./storeFinder.css";

const primary = "inline-flex justify-center items-center gap-2 px-4 py-2.5 bg-brand text-white rounded-xl text-sm";
const StoreMap = lazy(() => import("./StoreMap"));

function useOrigin(storageKey) {
  const [origin, setOrigin] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);

  function choose(area) {
    request.current++;
    setPending(false);
    setError("");
    setOrigin(area);
    try {
      if (!area) sessionStorage.removeItem(storageKey);
      else sessionStorage.setItem(storageKey, JSON.stringify(area.gps ? { gps: true } : area));
    } catch { /* Vẫn có thể chọn vị trí khi trình duyệt chặn lưu trữ. */ }
  }

  function locate() {
    const id = ++request.current;
    setError("");
    setPending(true);
    function failed() {
      if (request.current !== id) return;
      choose(null);
      setError("Không lấy được GPS. Hãy kiểm tra quyền vị trí hoặc tìm khu vực bên dưới.");
    }
    if (!navigator.geolocation) return failed();
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request.current !== id) return;
      choose({ gps: true, lat: coords.latitude, lng: coords.longitude, label: "Vị trí hiện tại" });
    }, failed, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  useEffect(() => {
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch { saved = null; }
    if (saved?.gps) locate();
    else setOrigin(Number.isFinite(saved?.lat) && Number.isFinite(saved?.lng) ? saved : null);
    return () => { request.current++; };
  }, [storageKey]);

  return { origin, pending, error, locate, choose };
}

function LocationPicker({ location }) {
  const { origin, pending, error, choose, locate } = location;
  const [query, setQuery] = useState("");
  const [areas, setAreas] = useState([]);
  const [message, setMessage] = useState("");
  const request = useRef(0);
  const input = useRef(null);
  function clear() {
    request.current++;
    setAreas([]);
    setMessage("");
  }
  async function find(event) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    clear();
    const id = request.current;
    setMessage("Đang tìm khu vực…");
    try {
      const results = await searchAreas(query);
      if (id !== request.current) return;
      setAreas(results);
      setMessage(results.length ? "Chọn điểm xuất phát" : "Chưa tìm thấy. Thử thêm tên tỉnh hoặc thành phố.");
    } catch {
      if (id === request.current) setMessage("Không thể tìm khu vực. Hãy thử lại hoặc dùng GPS.");
    }
  }

  return <div className="locator-location">
    <h3>Điểm xuất phát</h3>
    {origin ? <div className="locator-current">
      <MapPin size={19}/>
      <div><b>{origin.label}</b><small>{origin.gps ? "GPS · " + origin.lat.toFixed(4) + ", " + origin.lng.toFixed(4) : "Khu vực đã chọn"}</small></div>
      <button onClick={() => { clear(); choose(null); requestAnimationFrame(() => input.current?.focus()); }}>Đổi vị trí</button>
    </div> : <>
      <button className="locator-gps" disabled={pending} onClick={() => { clear(); locate(); }}>
        <LocateFixed size={18}/>{pending ? "Đang định vị…" : "Dùng vị trí hiện tại"}
      </button>
      {error && <p role="alert">{error}</p>}
      <div className="locator-or">hoặc nhập khu vực</div>
      <form onSubmit={find}>
        <MapPin size={18}/>
        <input ref={input} aria-label="Nhập khu vực thủ công" value={query} required minLength={2} maxLength={100}
          placeholder="Phường, quận, thành phố…" onChange={e => { clear(); setQuery(e.target.value); }}/>
        <button disabled={pending || query.trim().length < 2} aria-label="Tìm khu vực"><Search size={18}/></button>
      </form>
      {message && <p role="status">{message}</p>}
      {areas.map(area => <button className="locator-area" key={area.label} onClick={() => {clear(); choose(area);}}>
        <MapPin size={16}/>{area.label}<ChevronRight size={16}/>
      </button>)}
    </>}
    <p className="locator-privacy">Photon nhận tên đơn vị và vị trí gần đúng để tìm cửa hàng. Lựa chọn chỉ được nhớ trong tab này. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a></p>
  </div>;
}

function ProviderEditor({ record, onUpdate }) {
  const [editing, setEditing] = useState(!record.warrantyProvider);
  const [value, setValue] = useState(record.warrantyProvider || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await recordsApi.update(record._id, { warrantyProvider: value.trim() });
      onUpdate(res.data);
      setEditing(false);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  if (!editing) return (
    <div className="locator-provider">
      <Store size={17} className="text-brand shrink-0" />
      <strong>{record.warrantyProvider}</strong>
      <button onClick={() => setEditing(true)} aria-label="Sửa đơn vị bảo hành"><Pencil size={14}/>Sửa</button>
    </div>
  );
  return <form onSubmit={save} className="space-y-2">
    <ProviderField value={value} onChange={setValue}/>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <button className={primary} disabled={busy}>{busy ? "Đang lưu…" : "Lưu đơn vị"}</button>
    {record.warrantyProvider && <button type="button" className="ml-3 text-sm" onClick={() => { setEditing(false); setValue(record.warrantyProvider); }}>Hủy</button>}
  </form>;
}

const distance = km => km < 1 ? Math.round(km*1000) + " m" : km.toLocaleString("vi-VN",{maximumFractionDigits:1}) + " km";
const coordinates = place => place.lat + "," + place.lng;
const address = store => store.address || coordinates(store);

function Direction({ store, origin }) {
  return <a className="locator-route" target="_blank" rel="noreferrer"
    href={"https://www.google.com/maps/dir/?api=1&origin=" + coordinates(origin) + "&destination=" + coordinates(store)}>
    <Navigation size={17}/>Chỉ đường
  </a>;
}

function Place({ store, origin, nearest }) {
  const [notice, setNotice] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(store.address ? store.name + ", " + store.address : coordinates(store));
      setNotice("Đã sao chép");
    } catch { setNotice("Hãy chọn và sao chép địa chỉ bên trên."); }
  }
  return <article className="locator-place">
    <div aria-live="polite">
      <div className="locator-label">{nearest ? "Gần nhất trong kết quả" : "Cửa hàng đang chọn"} <span>·</span> {distance(store.km)}</div>
      <h3>{store.name}</h3>
      <p>{address(store)}</p>
    </div>
    <div className="locator-actions">
      <Direction origin={origin} store={store}/>
      <button onClick={copy} title="Sao chép địa chỉ" aria-label="Sao chép địa chỉ"><Copy size={17}/></button>
      {notice && <small role="status">{notice}</small>}
    </div>
  </article>;
}

function Results({ provider, origin, compact, detailLink }) {
  const [stores, setStores] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [selected, select] = useState(0);
  useEffect(() => {
    let active = true;
    setStores(null);
    select(0);
    const timer = setTimeout(() => {
      searchStores(provider, origin).then(data => { if (active) setStores(data); })
        .catch(() => { if (active) setStores(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [provider, origin, attempt]);

  const query = encodeURIComponent(provider + " gần " + (origin.gps ? coordinates(origin) : origin.label));
  const fallback = <a className="locator-external" target="_blank" rel="noreferrer"
    href={"https://www.google.com/maps/search/?api=1&query=" + query}>Tìm thêm trên Google Maps <ArrowUpRight size={16}/></a>;
  if (stores === null) return <div className="locator-loading" role="status"><LocateFixed/>Đang tìm {provider} quanh bạn…</div>;
  if (!stores.length) return <div className="locator-none">
    <Search size={30}/>
    <h3>{stores === false ? "Chưa kết nối được với bản đồ" : "Chưa tìm thấy " + provider + " trong vòng 50 km"}</h3>
    <p>{stores === false ? "Kiểm tra kết nối rồi thử tải lại." : "Kiểm tra lại tên đơn vị trên phiếu bảo hành hoặc đổi điểm xuất phát."}</p>
    {stores === false && <button className="ops-outline" onClick={() => setAttempt(v => v+1)}>Thử lại</button>}
    {fallback}
  </div>;
  const current = stores[selected];
  return <div className="locator-results">
    {!compact && <Suspense fallback={<div className="locator-map"/>}>
      <StoreMap origin={origin} stores={stores} selected={selected} select={select}/>
    </Suspense>}
    <Place key={current.id} store={current} origin={origin} nearest={!selected}/>
    {!compact && stores.length > 1 && <div className="locator-list" aria-label="Cửa hàng theo khoảng cách">
      {stores.map((store,i) => <button key={store.id} aria-pressed={i === selected} onClick={() => select(i)}>
        <span>{i+1}</span><div><b>{store.name}</b><small>{address(store)}</small></div><strong>{distance(store.km)}</strong>
      </button>)}
    </div>}
    <div className="locator-foot">
      <p>Khoảng cách đường thẳng từ {origin.gps ? "vị trí GPS" : "điểm đại diện khu vực"}. Hãy xác nhận nơi này nhận bảo hành máy của bạn trước khi đi.</p>
      {compact ? <Link to={detailLink} className="locator-external">Mở bản đồ <ArrowUpRight size={16}/></Link> : fallback}
    </div>
  </div>;
}

function MapIntro({ record, compact }) {
  return <div className="locator-intro">
    <img src="/assets/city.webp" alt=""/>
    <div>
      {!compact && <div className="ops-kicker">Bản đồ bảo hành</div>}
      <h3>{!record ? "Chọn thiết bị để bắt đầu" : !record.warrantyProvider ? "Bổ sung đơn vị bảo hành" : "Tìm " + record.warrantyProvider + " gần bạn"}</h3>
      <p>{!record ? "Thiết bị này chưa có trong hồ sơ của bạn." : !record.warrantyProvider ? "Điền tên đơn vị tiếp nhận trên phiếu bảo hành của máy." : "Chọn điểm xuất phát để xem tối đa 3 cửa hàng trùng tên trong bán kính 50 km."}</p>
    </div>
  </div>;
}

function Device({ record, ordered, onChange, onUpdate }) {
  const Icon = /điện thoại/i.test(record?.category) ? Smartphone : /âm thanh/i.test(record?.category) ? Headphones : Laptop;
  return <div className="locator-device">
    <h3>Thiết bị cần bảo hành</h3>
    <div className="locator-select">
      <Icon size={21}/>
      <select aria-label="Thiết bị" value={record?.serialNumber || ""} onChange={e => onChange(e.target.value)}>
        {!record && <option value="">Chọn thiết bị trong hồ sơ</option>}
        {ordered.map(r => <option key={r._id} value={r.serialNumber}>
          {r.productName} · {r.serialNumber}
        </option>)}
      </select>
      <ChevronDown size={18}/>
    </div>
    {record && <>
      <div className="locator-expiry" data-state={record.computedStatus}>
        <span><Clock3 size={14}/>{record.computedStatus === "rejected" ? "Đã thu hồi" : record.computedStatus === "expired" ? "Đã hết hạn" : record.daysRemaining === 0 ? "Hết hạn hôm nay" : "Còn " + record.daysRemaining + " ngày"}</span>
        {formatDateVN(record.endDate)}
      </div>
      <ProviderEditor key={record._id} record={record} onUpdate={onUpdate}/>
    </>}
  </div>;
}

export function StoreFinder({ records, serial, onUpdate, compact = false }) {
  const { user } = useAuth();
  const location = useOrigin("store-area:" + user.email);
  const [choice, setChoice] = useState("");
  const ordered = orderedDevices(records);
  const target = choice || serial;
  const record = target ? ordered.find(r => r.serialNumber === target) : ordered[0];
  const provider = record?.warrantyProvider;
  const detailLink = record ? "/stores?serial=" + encodeURIComponent(record.serialNumber) : "/stores";
  return <section className={"locator" + (compact ? " locator-mini" : "")}>
    {compact && <header><h2>Thiết bị sắp hết hạn ({records.length})</h2><Link to={detailLink}>Xem bản đồ <ArrowUpRight size={16}/></Link></header>}
    <div className="locator-layout">
      <div className="locator-panel">
        <Device record={record} ordered={ordered} onChange={setChoice} onUpdate={onUpdate}/>
        <LocationPicker location={location}/>
      </div>
      {provider && location.origin ?
        <Results key={provider + coordinates(location.origin)} provider={provider} origin={location.origin} compact={compact} detailLink={detailLink}/> :
        <MapIntro record={record} compact={compact}/>}
    </div>
  </section>;
}
