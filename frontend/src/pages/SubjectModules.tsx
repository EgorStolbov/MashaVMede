import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Empty, Spin, message } from "antd";
import { coursesAPI } from "../api";
import { BrandMark } from "../components/BrandMark";
import {
  ParasitologyIcon, HistoryIcon, LatinIcon, ChemistryIcon,
  BiologyIcon, BookOpenIcon, ArrowRightIcon, TelegramIcon,
} from "../components/Icons";
import { formatRub, packagePriceFromModulesSum, sessionPriceFromYear } from "../lib/pricing";
import BuyButton from "../components/BuyButton";
import { studyYearLabel } from "../lib/studyYears";

const subjectIcons: Record<string, React.ReactNode> = {
  parasitology: <ParasitologyIcon size={28} color="#2563eb" />,
  history: <HistoryIcon size={28} color="#2563eb" />,
  latin: <LatinIcon size={28} color="#2563eb" />,
  chemistry: <ChemistryIcon size={28} color="#2563eb" />,
  biology: <BiologyIcon size={28} color="#2563eb" />,
};

interface SubjectInfo {
  slug: string;
  name: string;
  description: string | null;
}

interface ModuleItem {
  id: number;
  title: string;
  sortOrder: number;
  price: number;
  tabCount: number;
  isFirstFree: boolean;
  hasFreePreview?: boolean;
  freeTabId?: number | null;
  hasAccess: boolean;
  fullCourseAccess: boolean;
  accessExpiresAt?: string | null;
  course: {
    id: number;
    slug: string;
    title: string;
    studyYear: number;
    price: number;
    accessDurationDays: number;
    isPublished: boolean;
    moduleCount?: number;
  };
}

type DurationKind = "year" | "session";

function openModuleUrl(courseSlug: string, mod: ModuleItem) {
  const qs = new URLSearchParams();
  qs.set("sectionId", String(mod.id));
  if (mod.freeTabId) qs.set("tabId", String(mod.freeTabId));
  return `/course/${courseSlug}?${qs.toString()}`;
}

function formatAccessUntil(iso: string | null | undefined) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return null;
  }
}

function DurationPicker({
  yearPrice,
  value,
  onChange,
}: {
  yearPrice: number;
  value: DurationKind;
  onChange: (v: DurationKind) => void;
}) {
  const session = sessionPriceFromYear(yearPrice);
  return (
    <div className="duration-picker" role="radiogroup" aria-label="Срок доступа">
      <button
        type="button"
        role="radio"
        aria-checked={value === "session"}
        className={`duration-option${value === "session" ? " active" : ""}`}
        onClick={() => onChange("session")}
      >
        <div>
          <div className="duration-option-label">На время сессии</div>
          <div className="duration-option-meta">2 месяца · на 30% дешевле года</div>
        </div>
        <div className="duration-option-price">{formatRub(session)}</div>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={value === "year"}
        className={`duration-option${value === "year" ? " active" : ""}`}
        onClick={() => onChange("year")}
      >
        <div>
          <div className="duration-option-label">На год</div>
          <div className="duration-option-meta">12 месяцев с момента оплаты</div>
        </div>
        <div className="duration-option-price">{formatRub(yearPrice)}</div>
      </button>
    </div>
  );
}

function priceForDuration(yearPrice: number, kind: DurationKind) {
  return kind === "year" ? yearPrice : sessionPriceFromYear(yearPrice);
}

function durationLabel(kind: DurationKind) {
  return kind === "year" ? "на год (12 месяцев)" : "на время сессии (2 месяца)";
}

