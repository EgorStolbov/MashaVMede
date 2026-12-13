import { useState } from "react";
import { Link } from "react-router-dom";
import { Form, Input, Button, Card, message, Alert } from "antd";
import { MailOutlined } from "@ant-design/icons";
import { BrandMark } from "../components/BrandMark";
import SiteFooter from "../components/SiteFooter";
import { authAPI } from "../api";

export default function ForgotPassword() {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onFinish = async (values: { email: string }) => {
    setLoading(true);
    try {
      const res = await authAPI.forgotPassword(values.email);
      setSent(true);
      message.success(res.data.message || "Письмо отправлено");
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось отправить письмо");
    } finally {
      setLoading(false);
    }
  };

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
          <p style={{ color: "#64748b", marginTop: 8 }}>Восстановление пароля</p>
        </div>

        {sent ? (
          <Alert
            type="success"
            showIcon
            style={{ borderRadius: 10, marginBottom: 16 }}
            message="Проверьте почту"
            description="Если этот email зарегистрирован и подтверждён, мы отправили ссылку для сброса пароля. Ссылка действует 1 час."
          />
        ) : (
          <Form onFinish={onFinish} layout="vertical" size="large">
            <Form.Item
              name="email"
              rules={[
                { required: true, message: "Введите email" },
                { type: "email", message: "Некорректный email" },
              ]}
            >
              <Input
                prefix={<MailOutlined style={{ color: "#999" }} />}
                placeholder="Email, указанный при регистрации"
                style={{ borderRadius: 10, height: 48 }}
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
                Отправить ссылку
              </Button>
            </Form.Item>
          </Form>
        )}

        <div style={{ textAlign: "center", color: "#64748b" }}>
          <Link to="/login" style={{ color: "#2563eb", fontWeight: 600 }}>
            Вернуться ко входу
          </Link>
        </div>
      </Card>
      <SiteFooter compact />
    </div>
  );
}
