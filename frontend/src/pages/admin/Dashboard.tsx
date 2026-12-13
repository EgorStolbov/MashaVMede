import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Row, Col, Statistic } from "antd";
import {
  BookOutlined,
  TeamOutlined,
  AppstoreOutlined,
  BarChartOutlined,
} from "@ant-design/icons";
import { adminAPI } from "../../api";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ courses: 0, users: 0, revenue: 0 });

  useEffect(() => {
    Promise.all([
      adminAPI.listCourses(1, 1),
      adminAPI.listUsers(1, 1),
      adminAPI.getStats().catch(() => null),
    ]).then(([coursesRes, usersRes, statsRes]) => {
      setStats({
        courses: coursesRes.data.total,
        users: usersRes.data.total,
        revenue: statsRes?.data?.summary?.totalRevenue ?? 0,
      });
    });
  }, []);

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 800, fontFamily: "Manrope, sans-serif", marginBottom: 32, textAlign: "center" }}>
        Админ-панель
      </h1>

      <Row gutter={[24, 24]}>
        <Col xs={24} sm={12} lg={6}>
          <Card
            hoverable
            onClick={() => navigate("/catalog/admin/stats")}
            style={{ borderRadius: 16, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
          >
            <Statistic
              title="Статистика"
              value={stats.revenue}
              suffix="₽"
              prefix={<BarChartOutlined style={{ color: "#2563eb" }} />}
              valueStyle={{ fontSize: 28, fontWeight: 700, color: "#0f172a" }}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            hoverable
            onClick={() => navigate("/catalog/admin/courses")}
            style={{ borderRadius: 16, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
          >
            <Statistic
              title="Курсы"
              value={stats.courses}
              prefix={<BookOutlined style={{ color: "#2563eb" }} />}
              valueStyle={{ fontSize: 36, fontWeight: 700, color: "#0f172a" }}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            hoverable
            onClick={() => navigate("/catalog/admin/users")}
            style={{ borderRadius: 16, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
          >
            <Statistic
              title="Пользователи"
              value={stats.users}
              prefix={<TeamOutlined style={{ color: "#2563eb" }} />}
              valueStyle={{ fontSize: 36, fontWeight: 700, color: "#0f172a" }}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            hoverable
            onClick={() => navigate("/catalog/admin/access")}
            style={{ borderRadius: 16, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
          >
            <Statistic
              title="Сводка доступов"
              value="→"
              prefix={<TeamOutlined style={{ color: "#2563eb" }} />}
              valueStyle={{ fontSize: 36, fontWeight: 700, color: "#0f172a" }}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            hoverable
            onClick={() => navigate("/catalog/admin/subjects")}
            style={{ borderRadius: 16, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
          >
            <Statistic
              title="Виды предметов"
              value="→"
              prefix={<AppstoreOutlined style={{ color: "#2563eb" }} />}
              valueStyle={{ fontSize: 36, fontWeight: 700, color: "#0f172a" }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
