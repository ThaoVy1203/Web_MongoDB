import { FolioTitle } from "../../components/common/Folio";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Bookmark, BatteryCharging, Camera, ChevronDown, ClipboardCheck, Monitor, ScanLine, Volume2, Wifi, Thermometer, RefreshCw, Search, X } from "lucide-react";
import { recordsApi } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useDeviceInsights } from "../../hooks/useDeviceInsights";
import { articles, webLink } from "../../utils/newsArticles";
import { Cover, guides } from "./NewsStories";

const filters = ["Tất cả", "Báo chí", "Cộng đồng", "Cẩm nang", "Đã lưu"];

function readSaved(key) {
  try {
    const items = JSON.parse(localStorage.getItem(key));
    return Array.isArray(items) ? items.map(s => guides.find(g => g.id === s.id) ||
      (s.url === s.id && webLink(s.url) ? { ...s, action: undefined, sections: undefined } : null)).filter(Boolean) : [];
  } catch { return []; }
}

function checkIcon(title) {
  if (/màn hình|display/i.test(title)) return Monitor;
  if (/pin|sạc|nguồn/i.test(title)) return BatteryCharging;
  if (/camera/i.test(title)) return Camera;
  if (/loa|micro/i.test(title)) return Volume2;
  if (/wi-fi|kết nối/i.test(title)) return Wifi;
  if (/nhiệt|quạt/i.test(title)) return Thermometer;
  return ScanLine;
}

function DeviceChecks({ insight, device, hasNews }) {
  const [done, setDone] = useState([]);
  const tasks = insight.preExpiryChecklist || [];
  const general = !hasNews || insight.generalChecks;
  return <section className="device-notes">
    <header>
      <h2>{general ? "Gợi ý kiểm tra chung" : "Gợi ý kiểm tra cho " + device}</h2>
      <p>{general ? "Chọn một mục để tự kiểm tra " + device + ". Đây là hướng dẫn chung cho thiết bị." :
        "Chọn dấu hiệu bạn gặp để xem cách kiểm tra trên máy."}</p>
    </header>
    <div className="check-topics">
      {insight.topCommonIssues.map((issue, i) => {
        const Icon = checkIcon(issue.title);
        return <details key={i} name="device-check">
          <summary><Icon size={19}/>{issue.title}<ChevronDown size={17}/></summary>
          <p>{issue.symptoms}</p>
        </details>;
      })}
    </div>
    {!!tasks.length && <details className="press-notes">
      <summary><ClipboardCheck size={19}/>Trước khi hết bảo hành
        <span>{done.length}/{tasks.length}</span><ChevronDown size={17}/></summary>
      {tasks.map((task,i) => <label key={i}>
        <input type="checkbox" checked={done.includes(i)} onChange={e =>
          setDone(e.target.checked ? [...done, i] : done.filter(n => n !== i))}/>
        <span>{task}</span>
      </label>)}
    </details>}
  </section>;
}

function Byline({ story }) {
  return <div className="press-byline"><span className="press-tag">{story.topic || story.kind}</span>
    <span>{story.source}</span>{story.date && <span>{story.date}</span>}
  </div>;
}

function Reader({ story, close, bookmark }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="press-reader" aria-labelledby="reader-title"
    onCancel={close} onClick={e => { if (e.target === ref.current) close(); }}>
    <article>
      <div className="press-tools"><span>{story.sections ? "Cẩm nang WarrantyOps" : "Xem nhanh"}</span>
        {bookmark}<button aria-label="Đóng bài viết" onClick={close}><X size={20}/></button>
      </div>
      <Byline story={story}/>
      <h2 id="reader-title">{story.title}</h2>
      <p>{story.snippet}</p>
      {story.imageUrl && <Cover story={story} eager/>}
      {story.sections?.map(([title, body]) => <section key={title}><h3>{title}</h3><p>{body}</p></section>)}
      {story.action ? <Link className="ops-primary" to={story.action[1]}>{story.action[0]} <ArrowUpRight size={16}/></Link>
        : <a className="ops-primary" href={story.url} target="_blank" rel="noreferrer">Đọc bài gốc <ArrowUpRight size={16}/></a>}
    </article>
  </dialog>;
}

export default function NewsPage() {
  const { user, loading } = useAuth();
  const storageKey = "wops:reading:" + (user?.userId || user?.email || "guest");
  return loading ? <p>Đang mở bản tin…</p> : <NewsFeed key={storageKey} storageKey={storageKey} personal={user?.role === "customer"}/>;
}

