import { useEffect, useState } from "react";
import { Card, Col, Row, Statistic, Table, Spin, Empty } from "antd";
import {
  TeamOutlined,
  ShoppingOutlined,
  DollarOutlined,
  EyeOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { adminAPI } from "../../api";

const PIE_COLORS = ["#2563eb", "#0ea5e9", "#14b8a6", "#8b5cf6", "#f59e0b", "#ef4444", "#64748b"];

function formatRub(n: number) {
  return new Intl.NumberFormat("ru-RU").format(n) + " ₽";
}

function formatDateShort(iso: string) {
  const [, m, d] = iso.split("-");
  return `${d}.${m}`;
}

function formatMonth(ym: string) {
  const [y, m] = ym.split("-");
  const names = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  return `${names[parseInt(m, 10) - 1]} ${y.slice(2)}`;
}

export default function AdminStats() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    adminAPI
      .getStats()
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!data) {
    return <Empty description="Не удалось загрузить статистику" />;
  }

  const { summary, byCourse, recentUsers, charts } = data;

  return (
    <div>
      <h1 className="admin-page-header" style={{ display: "block", marginBottom: 24 }}>
        Статистика
      </h1>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={12} lg={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic
              title="Регистрации"
              value={summary.totalUsers}
              suffix={<span style={{ fontSize: 13, color: "#64748b" }}>+{summary.usersThisMonth} мес.</span>}
              prefix={<TeamOutlined style={{ color: "#2563eb" }} />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic
              title="Покупки курсов"
              value={summary.totalPurchases}
              suffix={<span style={{ fontSize: 13, color: "#64748b" }}>+{summary.purchasesThisMonth} мес.</span>}
              prefix={<ShoppingOutlined style={{ color: "#0ea5e9" }} />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic
              title="Выручка"
              value={summary.totalRevenue}
              formatter={(v) => formatRub(Number(v))}
              prefix={<DollarOutlined style={{ color: "#14b8a6" }} />}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              За месяц: {formatRub(summary.revenueThisMonth)}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={6}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic
              title="Посещения"
              value={summary.totalVisits}
              suffix={<span style={{ fontSize: 13, color: "#64748b" }}>+{summary.visitsThisMonth} мес.</span>}
              prefix={<EyeOutlined style={{ color: "#8b5cf6" }} />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={14}>
          <Card title="Выручка по дням (30 дн.)" style={{ borderRadius: 12 }}>
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <AreaChart data={charts.revenueByDay}>
                  <defs>
                    <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tickFormatter={formatDateShort} fontSize={11} />
                  <YAxis fontSize={11} tickFormatter={(v) => `${v}`} />
                  <Tooltip
                    formatter={(v: number) => [formatRub(v), "Выручка"]}
                    labelFormatter={(l) => l}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#2563eb" fill="url(#revFill)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="Выручка по месяцам" style={{ borderRadius: 12 }}>
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={charts.monthlyRevenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tickFormatter={formatMonth} fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip
                    formatter={(v: number, name: string) =>
                      name === "revenue" ? [formatRub(v), "Выручка"] : [v, "Покупки"]
                    }
                  />
                  <Legend formatter={(v) => (v === "revenue" ? "Выручка" : "Покупки")} />
                  <Bar dataKey="revenue" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <Card title="Регистрации (30 дн.)" style={{ borderRadius: 12 }}>
            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={charts.registrationsByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tickFormatter={formatDateShort} fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={11} />
                  <Tooltip labelFormatter={(l) => l} formatter={(v: number) => [v, "Регистрации"]} />
                  <Bar dataKey="count" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Посещения (14 дн.)" style={{ borderRadius: 12 }}>
            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer>
                <AreaChart data={charts.visitsByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tickFormatter={formatDateShort} fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={11} />
                  <Tooltip />
                  <Legend
                    formatter={(v) =>
                      v === "views" ? "Просмотры" : "Уник. сессии"
                    }
                  />
                  <Area type="monotone" dataKey="views" stroke="#8b5cf6" fill="#8b5cf622" strokeWidth={2} />
                  <Area type="monotone" dataKey="uniqueSessions" stroke="#14b8a6" fill="#14b8a622" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={10}>
          <Card title="Продажи по курсам" style={{ borderRadius: 12 }}>
            {byCourse.length === 0 ? (
              <Empty description="Пока нет записей о покупках" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={byCourse}
                      dataKey="count"
                      nameKey="title"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      label={({ title, count }: any) => `${String(title).slice(0, 18)} (${count})`}
                    >
                      {byCourse.map((_: any, i: number) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number, _n, props: any) => [
                        `${v} шт. / ${formatRub(props.payload.revenue)}`,
                        props.payload.title,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card title="Курсы: покупки и выручка" style={{ borderRadius: 12 }}>
            <Table
              size="small"
              rowKey="courseId"
              pagination={false}
              dataSource={byCourse}
              locale={{ emptyText: "Нет данных — при выдаче доступа отметьте «Записать как покупку»" }}
              columns={[
                { title: "Курс", dataIndex: "title", ellipsis: true },
                {
                  title: "Цена",
                  dataIndex: "price",
                  width: 100,
                  render: (p: number) => formatRub(p || 0),
                },
                { title: "Покупок", dataIndex: "count", width: 90 },
                {
                  title: "Выручка",
                  dataIndex: "revenue",
                  width: 120,
                  render: (r: number) => formatRub(r || 0),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>

      <Card title="Последняя активность пользователей" style={{ borderRadius: 12 }}>
        <Table
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={recentUsers}
          columns={[
            {
              title: "Пользователь",
              dataIndex: "username",
              render: (u: string) => (
                <span>
                  <UserOutlined style={{ marginRight: 6, color: "#64748b" }} />
                  {u}
                </span>
              ),
            },
            {
              title: "Регистрация",
              dataIndex: "createdAt",
              width: 140,
              render: (d: string) => new Date(d).toLocaleDateString("ru-RU"),
            },
            {
              title: "Посл. активность",
              dataIndex: "lastActiveAt",
              width: 180,
              render: (d: string | null) =>
                d ? new Date(d).toLocaleString("ru-RU") : "—",
            },
            {
              title: "Курсов",
              dataIndex: ["_count", "grantedCourses"],
              width: 80,
            },
            {
              title: "Покупок",
              dataIndex: ["_count", "purchases"],
              width: 80,
            },
          ]}
        />
      </Card>
    </div>
  );
}
