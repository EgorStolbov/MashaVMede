import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button, Empty, Spin, Tag, Modal, Form, Input, message, List, Tooltip,
} from "antd";
import {
  DeleteOutlined, LockOutlined, BookOutlined, CopyOutlined, QuestionCircleOutlined, KeyOutlined,
} from "@ant-design/icons";
import { authAPI, coursesAPI } from "../api";
import { useAuthStore } from "../store/auth";
import { studyYearLabel } from "../lib/studyYears";

interface MyCourse {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  subject: string;
  studyYear: number;
  imageUrl: string | null;
  grantedAt?: string;
  expiresAt?: string | null;
  _count?: { sections: number };
}

function NewBadge() {
  return <span className="badge-new">Новое</span>;
}

export default function Profile() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [courses, setCourses] = useState<MyCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [deleteForm] = Form.useForm();
  const [passwordForm] = Form.useForm();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    // Quietly refresh user (devices/points) without flipping global auth.loading —
    // that would remount the app and loop the profile spinner.
    authAPI
      .me()
      .then((res) => {
        if (cancelled) return;
        const data = res.data;
        localStorage.setItem("pomogator:user", JSON.stringify(data));
        useAuthStore.setState({ user: data });
      })
      .catch(() => {});
    coursesAPI
      .my()
      .then((res) => {
        if (!cancelled) setCourses(res.data || []);
      })
      .catch(() => {
        if (!cancelled) setCourses([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDelete = async (values: { password: string }) => {
    setDeleting(true);
    try {
      await authAPI.deleteAccount(values.password);
      message.success("Аккаунт удалён");
      setDeleteOpen(false);
      logout();
      navigate("/login", { replace: true });
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось удалить аккаунт");
    } finally {
      setDeleting(false);
    }
  };

  const handleChangePassword = async (values: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    setPasswordSaving(true);
    try {
      await authAPI.changePassword(
        values.currentPassword,
        values.newPassword,
        values.confirmPassword
      );
      message.success("Пароль изменён");
      setPasswordOpen(false);
      passwordForm.resetFields();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось сменить пароль");
    } finally {
      setPasswordSaving(false);
    }
  };

  const isAdmin = user?.role === "ADMIN";
  const deviceCount = user?.deviceCount ?? 0;
  const maxDevices = isAdmin ? null : user?.maxDevices ?? 5;
  const deviceLimitLabel = maxDevices == null ? "∞" : String(maxDevices);

  return (
    <div className="profile-page">
      <h1 style={{ marginBottom: 20 }}>Профиль</h1>

      <section className="profile-card">
        <div className="profile-card-label">Аккаунт</div>
        <div className="profile-card-name">{user?.username}</div>
        {user?.email ? (
          <div className="profile-card-meta">{user.email}</div>
        ) : (
          <div className="profile-card-meta">Email не указан</div>
        )}
        <Button
          icon={<KeyOutlined />}
          onClick={() => {
            passwordForm.resetFields();
            setPasswordOpen(true);
          }}
          style={{ marginTop: 14 }}
        >
          Сменить пароль
        </Button>
      </section>

      <section className="profile-card">
        <div className="profile-card-label">
          Баллы
          <NewBadge />
        </div>
        <div className="profile-points-row">
          <span className="profile-points-value">{user?.points ?? 0}</span>
          <span className="profile-points-hint">баллов · 1 балл = 1 ₽, бессрочные</span>
        </div>
        {user?.referralCode ? (
          <div className="profile-referral-pill">
            <span>Твой код <code>{user.referralCode}</code></span>
            <Tooltip
              title={
                <>
                  Друг может назвать этот код админу при покупке — вам начислят 200 баллов
                  (1 балл = 1 ₽). Один человек может применить чужой код только один раз;
                  ваш код могут использовать разные люди. Если баллов хватает на полную цену —
                  курс можно купить на сайте без админа.
                </>
              }
              placement="top"
              mouseEnterDelay={0.15}
            >
              <QuestionCircleOutlined
                style={{ color: "#64748b", fontSize: 16, cursor: "help" }}
                aria-label="Как работает реферальный код"
              />
            </Tooltip>
            <Button
              size="small"
              type="text"
              icon={<CopyOutlined />}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(user.referralCode!);
                  message.success("Код скопирован");
                } catch {
                  message.error("Не удалось скопировать");
                }
              }}
            />
          </div>
        ) : null}
        <p className="profile-card-text">
          Друг называет твой код при покупке — тебе +200 баллов. Нашёл ошибку в материалах —
          напиши в поддержку, за полезный отчёт +50 баллов.
        </p>
      </section>

      <section className="profile-card">
        <div className="profile-card-label">
          Устройства: {deviceCount} из {deviceLimitLabel}
          <NewBadge />
        </div>
        <p className="profile-card-text" style={{ marginBottom: 0 }}>
          Один аккаунт — один человек.{" "}
          {maxDevices == null
            ? "Лимит устройств не ограничен."
            : `Вход с ${maxDevices + 1}-го устройства заблокирован.`}
        </p>
      </section>

      <section className="profile-card">
        <div className="profile-card-label" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <BookOutlined /> Курсы с полным доступом
        </div>
        {loading ? (
          <div style={{ textAlign: "center", padding: 24 }}>
            <Spin />
          </div>
        ) : courses.length === 0 ? (
          <Empty description="Нет курсов с полным доступом" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <List
            dataSource={courses}
            renderItem={(course) => (
              <List.Item
                actions={[
                  <Button key="open" type="link" onClick={() => navigate(`/course/${course.slug}`)}>
                    Открыть
                  </Button>,
                ]}
              >
                <List.Item.Meta
                  title={course.title}
                  description={
                    <span style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                      <Tag>{studyYearLabel(course.studyYear)}</Tag>
                      {course.expiresAt ? (
                        <span style={{ color: "#64748b", fontSize: 13 }}>
                          до {new Date(course.expiresAt).toLocaleDateString("ru-RU")}
                        </span>
                      ) : (
                        <Tag color="green">Бессрочно</Tag>
                      )}
                    </span>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </section>

      <section className="profile-card profile-danger">
        <div className="profile-card-label danger">
          Опасная зона
          <NewBadge />
        </div>
        <p className="profile-card-text">
          Удаление аккаунта необратимо: пропадут доступы к модулям, баллы, прогресс и обращения в
          поддержку.
        </p>
        <Button
          danger
          icon={<DeleteOutlined />}
          onClick={() => {
            deleteForm.resetFields();
            setDeleteOpen(true);
          }}
        >
          Удалить аккаунт
        </Button>
      </section>

      <Modal
        title="Сменить пароль"
        open={passwordOpen}
        onCancel={() => setPasswordOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={passwordForm} layout="vertical" onFinish={handleChangePassword}>
          <Form.Item
            name="currentPassword"
            label="Текущий пароль"
            rules={[{ required: true, message: "Введите текущий пароль" }]}
          >
            <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="Новый пароль"
            rules={[
              { required: true, message: "Введите новый пароль" },
              { min: 6, message: "Минимум 6 символов" },
            ]}
          >
            <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Повтор нового пароля"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Повторите новый пароль" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) return Promise.resolve();
                  return Promise.reject(new Error("Пароли не совпадают"));
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" loading={passwordSaving} block>
              Сохранить
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Удалить аккаунт?"
        open={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        footer={null}
        destroyOnClose
      >
        <p style={{ marginBottom: 16, color: "#64748b" }}>
          Введите пароль, чтобы подтвердить удаление аккаунта <strong>{user?.username}</strong>.
        </p>
        <Form form={deleteForm} layout="vertical" onFinish={handleDelete}>
          <Form.Item
            name="password"
            label="Пароль"
            rules={[{ required: true, message: "Введите пароль" }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Пароль"
              autoComplete="current-password"
            />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" danger htmlType="submit" loading={deleting} block>
              Удалить навсегда
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
