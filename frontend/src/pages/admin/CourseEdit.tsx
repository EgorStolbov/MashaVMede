import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Card, Button, Input, Form, Switch, Select, message, Spin,
  Collapse, Space, Popconfirm, Divider, Tag, Empty, Radio, Modal, Tooltip,
} from "antd";
import {
  SaveOutlined, ArrowLeftOutlined, PlusOutlined, DeleteOutlined,
  EditOutlined, CodeOutlined, BlockOutlined,
  MenuFoldOutlined, MenuUnfoldOutlined,
  ArrowUpOutlined, ArrowDownOutlined, SwapOutlined,
} from "@ant-design/icons";
import { adminAPI } from "../../api";
import { getCourseEditorAPI } from "../../lib/courseEditorApi";
import { useAuthStore } from "../../store/auth";
import VisualEditor from "../../components/admin/VisualEditor";
import CodeEditor from "../../components/admin/CodeEditor";
import { STUDY_YEAR_OPTIONS } from "../../lib/studyYears";

export default function AdminCourseEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isAdmin = user?.role === "ADMIN";
  const isTester = user?.role === "TESTER";
  const courseApi = useMemo(() => getCourseEditorAPI(user?.role), [user?.role]);
  const backPath = isTester ? "/catalog/editor" : "/catalog/admin/courses";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [course, setCourse] = useState<any>(null);
  const [subjects, setSubjects] = useState<{ value: string; label: string }[]>([]);
  const [form] = Form.useForm();
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [editingTab, setEditingTab] = useState<number | null>(null);
  const [editingTabTitle, setEditingTabTitle] = useState("");
  const [editingSection, setEditingSection] = useState<number | null>(null);
  const [editingSectionTitle, setEditingSectionTitle] = useState("");
  const [editingSectionPrice, setEditingSectionPrice] = useState(0);
  const [selectedTab, setSelectedTab] = useState<any>(null);
  const [editMode, setEditMode] = useState<"blocks" | "code">("blocks");
  const [formCollapsed, setFormCollapsed] = useState(isTester);

  useEffect(() => {
    if (!isAdmin) return;
    adminAPI.listSubjects().then((res) => {
      setSubjects(
        res.data.map((s: { slug: string; name: string }) => ({
          value: s.slug,
          label: s.name,
        }))
      );
    }).catch(() => setSubjects([]));
  }, [isAdmin]);

  useEffect(() => {
    if (!id) return;
    courseApi
      .getCourse(parseInt(id))
      .then((res) => {
        const found = res.data;
        setCourse(found);
        if (isAdmin) {
          form.setFieldsValue({
            title: found.title,
            description: found.description,
            subject: found.subject,
            studyYear: found.studyYear ?? 1,
            price: found.price ?? 0,
            accessDurationDays: found.accessDurationDays ?? 60,
            isPublished: found.isPublished,
            showInCatalog: found.showInCatalog,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id, form, courseApi, isAdmin]);

  const handleSave = async (values: any) => {
    if (!isAdmin) return;
    setSaving(true);
    try {
      await adminAPI.updateCourse(parseInt(id!), values);
      message.success("Курс обновлён");
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    } finally {
      setSaving(false);
    }
  };

  const reload = async () => {
    const res = await courseApi.getCourse(parseInt(id!));
    setCourse(res.data);
  };

  const sortedSections = useMemo(
    () => [...(course?.sections || [])].sort((a: any, b: any) => a.sortOrder - b.sortOrder),
    [course]
  );

  const packagePrice = useMemo(() => {
    const sum = sortedSections.reduce((s: number, sec: any) => s + (sec.price || 0), 0);
    if (sum <= 0) return 0;
    return Math.max(1, Math.round(sum * 0.9));
  }, [sortedSections]);

  useEffect(() => {
    if (!isAdmin) return;
    form.setFieldsValue({ price: packagePrice });
  }, [packagePrice, form, isAdmin]);

  const handleAddSection = async () => {
    if (!newSectionTitle.trim()) return;
    try {
      await courseApi.createSection(parseInt(id!), {
        title: newSectionTitle,
        sortOrder: course?.sections?.length || 0,
      });
      setNewSectionTitle("");
      message.success("Раздел добавлен");
      await reload();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleDeleteSection = async (sectionId: number) => {
    try {
      await courseApi.deleteSection(sectionId);
      message.success("Раздел удалён");
      await reload();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleRenameSection = async (sectionId: number) => {
    try {
      await courseApi.updateSection(sectionId, {
        title: editingSectionTitle,
        ...(isAdmin ? { price: Math.max(0, Math.round(editingSectionPrice) || 0) } : {}),
      });
      message.success("Раздел обновлён");
      setEditingSection(null);
      await reload();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const moveSection = async (sectionId: number, direction: -1 | 1) => {
    const sections = sortedSections;
    const idx = sections.findIndex((s: any) => s.id === sectionId);
    const newIdx = idx + direction;
    if (idx < 0 || newIdx < 0 || newIdx >= sections.length) return;
    const order = sections.map((s: any) => s.id);
    [order[idx], order[newIdx]] = [order[newIdx], order[idx]];
    try {
      await courseApi.reorderSections(parseInt(id!), order);
      await reload();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleAddTab = async (sectionId: number) => {
    try {
      const section = sortedSections.find((s: any) => s.id === sectionId);
      await courseApi.createTab(sectionId, {
        title: "Новая тема",
        sortOrder: section?.tabs?.length || 0,
      });
      message.success("Тема добавлена");
      await reload();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleDeleteTab = async (tabId: number) => {
    try {
      await courseApi.deleteTab(tabId);
      message.success("Тема удалена");
      if (selectedTab?.id === tabId) setSelectedTab(null);
      await reload();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleRenameTab = async (tabId: number) => {
    try {
      await courseApi.updateTab(tabId, { title: editingTabTitle });
      message.success("Тема переименована");
      setEditingTab(null);
      if (selectedTab?.id === tabId) {
        setSelectedTab((prev: any) => prev ? { ...prev, title: editingTabTitle } : prev);
      }
      await reload();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const moveTabInSection = async (sectionId: number, tabId: number, direction: -1 | 1) => {
    const section = sortedSections.find((s: any) => s.id === sectionId);
    const tabs = [...(section?.tabs || [])].sort((a: any, b: any) => a.sortOrder - b.sortOrder);
    const idx = tabs.findIndex((t: any) => t.id === tabId);
    const newIdx = idx + direction;
    if (idx < 0 || newIdx < 0 || newIdx >= tabs.length) return;
    const order = tabs.map((t: any) => t.id);
    [order[idx], order[newIdx]] = [order[newIdx], order[idx]];
    try {
      await courseApi.reorderTabs(sectionId, order);
      await reload();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleMoveTabToSection = async (tabId: number, targetSectionId: number) => {
    try {
      await courseApi.moveTab(tabId, targetSectionId);
      message.success("Тема перемещена");
      await reload();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const currentSelectedTab = course?.sections
    ?.flatMap((s: any) => s.tabs || [])
    .find((t: any) => t.id === selectedTab?.id) || selectedTab;

  if (loading) {
    return <div style={{ textAlign: "center", paddingTop: 100 }}><Spin size="large" /></div>;
  }

  if (!course) {
    return <div style={{ textAlign: "center", paddingTop: 100 }}>Курс не найден</div>;
  }

  return (
    <div className="admin-course-edit" style={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div className="admin-course-edit-top">
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(backPath)} />
          <h1>{isTester ? "Редактор раздела" : "Редактирование курса"}</h1>
          {isTester && <Tag color="purple">Тестер</Tag>}
        </div>
        {isAdmin && (
          <Space>
            <Button
              icon={formCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setFormCollapsed(!formCollapsed)}
              title={formCollapsed ? "Показать форму" : "Свернуть форму"}
            />
          </Space>
        )}
      </div>

      {isAdmin && !formCollapsed && (
        <Card style={{ borderRadius: 12, marginBottom: 12, flexShrink: 0 }}>
          <Form form={form} onFinish={handleSave} layout="vertical">
            <div className="admin-course-form-row">
              <Form.Item name="title" label="Название" rules={[{ required: true }]} style={{ flex: 1, minWidth: 200, marginBottom: 8 }}>
                <Input />
              </Form.Item>
              <Form.Item name="subject" label="Предмет" rules={[{ required: true }]} style={{ width: 200, marginBottom: 8 }}>
                <Select options={subjects} />
              </Form.Item>
              <Form.Item
                name="studyYear"
                label="Курс обучения"
                tooltip="Год обучения в вузе (1, 2, 3…), не название материала"
                rules={[{ required: true }]}
                style={{ width: 160, marginBottom: 8 }}
              >
                <Select options={STUDY_YEAR_OPTIONS} />
              </Form.Item>
              <Form.Item
                name="price"
                label="Цена пакета (₽)"
                tooltip="Сумма цен модулей минус 10%. Меняйте цены у разделов ниже."
                style={{ width: 160, marginBottom: 8 }}
                initialValue={0}
              >
                <Input type="number" min={0} step={1} disabled placeholder="0" />
              </Form.Item>
              <Form.Item
                name="accessDurationDays"
                label="Срок доступа"
                tooltip="На сколько дней выдаётся полный доступ после оплаты"
                style={{ width: 160, marginBottom: 8 }}
                initialValue={60}
              >
                <Select
                  options={[
                    { value: 7, label: "7 дней" },
                    { value: 14, label: "14 дней" },
                    { value: 30, label: "1 месяц" },
                    { value: 60, label: "2 месяца" },
                    { value: 90, label: "3 месяца" },
                    { value: 180, label: "6 месяцев" },
                    { value: 365, label: "1 год" },
                  ]}
                />
              </Form.Item>
              <Form.Item name="isPublished" label="Опубликован" valuePropName="checked" style={{ marginBottom: 8 }}>
                <Switch />
              </Form.Item>
              <Form.Item name="showInCatalog" label="Отобразить в каталоге" valuePropName="checked" style={{ marginBottom: 8 }}>
                <Switch />
              </Form.Item>
              <Form.Item style={{ marginBottom: 8 }}>
                <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving}>
                  Сохранить
                </Button>
              </Form.Item>
            </div>
            <Form.Item
              name="description"
              label="Описание в каталоге"
              extra="Текст на карточке курса в каталоге"
              style={{ marginBottom: 0 }}
            >
              <Input.TextArea rows={2} placeholder="Краткое описание для каталога" />
            </Form.Item>
          </Form>
        </Card>
      )}

      {isTester && (
        <Card size="small" style={{ marginBottom: 12, borderRadius: 12, flexShrink: 0 }}>
          <strong>{course.title}</strong>
          <span style={{ marginLeft: 8, color: "#64748b" }}>
            Доступно разделов: {sortedSections.length}
          </span>
        </Card>
      )}

      <div className="admin-course-edit-body" style={{ display: "flex", gap: 16, alignItems: "stretch", overflow: "hidden", flex: 1, minHeight: 0 }}>
        {!sidebarCollapsed && (
          <Card title="Структура курса" className="admin-course-structure" style={{ borderRadius: 12, flex: "0 0 400px", overflow: "auto" }}>
          {sortedSections.length === 0 ? (
            <Empty description="Нет доступных разделов" />
          ) : sortedSections.map((section: any, sectionIndex: number) => {
            const tabs = [...(section.tabs || [])].sort((a: any, b: any) => a.sortOrder - b.sortOrder);
            const otherSections = sortedSections.filter((s: any) => s.id !== section.id);

            return (
            <Collapse
              key={section.id}
              style={{ marginBottom: 8, borderRadius: 8 }}
              defaultActiveKey={[section.id]}
              items={[{
                key: section.id,
                label: (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", gap: 8 }}>
                    {editingSection === section.id ? (
                      <Space onClick={(e) => e.stopPropagation()} style={{ flex: 1 }} wrap size={4}>
                        <Input
                          size="small"
                          value={editingSectionTitle}
                          onChange={(e) => setEditingSectionTitle(e.target.value)}
                          onPressEnter={() => handleRenameSection(section.id)}
                          style={{ width: 140 }}
                        />
                        {isAdmin && (
                          <Input
                            size="small"
                            type="number"
                            min={0}
                            prefix="₽"
                            value={editingSectionPrice}
                            onChange={(e) => setEditingSectionPrice(parseInt(e.target.value, 10) || 0)}
                            onPressEnter={() => handleRenameSection(section.id)}
                            style={{ width: 90 }}
                            title="Цена модуля"
                          />
                        )}
                        <Button size="small" type="primary" onClick={() => handleRenameSection(section.id)}>OK</Button>
                        <Button size="small" onClick={() => setEditingSection(null)}>×</Button>
                      </Space>
                    ) : (
                      <span style={{ fontWeight: 600, flex: 1 }}>
                        {section.title}
                        {isAdmin && (section.price || 0) > 0 && (
                          <Tag color="blue" style={{ marginLeft: 8, fontWeight: 500 }}>
                            {section.price} ₽
                          </Tag>
                        )}
                      </span>
                    )}
                    <Space onClick={(e) => e.stopPropagation()} size={0}>
                      {isAdmin && (
                        <>
                          <Tooltip title="Выше">
                            <Button type="text" size="small" icon={<ArrowUpOutlined />} disabled={sectionIndex === 0}
                              onClick={() => moveSection(section.id, -1)} />
                          </Tooltip>
                          <Tooltip title="Ниже">
                            <Button type="text" size="small" icon={<ArrowDownOutlined />} disabled={sectionIndex === sortedSections.length - 1}
                              onClick={() => moveSection(section.id, 1)} />
                          </Tooltip>
                        </>
                      )}
                      <Button type="text" size="small" icon={<EditOutlined />}
                        onClick={() => {
                          setEditingSection(section.id);
                          setEditingSectionTitle(section.title);
                          setEditingSectionPrice(section.price || 0);
                        }} />
                      {isAdmin && (
                        <Popconfirm title="Удалить раздел?" onConfirm={() => handleDeleteSection(section.id)}>
                          <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                        </Popconfirm>
                      )}
                    </Space>
                  </div>
                ),
                children: (
                  <div>
                    {tabs.map((tab: any, tabIndex: number) => (
                      <div
                        key={tab.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "8px 12px",
                          background: currentSelectedTab?.id === tab.id ? "#ede9fe" : "#fafafa",
                          borderRadius: 8,
                          marginBottom: 4,
                          cursor: "pointer",
                          border: currentSelectedTab?.id === tab.id ? "2px solid #6d28d9" : "2px solid transparent",
                        }}
                        onClick={() => {
                          setSelectedTab(tab);
                          const hasHtmlCode = (tab.contents || []).some((c: any) => c.type === "html-code");
                          setEditMode(hasHtmlCode ? "code" : "blocks");
                        }}
                      >
                        {editingTab === tab.id ? (
                          <Space onClick={(e) => e.stopPropagation()}>
                            <Input
                              size="small"
                              value={editingTabTitle}
                              onChange={(e) => setEditingTabTitle(e.target.value)}
                              onPressEnter={() => handleRenameTab(tab.id)}
                              style={{ width: 160 }}
                            />
                            <Button size="small" type="primary" onClick={(e) => { e.stopPropagation(); handleRenameTab(tab.id); }}>
                              OK
                            </Button>
                            <Button size="small" onClick={(e) => { e.stopPropagation(); setEditingTab(null); }}>
                              ×
                            </Button>
                          </Space>
                        ) : (
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <span>{tab.title}</span>
                            <Tag style={{ marginLeft: 8 }}>{tab.contents?.length || 0}</Tag>
                          </div>
                        )}
                        <Space onClick={(e) => e.stopPropagation()} size={0}>
                          <Tooltip title="Выше">
                            <Button type="text" size="small" icon={<ArrowUpOutlined />} disabled={tabIndex === 0}
                              onClick={() => moveTabInSection(section.id, tab.id, -1)} />
                          </Tooltip>
                          <Tooltip title="Ниже">
                            <Button type="text" size="small" icon={<ArrowDownOutlined />} disabled={tabIndex === tabs.length - 1}
                              onClick={() => moveTabInSection(section.id, tab.id, 1)} />
                          </Tooltip>
                          {otherSections.length > 0 && (
                            <Select
                              size="small"
                              placeholder={<SwapOutlined />}
                              style={{ width: 36 }}
                              variant="borderless"
                              popupMatchSelectWidth={220}
                              options={otherSections.map((s: any) => ({ value: s.id, label: `→ ${s.title}` }))}
                              onChange={(targetId) => handleMoveTabToSection(tab.id, targetId)}
                              value={null as any}
                            />
                          )}
                          <Button
                            type="text"
                            size="small"
                            icon={<EditOutlined />}
                            onClick={() => {
                              setEditingTab(tab.id);
                              setEditingTabTitle(tab.title);
                            }}
                          />
                          <Popconfirm title="Удалить тему?" onConfirm={() => handleDeleteTab(tab.id)}>
                            <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                          </Popconfirm>
                        </Space>
                      </div>
                    ))}
                    <Button
                      type="dashed"
                      block
                      icon={<PlusOutlined />}
                      onClick={() => handleAddTab(section.id)}
                      style={{ marginTop: 8 }}
                    >
                      Добавить тему
                    </Button>
                  </div>
                ),
              }]}
            />
            );
          })}

          {isAdmin && (
            <>
              <Divider />
              <div style={{ display: "flex", gap: 8 }}>
                <Input
                  placeholder="Название нового раздела"
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  onPressEnter={handleAddSection}
                  style={{ flex: 1 }}
                />
                <Button type="primary" icon={<PlusOutlined />} onClick={handleAddSection}>
                  Добавить раздел
                </Button>
              </div>
            </>
          )}
        </Card>
        )}

        <Button
          type="text"
          icon={sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? "Показать структуру" : "Свернуть структуру"}
          style={{ alignSelf: "center", flexShrink: 0, width: 32, height: 32 }}
        />

        <Card
          className="admin-editor-card"
          title={currentSelectedTab ? `Содержимое: ${currentSelectedTab.title}` : "Выберите тему"}
          style={{ borderRadius: 12, flex: 1, minWidth: 0, overflow: "hidden", minHeight: 0 }}
          extra={
            currentSelectedTab ? (
              <Radio.Group
                value={editMode}
                onChange={(e) => {
                  const next = e.target.value as "blocks" | "code";
                  const list = currentSelectedTab.contents || [];
                  const hasCode = list.some((c: any) => c.type === "html-code");
                  const hasBlocks = list.some((c: any) => c.type !== "html-code");

                  if (next === "blocks" && hasCode && !hasBlocks) {
                    message.warning("Вкладка в режиме кода. Переключение на блоки скроет HTML — сохранение блоками заблокировано.");
                    setEditMode(next);
                    return;
                  }
                  if (next === "code" && hasBlocks && !hasCode) {
                    Modal.confirm({
                      title: "Перейти в режим кода?",
                      content: "При сохранении в режиме «Код» блоковый контент этой вкладки будет удалён и заменён HTML/CSS/JS.",
                      okText: "Перейти",
                      cancelText: "Отмена",
                      onOk: () => setEditMode("code"),
                    });
                    return;
                  }
                  if (next === "code" && hasBlocks && hasCode) {
                    Modal.confirm({
                      title: "Смешанная вкладка",
                      content: "Есть и блоки, и код. Сохранение в режиме «Код» удалит блоковый контент.",
                      okText: "Открыть код",
                      cancelText: "Отмена",
                      onOk: () => setEditMode("code"),
                    });
                    return;
                  }
                  setEditMode(next);
                }}
                optionType="button"
                buttonStyle="solid"
                size="small"
              >
                <Radio.Button value="blocks"><BlockOutlined /> Блоки</Radio.Button>
                <Radio.Button value="code"><CodeOutlined /> Код</Radio.Button>
              </Radio.Group>
            ) : null
          }
        >
          {!currentSelectedTab ? (
            <Empty description="Выберите тему слева для редактирования содержимого" />
          ) : editMode === "blocks" ? (
            <VisualEditor
              key={currentSelectedTab.id}
              contents={currentSelectedTab.contents || []}
              onContentsChange={reload}
              tabId={currentSelectedTab.id}
              courseApi={courseApi}
            />
          ) : (
            <CodeEditor
              key={currentSelectedTab.id}
              contents={currentSelectedTab.contents || []}
              onContentsChange={reload}
              tabId={currentSelectedTab.id}
              courseApi={courseApi}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
