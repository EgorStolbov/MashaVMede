import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Table, Button, Tag, Card, Input, Select, Badge } from "antd";
import { MessageOutlined } from "@ant-design/icons";
import { adminAPI } from "../../api";

export default function AdminSupportList() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [openCount, setOpenCount] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>("");
  const [search, setSearch] = useState("");

  const load = () => {
    setLoading(true);
    adminAPI
      .listSupportTickets(page, 20, status || undefined, search)
      .then((res) => {
        setTickets(res.data.tickets);
        setTotal(res.data.total);
        setOpenCount(res.data.openCount ?? 0);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [page, status]);

  const handleSearch = () => {
    setPage(1);
    load();
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <h1 style={{ margin: 0 }}>
          Техподдержка{" "}
          {openCount > 0 && <Badge count={openCount} style={{ marginLeft: 8 }} />}
        </h1>
      </div>

      <div className="admin-page-toolbar" style={{ marginBottom: 16 }}>
        <Input.Search
          placeholder="Поиск по теме или пользователю…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onSearch={handleSearch}
          style={{ maxWidth: 320, flex: "1 1 200px" }}
          allowClear
        />
        <Select
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          style={{ width: 160 }}
          options={[
            { value: "", label: "Все статусы" },
            { value: "OPEN", label: "Открытые" },
            { value: "CLOSED", label: "Закрытые" },
          ]}
        />
      </div>

      <Card style={{ borderRadius: 12 }}>
        <Table
          loading={loading}
          dataSource={tickets}
          rowKey="id"
          scroll={{ x: true }}
          pagination={{
            current: page,
            total,
            pageSize: 20,
            onChange: setPage,
            showSizeChanger: false,
          }}
          onRow={(record) => ({
            onClick: () => navigate(`/catalog/admin/support/${record.id}`),
            style: { cursor: "pointer" },
          })}
          columns={[
            { title: "#", dataIndex: "id", width: 60 },
            { title: "Тема", dataIndex: "subject", ellipsis: true },
            {
              title: "Пользователь",
              dataIndex: ["user", "username"],
              width: 140,
              render: (u: string, row: any) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{u}</div>
                  {row.user?.email && (
                    <div style={{ fontSize: 11, color: "#94a3b8" }}>{row.user.email}</div>
                  )}
                </div>
              ),
            },
            {
              title: "Статус",
              dataIndex: "status",
              width: 100,
              render: (s: string) =>
                s === "OPEN" ? <Tag color="blue">Открыт</Tag> : <Tag>Закрыт</Tag>,
            },
            {
              title: "Сообщ.",
              dataIndex: ["_count", "messages"],
              width: 80,
            },
            {
              title: "Обновлён",
              dataIndex: "updatedAt",
              width: 130,
              render: (d: string) =>
                new Date(d).toLocaleString("ru-RU", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                }),
            },
            {
              title: "",
              width: 48,
              render: () => <MessageOutlined style={{ color: "#2563eb" }} />,
            },
          ]}
        />
      </Card>
    </div>
  );
}
