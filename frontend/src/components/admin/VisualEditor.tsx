import { Fragment } from "react";
import { useState, useCallback } from "react";
import {
  Button, Space, message, Popconfirm, Card, Tag, Input, Radio,
  Modal, Upload, Empty, Tabs,
} from "antd";
import {
  DeleteOutlined, PlusOutlined, ArrowUpOutlined,
  ArrowDownOutlined, EyeOutlined, FileTextOutlined,
  CheckCircleOutlined, EditOutlined, SaveOutlined,
  PictureOutlined, VideoCameraOutlined, AudioOutlined,
  TableOutlined, OrderedListOutlined, UnorderedListOutlined,
  PlayCircleOutlined, EyeInvisibleOutlined, CodeOutlined, ExperimentOutlined, InfoCircleOutlined,
  CheckSquareOutlined, FontSizeOutlined, SwapOutlined, BookOutlined, SoundOutlined,
} from "@ant-design/icons";
import { editorAPI, type CourseEditorAPI } from "../../lib/courseEditorApi";
import RichTextEditor from "./RichTextEditor";
import CoursePreviewModal, { FullscreenPreviewButton } from "./CoursePreviewModal";

// ============ BLOCK TYPES ============

interface TextBlockData {
  type: "text";
  html: string;
}

interface TableBlockData {
  type: "table";
  headers: string[];
  rows: string[][];
}

interface ImageBlockData {
  type: "image";
  url: string;
  alt: string;
  caption: string;
}

interface VideoBlockData {
  type: "video";
  url: string;
  caption: string;
}

interface AudioBlockData {
  type: "audio";
  url: string;
  caption: string;
}

interface TermTasksData {
  type: "term-tasks";
  items: Array<{ definition: string; term: string }>;
}

interface MatchingData {
  type: "matching";
  pairs: Array<{ left: string; right: string }>;
}

interface ChronologyData {
  type: "chronology";
  items: Array<{ id: string; date: string; event: string }>;
  correctOrder: string[];
}

interface OpenQuestionsData {
  type: "open-questions";
  questions: Array<{ question: string; answer: string }>;
}

interface StepAccordionData {
  type: "step-accordion";
  steps: Array<{ year: string; title: string; content: string }>;
}

interface ExercisesBlockData {
  type: "exercises";
  cheat?: string;
  tasks1?: Array<{ desc: string; steps: Array<{ q: string; a: number }> }>;
  tasks2?: Array<{ desc: string; steps: Array<{ q: string; a: number }> }>;
  tests1?: Array<{ q: string; options: string[]; correct: number }>;
  tests2?: Array<{ q: string; options: string[]; correct: number }>;
}

interface LessonMetaBlockData {
  type: "lesson-meta";
  lessonId?: string;
  menuKeys?: string[];
  lessonMeta?: any;
  totalItems?: number;
  lessonNumber?: number;
}

interface ReferenceTablesBlockData {
  type: "reference-tables";
  html: string;
}

interface MultiSelectQuizData {
  type: "multi-select-quiz";
  question: string;
  options: Array<{ text: string; correct: boolean }>;
}

interface StressPickData {
  type: "stress-pick";
  words: Array<{ plain: string; stressed: string }>;
}

interface VariantPickerData {
  type: "variant-picker";
  title: string;
  variantNames: string[];
  variants: Array<Array<{ type: string; [key: string]: any }>>;
}

interface VocabListData {
  type: "vocab-list";
  items: Array<{ group: string; la: string; tr: string; ru: string }>;
}

interface PronunciationCardsData {
  type: "pronunciation-cards";
  items: Array<{ la: string; sound: string } | { letter: string; sounds: string[] }>;
}

interface VocabPracticeData {
  type: "vocab-practice";
  items: Array<{ la: string; ru: string; hint?: string }>;
}

interface QuizTestData {
  type: "quiz-test";
  questions: Array<{ q: string; options: string[]; correct: number }>;
}

interface QuizBlockData {
  type: "quiz";
  question: string;
  options: string[];
  correctIndex: number;
}

interface FillBlockData {
  type: "fill";
  question: string;
  answer: string;
}

type BlockData = TextBlockData | TableBlockData | ImageBlockData | VideoBlockData | AudioBlockData | QuizBlockData | FillBlockData | TermTasksData | MatchingData | ChronologyData | OpenQuestionsData | StepAccordionData | ExercisesBlockData | LessonMetaBlockData | ReferenceTablesBlockData | QuizTestData | MultiSelectQuizData | StressPickData | VariantPickerData | VocabListData | PronunciationCardsData | VocabPracticeData;

interface ContentBlock {
  id?: number;
  title?: string;
  data: BlockData;
  sortOrder: number;
}

// ============ BLOCK TYPE DEFINITIONS ============

const BLOCK_TYPES = [
  { type: "text", label: "Текст", icon: <FileTextOutlined />, color: "#3b82f6" },
  { type: "table", label: "Таблица", icon: <TableOutlined />, color: "#8b5cf6" },
  { type: "image", label: "Картинка", icon: <PictureOutlined />, color: "#10b981" },
  { type: "video", label: "Видео", icon: <VideoCameraOutlined />, color: "#ef4444" },
  { type: "audio", label: "Аудио", icon: <AudioOutlined />, color: "#f59e0b" },
  { type: "quiz", label: "Тест (выбор)", icon: <CheckCircleOutlined />, color: "#06b6d4" },
  { type: "fill", label:  "Тест (ввод)", icon: <EditOutlined />, color: "#ec4899" },
  { type: "term-tasks", label: "Термины", icon: <EditOutlined />, color: "#8b5cf6" },
  { type: "matching", label: "Соответствия", icon: <UnorderedListOutlined />, color: "#06b6d4" },
  { type: "chronology", label: "Хронология", icon: <OrderedListOutlined />, color: "#f59e0b" },
  { type: "open-questions", label: "Открытые вопросы", icon: <FileTextOutlined />, color: "#10b981" },
  { type: "step-accordion", label: "Аккордеон-таймлайн", icon: <PlayCircleOutlined />, color: "#ec4899" },
    { type: "exercises", label: "Упражнения (химия)", icon: <ExperimentOutlined />, color: "#0ea5e9" },
  { type: "lesson-meta", label: "Мета урока", icon: <InfoCircleOutlined />, color: "#64748b" },
  { type: "reference-tables", label: "Справочные таблицы", icon: <TableOutlined />, color: "#059669" },
  { type: "quiz-test", label: "Тест (множ. выбор)", icon: <CheckCircleOutlined />, color: "#0ea5e9" },
  { type: "multi-select-quiz", label: "Мульти-выбор", icon: <CheckSquareOutlined />, color: "#8b5cf6" },
  { type: "stress-pick", label: "Ударение", icon: <FontSizeOutlined />, color: "#f59e0b" },
  { type: "variant-picker", label: "Варианты упражнения", icon: <SwapOutlined />, color: "#06b6d4" },
  { type: "vocab-list", label: "Словарь", icon: <BookOutlined />, color: "#10b981" },
  { type: "pronunciation-cards", label: "Произношение", icon: <SoundOutlined />, color: "#ec4899" },
  { type: "vocab-practice", label: "Практика лексики", icon: <EditOutlined />, color: "#6366f1" },
];

// ============ TEXT BLOCK EDITOR ============

function TextBlockEditor({ data, onChange }: { data: TextBlockData; onChange: (d: TextBlockData) => void }) {
  return (
    <RichTextEditor
      content={data.html}
      onChange={(html) => onChange({ ...data, html })}
      placeholder="Введите текст статьи..."
    />
  );
}

// ============ TABLE BLOCK EDITOR ============

