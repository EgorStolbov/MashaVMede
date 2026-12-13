import { useEffect, useState } from "react";
import { Table, Tag, Input, Select, Space, Card, Statistic, Row, Col, Spin } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { adminAPI } from "../../api";
import { studyYearLabel } from "../../lib/studyYears";

type GrantRow = {
  id: string;
  kind: "course" | "section";
  userId: number;
  username: string;
  email: string | null;
  itemTitle: string;
  itemDetail: string;
  courseSlug: string;
  studyYear: number;
  grantedAt: string;
  expiresAt: string | null;
  active: boolean;
};

function fmt(iso: string | null | undefined) {
  if (!iso) return "бессрочно";
  return new Date(iso).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function AccessGrants() {
  const [rows, setRows] = useState<GrantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"active" | "expired" | "all">("active");
  const [summary, setSummary] = useState({ active: 0, expired: 0, all: 0 });

  const load = (q = search, st = status) => {
    setLoading(true);
    adminAPI
      .listAccessGrants(st, q)
      .then((res) => {
        setRows(res.data.rows || []);
        setSummary(res.data.summary || { active: 0, expired: 0, all: 0 });
      })
      .catch(() => {
        setRows([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8 }}>Сводка доступов</h1>
      <p style={{ color: "#64748b", marginBottom: 20 }}>
        Когда доступ открылся и когда заканчивается — по курсам (пакет) и отдельным модулям.
      </p>

      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="Активных" value={summary.active} valueStyle={{ color: "#166534" }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="Истёкших" value={summary.expired} valueStyle={{ color: "#9a3412" }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic title="Всего записей" value={summary.all} />
          </Card>
        </Col>
      </Row>

      <Space wrap style={{ marginBottom: 16 }}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Поиск: логин или email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onPressEnter={() => load()}
          style={{ width: 280 }}
        />
        <Select
          value={status}
          onChange={(v) => setStatus(v)}
          style={{ width: 180 }}
          options={[
            { value: "active", label: "Только активные" },
            { value: "expired", label: "Только истёкшие" },
            { value: "all", label: "Все" },
          ]}
        />
        <a onClick={() => load()} style={{ fontWeight: 600 }}>
          Обновить
        </a>
      </Space>

      {loading ? (
        <div style={{ textAlign: "center", padding: 48 }}>
          <Spin size="large" />
        </div>
      ) : (
        <Table
          rowKey="id"
          dataSource={rows}
          pagination={{ pageSize: 30, showSizeChanger: false }}
          scroll={{ x: 900 }}
          columns={[
            {
              title: "Пользователь",
              key: "user",
              render: (_: unknown, r: GrantRow) => (
                <div>
                  <div style={{ fontWeight: 700 }}>{r.username}</div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>{r.email || "—"}</div>
                </div>
              ),
            },
            {
              title: "Доступ",
              key: "item",
              render: (_: unknown, r: GrantRow) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{r.itemTitle}</div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>
                    {r.itemDetail}
                    {r.studyYear ? ` · ${studyYearLabel(r.studyYear)}` : ""}
                  </div>
                  <Tag style={{ marginTop: 4 }} color={r.kind === "course" ? "blue" : "default"}>
                    {r.kind === "course" ? "Пакет" : "Модуль"}
                  </Tag>
                </div>
              ),
            },
            {
              title: "Открыт",
              dataIndex: "grantedAt",
              width: 160,
              render: (d: string) => fmt(d),
            },
            {
              title: "До",
              dataIndex: "expiresAt",
              width: 180,
              render: (d: string | null, r: GrantRow) => (
                <span style={{ color: r.active ? "#166534" : "#9a3412", fontWeight: 600 }}>
                  {fmt(d)}
                </span>
              ),
            },
            {
              title: "Статус",
              dataIndex: "active",
              width: 110,
              render: (active: boolean) =>
                active ? <Tag color="green">Активен</Tag> : <Tag color="orange">Истёк</Tag>,
            },
          ]}
        />
      )}
    </div>
  );
}
