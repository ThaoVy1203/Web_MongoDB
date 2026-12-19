import { BranchAdvice, DiscoverBranches } from "./BranchAdvice";
import { PrepareWarranty } from "./WarrantyAssistant";
import { WarrantySignals, GoogleRatings } from "./WarrantySignals";
import { useCallback, lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Route, Sparkles, Star, CheckCircle2, LocateFixed, MapPin, Navigation, Search, Store, Clock3, Pencil, ChevronDown, ChevronRight, Copy, ArrowUpRight, Headphones, Laptop, Smartphone } from "lucide-react";
import { combineStores, storeOrder, drivingRoute } from '../utils/storeChoices';
import { apiClient, recordsApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { formatDateVN } from "../utils/format";
import { orderedDevices, searchAreas, searchStores } from "../utils/storeSearch";
import { ProviderField } from "./common/ProviderField";

import "./storeFinder.css";
import "./storeExplore.css";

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
  async function find(event,term=query) {
    event.preventDefault();
    if (term.trim().length < 2) return;
    setQuery(term);
    clear();
    const id = request.current;
    setMessage("Đang tìm khu vực…");
    try {
      const results = await searchAreas(term);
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
      {!message && !query && <div className="store-cities">{["Đà Nẵng","Hà Nội","TP Hồ Chí Minh"].map(city=>
        <button key={city} onClick={event=>find(event,city)}>{city}</button>)}</div>}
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

function Place({ store, origin, nearest, suggested }) {
  const [notice, setNotice] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(store.address ? store.name + ", " + store.address : coordinates(store));
      setNotice("Đã sao chép");
    } catch { setNotice("Hãy chọn và sao chép địa chỉ bên trên."); }
  }
  return <article className="locator-place">
    <div aria-live="polite">
      <div className="locator-label">{suggested ? "Gợi ý cho bạn" : nearest ? "Gần nhất" : "Đang chọn"} <span>·</span> {distance(store.km)} đường thẳng</div>
      <h3>{store.name}{store.street && " · "+store.street}</h3>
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
  const [data, setData] = useState(null);
  const [attempt,setAttempt] = useState(0);
  const [mode,setMode] = useState("smart");
  const [chosen,setChosen] = useState(null);
  const [ratings,showRatings] = useState(false);
  const [trip,setTrip] = useState(null);
  const activeRoute=useRef(null);
  const routeCache=useRef(new Map());
  const feedback=useRef(null);
  const choices=useRef(null);
  const onReview=useCallback((id,reviews)=>{
    setData(prev=>{
      if (!prev || !prev.stores.some(s=>s.id===id)) return prev;
      return {...prev,stores:prev.stores.map(s=>s.id===id ?
        {...s,verifiedId:reviews.verifiedId || s.verifiedId,reviews,rating:reviews.rating,votes:reviews.total} : s)};
    });
  },[]);
  useEffect(()=>{
    const list=choices.current;
    if (!list) return;
    function sync() {
      const button=list.querySelector('[aria-pressed="true"]');
      if (!button) return;
      const box=list.getBoundingClientRect(), item=button.getBoundingClientRect();
      list.scrollBy({left:item.left-box.left,top:item.top-box.top,behavior:"instant"});
    }
    sync();
    const observer=new ResizeObserver(sync);
    observer.observe(list);
    return ()=>observer.disconnect();
  },[mode,chosen,data,ratings]);
  const retry=()=>setAttempt(n=>n+1);
  const select=useCallback(i=>{
    activeRoute.current?.abort();
    setTrip(null);
    setChosen(i);
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    setData(null);
    select(null);
    const timer=setTimeout(async()=>{
      const points=await searchStores(provider,origin).catch(()=>null);
      if(controller.signal.aborted) return;
      const signals=await apiClient.post("/warranty/signals",{
        provider,origin:{lat:+origin.lat.toFixed(3),lng:+origin.lng.toFixed(3)},stores:(points || []).map(({id,street,city})=>({id,street,city}))
      },{signal:controller.signal,timeout:6000}).then(r=>r.data).catch(()=>null);
      if(!controller.signal.aborted) setData({
        stores:combineStores(origin,provider,points || [],signals),signals,failed:!points
      });
    },120);
    return ()=>{clearTimeout(timer);controller.abort();activeRoute.current?.abort();};
  },[provider,origin,attempt,select]);

  const query=encodeURIComponent(provider+" gần "+(origin.gps ? coordinates(origin) : origin.label));
  const fallback=<a className="locator-external" target="_blank" rel="noreferrer"
    href={"https://www.google.com/maps/search/?api=1&query="+query}>Tìm thêm trên Google Maps <ArrowUpRight size={16}/></a>;
  if(!data) return <div className="locator-loading" role="status"><LocateFixed/>Đang đối chiếu địa chỉ {provider}…</div>;
  const {stores,signals}=data;
  if(ratings) return <GoogleRatings provider={provider} origin={origin} onBack={()=>showRatings(false)}/>;
  const discover=!compact && signals?.searchEnabled && <DiscoverBranches provider={provider} origin={origin} reload={retry}/>;
  if(!stores.length) return <div className="locator-none">
    <Search size={30}/>
    <h3>{data.failed?"Chưa kết nối được với bản đồ":"Chưa thấy "+provider+" trong bán kính 50 km"}</h3>
    <p>Thử đổi điểm xuất phát hoặc kiểm tra lại tên đơn vị trên phiếu.</p>
    <button className="ops-outline" onClick={retry}>Thử lại</button>
    {discover}
    {compact ? fallback : <WarrantySignals provider={provider} result={signals} origin={origin} retry={retry} onRatings={()=>showRatings(true)}/>}
  </div>;
  const order=storeOrder(stores,mode);
  function chooseAdvice(index,scroll) {
    if(index<0)return;
    select(index);
    if(scroll)choices.current?.closest(".store-compare")?.scrollIntoView({block:"center",behavior:"smooth"});
  }
  const selected=chosen ?? order[0];
  const current=stores[selected];
  const recommended=storeOrder(stores,"smart")[0];
  const rated=stores.filter(s=>s.rating>0);
  const community=stores.length>1 && stores.every(s=>s.feedback?.total>=5);
  const different=selected!==0;
  const explanation=stores.length===1 ? "Chỉ tìm thấy một địa chỉ phù hợp trong khu vực." :
    different ? "Xa hơn điểm gần nhất "+distance(current.km-stores[0].km)+(current.rating && stores[0].rating ?
      (current.rating>stores[0].rating ? ", điểm cao hơn "+(current.rating-stores[0].rating).toFixed(1)+" sao." :
       current.rating===stores[0].rating ? ", cùng điểm Google Maps." : ", điểm thấp hơn "+(stores[0].rating-current.rating).toFixed(1)+" sao.") : ".") :
    "Gần nhất trong "+stores.length+" địa chỉ, tiết kiệm "+distance(stores[1].km-current.km)+" so với điểm kế tiếp.";
  async function preview(){
    if(trip?.points){setTrip(null);return;}
    if(routeCache.current.has(current.id)){setTrip(routeCache.current.get(current.id));return;}
    const controller=new AbortController();
    activeRoute.current=controller;
    setTrip({busy:true});
    try {
      const route=await drivingRoute(origin,current,AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]));
      if(!controller.signal.aborted){routeCache.current.set(current.id,route);setTrip(route);}
    } catch {
      if(!controller.signal.aborted) setTrip({error:true});
    }
  }
  if(compact) return <div className="locator-results">
    <Place key={current.id} store={current} origin={origin} nearest={!selected}/>
    <div className="locator-foot"><Link to={detailLink}>So sánh trên bản đồ <ArrowUpRight size={16}/></Link></div>
  </div>;

  return <div className="store-explore">
    <BranchAdvice stores={stores} provider={provider} origin={origin} onPick={chooseAdvice} onReview={onReview} enabled={signals?.searchEnabled}/>
    <div className="store-modes is-compact" role="group" aria-label="Ưu tiên cửa hàng">
      {[["smart","Cân bằng",Sparkles],["near","Gần nhất",LocateFixed],["rating","Điểm cao",Star]].map(([key,label,Icon])=>{
        const blocked = key==="rating" && !rated.length;
        return <button key={key} aria-label={label} aria-pressed={mode===key} disabled={blocked}
          onClick={()=>{setMode(key);select(null);}}>
          <span><Icon size={16}/>{label}</span>
        </button>;
      })}
    </div>
    <div className="store-compare">
      <aside className="store-options">
        <div className="store-count"><h3>Chi nhánh gần bạn</h3><b>{stores.length} địa điểm</b></div>
        <div className="store-choices" ref={choices}>
          {order.map(i=>{
            const s=stores[i];
            return <button key={s.id} aria-pressed={i===selected} onClick={()=>select(i)}>
              <span className="store-number">{i+1}</span>
              <span className="store-description">
                <strong>{s.street || s.address?.split(",")[0] || s.name}</strong>
                <small>{s.street ? s.address?.split(",").slice(1,3).join(",").trim() || s.city : s.name}</small>
                <span className="store-metrics">
                  <b>{distance(s.km)}</b>
                  {s.rating ? <span><Star size={13} fill="currentColor"/>{s.rating} <small>({s.votes?.toLocaleString("vi-VN")})</small></span> : <small>Chưa có điểm</small>}
                  {i===recommended && <em>{community || rated.length ? "Cân bằng" : "Gần nhất"}</em>}
                </span>
              </span>
              {i===selected && <CheckCircle2 size={17}/>}
            </button>;
          })}
        </div>
        {discover}
        <details className="store-method">
          <summary>Cách chọn địa điểm</summary>
          <p>{community ? "65% phản hồi riêng của chi nhánh, 35% khoảng cách." : rated.length ?
            "55% điểm chung trên Google Maps có điều chỉnh theo số lượt, 45% khoảng cách. Điểm ít đánh giá được kéo về mốc 4/5, điểm thiếu dữ liệu dùng mốc này để so sánh." :
            "Chưa có điểm để so sánh, ưu tiên địa chỉ gần nhất."} Khoảng cách tính theo đường thẳng. Thứ tự này tính tự động. Bấm “Nhờ AI chọn” để so sánh thêm phản hồi.</p>
        </details>
      </aside>
      <div className="locator-results">
        <Suspense fallback={<div className="locator-map"/>}>
          <StoreMap origin={origin} stores={stores} selected={selected} select={select} route={trip?.points}/>
        </Suspense>
        <div className="store-route">
          <button onClick={preview} disabled={trip?.busy}><Route size={16}/>{trip?.busy?"Đang tìm đường…":trip?.points?"Ẩn tuyến đường":"Vẽ đường ô tô"}</button>
          <small role="status">{trip?.points ? <><b>{distance(trip.km)} · khoảng {trip.minutes} phút</b> · <a href="https://project-osrm.org" target="_blank" rel="noreferrer">OSRM</a>, chưa tính kẹt xe</> :
            trip?.error ? "Chưa lấy được tuyến. Dùng Chỉ đường để mở Google Maps." : "Khi bấm, hai điểm được gửi đến OSRM và có thể đến FOSSGIS nếu lỗi."}</small>
        </div>
        <Place key={current.id} store={current} origin={origin} nearest={!selected} suggested={false}/>
        <div className="store-reason">
          <div><Sparkles size={16}/><p>{!current.rating && !community && "Chưa có điểm đánh giá cho địa chỉ này. "}{explanation} {current.reviews?.sample==="lowest_rating" && current.reviews.warranty>0 && "Có "+current.reviews.warranty+" bài nhắc tới bảo hành hoặc đổi trả trong mẫu điểm thấp."}</p></div>
          <button onClick={()=>feedback.current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})}>Xem đánh giá <ChevronDown size={15}/></button>
        </div>
      </div>
    </div>
    <div className="store-caveat"><p>{data.failed && "Chỉ hiển thị các địa chỉ đã lưu. "}Liên hệ trước để xác nhận chi nhánh nhận bảo hành máy của bạn.</p>{fallback}</div>
    <div ref={feedback} className="store-evidence">
      <WarrantySignals provider={provider} store={current} result={signals} origin={origin} retry={retry} onReview={onReview} onRatings={()=>showRatings(true)}/>
    </div>
  </div>;
}

