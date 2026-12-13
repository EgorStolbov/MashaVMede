import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button, Card, Spin, Tag, message, Space, Popconfirm } from "antd";
import { ArrowLeftOutlined, CheckOutlined, ReloadOutlined } from "@ant-design/icons";
import { adminAPI } from "../../api";
import TicketThread from "../../components/support/TicketThread";

export default function AdminSupportTicketPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [updating, setUpdating] = useState(false);

  const load = () => {
    if (!id) return;
    setLoading(true);
    adminAPI
      .getSupportTicket(parseInt(id))
      .then((res) => setTicket(res.data))
      .catch(() => message.error("Обращение не найдено"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleSend = async (body: string) => {
    setSending(true);
    try {
      const res = await adminAPI.replySupportTicket(parseInt(id!), body);
      setTicket(res.data);
      message.success("Ответ отправлен");
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
      throw err;
    } finally {
      setSending(false);
    }
  };

  const handleStatus = async (status: "OPEN" | "CLOSED") => {
    setUpdating(true);
    try {
      const res = await adminAPI.updateSupportTicket(parseInt(id!), status);
      setTicket(res.data);
      message.success(status === "CLOSED" ? "Тикет закрыт" : "Тикет открыт");
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: "center", paddingTop: 80 }}><Spin size="large" /></div>;
  }

  if (!ticket) {
    return <div style={{ textAlign: "center", paddingTop: 80 }}>Обращение не найдено</div>;
  }

  return (
    <div style={{ maxWidth: 900 }}>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/catalog/admin/support")} style={{ marginBottom: 16 }}>
        К списку
      </Button>

      <Card
        title={
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ fontWeight: 700 }}>#{ticket.id} — {ticket.subject}</div>
              <div style={{ fontSize: 13, color: "#64748b", fontWeight: 400, marginTop: 4 }}>
                {ticket.user?.username}
                {ticket.user?.email ? ` · ${ticket.user.email}` : ""}
              </div>
            </div>
            <Space wrap>
              {ticket.status === "OPEN" ? <Tag color="blue">Открыт</Tag> : <Tag>Закрыт</Tag>}
              {ticket.status === "OPEN" ? (
                <Popconfirm title="Закрыть тикет?" onConfirm={() => handleStatus("CLOSED")}>
                  <Button icon={<CheckOutlined />} loading={updating}>
                    Закрыть
                  </Button>
                </Popconfirm>
              ) : (
                <Button icon={<ReloadOutlined />} loading={updating} onClick={() => handleStatus("OPEN")}>
                  Открыть снова
                </Button>
              )}
            </Space>
          </div>
        }
        style={{ borderRadius: 12 }}
      >
        <TicketThread
          messages={ticket.messages}
          status={ticket.status}
          canReply
          replyPlaceholder="Ответ пользователю…"
          onSend={handleSend}
          sending={sending}
        />
      </Card>
    </div>
  );
}
