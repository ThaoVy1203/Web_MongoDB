import { RecordFilters } from "../../components/common/RecordFilters";
import { StoreFinder } from "../../components/StoreFinder";
import { ProviderField } from "../../components/common/ProviderField";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Laptop,
  Plus,
  QrCode,
  RefreshCw,
  MapPin,
  ShieldCheck,
  Calendar,
  CalendarPlus,
  ExternalLink,
  TrendingUp,
} from "lucide-react";
import { recordsApi } from "../../api/client";
import { formatDateVN, getRecordStatusMeta } from "../../utils/format";
import { downloadWarrantyReminderIcs } from "../../utils/calendar";
import { CertificateStudioModal } from "../../components/certificate/CertificateStudioModal";
import { DeviceInsightsModal } from "../../components/ai/DeviceInsightsModal";
import { Modal } from "../../components/common/Modal";
import { useAuth } from "../../context/AuthContext";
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

const previewExtendedDate = (currentEndDate, addedMonths) => {
  const now = new Date();
  const base = currentEndDate && new Date(currentEndDate) > now ? new Date(currentEndDate) : now;
  const next = new Date(base.getTime());
  next.setMonth(next.getMonth() + Number(addedMonths || 12));
  return formatDateVN(next);
};

export const MyDevicesPage = () => {
  const { user } = useAuth();
  const toast = useToast();

  const [records, setRecords] = useState([]);
  const [counts, setCounts] = useState({ all: 0, active: 0, expiring: 0, expired: 0, rejected: 0 });
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [studioRecord, setStudioRecord] = useState(null);
  const [insightTarget, setInsightTarget] = useState(null);
  const [renewTarget, setRenewTarget] = useState(null);
  const [renewMonths, setRenewMonths] = useState(12);
  const [renewNote, setRenewNote] = useState("");
  const [renewing, setRenewing] = useState(false);

  const [params, setParams] = useSearchParams();
  const registerOpen = params.get("add") === "1";
  const setRegisterOpen = open => {
    const next = new URLSearchParams(params);
    if (open) next.set("add", "1");
    else next.delete("add");
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const [registering, setRegistering] = useState(false);
  const [form, setForm] = useState({
    serialNumber: "",
    productName: "",
    category: "Laptop/Máy tính",
    purchaseDate: new Date().toISOString().slice(0, 10),
    periodMonths: 12,
    customerName: "",
    customerPhone: "",
    customerAddress: "", warrantyProvider: "",
  });

  const loadDevices = async () => {
    setLoading(true);
    try {
      const res = await recordsApi.list({ status, mine: "true" });
      setRecords(res.data || []);
      if (res.counts) setCounts(res.counts);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDevices();
  }, [status, user?.userId]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegistering(true);
    try {
      const payload = { ...form };
      if (!payload.purchaseDate) delete payload.purchaseDate;
      const res = await recordsApi.create(payload);
      toast.success(res.message);
      setRegisterOpen(false);
      setForm({
        serialNumber: "",
        productName: "",
        category: "Laptop/Máy tính",
        purchaseDate: new Date().toISOString().slice(0, 10),
        periodMonths: 12,
        customerName: "",
        customerPhone: "",
        customerAddress: "", warrantyProvider: "",
      });
      loadDevices();
      setStudioRecord(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRegistering(false);
    }
  };

  const handleRenewSubmit = async (e) => {
    e.preventDefault();
    if (!renewTarget) return;
    setRenewing(true);
    try {
      const res = await recordsApi.renew(renewTarget._id, {
        months: renewMonths,
        note: renewNote.trim(),
      });
      toast.success(res.message);
      setRenewTarget(null);
      setRenewNote("");
      loadDevices();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRenewing(false);
    }
  };

  const expiring = records.filter(r => r.computedStatus === "expiring");
  const displayed = records.filter((r) => {
    if (!q.trim()) return true;
    const kw = q.trim().toLowerCase();
    return (
      (r.productName || "").toLowerCase().includes(kw) ||
      (r.serialNumber || "").toLowerCase().includes(kw) ||
      (r.warrantyProvider || "").toLowerCase().includes(kw) ||
      (r.wbCode || "").toLowerCase().includes(kw)
    );
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="ops-heading">
        <div className="space-y-1.5">
          <div className="ops-kicker">Sổ bảo hành</div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.03em]">
            Thiết bị của tôi
          </h1>
          <p className="text-sm text-muted">
            {user
              ? `Đang hiển thị sổ chứng nhận của ${user.fullname} (${user.customerCode || user.email}).`
              : "Xem hạn bảo hành, lưu thẻ QR và đặt lịch nhắc cho từng thiết bị."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRegisterOpen(true)}
          className="editorial-pill-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm thiết bị</span>
        </button>
      </div>

      {!loading && expiring.length > 0 && (
        <StoreFinder compact records={expiring}
          onUpdate={updated => setRecords(list => list.map(r => r._id === updated._id ? updated : r))} />
      )}

      <RecordFilters status={status} setStatus={setStatus} counts={counts} query={q} setQuery={setQ}/>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="rounded-3xl bg-white border border-slate-200/80 overflow-hidden">
              <div className="h-44 bg-slate-100 animate-pulse" />
              <div className="p-6 space-y-3">
                <div className="h-4 w-28 bg-slate-100 rounded animate-pulse" />
                <div className="h-5 w-3/4 bg-slate-100 rounded animate-pulse" />
                <div className="h-2 w-full bg-slate-100 rounded-full animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Cards Grid */}
      {!loading && displayed.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayed.map((rec, idx) => {
            const meta = getRecordStatusMeta(rec.computedStatus, rec.daysRemaining);
            const isRejected = rec.computedStatus === "rejected";
            return (
              <motion.div
                key={rec._id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx, 6) * 0.04 }}
                className="apple-card flex flex-col rounded-2xl bg-white border border-black/[0.08] overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)] hover:border-black/20 transition-all"
              >
                <div className="apple-photo-wrap relative h-44 bg-mist">
                  <div className="absolute inset-0 grid place-items-center bg-mist">
                    <Laptop size={68} className="text-muted" strokeWidth={1.35} />
                  </div>
                  {rec.image && <img
                    key={rec.image}
                    src={rec.image}
                    alt={rec.productName}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                    className="relative w-full h-full object-cover"
                  />}
                  <div className="absolute top-3 left-3">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-md bg-white/95 text-ink shadow-2xs`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                      {meta.label}
                    </span>
                  </div>
                  <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-brand/80 backdrop-blur text-white font-mono text-xs font-semibold">
                    {rec.wbCode}
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-muted">
                        SN: {rec.serialNumber}
                      </span>
                      <Link
                        to={`/lookup?q=${encodeURIComponent(rec.serialNumber)}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
                        title="Xem chi tiết chứng nhận"
                      >
                        <span>Chi tiết</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                    <h3 className="text-base font-semibold text-ink line-clamp-2 leading-snug">
                      {rec.productName}
                    </h3>
                    <p className="text-xs text-muted">{rec.packageName}</p>

                    <Link className="inline-flex gap-1 items-center text-brand font-semibold text-sm" to={`/stores?serial=${encodeURIComponent(rec.serialNumber)}`}>
                      <MapPin size={15}/>{rec.warrantyProvider || "Bổ sung đơn vị bảo hành"} →
                    </Link>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs text-muted">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {formatDateVN(rec.purchaseDate)}
                        </span>
                        <span className="font-medium text-ink">
                          Đáo hạn: {formatDateVN(rec.endDate)} ({rec.percentPassed}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-mist overflow-hidden">
                        <div
                          className={`h-full rounded-full ${meta.barClass}`}
                          style={{ width: `${Math.min(100, Math.max(2, rec.percentPassed ?? 0))}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStudioRecord(rec)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-mist hover:bg-brand hover:text-white text-xs font-semibold text-ink transition-colors cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Thẻ QR</span>
                      </button>
                      <button
                        type="button"
                        disabled={isRejected}
                        onClick={() => {
                          setRenewTarget(rec);
                          setRenewMonths(12);
                          setRenewNote("");
                        }}
                        title={isRejected ? "Chứng nhận đã thu hồi không thể gia hạn" : "Gia hạn thời hạn bảo hành"}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-full border border-black/[0.08] hover:border-emerald-500 text-xs font-semibold text-ink hover:text-emerald-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Gia hạn</span>
                      </button>
                      {!isRejected && rec.computedStatus !== "expired" && (
                        <button
                          type="button"
                          onClick={() => {
                            downloadWarrantyReminderIcs(rec, 7);
                            toast.info("Đã tải lịch nhắc hết hạn bảo hành (.ics)");
                          }}
                          className="p-2 rounded-full border border-black/[0.08] text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                          title="Thêm nhắc lịch hết hạn (.ics)"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setInsightTarget(rec)}
                        className="p-2 rounded-full border border-black/[0.08] text-muted hover:border-brand hover:text-ink transition-colors cursor-pointer"
                        title="Quét lỗi hay gặp & xu hướng bảo hành của dòng máy này"
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {!loading && displayed.length === 0 && (
        <div className="rounded-3xl bg-white border border-slate-200/80 p-12 text-center space-y-3">
          <img
            src="/assets/empty-vault.jpg"
            alt="Empty Vault"
            className="w-32 h-32 object-cover rounded-2xl mx-auto"
          />
          <h3 className="text-base font-bold text-slate-900">Không tìm thấy thiết bị phù hợp</h3>
          <p className="text-xs text-slate-500">
            Thêm giấy bảo hành để theo dõi thời hạn thiết bị.
          </p>
          <button
            type="button"
            onClick={() => setRegisterOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm giấy bảo hành</span>
          </button>
        </div>
      )}

      {/* Certificate Studio */}
      <CertificateStudioModal
        open={Boolean(studioRecord)}
        onClose={() => setStudioRecord(null)}
        record={studioRecord}
      />

      <DeviceInsightsModal
        open={Boolean(insightTarget)}
        onClose={() => setInsightTarget(null)}
        deviceName={insightTarget?.productName || ""}
        category={insightTarget?.category || ""}
      />

      {/* Register Modal */}
      <Modal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title="Thêm thiết bị"
        subtitle="Điền thông tin trên giấy bảo hành để nhắc hạn và tìm cửa hàng."
      >
        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Số Serial / IMEI trên thân máy *
            </label>
            <input
              required
              minLength={3}
              value={form.serialNumber}
              onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
              placeholder="VD: MBP16-88320-VN"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono uppercase focus:outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tên sản phẩm *
            </label>
            <input
              required
              minLength={2}
              value={form.productName}
              onChange={(e) => setForm({ ...form, productName: e.target.value })}
              placeholder="VD: MacBook Pro 16 M3 Max Chính hãng"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Danh mục</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              >
                {CATEGORY_LIST.map((cat) => (
                  <option key={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày mua</label>
              <input
                type="date"
                required value={form.purchaseDate}
                onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Thời hạn</label>
              <select
                value={form.periodMonths}
                onChange={(e) => setForm({ ...form, periodMonths: Number(e.target.value) })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              >
                <option value={12}>12 tháng</option>
                <option value={24}>24 tháng</option>
                <option value={36}>36 tháng</option>
              </select>
            </div>
          </div>

          <ProviderField value={form.warrantyProvider} onChange={warrantyProvider => setForm({ ...form, warrantyProvider })}/>
          {!user?.phone && (
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Thông tin chủ sở hữu ghi trên chứng nhận
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  minLength={2}
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  placeholder="Họ và tên chủ sở hữu *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand"
                />
                <input
                  required
                  minLength={6}
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  placeholder="Số điện thoại *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand"
                />
              </div>
              <input
                value={form.customerAddress}
                onChange={(e) => setForm({ ...form, customerAddress: e.target.value })}
                placeholder="Địa chỉ liên hệ (tùy chọn)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setRegisterOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-600 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={registering}
              className="px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-dark text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {registering ? "Đang lưu..." : "Lưu thiết bị"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Renew Modal */}
      <Modal
        open={Boolean(renewTarget)}
        onClose={() => setRenewTarget(null)}
        title="Gia hạn Gói Bảo vệ Thiết bị"
        subtitle={renewTarget ? `${renewTarget.productName} (${renewTarget.serialNumber})` : ""}
      >
        <form onSubmit={handleRenewSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[6, 12, 24].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setRenewMonths(m)}
                className={`p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                  renewMonths === m
                    ? "border-brand bg-brand text-white"
                    : "border-slate-200 hover:bg-slate-50 text-slate-700"
                }`}
              >
                <div className="text-lg font-extrabold">+{m} tháng</div>
                <div className={`text-xs mt-0.5 ${renewMonths === m ? "text-white/70" : "text-muted"}`}>
                  Chứng nhận mở rộng
                </div>
              </button>
            ))}
          </div>

          {renewTarget && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs">
              <div>
                <div className="text-slate-400">Hạn hiện tại</div>
                <div className="font-bold text-slate-700 mt-0.5">{formatDateVN(renewTarget.endDate)}</div>
              </div>
              <span className="text-slate-300 font-bold">→</span>
              <div className="text-right">
                <div className="text-emerald-600 font-semibold">Hạn dự kiến mới</div>
                <div className="font-extrabold text-emerald-700 mt-0.5">
                  {previewExtendedDate(renewTarget.endDate, renewMonths)}
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ghi chú gia hạn (tùy chọn)
            </label>
            <input
              value={renewNote}
              onChange={(e) => setRenewNote(e.target.value)}
              placeholder="VD: Gia hạn gói Care+ kèm bảo vệ rơi vỡ"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRenewTarget(null)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-600 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={renewing}
              className="px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-dark text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {renewing ? "Đang xử lý..." : "Xác nhận gia hạn"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
