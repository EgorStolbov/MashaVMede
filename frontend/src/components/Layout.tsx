import { useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { Dropdown, Modal, Form, Input, Button, message } from "antd";
import { LogoutOutlined, UserOutlined, LockOutlined, KeyOutlined, CustomerServiceOutlined } from "@ant-design/icons";
import { useAuthStore } from "../store/auth";
import { authAPI } from "../api";
import { BrandMark } from "./BrandMark";
import { BookOpenIcon, CogIcon, EditIcon, UsersIcon, TelegramIcon } from "./Icons";
import SiteFooter from "./SiteFooter";

export default function AppLayout() {
  const { user, logout, token } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const isGuest = !token || !user;
  const isAdmin = user?.role === "ADMIN";
  const isTester = user?.role === "TESTER";
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordForm] = Form.useForm();

  if (isGuest) {
    return (
      <div className="app guest-shell">
        <main className="main" id="mainContent" style={{ marginLeft: 0, width: "100%", maxWidth: "100%" }}>
          <Outlet />
          <SiteFooter compact />
        </main>
      </div>
    );
  }

  const menuItems = [
    { key: "/catalog", icon: <BookOpenIcon size={16} color="#2563eb" />, label: "Каталог курсов" },
    { key: "/catalog/profile", icon: <UserOutlined style={{ color: "#2563eb", fontSize: 16 }} />, label: "Профиль" },
    { key: "/catalog/support", icon: <CustomerServiceOutlined style={{ color: "#2563eb", fontSize: 16 }} />, label: "Техподдержка" },
    ...(isAdmin ? [
      { key: "/catalog/admin", icon: <CogIcon size={16} color="#2563eb" />, label: "Админ-панель" },
      { key: "/catalog/admin/stats", icon: <CogIcon size={16} color="#2563eb" />, label: "Статистика" },
      { key: "/catalog/admin/support", icon: <CustomerServiceOutlined style={{ color: "#2563eb", fontSize: 16 }} />, label: "Обращения" },
      { key: "/catalog/admin/courses", icon: <EditIcon size={16} color="#2563eb" />, label: "Управление курсами" },
      { key: "/catalog/admin/subjects", icon: <BookOpenIcon size={16} color="#2563eb" />, label: "Виды предметов" },
      { key: "/catalog/admin/users", icon: <UsersIcon size={16} color="#2563eb" />, label: "Пользователи" },
      { key: "/catalog/admin/access", icon: <UsersIcon size={16} color="#2563eb" />, label: "Сводка доступов" },
    ] : []),
    ...(isTester ? [
      { key: "/catalog/editor", icon: <EditIcon size={16} color="#2563eb" />, label: "Редактор курсов" },
    ] : []),
  ];

  const userMenuItems = [
    { key: "role", label: `Роль: ${isAdmin ? "Администратор" : isTester ? "Тестер" : "Пользователь"}`, disabled: true },
    { key: "points", label: `Баллы: ${user?.points ?? 0}`, disabled: true },
    { type: "divider" as const },
    {
      key: "profile",
      icon: <UserOutlined />,
      label: "Профиль",
      onClick: () => {
        setSidebarOpen(false);
        navigate("/catalog/profile");
      },
    },
    {
      key: "password",
      icon: <KeyOutlined />,
      label: "Сменить пароль",
      onClick: () => {
        passwordForm.resetFields();
        setPasswordOpen(true);
      },
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "Выйти",
      onClick: () => { logout(); navigate("/login"); },
    },
  ];

  const handleChangePassword = async (values: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    setPasswordSaving(true);
    try {
      await authAPI.changePassword(
        values.currentPassword,
        values.newPassword,
        values.confirmPassword
      );
      message.success("Пароль изменён");
      setPasswordOpen(false);
      passwordForm.resetFields();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось сменить пароль");
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className={`app${sidebarOpen ? " menu-open" : ""}${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <button className="hamburger" onClick={() => setSidebarOpen(true)} aria-label="Открыть меню">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
      <div className={`overlay${sidebarOpen ? " show" : ""}`} onClick={() => setSidebarOpen(false)} />

      <button
        className="sidebar-toggle"
        onClick={() => setSidebarCollapsed((v) => !v)}
        title={sidebarCollapsed ? "Развернуть меню" : "Свернуть меню"}
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {sidebarCollapsed
            ? <><polyline points="9 18 15 12 9 6"/></>
            : <><polyline points="15 18 9 12 15 6"/></>
          }
        </svg>
      </button>

      <aside className={`sidebar${sidebarOpen ? " open" : ""}${sidebarCollapsed ? " collapsed" : ""}`} id="sidebar">
        <div className="sidebar-header">
          <div className="title-group">
            <a
              onClick={() => navigate("/")}
              style={{ fontSize: 12, fontWeight: 700, color: "#2563eb", cursor: "pointer", marginBottom: 4, display: "inline-flex", alignItems: "center", gap: 8 }}
            >
              <BrandMark size={28} />
              mashavmede.ru
            </a>
            <h1>Меню</h1>
            <div className="sub">{user?.username}</div>
            <div className="sub" style={{ marginTop: 2, color: "#2563eb", fontWeight: 600 }}>
              {user?.points ?? 0} баллов
            </div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Закрыть меню"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <a className="btn-masha" href="https://t.me/pomogator_pimu" target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <TelegramIcon size={16} color="#2563eb" />
          Маша в меде
        </a>

        <div className="accordion">
          <div className="accordion-section">
            <div className="accordion-body open" style={{ padding: "4px 6px 12px 14px" }}>
              {menuItems.map((item) => (
                <button
                  key={item.key}
                  className={`menu-item${location.pathname === item.key ? " active" : ""}`}
                  onClick={() => {
                    setSidebarOpen(false);
                    navigate(item.key);
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 8 }}
                >
                  {item.icon} {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ marginTop: "auto", paddingTop: 16, borderTop: "1px solid #e9edf3" }}>
          <Dropdown menu={{ items: userMenuItems }} placement="topRight" trigger={["click"]}>
            <div style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 12, transition: "background 0.2s" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f1f5f9")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <UserOutlined style={{ color: "#2563eb" }} />
              <span style={{ fontSize: 14, fontWeight: 600, color: "#1e293b" }}>{user?.username}</span>
            </div>
          </Dropdown>
        </div>
      </aside>

      <main className="main" id="mainContent">
        <Outlet />
        <SiteFooter compact />
      </main>

      <Modal
        title="Сменить пароль"
        open={passwordOpen}
        onCancel={() => setPasswordOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={passwordForm} layout="vertical" onFinish={handleChangePassword}>
          <Form.Item
            name="currentPassword"
            label="Текущий пароль"
            rules={[{ required: true, message: "Введите текущий пароль" }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Текущий пароль" autoComplete="current-password" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="Новый пароль"
            rules={[
              { required: true, message: "Введите новый пароль" },
              { min: 6, message: "Минимум 6 символов" },
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Новый пароль" autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Повтор нового пароля"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Повторите новый пароль" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("Пароли не совпадают"));
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Повтор нового пароля" autoComplete="new-password" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" loading={passwordSaving} block>
              Сохранить
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
