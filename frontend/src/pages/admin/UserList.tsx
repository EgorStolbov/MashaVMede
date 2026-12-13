import { useEffect, useState } from "react";
import {
  Table, Button, Input, Tag, Space, Modal, Select, DatePicker, message,
  Popconfirm, Card, Descriptions, Switch, InputNumber,
} from "antd";
import { SearchOutlined, PlusOutlined, DeleteOutlined, EyeOutlined } from "@ant-design/icons";
import { adminAPI } from "../../api";
import { useAuthStore } from "../../store/auth";
import TesterAccessModal from "../../components/admin/TesterAccessModal";
import dayjs from "dayjs";

export default function AdminUsers() {
  const currentUser = useAuthStore((s) => s.user);
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Grant full-course modal
  const [grantOpen, setGrantOpen] = useState(false);
  const [grantUserId, setGrantUserId] = useState<number | null>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [allCourses, setAllCourses] = useState<any[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [expiresAt, setExpiresAt] = useState<dayjs.Dayjs | null>(null);
  const [noExpiry, setNoExpiry] = useState(true);
  const [recordPurchase, setRecordPurchase] = useState(true);
  const [purchaseAmount, setPurchaseAmount] = useState<number | null>(null);

  // Grant module (section) modal
  const [moduleGrantOpen, setModuleGrantOpen] = useState(false);
  const [moduleGrantUserId, setModuleGrantUserId] = useState<number | null>(null);
  const [moduleCourseId, setModuleCourseId] = useState<number | null>(null);
  const [moduleSections, setModuleSections] = useState<any[]>([]);
  const [moduleSectionsLoading, setModuleSectionsLoading] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState<number | null>(null);
  const [moduleExpiresAt, setModuleExpiresAt] = useState<dayjs.Dayjs | null>(null);
  const [moduleNoExpiry, setModuleNoExpiry] = useState(true);
  const [moduleRecordPurchase, setModuleRecordPurchase] = useState(true);
  const [modulePurchaseAmount, setModulePurchaseAmount] = useState<number | null>(null);

  // Tester access modal
  const [testerAccessOpen, setTesterAccessOpen] = useState(false);
  const [testerAccessUserId, setTesterAccessUserId] = useState<number | null>(null);
  const [testerAccessUsername, setTesterAccessUsername] = useState("");
  // Detail modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailUser, setDetailUser] = useState<any>(null);

  // Points modal
  const [pointsOpen, setPointsOpen] = useState(false);
  const [pointsUserId, setPointsUserId] = useState<number | null>(null);
  const [pointsUsername, setPointsUsername] = useState("");
  const [pointsBalance, setPointsBalance] = useState(0);
  const [pointsDelta, setPointsDelta] = useState<number | null>(100);
  const [pointsNote, setPointsNote] = useState("");
  const [pointsSaving, setPointsSaving] = useState(false);
  const [pointTx, setPointTx] = useState<any[]>([]);

  // Referral redeem modal
  const [referralOpen, setReferralOpen] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [referralBuyerId, setReferralBuyerId] = useState<number | null>(null);
  const [referralNote, setReferralNote] = useState("");
  const [referralLookup, setReferralLookup] = useState<any>(null);
  const [referralSaving, setReferralSaving] = useState(false);
  const [referralRecent, setReferralRecent] = useState<any[]>([]);
  const [markRefCode, setMarkRefCode] = useState("");
  const [markRefSaving, setMarkRefSaving] = useState(false);

  const loadUsers = () => {
    setLoading(true);
    adminAPI
      .listUsers(page, 20, search)
      .then((res) => {
        setUsers(res.data.users);
        setTotal(res.data.total);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, [page, search]);

  useEffect(() => {
    adminAPI.listCourses(1, 100).then((res) => setAllCourses(res.data.courses));
  }, []);

  const handleOpenGrant = async (userId: number) => {
    setGrantUserId(userId);
    setSelectedCourseId(null);
    setExpiresAt(null);
    setNoExpiry(true);
    setRecordPurchase(true);
    setPurchaseAmount(null);
    try {
      const res = await adminAPI.getUser(userId);
      setCourses(res.data.grantedCourses?.map((gc: any) => gc.course) || []);
    } catch {
      setCourses([]);
    }
    setGrantOpen(true);
  };

  const handleSelectCourse = (courseId: number) => {
    setSelectedCourseId(courseId);
    const course = allCourses.find((c) => c.id === courseId);
    setPurchaseAmount(course?.price ?? 0);
  };

  const handleGrant = async () => {
    if (!grantUserId || !selectedCourseId) {
      message.warning("Выберите курс");
      return;
    }
    try {
      const expires = noExpiry ? undefined : expiresAt?.toISOString();
      await adminAPI.grantCourse(grantUserId, selectedCourseId, expires, {
        recordPurchase,
        amount: purchaseAmount ?? undefined,
      });
      message.success(recordPurchase ? "Курс выдан и покупка записана" : "Курс выдан");
      setGrantOpen(false);
      loadUsers();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleOpenModuleGrant = (userId: number) => {
    setModuleGrantUserId(userId);
    setModuleCourseId(null);
    setModuleSections([]);
    setSelectedSectionId(null);
    setModuleExpiresAt(null);
    setModuleNoExpiry(true);
    setModuleRecordPurchase(true);
    setModulePurchaseAmount(null);
    setModuleGrantOpen(true);
  };

  const handleSelectModuleCourse = async (courseId: number) => {
    setModuleCourseId(courseId);
    setSelectedSectionId(null);
    setModulePurchaseAmount(null);
    setModuleSectionsLoading(true);
    try {
      const res = await adminAPI.getCourse(courseId);
      setModuleSections(res.data.sections || []);
    } catch {
      setModuleSections([]);
      message.error("Не удалось загрузить модули курса");
    } finally {
      setModuleSectionsLoading(false);
    }
  };

  const handleSelectSection = (sectionId: number) => {
    setSelectedSectionId(sectionId);
    const section = moduleSections.find((s) => s.id === sectionId);
    setModulePurchaseAmount(section?.price ?? 0);
  };

  const handleModuleGrant = async () => {
    if (!moduleGrantUserId || !selectedSectionId) {
      message.warning("Выберите курс и модуль");
      return;
    }
    if (!moduleNoExpiry && !moduleExpiresAt) {
      message.warning("Укажите дату окончания или выберите бессрочно");
      return;
    }
    try {
      const expires = moduleNoExpiry ? undefined : moduleExpiresAt?.toISOString();
      await adminAPI.grantSection(moduleGrantUserId, selectedSectionId, expires, {
        recordPurchase: moduleRecordPurchase,
        amount: modulePurchaseAmount ?? undefined,
      });
      message.success(
        moduleRecordPurchase ? "Модуль выдан и покупка записана" : "Доступ к модулю выдан"
      );
      setModuleGrantOpen(false);
      loadUsers();
      if (detailUser?.id === moduleGrantUserId) {
        await refreshDetailUser(moduleGrantUserId);
        setDetailOpen(true);
      }
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleRevokeSection = async (userId: number, sectionId: number) => {
    try {
      await adminAPI.revokeSection(userId, sectionId);
      message.success("Доступ к модулю отозван");
      loadUsers();
      if (detailUser?.id === userId) {
        refreshDetailUser(userId);
      }
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleGrantAllPublished = async () => {
    Modal.confirm({
      title: "Выдать полный доступ ко всем курсам всем студентам?",
      content: "Студенты без гранта видят только первую главу. Эта операция выдаст полный доступ ко всем опубликованным курсам.",
      okText: "Выдать полный доступ",
      cancelText: "Отмена",
      onOk: async () => {
        try {
          const res = await adminAPI.grantAllPublished();
          message.success(`Готово: создано выдач ${res.data.created} (студентов ${res.data.users}, курсов ${res.data.courses})`);
          loadUsers();
        } catch (err: any) {
          message.error(err.response?.data?.error || "Ошибка");
        }
      },
    });
  };

  const handleRevoke = async (userId: number, courseId: number) => {
    try {
      await adminAPI.revokeCourse(userId, courseId);
      message.success("Доступ отозван");
      loadUsers();
      if (detailUser?.id === userId) {
        refreshDetailUser(userId);
      }
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleShowDetail = async (userId: number) => {
    try {
      const res = await adminAPI.getUser(userId);
      setDetailUser(res.data);
      setDetailOpen(true);
    } catch (err: any) {
      message.error("Ошибка загрузки данных");
    }
  };

  const handleChangeRole = async (userId: number, role: "USER" | "ADMIN" | "TESTER") => {
    try {
      await adminAPI.updateUserRole(userId, role);
      message.success("Роль обновлена");
      const res = await adminAPI.getUser(userId);
      setDetailUser(res.data);
      loadUsers();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleChangeMaxDevices = async (userId: number, maxDevices: number | null) => {
    try {
      await adminAPI.updateUserMaxDevices(userId, maxDevices);
      message.success(maxDevices == null ? "Лимит устройств: безлимит" : `Лимит устройств: ${maxDevices}`);
      const res = await adminAPI.getUser(userId);
      setDetailUser(res.data);
      loadUsers();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const deviceLimitLabel = (record: any) => {
    if (record.role === "ADMIN" || record.maxDevices == null) return "∞";
    return String(record.maxDevices);
  };

  const handleOpenTesterAccess = (userId: number, username: string) => {
    setTesterAccessUserId(userId);
    setTesterAccessUsername(username);
    setTesterAccessOpen(true);
  };

  const refreshDetailUser = async (userId: number) => {
    const res = await adminAPI.getUser(userId);
    setDetailUser(res.data);
  };

  const handleDeleteUser = async (userId: number, username: string) => {
    setDeletingId(userId);
    try {
      await adminAPI.deleteUser(userId);
      message.success(`Аккаунт «${username}» удалён`);
      if (detailUser?.id === userId) {
        setDetailOpen(false);
        setDetailUser(null);
      }
      loadUsers();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось удалить");
    } finally {
      setDeletingId(null);
    }
  };

  const roleLabel = (role: string) => {
    if (role === "ADMIN") return "Админ";
    if (role === "TESTER") return "Тестер";
    return "Пользователь";
  };

  const roleColor = (role: string) => {
    if (role === "ADMIN") return "purple";
    if (role === "TESTER") return "cyan";
    return "default";
  };


  const handleOpenPoints = async (record: any) => {
    setPointsUserId(record.id);
    setPointsUsername(record.username);
    setPointsBalance(record.points ?? 0);
    setPointsDelta(100);
    setPointsNote("");
    setPointsOpen(true);
    try {
      const res = await adminAPI.listPointTransactions(record.id, 20);
      setPointTx(res.data.transactions || []);
    } catch {
      setPointTx([]);
    }
  };

  const handleAdjustPoints = async () => {
    if (!pointsUserId || !pointsDelta) {
      message.warning("Укажите изменение баллов");
      return;
    }
    setPointsSaving(true);
    try {
      const res = await adminAPI.adjustUserPoints(pointsUserId, pointsDelta, pointsNote || undefined);
      setPointsBalance(res.data.points);
      message.success(`Баланс обновлён: ${res.data.points} баллов`);
      setPointsDelta(100);
      setPointsNote("");
      loadUsers();
      if (detailUser?.id === pointsUserId) {
        setDetailUser({ ...detailUser, points: res.data.points });
      }
      const tx = await adminAPI.listPointTransactions(pointsUserId, 20);
      setPointTx(tx.data.transactions || []);
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось изменить баллы");
    } finally {
      setPointsSaving(false);
    }
  };


  const handleOpenReferral = async () => {
    setReferralCode("");
    setReferralBuyerId(null);
    setReferralNote("");
    setReferralLookup(null);
    setReferralOpen(true);
    try {
      const res = await adminAPI.listRecentReferrals(20);
      setReferralRecent(res.data.redemptions || []);
    } catch {
      setReferralRecent([]);
    }
  };

  const handleLookupReferral = async () => {
    if (!referralCode.trim()) {
      message.warning("Введите код");
      return;
    }
    try {
      const res = await adminAPI.lookupReferral(referralCode.trim());
      setReferralLookup(res.data);
      message.success(`Код владельца: ${res.data.owner.username}`);
    } catch (err: any) {
      setReferralLookup(null);
      message.error(err.response?.data?.error || "Код не найден");
    }
  };

  const handleRedeemReferral = async () => {
    if (!referralCode.trim() || !referralBuyerId) {
      message.warning("Укажите код и покупателя");
      return;
    }
    setReferralSaving(true);
    try {
      const res = await adminAPI.redeemReferral(
        referralCode.trim(),
        referralBuyerId,
        referralNote || undefined
      );
      message.success(
        `+${res.data.pointsAwarded} баллов пользователю «${res.data.owner.username}» (баланс ${res.data.owner.points})`
      );
      setReferralNote("");
      setReferralBuyerId(null);
      loadUsers();
      const recent = await adminAPI.listRecentReferrals(20);
      setReferralRecent(recent.data.redemptions || []);
      if (referralCode.trim()) {
        const look = await adminAPI.lookupReferral(referralCode.trim());
        setReferralLookup(look.data);
      }
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось активировать");
    } finally {
      setReferralSaving(false);
    }
  };

  const columns = [
    {
      title: "ID",
      dataIndex: "id",
      width: 60,
    },
    {
      title: "Имя пользователя",
      dataIndex: "username",
      render: (username: string) => <span style={{ fontWeight: 600 }}>{username}</span>,
    },
    {
      title: "Роль",
      dataIndex: "role",
      width: 120,
      render: (role: string) => (
        <Tag color={roleColor(role)}>
          {roleLabel(role)}
        </Tag>
      ),
    },
    {
      title: "Баллы",
      dataIndex: "points",
      width: 90,
      render: (points: number) => points ?? 0,
    },
    {
      title: "Реф. код",
      dataIndex: "referralCode",
      width: 120,
      render: (code: string | null) =>
        code ? <code style={{ fontSize: 12 }}>{code}</code> : "—",
    },
    {
      title: "Полный доступ",
      dataIndex: ["_count", "grantedCourses"],
      width: 110,
    },
    {
      title: "Модули",
      dataIndex: ["_count", "sectionGrants"],
      width: 90,
    },
    {
      title: "Устройства",
      width: 120,
      render: (_: any, record: any) => (
        <span>
          {record._count?.devices ?? 0}/{deviceLimitLabel(record)}
        </span>
      ),
    },
    {
      title: "Регистрация",
      dataIndex: "createdAt",
      width: 160,
      render: (date: string) => new Date(date).toLocaleDateString("ru-RU"),
    },
    {
      title: "Действия",
      width: 340,
      render: (_: any, record: any) => (
        <Space wrap>
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleShowDetail(record.id)}
          />
          <Button
            type="link"
            size="small"
            onClick={() => handleOpenPoints(record)}
          >
            Баллы
          </Button>
          {record.role !== "TESTER" && (
            <>
              <Button
                type="link"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => handleOpenGrant(record.id)}
              >
                Полный
              </Button>
              <Button
                type="link"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => handleOpenModuleGrant(record.id)}
              >
                Модуль
              </Button>
            </>
          )}
          {record.role === "TESTER" && (
            <Button
              type="link"
              size="small"
              onClick={() => handleOpenTesterAccess(record.id, record.username)}
            >
              Доступы
            </Button>
          )}
          {record.id !== currentUser?.id && (
            <Popconfirm
              title="Удалить аккаунт?"
              description={`Пользователь «${record.username}» будет удалён безвозвратно.`}
              okText="Удалить"
              cancelText="Отмена"
              okButtonProps={{ danger: true, loading: deletingId === record.id }}
              onConfirm={() => handleDeleteUser(record.id, record.username)}
            >
              <Button type="link" size="small" danger icon={<DeleteOutlined />}>
                Удалить
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const availableCourses = allCourses.filter(
    (c) => !courses.some((uc) => uc.id === c.id)
  );

  return (
    <div>
      <h1 className="admin-page-header" style={{ display: "block", marginBottom: 24 }}>Пользователи</h1>

      <div className="admin-page-toolbar">
        <Input
          placeholder="Поиск по имени пользователя..."
          prefix={<SearchOutlined />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 350, flex: "1 1 220px", borderRadius: 10 }}
          allowClear
        />
        <Button type="primary" onClick={handleOpenReferral}>
          Отметить реферал
        </Button>
        <Button onClick={handleGrantAllPublished}>
          Выдать полный доступ всем
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={users}
        rowKey="id"
        loading={loading}
        scroll={{ x: true }}
        pagination={{
          current: page,
          total,
          pageSize: 20,
          onChange: setPage,
          showSizeChanger: false,
        }}
        style={{ borderRadius: 12, overflow: "hidden" }}
      />

      {/* Grant Course Modal */}
      <Modal
        title="Выдать полный доступ к курсу"
        open={grantOpen}
        onCancel={() => setGrantOpen(false)}
        onOk={handleGrant}
        okText="Выдать полный доступ"
        cancelText="Отмена"
      >
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontWeight: 600, marginBottom: 8 }}>Текущие курсы:</p>
          {courses.length === 0 ? (
            <Tag>Нет курсов</Tag>
          ) : (
            courses.map((c: any) => (
              <Tag key={c.id} color="blue" style={{ marginBottom: 4 }}>
                {c.title}
              </Tag>
            ))
          )}
        </div>

        <div style={{ marginBottom: 16 }}>
          <p style={{ fontWeight: 600, marginBottom: 8 }}>Новый курс:</p>
          <Select
            placeholder="Выберите курс"
            style={{ width: "100%" }}
            value={selectedCourseId}
            onChange={handleSelectCourse}
            options={availableCourses.map((c) => ({
              value: c.id,
              label: c.price > 0
                ? `${c.title} (${new Intl.NumberFormat("ru-RU").format(c.price)} ₽)`
                : c.title,
            }))}
          />
        </div>

        <div style={{ marginBottom: 16, padding: 12, background: "#f8fafc", borderRadius: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontWeight: 600 }}>Записать как покупку</span>
            <Switch checked={recordPurchase} onChange={setRecordPurchase} />
          </div>
          {recordPurchase && (
            <>
              <p style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>
                Сумма попадёт в статистику выручки. По умолчанию — цена курса.
              </p>
              <InputNumber
                style={{ width: "100%" }}
                min={0}
                value={purchaseAmount}
                onChange={(v) => setPurchaseAmount(v)}
                addonAfter="₽"
                placeholder="Сумма"
              />
            </>
          )}
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontWeight: 600 }}>Срок доступа:</span>
            <Button
              size="small"
              type={noExpiry ? "primary" : "default"}
              onClick={() => setNoExpiry(true)}
            >
              Бессрочно
            </Button>
          </div>
          {!noExpiry && (
            <DatePicker
              style={{ width: "100%" }}
              placeholder="Дата окончания"
              value={expiresAt}
              onChange={setExpiresAt}
              disabledDate={(current) => current && current < dayjs().startOf("day")}
            />
          )}
          {!noExpiry && (
            <Button
              size="small"
              style={{ marginTop: 8 }}
              onClick={() => {
                setExpiresAt(dayjs().add(2, "month"));
              }}
            >
              +2 месяца от сегодня
            </Button>
          )}
          <Button
            size="small"
            style={{ marginTop: 8, marginLeft: 8 }}
            type={!noExpiry ? "primary" : "default"}
            onClick={() => setNoExpiry(false)}
          >
            Задать дату
          </Button>
        </div>
      </Modal>

      {/* Grant Module Modal */}
      <Modal
        title="Выдать доступ к модулю"
        open={moduleGrantOpen}
        onCancel={() => setModuleGrantOpen(false)}
        onOk={handleModuleGrant}
        okText="Выдать модуль"
        cancelText="Отмена"
      >
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontWeight: 600, marginBottom: 8 }}>Курс:</p>
          <Select
            placeholder="Выберите курс"
            style={{ width: "100%" }}
            value={moduleCourseId}
            onChange={handleSelectModuleCourse}
            showSearch
            optionFilterProp="label"
            options={allCourses.map((c) => ({
              value: c.id,
              label: c.title,
            }))}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <p style={{ fontWeight: 600, marginBottom: 8 }}>Модуль:</p>
          <Select
            placeholder={moduleCourseId ? "Выберите модуль" : "Сначала выберите курс"}
            style={{ width: "100%" }}
            value={selectedSectionId}
            onChange={handleSelectSection}
            disabled={!moduleCourseId}
            loading={moduleSectionsLoading}
            options={moduleSections.map((s) => ({
              value: s.id,
              label:
                s.price > 0
                  ? `${s.title} (${new Intl.NumberFormat("ru-RU").format(s.price)} ₽)`
                  : s.title,
            }))}
          />
        </div>

        <div style={{ marginBottom: 16, padding: 12, background: "#f8fafc", borderRadius: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontWeight: 600 }}>Записать как покупку</span>
            <Switch checked={moduleRecordPurchase} onChange={setModuleRecordPurchase} />
          </div>
          {moduleRecordPurchase && (
            <>
              <p style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>
                Сумма попадёт в статистику выручки. По умолчанию — цена модуля.
              </p>
              <InputNumber
                style={{ width: "100%" }}
                min={0}
                value={modulePurchaseAmount}
                onChange={(v) => setModulePurchaseAmount(v)}
                addonAfter="₽"
                placeholder="Сумма"
              />
            </>
          )}
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontWeight: 600 }}>Срок доступа:</span>
            <Button
              size="small"
              type={moduleNoExpiry ? "primary" : "default"}
              onClick={() => setModuleNoExpiry(true)}
            >
              Бессрочно
            </Button>
          </div>
          {!moduleNoExpiry && (
            <DatePicker
              style={{ width: "100%" }}
              placeholder="Дата окончания"
              value={moduleExpiresAt}
              onChange={setModuleExpiresAt}
              disabledDate={(current) => current && current < dayjs().startOf("day")}
            />
          )}
          {!moduleNoExpiry && (
            <Button
              size="small"
              style={{ marginTop: 8 }}
              onClick={() => {
                setModuleExpiresAt(dayjs().add(2, "month"));
              }}
            >
              +2 месяца от сегодня
            </Button>
          )}
          <Button
            size="small"
            style={{ marginTop: 8, marginLeft: 8 }}
            type={!moduleNoExpiry ? "primary" : "default"}
            onClick={() => setModuleNoExpiry(false)}
          >
            Задать дату
          </Button>
        </div>
      </Modal>

      {/* User Detail Modal */}
      <Modal
        title={`Профиль: ${detailUser?.username || ""}`}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={null}
        width={600}
      >
        {detailUser && (
          <>
            <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="ID">{detailUser.id}</Descriptions.Item>
              <Descriptions.Item label="Имя пользователя">{detailUser.username}</Descriptions.Item>
              <Descriptions.Item label="Роль">
                <Space>
                  <Tag color={roleColor(detailUser.role)}>
                    {detailUser.role === "ADMIN" ? "Администратор" : detailUser.role === "TESTER" ? "Тестер" : "Пользователь"}
                  </Tag>
                  <Select
                    size="small"
                    style={{ width: 140 }}
                    value={detailUser.role}
                    onChange={(v) => handleChangeRole(detailUser.id, v)}
                    options={[
                      { value: "USER", label: "Пользователь" },
                      { value: "TESTER", label: "Тестер" },
                      { value: "ADMIN", label: "Админ" },
                    ]}
                  />
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Реферальный код">
                <code>{detailUser.referralCode || "—"}</code>
              </Descriptions.Item>
              <Descriptions.Item label="Баллы">
                <Space>
                  <strong>{detailUser.points ?? 0}</strong>
                  <Button size="small" onClick={() => handleOpenPoints(detailUser)}>Изменить</Button>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Применённый реферал">
                {detailUser.referralUsed ? (
                  <div>
                    Код <code>{detailUser.referralUsed.code}</code> владельца{" "}
                    <strong>{detailUser.referralUsed.owner?.username}</strong>
                    <div style={{ color: "#94a3b8", fontSize: 12, marginTop: 4 }}>
                      {new Date(detailUser.referralUsed.createdAt).toLocaleString("ru-RU")}
                      {" · +"}
                      {detailUser.referralUsed.pointsAwarded} баллов владельцу
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <span style={{ color: "#94a3b8" }}>Ещё не применял чужой код</span>
                    <Space.Compact>
                      <Input
                        placeholder="Код друга MV-…"
                        value={markRefCode}
                        onChange={(e) => setMarkRefCode(e.target.value.toUpperCase())}
                        style={{ maxWidth: 180 }}
                      />
                      <Button
                        type="primary"
                        size="small"
                        loading={markRefSaving}
                        onClick={async () => {
                          if (!markRefCode.trim()) {
                            message.warning("Введите код");
                            return;
                          }
                          setMarkRefSaving(true);
                          try {
                            const res = await adminAPI.redeemReferral(
                              markRefCode.trim(),
                              detailUser.id,
                              `Отмечено в карточке пользователя`
                            );
                            message.success(
                              `Отмечено: код ${res.data.owner.referralCode}, +${res.data.pointsAwarded} «${res.data.owner.username}»`
                            );
                            setMarkRefCode("");
                            await refreshDetailUser(detailUser.id);
                            loadUsers();
                          } catch (err: any) {
                            message.error(err.response?.data?.error || "Не удалось отметить");
                          } finally {
                            setMarkRefSaving(false);
                          }
                        }}
                      >
                        Отметить реферал
                      </Button>
                    </Space.Compact>
                  </div>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Дата регистрации">
                {new Date(detailUser.createdAt).toLocaleDateString("ru-RU")}
              </Descriptions.Item>
              <Descriptions.Item label="Устройства">
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <span>
                    Привязано: {detailUser.devices?.length ?? 0}
                    {detailUser.role === "ADMIN"
                      ? " · лимит: безлимит (админ)"
                      : detailUser.maxDevices == null
                        ? " · лимит: безлимит"
                        : ` · лимит: ${detailUser.maxDevices}`}
                  </span>
                  {detailUser.role !== "ADMIN" && (
                    <Space wrap>
                      <InputNumber
                        min={1}
                        max={1000}
                        size="small"
                        value={detailUser.maxDevices ?? undefined}
                        placeholder="Лимит"
                        onChange={(v) => {
                          if (typeof v === "number") {
                            setDetailUser({ ...detailUser, maxDevices: v });
                          }
                        }}
                      />
                      <Button
                        size="small"
                        type="primary"
                        onClick={() =>
                          handleChangeMaxDevices(
                            detailUser.id,
                            typeof detailUser.maxDevices === "number" ? detailUser.maxDevices : 5
                          )
                        }
                      >
                        Сохранить лимит
                      </Button>
                      <Button
                        size="small"
                        onClick={() => handleChangeMaxDevices(detailUser.id, null)}
                      >
                        Безлимит
                      </Button>
                    </Space>
                  )}
                  {detailUser.devices?.length > 0 && (
                    <div style={{ fontSize: 12, color: "#64748b" }}>
                      {detailUser.devices.map((d: any) => (
                        <div key={d.id} style={{ marginTop: 4 }}>
                          {d.userAgent?.slice(0, 80) || d.deviceId.slice(0, 12) + "…"}
                          {" · "}
                          {new Date(d.lastSeenAt).toLocaleString("ru-RU")}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Descriptions.Item>
            </Descriptions>

            <h4 style={{ marginBottom: 8 }}>Полный доступ к курсам:</h4>
            <p style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}>
              Без выдачи студент видит только первую главу. Здесь — курсы с полным доступом.
            </p>
            {detailUser.grantedCourses?.length > 0 ? (
              detailUser.grantedCourses.map((gc: any) => (
                <Card
                  key={gc.id}
                  size="small"
                  style={{ marginBottom: 8 }}
                  extra={
                    <Popconfirm
                      title="Отозвать полный доступ? Останется только первая тема каждого модуля."
                      onConfirm={() => handleRevoke(detailUser.id, gc.course.id)}
                    >
                      <Button type="link" danger size="small" icon={<DeleteOutlined />}>
                        Отозвать
                      </Button>
                    </Popconfirm>
                  }
                >
                  <div style={{ fontWeight: 600 }}>{gc.course.title}</div>
                  <Tag color="green" style={{ marginTop: 4 }}>Полный доступ</Tag>
                  <div style={{ fontSize: 12, color: "#666" }}>
                    Выдан: {new Date(gc.grantedAt).toLocaleDateString("ru-RU")}
                    {gc.expiresAt
                      ? ` | Истекает: ${new Date(gc.expiresAt).toLocaleDateString("ru-RU")}`
                      : " | Бессрочно"}
                  </div>
                </Card>
              ))
            ) : (
              <p style={{ color: "#999" }}>Нет полного доступа — в каждом модуле открыта только первая тема</p>
            )}

            <h4 style={{ marginTop: 16, marginBottom: 8 }}>Доступ к модулям:</h4>
            <p style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}>
              Выдача отдельного модуля курса (временно или навсегда). Полный доступ к курсу перекрывает эти гранты.
            </p>
            {detailUser.sectionGrants?.length > 0 ? (
              detailUser.sectionGrants.map((sg: any) => (
                <Card
                  key={sg.id}
                  size="small"
                  style={{ marginBottom: 8 }}
                  extra={
                    <Popconfirm
                      title="Отозвать доступ к модулю?"
                      onConfirm={() => handleRevokeSection(detailUser.id, sg.section.id)}
                    >
                      <Button type="link" danger size="small" icon={<DeleteOutlined />}>
                        Отозвать
                      </Button>
                    </Popconfirm>
                  }
                >
                  <div style={{ fontWeight: 600 }}>{sg.section.title}</div>
                  <div style={{ fontSize: 12, color: "#666", marginTop: 2 }}>
                    {sg.section.course?.title}
                  </div>
                  <Tag color="blue" style={{ marginTop: 4 }}>Модуль</Tag>
                  <div style={{ fontSize: 12, color: "#666" }}>
                    Выдан: {new Date(sg.grantedAt).toLocaleDateString("ru-RU")}
                    {sg.expiresAt
                      ? ` | Истекает: ${new Date(sg.expiresAt).toLocaleDateString("ru-RU")}`
                      : " | Бессрочно"}
                  </div>
                </Card>
              ))
            ) : (
              <p style={{ color: "#999" }}>Нет отдельных выдач модулей</p>
            )}
            {detailUser.role !== "TESTER" && (
              <Button
                type="link"
                icon={<PlusOutlined />}
                onClick={() => {
                  setDetailOpen(false);
                  handleOpenModuleGrant(detailUser.id);
                }}
              >
                Выдать модуль
              </Button>
            )}

            {detailUser.role === "TESTER" && (
              <>
                <h4 style={{ marginTop: 16, marginBottom: 8 }}>Доступ в редакторе (темы):</h4>
                {detailUser.tabAccesses?.length > 0 ? (
                  detailUser.tabAccesses.map((ta: any) => (
                    <Card key={ta.id} size="small" style={{ marginBottom: 8 }}>
                      <div style={{ fontWeight: 600 }}>{ta.tab.title}</div>
                      <div style={{ fontSize: 12, color: "#666" }}>
                        {ta.tab.section?.title} · {ta.tab.section?.course?.title}
                      </div>
                    </Card>
                  ))
                ) : (
                  <p style={{ color: "#999" }}>Темы не назначены</p>
                )}
                <Button type="link" onClick={() => { setDetailOpen(false); handleOpenTesterAccess(detailUser.id, detailUser.username); }}>
                  Настроить доступы
                </Button>
              </>
            )}

            {detailUser.id !== currentUser?.id && (
              <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid #fee2e2" }}>
                <Popconfirm
                  title="Удалить аккаунт?"
                  description={`Пользователь «${detailUser.username}» будет удалён безвозвратно.`}
                  okText="Удалить"
                  cancelText="Отмена"
                  okButtonProps={{ danger: true, loading: deletingId === detailUser.id }}
                  onConfirm={() => handleDeleteUser(detailUser.id, detailUser.username)}
                >
                  <Button danger icon={<DeleteOutlined />}>
                    Удалить аккаунт
                  </Button>
                </Popconfirm>
              </div>
            )}
          </>
        )}
      </Modal>

      
      <Modal
        title={`Баллы: ${pointsUsername}`}
        open={pointsOpen}
        onCancel={() => setPointsOpen(false)}
        footer={null}
        destroyOnClose
      >
        <p style={{ marginBottom: 12 }}>
          Текущий баланс: <strong>{pointsBalance}</strong> (1 балл = 1 ₽)
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
          <div>
            <div style={{ marginBottom: 4, fontSize: 13 }}>Изменение (+ начислить / − списать)</div>
            <InputNumber
              style={{ width: "100%" }}
              value={pointsDelta ?? undefined}
              onChange={(v) => setPointsDelta(typeof v === "number" ? v : null)}
            />
          </div>
          <div>
            <div style={{ marginBottom: 4, fontSize: 13 }}>Комментарий</div>
            <Input
              value={pointsNote}
              onChange={(e) => setPointsNote(e.target.value)}
              placeholder="Например: бонус за отзыв"
              maxLength={200}
            />
          </div>
          <Space wrap>
            <Button type="primary" loading={pointsSaving} onClick={handleAdjustPoints}>
              Применить
            </Button>
            <Button onClick={() => setPointsDelta(100)}>+100</Button>
            <Button onClick={() => setPointsDelta(500)}>+500</Button>
            <Button onClick={() => setPointsDelta(1000)}>+1000</Button>
            <Button danger onClick={() => setPointsDelta(-(pointsBalance || 0))} disabled={!pointsBalance}>
              Обнулить
            </Button>
          </Space>
        </div>
        <h4 style={{ marginBottom: 8 }}>История</h4>
        {pointTx.length === 0 ? (
          <p style={{ color: "#94a3b8", fontSize: 13 }}>Пока нет операций</p>
        ) : (
          <div style={{ maxHeight: 220, overflow: "auto", fontSize: 13 }}>
            {pointTx.map((t) => (
              <div key={t.id} style={{ padding: "6px 0", borderBottom: "1px solid #e2e8f0" }}>
                <span style={{ color: t.delta >= 0 ? "#166534" : "#b91c1c", fontWeight: 600 }}>
                  {t.delta >= 0 ? "+" : ""}{t.delta}
                </span>
                {" → "}{t.balanceAfter}
                {t.note ? ` · ${t.note}` : ""}
                <div style={{ color: "#94a3b8", fontSize: 12 }}>
                  {new Date(t.createdAt).toLocaleString("ru-RU")} · {t.type}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      
      <Modal
        title="Отметить реферальный код (+200 баллов владельцу)"
        open={referralOpen}
        onCancel={() => setReferralOpen(false)}
        footer={null}
        width={640}
        destroyOnClose
      >
        <p style={{ color: "#64748b", marginBottom: 16 }}>
          Отметьте, что покупатель применил чужой реферальный код. Владельцу кода
          начислятся 200 баллов. Каждый пользователь может применить только один
          код за всё время; один и тот же код могут применить разные люди.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
          <div>
            <div style={{ marginBottom: 4, fontSize: 13 }}>Реферальный код</div>
            <Space.Compact style={{ width: "100%" }}>
              <Input
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="MV-XXXXXX"
                onPressEnter={handleLookupReferral}
              />
              <Button onClick={handleLookupReferral}>Найти</Button>
            </Space.Compact>
          </div>
          {referralLookup?.owner && (
            <div style={{ padding: 12, background: "#f8fafc", borderRadius: 10, fontSize: 13 }}>
              Владелец: <strong>{referralLookup.owner.username}</strong>
              {" · "}баллы: {referralLookup.owner.points}
              {" · "}код: <code>{referralLookup.owner.referralCode}</code>
              <div style={{ marginTop: 6, color: "#64748b" }}>
                Начисление: +{referralLookup.rewardPoints ?? 200} баллов
              </div>
            </div>
          )}
          <div>
            <div style={{ marginBottom: 4, fontSize: 13 }}>Покупатель (кто прислал код)</div>
            <Select
              showSearch
              allowClear
              placeholder="Выберите пользователя"
              style={{ width: "100%" }}
              value={referralBuyerId ?? undefined}
              onChange={(v) => setReferralBuyerId(v ?? null)}
              optionFilterProp="label"
              options={users.map((u) => ({
                value: u.id,
                label: `${u.username} (id ${u.id})`,
              }))}
            />
          </div>
          <div>
            <div style={{ marginBottom: 4, fontSize: 13 }}>Комментарий</div>
            <Input
              value={referralNote}
              onChange={(e) => setReferralNote(e.target.value)}
              placeholder="Например: покупка курса латыни"
              maxLength={200}
            />
          </div>
          <Button
            type="primary"
            loading={referralSaving}
            onClick={handleRedeemReferral}
            disabled={!referralCode.trim() || !referralBuyerId}
          >
            Отметить применение и начислить 200 баллов владельцу
          </Button>
        </div>
        <h4 style={{ marginBottom: 8 }}>Недавние активации</h4>
        {referralRecent.length === 0 ? (
          <p style={{ color: "#94a3b8", fontSize: 13 }}>Пока нет</p>
        ) : (
          <div style={{ maxHeight: 220, overflow: "auto", fontSize: 13 }}>
            {referralRecent.map((r) => (
              <div key={r.id} style={{ padding: "6px 0", borderBottom: "1px solid #e2e8f0" }}>
                <code>{r.code}</code>
                {" → +"}
                {r.pointsAwarded} владельцу <strong>{r.owner?.username}</strong>
                {", покупатель "}
                {r.buyer?.username}
                <div style={{ color: "#94a3b8", fontSize: 12 }}>
                  {new Date(r.createdAt).toLocaleString("ru-RU")}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <TesterAccessModal
        open={testerAccessOpen}
        userId={testerAccessUserId}
        username={testerAccessUsername}
        onClose={() => setTesterAccessOpen(false)}
        onSaved={() => {
          loadUsers();
          if (detailUser?.id === testerAccessUserId) {
            refreshDetailUser(testerAccessUserId!);
          }
        }}
      />
    </div>
  );
}
