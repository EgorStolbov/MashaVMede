import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Image } from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { Underline } from "@tiptap/extension-underline";
import { TextAlign } from "@tiptap/extension-text-align";
import { Highlight } from "@tiptap/extension-highlight";
import { Placeholder } from "@tiptap/extension-placeholder";
import { Button, Space, Divider, Upload, message } from "antd";
import {
  BoldOutlined, ItalicOutlined, UnderlineOutlined, OrderedListOutlined,
  UnorderedListOutlined, PictureOutlined, TableOutlined, HighlightOutlined,
  AlignLeftOutlined, AlignCenterOutlined, AlignRightOutlined,
  UndoOutlined, RedoOutlined, ClearOutlined,
} from "@ant-design/icons";
import { adminAPI } from "../../api";

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

function ToolbarButton({
  onClick, active, disabled, icon, title,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  icon: React.ReactNode;
  title: string;
}) {
  return (
    <Button
      size="small"
      type={active ? "primary" : "text"}
      icon={icon}
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        minWidth: 32,
        height: 32,
        background: active ? "#6d28d9" : undefined,
        color: active ? "#fff" : undefined,
      }}
    />
  );
}

export default function RichTextEditor({ content, onChange, placeholder }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      Image.configure({ inline: false, allowBase64: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight,
      Placeholder.configure({ placeholder: placeholder || "Начните вводить текст..." }),
    ],
    content: content || "",
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  if (!editor) return null;

  const handleImageUpload = async (file: File) => {
    try {
      const res = await adminAPI.uploadFile(file);
      editor.chain().focus().setImage({ src: res.data.url }).run();
      message.success("Изображение загружено");
    } catch {
      message.error("Ошибка загрузки");
    }
    return false;
  };

  const addTable = () => {
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  };

  return (
    <div style={{ border: "1px solid #d9d9d9", borderRadius: 8, overflow: "hidden" }}>
      {/* Toolbar */}
      <div style={{
        display: "flex", flexWrap: "wrap", gap: 2, padding: "8px 12px",
        background: "#fafafa", borderBottom: "1px solid #e5e7eb",
      }}>
        <Space size={2} wrap>
          <ToolbarButton
            icon={<BoldOutlined />}
            active={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Жирный (Ctrl+B)"
          />
          <ToolbarButton
            icon={<ItalicOutlined />}
            active={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Курсив (Ctrl+I)"
          />
          <ToolbarButton
            icon={<UnderlineOutlined />}
            active={editor.isActive("underline")}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Подчёркнутый (Ctrl+U)"
          />
          <ToolbarButton
            icon={<HighlightOutlined />}
            active={editor.isActive("highlight")}
            onClick={() => editor.chain().focus().toggleHighlight().run()}
            title="Подсветка"
          />
        </Space>

        <Divider type="vertical" />

        <Space size={2} wrap>
          {[1, 2, 3, 4].map((level) => (
            <Button
              key={level}
              size="small"
              type={editor.isActive("heading", { level }) ? "primary" : "text"}
              onClick={() => editor.chain().focus().toggleHeading({ level: level as any }).run()}
              style={{
                minWidth: 32, height: 32, fontWeight: level <= 2 ? 700 : 400,
                background: editor.isActive("heading", { level }) ? "#6d28d9" : undefined,
                color: editor.isActive("heading", { level }) ? "#fff" : undefined,
              }}
            >
              H{level}
            </Button>
          ))}
        </Space>

        <Divider type="vertical" />

        <Space size={2} wrap>
          <ToolbarButton
            icon={<UnorderedListOutlined />}
            active={editor.isActive("bulletList")}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            title="Маркированный список"
          />
          <ToolbarButton
            icon={<OrderedListOutlined />}
            active={editor.isActive("orderedList")}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            title="Нумерованный список"
          />
        </Space>

        <Divider type="vertical" />

        <Space size={2} wrap>
          <ToolbarButton
            icon={<AlignLeftOutlined />}
            active={editor.isActive({ textAlign: "left" })}
            onClick={() => editor.chain().focus().setTextAlign("left").run()}
            title="По левому краю"
          />
          <ToolbarButton
            icon={<AlignCenterOutlined />}
            active={editor.isActive({ textAlign: "center" })}
            onClick={() => editor.chain().focus().setTextAlign("center").run()}
            title="По центру"
          />
          <ToolbarButton
            icon={<AlignRightOutlined />}
            active={editor.isActive({ textAlign: "right" })}
            onClick={() => editor.chain().focus().setTextAlign("right").run()}
            title="По правому краю"
          />
        </Space>

        <Divider type="vertical" />

        <Space size={2} wrap>
          <Upload beforeUpload={handleImageUpload} showUploadList={false} accept="image/*">
            <Button size="small" icon={<PictureOutlined />} title="Вставить изображение" style={{ minWidth: 32, height: 32 }} />
          </Upload>
          <ToolbarButton
            icon={<TableOutlined />}
            onClick={addTable}
            title="Вставить таблицу"
          />
        </Space>

        <Divider type="vertical" />

        <Space size={2} wrap>
          <ToolbarButton
            icon={<UndoOutlined />}
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Отменить (Ctrl+Z)"
          />
          <ToolbarButton
            icon={<RedoOutlined />}
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Повторить (Ctrl+Shift+Z)"
          />
          <ToolbarButton
            icon={<ClearOutlined />}
            onClick={() => editor.chain().focus().clearContent().run()}
            title="Очистить"
          />
        </Space>
      </div>

      {/* Editor */}
      <EditorContent
        editor={editor}
        style={{
          minHeight: 300,
          padding: "16px 20px",
          lineHeight: 1.7,
        }}
      />

      <style>{`
        .tiptap {
          outline: none;
        }
        .tiptap p.is-editor-empty:first-child::before {
          color: #adb5bd;
          content: attr(data-placeholder);
          float: left;
          height: 0;
          pointer-events: none;
        }
        .tiptap h1 { font-size: 2em; font-weight: 700; margin: 0.5em 0; }
        .tiptap h2 { font-size: 1.5em; font-weight: 700; margin: 0.5em 0; }
        .tiptap h3 { font-size: 1.25em; font-weight: 600; margin: 0.5em 0; }
        .tiptap h4 { font-size: 1.1em; font-weight: 600; margin: 0.5em 0; }
        .tiptap ul, .tiptap ol { padding-left: 2em; margin: 0.5em 0; }
        .tiptap li { margin: 0.25em 0; }
        .tiptap blockquote {
          border-left: 4px solid #6d28d9;
          padding-left: 1em;
          margin: 1em 0;
          color: #555;
          background: #f9fafb;
          padding: 0.5em 1em;
          border-radius: 0 8px 8px 0;
        }
        .tiptap img {
          max-width: 100%;
          height: auto;
          border-radius: 8px;
          margin: 1em 0;
        }
        .tiptap table {
          border-collapse: collapse;
          width: 100%;
          margin: 1em 0;
        }
        .tiptap th, .tiptap td {
          border: 1px solid #d9d9d9;
          padding: 8px 12px;
          text-align: left;
        }
        .tiptap th {
          background: #f5f3ff;
          font-weight: 600;
        }
        .tiptap mark {
          background: #fef08a;
          padding: 0 2px;
          border-radius: 2px;
        }
        .tiptap code {
          background: #f3f4f6;
          padding: 2px 6px;
          border-radius: 4px;
          font-family: monospace;
          font-size: 0.9em;
        }
        .tiptap pre {
          background: #1e293b;
          color: #e2e8f0;
          padding: 1em;
          border-radius: 8px;
          overflow-x: auto;
        }
        .tiptap pre code {
          background: none;
          color: inherit;
          padding: 0;
        }
        .tiptap hr {
          border: none;
          border-top: 2px solid #e5e7eb;
          margin: 1.5em 0;
        }
      `}</style>
    </div>
  );
}
