import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Table, Button, Tag, Modal, Form, Input, message, Card, Collapse } from "antd";
import { PlusOutlined, MessageOutlined } from "@ant-design/icons";
import { supportAPI } from "../../api";
import PdConsentField from "../../components/PdConsentField";
import { LEGAL } from "../../lib/legal";

const statusTag = (status: string) =>
  status === "OPEN" ? <Tag color="blue">Открыт</Tag> : <Tag>Закрыт</Tag>;

const FAQ = [
  {
    key: "1",
    label: "Как купить модуль?",
    children:
      "Войдите в аккаунт, откройте предмет, выберите срок (сессия или год) и нажмите «Купить». Откроется Telegram @mritiq с готовым сообщением. Если баллов хватает на полную цену — можно оплатить на сайте без админа.",
  },
  {
    key: "2",
    label: "Чем отличается пропуск на сессию от года?",
    children:
      "На год — 12 месяцев с оплаты. На сессию — 2 месяца и на 30% дешевле. Продлить сессию на 2 месяца можно за 30% цены годового пропуска.",
  },
  {
    key: "3",
    label: "Можно ли вернуть деньги?",
    children:
      "Да. Возврат за неиспользованный срок — в любой момент, без удержаний. Деньги вернутся в течение 7 дней по п. 10 публичной оферты.",
  },
  {
    key: "4",
    label: "На скольких устройствах можно зайти?",
    children:
      "Один аккаунт — один человек. По умолчанию до 5 устройств. С шестого вход блокируется. Лимит смотрите в профиле.",
  },
  {
    key: "5",
    label: "Нашёл ошибку в материале",
    children:
      "Напишите в чат поддержки или в Telegram @mritiq: предмет, модуль, тема и что не так. За полезный отчёт начисляем 50 баллов.",
  },
];

export default function SupportList() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm();

  const load = () => {
    setLoading(true);
    supportAPI
      .listTickets(page)
      .then((res) => {
        setTickets(res.data.tickets);
        setTotal(res.data.total);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [page]);

  const handleCreate = async (values: { subject: string; body: string; pdConsent?: boolean }) => {
    setCreating(true);
    try {
      const res = await supportAPI.createTicket(values.subject, values.body, {
        consentAccepted: Boolean(values.pdConsent),
        consentVersion: LEGAL.consentVersion,
      });
      message.success("Обращение создано");
      setCreateOpen(false);
      form.resetFields();
      navigate(`/catalog/support/${res.data.id}`);
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="support-page">
      <h1 style={{ marginBottom: 20 }}>Техподдержка</h1>

      <section className="support-cta">
        <div className="support-cta-title">Что-то не работает или нет ответа ниже?</div>
        <div className="support-cta-text">Напиши мне, отвечаю в течение суток.</div>
        <div className="support-cta-actions">
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            Открыть чат поддержки
          </Button>
          <a
            className="btn btn-secondary"
            href={LEGAL.buyTelegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ minHeight: 40, padding: "0 16px", fontSize: 14, borderRadius: 10 }}
          >
            Написать в Telegram
          </a>
        </div>
      </section>

      <section style={{ marginBottom: 24 }}>
        <h2 className="howto-title" style={{ fontSize: 20, marginBottom: 12 }}>
          Частые вопросы
          <span className="badge-new">Новое</span>
        </h2>
        <Collapse
          items={FAQ}
          bordered={false}
          className="support-faq"
          expandIconPosition="end"
        />
      </section>

      <section className="profile-card" style={{ marginBottom: 24 }}>
        <div className="profile-card-label">
          Контакты автора
          <span className="badge-new">Новое</span>
        </div>
        <div className="support-contacts">
          <div>
            <span className="support-contact-key">Telegram</span>
            <a href={LEGAL.buyTelegramUrl} target="_blank" rel="noopener noreferrer">
              @mritiq
            </a>
          </div>
          <div>
            <span className="support-contact-key">Почта</span>
            <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
          </div>
          <div>
            <span className="support-contact-key">Телефон</span>
            <a href={LEGAL.phoneHref}>{LEGAL.phoneDisplay}</a>
          </div>
          <div>
            <span className="support-contact-key">Письмом</span>
            <span>
              адрес в{" "}
              <a href={LEGAL.offerPath} target="_blank" rel="noopener noreferrer">
                оферте
              </a>
            </span>
          </div>
        </div>
      </section>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Мои обращения</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          Новое обращение
        </Button>
      </div>

      <Card style={{ borderRadius: 12 }}>
        <Table
          loading={loading}
          dataSource={tickets}
          rowKey="id"
          pagination={{
            current: page,
            total,
            pageSize: 20,
            onChange: setPage,
            showSizeChanger: false,
          }}
          onRow={(record) => ({
            onClick: () => navigate(`/catalog/support/${record.id}`),
            style: { cursor: "pointer" },
          })}
          columns={[
            { title: "#", dataIndex: "id", width: 60 },
            { title: "Тема", dataIndex: "subject", ellipsis: true },
            {
              title: "Статус",
              dataIndex: "status",
              width: 100,
              render: statusTag,
            },
            {
              title: "Сообщений",
              dataIndex: ["_count", "messages"],
              width: 110,
            },
            {
              title: "Обновлён",
              dataIndex: "updatedAt",
              width: 140,
              render: (d: string) => new Date(d).toLocaleDateString("ru-RU"),
            },
            {
              title: "",
              width: 48,
              render: () => <MessageOutlined style={{ color: "#2563eb" }} />,
            },
          ]}
        />
      </Card>

      <Modal
        title="Новое обращение"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item
            name="subject"
            label="Тема"
            rules={[
              { required: true, message: "Укажите тему" },
              { min: 3, message: "Минимум 3 символа" },
            ]}
          >
            <Input placeholder="Кратко опишите проблему" />
          </Form.Item>
          <Form.Item
            name="body"
            label="Сообщение"
            rules={[
              { required: true, message: "Опишите проблему" },
              { min: 10, message: "Минимум 10 символов" },
            ]}
          >
            <Input.TextArea rows={5} placeholder="Подробности: что произошло, на какой странице, что ожидали…" />
          </Form.Item>
          <PdConsentField />
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" loading={creating} block>
              Отправить
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
