import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Button, Space, message, Spin, Input, Popconfirm, Empty, Upload } from "antd";
import {
  SaveOutlined, EyeOutlined, CodeOutlined,
  PlusOutlined, DeleteOutlined, EditOutlined, FileTextOutlined,
  UploadOutlined, PictureOutlined, CopyOutlined, SearchOutlined,
} from "@ant-design/icons";
import { editorAPI, type CourseEditorAPI } from "../../lib/courseEditorApi";
import { buildHtmlCodeSrcDoc } from "../HtmlCodeFrame";
import CoursePreviewModal, { FullscreenPreviewButton } from "./CoursePreviewModal";

interface CodeEditorProps {
  contents: any[];
  onContentsChange: () => void;
  tabId: number;
  courseApi?: CourseEditorAPI;
}

interface CodeState {
  html: string;
  css: string;
  js: string;
}

interface Paragraph {
  id: number | null;
  title: string;
  code: CodeState;
  dirty: boolean;
}

interface UploadedFile {
  url: string;
  filename: string;
  originalName?: string;
  size?: number;
  mtime?: number;
}

function buildPreviewHtml(code: CodeState): string {
  return buildHtmlCodeSrcDoc(code.html, code.css, code.js);
}

function CodeTab({
  label,
  value,
  onChange,
  placeholder,
  textareaRef,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement>;
}) {
  const defaultRef = useRef<HTMLTextAreaElement>(null);
  const ref = textareaRef || defaultRef;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    if (e.key === "Tab") {
      e.preventDefault();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newValue = value.substring(0, start) + "  " + value.substring(end);
      onChange(newValue);
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{
        padding: "6px 12px",
        background: "#f8fafc",
        borderBottom: "1px solid #e2e8f0",
        fontSize: 12,
        fontWeight: 600,
        color: "#64748b",
        display: "flex",
        alignItems: "center",
        gap: 6,
      }}>
        <CodeOutlined />
        {label}
      </div>
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        spellCheck={false}
        style={{
          flex: 1,
          width: "100%",
          resize: "none",
          border: "none",
          outline: "none",
          padding: "12px 16px",
          fontFamily: "'JetBrains Mono', 'Fira Code', 'SF Mono', 'Cascadia Code', Consolas, monospace",
          fontSize: 13,
          lineHeight: 1.6,
          background: "#0f172a",
          color: "#e2e8f0",
          tabSize: 2,
        }}
      />
    </div>
  );
}

