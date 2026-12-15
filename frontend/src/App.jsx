import { useAuth } from "./context/AuthContext";
import { lazy } from "react";
import { Navigate, Route, Routes, Outlet, useLocation } from "react-router-dom";
import { PortalLayout } from "./components/layout/PortalLayout";
import { LandingPage } from "./pages/portal/LandingPage";

const NewsPage = lazy(() => import("./pages/portal/NewsPage"));
const HomePage = lazy(() => import("./pages/portal/HomePage").then((m) => ({ default: m.HomePage })));
const LookupPage = lazy(() => import("./pages/portal/LookupPage").then((m) => ({ default: m.LookupPage })));
const MyDevicesPage = lazy(() => import("./pages/portal/MyDevicesPage").then((m) => ({ default: m.MyDevicesPage })));
const AuthPage = lazy(() => import("./pages/portal/AuthPage").then((m) => ({ default: m.AuthPage })));

function PrivatePages() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (location.pathname === "/home" && new URLSearchParams(location.search).get("tab") === "news") return <Navigate to="/news" replace />;
  if (loading) return <p role="status">Đang kiểm tra phiên đăng nhập…</p>;
  if (!user) return <Navigate to="/auth" replace state={{ from: location }} />;
  if (user.role !== "customer") return <p role="alert">Vui lòng đăng nhập bằng tài khoản khách hàng.</p>;
  return <Outlet key={user._id} />;
}

export default function App() {
  return (
    <Routes>
      {/* Customer & Public Portal */}
      <Route element={<PortalLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route element={<PrivatePages />}>
          <Route path="/home" element={<HomePage />} />
          <Route path="/workspace" element={<Navigate to="/home" replace />} />
          <Route path="/lookup" element={<LookupPage />} />
          <Route path="/tra-cuu" element={<Navigate to="/lookup" replace />} />
          <Route path="/my-devices" element={<MyDevicesPage />} />
          <Route path="/san-pham-cua-toi" element={<Navigate to="/my-devices" replace />} />
          <Route path="/stores" element={<HomePage key="stores" storesOnly />} />
        </Route>
        {["/submit-request", "/gui-yeu-cau", "/track", "/theo-doi"].map(path =>
          <Route key={path} path={path} element={<Navigate to="/stores" replace />} />
        )}
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/dang-nhap" element={<Navigate to="/auth" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
