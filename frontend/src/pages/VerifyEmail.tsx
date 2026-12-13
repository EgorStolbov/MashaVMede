import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Card, Result, Button, Spin } from "antd";
import { BrandMark } from "../components/BrandMark";
import { authAPI } from "../api";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [messageText, setMessageText] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessageText("В ссылке нет токена подтверждения");
      return;
    }
    authAPI
      .verifyEmail(token)
      .then((res) => {
        setStatus("ok");
        setMessageText(res.data.message || "Почта подтверждена");
      })
      .catch((err) => {
        setStatus("error");
        setMessageText(err.response?.data?.error || "Не удалось подтвердить почту");
      });
  }, [token]);

  return (
    <div className="auth-page">
      <Card
        className="auth-card"
        styles={{ body: { padding: "clamp(24px, 5vw, 40px) clamp(20px, 4vw, 32px)" } }}
      >
        <div style={{ textAlign: "center", marginBottom: 8 }}>
          <BrandMark size={48} />
        </div>
        {status === "loading" ? (
          <div style={{ textAlign: "center", padding: 40 }}>
            <Spin size="large" />
            <p style={{ marginTop: 16, color: "#64748b" }}>Подтверждаем почту…</p>
          </div>
        ) : (
          <Result
            status={status === "ok" ? "success" : "error"}
            title={status === "ok" ? "Почта подтверждена" : "Ошибка подтверждения"}
            subTitle={messageText}
            extra={
              <Link to="/login">
                <Button type="primary">Войти</Button>
              </Link>
            }
          />
        )}
      </Card>
    </div>
  );
}
