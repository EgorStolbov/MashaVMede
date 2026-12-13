import { useEffect, useState } from "react";
import {
  Table, Button, Input, Space, Modal, Form, message, Popconfirm, InputNumber,
} from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { adminAPI } from "../../api";

interface Subject {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
}

export default function AdminSubjects() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [form] = Form.useForm();

  const load = () => {
    setLoading(true);
    adminAPI
      .listSubjects()
      .then((res) => setSubjects(res.data))
      .catch(() => setSubjects([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (subject: Subject) => {
    setEditing(subject);
    form.setFieldsValue({
      name: subject.name,
      slug: subject.slug,
      description: subject.description,
      sortOrder: subject.sortOrder,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editing) {
        await adminAPI.updateSubject(editing.id, values);
        message.success("Предмет обновлён");
      } else {
        await adminAPI.createSubject(values);
        message.success("Предмет создан");
      }
      setModalOpen(false);
      form.resetFields();
      load();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await adminAPI.deleteSubject(id);
      message.success("Предмет удалён");
      load();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка");
    }
  };

  const columns = [
    {
      title: "Порядок",
      dataIndex: "sortOrder",
      width: 90,
    },
    {
      title: "Название",
      dataIndex: "name",
      render: (name: string) => <span style={{ fontWeight: 600 }}>{name}</span>,
    },
    {
      title: "Код (slug)",
      dataIndex: "slug",
      width: 160,
      render: (slug: string) => <code>{slug}</code>,
    },
    {
      title: "Описание по умолчанию",
      dataIndex: "description",
      ellipsis: true,
      render: (desc: string | null) => desc || "—",
    },
    {
      title: "Действия",
      width: 120,
      render: (_: any, record: Subject) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} />
          <Popconfirm title="Удалить предмет?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="admin-page-header">
        <h1>Виды предметов</h1>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={openCreate}
          style={{ borderRadius: 10, fontWeight: 600 }}
        >
          Добавить предмет
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={subjects}
        rowKey="id"
        loading={loading}
        scroll={{ x: true }}
        pagination={false}
        style={{ borderRadius: 12, overflow: "hidden" }}
      />

      <Modal
        title={editing ? "Редактировать предмет" : "Новый предмет"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} onFinish={handleSubmit} layout="vertical">
          <Form.Item name="name" label="Название" rules={[{ required: true, message: "Укажите название" }]}>
            <Input placeholder="Например: Анатомия" />
          </Form.Item>
          <Form.Item
            name="slug"
            label="Код (slug)"
            extra="Латиница, цифры и дефисы — например anatomy. Используется при привязке курсов."
            rules={[
              { required: true, message: "Укажите код" },
              {
                pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                message: "Только a-z, 0-9 и дефисы",
              },
            ]}
          >
            <Input placeholder="anatomy" disabled={!!editing} />
          </Form.Item>
          <Form.Item name="description" label="Описание по умолчанию для каталога">
            <Input.TextArea rows={3} placeholder="Краткий текст на карточке, если у курса нет своего описания" />
          </Form.Item>
          <Form.Item name="sortOrder" label="Порядок сортировки">
            <InputNumber style={{ width: "100%" }} min={0} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              {editing ? "Сохранить" : "Создать"}
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