function NewsFeed({ storageKey, personal }) {
  const [params, setParams] = useSearchParams();
  const [records, setRecords] = useState([]);
  const [recordsError, setRecordsError] = useState(false);
  const [filter, setFilter] = useState(filters[0]);
  const [months, setMonths] = useState(12);
  const [saved, setSaved] = useState(() => readSaved(storageKey));
  const [saveError, setSaveError] = useState(false);
  const [reader, setReader] = useState(null);
  const story = reader || guides.find(g => g.id === params.get("story"));
  const { insight, loading, error, analyze, refresh, reset } = useDeviceInsights();
  const preferred = records.find(r => r.computedStatus === "expiring") || records[0];
  const device = params.get("device")?.trim() || preferred?.productName || "";
  const category = records.find(r => r.productName === device)?.category || "";

  useEffect(() => {
    if (!personal) return;
    let active = true;
    recordsApi.list({ status: "all", mine: "true" }).then(res => {
      if (active) setRecords((res.data || []).filter(r => r.productName));
    }).catch(() => { if (active) setRecordsError(true); });
    return () => { active = false; };
  }, [personal]);

  useEffect(() => {
    if (device) analyze(device, category, { timeframeMonths: months });
    return reset;
  }, [device, category, months, analyze, reset]);

  const choose = name => {
    if (name.trim().length < 2) return;
    setParams({ device: name.trim() });
    setFilter(filters[0]);
  };

  function bookmark(item) {
    const marked = saved.some(s => s.id === item.id);
    function toggle() {
      const next = marked ? saved.filter(s => s.id !== item.id) : [item, ...saved];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
        setSaved(next);
        setSaveError(false);
      } catch { setSaveError(true); }
    }
    return <button className="press-bookmark" aria-pressed={marked} onClick={toggle}
      aria-label={(marked ? "Bỏ lưu " : "Lưu ") + item.title}>
      <Bookmark size={18} fill={marked ? "currentColor" : "none"}/>
    </button>;
  }

  const news = articles(insight?.sources);
  const all = [...news, ...guides];
  const visible = filter === "Đã lưu" ? saved : filter === filters[0] ? all : all.filter(s => s.kind === filter);
  const textOnly = visible.filter(s => !s.sections);
  const compact = textOnly.length > 0 && textOnly.every(item => !item.imageUrl)
    && (filter !== "Đã lưu" || textOnly.length === visible.length);
  const remaining = compact ? visible.filter(s => s.sections) : visible.slice(4);
  const showNews = !["Cẩm nang", "Đã lưu"].includes(filter);
  const status = loading ? "Đang tìm tin cho " + device + "…" : error ||
    (device && !news.length ? "Chưa có bài báo hoặc thảo luận khớp với " + device + " trong " + months + " tháng qua." :
    !device ? (recordsError ? "Chưa tải được hồ sơ. " : "") + "Nhập tên dòng máy để tìm bài báo và thảo luận liên quan." : "");

  function card(item, lead = false) {
    return <article className={lead ? "press-lead" : "press-item"} key={item.id}>
      <Cover story={item} eager={lead}/>
      <div>
        <Byline story={item}/>
        <h2><button onClick={() => setReader(item)}>{item.title}</button></h2>
        {item.snippet && ![item.title, item.title + " " + item.source].includes(item.snippet.trim()) && <p>{item.snippet}</p>}
      </div>
      {bookmark(item)}
    </article>;
  }

  return <div className="press">
    <header className="press-heading">
      <FolioTitle number="05" label="Báo chí & cộng đồng" accent="thiết bị">Bản tin</FolioTitle>
      <form key={device} onSubmit={e => {e.preventDefault(); choose(e.currentTarget.elements.model.value);}}>
        <input type="search" name="model" required minLength={2} pattern=".*\S.*\S.*" maxLength={120}
          defaultValue={device} aria-label="Tên dòng máy" placeholder="Nhập tên dòng máy…"/>
        <button aria-label="Tìm tin"><Search size={19}/></button>
      </form>
    </header>
    <div className="press-controls">
      {records.length > 0 && <select aria-label="Thiết bị trong hồ sơ" value={device} onChange={e => choose(e.target.value)}>
        {[...new Set([device,...records.map(r => r.productName)])].map(name => <option key={name}>{name}</option>)}
      </select>}
      {device && <>
        <select aria-label="Khoảng thời gian" value={months} onChange={e => setMonths(Number(e.target.value))}>
          <option value="12">12 tháng qua</option><option value="6">6 tháng qua</option>
        </select>
        <button onClick={refresh} disabled={loading} aria-label="Tải lại tin" title="Tải lại tin"><RefreshCw size={16}/></button>
      </>}
    </div>
    <div className="press-filters">
      {filters.map(label => <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>
        {label === "Đã lưu" ? <><Bookmark size={16}/> Đã lưu ({saved.length})</> : label}
      </button>)}
    </div>
    {showNews && status && <p className="press-status" role="status">{status}</p>}
    {showNews && insight?.deviceName === device && !!insight.topCommonIssues?.length &&
      <DeviceChecks key={device + months + insight.fetchedAt} insight={insight} device={device} hasNews={news.length > 0}/>}
    {saveError && <p role="alert">Không lưu được bài. Hãy kiểm tra bộ nhớ trình duyệt.</p>}
    {compact ? <div className="press-front flat-news" key={filter}>{textOnly.map(s => card(s))}</div> :
      visible.length > 0 ? <div className="press-front" key={filter}>
      {card(visible[0], true)}
      {visible.length > 1 && <div className="press-side">{visible.slice(1,4).map(s => card(s))}</div>}
    </div> : !loading && <p className="py-8">{filter === "Đã lưu" ? "Nhấn biểu tượng đánh dấu trên bài viết để lưu vào trình duyệt này." : !status && "Chưa có bài thuộc mục này."}</p>}
    {remaining.length > 0 && <div className="press-grid">{remaining.map(s => card(s))}</div>}
    {story && <Reader story={story} bookmark={bookmark(story)} close={() => {
      setReader(null);
      if (params.has("story")) {
        const next = new URLSearchParams(params);
        next.delete("story");
        setParams(next, { replace: true });
      }
    }}/>}
  </div>;
}