function MapIntro({ record, compact }) {
  return <div className="locator-intro">
    <img src="/assets/hero-shop-1440.webp" srcSet="/assets/hero-shop-720.webp 720w, /assets/hero-shop-1440.webp 1440w"
      sizes="(max-width: 800px) 94vw, 58vw" alt=""/>
    <small className="locator-photo-label">Ảnh minh họa</small>
    <div>
      {!compact && <div className="ops-kicker">Bản đồ bảo hành</div>}
      <h3>{!record ? "Chọn thiết bị để bắt đầu" : !record.warrantyProvider ? "Bổ sung đơn vị bảo hành" : "Tìm " + record.warrantyProvider + " gần bạn"}</h3>
      <p>{!record ? "Thiết bị này chưa có trong hồ sơ của bạn." : !record.warrantyProvider ? "Điền tên đơn vị tiếp nhận trên phiếu bảo hành của máy." : "Chọn điểm xuất phát để so sánh khoảng cách, đánh giá và xem đường đi trong bán kính 50 km."}</p>
    </div>
  </div>;
}

function Device({ record, ordered, onChange, onUpdate }) {
  const model=record?.category+" "+record?.productName;
  const Icon = /điện thoại|iphone|smartphone/i.test(model) ? Smartphone : /âm thanh|airpods|tai nghe/i.test(model) ? Headphones : Laptop;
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
      <Link className="device-news-link" to={"/news?device=" + encodeURIComponent(record.productName)}>
        Bài báo và lỗi thường gặp <ArrowUpRight size={16}/>
      </Link>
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
    <div className={"locator-layout"+(provider && location.origin && !compact ? " is-exploring" : "")}>
      <div className="locator-panel">
        <Device record={record} ordered={ordered} onChange={setChoice} onUpdate={onUpdate}/>
        <LocationPicker location={location}/>{record && <PrepareWarranty key={record._id} record={record}/>}
      </div>
      {provider && location.origin ?
        <Results key={provider + coordinates(location.origin)} provider={provider} origin={location.origin} compact={compact} detailLink={detailLink}/> :
        <MapIntro record={record} compact={compact}/>}
    </div>
  </section>;
}
