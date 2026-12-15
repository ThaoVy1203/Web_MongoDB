import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  ExternalLink,
  Check,
  TrendingUp,
  Activity,
  ShieldCheck,
  Newspaper,
} from "lucide-react";
import { Modal } from "../common/Modal";
import { useDeviceInsights } from "../../hooks/useDeviceInsights";

const QUICK_MODELS = ["Acer Nitro 5", "Dell XPS 15 9530", "MacBook Pro M3", "iPhone 15 Pro Max"];

const TREND_META = {
  rising: {
    label: "Xu hướng bảo hành tăng gần đây",
    dot: "bg-rose-500",
    icon: TrendingUp,
  },
  stable: {
    label: "Mức độ phát sinh lỗi ổn định",
    dot: "bg-amber-500",
    icon: Activity,
  },
  low: {
    label: "Ít phản ánh lỗi diện rộng",
    dot: "bg-emerald-500",
    icon: ShieldCheck,
  },
};

export const DeviceInsightsModal = ({ open, onClose, deviceName = "", category = "" }) => {
  const [query, setQuery] = useState(deviceName || "Acer Nitro 5");
  const [timeframeMonths, setTimeframeMonths] = useState(6);
  const { insight, loading, error, analyze, refresh } = useDeviceInsights();

  useEffect(() => {
    if (!open) return;
    const target = (deviceName || "").trim() || "Acer Nitro 5";
    setQuery(target);
    analyze(target, category, { timeframeMonths });
  }, [open, deviceName, category, timeframeMonths, analyze]);

  const handleSearch = (e) => {
    e.preventDefault();
    analyze(query, category, { timeframeMonths });
  };

  const handleSwitchTimeframe = (months) => {
    setTimeframeMonths(months);
    if (query.trim().length >= 2) {
      analyze(query, category, { timeframeMonths: months });
    }
  };

  const trend = TREND_META[insight?.warrantyTrend] || TREND_META.stable;

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-2xl"
      title="Phân tích Lỗi & Xu hướng Bảo hành"
      subtitle="Tổng hợp bài báo và thảo luận công khai theo dòng máy"
    >
      <div className="space-y-6">
        {/* Search any device directly */}
        <form onSubmit={handleSearch} className="space-y-2.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nhập tên thiết bị (VD: Acer Nitro 5, ThinkPad X1...)"
                className="w-full pl-11 pr-4 py-2.5 rounded-full bg-mist text-sm text-ink placeholder:text-muted focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D1D1F]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="editorial-pill-btn px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-medium cursor-pointer disabled:opacity-60 shrink-0"
            >
              {loading ? "Đang quét..." : "Phân tích"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <div className="flex flex-wrap items-center gap-1.5">
              <span>Thử nhanh:</span>
              {QUICK_MODELS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setQuery(m);
                    analyze(m, category, { timeframeMonths });
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-mist hover:bg-brand hover:text-white text-ink transition-colors cursor-pointer"
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="inline-flex p-0.5 rounded-full bg-mist">
              {[
                { m: 6, label: "6 tháng" },
                { m: 12, label: "12 tháng" },
              ].map((opt) => (
                <button
                  key={opt.m}
                  type="button"
                  onClick={() => handleSwitchTimeframe(opt.m)}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    timeframeMonths === opt.m
                      ? "bg-brand text-white"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </form>

        {/* Loading skeleton */}
        {loading && (
          <div className="space-y-3 py-2">
            <div className="h-24 rounded-2xl bg-mist animate-pulse" />
            <div className="h-36 rounded-2xl bg-mist animate-pulse" />
            <p className="text-center text-xs text-muted">
              Đang thu thập bài viết mới nhất &amp; tổng hợp lỗi phổ biến cho &ldquo;{query}&rdquo;...
            </p>
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="rounded-2xl bg-rose-50 px-5 py-4 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Result */}
        {!loading && insight && (
          <div className="space-y-6">
            {/* Trend Summary Card */}
            <div className="rounded-2xl bg-[#111111] text-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A1A6]">
                <span className="inline-flex items-center gap-2 text-white font-medium">
                  <span className={`w-2 h-2 rounded-full ${trend.dot}`} />
                  {trend.label}
                </span>
                <div className="flex items-center gap-2">
                  <span>{insight.provider}</span>
                  <button
                    type="button"
                    onClick={refresh}
                    title="Quét dữ liệu mới nhất"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Quét mới</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-base sm:text-lg font-semibold leading-snug text-white">
                  {insight.trendHeadline}
                </h4>
                <p className="text-[13px] text-[#D2D2D7] leading-relaxed">
                  {insight.trendSummary}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10 text-xs">
                <div>
                  <div className="text-muted">Bài viết đã quét</div>
                  <div className="text-base font-semibold mt-0.5 tabular-nums">
                    {insight.articleCount}
                  </div>
                </div>
              </div>
            </div>

            {/* Top Common Issues */}
            <div className="space-y-3">
              <h5 className="text-xs font-semibold text-muted uppercase tracking-wider">
                Lỗi gặp nhiều nhất gần đây
              </h5>
              <div className="space-y-2.5">
                {(insight.topCommonIssues || []).map((issue, idx) => (
                  <div
                    key={`${issue.title}-${idx}`}
                    className="rounded-2xl bg-mist p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-ink">{issue.title}</span>
                      <span className="font-mono text-xs font-semibold text-ink shrink-0">
                        {issue.sharePercent}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{ width: `${Math.min(100, issue.sharePercent)}%` }}
                      />
                    </div>
                    {issue.symptoms && (
                      <p className="text-xs text-muted leading-relaxed">{issue.symptoms}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Pre-expiry Checklist */}
            {insight.preExpiryChecklist?.length > 0 && (
              <div className="space-y-2.5">
                <h5 className="text-xs font-semibold text-muted uppercase tracking-wider">
                  Nên kiểm tra trước khi hết hạn bảo hành
                </h5>
                <div className="rounded-2xl border border-black/[0.08] p-4 space-y-2">
                  {insight.preExpiryChecklist.map((tip, i) => (
                    <div key={i} className="flex items-start gap-2.5 text-xs text-ink">
                      <Check className="w-3.5 h-3.5 text-ink shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{tip}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Real Cited Articles */}
            {insight.sources?.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted uppercase tracking-wider">
                  <span className="inline-flex items-center gap-1.5">
                    <Newspaper className="w-3.5 h-3.5" />
                    <span>
                      Cộng đồng hãng &amp; thảo luận gần đây ({insight.sources.length})
                    </span>
                  </span>
                  {insight.brandDetected && (
                    <span className="text-xs font-medium normal-case tracking-normal text-ink">
                      Nguồn ưu tiên: {insight.brandDetected}
                    </span>
                  )}
                </div>
                <Link className="ops-text-link" to={"/news?device=" + encodeURIComponent(insight.deviceName || query)}>Mở bản tin thiết bị ↗</Link>
                <div className="divide-y divide-black/[0.06] rounded-2xl border border-black/[0.08] px-4">
                  {insight.sources.map((src, i) => {
                    const channelLabel =
                      src.channel === "brand_community"
                        ? "Community hãng"
                        : src.channel === "reddit"
                          ? "Reddit EN"
                          : src.lang === "en"
                            ? "Quốc tế EN"
                            : "VN";
                    return (
                      <a
                        key={`${src.url}-${i}`}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="py-3 flex items-start justify-between gap-3 hover:opacity-75 transition-opacity"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-medium text-ink line-clamp-2">
                            {src.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                            <span className="font-medium text-ink">{channelLabel}</span>
                            <span>·</span>
                            <span>{src.source}</span>
                            {src.publishedAt && (
                              <>
                                <span>·</span>
                                <span className="font-mono">{src.publishedAt}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-muted shrink-0 mt-0.5" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
