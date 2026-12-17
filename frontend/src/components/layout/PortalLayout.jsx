import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Menu, ArrowUpRight, X } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

import "./workspace.css";

const navItems = [
  { to: "/", label: "Trang chủ", end: true },
  { to: "/home", label: "Hồ sơ" },
  { to: "/my-devices", label: "Thiết bị" },
  { to: "/lookup", label: "Tra cứu" },
  { to: "/stores", label: "Tìm cửa hàng" },
  { to: "/news", label: "Bản tin" },
];

const Wordmark = () => (
  <Link to="/" className="ops-logo">
    <svg width="35" height="32" viewBox="0 0 35 32" fill="none" aria-hidden="true">
      <path d="M1 4h6.5L13 20l3-9-2.5-7H20l5 16L30 4h5l-8 24h-5l-3.5-10L15 28H9Z" fill="currentColor"/>
    </svg>
    WarrantyOps
  </Link>
);

export const PortalLayout = () => {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLanding = location.pathname === "/";

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const close = e => {
      if (e.key === "Escape" || (e.type === "pointerdown" && !e.target.closest(".ops-header"))) setMobileOpen(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
    toast.info("Đã đăng xuất khỏi phiên làm việc.");
    navigate("/");
  };

  return (
    <div className="folio-shell min-h-screen flex flex-col bg-canvas text-ink">
      <header className="ops-header ops-welcome sticky top-0 z-40 no-print">
        <div className="ops-container ops-bar">
          <Wordmark/>
          <nav aria-label="Điều hướng chính" className={mobileOpen ? "is-open" : ""}>
            {navItems.map(item => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMobileOpen(false)}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ops-account">
            {user ? <>
              <Link to="/my-devices" className="truncate max-w-32">{user.fullname}</Link>
              <button title="Đăng xuất" onClick={handleLogout}><LogOut size={18}/></button>
            </> : <Link to="/auth">Đăng nhập <ArrowUpRight size={16}/></Link>}
            <button className="ops-menu" aria-label="Menu" aria-expanded={mobileOpen} onClick={() => setMobileOpen(v => !v)}>
              {mobileOpen ? <X/> : <Menu/>}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={
          isLanding
            ? "flex-1 w-full"
            : "workspace ops-container flex-1 py-6 sm:py-10"
        }
      >
        <Suspense fallback={<p role="status" className="p-8 text-center text-muted">Đang tải trang…</p>}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="ops-footer no-print">
        <div className="ops-container">
          <Wordmark/>
          <Link to="/home?filter=expiring">Sắp hết hạn</Link>
          <Link to="/news">Bản tin</Link>
          <Link to="/stores">Tìm cửa hàng</Link>
          <small>© 2026 WarrantyOps</small>
        </div>
      </footer>
    </div>
  );
};
