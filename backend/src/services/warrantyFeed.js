import sax from "sax";
import { createHash } from "node:crypto";

export const digest = value => createHash("sha256").update(value).digest("hex");
export const day = 86400000;
export const normalize = value => String(value || "").toLowerCase().normalize("NFD")
  .replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();
const brands = {
  cellphones: ["cellphones", "cellphone s"], fptshop: ["fpt shop", "fptshop"],
  thegioididong: ["the gioi di dong", "thegioididong", "tgdd"],
  dienmayxanh: ["dien may xanh", "dienmayxanh", "dmx"],
  dienthoaivui: ["dien thoai vui", "dienthoaivui"],
  hoanghamobile: ["hoang ha mobile", "hoanghamobile"], phongvu: ["phong vu", "phongvu"]
};

export function brandKey(name) {
  const key = normalize(name).replaceAll(" ", "");
  return Object.keys(brands).find(k => brands[k].some(alias => alias.replaceAll(" ", "") === key));
}

export function safeLink(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.href.length > 1200) return;
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
    }
    return url.href;
  } catch { return; }
}

// Streaming XML, no DOM, DTDs, linked pages or external entities.
export async function parseFeed(body) {
  const parser = sax.parser(true, { lowercase: false, strictEntities: true });
  const items = [], stack = [];
  let item, field, bytes = 0, count = 0;
  parser.ondoctype = () => { throw Error("DTD"); };
  parser.onopentag = ({ name, attributes }) => {
    if (stack.length >= 32) throw Error("depth");
    if (!stack.length && !["rss","feed","rdf:RDF"].includes(name)) throw Error("format");
    stack.push(name);
    if (!item && ["item","entry"].includes(name)) {
      item = { depth: stack.length };
      if (++count > 500) throw Error("items");
    } else if (item && stack.length === item.depth + 1) {
      field = name;
      if (name === "source") item.publisherUrl = attributes.url;
      if (name === "link" && attributes.href && (!attributes.rel || attributes.rel === "alternate")) {
        item.link = attributes.href;
      }
    }
  };
  parser.ontext = parser.oncdata = text => {
    if (item && ["title","description","summary","content:encoded","content","link","published","pubDate","dc:date"].includes(field)) {
      item[field] = ((item[field] || "") + text).slice(0, 5000);
    }
  };
  parser.onclosetag = () => {
    if (item && stack.length === item.depth) {
      items.push(item);
      item = null;
    }
    stack.pop();
    if (item && stack.length === item.depth) field = null;
  };
  const decoder = new TextDecoder("utf-8", { fatal:true });
  for await (const chunk of body) {
    bytes += chunk.length;
    if (bytes > 1500000) throw Error("size");
    parser.write(decoder.decode(chunk, { stream:true }));
  }
  parser.write(decoder.decode()).close();
  if (!bytes) throw Error("empty");
  return items;
}

