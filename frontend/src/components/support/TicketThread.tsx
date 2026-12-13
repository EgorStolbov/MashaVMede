import { useEffect, useRef, useState } from "react";
import { Button, Input, Tag, Spin, Empty } from "antd";
import { SendOutlined, UserOutlined, CustomerServiceOutlined } from "@ant-design/icons";

export type TicketMessage = {
  id: number;
  body: string;
  isStaff: boolean;
  createdAt: string;
  author: { id: number; username: string; role?: string };
};

interface Props {
  messages: TicketMessage[];
  status: "OPEN" | "CLOSED";
  canReply: boolean;
  replyPlaceholder?: string;
  onSend: (body: string) => Promise<void>;
  sending?: boolean;
}

export default function TicketThread({
  messages,
  status,
  canReply,
  replyPlaceholder = "Напишите сообщение…",
  onSend,
  sending = false,
}: Props) {
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async () => {
    const body = text.trim();
    if (!body) return;
    await onSend(body);
    setText("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 320 }}>
      <div style={{ flex: 1, overflow: "auto", padding: "8px 0", maxHeight: "calc(100vh - 340px)" }}>
        {messages.length === 0 ? (
          <Empty description="Нет сообщений" />
        ) : (
          messages.map((m) => {
            const isStaff = m.isStaff;
            return (
              <div
                key={m.id}
                style={{
                  display: "flex",
                  justifyContent: isStaff ? "flex-start" : "flex-end",
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    maxWidth: "85%",
                    padding: "10px 14px",
                    borderRadius: 12,
                    background: isStaff ? "#eff6ff" : "#f1f5f9",
                    border: isStaff ? "1px solid #bfdbfe" : "1px solid #e2e8f0",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4, fontSize: 12 }}>
                    {isStaff ? (
                      <CustomerServiceOutlined style={{ color: "#2563eb" }} />
                    ) : (
                      <UserOutlined style={{ color: "#64748b" }} />
                    )}
                    <span style={{ fontWeight: 600, color: isStaff ? "#2563eb" : "#475569" }}>
                      {isStaff ? "Поддержка" : m.author.username}
                    </span>
                    <span style={{ color: "#94a3b8" }}>
                      {new Date(m.createdAt).toLocaleString("ru-RU", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", color: "#1e293b" }}>
                    {m.body}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {status === "CLOSED" ? (
        <Tag color="default" style={{ alignSelf: "center", marginTop: 8 }}>Тикет закрыт</Tag>
      ) : canReply ? (
        <div style={{ display: "flex", gap: 8, paddingTop: 12, borderTop: "1px solid #e2e8f0" }}>
          <Input.TextArea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={replyPlaceholder}
            autoSize={{ minRows: 2, maxRows: 6 }}
            onPressEnter={(e) => {
              if (!e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            loading={sending}
            onClick={handleSend}
            style={{ alignSelf: "flex-end", height: 40 }}
          >
            Отправить
          </Button>
        </div>
      ) : null}
    </div>
  );
}
