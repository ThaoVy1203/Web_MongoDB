import { RecordFilters } from "../../components/common/RecordFilters";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  QrCode,
  Plus,
  ChevronRight,
  MapPin,
  Calendar,
  TrendingUp,
  Navigation,
} from "lucide-react";
import { recordsApi } from "../../api/client";
import { formatDateVN, getRecordStatusMeta } from "../../utils/format";
import { CertificateStudioModal } from "../../components/certificate/CertificateStudioModal";
import { StoreFinder } from "../../components/StoreFinder";
import { ProviderField } from "../../components/common/ProviderField";
import { useAuth } from "../../context/AuthContext";
import { DeviceInsightsModal } from "../../components/ai/DeviceInsightsModal";
import { Modal } from "../../components/common/Modal";
import { useToast } from "../../context/ToastContext";

const CATEGORY_LIST = [
  "Laptop/Máy tính",
  "Điện thoại",
  "Màn hình",
  "Thiết bị âm thanh",
  "Linh kiện",
  "Thiết bị gia dụng",
  "Phụ kiện",
  "Khác",
];

export const HomePage = ({ storesOnly = false }) => {
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [loadError, setLoadError] = useState("");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [recordFilter, setRecordFilter] = useState(searchParams.get("filter") === "expiring" ? "expiring" : "all");

  // Modals
  const [studioRecord, setStudioRecord] = useState(null);
  const [insightTarget, setInsightTarget] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newForm, setNewForm] = useState({
    serialNumber: "",
    productName: "",
    category: "Laptop/Máy tính",
    customerName: "",
    customerPhone: "",
    warrantyProvider: "",
    purchaseDate: "",
    periodMonths: 12,
  });

  const openNewsroomForDevice = rec => navigate("/news?device=" + encodeURIComponent(rec.productName));

  const fetchWorkspace = async () => {
    setLoading(true);
    try {
      const res = await recordsApi.list({ status: "all", mine: "true" });
      const list = res.data || [];
      setLoadError("");
      setRecords(list);
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) fetchWorkspace();
  }, [authLoading, user?.userId]);

  const handleQuickCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await recordsApi.create(newForm);
      toast.success(res.message);
      setCreateOpen(false);
      setNewForm({
        serialNumber: "",
        productName: "",
        category: "Laptop/Máy tính",
        customerName: "",
        customerPhone: "",
        warrantyProvider: "",
        purchaseDate: "",
        periodMonths: 12,
      });
      fetchWorkspace();
      setStudioRecord(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const filteredRecords = records.filter((r) => {
    const matchStatus = recordFilter === "all" || r.computedStatus === recordFilter;
    const q = searchText.trim().toLowerCase();
    const matchQ =
      !q ||
      r.productName?.toLowerCase().includes(q) ||
      r.serialNumber?.toLowerCase().includes(q) ||
      r.wbCode?.toLowerCase().includes(q) ||
      r.customerName?.toLowerCase().includes(q) ||
      r.warrantyProvider?.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const expiring = records.filter(r => r.computedStatus === "expiring");
  const counts = { all: records.length };
  for (const record of records) counts[record.computedStatus] = (counts[record.computedStatus] || 0) + 1;
  const updateRecord = updated => setRecords(list => list.map(r => r._id === updated._id ? updated : r));
  if (searchParams.get("tab") === "ai") return <Navigate to="/stores" replace />;
  if (loadError) return <div role="alert" className="panel p-6">{loadError} <button onClick={fetchWorkspace} className="text-brand">Thử lại</button></div>;
  if (storesOnly) return (
    <div className="space-y-6">
      <header className="locator-heading">
        <div><div className="ops-kicker">Dịch vụ bảo hành</div>
          <h1>Tìm cửa hàng bảo hành</h1>
        </div>
        <Link className="ops-outline" to={records.length ? "/my-devices" : "/my-devices?add=1"}>{records.length ? "Thiết bị của tôi" : "Thêm thiết bị"} <span aria-hidden="true">↗</span></Link>
      </header>
      {loading ? <p>Đang tải thiết bị…</p> : records.length ?
        <StoreFinder records={records} serial={searchParams.get("serial")} onUpdate={updateRecord} /> :
        <div className="ops-empty-map"><img src="/assets/city.webp" alt="" />Bạn chưa có hồ sơ. <Link className="ops-primary" to="/my-devices?add=1">Thêm thiết bị →</Link></div>}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="ops-heading" id="workspace-tabs">
        <div className="space-y-2">
          <div className="ops-kicker">Không gian cá nhân</div>
          <h1>Hồ sơ bảo hành</h1>
          <p className="text-muted">Tra cứu giấy tờ và kiểm tra thiết bị cần bảo hành sớm.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="ops-outline" to="/news">Bản tin thiết bị</Link>
          <button className="ops-primary" onClick={() => setCreateOpen(true)}><Plus size={17}/> Thêm hồ sơ</button>
        </div>
      </div>

      {!loading && expiring.length > 0 &&
        <StoreFinder compact records={expiring} onUpdate={updateRecord} />}

        <motion.div
          key="vault-view"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6"
        >
          <RecordFilters status={recordFilter} setStatus={setRecordFilter} counts={counts} query={searchText} setQuery={setSearchText}/>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-56 rounded-2xl bg-mist animate-pulse" />
              ))}
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="rounded-2xl bg-mist py-16 px-6 text-center space-y-2">
              <p className="text-base font-semibold text-ink">
                Chưa có hồ sơ phù hợp
              </p>
              <p className="text-sm text-muted">
                Thử đổi bộ lọc hoặc thêm giấy bảo hành.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredRecords.map((rec) => {
                const meta = getRecordStatusMeta(rec.computedStatus, rec.daysRemaining);
                return (
                  <div
                    key={rec._id}
                    className="apple-card panel p-5 flex flex-col justify-between gap-6"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-muted">{rec.wbCode}</span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-base font-semibold text-ink leading-snug line-clamp-2">
                          {rec.productName}
                        </h3>
                        <div className="font-mono text-xs text-muted">{rec.serialNumber}</div>
                      </div>

                      <div className="space-y-2 pt-2 text-xs text-muted">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-muted shrink-0" />
                          <span>
                            {rec.customerName} · Hạn {formatDateVN(rec.endDate)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin size={15} className="shrink-0"/>
                          {rec.warrantyProvider || "Chưa có đơn vị bảo hành"}
                        </div>

                        {/* Warranty Validity Progress Bar */}
                        <div className="pt-1.5 space-y-1">
                          <div className="flex items-center justify-between text-xs text-muted">
                            <span>Thời hạn đã qua</span>
                            <span className="font-mono font-semibold text-ink">
                              {rec.percentPassed ?? 0}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-black/[0.08] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${meta.barClass}`}
                              style={{ width: `${Math.min(100, Math.max(2, rec.percentPassed ?? 0))}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-black/[0.06]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setStudioRecord(rec)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-brand hover:text-white text-xs font-medium text-ink transition-colors cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Thẻ QR</span>
                        </button>
                        <Link
                          to={`/stores?serial=${encodeURIComponent(rec.serialNumber)}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-brand hover:text-white text-xs font-medium text-ink transition-colors"
                          title="Tìm cửa hàng của đơn vị bảo hành"
                        >
                          <Navigation className="w-3.5 h-3.5 text-current" />
                          <span>Tìm cửa hàng</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => openNewsroomForDevice(rec)}
                          title="Xem lỗi phổ biến & bài viết cộng đồng về dòng máy này"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-brand hover:text-white text-xs font-medium text-muted transition-colors cursor-pointer"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>Lỗi hay gặp</span>
                        </button>
                      </div>
                      <Link
                        to={`/lookup?q=${encodeURIComponent(rec.serialNumber)}`}
                        className="inline-flex items-center gap-0.5 text-xs font-medium text-ink hover:text-muted transition-colors shrink-0"
                      >
                        <span>Chi tiết</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </motion.div>
      {/* Certificate Studio Modal */}
      <CertificateStudioModal
        open={Boolean(studioRecord)}
        onClose={() => setStudioRecord(null)}
        record={studioRecord}
      />

      {/* Plug-and-play AI Device Warranty Insights Modal */}
      <DeviceInsightsModal
        open={Boolean(insightTarget)}
        onClose={() => setInsightTarget(null)}
        deviceName={insightTarget?.productName || ""}
        category={insightTarget?.category || ""}
      />

      {/* Quick Issue New Certificate Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Thêm giấy bảo hành"
        subtitle="Nhập thông tin trên giấy để nhận cảnh báo trước 30 ngày."
      >
        <form onSubmit={handleQuickCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Số Serial / IMEI *
              </label>
              <input
                required
                minLength={3}
                value={newForm.serialNumber}
                onChange={(e) => setNewForm({ ...newForm, serialNumber: e.target.value })}
                placeholder="VD: DLXPS-2026-998"
                className="w-full px-4 py-2.5 rounded-xl bg-mist border border-transparent text-sm font-mono uppercase focus:bg-white focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Nhóm thiết bị
              </label>
              <select
                value={newForm.category}
                onChange={(e) => setNewForm({ ...newForm, category: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-mist border border-transparent text-sm focus:bg-white focus:outline-none focus:border-brand"
              >
                {CATEGORY_LIST.map((cat) => (
                  <option key={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">
              Tên thiết bị đầy đủ *
            </label>
            <input
              required
              minLength={2}
              value={newForm.productName}
              onChange={(e) => setNewForm({ ...newForm, productName: e.target.value })}
              placeholder="VD: MacBook Air 15 M3 16GB/512GB"
              className="w-full px-4 py-2.5 rounded-xl bg-mist border border-transparent text-sm focus:bg-white focus:outline-none focus:border-brand"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Chủ sở hữu
              </label>
              <input
                value={newForm.customerName}
                onChange={(e) => setNewForm({ ...newForm, customerName: e.target.value })}
                placeholder="Nguyễn Minh Quân"
                className="w-full px-4 py-2.5 rounded-xl bg-mist border border-transparent text-sm focus:bg-white focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Số điện thoại{!user?.phone && " *"}
              </label>
              <input
                required={!user?.phone} minLength={6}
                value={newForm.customerPhone}
                onChange={(e) => setNewForm({ ...newForm, customerPhone: e.target.value })}
                placeholder="0912.345.678"
                className="w-full px-4 py-2.5 rounded-xl bg-mist border border-transparent text-sm focus:bg-white focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <ProviderField value={newForm.warrantyProvider} onChange={warrantyProvider => setNewForm({ ...newForm, warrantyProvider })}/>
            </div>
            <label className="text-xs font-medium text-muted">Ngày mua
              <input type="date" required value={newForm.purchaseDate} className="mt-1.5 w-full px-3"
                onChange={e => setNewForm({ ...newForm, purchaseDate: e.target.value })}/>
            </label>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Thời hạn (tháng)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={newForm.periodMonths}
                onChange={(e) => setNewForm({ ...newForm, periodMonths: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-xl bg-mist border border-transparent text-sm focus:bg-white focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-5 py-2.5 rounded-full text-xs font-medium text-muted hover:text-ink cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={creating}
              className="editorial-pill-btn px-6 py-2.5 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              {creating ? "Đang lưu..." : "Lưu & tạo thẻ QR"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
