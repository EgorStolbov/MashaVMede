import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button, Card, Spin, Tag, message } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { supportAPI } from "../../api";
import TicketThread from "../../components/support/TicketThread";

export default function SupportTicketPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = () => {
    if (!id) return;
    supportAPI
      .getTicket(parseInt(id))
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
      const res = await supportAPI.replyTicket(parseInt(id!), body);
      setTicket(res.data);
      message.success("Сообщение отправлено");
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
      throw err;
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: "center", paddingTop: 80 }}><Spin size="large" /></div>;
  }

  if (!ticket) {
    return <div style={{ textAlign: "center", paddingTop: 80 }}>Обращение не найдено</div>;
  }

  return (
    <div style={{ maxWidth: 800 }}>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/catalog/support")} style={{ marginBottom: 16 }}>
        К списку
      </Button>

      <Card
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <span>#{ticket.id} — {ticket.subject}</span>
            {ticket.status === "OPEN" ? <Tag color="blue">Открыт</Tag> : <Tag>Закрыт</Tag>}
          </div>
        }
        style={{ borderRadius: 12 }}
      >
        <TicketThread
          messages={ticket.messages}
          status={ticket.status}
          canReply={ticket.status === "OPEN"}
          onSend={handleSend}
          sending={sending}
        />
      </Card>
    </div>
  );
}
