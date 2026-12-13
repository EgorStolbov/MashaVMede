import { useEffect, useMemo, useState } from "react";
import { Modal, Checkbox, Collapse, Button, Space, Spin, message } from "antd";
import { adminAPI } from "../../api";

type TabNode = { id: number; title: string };
type SectionNode = { id: number; title: string; tabs: TabNode[] };
type CourseNode = { id: number; title: string; sections: SectionNode[] };

function tabIdsOfSection(section: SectionNode) {
  return section.tabs.map((t) => t.id);
}

function tabIdsOfCourse(course: CourseNode) {
  return course.sections.flatMap(tabIdsOfSection);
}

function selectionState(ids: number[], selected: Set<number>) {
  const picked = ids.filter((id) => selected.has(id)).length;
  if (picked === 0) return { checked: false, indeterminate: false };
  if (picked === ids.length) return { checked: true, indeterminate: false };
  return { checked: false, indeterminate: true };
}

interface Props {
  open: boolean;
  userId: number | null;
  username?: string;
  onClose: () => void;
  onSaved?: () => void;
}

export default function TesterAccessModal({ open, userId, username, onClose, onSaved }: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [courses, setCourses] = useState<CourseNode[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!open || !userId) return;
    setLoading(true);
    adminAPI
      .getTesterAccess(userId)
      .then((res) => {
        setCourses(res.data.courses || []);
        setSelected(new Set(res.data.tabIds || []));
      })
      .catch(() => {
        message.error("Не удалось загрузить доступы");
        setCourses([]);
        setSelected(new Set());
      })
      .finally(() => setLoading(false));
  }, [open, userId]);

  const toggleTabs = (tabIds: number[], checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of tabIds) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    try {
      await adminAPI.saveTesterAccess(userId, Array.from(selected));
      message.success("Доступы сохранены");
      onSaved?.();
      onClose();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const collapseItems = useMemo(
    () =>
      courses.map((course) => {
        const courseTabIds = tabIdsOfCourse(course);
        const courseState = selectionState(courseTabIds, selected);

        return {
          key: String(course.id),
          label: (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <Checkbox
                checked={courseState.checked}
                indeterminate={courseState.indeterminate}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => toggleTabs(courseTabIds, e.target.checked)}
              >
                <span style={{ fontWeight: 600 }}>{course.title}</span>
              </Checkbox>
              <Button
                type="link"
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleTabs(courseTabIds, true);
                }}
              >
                Все разделы
              </Button>
            </div>
          ),
          children: (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {course.sections.map((section) => {
                const sectionTabIds = tabIdsOfSection(section);
                const sectionState = selectionState(sectionTabIds, selected);
                return (
                  <div
                    key={section.id}
                    style={{
                      padding: "10px 12px",
                      background: "#f8fafc",
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                      <Checkbox
                        checked={sectionState.checked}
                        indeterminate={sectionState.indeterminate}
                        onChange={(e) => toggleTabs(sectionTabIds, e.target.checked)}
                      >
                        <span style={{ fontWeight: 600 }}>{section.title}</span>
                      </Checkbox>
                      {section.tabs.length > 0 && (
                        <Button type="link" size="small" onClick={() => toggleTabs(sectionTabIds, true)}>
                          Все темы
                        </Button>
                      )}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingLeft: 24 }}>
                      {section.tabs.length === 0 ? (
                        <span style={{ color: "#94a3b8", fontSize: 13 }}>Нет тем</span>
                      ) : (
                        section.tabs.map((tab) => (
                          <Checkbox
                            key={tab.id}
                            checked={selected.has(tab.id)}
                            onChange={(e) => toggleTabs([tab.id], e.target.checked)}
                          >
                            {tab.title}
                          </Checkbox>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ),
        };
      }),
    [courses, selected]
  );

  return (
    <Modal
      title={`Доступ тестера${username ? `: ${username}` : ""}`}
      open={open}
      onCancel={onClose}
      width={720}
      footer={
        <Space>
          <Button onClick={() => setSelected(new Set())}>Снять всё</Button>
          <Button onClick={onClose}>Отмена</Button>
          <Button type="primary" loading={saving} onClick={handleSave}>
            Сохранить
          </Button>
        </Space>
      }
      destroyOnClose
    >
      <p style={{ color: "#64748b", marginBottom: 12 }}>
        Отметьте курсы, разделы и темы, которые тестер сможет просматривать и редактировать.
        «Все разделы» / «Все темы» выбирают всё содержимое курса или раздела.
      </p>
      {loading ? (
        <div style={{ textAlign: "center", padding: 40 }}><Spin /></div>
      ) : courses.length === 0 ? (
        <p style={{ color: "#94a3b8" }}>Курсы не найдены</p>
      ) : (
        <Collapse items={collapseItems} defaultActiveKey={courses.slice(0, 2).map((c) => String(c.id))} />
      )}
    </Modal>
  );
}