function TableBlockEditor({ data, onChange }: { data: TableBlockData; onChange: (d: TableBlockData) => void }) {
  const addRow = () => {
    const newRow = new Array(data.headers.length).fill("");
    onChange({ ...data, rows: [...data.rows, newRow] });
  };

  const addColumn = () => {
    onChange({
      ...data,
      headers: [...data.headers, `Столбец ${data.headers.length + 1}`],
      rows: data.rows.map((row) => [...row, ""]),
    });
  };

  const removeRow = (index: number) => {
    onChange({ ...data, rows: data.rows.filter((_, i) => i !== index) });
  };

  const removeColumn = (index: number) => {
    onChange({
      ...data,
      headers: data.headers.filter((_, i) => i !== index),
      rows: data.rows.map((row) => row.filter((_, i) => i !== index)),
    });
  };

  const updateHeader = (index: number, value: string) => {
    const newHeaders = [...data.headers];
    newHeaders[index] = value;
    onChange({ ...data, headers: newHeaders });
  };

  const updateCell = (rowIndex: number, colIndex: number, value: string) => {
    const newRows = [...data.rows];
    newRows[rowIndex] = [...newRows[rowIndex]];
    newRows[rowIndex][colIndex] = value;
    onChange({ ...data, rows: newRows });
  };

  return (
    <div style={{ overflow: "auto" }}>
      <div style={{ marginBottom: 8 }}>
        <Space>
          <Button size="small" onClick={addRow} icon={<PlusOutlined />}>Добавить строку</Button>
          <Button size="small" onClick={addColumn} icon={<PlusOutlined />}>Добавить столбец</Button>
        </Space>
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr>
            {data.headers.map((h, i) => (
              <th key={i} style={{ border: "1px solid #d9d9d9", padding: 0, position: "relative" }}>
                <Input
                  size="small"
                  value={h}
                  onChange={(e) => updateHeader(i, e.target.value)}
                  style={{ border: "none", fontWeight: 600, background: "#f5f3ff" }}
                />
                <Button
                  size="small"
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => removeColumn(i)}
                  style={{ position: "absolute", top: 0, right: 0 }}
                />
              </th>
            ))}
            <th style={{ width: 40 }}></th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td key={ci} style={{ border: "1px solid #d9d9d9", padding: 0 }}>
                  <Input
                    size="small"
                    value={cell}
                    onChange={(e) => updateCell(ri, ci, e.target.value)}
                    style={{ border: "none" }}
                  />
                </td>
              ))}
              <td style={{ textAlign: "center" }}>
                <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => removeRow(ri)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============ IMAGE BLOCK EDITOR ============

function ImageBlockEditor({ data, onChange }: { data: ImageBlockData; onChange: (d: ImageBlockData) => void }) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const res = await editorAPI.uploadFile(file);
      onChange({ ...data, url: res.data.url });
      message.success("Изображение загружено");
    } catch {
      message.error("Ошибка загрузки");
    } finally {
      setUploading(false);
    }
    return false;
  };

  return (
    <div>
      <Space direction="vertical" style={{ width: "100%" }}>
        <Input
          value={data.url}
          onChange={(e) => onChange({ ...data, url: e.target.value })}
          placeholder="URL изображения"
        />
        <Upload beforeUpload={handleUpload} showUploadList={false} accept="image/*">
          <Button icon={<PictureOutlined />} loading={uploading}>Загрузить файл</Button>
        </Upload>
        <Input
          value={data.alt}
          onChange={(e) => onChange({ ...data, alt: e.target.value })}
          placeholder="Alt-текст (описание)"
        />
        <Input
          value={data.caption}
          onChange={(e) => onChange({ ...data, caption: e.target.value })}
          placeholder="Подпись под изображением"
        />
        {data.url && (
          <img src={data.url} alt={data.alt} style={{ maxWidth: "100%", maxHeight: 300, borderRadius: 8, border: "1px solid #e5e7eb" }} />
        )}
      </Space>
    </div>
  );
}

// ============ VIDEO BLOCK EDITOR ============

function VideoBlockEditor({ data, onChange }: { data: VideoBlockData; onChange: (d: VideoBlockData) => void }) {
  return (
    <div>
      <Space direction="vertical" style={{ width: "100%" }}>
        <Input
          value={data.url}
          onChange={(e) => onChange({ ...data, url: e.target.value })}
          placeholder="URL видео (YouTube, Vimeo или прямая ссылка на .mp4)"
        />
        <Input
          value={data.caption}
          onChange={(e) => onChange({ ...data, caption: e.target.value })}
          placeholder="Подпись под видео"
        />
        {data.url && (
          <div style={{ marginTop: 8, color: "#666", fontSize: 13 }}>
            <PlayCircleOutlined /> Превью: {data.url}
          </div>
        )}
      </Space>
    </div>
  );
}

// ============ AUDIO BLOCK EDITOR ============

function AudioBlockEditor({ data, onChange }: { data: AudioBlockData; onChange: (d: AudioBlockData) => void }) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const res = await editorAPI.uploadFile(file);
      onChange({ ...data, url: res.data.url });
      message.success("Аудио загружено");
    } catch {
      message.error("Ошибка загрузки");
    } finally {
      setUploading(false);
    }
    return false;
  };

  return (
    <div>
      <Space direction="vertical" style={{ width: "100%" }}>
        <Input
          value={data.url}
          onChange={(e) => onChange({ ...data, url: e.target.value })}
          placeholder="URL аудио"
        />
        <Upload beforeUpload={handleUpload} showUploadList={false} accept="audio/*">
          <Button icon={<AudioOutlined />} loading={uploading}>Загрузить аудиофайл</Button>
        </Upload>
        <Input
          value={data.caption}
          onChange={(e) => onChange({ ...data, caption: e.target.value })}
          placeholder="Подпись к аудио"
        />
        {data.url && (
          <audio controls src={data.url} style={{ width: "100%", marginTop: 8 }} />
        )}
      </Space>
    </div>
  );
}

// ============ QUIZ BLOCK EDITOR ============

function QuizBlockEditor({ data, onChange }: { data: QuizBlockData; onChange: (d: QuizBlockData) => void }) {
  const updateOption = (index: number, value: string) => {
    const newOptions = [...data.options];
    newOptions[index] = value;
    onChange({ ...data, options: newOptions });
  };

  const addOption = () => {
    onChange({ ...data, options: [...data.options, ""] });
  };

  const removeOption = (index: number) => {
    const newOptions = data.options.filter((_, i) => i !== index);
    const newCorrect = data.correctIndex >= newOptions.length ? 0 :
      data.correctIndex > index ? data.correctIndex - 1 : data.correctIndex;
    onChange({ ...data, options: newOptions, correctIndex: newCorrect });
  };

  return (
    <div>
      <Input.TextArea
        value={data.question}
        onChange={(e) => onChange({ ...data, question: e.target.value })}
        placeholder="Текст вопроса"
        rows={2}
        style={{ marginBottom: 12 }}
      />
      <div style={{ marginBottom: 8, fontWeight: 600, fontSize: 13 }}>Варианты ответов:</div>
      {data.options.map((opt, i) => (
        <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6, alignItems: "center" }}>
          <Radio
            checked={data.correctIndex === i}
            onChange={() => onChange({ ...data, correctIndex: i })}
          />
          <Input
            size="small"
            value={opt}
            onChange={(e) => updateOption(i, e.target.value)}
            placeholder={`Вариант ${i + 1}`}
          />
          {data.options.length > 2 && (
            <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeOption(i)} />
          )}
        </div>
      ))}
      <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={addOption}>Добавить вариант</Button>
      <div style={{ marginTop: 8, color: "#059669", fontSize: 12 }}>
        <CheckCircleOutlined /> Правильный ответ: вариант {data.correctIndex + 1}
      </div>
    </div>
  );
}

// ============ FILL BLOCK EDITOR ============

function FillBlockEditor({ data, onChange }: { data: FillBlockData; onChange: (d: FillBlockData) => void }) {
  return (
    <div>
      <Input.TextArea
        value={data.question}
        onChange={(e) => onChange({ ...data, question: e.target.value })}
        placeholder="Текст вопроса"
        rows={2}
        style={{ marginBottom: 12 }}
      />
      <Input
        value={data.answer}
        onChange={(e) => onChange({ ...data, answer: e.target.value })}
        placeholder="Правильный ответ"
      />
    </div>
  );
}

// ============ TERM TASKS EDITOR ============

function TermTasksEditor({ data, onChange }: { data: TermTasksData; onChange: (d: TermTasksData) => void }) {
  const addItem = () => onChange({ ...data, items: [...data.items, { definition: "", term: "" }] });
  const updateItem = (i: number, field: string, value: string) => {
    const items = [...data.items]; items[i] = { ...items[i], [field]: value }; onChange({ ...data, items });
  };
  const removeItem = (i: number) => onChange({ ...data, items: data.items.filter((_, j) => j !== i) });
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Определение — что нужно вписать. Ответ — правильный термин.</div>
      {data.items.map((item, i) => (
        <Card key={i} size="small" style={{ marginBottom: 8 }} title={"Элемент " + (i + 1)}
          extra={<Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeItem(i)} />}>
          <Input.TextArea value={item.definition} onChange={(e) => updateItem(i, "definition", e.target.value)}
            placeholder="Определение" rows={2} style={{ marginBottom: 8 }} />
          <Input value={item.term} onChange={(e) => updateItem(i, "term", e.target.value)}
            placeholder="Правильный ответ (термин)" />
        </Card>
      ))}
      <Button type="dashed" block icon={<PlusOutlined />} onClick={addItem}>Добавить элемент</Button>
    </div>
  );
}

