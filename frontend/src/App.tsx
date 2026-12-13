import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { ConfigProvider, theme } from "antd";
import ruRU from "antd/locale/ru_RU";
import { useAuthStore } from "./store/auth";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Catalog from "./pages/Catalog";
import SubjectModules from "./pages/SubjectModules";
import ModuleProduct from "./pages/ModuleProduct";
import CourseView from "./pages/CourseView";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminCourses from "./pages/admin/CourseList";
import AdminCourseEdit from "./pages/admin/CourseEdit";
import AdminUsers from "./pages/admin/UserList";
import AdminAccessGrants from "./pages/admin/AccessGrants";
import AdminSubjects from "./pages/admin/SubjectList";
import AdminStats from "./pages/admin/Stats";
import EditorCourseList from "./pages/editor/CourseList";
import SupportList from "./pages/support/SupportList";
import SupportTicketPage from "./pages/support/SupportTicket";
import AdminSupportList from "./pages/admin/SupportList";
import AdminSupportTicketPage from "./pages/admin/SupportTicket";
import Profile from "./pages/Profile";
import AppLayout from "./components/Layout";
import { BrandMark } from "./components/BrandMark";
import VisitTracker from "./components/VisitTracker";
import ScreenshotProtection from "./components/ScreenshotProtection";

function ProtectedRoute({
  children,
  adminOnly = false,
  editorOnly = false,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
  editorOnly?: boolean;
}) {
  const { user, token, loading } = useAuthStore();
  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "40vh", color: "#64748b" }}>
        Загрузка...
      </div>
    );
  }
  if (!token || !user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== "ADMIN") return <Navigate to="/catalog" replace />;
  if (editorOnly && user.role !== "ADMIN" && user.role !== "TESTER") {
    return <Navigate to="/catalog" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  const { checkAuth, loading } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, []);

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh", fontFamily: "Inter, sans-serif" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
            <BrandMark size={48} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: "#2563eb" }}>mashavmede.ru</div>
          <div style={{ marginTop: 8, color: "#64748b" }}>Загрузка...</div>
        </div>
      </div>
    );
  }

  return (
    <ConfigProvider
      locale={ruRU}
      theme={{
        token: {
          colorPrimary: "#2563eb",
          borderRadius: 12,
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
          colorBgContainer: "#ffffff",
          colorText: "#1e293b",
          colorTextSecondary: "#64748b",
          colorBorder: "#e2e8f0",
          colorBgLayout: "#f1f5f9",
        },
        algorithm: theme.defaultAlgorithm,
      }}
    >
      <VisitTracker />
      <ScreenshotProtection />
      <Routes>
        <Route path="/" element={<Navigate to="/catalog" replace />} />
        <Route path="/landing" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/course/:slug" element={<CourseView />} />
        <Route path="/catalog" element={<AppLayout />}>
          <Route index element={<Catalog />} />
          <Route path="subject/:slug" element={<SubjectModules />} />
          <Route path="course/:slug/module/:sectionId" element={<ModuleProduct />} />
          <Route
            path="profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="support"
            element={
              <ProtectedRoute>
                <SupportList />
              </ProtectedRoute>
            }
          />
          <Route
            path="support/:id"
            element={
              <ProtectedRoute>
                <SupportTicketPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin"
            element={
              <ProtectedRoute adminOnly>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/stats"
            element={
              <ProtectedRoute adminOnly>
                <AdminStats />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/courses"
            element={
              <ProtectedRoute adminOnly>
                <AdminCourses />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/courses/:id"
            element={
              <ProtectedRoute editorOnly>
                <AdminCourseEdit />
              </ProtectedRoute>
            }
          />
          <Route
            path="editor"
            element={
              <ProtectedRoute editorOnly>
                <EditorCourseList />
              </ProtectedRoute>
            }
          />
          <Route
            path="editor/courses/:id"
            element={
              <ProtectedRoute editorOnly>
                <AdminCourseEdit />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/users"
            element={
              <ProtectedRoute adminOnly>
                <AdminUsers />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/access"
            element={
              <ProtectedRoute adminOnly>
                <AdminAccessGrants />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/support"
            element={
              <ProtectedRoute adminOnly>
                <AdminSupportList />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/support/:id"
            element={
              <ProtectedRoute adminOnly>
                <AdminSupportTicketPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/subjects"
            element={
              <ProtectedRoute adminOnly>
                <AdminSubjects />
              </ProtectedRoute>
            }
          />
        </Route>
      </Routes>
    </ConfigProvider>
  );
}
