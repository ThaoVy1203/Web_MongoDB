import { PaperMark } from "../../components/common/Folio";
import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Lock, Mail, Phone, User } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

export const AuthPage = () => {
  const [tab, setTab] = useState("login");
  const [submitting, setSubmitting] = useState(false);
  const { login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const pages = { "/home": "hồ sơ", "/my-devices": "thiết bị", "/stores": "cửa hàng", "/lookup": "tra cứu bảo hành" };
  const destination = Object.hasOwn(pages, from?.pathname) ? from : null;

  const [loginForm, setLoginForm] = useState({ identifier: "", password: "" });
  const [regForm, setRegForm] = useState({
    fullname: "",
    email: "",
    phone: "",
    password: "",
  });

  const handleLogin = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const u = await login(loginForm);
      toast.success(`Xin chào ${u.fullname}!`);
      navigate(destination || "/my-devices", { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const u = await register(regForm);
      toast.success(`Tạo tài khoản thành công (${u.customerCode})!`);
      navigate(destination || "/my-devices", { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ops-auth">
      <aside>
        <div className="ops-kicker">WarrantyOps</div>
        <h2>Giấy tờ gọn.<br/><em>Nhớ hạn dễ.</em></h2>
        <PaperMark/>
      </aside>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        {/* Header */}
        <div className="space-y-2">

          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">
            {tab === "login" ? "Đăng nhập" : "Tạo tài khoản"}
          </h1>
          <p className="text-xs text-muted">
            {destination ? "Đăng nhập để tiếp tục đến mục " + pages[destination.pathname] + " của bạn." : "Lưu hồ sơ bảo hành và tìm cửa hàng gần bạn."}
          </p>
        </div>

        {/* Pill Mode Switch */}
        <div className="grid grid-cols-2 p-1 rounded-full bg-mist">
          <button
            type="button"
            onClick={() => setTab("login")}
            className={`py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              tab === "login" ? "bg-brand text-white" : "text-muted hover:text-ink"
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => setTab("register")}
            className={`py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              tab === "register" ? "bg-brand text-white" : "text-muted hover:text-ink"
            }`}
          >
            Tạo tài khoản
          </button>
        </div>

        {tab === "login" ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Email hoặc số điện thoại
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  required
                  value={loginForm.identifier}
                  onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                  placeholder="tuan.tran@gmail.com"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-mist border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:border-brand"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Mật khẩu</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-mist border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:border-brand"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="editorial-pill-btn w-full py-3.5 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-bold tracking-wide cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Đang xác thực..." : "Đăng nhập"}
            </button>

          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Họ và tên *</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  required
                  value={regForm.fullname}
                  onChange={(e) => setRegForm({ ...regForm, fullname: e.target.value })}
                  placeholder="Nguyễn Văn Minh"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-mist border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:border-brand"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Email *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="minh.nguyen@email.com"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-mist border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:border-brand"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Số điện thoại</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  placeholder="0909123456"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-mist border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:border-brand"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Mật khẩu (tối thiểu 6 ký tự) *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  required
                  minLength={6}
                  type="password"
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-mist border border-neutral-200 text-sm focus:bg-white focus:outline-none focus:border-brand"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="editorial-pill-btn w-full py-3.5 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-bold tracking-wide cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Đang khởi tạo..." : "Đăng ký tài khoản mới"}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
};
