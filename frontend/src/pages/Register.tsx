import { useState } from "react";
import { Link } from "react-router-dom";
import { Form, Input, Button, Card, message, Result } from "antd";
import { UserOutlined, LockOutlined, MailOutlined } from "@ant-design/icons";
import { BrandMark } from "../components/BrandMark";
import PdConsentField from "../components/PdConsentField";
import SiteFooter from "../components/SiteFooter";
import { useAuthStore } from "../store/auth";
import { authAPI } from "../api";
import { LEGAL } from "../lib/legal";

export default function Register() {
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const { register } = useAuthStore();

  const onFinish = async (values: {
    username: string;
    email: string;
    password: string;
    confirm: string;
    pdConsent?: boolean;
  }) => {
    if (values.password !== values.confirm) {
      message.error("Пароли не совпадают");
      return;
    }
    setLoading(true);
    try {
      const result = await register(values.username, values.email, values.password, {
        consentAccepted: Boolean(values.pdConsent),
        consentVersion: LEGAL.consentVersion,
      });
      setRegisteredEmail(result.email);
      message.success("Письмо с подтверждением отправлено");
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка регистрации");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!registeredEmail) return;
    setResending(true);
    try {
      await authAPI.resendVerification(registeredEmail);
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
        {registeredEmail ? (
          <Result
            status="success"
            title="Проверьте почту"
            subTitle={
              <>
                Мы отправили ссылку на <strong>{registeredEmail}</strong>.
                Перейдите по ней, чтобы подтвердить аккаунт, затем войдите.
              </>
            }
            extra={[
              <Button key="resend" loading={resending} onClick={handleResend}>
                Отправить письмо ещё раз
              </Button>,
              <Link key="login" to="/login">
                <Button type="primary">Перейти ко входу</Button>
              </Link>,
            ]}
          />
        ) : (
          <>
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
              <p style={{ color: "#64748b", marginTop: 8 }}>Создайте аккаунт</p>
            </div>

            <Form onFinish={onFinish} layout="vertical" size="large">
              <Form.Item
                name="username"
                rules={[
                  { required: true, message: "Введите имя пользователя" },
                  { min: 3, message: "Минимум 3 символа" },
                ]}
              >
                <Input
                  prefix={<UserOutlined style={{ color: "#999" }} />}
                  placeholder="Имя пользователя"
                  style={{ borderRadius: 10, height: 48 }}
                />
              </Form.Item>

              <Form.Item
                name="email"
                rules={[
                  { required: true, message: "Введите почту" },
                  { type: "email", message: "Некорректный адрес почты" },
                ]}
              >
                <Input
                  prefix={<MailOutlined style={{ color: "#999" }} />}
                  placeholder="Email"
                  type="email"
                  autoComplete="email"
                  style={{ borderRadius: 10, height: 48 }}
                />
              </Form.Item>

              <Form.Item
                name="password"
                rules={[
                  { required: true, message: "Введите пароль" },
                  { min: 6, message: "Минимум 6 символов" },
                ]}
              >
                <Input.Password
                  prefix={<LockOutlined style={{ color: "#999" }} />}
                  placeholder="Пароль"
                  style={{ borderRadius: 10, height: 48 }}
                />
              </Form.Item>

              <Form.Item
                name="confirm"
                rules={[{ required: true, message: "Подтвердите пароль" }]}
              >
                <Input.Password
                  prefix={<LockOutlined style={{ color: "#999" }} />}
                  placeholder="Повторите пароль"
                  style={{ borderRadius: 10, height: 48 }}
                />
              </Form.Item>

              <PdConsentField />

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
                  Зарегистрироваться
                </Button>
              </Form.Item>
            </Form>

            <div style={{ textAlign: "center", color: "#64748b" }}>
              Уже есть аккаунт?{" "}
              <Link to="/login" style={{ color: "#2563eb", fontWeight: 600 }}>
                Войти
              </Link>
            </div>
          </>
        )}
      </Card>
      <SiteFooter compact />
    </div>
  );
}