function buildParagraphsFromContents(contents: any[]): Paragraph[] {
  const htmlCodeItems = contents.filter((c: any) => c.type === "html-code");
  if (htmlCodeItems.length === 0) {
    return [{ id: null, title: "Параграф 1", code: { html: "", css: "", js: "" }, dirty: false }];
  }
  return htmlCodeItems
    .sort((a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((c: any, i: number) => ({
      id: c.id,
      title: c.title || `Параграф ${i + 1}`,
      code: {
        html: c.data?.html || "",
        css: c.data?.css || "",
        js: c.data?.js || "",
      },
      dirty: false,
    }));
}

export default function CodeEditor({ contents, onContentsChange, tabId, courseApi = editorAPI }: CodeEditorProps) {
  const [paragraphs, setParagraphs] = useState<Paragraph[]>([]);
  const [activeParagraph, setActiveParagraph] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("html");
  const [previewKey, setPreviewKey] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState<number | null>(null);
  const [editingTitleValue, setEditingTitleValue] = useState("");
  const [showMedia, setShowMedia] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [mediaSearch, setMediaSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const htmlTextareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setParagraphs(buildParagraphsFromContents(contents));
    setActiveParagraph(0);
    setLoading(false);
  }, [contents]);

  const filteredUploadedFiles = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    if (!q) return uploadedFiles;
    return uploadedFiles.filter((f) => {
      const name = (f.originalName || f.filename).toLowerCase();
      return name.includes(q) || f.url.toLowerCase().includes(q) || f.filename.toLowerCase().includes(q);
    });
  }, [uploadedFiles, mediaSearch]);

  const reloadUploads = useCallback(() => {
    return courseApi
      .listUploads()
      .then((res) => {
        setUploadedFiles(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {});
  }, [courseApi]);

  useEffect(() => {
    if (showMedia) {
      reloadUploads();
    } else {
      setMediaSearch("");
    }
  }, [showMedia, reloadUploads]);

  const current = paragraphs[activeParagraph];

  const updateCode = useCallback((field: keyof CodeState, value: string) => {
    setParagraphs((prev) => prev.map((p, i) =>
      i === activeParagraph ? { ...p, code: { ...p.code, [field]: value }, dirty: true } : p
    ));
    setPreviewKey((k) => k + 1);
  }, [activeParagraph]);

  const handleAddParagraph = () => {
    const newP: Paragraph = {
      id: null,
      title: `Параграф ${paragraphs.length + 1}`,
      code: { html: "", css: "", js: "" },
      dirty: true,
    };
    setParagraphs((prev) => [...prev, newP]);
    setActiveParagraph(paragraphs.length);
  };

  const handleDeleteParagraph = async (index: number) => {
    const p = paragraphs[index];
    if (p.id) {
      try {
        await courseApi.deleteContent(p.id);
      } catch (err: any) {
        message.error(err.response?.data?.error || "Ошибка удаления");
        return;
      }
    }
    setParagraphs((prev) => prev.filter((_, i) => i !== index));
    setActiveParagraph(Math.min(activeParagraph, Math.max(0, paragraphs.length - 2)));
    onContentsChange();
  };

  const handleRenameTitle = (index: number) => {
    const newTitle = editingTitleValue.trim();
    if (!newTitle) return;
    setParagraphs((prev) => prev.map((p, i) =>
      i === index ? { ...p, title: newTitle, dirty: true } : p
    ));
    setEditingTitle(null);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const nonCode = contents.filter((c: any) => c.type !== "html-code");
      if (nonCode.length > 0) {
        for (const c of nonCode) {
          await courseApi.deleteContent(c.id);
        }
      }

      for (let i = 0; i < paragraphs.length; i++) {
        const p = paragraphs[i];
        const hasContent = p.code.html.trim() || p.code.css.trim() || p.code.js.trim();

        if (p.id) {
          if (hasContent) {
            await courseApi.updateContent(p.id, {
              title: p.title,
              type: "html-code",
              data: { html: p.code.html, css: p.code.css, js: p.code.js },
              sortOrder: i,
            });
          } else {
            await courseApi.deleteContent(p.id);
          }
        } else if (hasContent) {
          await courseApi.createContent(tabId, {
            title: p.title,
            type: "html-code",
            data: { html: p.code.html, css: p.code.css, js: p.code.js },
            sortOrder: i,
          });
        }
      }
      message.success("Сохранено");
      onContentsChange();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const res = await courseApi.uploadFile(file);
      const url = res.data.url as string;
      const originalName = (res.data.originalName || file.name) as string;
      message.success(`Загружено: ${originalName}`);
      setShowMedia(true);
      await reloadUploads();

      if (activeTab === "html" && htmlTextareaRef.current && current) {
        const textarea = htmlTextareaRef.current;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|gif|svg|webp|bmp|ico)$/i.test(originalName);
        const tag = isImage
          ? `<img src="${url}" alt="${originalName}" class="content-image">`
          : `<a href="${url}" target="_blank">${originalName}</a>`;
        const newValue = current.code.html.substring(0, start) + tag + current.code.html.substring(end);
        updateCode("html", newValue);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = start + tag.length;
          textarea.focus();
        });
      } else if (current) {
        const tag = `\n<!-- ${originalName}: ${url} -->\n`;
        updateCode("html", current.code.html + tag);
      }
    } catch (err: any) {
      message.error(err.response?.data?.error || "Ошибка загрузки");
    } finally {
      setUploading(false);
    }
  };

  const insertFileUrl = (url: string, filename: string) => {
    if (!current) {
      message.warning("Сначала выберите параграф");
      return;
    }

    const lower = `${filename} ${url}`.toLowerCase();
    const isImage = /\.(png|jpe?g|gif|svg|webp|bmp|ico)(\?|$)/i.test(lower);
    const isVideo = /\.(mp4|webm|ogg|mov)(\?|$)/i.test(lower);
    const isAudio = /\.(mp3|wav|m4a|aac|ogg)(\?|$)/i.test(lower);

    let tag: string;
    if (isImage) {
      tag = `<img src="${url}" alt="${filename}" class="content-image">`;
    } else if (isVideo) {
      tag = `<video src="${url}" controls class="content-video"></video>`;
    } else if (isAudio) {
      tag = `<audio src="${url}" controls class="content-audio"></audio>`;
    } else {
      tag = `<a href="${url}" target="_blank" rel="noopener noreferrer">${filename}</a>`;
    }

    // HTML textarea is unmounted while the media panel is open — insert into state directly.
    const textarea = htmlTextareaRef.current;
    if (activeTab === "html" && textarea && !showMedia) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newValue = current.code.html.substring(0, start) + tag + current.code.html.substring(end);
      updateCode("html", newValue);
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = start + tag.length;
        textarea.focus();
      });
    } else {
      const html = current.code.html;
      const sep = html && !html.endsWith("\n") ? "\n" : "";
      updateCode("html", `${html}${sep}${tag}\n`);
      setActiveTab("html");
      setShowMedia(false);
      message.success(
        isImage || isVideo || isAudio
          ? "Медиа-тег вставлен в HTML"
          : "Ссылка вставлена в HTML"
      );
    }
  };

  const previewHtml = current ? buildPreviewHtml(current.code) : "";

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100%" }}>
        <Spin />
      </div>
    );
  }

  return (
    <div className="code-editor-wrap" style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {/* Toolbar */}
      <div className="editor-toolbar-bar">
        <div className="editor-toolbar-left">
          <CodeOutlined style={{ color: "#6d28d9", flexShrink: 0 }} />
          <span style={{ fontWeight: 600, fontSize: 13, whiteSpace: "nowrap" }}>Код-редактор</span>
          <span style={{ fontSize: 12, color: "#94a3b8", whiteSpace: "nowrap" }}>
            · {paragraphs.length} {paragraphs.length === 1 ? "параграф" : "параграфов"}
          </span>
        </div>
        <div className="editor-toolbar-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUpload(file);
              e.target.value = "";
            }}
          />
          <Button
            size="small"
            icon={<UploadOutlined />}
            onClick={() => fileInputRef.current?.click()}
            loading={uploading}
          >
            Загрузить
          </Button>
          <Button
            size="small"
            icon={<PictureOutlined />}
            onClick={() => setShowMedia(!showMedia)}
            type={showMedia ? "primary" : "default"}
          >
            Медиа
          </Button>
          <Button size="small" icon={<PlusOutlined />} onClick={handleAddParagraph}>
            Параграф
          </Button>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => setPreviewKey((k) => k + 1)}
          >
            Обновить
          </Button>
          <FullscreenPreviewButton onClick={() => setFullscreenOpen(true)} />
          <Button
            type="primary"
            size="small"
            icon={<SaveOutlined />}
            onClick={handleSave}
            loading={saving}
          >
            Сохранить
          </Button>
        </div>
      </div>

      <div className="code-editor-body">
        {/* Left: paragraph list */}
        <div className="code-editor-side-paragraphs" style={{
          width: 200,
          flexShrink: 0,
          borderRight: "2px solid #e2e8f0",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          background: "#f8fafc",
        }}>
          <div style={{
            padding: "8px 12px",
            borderBottom: "1px solid #e2e8f0",
            fontSize: 12,
            fontWeight: 600,
            color: "#64748b",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}>
            <span><FileTextOutlined /> Параграфы</span>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "4px 0" }}>
            {paragraphs.map((p, i) => (
              <div
                key={i}
                onClick={() => setActiveParagraph(i)}
                style={{
                  padding: "8px 12px",
                  cursor: "pointer",
                  background: i === activeParagraph ? "#ede9fe" : "transparent",
                  borderLeft: i === activeParagraph ? "3px solid #6d28d9" : "3px solid transparent",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 4,
                  transition: "all 0.15s",
                }}
              >
                {editingTitle === i ? (
                  <Input
                    size="small"
                    value={editingTitleValue}
                    onChange={(e) => setEditingTitleValue(e.target.value)}
                    onPressEnter={() => handleRenameTitle(i)}
                    onBlur={() => handleRenameTitle(i)}
                    onClick={(e) => e.stopPropagation()}
                    style={{ flex: 1, fontSize: 12 }}
                    autoFocus
                  />
                ) : (
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: i === activeParagraph ? 600 : 400,
                      color: i === activeParagraph ? "#1e293b" : "#64748b",
                      flex: 1,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingTitle(i);
                      setEditingTitleValue(p.title);
                    }}
                  >
                    {p.title}
                  </span>
                )}
                <Space size={2} onClick={(e) => e.stopPropagation()}>
                  <Button
                    type="text"
                    size="small"
                    icon={<EditOutlined />}
                    style={{ fontSize: 11, width: 22, height: 22, padding: 0 }}
                    onClick={() => { setEditingTitle(i); setEditingTitleValue(p.title); }}
                  />
                  <Popconfirm title="Удалить параграф?" onConfirm={() => handleDeleteParagraph(i)} disabled={paragraphs.length <= 1}>
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      style={{ fontSize: 11, width: 22, height: 22, padding: 0 }}
                      disabled={paragraphs.length <= 1}
                    />
                  </Popconfirm>
                </Space>
              </div>
            ))}
          </div>
          <div style={{ padding: "8px 12px", borderTop: "1px solid #e2e8f0" }}>
            <Button type="dashed" block size="small" icon={<PlusOutlined />} onClick={handleAddParagraph}>
              Добавить параграф
            </Button>
          </div>
        </div>

        {/* Center: code editor or media panel */}
        {showMedia ? (
          <div className="code-editor-media-pane">
            <div className="code-editor-media-head">
              <span><PictureOutlined /> Загруженные файлы</span>
              <span style={{ fontSize: 11, color: "#94a3b8" }}>
                {mediaSearch.trim()
                  ? `${filteredUploadedFiles.length} из ${uploadedFiles.length}`
                  : `${uploadedFiles.length} файлов`}
              </span>
            </div>
            <div className="code-editor-media-search">
              <Input
                allowClear
                size="small"
                prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                placeholder="Поиск по имени файла…"
                value={mediaSearch}
                onChange={(e) => setMediaSearch(e.target.value)}
              />
            </div>
            <div className="code-editor-media-list">
              {uploadedFiles.length === 0 ? (
                <Empty description="Загрузите файлы через кнопку «Загрузить»" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : filteredUploadedFiles.length === 0 ? (
                <Empty description="Ничего не найдено" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {filteredUploadedFiles.map((f, i) => {
                    const displayName = f.originalName || f.filename;
                    const isImage = /\.(png|jpe?g|gif|svg|webp|bmp|ico)$/i.test(displayName) ||
                      /\.(png|jpe?g|gif|svg|webp|bmp|ico)$/i.test(f.filename);
                    return (
                      <div
                        key={`${f.url}-${i}`}
                        className="code-editor-media-item"
                        onClick={() => insertFileUrl(f.url, displayName)}
                      >
                        {isImage ? (
                          <div className="code-editor-media-thumb">
                            <img
                              src={f.url}
                              alt={displayName}
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = "none";
                              }}
                            />
                          </div>
                        ) : (
                          <div className="code-editor-media-ext">
                            {displayName.split(".").pop()?.toUpperCase() || "?"}
                          </div>
                        )}
                        <div style={{ flex: 1, overflow: "hidden" }}>
                          <div className="code-editor-media-name">{displayName}</div>
                          <div className="code-editor-media-url">{f.url}</div>
                        </div>
                        <Button
                          type="text"
                          size="small"
                          icon={<CopyOutlined />}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(f.url);
                            message.success("URL скопирован");
                          }}
                          title="Копировать URL"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="code-editor-code-pane" style={{
            flex: "1 1 50%",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            borderRight: "2px solid #e2e8f0",
          }}>
            {current ? (
              <>
                <div style={{
                  display: "flex",
                  background: "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                  flexShrink: 0,
                }}>
                  {(["html", "css", "js"] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      style={{
                        padding: "8px 16px",
                        fontSize: 13,
                        fontWeight: 600,
                        border: "none",
                        borderBottom: activeTab === tab ? "2px solid #6d28d9" : "2px solid transparent",
                        background: activeTab === tab ? "#ede9fe" : "transparent",
                        color: activeTab === tab ? "#6d28d9" : "#64748b",
                        cursor: "pointer",
                        transition: "all 0.15s",
                        fontFamily: "inherit",
                      }}
                    >
                      {tab.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                  {activeTab === "html" && (
                    <CodeTab label="HTML" value={current.code.html} onChange={(v) => updateCode("html", v)} placeholder="<!-- Вставьте HTML-разметку -->" textareaRef={htmlTextareaRef} />
                  )}
                  {activeTab === "css" && (
                    <CodeTab label="CSS" value={current.code.css} onChange={(v) => updateCode("css", v)} placeholder="/* Ваши стили */" />
                  )}
                  {activeTab === "js" && (
                    <CodeTab label="JavaScript" value={current.code.js} onChange={(v) => updateCode("js", v)} placeholder="// Ваш код JavaScript" />
                  )}
                </div>
              </>
            ) : (
              <Empty description="Добавьте параграф" style={{ margin: "auto" }} />
            )}
          </div>
        )}

        {/* Right: preview */}
        <div className="code-editor-preview-pane" style={{
          flex: "1 1 50%",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}>
          <div style={{
            padding: "6px 12px",
            background: "#f0fdf4",
            borderBottom: "1px solid #bbf7d0",
            fontSize: 12,
            fontWeight: 600,
            color: "#166534",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
            flexShrink: 0,
          }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <EyeOutlined />
              Предпросмотр
            </span>
            <Button type="link" size="small" onClick={() => setFullscreenOpen(true)} style={{ padding: 0, height: "auto" }}>
              На весь экран
            </Button>
          </div>
          <iframe
            ref={iframeRef}
            key={previewKey}
            srcDoc={previewHtml}
            sandbox="allow-scripts allow-modals allow-same-origin allow-forms"
            style={{
              flex: 1,
              width: "100%",
              border: "none",
              background: "#fff",
            }}
            title="Предпросмотр"
          />
        </div>
      </div>

      <CoursePreviewModal
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        title={current ? `Предпросмотр: ${current.title || "Параграф"}` : "Предпросмотр"}
        srcDoc={previewHtml}
      />
    </div>
  );
}