const clean = s => s.replace(/<[^>]{0,500}>/g, " ").replace(/&(?:#\d+|\w+);/g," ")
  .replace(/https?:\/\/\S+|\S+@\S+|\+?\d(?:[ .-]?\d){8,}/gi, " ")
  .replace(/\s+/g, " ").trim().slice(0, 1800);

export function candidate(item, source, now = Date.now()) {
  if (source.site) {
    const publisherUrl = safeLink(item.publisherUrl);
    if (!publisherUrl) return;
    const host = new URL(publisherUrl).hostname;
    if (host !== source.site && !host.endsWith("." + source.site)) return;
  }
  const url = safeLink(item.link?.trim());
  const published = new Date(item.pubDate || item.published || item["dc:date"]);
  if (!url || !Number.isFinite(+published) || +published > now || +published < now - 365*day) return;
  const publisher = source.news ? item.title?.match(/ - ([^-]{1,60})$/)?.[1] : null;
  const headline = publisher ? item.title.slice(0,-publisher.length-3) : item.title;
  const text = clean([headline, !source.news && (item["content:encoded"] || item.content || item.description || item.summary)].filter(Boolean).join(" "));
  const words = " " + normalize(text) + " ";
  if (words.length < 35 || !/\b(bao hanh|tiep nhan sua chua|tra may|cho linh kien|doi tra|tu choi doi)\b/.test(words)
    || /\b(affiliate|ma giam gia|san sale|dat truoc|tra gop|khuyen mai|lien he mua|tuyen dung|cu dep|cu tray xuoc|gia re|da kich hoat)\b/.test(words)) return;
  if (source.news && !/\b(khieu nai|tu choi|phan anh|tranh chap|cho doi|tre hen|kinh nghiem|bi giu|bao hanh cham|buc xuc|ac mong|khong doi|khong duoc doi|that vong|hen toi hen lui|cham tre|khong bao hanh|trai nghiem|hai long|nhiet tinh|uy tin khong|bao hanh nhanh|di bao hanh|mang may|gui bao hanh|duoc doi moi|da bao hanh|nhan lai may|cho linh kien)\b/.test(words)) return;
  const matches = Object.keys(brands).filter(key => brands[key].some(alias => words.includes(" " + alias + " ")));
  if (matches.length > 1 || (source.brand && matches.length && !matches.includes(source.brand))) return;
  const brand = source.brand || matches[0];
  if (!brand || (source.expectedBrand && brand !== source.expectedBrand)) return;
  const branch = source.branch || (!source.news && identifyAddress(text, brand)) || "";
  const channel = source.site ? (source.site==="voz.vn" ? "VOZ" : "Facebook") :
    ["Facebook","VOZ","Tinhte.vn","Tinh tế","Reddit","YouTube"].find(name=>normalize(name)===normalize(publisher));
  const themes = [
    ["exchange",/\b(doi tra|tu choi doi|duoc doi moi|khong duoc doi)\b/],
    ["parts",/\b(linh kien|thay pin|thay man hinh)\b/],
    ["speed",/\b(tre hen|cho doi|cham tre|bao hanh nhanh|hen toi hen lui|bao hanh cham)\b/],
    ["staff",/\b(nhan vien|thai do|tu van vien)\b/],
    ["policy",/\b(tu choi|dieu kien|chinh sach|khong bao hanh)\b/]
  ];
  return { _id: digest(url), fingerprint:digest(words), brand, branch, url, published,channel:channel || "",
    subject:themes.find(([,pattern])=>pattern.test(words))?.[0] || "warranty",
    expiresAt:new Date(+published + 365*day), text };
}

export function addressKey(street, city) {
  const line = normalize(street).replace(/^so /,"").replace(/^(\d+[a-z]?) duong /,"$1 ");
  const region = normalize(city).replace(/^(thanh pho|tp|tinh) /,"").replace(/^(hcm|tphcm)$/,"ho chi minh");
  if (!/^\d+[a-z]? [a-z0-9 ]{4,80}$/.test(line) || !region) return "";
  return "addr:" + digest(line + "|" + region);
}

// Require one explicit brand + street number + street + city. Never infer from proximity.
export function identifyAddress(text, brand) {
  const parts = text.split(/[,;\n]/).map(normalize);
  const keys = new Set();
  const pattern = new RegExp("(?:^| )(?:" + brands[brand].join("|") + ") ((?:so )?\\d+[a-z]? .+)$");
  for (let i=0; i<parts.length-1; i++) {
    const street = parts[i].match(pattern)?.[1];
    if (!street) continue;
    const region = parts.slice(i+1,i+4).map(s => s.match(/^(?:tp |thanh pho )?(?:hcm|tphcm|ho chi minh|ha noi|da nang|can tho|hai phong)\b/)?.[0]).find(Boolean);
    const key = addressKey(street, region);
    if (key) keys.add(key);
  }
  return keys.size === 1 ? [...keys][0] : "";
}

export async function fetchFeed(source, state = {}, request = fetch) {
  const headers = { Accept:"application/rss+xml, application/atom+xml, application/xml", "User-Agent":"WarrantyOpsRSS/1.0" };
  if (state.etag) headers["If-None-Match"] = state.etag;
  if (state.modified) headers["If-Modified-Since"] = state.modified;
  const res = await request(source.url, { headers, redirect:"error", signal:AbortSignal.timeout(12000) });
  if (res.status === 304) return { unchanged:true };
  if (res.status !== 200 || Number(res.headers.get("content-length")) > 1500000) {
    await res.body?.cancel();
    const err = Error("HTTP " + res.status);
    const delay = res.headers.get("retry-after");
    if (delay) err.retry = Number.isFinite(+delay) ? +delay*1000 : Date.parse(delay)-Date.now();
    throw err;
  }
  const items = await parseFeed(res.body);
  return { items, etag:res.headers.get("etag"), modified:res.headers.get("last-modified") };
}
