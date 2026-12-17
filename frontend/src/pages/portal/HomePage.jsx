import { ArchiveList, ExpiryFold, FolioTitle, PaperMark } from "../../components/common/Folio";
import { deviceFilter } from "../../utils/deviceSearch";
import { ReceiptImport } from "../../components/WarrantyAssistant";
import { RecordFilters } from "../../components/common/RecordFilters";
import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { recordsApi } from "../../api/client";
import { CertificateStudioModal } from "../../components/certificate/CertificateStudioModal";
import { StoreFinder } from "../../components/StoreFinder";
import { ProviderField } from "../../components/common/ProviderField";
import { useAuth } from "../../context/AuthContext";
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
  const toast = useToast();

  const [loadError, setLoadError] = useState("");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [recordFilter, setRecordFilter] = useState(searchParams.get("filter") === "expiring" ? "expiring" : "all");

  // Modals
  const [studioRecord, setStudioRecord] = useState(null);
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

  const filteredRecords = records.filter(deviceFilter(searchText)).filter(r =>
    recordFilter === "all" || r.computedStatus === recordFilter);

  const expiring = records.filter(r => r.computedStatus === "expiring");
  const counts = { all: records.length };
  for (const record of records) counts[record.computedStatus] = (counts[record.computedStatus] || 0) + 1;
  const updateRecord = updated => setRecords(list => list.map(r => r._id === updated._id ? updated : r));
  if (searchParams.get("tab") === "ai") return <Navigate to="/stores" replace />;
  if (loadError) return <div role="alert" className="panel p-6">{loadError} <button onClick={fetchWorkspace} className="text-brand">Thử lại</button></div>;
  if (storesOnly) return (
    <div className="space-y-6">
      <header className="locator-heading">
        <FolioTitle number="04" label="Bản đồ" accent="bảo hành">Tìm cửa hàng</FolioTitle>
        <Link className="ops-outline" to={records.length ? "/my-devices" : "/my-devices?add=1"}>{records.length ? "Thiết bị của tôi" : "Thêm thiết bị"} <span aria-hidden="true">↗</span></Link>
      </header>
      {loading ? <p>Đang tải thiết bị…</p> : records.length ?
        <StoreFinder records={records} serial={searchParams.get("serial")} onUpdate={updateRecord} /> :
        <div className="ops-empty-map"><PaperMark type="stores"/><h2>Chưa có thiết bị</h2><p>Thêm thiết bị để tìm đúng nơi nhận bảo hành.</p> <Link className="ops-primary" to="/my-devices?add=1">Thêm thiết bị →</Link></div>}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="ops-heading" id="workspace-tabs">
        <FolioTitle number="01" label="Kho giấy tờ" accent="bảo hành">Hồ sơ</FolioTitle>
        <div className="flex flex-wrap gap-2">
          <Link className="ops-outline" to="/news">Bản tin thiết bị</Link>
          <button className="ops-primary" onClick={() => setCreateOpen(true)}><Plus size={17}/> Thêm hồ sơ</button>
        </div>
      </div>

      {!loading && expiring.length > 0 &&
        <ExpiryFold records={expiring}><StoreFinder compact records={expiring} onUpdate={updateRecord} /></ExpiryFold>}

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
            <div className="ops-empty-map">
              <PaperMark />
              {records.length ? <>
                <h2>Không tìm thấy hồ sơ phù hợp</h2>
                <button className="ops-outline" onClick={() => { setSearchText(""); setRecordFilter("all"); }}>Xóa bộ lọc</button>
              </> : <>
                <h2>Chưa có hồ sơ</h2>
                <p>Lưu giấy bảo hành đầu tiên để theo dõi ngày hết hạn.</p>
                <button className="ops-primary" onClick={() => setCreateOpen(true)}>Tạo hồ sơ đầu tiên →</button>
              </>}
            </div>
          ) : (
            <ArchiveList records={filteredRecords} onQR={setStudioRecord}/>
          )}

        </motion.div>
      {/* Certificate Studio Modal */}
      <CertificateStudioModal
        open={Boolean(studioRecord)}
        onClose={() => setStudioRecord(null)}
        record={studioRecord}
      />

      {/* Quick Issue New Certificate Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Thêm giấy bảo hành"
        subtitle="Nhập thông tin trên giấy để nhận cảnh báo trước 30 ngày."
      >
        <form onSubmit={handleQuickCreate} className="space-y-4"><ReceiptImport onApply={fields => setNewForm(current => ({...current,...fields}))}/>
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