// ============ MATCHING EDITOR ============

function MatchingEditor({ data, onChange }: { data: MatchingData; onChange: (d: MatchingData) => void }) {
  const addPair = () => onChange({ ...data, pairs: [...data.pairs, { left: "", right: "" }] });
  const updatePair = (i: number, field: string, value: string) => {
    const pairs = [...data.pairs]; pairs[i] = { ...pairs[i], [field]: value }; onChange({ ...data, pairs });
  };
  const removePair = (i: number) => onChange({ ...data, pairs: data.pairs.filter((_, j) => j !== i) });
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Левая колонка — что нужно запомнить. Правая — соответствующее определение/событие.</div>
      {data.pairs.map((pair, i) => (
        <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
          <Input value={pair.left} onChange={(e) => updatePair(i, "left", e.target.value)} placeholder="Левая колонка" style={{ flex: 1 }} />
          <span style={{ color: "#94a3b8" }}>→</span>
          <Input value={pair.right} onChange={(e) => updatePair(i, "right", e.target.value)} placeholder="Правая колонка" style={{ flex: 1 }} />
          <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removePair(i)} />
        </div>
      ))}
      <Button type="dashed" block icon={<PlusOutlined />} onClick={addPair}>Добавить пару</Button>
    </div>
  );
}

// ============ CHRONOLOGY EDITOR ============

function ChronologyEditor({ data, onChange }: { data: ChronologyData; onChange: (d: ChronologyData) => void }) {
  const addItem = () => {
    const id = "e" + (data.items.length + 1);
    onChange({ ...data, items: [...data.items, { id, date: "", event: "" }], correctOrder: [...data.correctOrder, id] });
  };
  const updateItem = (i: number, field: string, value: string) => {
    const items = [...data.items]; items[i] = { ...items[i], [field]: value }; onChange({ ...data, items });
  };
  const removeItem = (i: number) => {
    const id = data.items[i].id;
    onChange({ ...data, items: data.items.filter((_, j) => j !== i), correctOrder: data.correctOrder.filter((x) => x !== id) });
  };
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Даты стоят по порядку. Пользователь подбирает событие к каждой дате.</div>
      {data.items.map((item, i) => (
        <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
          <Input value={item.date} onChange={(e) => updateItem(i, "date", e.target.value)} placeholder="Дата" style={{ width: 100 }} />
          <Input value={item.event} onChange={(e) => updateItem(i, "event", e.target.value)} placeholder="Событие" style={{ flex: 1 }} />
          <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeItem(i)} />
        </div>
      ))}
      <Button type="dashed" block icon={<PlusOutlined />} onClick={addItem}>Добавить дату</Button>
    </div>
  );
}

// ============ OPEN QUESTIONS EDITOR ============

function OpenQuestionsEditor({ data, onChange }: { data: OpenQuestionsData; onChange: (d: OpenQuestionsData) => void }) {
  const addQ = () => onChange({ ...data, questions: [...data.questions, { question: "", answer: "" }] });
  const updateQ = (i: number, field: string, value: string) => {
    const q = [...data.questions]; q[i] = { ...q[i], [field]: value }; onChange({ ...data, questions: q });
  };
  const removeQ = (i: number) => onChange({ ...data, questions: data.questions.filter((_, j) => j !== i) });
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Пользователь пишет ответ, потом нажимает «Показать эталонный ответ».</div>
      {data.questions.map((q, i) => (
        <Card key={i} size="small" style={{ marginBottom: 8 }} title={"Вопрос " + (i + 1)}
          extra={<Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeQ(i)} />}>
          <Input.TextArea value={q.question} onChange={(e) => updateQ(i, "question", e.target.value)}
            placeholder="Текст вопроса" rows={2} style={{ marginBottom: 8 }} />
          <Input.TextArea value={q.answer} onChange={(e) => updateQ(i, "answer", e.target.value)}
            placeholder="Эталонный ответ" rows={3} />
        </Card>
      ))}
      <Button type="dashed" block icon={<PlusOutlined />} onClick={addQ}>Добавить вопрос</Button>
    </div>
  );
}

// ============ STEP ACCORDION EDITOR ============

function StepAccordionEditor({ data, onChange }: { data: StepAccordionData; onChange: (d: StepAccordionData) => void }) {
  const addStep = () => onChange({ ...data, steps: [...data.steps, { year: "", title: "", content: "" }] });
  const updateStep = (i: number, field: string, value: string) => {
    const steps = [...data.steps]; steps[i] = { ...steps[i], [field]: value }; onChange({ ...data, steps });
  };
  const removeStep = (i: number) => onChange({ ...data, steps: data.steps.filter((_, j) => j !== i) });
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Шаги раскрываются по порядку. Год, заголовок и содержание.</div>
      {data.steps.map((step, i) => (
        <Card key={i} size="small" style={{ marginBottom: 8 }} title={"Шаг " + (i + 1)}
          extra={<Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeStep(i)} />}>
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <Input value={step.year} onChange={(e) => updateStep(i, "year", e.target.value)}
              placeholder="Год/дата" style={{ width: 120 }} />
            <Input value={step.title} onChange={(e) => updateStep(i, "title", e.target.value)}
              placeholder="Заголовок шага" />
          </div>
          <RichTextEditor content={step.content} onChange={(html) => updateStep(i, "content", html)} />
        </Card>
      ))}
      <Button type="dashed" block icon={<PlusOutlined />} onClick={addStep}>Добавить шаг</Button>
    </div>
  );
}



// ============ EXERCISES BLOCK EDITOR (chemistry trainer) ============

