import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Spin, Result, Button, Input, message } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { coursesAPI, progressAPI } from "../api";
import {
  MenuIcon, TelegramIcon, BarChartIcon,
  CheckIcon, ChevronIcon,
} from "../components/Icons";
import InteractiveContent from "../components/InteractiveContent";
import HtmlCodeFrame from "../components/HtmlCodeFrame";
import { BrandMark } from "../components/BrandMark";
import { withUploadBase, uploadUrl } from "../lib/uploads";
import { formatAccessDuration, formatRub } from "../lib/pricing";
import { useAuthStore } from "../store/auth";
import BuyButton from "../components/BuyButton";

function QuizBlock({ data, contentId, onComplete }: { data: any; contentId: number; onComplete?: () => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const isCorrect = selected === data.correctIndex;

  const handleCheck = () => {
    setChecked(true);
    if (onComplete) {
      onComplete();
      if (localStorage.getItem("pomogator:token")) {
        progressAPI.saveQuiz(contentId, "quiz", isCorrect ? 1 : 0, 1).catch(() => {});
      }
    }
  };

  return (
    <div className="test-block">
      <div className="question">{data.question}</div>
      <div className="test-options">
        {data.options?.map((opt: string, i: number) => {
          let cls = "test-option";
          if (checked && i === data.correctIndex) cls += " correct";
          else if (checked && i === selected && !isCorrect) cls += " wrong";
          else if (selected === i) cls += " selected";
          return (
            <div key={i} className={cls} onClick={() => !checked && setSelected(i)}>
              <span className="radio-circle" />
              <span>{opt}</span>
            </div>
          );
        })}
      </div>
      {!checked ? (
        <button className="test-btn" disabled={selected === null} onClick={handleCheck}>Проверить</button>
      ) : (
        <div className={`test-result ${isCorrect ? "pass" : "fail"}`}>
          {isCorrect ? "Правильно!" : "Неправильно. Правильный ответ: " + data.options[data.correctIndex]}
        </div>
      )}
    </div>
  );
}

function FillBlock({ data, contentId, onComplete }: { data: any; contentId: number; onComplete?: () => void }) {
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState(false);
  const isCorrect = answer.trim().toLowerCase() === (data.answer || "").trim().toLowerCase();

  const handleCheck = () => {
    setChecked(true);
    if (onComplete) {
      onComplete();
      if (localStorage.getItem("pomogator:token")) {
        progressAPI.saveQuiz(contentId, "fill", isCorrect ? 1 : 0, 1).catch(() => {});
      }
    }
  };

  return (
    <div className="test-block">
      <div className="question">{data.question}</div>
      <input
        className="fill-input"
        type="text"
        value={answer}
        onChange={(e) => !checked && setAnswer(e.target.value)}
        placeholder="Введите ответ..."
        disabled={checked}
      />
      {!checked ? (
        <button className="test-btn" disabled={!answer.trim()} onClick={handleCheck} style={{ marginTop: 12 }}>Проверить</button>
      ) : (
        <div className={`test-result ${isCorrect ? "pass" : "fail"}`}>
          {isCorrect ? "Правильно!" : "Неправильно. Правильный ответ: " + data.answer}
        </div>
      )}
    </div>
  );
}

function TableBlock({ data }: { data: any }) {
  return (
    <div className="table-scroll" style={{ margin: "16px 0" }}>
      <table>
        <thead>
          <tr>
            {data.headers?.map((h: string, i: number) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows?.map((row: string[], ri: number) => (
            <tr key={ri}>
              {row.map((cell: string, ci: number) => (
                <td key={ci}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface Tab {
  id: number;
  title: string;
  sortOrder: number;
  hasAccess?: boolean;
  isFreePreview?: boolean;
}
interface Section {
  id: number;
  title: string;
  sortOrder: number;
  tabs: Tab[];
  price?: number;
  hasAccess?: boolean;
  hasFreePreview?: boolean;
  isFirstFree?: boolean;
  freeTabId?: number | null;
  accessExpiresAt?: string | null;
}
interface Course {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  subject: string;
  price?: number;
  accessDurationDays?: number;
  accessExpiresAt?: string | null;
  sections: Section[];
  fullAccess?: boolean;
  firstSectionId?: number | null;
  firstFreeTabId?: number | null;
  freeTabIds?: number[];
  grantedSectionIds?: number[];
}
interface TabContent { id: number; title?: string; type: string; data: any; sortOrder: number; }
interface CourseProgress { totalTabs: number; viewedTabs: number; totalQuizzes: number; completedQuizzes: number; quizResults: any[]; }

let interactiveCounter = 0;


// ============ INTERACTIVE BLOCK COMPONENTS ============

function TermTaskBlock({ definition, term }: { definition: string; term: string }) {
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState(false);
  const isCorrect = answer.trim().toLowerCase() === term.toLowerCase();
  return (
    <div style={{ background: "#f8fafc", borderRadius: 10, padding: 16, marginBottom: 12 }}>
      <div style={{ marginBottom: 10, lineHeight: 1.6 }}>📖 {definition}</div>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          style={{ flex: 1, padding: "10px 12px", border: "2px solid #cbd5e1", borderRadius: 8, fontSize: 14, fontFamily: "inherit" }}
          value={answer} onChange={(e) => !checked && setAnswer(e.target.value)}
          placeholder="Ваш ответ..." disabled={checked}
        />
        <button
          style={{ padding: "10px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, cursor: checked ? "default" : "pointer", fontFamily: "inherit" }}
          disabled={!answer.trim() || checked}
          onClick={() => setChecked(true)}
        >Проверить</button>
      </div>
      {checked && (
        <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 8, fontSize: 13.5, fontWeight: 600,
          background: isCorrect ? "#ecfdf5" : "#fef2f2", color: isCorrect ? "#059669" : "#b91c1c" }}>
          {isCorrect ? "✅ Верно!" : "❌ Правильный ответ: " + term}
        </div>
      )}
    </div>
  );
}

function MatchingBlock({ pairs }: { pairs: Array<{ left: string; right: string }> }) {
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [shuffledRight] = useState(() => {
    const indices = pairs.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [indices[i], indices[j]] = [indices[j], indices[i]]; }
    return indices;
  });

  const handleRightClick = (rightIdx: number) => {
    if (selectedLeft === null) return;
    if (selectedLeft === rightIdx) {
      setMatched(new Set([...matched, selectedLeft]));
    }
    setSelectedLeft(null);
  };

  return (
    <div>
      <div className="match-wrap">
        <div className="match-col">
          {pairs.map((p, i) => (
            <button key={i} onClick={() => !matched.has(i) && setSelectedLeft(i)}
              style={{ padding: "12px 14px", borderRadius: 9, background: matched.has(i) ? "#ecfdf5" : selectedLeft === i ? "#eff6ff" : "#f8fafc",
              border: matched.has(i) ? "2px solid #10b981" : selectedLeft === i ? "2px solid #2563eb" : "2px solid #e2e8f0",
              fontSize: 13.5, fontWeight: 600, cursor: matched.has(i) ? "default" : "pointer", textAlign: "left", fontFamily: "inherit", minHeight: 44 }}>
              {p.left}
            </button>
          ))}
        </div>
        <div className="match-col">
          {shuffledRight.map((ri) => (
            <button key={ri} onClick={() => handleRightClick(ri)}
              style={{ padding: "12px 14px", borderRadius: 9,
              background: matched.has(ri) ? "#ecfdf5" : "#f8fafc",
              border: matched.has(ri) ? "2px solid #10b981" : "2px solid #e2e8f0",
              fontSize: 13.5, fontWeight: 600, cursor: matched.has(ri) ? "default" : "pointer", textAlign: "left", fontFamily: "inherit", minHeight: 44 }}>
              {pairs[ri].right}
            </button>
          ))}
        </div>
      </div>
      <div style={{ marginTop: 14, fontSize: 12.5, fontWeight: 700, color: "#64748b", textAlign: "center" }}>
        {matched.size} / {pairs.length} пар найдено
      </div>
    </div>
  );
}

function ChronologyBlock({ items, correctOrder }: { items: Array<{ id: string; date: string; event: string }>; correctOrder: string[] }) {
  const [placed, setPlaced] = useState<(string | null)[]>(new Array(correctOrder.length).fill(null));
  const [shuffled] = useState(() => items.map(x => x.id).sort(() => Math.random() - 0.5));
  const [checked, setChecked] = useState(false);

  const availableEvents = items.filter(it => !placed.includes(it.id));
  const handleSlotClick = (slotIdx: number) => {
    if (checked) return;
    if (placed[slotIdx]) { setPlaced(placed.map((v, i) => i === slotIdx ? null : v)); return; }
  };
  const handleChipClick = (eventId: string) => {
    if (checked) return;
    const firstEmpty = placed.findIndex(v => v === null);
    if (firstEmpty >= 0) { const np = [...placed]; np[firstEmpty] = eventId; setPlaced(np); }
  };

  return (
    <div>
      {correctOrder.map((correctId, i) => {
        const it = items.find(x => x.id === correctId);
        const placedId = placed[i];
        const placedEvent = placedId ? items.find(x => x.id === placedId) : null;
        return (
          <div key={i} onClick={() => handleSlotClick(i)}
            style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", borderRadius: 9,
            background: "#f8fafc", border: placedId ? "2px solid #2563eb" : "2px dashed #cbd5e1",
            marginBottom: 8, cursor: placedId ? "pointer" : "default", minHeight: 20 }}>
            <span style={{ flexShrink: 0, minWidth: 64, textAlign: "center", fontWeight: 800, fontSize: 13, color: "#1e40af", background: "#eff6ff", padding: "6px 10px", borderRadius: 8 }}>{it?.date}</span>
            <span style={{ flex: 1 }}>{placedEvent ? placedEvent.event : <span style={{ color: "#94a3b8", fontStyle: "italic" }}>— выберите событие —</span>}</span>
          </div>
        );
      })}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        {availableEvents.map(it => (
          <button key={it.id} onClick={() => handleChipClick(it.id)}
            style={{ padding: "9px 14px", borderRadius: 100, background: "#eff6ff", color: "#1e40af", fontSize: 13, fontWeight: 700,
            cursor: "pointer", border: "2px solid transparent", fontFamily: "inherit" }}>{it.event}</button>
        ))}
      </div>
      {!checked ? (
        <button disabled={placed.includes(null)}
          style={{ padding: "10px 16px", background: placed.includes(null) ? "#cbd5e1" : "#2563eb", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, cursor: placed.includes(null) ? "default" : "pointer", fontFamily: "inherit" }}
          onClick={() => setChecked(true)}>Проверить</button>
      ) : (
        <div style={{ padding: 12, borderRadius: 9, fontWeight: 700, fontSize: 13.5,
          background: placed.every((id, i) => id === correctOrder[i]) ? "#ecfdf5" : "#fef2f2",
          color: placed.every((id, i) => id === correctOrder[i]) ? "#059669" : "#b91c1c" }}>
          {placed.every((id, i) => id === correctOrder[i]) ? "✅ Все верно!" : "❌ Есть ошибки — неверные позиции подсвечены красным"}
        </div>
      )}
    </div>
  );
}

function OpenQuestionBlock({ question, answer }: { question: string; answer: string }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div style={{ background: "#f8fafc", borderRadius: 12, padding: "18px 20px", marginBottom: 16 }}>
      <div style={{ fontSize: 15, marginBottom: 12, lineHeight: 1.55, color: "#1e293b" }}><b>Вопрос.</b> {question}</div>
      <textarea rows={3} placeholder="Сформулируйте ответ своими словами..."
        style={{ width: "100%", padding: "12px 14px", border: "2px solid #cbd5e1", borderRadius: 9, fontSize: 14.5, fontFamily: "inherit", resize: "vertical", marginBottom: 12, boxSizing: "border-box" }} />
      {!revealed ? (
        <button onClick={() => setRevealed(true)}
          style={{ background: "#eff6ff", color: "#1e40af", border: "none", padding: "10px 16px", borderRadius: 8, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", fontSize: 13.5 }}>
          Показать эталонный ответ
        </button>
      ) : (
        <div style={{ marginTop: 14, padding: "16px 18px", borderRadius: 9, background: "#ecfdf5", borderLeft: "4px solid #10b981", fontSize: 14.5, lineHeight: 1.6, color: "#1e293b" }}>
          <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em", color: "#059669", marginBottom: 8 }}>Эталонный ответ</div>
          {answer}
        </div>
      )}
    </div>
  );
}

function StepAccordionBlock({ steps }: { steps: Array<{ year: string; title: string; content: string }> }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  return (
    <div>
      {steps.map((step, i) => (
        <div key={i} style={{ position: "relative", paddingLeft: 28, paddingBottom: 4 }}>
          {i < steps.length - 1 && <div style={{ position: "absolute", left: 9, top: 28, bottom: -4, width: 2, background: "#e2e8f0" }} />}
          <div style={{ position: "absolute", left: 0, width: 20, height: 20, borderRadius: "50%", background: openIdx === i ? "#1e40af" : "#cbd5e1", color: "#fff", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", top: 10, zIndex: 1 }}>{i + 1}</div>
          <div onClick={() => setOpenIdx(openIdx === i ? null : i)}
            style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", padding: "10px 12px 10px 0", borderRadius: 8 }}>
            {step.year && <span style={{ flexShrink: 0, fontSize: 12, fontWeight: 800, color: "#1e40af", background: "#eff6ff", padding: "4px 9px", borderRadius: 100 }}>{step.year}</span>}
            <span style={{ flex: 1, fontWeight: 700, fontSize: 14.5, color: "#1e293b" }}>{step.title}</span>
            <span style={{ fontSize: 16, fontWeight: 800, color: "#94a3b8", width: 18, textAlign: "center", flexShrink: 0 }}>{openIdx === i ? "▲" : "▼"}</span>
          </div>
          {openIdx === i && (
            <div style={{ padding: "2px 12px 18px 30px", fontSize: 14.5, lineHeight: 1.6, color: "#334155" }} dangerouslySetInnerHTML={{ __html: withUploadBase(step.content) }} />
          )}
        </div>
      ))}
    </div>
  );
}


// ============ QUIZ TEST BLOCK ============
function QuizTestBlock({ questions }: { questions: Array<{ q: string; options: string[]; correct: number }> }) {
  const [answers, setAnswers] = useState<(number | null)[]>(questions.map(() => null));
  const [submitted, setSubmitted] = useState(false);
  return (
    <div className="quiz-test-block" style={{ padding: 16 }}>
      {questions.map((q, qi) => (
        <div key={qi} style={{ marginBottom: 20, padding: 16, background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}>
          <div style={{ fontWeight: 600, marginBottom: 10, color: "#1e293b" }}>{qi + 1}. {q.q}</div>
          {q.options.map((opt, oi) => {
            const isCorrect = q.correct === oi;
            const isSelected = answers[qi] === oi;
            let bg = "white";
            let border = "#d1d5db";
            if (submitted) {
              if (isCorrect) { bg = "#dcfce7"; border = "#16a34a"; }
              else if (isSelected && !isCorrect) { bg = "#fee2e2"; border = "#dc2626"; }
            } else if (isSelected) { bg = "#eff6ff"; border = "#2563eb"; }
            return (
              <div key={oi} onClick={() => !submitted && setAnswers(a => { const n = [...a]; n[qi] = oi; return n; })}
                style={{ padding: "8px 14px", marginBottom: 6, borderRadius: 8, border: "2px solid " + border, background: bg, cursor: submitted ? "default" : "pointer", fontSize: 14, transition: "all .15s" }}>
                <span style={{ display: "inline-block", width: 24, height: 24, borderRadius: 12, border: "2px solid " + border, textAlign: "center", lineHeight: "20px", fontSize: 12, fontWeight: 600, marginRight: 8, background: isSelected ? "#2563eb" : "white", color: isSelected ? "white" : "#64748b" }}>{String.fromCharCode(65 + oi)}</span>
                {opt}
                {submitted && isCorrect && <span style={{ marginLeft: 8, color: "#16a34a" }}>✓</span>}
                {submitted && isSelected && !isCorrect && <span style={{ marginLeft: 8, color: "#dc2626" }}>✗</span>}
              </div>
            );
          })}
        </div>
      ))}
      {!submitted && <button onClick={() => setSubmitted(true)} style={{ padding: "10px 28px", background: "#2563eb", color: "white", border: "none", borderRadius: 10, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>Проверить</button>}
      {submitted && <div style={{ marginTop: 12, padding: "10px 16px", background: "#f0fdf4", borderRadius: 10, color: "#16a34a", fontWeight: 600, fontSize: 14 }}>Правильных: {answers.filter((a, i) => a === questions[i].correct).length} из {questions.length}</div>}
    </div>
  );
}

// ============ MULTI-SELECT QUIZ BLOCK ============
function MultiSelectQuizBlock({ question, options }: { question: string; options: Array<{ text: string; correct: boolean }> }) {
  const [selected, setSelected] = useState<boolean[]>(options.map(() => false));
  const [submitted, setSubmitted] = useState(false);
  return (
    <div style={{ padding: 16, background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}>
      <div style={{ fontWeight: 600, marginBottom: 12, fontSize: 15, color: "#1e293b" }}>{question}</div>
      <div style={{ fontSize: 12, color: "#8b5cf6", marginBottom: 10 }}>Выберите все правильные ответы</div>
      {options.map((opt, i) => {
        const isCorrect = opt.correct;
        const isSelected = selected[i];
        let bg = "white", border = "#d1d5db";
        if (submitted) {
          if (isCorrect) { bg = "#dcfce7"; border = "#16a34a"; }
          else if (isSelected) { bg = "#fee2e2"; border = "#dc2626"; }
        } else if (isSelected) { bg = "#f0f0ff"; border = "#8b5cf6"; }
        return (
          <div key={i} onClick={() => !submitted && setSelected(s => { const n = [...s]; n[i] = !n[i]; return n; })}
            style={{ padding: "8px 14px", marginBottom: 6, borderRadius: 8, border: "2px solid " + border, background: bg, cursor: submitted ? "default" : "pointer", fontSize: 14 }}>
            <input type="checkbox" checked={isSelected} readOnly style={{ marginRight: 10 }} />
            {opt.text}
            {submitted && isCorrect && <span style={{ color: "#16a34a", marginLeft: 8 }}>✓</span>}
            {submitted && isSelected && !isCorrect && <span style={{ color: "#dc2626", marginLeft: 8 }}>✗</span>}
          </div>
        );
      })}
      {!submitted && <button onClick={() => setSubmitted(true)} style={{ marginTop: 8, padding: "10px 28px", background: "#8b5cf6", color: "white", border: "none", borderRadius: 10, fontWeight: 600, cursor: "pointer" }}>Проверить</button>}
    </div>
  );
}

// ============ STRESS PICK BLOCK ============
function StressPickBlock({ words }: { words: Array<{ plain: string; stressed: string }> }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: 12 }}>
      {words.map((w, i) => {
        const syllables = w.stressed.split(/\s*([*])\s*/).filter(Boolean);
        const correctIdx = syllables.indexOf("*");
        const pickedIdx = picked[i];
        const isCorrect = pickedIdx !== undefined && pickedIdx === correctIdx;
        const isWrong = pickedIdx !== undefined && pickedIdx !== correctIdx;
        return (
          <div key={i} style={{ padding: "10px 14px", borderRadius: 10, border: "2px solid " + (isCorrect ? "#16a34a" : isWrong ? "#dc2626" : "#d1d5db"), background: isCorrect ? "#dcfce7" : isWrong ? "#fee2e2" : "white" }}>
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 4 }}>{w.plain}</div>
            <div style={{ display: "flex", gap: 4 }}>
              {syllables.map((s, si) => (
                <span key={si} onClick={() => setPicked(p => ({ ...p, [i]: si }))}
                  style={{ padding: "2px 8px", borderRadius: 6, background: pickedIdx === si ? (si === correctIdx ? "#16a34a" : "#dc2626") : "#f1f5f9", color: pickedIdx === si ? "white" : "#475569", cursor: "pointer", fontWeight: pickedIdx === si ? 700 : 400 }}>
                  {s}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============ VOCAB LIST BLOCK ============
function VocabListBlock({ items }: { items: Array<{ group?: string; la: string; tr: string; ru: string }> }) {
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10, padding: 12 }}>
      {items.map((w, i) => (
        <div key={i} onClick={() => setFlipped(f => ({ ...f, [i]: !f[i] }))}
          style={{ padding: 14, borderRadius: 10, border: "2px solid #e2e8f0", cursor: "pointer", background: flipped[i] ? "#eff6ff" : "white", minHeight: 60, transition: "all .2s" }}>
          <div style={{ fontWeight: 700, color: "#1e40af", fontSize: 15 }}>{w.la}</div>
          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{w.tr}</div>
          {flipped[i] && <div style={{ marginTop: 6, color: "#475569", fontSize: 14 }}>{w.ru}</div>}
        </div>
      ))}
    </div>
  );
}

// ============ PRONUNCIATION CARDS BLOCK ============
function PronunciationCardsBlock({ items }: { items: Array<any> }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: 12 }}>
      {items.map((item, i) => (
        <div key={i} style={{ padding: "12px 18px", borderRadius: 10, border: "2px solid #fce7f3", background: "#fdf2f8", textAlign: "center", minWidth: 80 }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#be185d" }}>{item.la || item.letter}</div>
          <div style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>{item.sound || (item.sounds || []).join(", ")}</div>
        </div>
      ))}
    </div>
  );
}

// ============ VOCAB PRACTICE BLOCK ============
function VocabPracticeBlock({ items }: { items: Array<{ la: string; ru: string; hint?: string }> }) {
  const [answers, setAnswers] = useState<string[]>(items.map(() => ""));
  const [show, setShow] = useState(false);
  return (
    <div style={{ padding: 12 }}>
      {items.map((w, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, padding: "8px 12px", borderRadius: 8, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
          <span style={{ fontWeight: 600, color: "#1e40af", minWidth: 140 }}>{w.la}</span>
          <input type="text" value={answers[i]} onChange={e => { const n = [...answers]; n[i] = e.target.value; setAnswers(n); }}
            placeholder={w.hint || "Перевод..."}
            style={{ flex: 1, padding: "6px 10px", borderRadius: 6, border: "1px solid " + (show ? (answers[i].toLowerCase() === w.ru.toLowerCase() ? "#16a34a" : "#dc2626") : "#d1d5db"), background: show ? (answers[i].toLowerCase() === w.ru.toLowerCase() ? "#f0fdf4" : "#fef2f2") : "white" }} />
          {show && <span style={{ color: answers[i].toLowerCase() === w.ru.toLowerCase() ? "#16a34a" : "#dc2626", fontWeight: 600, fontSize: 13 }}>{w.ru}</span>}
        </div>
      ))}
      <button onClick={() => setShow(!show)} style={{ marginTop: 8, padding: "8px 20px", background: show ? "#94a3b8" : "#059669", color: "white", border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer" }}>
        {show ? "Скрыть ответы" : "Проверить"}
      </button>
    </div>
  );
}

// ============ VARIANT PICKER BLOCK ============
function VariantPickerBlock({ data }: { data: { title: string; variantNames: string[]; variants: any[][] } }) {
  const [activeVariant, setActiveVariant] = useState(0);
  const items = data.variants?.[activeVariant] || [];
  return (
    <div style={{ padding: 12 }}>
      {data.title && <div style={{ fontWeight: 600, marginBottom: 12, fontSize: 15 }}>{data.title}</div>}
      <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
        {(data.variantNames || []).map((name, i) => (
          <button key={i} onClick={() => setActiveVariant(i)}
            style={{ padding: "6px 16px", borderRadius: 20, border: "2px solid " + (activeVariant === i ? "#2563eb" : "#d1d5db"), background: activeVariant === i ? "#2563eb" : "white", color: activeVariant === i ? "white" : "#475569", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
            {name}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {items.length === 0 ? (
          <div style={{ fontSize: 13, color: "#64748b", padding: 16, background: "#f8fafc", borderRadius: 10 }}>
            Вариант пуст
          </div>
        ) : (
          items.map((el: any, i: number) => {
            if (typeof el === "string") {
              return <div key={i} dangerouslySetInnerHTML={{ __html: withUploadBase(el) }} style={{ lineHeight: 1.7 }} />;
            }
            if (el?.html && !el?.type) {
              return <div key={i} dangerouslySetInnerHTML={{ __html: withUploadBase(el.html) }} style={{ lineHeight: 1.7 }} />;
            }
            if (el?.type) {
              return (
                <ContentRendererSingle
                  key={i}
                  item={{ id: 0, type: el.type, data: el.data || el, sortOrder: i }}
                />
              );
            }
            return null;
          })
        )}
      </div>
    </div>
  );
}

function MediaImageBlock({ data }: { data: any }) {
  const src = uploadUrl(data.url || "");
  if (!src) return null;
  return (
    <div style={{ textAlign: "center", margin: "1em 0" }}>
      <img src={src} alt={data.alt || ""} style={{ maxWidth: "100%", borderRadius: 8 }} />
      {data.caption && <div style={{ color: "#666", fontSize: 13, marginTop: 4 }}>{data.caption}</div>}
    </div>
  );
}

function MediaVideoBlock({ data }: { data: any }) {
  const src = uploadUrl(data.url || "");
  if (!src) return null;
  const isFile = /\.(mp4|webm|ogg)(\?|$)/i.test(src);
  return (
    <div style={{ margin: "1em 0" }}>
      {isFile ? (
        <video src={src} controls style={{ width: "100%", borderRadius: 8 }} />
      ) : (
        <div style={{ position: "relative", paddingBottom: "56.25%", height: 0, overflow: "hidden", borderRadius: 8 }}>
          <iframe src={src} title={data.caption || "video"} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} allowFullScreen />
        </div>
      )}
      {data.caption && <div style={{ color: "#666", fontSize: 13, marginTop: 4 }}>{data.caption}</div>}
    </div>
  );
}

function MediaAudioBlock({ data }: { data: any }) {
  const src = uploadUrl(data.url || "");
  if (!src) return null;
  return (
    <div style={{ margin: "1em 0" }}>
      <audio controls src={src} style={{ width: "100%" }} />
      {data.caption && <div style={{ color: "#666", fontSize: 13, marginTop: 4 }}>{data.caption}</div>}
    </div>
  );
}

function ExercisesBlock({ data, contentId, onComplete }: { data: any; contentId: number; onComplete?: () => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {data.cheat && (
        <div dangerouslySetInnerHTML={{ __html: withUploadBase(data.cheat) }} style={{ lineHeight: 1.7 }} />
      )}
      {(data.tasks1 || []).map((task: any, i: number) => (
        <div key={`t1-${i}`} style={{ padding: 14, background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>{task.title || `Задача ${i + 1}`}</div>
          {task.desc && <div style={{ marginBottom: 8, lineHeight: 1.6 }}>{task.desc}</div>}
          {(task.steps || []).map((step: any, si: number) => (
            <FillBlock
              key={si}
              data={{ question: step.q, answer: String(step.a ?? "") }}
              contentId={contentId}
              onComplete={onComplete}
            />
          ))}
        </div>
      ))}
      {(data.tasks2 || []).map((task: any, i: number) => (
        <div key={`t2-${i}`} style={{ padding: 14, background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>{task.title || `Задача ${i + 1}`}</div>
          {task.desc && <div style={{ marginBottom: 8, lineHeight: 1.6 }}>{task.desc}</div>}
          {(task.steps || []).map((step: any, si: number) => (
            <FillBlock
              key={si}
              data={{ question: step.q, answer: String(step.a ?? "") }}
              contentId={contentId}
              onComplete={onComplete}
            />
          ))}
        </div>
      ))}
      {(data.tests1 || []).map((test: any, i: number) => (
        <QuizBlock
          key={`q1-${i}`}
          data={{ question: test.q, options: test.options || [], correctIndex: test.correct ?? test.correctIndex ?? 0 }}
          contentId={contentId}
          onComplete={onComplete}
        />
      ))}
      {(data.tests2 || []).map((test: any, i: number) => (
        <QuizBlock
          key={`q2-${i}`}
          data={{ question: test.q, options: test.options || [], correctIndex: test.correct ?? test.correctIndex ?? 0 }}
          contentId={contentId}
          onComplete={onComplete}
        />
      ))}
      {(data.questions || []).map((q: any, i: number) => {
        const answerText = typeof q.a === "string" ? q.a.replace(/<[^>]+>/g, "").trim() : String(q.a ?? "");
        return <FillBlock key={`qq-${i}`} data={{ question: q.q, answer: answerText }} contentId={contentId} onComplete={onComplete} />;
      })}
    </div>
  );
}

function ContentRendererSingle({ item, onComplete }: { item: TabContent; onComplete?: () => void }) {
  if (item.type === "quiz" && item.data?.question) {
    return <QuizBlock data={item.data} contentId={item.id} onComplete={onComplete} />;
  }
  if (item.type === "fill" && item.data?.question) {
    return <FillBlock data={item.data} contentId={item.id} onComplete={onComplete} />;
  }
  if (item.type === "exercises" && item.data) {
    return <ExercisesBlock data={item.data} contentId={item.id} onComplete={onComplete} />;
  }
  if (item.type === "image" && item.data?.url) {
    return <MediaImageBlock data={item.data} />;
  }
  if (item.type === "video" && item.data?.url) {
    return <MediaVideoBlock data={item.data} />;
  }
  if (item.type === "audio" && item.data?.url) {
    return <MediaAudioBlock data={item.data} />;
  }
  if (item.type === "table" && item.data?.headers) {
    return <TableBlock data={item.data} />;
  }
  if (item.type === "term-tasks" && item.data?.items) {
    return (
      <div>
        {item.data.items.map((it: any, i: number) => (
          <TermTaskBlock key={i} definition={it.definition} term={it.term} />
        ))}
      </div>
    );
  }
  if (item.type === "matching" && item.data?.pairs) {
    return <MatchingBlock pairs={item.data.pairs} />;
  }
  if (item.type === "chronology" && item.data?.items) {
    return <ChronologyBlock items={item.data.items} correctOrder={item.data.correctOrder || item.data.items.map((x: any) => x.id)} />;
  }
  if (item.type === "open-questions" && item.data?.questions) {
    return (
      <div>
        {item.data.questions.map((q: any, i: number) => (
          <OpenQuestionBlock key={i} question={q.question} answer={q.answer} />
        ))}
      </div>
    );
  }
  if (item.type === "step-accordion" && item.data?.steps) {
    return <StepAccordionBlock steps={item.data.steps} />;
  }

  if (item.type === "interactive" && item.data) {
    return <InteractiveContent html={withUploadBase(item.data.html || "")} scripts={item.data.scripts || item.data.exercises?.scripts || []} />;
  }
  if (item.type === "quiz-test" && item.data?.questions) {
    return <QuizTestBlock questions={item.data.questions} />;
  }
  if (item.type === "multi-select-quiz" && item.data) {
    return <MultiSelectQuizBlock question={item.data.question || ""} options={item.data.options || []} />;
  }
  if (item.type === "stress-pick" && item.data?.words) {
    return <StressPickBlock words={item.data.words} />;
  }
  if (item.type === "variant-picker" && item.data) {
    return <VariantPickerBlock data={item.data} />;
  }
  if (item.type === "vocab-list" && item.data?.items) {
    return <VocabListBlock items={item.data.items} />;
  }
  if (item.type === "pronunciation-cards" && item.data?.items) {
    return <PronunciationCardsBlock items={item.data.items} />;
  }
  if (item.type === "vocab-practice" && item.data?.items) {
    return <VocabPracticeBlock items={item.data.items} />;
  }
  if (item.type === "html-code" && item.data) {
    const { html = "", css = "", js = "" } = item.data;
    return <HtmlCodeFrame html={html} css={css} js={js} minHeight={480} />;
  }
  if (item.type === "lesson-meta") {
    return null;
  }
  return <div dangerouslySetInnerHTML={{ __html: withUploadBase(item.data?.html) }} style={{ lineHeight: 1.7 }} />;
}

function ContentRenderer({ item, onComplete }: { item: TabContent; onComplete?: () => void }) {
  const children: TabContent[] = item.data?._children || [item];
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {children.map((child, i) => (
        <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
          <ContentRendererSingle item={child} onComplete={onComplete} />
        </div>
      ))}
    </div>
  );
}

function isInteractiveTab(title: string) {
  return title === "Интерактив" || title === "Тест" || title === "Задачи";
}

export default function CourseView() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "ADMIN";
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState<number | null>(null);
  const [selectedTab, setSelectedTab] = useState<number | null>(null);
  const [tabContent, setTabContent] = useState<TabContent[]>([]);
  const [selectedParagraph, setSelectedParagraph] = useState(0);
  const [contentLoading, setContentLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [openSections, setOpenSections] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState<CourseProgress | null>(null);
  const [viewedTabs, setViewedTabs] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    {
      sectionId: number;
      sectionTitle: string;
      tabId: number;
      tabTitle: string;
      paragraphIndex: number;
      paragraphTitle: string;
      snippet: string;
    }[]
  >([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pendingParagraphRef = useRef<number | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshProgress = useCallback((courseId: number) => {
    if (!localStorage.getItem("pomogator:token")) return;
    progressAPI.getCourseProgress(courseId).then((res) => {
      setProgress(res.data);
      const viewed = new Set<number>();
      if (res.data.viewedTabIds) {
        res.data.viewedTabIds.forEach((id: number) => {
          if (id != null) viewed.add(id);
        });
      }
      setViewedTabs(viewed);
    }).catch(() => {});
  }, []);

  const reloadCourse = useCallback(() => {
    if (!slug) return;
    coursesAPI.get(slug).then((res) => setCourse(res.data)).catch(() => {});
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    const sectionIdParam = parseInt(searchParams.get("sectionId") || "", 10);
    const tabIdParam = parseInt(searchParams.get("tabId") || "", 10);
    coursesAPI.get(slug)
      .then((res) => {
        const data = res.data;
        setCourse(data);
        if (data.sections?.length > 0) {
          let startSection =
            (Number.isFinite(sectionIdParam) &&
              data.sections.find((s: Section) => s.id === sectionIdParam)) ||
            data.sections[0];

          let startTab: Tab | undefined;
          if (Number.isFinite(tabIdParam)) {
            startTab = startSection.tabs?.find((t: Tab) => t.id === tabIdParam);
          }
          if (!startTab && startSection.freeTabId) {
            startTab = startSection.tabs?.find((t: Tab) => t.id === startSection.freeTabId);
          }
          if (!startTab) {
            startTab =
              startSection.tabs?.find((t: Tab) => t.isFreePreview) ||
              startSection.tabs?.[0];
          }

          // Deep-link to a module: open that section and its first free topic.
          // Without params: start at the first free topic of the first module.
          if (!Number.isFinite(sectionIdParam)) {
            const freeIds: number[] = data.freeTabIds || [];
            const preferId = freeIds[0] || data.firstFreeTabId;
            if (preferId) {
              for (const s of data.sections) {
                const t = s.tabs?.find((tab: Tab) => tab.id === preferId);
                if (t) {
                  startSection = s;
                  startTab = t;
                  break;
                }
              }
            }
          }

          setSelectedSection(startSection.id);
          setOpenSections(
            Number.isFinite(sectionIdParam)
              ? new Set([startSection.id])
              : new Set(data.sections.map((s: Section) => s.id))
          );
          if (startTab) setSelectedTab(startTab.id);
        }
      })
      .catch((err) => {
        const status = err.response?.status;
        const msg = err.response?.data?.error;
        if (status === 403) setError(msg || "Нет доступа к этому курсу");
        else setError(msg || "Курс не найден");
      })
      .finally(() => setLoading(false));
    // Only re-fetch when slug changes; deep-link params are read once on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // Legacy return from online payment (purchase via Telegram now)
  const paidFlag = searchParams.get("paid");
  useEffect(() => {
    if (paidFlag !== "1") return;
    const next = new URLSearchParams(searchParams);
    next.delete("paid");
    setSearchParams(next, { replace: true });
    message.info("Покупка оформляется через Telegram");
  }, [paidFlag, searchParams, setSearchParams]);

  useEffect(() => {
    if (!course?.id) return;
    refreshProgress(course.id);
  }, [course?.id, refreshProgress]);

  // Site-wide copy protection for course materials (inputs/textareas stay usable)
  useEffect(() => {
    const isEditable = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (el.isContentEditable) return true;
      return !!el.closest("input, textarea, select, [contenteditable='true']");
    };
    const block = (e: Event) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && ["c", "x", "a", "s", "u", "p"].includes(key)) e.preventDefault();
      if (key === "f12" || (e.shiftKey && mod && ["i", "j", "c"].includes(key))) e.preventDefault();
    };
    const types = ["copy", "cut", "contextmenu", "dragstart", "selectstart"] as const;
    types.forEach((t) => document.addEventListener(t, block, true));
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      types.forEach((t) => document.removeEventListener(t, block, true));
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  useEffect(() => {
    if (!slug || !selectedSection || !selectedTab) return;
    setContentLoading(true);
    setSelectedParagraph(0);
    coursesAPI.getTab(slug, selectedSection, selectedTab)
      .then((res) => {
        const contents: TabContent[] = res.data.contents || [];
        const grouped: TabContent[] = [];
        for (const item of contents) {
          if (!item.title) { grouped.push(item); continue; }
          const existing = grouped.find((g) => g.title === item.title);
          if (existing && existing.type === "text" && item.type === "text") {
            existing.data.html += item.data?.html || "";
          } else if (existing) {
            existing.data._children = existing.data._children || [existing];
            existing.data._children.push(item);
          } else {
            grouped.push({ ...item });
          }
        }
        setTabContent(grouped);
        const pending = pendingParagraphRef.current;
        if (pending != null && pending >= 0 && pending < grouped.length) {
          setSelectedParagraph(pending);
          pendingParagraphRef.current = null;
        }
        if (localStorage.getItem("pomogator:token")) {
          progressAPI.markViewed(selectedTab).catch(() => {});
          if (course?.id) refreshProgress(course.id);
        }
        setViewedTabs((prev) => new Set([...prev, selectedTab]));
      })
      .catch(() => setTabContent([]))
      .finally(() => setContentLoading(false));
  }, [slug, selectedSection, selectedTab]);

  useEffect(() => {
    if (!slug) return;
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    searchTimerRef.current = setTimeout(() => {
      coursesAPI
        .search(slug, q)
        .then((res) => {
          setSearchResults(res.data.results || []);
          setSearchOpen(true);
        })
        .catch(() => setSearchResults([]))
        .finally(() => setSearchLoading(false));
    }, 280);
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [searchQuery, slug]);

  if (loading) {
    return <div style={{ textAlign: "center", paddingTop: 100 }}><Spin size="large" /></div>;
  }

  if (error || !course) {
    return (
      <Result
        status={error?.includes("доступа") ? "403" : "404"}
        title={error?.includes("доступа") ? "Нет доступа" : "Курс не найден"}
        subTitle={error || "Этот курс недоступен"}
        extra={<Button type="primary" onClick={() => navigate("/catalog")}>Вернуться в каталог</Button>}
      />
    );
  }

  const fullAccess = !!course.fullAccess;
  const freeTabIds = new Set(
    course.freeTabIds?.length
      ? course.freeTabIds
      : course.sections.flatMap((s) =>
          s.tabs.filter((t) => t.isFreePreview).map((t) => t.id)
        )
  );
  const isTabLocked = (tab: Tab, section: Section) => {
    if (fullAccess) return false;
    if (section.hasAccess) return false;
    if (tab.hasAccess || tab.isFreePreview) return false;
    if (freeTabIds.has(tab.id)) return false;
    return true;
  };
  const isSectionLocked = (section: Section) => {
    if (fullAccess) return false;
    if (section.hasAccess) return false;
    // Every module with at least one topic has a free preview topic
    if (section.tabs.length > 0) return false;
    return true;
  };
  const accessibleTabs = course.sections.flatMap((s) =>
    s.tabs.filter((t) => !isTabLocked(t, s))
  );
  const viewedCount = [...viewedTabs].filter((id) => accessibleTabs.some((t) => t.id === id)).length;
  const progressPercent = accessibleTabs.length > 0 ? Math.round((viewedCount / accessibleTabs.length) * 100) : 0;

  const toggleSection = (section: Section) => {
    if (isSectionLocked(section)) return;
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(section.id)) next.delete(section.id);
      else next.add(section.id);
      return next;
    });
  };

  const selectTab = (sectionId: number, tabId: number) => {
    const section = course.sections.find((s) => s.id === sectionId);
    const tab = section?.tabs.find((t) => t.id === tabId);
    if (!section || !tab || isTabLocked(tab, section)) return;
    setSelectedSection(sectionId);
    setSelectedTab(tabId);
    setSidebarOpen(false);
    if (!openSections.has(sectionId)) {
      setOpenSections((prev) => new Set([...prev, sectionId]));
    }
  };

  const goToSearchResult = (r: {
    sectionId: number;
    tabId: number;
    paragraphIndex: number;
  }) => {
    pendingParagraphRef.current = r.paragraphIndex;
    setSearchOpen(false);
    setSidebarOpen(false);
    if (selectedSection === r.sectionId && selectedTab === r.tabId) {
      setSelectedParagraph(r.paragraphIndex);
      pendingParagraphRef.current = null;
    } else {
      selectTab(r.sectionId, r.tabId);
    }
  };

  const price = course.price || 0;
  const showBuy = price > 0;
  const durationLabel = formatAccessDuration(course.accessDurationDays || 60);
  const accessUntilLabel = course.accessExpiresAt
    ? new Date(course.accessExpiresAt).toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  const buyBox = showBuy ? (
    <div className="course-buy-box">
      <div className="course-buy-price">{formatRub(price)}</div>
      <div className="course-buy-meta">
        {fullAccess ? "Продлить пакет всех модулей" : "Пакет всех модулей курса"} · {durationLabel}
        {isAdmin && fullAccess ? " · тест (вы админ)" : ""}
      </div>
      <BuyButton
        courseId={course.id}
        price={price}
        itemTitle={course.title}
        label={fullAccess ? `Продлить пакет · ${formatRub(price)}` : undefined}
        style={{ width: "100%" }}
        onSuccess={reloadCourse}
      />
      <div className="course-buy-note">
        {fullAccess
          ? "Срок продлевается от текущей даты окончания · баллы или Telegram"
          : "Покупка через Telegram · при наличии баллов можно оплатить ими или запросить скидку"}
      </div>
    </div>
  ) : null;

  return (
    <div className={`app${sidebarOpen ? " menu-open" : ""}${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <button className="hamburger" onClick={() => setSidebarOpen(true)} aria-label="Открыть меню">
        <MenuIcon size={20} color="#1e293b" />
      </button>
      <div className={`overlay${sidebarOpen ? " show" : ""}`} onClick={() => setSidebarOpen(false)} />

      <button
        className="sidebar-toggle"
        onClick={() => setSidebarCollapsed((v) => !v)}
        title={sidebarCollapsed ? "Развернуть меню" : "Свернуть меню"}
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {sidebarCollapsed
            ? <><polyline points="9 18 15 12 9 6"/></>
            : <><polyline points="15 18 9 12 15 6"/></>
          }
        </svg>
      </button>

      <aside className={`sidebar${sidebarOpen ? " open" : ""}${sidebarCollapsed ? " collapsed" : ""}`} id="sidebar">
        <div className="sidebar-header">
          <div className="title-group">
            <a onClick={() => navigate("/catalog")} style={{ fontSize: 12, fontWeight: 700, color: "#2563eb", cursor: "pointer", marginBottom: 4, display: "inline-flex", alignItems: "center", gap: 8 }}>
              <BrandMark size={24} />
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
                mashavmede.ru
              </span>
            </a>
            <h1>{course.title}</h1>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Закрыть меню"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <a className="btn-masha" href="https://t.me/pomogator_pimu" target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <TelegramIcon size={16} color="#2563eb" />
          Маша в меде
        </a>

        {!user && (
          <div
            style={{
              margin: "0 0 12px",
              padding: "10px 12px",
              borderRadius: 12,
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              fontSize: 12,
              color: "#1e3a8a",
              lineHeight: 1.45,
            }}
          >
            Первая тема каждого модуля открыта без регистрации.{" "}
            <a href="/login" style={{ color: "#2563eb", fontWeight: 700 }}>
              Войти
            </a>
            {" · "}
            <a href="/register" style={{ color: "#2563eb", fontWeight: 700 }}>
              Регистрация
            </a>
          </div>
        )}

        <div className="course-search" style={{ marginBottom: 12, position: "relative" }}>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            placeholder="Поиск по курсу…"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
            size="middle"
            style={{ borderRadius: 10 }}
          />
          {searchOpen && searchQuery.trim().length >= 2 && (
            <div className="course-search-results">
              {searchLoading ? (
                <div className="course-search-empty">Поиск…</div>
              ) : searchResults.length === 0 ? (
                <div className="course-search-empty">Ничего не найдено</div>
              ) : (
                searchResults.map((r, i) => (
                  <button
                    key={`${r.tabId}-${r.paragraphIndex}-${i}`}
                    type="button"
                    className="course-search-item"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => goToSearchResult(r)}
                  >
                    <div className="course-search-path">
                      {r.sectionTitle} · {r.tabTitle}
                      {r.paragraphTitle ? ` · ${r.paragraphTitle}` : ""}
                    </div>
                    <div className="course-search-snippet">{r.snippet}</div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div style={{ marginBottom: 12, padding: "0 4px" }}>
          {progress && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#64748b", marginBottom: 4 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <BarChartIcon size={14} color="#64748b" />
                  Прогресс: {viewedCount}/{accessibleTabs.length}
                </span>
                <span>{progressPercent}%</span>
              </div>
              <div className="progress-bar-bg">
                <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }} />
              </div>
            </>
          )}
          {!fullAccess && (
            <div style={{ fontSize: 11, color: "#94a3b8", marginTop: progress ? 6 : 0, lineHeight: 1.4 }}>
              В каждом модуле бесплатна первая тема
              {!user ? " — без регистрации." : "."}
              {price > 0
                ? ` Пакет всех модулей — ${formatRub(price)} на ${durationLabel}.`
                : " Остальные темы откроются после покупки модуля или пакета."}
            </div>
          )}
          {fullAccess && !isAdmin && accessUntilLabel && (
            <div
              style={{
                fontSize: 12,
                color: "#166534",
                marginTop: 8,
                padding: "8px 10px",
                borderRadius: 10,
                background: "#ecfdf5",
                border: "1px solid #bbf7d0",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              Доступ на {durationLabel} до {accessUntilLabel}
              <span className="badge-new">Новое</span>
            </div>
          )}
        </div>

        {buyBox}

        <div className="accordion">
          {course.sections.map((section) => {
            const sectionLocked = isSectionLocked(section);
            const sectionFullyOpen = fullAccess || !!section.hasAccess;
            const isOpen = !sectionLocked && openSections.has(section.id);
            const modulePrice = section.price || 0;
            const showModuleBuy = modulePrice > 0;
            const sectionUntil = section.accessExpiresAt
              ? new Date(section.accessExpiresAt).toLocaleDateString("ru-RU")
              : null;
            return (
              <div key={section.id} className="accordion-section" style={sectionLocked ? { opacity: 0.72 } : undefined}>
                <button
                  className={`accordion-header${isOpen ? " open" : ""}`}
                  onClick={() => toggleSection(section)}
                  style={sectionLocked ? { cursor: "default" } : undefined}
                  title={sectionLocked ? "Модуль пока недоступен" : undefined}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flex: 1, textAlign: "left" }}>
                    {sectionLocked && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    )}
                    {section.title}
                    {showModuleBuy && !sectionFullyOpen && (
                      <span style={{ fontSize: 11, color: "#2563eb", fontWeight: 600 }}>{formatRub(modulePrice)}</span>
                    )}
                  </span>
                  <span className="arrow"><ChevronIcon size={14} color="#64748b" /></span>
                </button>
                {sectionLocked && showModuleBuy && (
                  <div style={{ padding: "0 10px 10px" }}>
                    <BuyButton
                      sectionId={section.id}
                      courseId={course.id}
                      price={modulePrice}
                      itemTitle={section.title}
                      style={{ fontSize: 12, padding: "8px 10px" }}
                      onSuccess={reloadCourse}
                    />
                  </div>
                )}
                <div className={`accordion-body${isOpen ? " open" : ""}`}>
                  {section.tabs.map((tab) => {
                    const isActive = tab.id === selectedTab;
                    const tabLocked = isTabLocked(tab, section);
                    return (
                      <button
                        key={tab.id}
                        className={`menu-item${isActive ? " active" : ""}`}
                        onClick={() => selectTab(section.id, tab.id)}
                        disabled={tabLocked}
                        title={tabLocked ? (user ? "Тема пока недоступна" : "Войдите или купите доступ") : undefined}
                        style={tabLocked ? { opacity: 0.55 } : undefined}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          {tabLocked && (
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            </svg>
                          )}
                          {tab.title}
                          {tab.isFreePreview && !sectionFullyOpen && (
                            <span
                              style={{
                                fontSize: 10,
                                color: "#166534",
                                fontWeight: 700,
                                background: "#dcfce7",
                                borderRadius: 999,
                                padding: "1px 7px",
                              }}
                            >
                              Бесплатно
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                  {showModuleBuy && !sectionLocked && (
                    <div style={{ padding: "8px 10px 4px" }}>
                      {sectionFullyOpen && sectionUntil && (
                        <div style={{ fontSize: 11, color: "#64748b", marginBottom: 6 }}>
                          Доступ до {sectionUntil}
                        </div>
                      )}
                      <BuyButton
                        sectionId={section.id}
                        courseId={course.id}
                        price={modulePrice}
                        itemTitle={section.title}
                        label={
                          sectionFullyOpen
                            ? `Продлить · ${formatRub(modulePrice)}`
                            : undefined
                        }
                        style={{ fontSize: 12, padding: "8px 10px", width: "100%", boxSizing: "border-box" }}
                        onSuccess={reloadCourse}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      <main className="main main-course" id="mainContent">
        <div className="tabs-container">
          {showBuy && (
            <div className="course-buy-banner">
              <div>
                <strong>{formatRub(price)}</strong>
                <span>
                  {fullAccess
                    ? ` — продлить пакет всех модулей на ${durationLabel}.`
                    : ` — пакет всех модулей на ${durationLabel}.`}
                </span>
              </div>
              <BuyButton
                courseId={course.id}
                price={price}
                itemTitle={course.title}
                label={fullAccess ? `Продлить пакет · ${formatRub(price)}` : undefined}
                onSuccess={reloadCourse}
              />
            </div>
          )}
          {contentLoading ? (
            <div style={{ textAlign: "center", padding: "60px 0" }}><Spin /></div>
          ) : tabContent.length === 0 ? (
            <div className="empty-state">Выберите тему в боковой панели</div>
          ) : (
            <>
              {tabContent.length > 1 && (
                <div className="tabs-header">
                  {tabContent.map((item, index) => {
                    const label = item.title || `Параграф ${index + 1}`;
                    const interactive = isInteractiveTab(label);
                    return (
                      <button
                        key={index}
                        className={`tab-btn${index === selectedParagraph ? " active" : ""}${interactive ? " interactive-tab" : ""}`}
                        onClick={() => setSelectedParagraph(index)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="tab-content">
                {tabContent[selectedParagraph] ? (
                  <ContentRenderer
                    item={tabContent[selectedParagraph]}
                    onComplete={() => { if (course?.id) refreshProgress(course.id); }}
                  />
                ) : (
                  <ContentRenderer
                    item={tabContent[0]}
                    onComplete={() => { if (course?.id) refreshProgress(course.id); }}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
