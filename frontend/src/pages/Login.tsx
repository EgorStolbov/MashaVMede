import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Form, Input, Button, Card, message, Alert } from "antd";
import { UserOutlined, LockOutlined, MailOutlined } from "@ant-design/icons";
import { BrandMark } from "../components/BrandMark";
import SiteFooter from "../components/SiteFooter";
import { useAuthStore } from "../store/auth";
import { authAPI } from "../api";

/** Safe in-app redirect after login (blocks external URLs). */
function resolveNextPath(raw: string | null): string {
  if (!raw) return "/catalog";
  let path = raw;
  try {
    path = decodeURIComponent(raw);
  } catch {
    return "/catalog";
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("://")) {
    return "/catalog";
  }
  return path;
}

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = resolveNextPath(searchParams.get("next"));

  const onFinish = async (values: { username: string; password: string }) => {
    setLoading(true);
    setUnverifiedEmail(null);
    try {
      await login(values.username, values.password);
      navigate(nextPath);
    } catch (err: any) {
      const data = err.response?.data;
      if (data?.code === "EMAIL_NOT_VERIFIED") {
        setUnverifiedEmail(data.email || values.username);
        message.warning(data.error || "Подтвердите почту");
      } else {
        message.error(data?.error || "Ошибка входа");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!unverifiedEmail) return;
    setResending(true);
    try {
      await authAPI.resendVerification(unverifiedEmail);
      message.success("Письмо отправлено повторно");
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось отправить письмо");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-page">
      <Card
        className="auth-card"
        styles={{ body: { padding: "clamp(24px, 5vw, 40px) clamp(20px, 4vw, 32px)" } }}
      >
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ marginBottom: 16, display: "inline-flex" }}>
            <BrandMark size={56} />
          </div>
          <h1 style={{
            fontSize: 26,
            fontWeight: 800,
            margin: 0,
            color: "#0f172a",
          }}>
            mashavmede<span style={{ color: "#2563eb" }}>.ru</span>
          </h1>
          <p style={{ color: "#64748b", marginTop: 8 }}>Войдите в свой аккаунт</p>
        </div>

        {unverifiedEmail && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16, borderRadius: 10 }}
            message="Почта не подтверждена"
            description={
              <div>
                <p style={{ marginBottom: 8 }}>
                  Проверьте письмо на <strong>{unverifiedEmail}</strong> или запросите новое.
                </p>
                <Button size="small" loading={resending} onClick={handleResend} icon={<MailOutlined />}>
                  Отправить письмо ещё раз
                </Button>
              </div>
            }
          />
        )}

        <Form onFinish={onFinish} layout="vertical" size="large">
          <Form.Item
            name="username"
            rules={[{ required: true, message: "Введите имя пользователя или почту" }]}
          >
            <Input
              prefix={<UserOutlined style={{ color: "#999" }} />}
              placeholder="Имя пользователя или email"
              style={{ borderRadius: 10, height: 48 }}
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: "Введите пароль" }]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: "#999" }} />}
              placeholder="Пароль"
              style={{ borderRadius: 10, height: 48 }}
            />
          </Form.Item>

          <div style={{ textAlign: "right", marginTop: -8, marginBottom: 16 }}>
            <Link to="/forgot-password" style={{ color: "#2563eb", fontWeight: 600, fontSize: 14 }}>
              Забыли пароль?
            </Link>
          </div>

          <Form.Item style={{ marginBottom: 16 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              style={{
                height: 48,
                borderRadius: 10,
                fontWeight: 600,
                fontSize: 15,
                background: "#2563eb",
                border: "none",
              }}
            >
              Войти
            </Button>
          </Form.Item>
        </Form>

        <div style={{ textAlign: "center", color: "#64748b" }}>
          Нет аккаунта?{" "}
          <Link
            to={nextPath !== "/catalog" ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
            style={{ color: "#2563eb", fontWeight: 600 }}
          >
            Зарегистрироваться
          </Link>
        </div>
      </Card>
      <SiteFooter compact />
    </div>
  );
}