function ExercisesBlockEditor({ data, onChange }: { data: ExercisesBlockData; onChange: (d: ExercisesBlockData) => void }) {
  const updateTests = (key: "tests1" | "tests2", idx: number, field: string, value: any) => {
    const arr = [...(data[key] || [])]; arr[idx] = { ...arr[idx], [field]: value };
    onChange({ ...data, [key]: arr });
  };
  const addTest = (key: "tests1" | "tests2") => {
    onChange({ ...data, [key]: [...(data[key] || []), { q: "", options: ["", "", "", ""], correct: 0 }] });
  };
  const removeTest = (key: "tests1" | "tests2", idx: number) => {
    onChange({ ...data, [key]: (data[key] || []).filter((_, j) => j !== idx) });
  };
  const updateTasks = (key: "tasks1" | "tasks2", idx: number, field: string, value: any) => {
    const arr = [...(data[key] || [])]; arr[idx] = { ...arr[idx], [field]: value };
    onChange({ ...data, [key]: arr });
  };
  const addTask = (key: "tasks1" | "tasks2") => {
    onChange({ ...data, [key]: [...(data[key] || []), { desc: "", steps: [{ q: "", a: 0 }] }] });
  };
  const removeTask = (key: "tasks1" | "tasks2", idx: number) => {
    onChange({ ...data, [key]: (data[key] || []).filter((_, j) => j !== idx) });
  };

  return (
    <div>
      <div style={{ marginBottom: 12, color: "#64748b", fontSize: 13 }}>
        Шпаргалка + задачи + тесты. Используется в химическом тренажёре.
      </div>

      <Card size="small" title="Шпаргалка" style={{ marginBottom: 12 }}>
        <Input.TextArea value={data.cheat || ""} rows={4}
          onChange={(e) => onChange({ ...data, cheat: e.target.value })}
          placeholder="HTML шпаргалки" style={{ fontFamily: "monospace", fontSize: 12 }} />
      </Card>

      {["tasks1", "tasks2", "tests1", "tests2"].map((key) => {
        const isTest = key.startsWith("tests");
        const items = (data as any)[key] || [];
        return (
          <Card key={key} size="small" title={key.toUpperCase() + " (" + items.length + ")"}
            style={{ marginBottom: 12 }}
            extra={<Button size="small" type="dashed" icon={<PlusOutlined />}
              onClick={() => isTest ? addTest(key as any) : addTask(key as any)}>+</Button>}>
            {items.map((item: any, idx: number) => (
              <div key={idx} style={{ marginBottom: 8, padding: 8, background: "#f8fafc", borderRadius: 6, border: "1px solid #e2e8f0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>#{idx + 1}</span>
                  <Button size="small" danger icon={<DeleteOutlined />}
                    onClick={() => isTest ? removeTest(key as any, idx) : removeTask(key as any, idx)} />
                </div>
                {isTest ? (
                  <>
                    <Input value={item.q} placeholder="Вопрос" size="small"
                      onChange={(e) => updateTests(key as any, idx, "q", e.target.value)}
                      style={{ marginBottom: 4 }} />
                    {(item.options || []).map((opt: string, oi: number) => (
                      <div key={oi} style={{ display: "flex", gap: 4, marginBottom: 2 }}>
                        <Radio checked={item.correct === oi}
                          onChange={() => updateTests(key as any, idx, "correct", oi)} />
                        <Input size="small" value={opt} placeholder={"Вариант " + (oi + 1)}
                          onChange={(e) => {
                            const opts = [...item.options]; opts[oi] = e.target.value;
                            updateTests(key as any, idx, "options", opts);
                          }} />
                      </div>
                    ))}
                  </>
                ) : (
                  <>
                    <Input.TextArea value={item.desc} placeholder="Условие задачи" size="small" rows={2}
                      onChange={(e) => updateTasks(key as any, idx, "desc", e.target.value)} />
                  </>
                )}
              </div>
            ))}
            {items.length === 0 && <div style={{ color: "#94a3b8", fontSize: 13, textAlign: "center" }}>Пусто</div>}
          </Card>
        );
      })}
    </div>
  );
}

// ============ LESSON META EDITOR ============

function LessonMetaEditor({ data, onChange }: { data: LessonMetaBlockData; onChange: (d: LessonMetaBlockData) => void }) {
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Метаданные урока (номер, меню, количество заданий).</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 2 }}>ID урока</div>
          <Input value={data.lessonId || ""} onChange={(e) => onChange({ ...data, lessonId: e.target.value })} />
        </div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 2 }}>Номер урока</div>
          <Input type="number" value={data.lessonNumber ?? ""} onChange={(e) => onChange({ ...data, lessonNumber: parseInt(e.target.value) || 0 })} />
        </div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 2 }}>Всего заданий</div>
          <Input type="number" value={data.totalItems ?? ""} onChange={(e) => onChange({ ...data, totalItems: parseInt(e.target.value) || 0 })} />
        </div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 2 }}>Ключи меню (через запятую)</div>
          <Input value={(data.menuKeys || []).join(", ")} onChange={(e) => onChange({ ...data, menuKeys: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })} />
        </div>
      </div>
    </div>
  );
}

// ============ REFERENCE TABLES EDITOR ============

function ReferenceTablesEditor({ data, onChange }: { data: ReferenceTablesBlockData; onChange: (d: ReferenceTablesBlockData) => void }) {
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Справочные таблицы (HTML).</div>
      <RichTextEditor content={data.html} onChange={(html) => onChange({ ...data, html })} />
    </div>
  );
}



// ============ QUIZ TEST EDITOR (multiple choice, single correct) ============

function QuizTestEditor({ data, onChange }: { data: QuizTestData; onChange: (d: QuizTestData) => void }) {
  const update = (i: number, field: string, value: any) => {
    const qs = [...data.questions]; qs[i] = { ...qs[i], [field]: value }; onChange({ ...data, questions: qs });
  };
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>{data.questions.length} вопросов</div>
      {data.questions.map((q, i) => (
        <Card key={i} size="small" style={{ marginBottom: 8 }} title={"Вопрос " + (i + 1)}
          extra={<Space><Button size="small" danger icon={<DeleteOutlined />} onClick={() => onChange({ ...data, questions: data.questions.filter((_, j) => j !== i) })} /></Space>}>
          <Input value={q.q} onChange={(e) => update(i, "q", e.target.value)} placeholder="Текст вопроса" style={{ marginBottom: 8 }} />
          {q.options.map((opt, oi) => (
            <div key={oi} style={{ display: "flex", gap: 6, marginBottom: 4, alignItems: "center" }}>
              <Radio checked={q.correct === oi} onChange={() => update(i, "correct", oi)} />
              <Input size="small" value={opt} placeholder={"Вариант " + (oi + 1)}
                onChange={(e) => { const opts = [...q.options]; opts[oi] = e.target.value; update(i, "options", opts); }} />
            </div>
          ))}
          <Button size="small" type="dashed" style={{ marginTop: 4 }} icon={<PlusOutlined />}
            onClick={() => update(i, "options", [...q.options, ""])}>+ вариант</Button>
        </Card>
      ))}
      <Button type="dashed" block icon={<PlusOutlined />}
        onClick={() => onChange({ ...data, questions: [...data.questions, { q: "", options: ["", "", "", ""], correct: 0 }] })}>
        Добавить вопрос
      </Button>
    </div>
  );
}

// ============ MULTI-SELECT QUIZ EDITOR (multiple correct answers) ============

function MultiSelectQuizEditor({ data, onChange }: { data: MultiSelectQuizData; onChange: (d: MultiSelectQuizData) => void }) {
  const toggle = (i: number) => {
    const opts = [...data.options]; opts[i] = { ...opts[i], correct: !opts[i].correct }; onChange({ ...data, options: opts });
  };
  return (
    <div>
      <Input.TextArea value={data.question} rows={2} placeholder="Вопрос"
        onChange={(e) => onChange({ ...data, question: e.target.value })} style={{ marginBottom: 8 }} />
      {data.options.map((opt, i) => (
        <div key={i} style={{ display: "flex", gap: 6, marginBottom: 4, alignItems: "center" }}>
          <input type="checkbox" checked={opt.correct} onChange={() => toggle(i)} style={{ width: 18, height: 18 }} />
          <Input size="small" value={opt.text} placeholder="Вариант"
            onChange={(e) => { const opts = [...data.options]; opts[i] = { ...opts[i], text: e.target.value }; onChange({ ...data, options: opts }); }} />
          <Button size="small" danger icon={<DeleteOutlined />}
            onClick={() => onChange({ ...data, options: data.options.filter((_, j) => j !== i) })} />
        </div>
      ))}
      <Button size="small" type="dashed" block icon={<PlusOutlined />}
        onClick={() => onChange({ ...data, options: [...data.options, { text: "", correct: false }] })}>
        + вариант
      </Button>
    </div>
  );
}

// ============ STRESS PICK EDITOR ============

function StressPickEditor({ data, onChange }: { data: StressPickData; onChange: (d: StressPickData) => void }) {
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Слова с правильным ударением. Ученик выбирает слог.</div>
      {data.words.map((w, i) => (
        <div key={i} style={{ display: "flex", gap: 6, marginBottom: 4, alignItems: "center" }}>
          <Input size="small" value={w.plain} placeholder="Слово" style={{ width: 140 }}
            onChange={(e) => { const words = [...data.words]; words[i] = { ...words[i], plain: e.target.value }; onChange({ ...data, words }); }} />
          <Input size="small" value={w.stressed} placeholder="С ударением"
            onChange={(e) => { const words = [...data.words]; words[i] = { ...words[i], stressed: e.target.value }; onChange({ ...data, words }); }} />
          <Button size="small" danger icon={<DeleteOutlined />}
            onClick={() => onChange({ ...data, words: data.words.filter((_, j) => j !== i) })} />
        </div>
      ))}
      <Button size="small" type="dashed" block icon={<PlusOutlined />}
        onClick={() => onChange({ ...data, words: [...data.words, { plain: "", stressed: "" }] })}>
        + слово
      </Button>
    </div>
  );
}

// ============ VOCAB LIST EDITOR ============

