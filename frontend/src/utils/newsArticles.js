export const webLink = url => /^https?:\/\/[^/\s]+/i.test(url || "");

export function articles(sources = []) {
  const seen = new Set();
  return sources.filter(s => {
    if (!s.title || !webLink(s.url) || seen.has(s.url)) return false;
    seen.add(s.url);
    return true;
  }).map(s => ({
    id: s.url, url: s.url, title: s.title, snippet: s.snippet,
    source: s.source, imageUrl: webLink(s.imageUrl) ? s.imageUrl : "",
    kind: s.channel?.startsWith("news_") ? "Báo chí" : "Cộng đồng",
    date: s.publishedAt?.slice(0, 10).split("-").reverse().join("/")
  }));
}