export default function SubjectModules() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const yearParam = parseInt(searchParams.get("year") || "", 10);
  const studyYear = Number.isFinite(yearParam) ? yearParam : undefined;

  const [subject, setSubject] = useState<SubjectInfo | null>(null);
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [packDuration, setPackDuration] = useState<Record<number, DurationKind>>({});
  const [modDuration, setModDuration] = useState<Record<number, DurationKind>>({});

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const res = await coursesAPI.subjectModules(slug, studyYear);
      setSubject(res.data.subject);
      setModules(res.data.modules || []);
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось загрузить модули");
      setSubject(null);
      setModules([]);
    } finally {
      setLoading(false);
    }
  }, [slug, studyYear]);

  useEffect(() => {
    load();
  }, [load]);

  const paidFlag = searchParams.get("paid");
  useEffect(() => {
    if (paidFlag !== "1") return;
    const next = new URLSearchParams(searchParams);
    next.delete("paid");
    next.delete("sectionId");
    setSearchParams(next, { replace: true });
    message.info("Покупка оформляется через Telegram");
  }, [paidFlag, searchParams, setSearchParams]);

  const grouped = useMemo(() => {
    const map = new Map<number, { course: ModuleItem["course"]; modules: ModuleItem[] }>();
    for (const mod of modules) {
      const existing = map.get(mod.course.id);
      if (existing) existing.modules.push(mod);
      else map.set(mod.course.id, { course: mod.course, modules: [mod] });
    }
    return Array.from(map.values());
  }, [modules]);

  const totalTabs = useMemo(
    () => modules.reduce((sum, m) => sum + (m.tabCount || 0), 0),
    [modules]
  );

  if (loading) {
    return (
      <div style={{ textAlign: "center", paddingTop: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!subject) {
    return <Empty description="Предмет не найден" style={{ marginTop: 100 }} />;
  }

  const icon = subjectIcons[subject.slug] || <BookOpenIcon size={28} color="#2563eb" />;
  return (
    <div className="shell" style={{ width: "100%", padding: "22px 0 46px" }}>
      <header className="topbar">
        <a className="brand" onClick={() => navigate("/catalog")} style={{ cursor: "pointer" }}>
          <BrandMark size={42} />
          <span className="brand-name">mashavmede<span>.ru</span></span>
        </a>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <a className="btn btn-secondary" href="https://t.me/pomogator_pimu" target="_blank" rel="noopener noreferrer" style={{ minHeight: 42, padding: "0 16px", fontSize: 14, borderRadius: 12, display: "inline-flex", alignItems: "center", gap: 6 }}>
            <TelegramIcon size={16} color="#2563eb" />
            Маша в меде
          </a>
        </div>
      </header>

      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => navigate("/catalog")}
        style={{ marginBottom: 18, minHeight: 40, padding: "0 14px", fontSize: 13, borderRadius: 10 }}
      >
        ← Все предметы и цены
      </button>

      <section className="subject-modules-hero">
        <div className="subject-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 56, height: 56, borderRadius: 16, background: "#eff6ff", marginBottom: 14 }}>
          {icon}
        </div>
        <h1 style={{ margin: "0 0 8px", fontSize: 28, color: "#1e3a8a", lineHeight: 1.2 }}>
          {subject.name}
        </h1>
        <p style={{ margin: 0, color: "#64748b", maxWidth: 640 }}>
          {modules.length}{" "}
          {modules.length === 1 ? "модуль" : modules.length < 5 ? "модуля" : "модулей"}
          {totalTabs > 0 ? `, ${totalTabs} тем` : ""}
          {studyYear != null ? ` · ${studyYearLabel(studyYear)}` : ""}.{" "}
          {subject.description ||
            "Теория и интерактив. Первая тема каждого модуля открыта без регистрации."}
        </p>
      </section>

      {grouped.length === 0 ? (
        <Empty description="Модули пока не добавлены" style={{ margin: "48px 0" }} />
      ) : (
        grouped.map(({ course, modules: courseModules }) => {
          const allAccess = courseModules.every((m) => m.hasAccess || m.fullCourseAccess);
          const moduleCount = course.moduleCount || courseModules.length;
          const packKind = packDuration[course.id] || "year";
          const modulesSum = courseModules.reduce((sum, m) => sum + (m.price || 0), 0);
          const packYearPrice =
            modulesSum > 0 ? packagePriceFromModulesSum(modulesSum) : course.price || 0;
          const packPrice = priceForDuration(packYearPrice, packKind);
          return (
            <section key={course.id} className="module-course-block" style={{ marginTop: 28 }}>
              <div className="section-head" style={{ marginBottom: 14 }}>
                <h2 style={{ fontSize: 20 }}>{course.title}</h2>
                <p style={{ margin: "4px 0 0" }}>
                  {moduleCount} {moduleCount === 1 ? "модуль" : moduleCount < 5 ? "модуля" : "модулей"}
                  {" · "}
                  {studyYearLabel(course.studyYear)}
                  {" · первая тема каждого модуля бесплатна"}
                </p>
              </div>

              {packYearPrice > 0 && (
                <div className="pack-buy-card" style={{ marginBottom: 16 }}>
                  <div className="pack-buy-card-label">
                    {allAccess
                      ? "Продлить пакет модулей"
                      : moduleCount > 1
                        ? `${moduleCount === 2 ? "Два" : moduleCount === 3 ? "Три" : moduleCount} модуля дешевле на 10%`
                        : "Пакет модулей"}
                    <span className="badge-new">Новое</span>
                  </div>
                  <DurationPicker
                    yearPrice={packYearPrice}
                    value={packKind}
                    onChange={(v) => setPackDuration((prev) => ({ ...prev, [course.id]: v }))}
                  />
                  <div className="pack-buy-card-row">
                    <div>
                      <div className="pack-buy-card-price">{formatRub(packPrice)}</div>
                      <div className="pack-buy-card-meta">
                        Все {moduleCount}{" "}
                        {moduleCount === 1 ? "модуль" : moduleCount < 5 ? "модуля" : "модулей"} ·{" "}
                        {durationLabel(packKind)}
                        {allAccess ? " · срок продлевается от текущей даты окончания" : ""}
                      </div>
                    </div>
                    <BuyButton
                      courseId={course.id}
                      price={packPrice}
                      itemTitle={course.title}
                      durationLabel={durationLabel(packKind)}
                      label={
                        allAccess
                          ? `Продлить пакет · ${formatRub(packPrice)}`
                          : `Купить пакет в Telegram · ${formatRub(packPrice)}`
                      }
                      className="course-buy-btn pack-buy-btn"
                      onSuccess={load}
                    />
                  </div>
                </div>
              )}

              <h3 style={{ fontSize: 16, margin: "8px 0 12px", color: "#334155" }}>
                Или выбери один модуль
              </h3>

              <div className="module-list">
                {courseModules.map((mod) => {
                  const fullModule = mod.hasAccess || mod.fullCourseAccess;
                  const freePreview = !!(mod.hasFreePreview || mod.isFirstFree || mod.tabCount > 0);
                  const canOpen = fullModule || freePreview;
                  const canBuy = mod.price > 0;
                  const until = formatAccessUntil(mod.accessExpiresAt);
                  const kind = modDuration[mod.id] || "year";
                  const buyPrice = priceForDuration(mod.price, kind);
                  return (
                    <div
                      key={mod.id}
                      className={`module-card${!fullModule ? " locked" : ""}`}
                    >
                      <div className="module-card-main">
                        <div className="module-card-title">
                          <span className="module-unit-tag">Модуль</span>
                          <span>{mod.title}</span>
                          {fullModule ? (
                            <span className="module-badge open">
                              {until ? `Куплено · до ${until}` : "Открыт"}
                            </span>
                          ) : (
                            <span className="module-badge free">1 тема бесплатно</span>
                          )}
                        </div>
                        <div className="module-card-meta">
                          {mod.tabCount} тем
                          {!fullModule && mod.price > 0
                            ? ` · от ${formatRub(sessionPriceFromYear(mod.price))} на сессию · ${formatRub(mod.price)} на год`
                            : ""}
                        </div>
                        {canBuy && !fullModule && (
                          <DurationPicker
                            yearPrice={mod.price}
                            value={kind}
                            onChange={(v) => setModDuration((prev) => ({ ...prev, [mod.id]: v }))}
                          />
                        )}
                      </div>
                      <div className="module-card-actions">
                        {canBuy && (
                          <BuyButton
                            sectionId={mod.id}
                            courseId={course.id}
                            price={buyPrice}
                            itemTitle={mod.title}
                            durationLabel={durationLabel(kind)}
                            label={
                              fullModule
                                ? `Продлить · ${formatRub(buyPrice)}`
                                : `Купить · ${formatRub(buyPrice)}`
                            }
                            className="course-buy-btn module-buy-btn"
                            style={{ fontSize: 13, padding: "8px 12px" }}
                            onSuccess={load}
                          />
                        )}
                        {canOpen && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ minHeight: 40, padding: "0 14px", fontSize: 13, borderRadius: 10, display: "inline-flex", alignItems: "center", gap: 4 }}
                            onClick={() => {
                              if (fullModule) {
                                navigate(openModuleUrl(course.slug, mod));
                                return;
                              }
                              const qs = new URLSearchParams();
                              if (slug) qs.set("subject", slug);
                              if (studyYear != null) qs.set("year", String(studyYear));
                              navigate(
                                `/catalog/course/${course.slug}/module/${mod.id}?${qs.toString()}`
                              );
                            }}
                          >
                            {fullModule ? "Открыть темы" : "Смотреть модуль"}{" "}
                            <ArrowRightIcon size={14} color="#2563eb" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