function VocabListEditor({ data, onChange }: { data: VocabListData; onChange: (d: VocabListData) => void }) {
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Лексический минимум. Карточки со словами.</div>
      {data.items.map((item, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr auto", gap: 6, marginBottom: 4, alignItems: "center" }}>
          <Input size="small" value={item.la} placeholder="Латынь"
            onChange={(e) => { const items = [...data.items]; items[i] = { ...items[i], la: e.target.value }; onChange({ ...data, items }); }} />
          <Input size="small" value={item.tr} placeholder="Транскрипция"
            onChange={(e) => { const items = [...data.items]; items[i] = { ...items[i], tr: e.target.value }; onChange({ ...data, items }); }} />
          <Input size="small" value={item.ru} placeholder="Перевод"
            onChange={(e) => { const items = [...data.items]; items[i] = { ...items[i], ru: e.target.value }; onChange({ ...data, items }); }} />
          <Button size="small" danger icon={<DeleteOutlined />}
            onClick={() => onChange({ ...data, items: data.items.filter((_, j) => j !== i) })} />
        </div>
      ))}
      <Button size="small" type="dashed" block icon={<PlusOutlined />}
        onClick={() => onChange({ ...data, items: [...data.items, { group: "", la: "", tr: "", ru: "" }] })}>
        + слово
      </Button>
    </div>
  );
}

// ============ PRONUNCIATION CARDS EDITOR ============

function PronunciationCardsEditor({ data, onChange }: { data: PronunciationCardsData; onChange: (d: PronunciationCardsData) => void }) {
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Карточки произношения. Буква/слово + звук.</div>
      {data.items.map((item: any, i) => (
        <div key={i} style={{ display: "flex", gap: 6, marginBottom: 4, alignItems: "center" }}>
          <Input size="small" value={item.la || item.letter || ""} placeholder="Буква/слово" style={{ width: 140 }}
            onChange={(e) => {
              const items = [...data.items] as any[];
              if (items[i].la !== undefined) items[i] = { ...items[i], la: e.target.value };
              else items[i] = { ...items[i], letter: e.target.value };
              onChange({ ...data, items });
            }} />
          <Input size="small" value={item.sound || (item.sounds || []).join(", ")} placeholder="Звук"
            onChange={(e) => {
              const items = [...data.items] as any[];
              if (items[i].sound !== undefined) items[i] = { ...items[i], sound: e.target.value };
              else items[i] = { ...items[i], sounds: e.target.value.split(",").map((s: string) => s.trim()) };
              onChange({ ...data, items });
            }} />
          <Button size="small" danger icon={<DeleteOutlined />}
            onClick={() => onChange({ ...data, items: data.items.filter((_: any, j: number) => j !== i) })} />
        </div>
      ))}
      <Button size="small" type="dashed" block icon={<PlusOutlined />}
        onClick={() => onChange({ ...data, items: [...data.items, { la: "", sound: "" }] })}>
        + карточка
      </Button>
    </div>
  );
}

// ============ VOCAB PRACTICE EDITOR ============

function VocabPracticeEditor({ data, onChange }: { data: VocabPracticeData; onChange: (d: VocabPracticeData) => void }) {
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>Практика: впишите перевод латинского слова.</div>
      {data.items.map((item, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 6, marginBottom: 4, alignItems: "center" }}>
          <Input size="small" value={item.la} placeholder="Латынь"
            onChange={(e) => { const items = [...data.items]; items[i] = { ...items[i], la: e.target.value }; onChange({ ...data, items }); }} />
          <Input size="small" value={item.ru} placeholder="Перевод"
            onChange={(e) => { const items = [...data.items]; items[i] = { ...items[i], ru: e.target.value }; onChange({ ...data, items }); }} />
          <Button size="small" danger icon={<DeleteOutlined />}
            onClick={() => onChange({ ...data, items: data.items.filter((_, j) => j !== i) })} />
        </div>
      ))}
      <Button size="small" type="dashed" block icon={<PlusOutlined />}
        onClick={() => onChange({ ...data, items: [...data.items, { la: "", ru: "" }] })}>
        + слово
      </Button>
    </div>
  );
}

// ============ VARIANT PICKER EDITOR ============

function VariantPickerEditor({ data, onChange }: { data: VariantPickerData; onChange: (d: VariantPickerData) => void }) {
  return (
    <div>
      <div style={{ marginBottom: 8, color: "#64748b", fontSize: 13 }}>
        Упражнение с вариантами. Каждый вариант — массив элементов (квиз, мэтчинг и т.д.).
      </div>
      <Input value={data.title} placeholder="Название упражнения" style={{ marginBottom: 8 }}
        onChange={(e) => onChange({ ...data, title: e.target.value })} />
      <div style={{ color: "#64748b", fontSize: 12, marginBottom: 4 }}>
        Варианты: {data.variantNames.join(" / ")} | Элементов в каждом: {data.variants[0]?.length || 0}
      </div>
      <div style={{ padding: 12, background: "#fef3c7", borderRadius: 8, fontSize: 13, border: "1px solid #fde68a" }}>
        Этот тип блока содержит вложенные упражнения. Для редактирования содержимого измените данные через API или создайте отдельные блоки.
      </div>
    </div>
  );
}

// ============ BLOCK PREVIEW ============

