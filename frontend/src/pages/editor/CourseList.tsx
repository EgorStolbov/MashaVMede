import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Table, Button, Tag, Spin, Empty } from "antd";
import { EditOutlined } from "@ant-design/icons";
import { editorAPI } from "../../lib/courseEditorApi";

export default function EditorCourseList() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    editorAPI
      .listCourses()
      .then((res) => setCourses(res.data.courses || []))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div style={{ textAlign: "center", paddingTop: 80 }}><Spin size="large" /></div>;
  }

  return (
    <div style={{ padding: "0 4px" }}>
      <h1 style={{ marginBottom: 16 }}>Редактор курсов</h1>
      <Card style={{ borderRadius: 12 }}>
        {courses.length === 0 ? (
          <Empty description="Администратор ещё не выдал вам доступ к разделам" />
        ) : (
          <Table
            dataSource={courses}
            rowKey="id"
            pagination={false}
            columns={[
              { title: "Курс", dataIndex: "title", key: "title" },
              { title: "Предмет", dataIndex: "subject", key: "subject" },
              {
                title: "Статус",
                key: "status",
                render: (_: unknown, row: any) =>
                  row.isPublished ? <Tag color="green">Опубликован</Tag> : <Tag>Черновик</Tag>,
              },
              {
                title: "",
                key: "actions",
                width: 120,
                render: (_: unknown, row: any) => (
                  <Button
                    type="primary"
                    icon={<EditOutlined />}
                    onClick={() => navigate(`/catalog/editor/courses/${row.id}`)}
                  >
                    Открыть
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
