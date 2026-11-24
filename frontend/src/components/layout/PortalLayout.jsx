import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { LogOut, MapPin, Menu, QrCode, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

const navItems = [
  { to: "/", label: "Giới thiệu", end: true },
  { to: "/home", label: "Không gian Home" },
  { to: "/lookup", label: "Tra cứu" },
  { to: "/my-devices", label: "Thiết bị" },
  { to: "/submit-request", label: "Gửi yêu cầu" },
  { to: "/track", label: "Theo dõi" },
];

export const PortalLayout = () => {
  const { user, isAdmin, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLanding = location.pathname === "/";

  const handleLogout = async () => {
    await logout();
    toast.info("Đã đăng xuất khỏi phiên làm việc.");
    navigate("/");
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#1D1D1F]">
      {/* Apple-Minimalist Frosted Top Bar */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-xl no-print transition-colors ${
          isLanding
            ? "bg-[#F6F7F9]/85 border-b border-transparent"
            : "bg-white/85 border-b border-black/[0.06]"
        }`}
      >
        <div
          className={`mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4 ${
            isLanding ? "max-w-[1380px]" : "max-w-[1200px]"
          }`}
        >
          {/* Brand Wordmark + Shield */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="w-8 h-8 rounded-xl bg-[#1D1D1F] text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div className="leading-tight">
              <div className="font-display font-semibold text-[15px] tracking-[-0.02em] text-[#1D1D1F]">
                WarrantyOps
              </div>
              <div className="text-[10px] font-medium text-[#6E6E73] hidden sm:block">
                Digital Vault &amp; GPS RMA
              </div>
            </div>
          </Link>

          {/* Centered Pill Navigation */}
          <nav className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-black/[0.04]">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3.5 py-1.5 rounded-full text-[13px] transition-all ${
                    isActive
                      ? "bg-[#1D1D1F] text-white font-semibold shadow-2xs"
                      : "text-[#6E6E73] hover:text-[#1D1D1F] font-medium"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Action Pills + Mobile Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/lookup"
              className="hidden xl:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[12px] font-medium text-[#1D1D1F] transition-colors"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>Tra cứu QR</span>
            </Link>

            <Link
              to="/admin"
              className="hidden md:inline-flex items-center px-3.5 py-1.5 rounded-full border border-black/[0.08] hover:border-[#1D1D1F] text-[12px] font-medium text-[#1D1D1F] transition-colors"
            >
              {isAdmin ? "Quản trị" : "Admin"}
            </Link>

            <div className="hidden sm:flex items-center gap-2">
              {user ? (
                <>
                  <Link
                    to="/home"
                    className="editorial-pill-btn inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[12px] font-medium text-[#1D1D1F]"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span className="max-w-[120px] truncate">{user.fullname}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-8 h-8 rounded-full hover:bg-[#F5F5F7] flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F] transition-colors cursor-pointer"
                    title="Đăng xuất"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <Link
                  to="/auth"
                  className="editorial-pill-btn inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[12px] font-semibold"
                >
                  Đăng nhập
                </Link>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              aria-expanded={mobileOpen}
              className="lg:hidden w-9 h-9 rounded-full hover:bg-[#F5F5F7] flex items-center justify-center text-[#1D1D1F]"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-black/[0.06] bg-white px-5 py-4 space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-4 py-2.5 rounded-xl text-sm ${
                    isActive
                      ? "bg-[#1D1D1F] text-white font-semibold"
                      : "text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#F5F5F7]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-3 mt-3 border-t border-black/[0.06] flex items-center justify-between gap-3">
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="text-sm font-medium text-[#6E6E73] hover:text-[#1D1D1F] px-4 py-2"
              >
                Cổng Quản trị
              </Link>
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2 rounded-full bg-[#F5F5F7] text-xs font-medium text-[#1D1D1F]"
                >
                  Đăng xuất
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="px-5 py-2 rounded-full bg-[#1D1D1F] text-white text-xs font-medium"
                >
                  Đăng nhập
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main
        className={
          isLanding
            ? "flex-1 w-full"
            : "flex-1 w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8 sm:py-12"
        }
      >
        <Outlet />
      </main>

      {/* Quiet Editorial Footer with 5 Authorized Stations Info */}
      <footer className="bg-[#F5F5F7] border-t border-black/[0.06] no-print">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-black/[0.06]">
            <div className="md:col-span-4 space-y-3">
              <Link to="/" className="inline-flex items-center gap-2 font-display font-semibold text-sm text-[#1D1D1F]">
                <span className="w-6 h-6 rounded-lg bg-[#1D1D1F] text-white flex items-center justify-center">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
                <span>WarrantyOps</span>
              </Link>
              <p className="text-[13px] text-[#6E6E73] leading-relaxed max-w-xs">
                Lưu trữ chứng từ bảo hành số, tự động nhắc hạn sớm 30 ngày và định tuyến GPS tới trạm kỹ thuật ủy quyền gần nhất.
              </p>
              <div className="inline-flex items-center gap-2 text-xs text-[#1D1D1F] font-medium pt-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>5 trạm ủy quyền: Hà Nội · Đà Nẵng · TP.HCM</span>
              </div>
            </div>

            <div className="md:col-span-2 space-y-3">
              <div className="text-xs font-semibold text-[#1D1D1F]">Khám phá</div>
              <ul className="space-y-2.5 text-[13px] text-[#6E6E73]">
                <li>
                  <Link to="/" className="hover:text-[#1D1D1F] transition-colors">
                    Giới thiệu
                  </Link>
                </li>
                <li>
                  <Link to="/home" className="hover:text-[#1D1D1F] transition-colors">
                    Không gian Home
                  </Link>
                </li>
                <li>
                  <Link to="/lookup" className="hover:text-[#1D1D1F] transition-colors">
                    Tra cứu QR
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <div className="text-xs font-semibold text-[#1D1D1F]">Dịch vụ khách hàng</div>
              <ul className="space-y-2.5 text-[13px] text-[#6E6E73]">
                <li>
                  <Link to="/my-devices" className="hover:text-[#1D1D1F] transition-colors">
                    Sổ thiết bị cá nhân
                  </Link>
                </li>
                <li>
                  <Link to="/submit-request" className="hover:text-[#1D1D1F] transition-colors">
                    Gửi yêu cầu bảo hành
                  </Link>
                </li>
                <li>
                  <Link to="/track" className="hover:text-[#1D1D1F] transition-colors">
                    Theo dõi tiến độ 6 bước
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <div className="text-xs font-semibold text-[#1D1D1F]">Hệ thống &amp; Trạm kỹ thuật</div>
              <ul className="space-y-2 text-[12.5px] text-[#6E6E73]">
                <li>Hà Nội: Cầu Giấy &amp; Hai Bà Trưng</li>
                <li>Đà Nẵng: Hải Châu Trung tâm</li>
                <li>TP.HCM: Quận 1 &amp; Quận 7</li>
                <li className="pt-1">
                  <Link to="/admin" className="font-medium text-[#1D1D1F] hover:underline">
                    Mở Bàn điều hành Quản trị →
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#86868B]">
            <span>© 2026 WarrantyOps. Bảo lưu mọi quyền.</span>
            <span>Nền tảng Quản lý Chứng từ Bảo hành &amp; Điều phối GPS</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
