import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table, Button, Input, Select, Tag, Space, Modal, Form, message, Popconfirm, Switch,
} from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from "@ant-design/icons";
import { adminAPI } from "../../api";
import { STUDY_YEAR_OPTIONS, studyYearLabel } from "../../lib/studyYears";

export default function AdminCourses() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<{ value: string; label: string }[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string | undefined>();
  const [studyYearFilter, setStudyYearFilter] = useState<number | undefined>();
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm();

  const loadCourses = () => {
    setLoading(true);
    adminAPI
      .listCourses(page, 20, search, subjectFilter || "", studyYearFilter ?? "")
      .then((res) => {
        setCourses(res.data.courses);
        setTotal(res.data.total);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    adminAPI.listSubjects().then((res) => {
      setSubjects(
        res.data.map((s: { slug: string; name: string }) => ({
          value: s.slug,
          label: s.name,
        }))
      );
    }).catch(() => setSubjects([]));
  }, []);

  useEffect(() => {
    loadCourses();
  }, [page, search, subjectFilter, studyYearFilter]);

  const handleCreate = async (values: any) => {
    try {
      await adminAPI.createCourse(values);
      message.success("Курс создан");
      setCreateOpen(false);
      form.resetFields();
      loadCourses();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await adminAPI.deleteCourse(id);
      message.success("Курс удалён");
      loadCourses();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const columns = [
    {
      title: "ID",
      dataIndex: "id",
      width: 60,
    },
    {
      title: "Название",
      dataIndex: "title",
      render: (title: string, record: any) => (
        <a onClick={() => navigate(`/catalog/admin/courses/${record.id}`)} style={{ fontWeight: 600 }}>
          {title}
        </a>
      ),
    },
    {
      title: "Предмет",
      dataIndex: "subject",
      width: 150,
      render: (subject: string) => (
        <Tag>{subjects.find((s) => s.value === subject)?.label || subject}</Tag>
      ),
    },
    {
      title: "Курс обучения",
      dataIndex: "studyYear",
      width: 120,
      render: (year: number) => <Tag color="blue">{studyYearLabel(year || 1)}</Tag>,
    },
    {
      title: "Цена",
      dataIndex: "price",
      width: 100,
      render: (price: number) =>
        price > 0 ? `${new Intl.NumberFormat("ru-RU").format(price)} ₽` : "—",
    },
    {
      title: "Разделы",
      dataIndex: ["_count", "sections"],
      width: 80,
    },
    {
      title: "Статус",
      dataIndex: "isPublished",
      width: 110,
      render: (published: boolean) => (
        <Tag color={published ? "green" : "default"}>
          {published ? "Опубликован" : "Черновик"}
        </Tag>
      ),
    },
    {
      title: "В каталоге",
      dataIndex: "showInCatalog",
      width: 100,
      render: (show: boolean) => (
        <Tag color={show ? "blue" : "default"}>{show ? "Да" : "Нет"}</Tag>
      ),
    },
    {
      title: "Действия",
      width: 120,
      render: (_: any, record: any) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => navigate(`/catalog/admin/courses/${record.id}`)}
          />
          <Popconfirm title="Удалить курс?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="admin-page-header">
        <h1>Управление курсами</h1>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setCreateOpen(true)}
          style={{ borderRadius: 10, fontWeight: 600 }}
        >
          Создать курс
        </Button>
      </div>

      <div className="admin-page-toolbar">
        <Input
          placeholder="Поиск по названию..."
          prefix={<SearchOutlined />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 300, minWidth: 180, flex: "1 1 200px", borderRadius: 10 }}
          allowClear
        />
        <Select
          placeholder="Фильтр по предмету"
          value={subjectFilter}
          onChange={setSubjectFilter}
          options={[{ value: "", label: "Все предметы" }, ...subjects]}
          style={{ width: 200, maxWidth: "100%" }}
          allowClear
        />
        <Select
          placeholder="Курс обучения"
          value={studyYearFilter}
          onChange={(v) => setStudyYearFilter(v)}
          options={STUDY_YEAR_OPTIONS}
          style={{ width: 200, maxWidth: "100%" }}
          allowClear
        />
      </div>

      <Table
        columns={columns}
        dataSource={courses}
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

      <Modal
        title="Создать курс"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={null}
      >
        <Form form={form} onFinish={handleCreate} layout="vertical">
          <Form.Item name="title" label="Название" rules={[{ required: true }]}>
            <Input placeholder="Название курса" />
          </Form.Item>
          <Form.Item
            name="description"
            label="Описание в каталоге"
            extra="Этот текст показывается на карточке курса в каталоге"
          >
            <Input.TextArea rows={3} placeholder="Краткое описание для каталога" />
          </Form.Item>
          <Form.Item name="subject" label="Предмет" rules={[{ required: true }]}>
            <Select
              options={subjects}
              placeholder="Выберите предмет"
              notFoundContent={
                <span>
                  Нет предметов.{" "}
                  <a onClick={() => { setCreateOpen(false); navigate("/catalog/admin/subjects"); }}>
                    Добавить
                  </a>
                </span>
              }
            />
          </Form.Item>
          <Form.Item
            name="studyYear"
            label="Курс обучения"
            extra="Год обучения в вузе: 1 курс, 2 курс и т.д."
            rules={[{ required: true }]}
            initialValue={1}
          >
            <Select options={STUDY_YEAR_OPTIONS} placeholder="Выберите курс обучения" />
          </Form.Item>
          <Form.Item
            name="price"
            label="Цена (₽)"
            extra="Показывается студентам перед покупкой. 0 — без онлайн-оплаты"
            initialValue={0}
          >
            <Input type="number" min={0} step={1} placeholder="0" />
          </Form.Item>
          <Form.Item
            name="accessDurationDays"
            label="Срок доступа после оплаты"
            extra="По умолчанию 2 месяца"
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
          <Form.Item name="showInCatalog" label="Отобразить в каталоге" valuePropName="checked" initialValue={false}>
            <Switch />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              Создать
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
