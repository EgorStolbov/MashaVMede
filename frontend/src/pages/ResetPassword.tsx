import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Form, Input, Button, Card, message, Alert } from "antd";
import { LockOutlined } from "@ant-design/icons";
import { BrandMark } from "../components/BrandMark";
import SiteFooter from "../components/SiteFooter";
import { authAPI } from "../api";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values: { password: string; confirmPassword: string }) => {
    if (!token) {
      message.error("Нет токена сброса в ссылке");
      return;
    }
    setLoading(true);
    try {
      await authAPI.resetPassword(token, values.password, values.confirmPassword);
      message.success("Пароль обновлён");
      navigate("/login", { replace: true });
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось сбросить пароль");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="auth-page">
        <Card className="auth-card">
          <Alert
            type="error"
            showIcon
            message="Ссылка неполная"
            description="Откройте ссылку из письма или запросите сброс пароля снова."
          />
          <div style={{ textAlign: "center", marginTop: 16 }}>
            <Link to="/forgot-password">Запросить ссылку</Link>
          </div>
        </Card>
        <SiteFooter compact />
      </div>
    );
  }

  return (
    <div className="auth-page">
      <Card
        className="auth-card"
        styles={{ body: { padding: "clamp(24px, 5vw, 40px) clamp(20px, 4vw, 32px)" } }}
      >
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ marginBottom: 16, display: "inline-flex" }}>
            <BrandMark size={56} />
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, color: "#0f172a" }}>
            mashavmede<span style={{ color: "#2563eb" }}>.ru</span>
          </h1>
          <p style={{ color: "#64748b", marginTop: 8 }}>Новый пароль</p>
        </div>

        <Form onFinish={onFinish} layout="vertical" size="large">
          <Form.Item
            name="password"
            rules={[
              { required: true, message: "Введите пароль" },
              { min: 6, message: "Минимум 6 символов" },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: "#999" }} />}
              placeholder="Новый пароль"
              style={{ borderRadius: 10, height: 48 }}
              autoComplete="new-password"
            />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            dependencies={["password"]}
            rules={[
              { required: true, message: "Повторите пароль" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("password") === value) return Promise.resolve();
                  return Promise.reject(new Error("Пароли не совпадают"));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: "#999" }} />}
              placeholder="Повтор пароля"
              style={{ borderRadius: 10, height: 48 }}
              autoComplete="new-password"
            />
          </Form.Item>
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
              Сохранить пароль
            </Button>
          </Form.Item>
        </Form>

        <div style={{ textAlign: "center", color: "#64748b" }}>
          <Link to="/login" style={{ color: "#2563eb", fontWeight: 600 }}>
            Ко входу
          </Link>
        </div>
      </Card>
      <SiteFooter compact />
    </div>
  );
}