function BlockPreview({ data }: { data: BlockData }) {
  switch (data.type) {
    case "text":
      return <div dangerouslySetInnerHTML={{ __html: data.html }} style={{ lineHeight: 1.7 }} />;

    case "table":
      return (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {data.headers.map((h, i) => (
                <th key={i} style={{ border: "1px solid #d9d9d9", padding: "8px 12px", background: "#f5f3ff", fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td key={ci} style={{ border: "1px solid #d9d9d9", padding: "8px 12px" }}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );

    case "image":
      return (
        <div style={{ textAlign: "center" }}>
          {data.url && <img src={data.url} alt={data.alt} style={{ maxWidth: "100%", borderRadius: 8 }} />}
          {data.caption && <div style={{ color: "#666", fontSize: 13, marginTop: 4 }}>{data.caption}</div>}
        </div>
      );

    case "video":
      return (
        <div>
          {data.url ? (
            <div style={{ position: "relative", paddingBottom: "56.25%", height: 0, overflow: "hidden", borderRadius: 8 }}>
              <iframe
                src={data.url}
                style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", border: 0 }}
                allowFullScreen
              />
            </div>
          ) : (
            <div style={{ color: "#999" }}>Видео не загружено</div>
          )}
          {data.caption && <div style={{ color: "#666", fontSize: 13, marginTop: 4 }}>{data.caption}</div>}
        </div>
      );

    case "audio":
      return (
        <div>
          {data.url ? (
            <audio controls src={data.url} style={{ width: "100%" }} />
          ) : (
            <div style={{ color: "#999" }}>Аудио не загружено</div>
          )}
          {data.caption && <div style={{ color: "#666", fontSize: 13, marginTop: 4 }}>{data.caption}</div>}
        </div>
      );

    case "quiz":
      return (
        <div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>{data.question}</div>
          {data.options.map((opt, i) => (
            <div key={i} style={{
              padding: "8px 12px", marginBottom: 4, borderRadius: 8,
              border: data.correctIndex === i ? "2px solid #059669" : "1px solid #e5e7eb",
              background: data.correctIndex === i ? "#ecfdf5" : "#fff",
            }}>
              {data.correctIndex === i && <CheckCircleOutlined style={{ color: "#059669", marginRight: 8 }} />}
              {opt}
            </div>
          ))}
        </div>
      );

    case "fill":
      return (
        <div>
          <div style={{ marginBottom: 8 }}>{data.question}</div>
          <div style={{ padding: "8px 12px", background: "#ecfdf5", borderRadius: 8, border: "1px solid #a7f3d0" }}>
            <CheckCircleOutlined style={{ color: "#059669", marginRight: 8 }} />
            Ответ: <strong>{data.answer}</strong>
          </div>
        </div>
      );

    case "term-tasks":
      return (<div>{data.items.map((it, i) => (<div key={i} style={{ padding: 12, marginBottom: 8, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}><div style={{ marginBottom: 6, color: "#475569" }}>📖 {it.definition}</div><div style={{ color: "#1e40af", fontWeight: 600 }}>→ {it.term || "..."}</div></div>))}</div>);
    case "matching":
      return (<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>{data.pairs.map((p, i) => (<Fragment key={i}><div style={{ padding: 10, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}>{p.left}</div><div style={{ padding: 10, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe" }}>{p.right}</div></Fragment>))}</div>);
    case "chronology":
      return (<div>{data.items.map((it, i) => (<div key={i} style={{ display: "flex", gap: 12, padding: 10, marginBottom: 6, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0", alignItems: "center" }}><span style={{ background: "#eff6ff", color: "#1e40af", fontWeight: 800, padding: "4px 10px", borderRadius: 8, fontSize: 13 }}>{it.date}</span><span>{it.event}</span></div>))}</div>);
    case "open-questions":
      return (<div>{data.questions.map((q, i) => (<div key={i} style={{ padding: 14, marginBottom: 8, background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}><div style={{ marginBottom: 8, fontWeight: 600 }}>Вопрос {i + 1}: {q.question}</div><div style={{ color: "#64748b", fontSize: 13, borderLeft: "3px solid #10b981", paddingLeft: 10 }}>Эталон: {q.answer}</div></div>))}</div>);
    case "step-accordion":
      return (<div>{data.steps.map((s, i) => (<div key={i} style={{ marginBottom: 8, padding: 12, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}><div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}><span style={{ background: "#eff6ff", color: "#1e40af", fontWeight: 800, padding: "3px 8px", borderRadius: 100, fontSize: 12 }}>{s.year}</span><span style={{ fontWeight: 700 }}>{s.title}</span></div><div style={{ color: "#475569", fontSize: 14 }} dangerouslySetInnerHTML={{ __html: s.content }} /></div>))}</div>);

        case "exercises":
      return (<div>
        <div style={{ fontSize: 13, color: "#64748b" }}>
          Шпаргалка: {data.cheat ? "есть" : "нет"} | 
          Задачи: {(data.tasks1?.length || 0) + (data.tasks2?.length || 0)} | 
          Тесты: {(data.tests1?.length || 0) + (data.tests2?.length || 0)}
        </div>
      </div>);
    case "lesson-meta":
      return (<div style={{ fontSize: 13 }}>Урок #{data.lessonNumber} | {data.totalItems} заданий | Ключи: {(data.menuKeys || []).join(", ")}</div>);
    case "reference-tables":
      return <div dangerouslySetInnerHTML={{ __html: data.html || "" }} style={{ lineHeight: 1.7, maxHeight: 200, overflow: "auto" }} />;
    case "quiz-test":
      return <div style={{ padding: 8 }}><span style={{ color: "#0ea5e9" }}>\u2713</span> Тест: {(data.questions || []).length} вопросов</div>;
    case "multi-select-quiz":
      return <div style={{ padding: 8 }}><span style={{ color: "#8b5cf6" }}>\u2611</span> {data.question?.slice(0, 60) || "Мульти-выбор"}</div>;
    case "stress-pick":
      return <div style={{ padding: 8 }}><span style={{ color: "#f59e0b" }}>\u0443\u0434\u0430\u0440\u0435\u043d\u0438\u0435</span> {(data.words || []).length} слов</div>;
    case "variant-picker":
      return <div style={{ padding: 8 }}><span style={{ color: "#06b6d4" }}>\u21c4</span> {data.title || "Упражнение с вариантами"}</div>;
    case "vocab-list":
      return <div style={{ padding: 8 }}><span style={{ color: "#10b981" }}>\ud83d\udcd6</span> Словарь: {(data.items || []).length} слов</div>;
    case "pronunciation-cards":
      return <div style={{ padding: 8 }}><span style={{ color: "#ec4899" }}>\ud83d\udd0a</span> Произношение: {(data.items || []).length} карточек</div>;
    case "vocab-practice":
      return <div style={{ padding: 8 }}><span style={{ color: "#6366f1" }}>\u270f\ufe0f</span> Практика: {(data.items || []).length} слов</div>;
    default:
      return <div>Неизвестный блок</div>;
  }
}

// ============ BLOCK TO CONTENT ============

function blockToContent(block: ContentBlock): any {
  const d = block.data;
  return { title: block.title || null, type: d.type, data: d };
}

function renderTableHtml(d: TableBlockData): string {
  let html = '<table style="width:100%;border-collapse:collapse;margin:1em 0;"><thead><tr>';
  d.headers.forEach((h) => { html += `<th style="border:1px solid #d9d9d9;padding:8px 12px;background:#f5f3ff;font-weight:600;">${h}</th>`; });
  html += '</tr></thead><tbody>';
  d.rows.forEach((row) => {
    html += '<tr>';
    row.forEach((cell) => { html += `<td style="border:1px solid #d9d9d9;padding:8px 12px;">${cell}</td>`; });
    html += '</tr>';
  });
  html += '</tbody></table>';
  return html;
}

function renderImageHtml(d: ImageBlockData): string {
  let html = `<div style="text-align:center;margin:1em 0;"><img src="${d.url}" alt="${d.alt}" style="max-width:100%;border-radius:8px;" />`;
  if (d.caption) html += `<div style="color:#666;font-size:13px;margin-top:4px;">${d.caption}</div>`;
  html += '</div>';
  return html;
}

function renderVideoHtml(d: VideoBlockData): string {
  let html = `<div style="margin:1em 0;"><div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:8px;"><iframe src="${d.url}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen></iframe></div>`;
  if (d.caption) html += `<div style="color:#666;font-size:13px;margin-top:4px;">${d.caption}</div>`;
  html += '</div>';
  return html;
}

function renderAudioHtml(d: AudioBlockData): string {
  let html = `<div style="margin:1em 0;"><audio controls src="${d.url}" style="width:100%;"></audio>`;
  if (d.caption) html += `<div style="color:#666;font-size:13px;margin-top:4px;">${d.caption}</div>`;
  html += '</div>';
  return html;
}

function renderQuizHtml(d: QuizBlockData): string {
  let html = `<div class="quiz-block" style="margin:1em 0;"><div class="question" style="font-weight:600;margin-bottom:8px;">${d.question}</div><div class="options">`;
  d.options.forEach((opt, i) => {
    const isCorrect = d.correctIndex === i;
    html += `<div style="padding:8px 12px;margin-bottom:4px;border-radius:8px;${isCorrect ? "border:2px solid #059669;background:#ecfdf5;" : "border:1px solid #e5e7eb;"}">${isCorrect ? '<span style="color:#059669;margin-right:8px;">✓</span>' : ''}${opt}</div>`;
  });
  html += '</div></div>';
  return html;
}

function renderFillHtml(d: FillBlockData): string {
  return `<div style="margin:1em 0;"><div style="margin-bottom:8px;">${d.question}</div><div style="padding:8px 12px;background:#ecfdf5;border-radius:8px;border:1px solid #a7f3d0;"><span style="color:#059669;margin-right:8px;">✓</span>Ответ: <strong>${d.answer}</strong></div></div>`;
}

// ============ NEW BLOCK MODAL ============

function NewBlockModal({ open, onSelect, onCancel }: {
  open: boolean;
  onSelect: (type: string) => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      title="Добавить блок"
      open={open}
      onCancel={onCancel}
      footer={null}
      width={600}
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12, marginTop: 16 }}>
        {BLOCK_TYPES.map((bt) => (
          <Card
            key={bt.type}
            hoverable
            onClick={() => { onSelect(bt.type); onCancel(); }}
            style={{ textAlign: "center", cursor: "pointer", borderColor: bt.color }}
            size="small"
          >
            <div style={{ fontSize: 28, color: bt.color, marginBottom: 8 }}>{bt.icon}</div>
            <div style={{ fontWeight: 600 }}>{bt.label}</div>
          </Card>
        ))}
      </div>
    </Modal>
  );
}

// ============ MAIN EDITOR ============

export default function VisualEditor({
  contents, onContentsChange, tabId, courseApi = editorAPI,
}: {
  contents: any[];
  onContentsChange: () => void;
  tabId: number;
  courseApi?: CourseEditorAPI;
}) {
  const [blocks, setBlocks] = useState<ContentBlock[]>(() => {
    const result: ContentBlock[] = [];
    contents.forEach((c) => {
      const parsedBlocks = contentToMultipleBlocks(c);
      parsedBlocks.forEach((bd) => {
        result.push({
          id: c.id,
          title: c.title || undefined,
          data: bd,
          sortOrder: c.sortOrder ?? result.length,
        });
      });
    });
    return result;
  });
  const [previewMode, setPreviewMode] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newBlockModal, setNewBlockModal] = useState(false);
  const [selectedParagraph, setSelectedParagraph] = useState<string>("0");

  // Group blocks by paragraph title
  const paragraphs: { title: string; blocks: ContentBlock[]; indices: number[] }[] = [];
  const titleOrder: string[] = [];
  const titleSeen = new Set<string>();
  blocks.forEach((block, idx) => {
    const key = block.title || "__none__";
    if (!titleSeen.has(key)) {
      titleSeen.add(key);
      titleOrder.push(key);
    }
  });
  for (const key of titleOrder) {
    const pBlocks: ContentBlock[] = [];
    const pIndices: number[] = [];
    blocks.forEach((block, idx) => {
      const k = block.title || "__none__";
      if (k === key) {
        pBlocks.push(block);
        pIndices.push(idx);
      }
    });
    paragraphs.push({ title: key === "__none__" ? "" : key, blocks: pBlocks, indices: pIndices });
  }

  const currentParagraph = paragraphs[parseInt(selectedParagraph)] || paragraphs[0];

  const updateBlock = (globalIndex: number, data: BlockData) => {
    const newBlocks = [...blocks];
    newBlocks[globalIndex] = { ...newBlocks[globalIndex], data };
    setBlocks(newBlocks);
  };

  const removeBlock = (globalIndex: number) => {
    const newBlocks = blocks.filter((_, i) => i !== globalIndex);
    setBlocks(newBlocks);
    // Adjust selectedParagraph if needed
    const newParagraphs: { title: string; blocks: ContentBlock[]; indices: number[] }[] = [];
    const newTitleSeen = new Set<string>();
    const newTitleOrder: string[] = [];
    newBlocks.forEach((block) => {
      const key = block.title || "__none__";
      if (!newTitleSeen.has(key)) {
        newTitleSeen.add(key);
        newTitleOrder.push(key);
      }
    });
    for (const key of newTitleOrder) {
      const pBlocks: ContentBlock[] = [];
      newBlocks.forEach((block) => {
        if ((block.title || "__none__") === key) pBlocks.push(block);
      });
      newParagraphs.push({ title: key === "__none__" ? "" : key, blocks: pBlocks, indices: [] });
    }
    if (parseInt(selectedParagraph) >= newParagraphs.length) {
      setSelectedParagraph(String(Math.max(0, newParagraphs.length - 1)));
    }
  };

  const moveBlock = (globalIndex: number, direction: -1 | 1) => {
    const newBlocks = [...blocks];
    const swap = globalIndex + direction;
    if (swap < 0 || swap >= newBlocks.length) return;
    [newBlocks[globalIndex], newBlocks[swap]] = [newBlocks[swap], newBlocks[globalIndex]];
    setBlocks(newBlocks);
  };

  const addBlock = (type: string) => {
    let data: BlockData;
    switch (type) {
      case "text": data = { type: "text", html: "" }; break;
      case "table": data = { type: "table", headers: ["Столбец 1", "Столбец 2"], rows: [["", ""]] }; break;
      case "image": data = { type: "image", url: "", alt: "", caption: "" }; break;
      case "video": data = { type: "video", url: "", caption: "" }; break;
      case "audio": data = { type: "audio", url: "", caption: "" }; break;
      case "quiz": data = { type: "quiz", question: "", options: ["", ""], correctIndex: 0 }; break;
      case "fill": data = { type: "fill", question: "", answer: "" }; break;
      case "term-tasks": data = { type: "term-tasks", items: [{ definition: "", term: "" }] }; break;
      case "matching": data = { type: "matching", pairs: [{ left: "", right: "" }] }; break;
      case "chronology": data = { type: "chronology", items: [{ id: "e1", date: "", event: "" }], correctOrder: ["e1"] }; break;
      case "open-questions": data = { type: "open-questions", questions: [{ question: "", answer: "" }] }; break;
      case "step-accordion": data = { type: "step-accordion", steps: [{ year: "", title: "", content: "" }] }; break;
      case "quiz-test": data = { type: "quiz-test", questions: [] }; break;
      case "multi-select-quiz": data = { type: "multi-select-quiz", question: "", options: [] }; break;
      case "stress-pick": data = { type: "stress-pick", words: [] }; break;
      case "variant-picker": data = { type: "variant-picker", title: "", variantNames: ["Вариант 1", "Вариант 2"], variants: [[], []] }; break;
      case "vocab-list": data = { type: "vocab-list", items: [] }; break;
      case "pronunciation-cards": data = { type: "pronunciation-cards", items: [] }; break;
      case "vocab-practice": data = { type: "vocab-practice", items: [] }; break;
      case "exercises": data = { type: "exercises", cheat: "", tasks1: [], tasks2: [], tests1: [], tests2: [] }; break;
      case "lesson-meta": data = { type: "lesson-meta", lessonId: "", menuKeys: [], totalItems: 0, lessonNumber: 0 }; break;
      case "reference-tables": data = { type: "reference-tables", html: "" }; break;
      default: data = { type: "text", html: "" };
    }
    const currentTitle = currentParagraph?.title || undefined;
    setBlocks([...blocks, { title: currentTitle, data, sortOrder: blocks.length }]);
  };

  const addParagraph = () => {
    const name = prompt("Название нового параграфа:");
    if (name === null || !name.trim()) return;
    setBlocks([...blocks, { title: name.trim(), data: { type: "text", html: "" }, sortOrder: blocks.length }]);
    setSelectedParagraph(String(paragraphs.length));
  };

  const renameParagraph = (oldTitle: string, newTitle: string) => {
    setBlocks(blocks.map((b) => {
      if ((b.title || "__none__") === (oldTitle || "__none__")) {
        return { ...b, title: newTitle || undefined };
      }
      return b;
    }));
  };

  const handleSave = async () => {
    const protectedTypes = ["html-code", "interactive", "lesson-meta"];
    if (contents.some((c: any) => protectedTypes.includes(c.type))) {
      message.warning(
        "Во вкладке есть HTML/интерактив/мета-данные урока. Редактируйте в режиме «Код» или не сохраняйте блоками — иначе материалы могут пострадать."
      );
      return;
    }
    setSaving(true);
    try {
      const keptIds = new Set(
        blocks.map((b) => b.id).filter((id): id is number => typeof id === "number")
      );
      for (const c of contents) {
        if (!keptIds.has(c.id)) {
          await courseApi.deleteContent(c.id);
        }
      }
      for (let i = 0; i < blocks.length; i++) {
        const content = { ...blockToContent(blocks[i]), sortOrder: i };
        if (blocks[i].id) {
          await courseApi.updateContent(blocks[i].id!, content);
        } else {
          await courseApi.createContent(tabId, content);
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

  const getBlockInfo = (data: BlockData) => {
    const bt = BLOCK_TYPES.find((b) => b.type === data.type);
    return bt || { label: "Блок", icon: <EditOutlined />, color: "#666" };
  };

  const paragraphTabs = paragraphs.map((p, i) => ({
    key: String(i),
    label: p.title || `Параграф ${i + 1}`,
  }));

  return (
    <div style={{ overflow: "hidden", minWidth: 0, height: "100%", display: "flex", flexDirection: "column" }}>
      <div className="editor-toolbar-bar" style={{ marginBottom: 12, borderBottom: "none", background: "transparent", padding: 0 }}>
        <div className="editor-toolbar-actions" style={{ justifyContent: "flex-start", flex: 1 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setNewBlockModal(true)}>
            Добавить блок
          </Button>
          <Button icon={<PlusOutlined />} onClick={addParagraph}>
            Новый параграф
          </Button>
          <Button icon={previewMode ? <EyeInvisibleOutlined /> : <EyeOutlined />} onClick={() => setPreviewMode(!previewMode)}>
            {previewMode ? "Редактор" : "Просмотр"}
          </Button>
          <FullscreenPreviewButton size="middle" onClick={() => setFullscreenOpen(true)} />
          <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={saving}>
            Сохранить
          </Button>
        </div>
      </div>

      {blocks.length === 0 ? (
        <Empty description="Добавьте первый блок" style={{ padding: 40 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setNewBlockModal(true)}>Добавить блок</Button>
        </Empty>
      ) : paragraphs.length > 1 ? (
        <div style={{ flexShrink: 0, marginBottom: 16 }}>
          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
            {paragraphs.map((p, i) => (
              <div
                key={i}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 14px",
                  borderRadius: 8,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                  fontWeight: 500,
                  fontSize: 13,
                  background: selectedParagraph === String(i) ? "#2563eb" : "#f1f5f9",
                  color: selectedParagraph === String(i) ? "#fff" : "#475569",
                  border: selectedParagraph === String(i) ? "2px solid #1e40af" : "2px solid transparent",
                  transition: "all 0.2s",
                }}
                onClick={() => setSelectedParagraph(String(i))}
              >
                <span>{p.title || `Параграф ${i + 1}`}</span>
                {paragraphs.length > 1 && (
                  <span
                    style={{ fontSize: 14, lineHeight: 1, opacity: 0.5, padding: "0 2px" }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Удалить параграф "${p.title || `Параграф ${i + 1}`}?" Все блоки будут удалены.`)) {
                        const newBlocks = blocks.filter((_, j) => !p.indices.includes(j));
                        setBlocks(newBlocks);
                        if (parseInt(selectedParagraph) >= paragraphs.length - 1) {
                          setSelectedParagraph(String(Math.max(0, paragraphs.length - 2)));
                        }
                      }
                    }}
                  >
                    ✕
                  </span>
                )}
              </div>
            ))}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "6px 12px",
                borderRadius: 8,
                cursor: "pointer",
                whiteSpace: "nowrap",
                flexShrink: 0,
                fontSize: 16,
                background: "#f1f5f9",
                color: "#94a3b8",
                border: "2px dashed #cbd5e1",
                transition: "all 0.2s",
              }}
              onClick={addParagraph}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#2563eb"; e.currentTarget.style.color = "#2563eb"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#cbd5e1"; e.currentTarget.style.color = "#94a3b8"; }}
            >
              +
            </div>
          </div>
        </div>
      ) : null}

      <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
      {currentParagraph && (
        <div>
          {paragraphs.length > 1 && currentParagraph.title && (
            <div style={{ marginBottom: 12, padding: "8px 12px", background: "#f5f3ff", borderRadius: 8, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontWeight: 600, color: "#6d28d9" }}>{currentParagraph.title}</span>
              <Button
                size="small"
                type="link"
                onClick={() => {
                  const newName = prompt("Переименовать параграф:", currentParagraph.title);
                  if (newName !== null) renameParagraph(currentParagraph.title, newName);
                }}
              >
                Переименовать
              </Button>
            </div>
          )}
          {currentParagraph.blocks.map((block, localIndex) => {
            const globalIndex = currentParagraph.indices[localIndex];
            const info = getBlockInfo(block.data);
            return (
              <Card
                key={globalIndex}
                size="small"
                style={{ marginBottom: 12, border: `1px solid ${info.color}30` }}
                title={
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Tag color={info.color} style={{ margin: 0 }}>{info.icon} {info.label}</Tag>
                    <span style={{ fontSize: 12, color: "#999" }}>#{localIndex + 1}</span>
                  </div>
                }
                extra={
                  <Space>
                    <Button size="small" icon={<ArrowUpOutlined />} disabled={localIndex === 0} onClick={() => moveBlock(globalIndex, -1)} />
                    <Button size="small" icon={<ArrowDownOutlined />} disabled={localIndex === currentParagraph.blocks.length - 1} onClick={() => moveBlock(globalIndex, 1)} />
                    <Popconfirm title="Удалить блок?" onConfirm={() => removeBlock(globalIndex)}>
                      <Button size="small" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                  </Space>
                }
              >
                {previewMode ? (
                  <BlockPreview data={block.data} />
                ) : (
                  <>
                    {block.data.type === "text" && <TextBlockEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "table" && <TableBlockEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "image" && <ImageBlockEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "video" && <VideoBlockEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "audio" && <AudioBlockEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "quiz" && <QuizBlockEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "fill" && <FillBlockEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "term-tasks" && <TermTasksEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "matching" && <MatchingEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "chronology" && <ChronologyEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "open-questions" && <OpenQuestionsEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "step-accordion" && <StepAccordionEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "quiz-test" && <QuizTestEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "multi-select-quiz" && <MultiSelectQuizEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "stress-pick" && <StressPickEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "variant-picker" && <VariantPickerEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "vocab-list" && <VocabListEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "pronunciation-cards" && <PronunciationCardsEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "vocab-practice" && <VocabPracticeEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "exercises" && <ExercisesBlockEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "lesson-meta" && <LessonMetaEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                    {block.data.type === "reference-tables" && <ReferenceTablesEditor data={block.data} onChange={(d) => updateBlock(globalIndex, d)} />}
                  </>
                )}
              </Card>
            );
          })}
          {currentParagraph.blocks.length === 0 && (
            <Empty description="Параграф пуст" style={{ padding: 24 }}>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setNewBlockModal(true)}>Добавить блок</Button>
            </Empty>
          )}
        </div>
      )}
      </div>

      <NewBlockModal open={newBlockModal} onSelect={addBlock} onCancel={() => setNewBlockModal(false)} />

      <CoursePreviewModal
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        title={
          currentParagraph?.title
            ? `Предпросмотр: ${currentParagraph.title}`
            : "Предпросмотр курса"
        }
      >
        {paragraphs.length > 1 && (
          <div style={{ display: "flex", gap: 6, overflowX: "auto", marginBottom: 16, paddingBottom: 4 }}>
            {paragraphs.map((p, i) => (
              <button
                key={i}
                type="button"
                className={`tab-btn${selectedParagraph === String(i) ? " active" : ""}`}
                onClick={() => setSelectedParagraph(String(i))}
                style={{ flexShrink: 0 }}
              >
                {p.title || `Параграф ${i + 1}`}
              </button>
            ))}
          </div>
        )}
        {(currentParagraph?.blocks || []).length === 0 ? (
          <Empty description="Нет блоков для предпросмотра" />
        ) : (
          (currentParagraph?.blocks || []).map((block, i) => (
            <div key={i} style={{ marginBottom: 20 }}>
              <BlockPreview data={block.data} />
            </div>
          ))
        )}
      </CoursePreviewModal>
    </div>
  );
}

// ============ PARSE EXISTING CONTENT TO BLOCK DATA ============

function contentToBlockData(content: any): BlockData {
  const type = content.type;
  const data = content.data || {};

  if (type === "quiz" && data.question !== undefined) {
    return { type: "quiz", question: data.question, options: data.options || [], correctIndex: data.correctIndex || 0 };
  }
  if (type === "fill" && data.question !== undefined) {
    return { type: "fill", question: data.question, answer: data.answer || "" };
  }
  if (type === "table" && data.headers) {
    return { type: "table", headers: data.headers, rows: data.rows || [] };
  }
  if (type === "image" && data.url !== undefined) {
    return { type: "image", url: data.url, alt: data.alt || "", caption: data.caption || "" };
  }
  if (type === "video" && data.url !== undefined) {
    return { type: "video", url: data.url, caption: data.caption || "" };
  }
  if (type === "audio" && data.url !== undefined) {
    return { type: "audio", url: data.url, caption: data.caption || "" };
  }
  if (type === "term-tasks") return { type: "term-tasks", items: data.items || [] };
  if (type === "matching") return { type: "matching", pairs: data.pairs || [] };
  if (type === "chronology") return { type: "chronology", items: data.items || [], correctOrder: data.correctOrder || [] };
  if (type === "open-questions") return { type: "open-questions", questions: data.questions || [] };
  if (type === "step-accordion") return { type: "step-accordion", steps: data.steps || [] };
    if (type === "exercises") return { type: "exercises", cheat: data.cheat || "", tasks1: data.tasks1 || [], tasks2: data.tasks2 || [], tests1: data.tests1 || [], tests2: data.tests2 || [] };
  if (type === "lesson-meta") return { type: "lesson-meta", lessonId: data.lessonId || "", menuKeys: data.menuKeys || [], lessonMeta: data.lessonMeta, totalItems: data.totalItems || 0, lessonNumber: data.lessonNumber || 0 };
  if (type === "reference-tables") return { type: "reference-tables", html: data.html || "" };
  if (type === "quiz-test") return { type: "quiz-test", questions: data.questions || [] };
  if (type === "multi-select-quiz") return { type: "multi-select-quiz", question: data.question || "", options: data.options || [] };
  if (type === "stress-pick") return { type: "stress-pick", words: data.words || [] };
  if (type === "variant-picker") return { type: "variant-picker", title: data.title || "", variantNames: data.variantNames || [], variants: data.variants || [] };
  if (type === "vocab-list") return { type: "vocab-list", items: data.items || [] };
  if (type === "pronunciation-cards") return { type: "pronunciation-cards", items: data.items || [] };
  if (type === "vocab-practice") return { type: "vocab-practice", items: data.items || [] };
  if (type === "text" && data.html !== undefined) {
    return { type: "text", html: data.html };
  }
  return { type: "text", html: data.html || "" };
}

function contentToMultipleBlocks(content: any): BlockData[] {
  const type = content.type;

  if (type === "lesson-meta" || type === "html-code" || type === "interactive") {
    return [];
  }
  // Keep exercises as one structured block — do not flatten into quiz/fill
  return [contentToBlockData(content)];
}
