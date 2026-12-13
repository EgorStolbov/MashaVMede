import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Empty, Spin, message } from "antd";
import { coursesAPI, progressAPI } from "../api";
import { useAuthStore } from "../store/auth";
import { formatRub, formatYearSessionPrice, sessionPriceFromYear } from "../lib/pricing";
import { STUDY_YEAR_OPTIONS, studyYearLabel } from "../lib/studyYears";
import { LEGAL } from "../lib/legal";
import { BrandMark } from "../components/BrandMark";
import {
  ParasitologyIcon, HistoryIcon, LatinIcon, ChemistryIcon,
  BiologyIcon, TelegramIcon, BookOpenIcon, ArrowRightIcon,
  StethoscopeIcon, CheckIcon,
} from "../components/Icons";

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

interface Course {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  subject: string;
  studyYear: number;
  price?: number;
  modulePriceMin?: number;
  modulePriceSum?: number;
  accessDurationDays?: number;
  imageUrl: string | null;
  isPublished?: boolean;
  _count?: { sections: number };
  hasAccess?: boolean;
  expiresAt?: string | null;
  grantedAt?: string;
  fullAccess?: boolean;
  partialAccess?: boolean;
  accessExpiresAt?: string | null;
}

type ViewMode = "subjects" | "courses";

function NewBadge() {
  return <span className="badge-new">Новое</span>;
}

function moduleWord(n: number) {
  if (n === 1) return "МОДУЛЬ";
  if (n >= 2 && n <= 4) return "МОДУЛЯ";
  return "МОДУЛЕЙ";
}

/** e.g. «14 декабря 2026 года» */
function formatAccessUntilFull(iso: string | null | undefined) {
  if (!iso) return null;
  try {
    const d = new Date(iso).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return d.endsWith("года") ? d : `${d} года`;
  } catch {
    return null;
  }
}

function fullAccessLabel(iso: string | null | undefined) {
  const until = formatAccessUntilFull(iso);
  return until ? `Полный доступ — до ${until}` : "Полный доступ";
}

export default function Catalog() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<Record<string, SubjectInfo>>({});
  const [studyYear, setStudyYear] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>("subjects");
  const [loading, setLoading] = useState(true);
  const [myProgress, setMyProgress] = useState<Record<number, any>>({});
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "ADMIN";
  const hasToken = !!localStorage.getItem("pomogator:token");

  useEffect(() => {
    const load = async () => {
      try {
        const [listed, subjectsRes] = await Promise.all([
          coursesAPI.list(),
          coursesAPI.subjects().catch(() => ({ data: [] as SubjectInfo[] })),
        ]);
        const list = listed.data as Course[];
        setCourses(list);
        const map: Record<string, SubjectInfo> = {};
        (subjectsRes.data as SubjectInfo[]).forEach((s) => {
          map[s.slug] = s;
        });
        setSubjects(map);

        const yearsWithMaterials = [...new Set(list.map((c) => c.studyYear || 1))].sort((a, b) => a - b);
        if (yearsWithMaterials.length && !yearsWithMaterials.includes(1)) {
          setStudyYear(yearsWithMaterials[0]);
        }
      } catch {
        setCourses([]);
      } finally {
        setLoading(false);
      }

      if (hasToken) {
        progressAPI.getMyProgress()
          .then((res) => {
            const map: Record<number, any> = {};
            res.data.forEach((p: any) => { map[p.courseId] = p; });
            setMyProgress(map);
          })
          .catch(() => {});
      }
    };
    load();
  }, [hasToken]);

  const yearTabs = useMemo(() => {
    const maxFromData = courses.reduce((m, c) => Math.max(m, c.studyYear || 1), 1);
    const maxYear = Math.max(maxFromData, 2);
    return STUDY_YEAR_OPTIONS.filter((o) => o.value <= maxYear);
  }, [courses]);

  const filtered = useMemo(
    () => courses.filter((c) => (c.studyYear || 1) === studyYear),
    [courses, studyYear]
  );

  const subjectCards = useMemo(() => {
    const bySlug = new Map<string, { slug: string; courses: Course[]; moduleCount: number }>();
    for (const course of filtered) {
      const existing = bySlug.get(course.subject);
      if (existing) {
        existing.courses.push(course);
        existing.moduleCount += course._count?.sections || 0;
      } else {
        bySlug.set(course.subject, {
          slug: course.subject,
          courses: [course],
          moduleCount: course._count?.sections || 0,
        });
      }
    }
    return Array.from(bySlug.values());
  }, [filtered]);

  if (loading) {
    return (
      <div style={{ textAlign: "center", paddingTop: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (courses.length === 0) {
    return <Empty description="Материалы пока не добавлены" style={{ marginTop: 100 }} />;
  }

  const openCourse = (course: Course) => {
    if (!course.isPublished) {
      message.info("Раздел ещё готовится");
      return;
    }
    navigate(`/course/${course.slug}`);
  };

  const openSubject = (slug: string) => {
    navigate(`/catalog/subject/${slug}?year=${studyYear}`);
  };

  return (
    <div className="shell" style={{ width: "100%", padding: "22px 0 46px" }}>
      <header className="topbar">
        <a className="brand" onClick={() => navigate("/")} style={{ cursor: "pointer" }}>
          <BrandMark size={42} />
          <span className="brand-name">mashavmede<span>.ru</span></span>
        </a>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <a className="btn btn-secondary" href="https://t.me/pomogator_pimu" target="_blank" rel="noopener noreferrer" style={{ minHeight: 42, padding: "0 16px", fontSize: 14, borderRadius: 12, display: "inline-flex", alignItems: "center", gap: 6 }}>
            <TelegramIcon size={16} color="#2563eb" />
            Маша в меде
          </a>
          {!user && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate("/login")}
              style={{ minHeight: 42, padding: "0 16px", fontSize: 14, borderRadius: 12 }}
            >
              Войти
            </button>
          )}
        </div>
      </header>

      <section className="hero">
        <div className="eyebrow">
          <StethoscopeIcon size={16} color="#2563eb" />
          Для студентов медвуза
        </div>
        <h1>Учиться проще, когда всё <span>в одном месте.</span></h1>
        <p className="hero-text">
          Конспекты, таблицы, тренажёры и интерактивные материалы по годам обучения.
          Выбери предмет и модуль или открой курс пакетом. В каждом модуле первая тема бесплатна
          {!user ? " — без регистрации." : "."}
        </p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="#subjects">
            <BookOpenIcon size={16} color="#fff" />
            Выбрать материалы
          </a>
          <a className="btn btn-secondary" href="https://t.me/pomogator_pimu" target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <TelegramIcon size={16} color="#2563eb" />
            Telegram «Маша в меде»
          </a>
        </div>
        <div className="hero-checks">
          <span className="hero-check">
            <CheckIcon size={18} color="#166534" />
            Первая тема каждого модуля бесплатно
          </span>
          <span className="hero-check">
            <CheckIcon size={18} color="#166534" />
            Доступ на год или на время сессии
          </span>
          <span className="hero-check">
            <CheckIcon size={18} color="#166534" />
            Возврат, если не подошло
          </span>
        </div>
      </section>

      <div className="section-head" id="subjects">
        <h2>Материалы</h2>
        <p>Сначала выбери курс обучения в вузе, затем предмет или раздел.</p>
      </div>

      <div className="year-tabs" role="tablist" aria-label="Курс обучения в вузе">
        {yearTabs.map((opt) => {
          const count = courses.filter((c) => (c.studyYear || 1) === opt.value).length;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={studyYear === opt.value}
              className={`year-tab${studyYear === opt.value ? " active" : ""}`}
              onClick={() => setStudyYear(opt.value)}
            >
              {opt.label}
              <span className="year-tab-count">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="view-tabs" role="tablist" aria-label="Режим каталога">
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === "subjects"}
          className={`view-tab${viewMode === "subjects" ? " active" : ""}`}
          onClick={() => setViewMode("subjects")}
        >
          По предметам
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === "courses"}
          className={`view-tab${viewMode === "courses" ? " active" : ""}`}
          onClick={() => setViewMode("courses")}
        >
          По курсам
        </button>
      </div>

      {filtered.length === 0 ? (
        <Empty
          description={`Пока нет материалов для «${studyYearLabel(studyYear)}»`}
          style={{ margin: "48px 0" }}
        />
      ) : viewMode === "subjects" ? (
        <section className="subjects">
          {subjectCards.map((card) => {
            const subject = subjects[card.slug];
            const icon = subjectIcons[card.slug] || <BookOpenIcon size={28} color="#2563eb" />;
            const name = subject?.name || card.courses[0]?.title || card.slug;
            const desc =
              (subject?.description && subject.description.trim()) ||
              "Модули и разделы предмета.";
            const published = card.courses.some((c) => c.isPublished);
            const comingSoon = !published;
            const moduleCount = card.moduleCount;
            const moduleLabel =
              moduleCount > 0
                ? `${moduleCount} ${moduleWord(moduleCount)}`
                : `${card.courses.length} ${card.courses.length === 1 ? "КУРС" : "КУРСА"}`;

            const fullOwned = card.courses.filter((c) => isAdmin || c.fullAccess);
            const partialOwned = card.courses.filter(
              (c) => !isAdmin && !c.fullAccess && c.partialAccess
            );
            const priced = card.courses.filter(
              (c) => (c.modulePriceMin || c.price || 0) > 0
            );
            const minPrice = priced.length
              ? Math.min(...priced.map((c) => c.modulePriceMin || c.price || 0))
              : 0;
            const priceLine = minPrice > 0 ? formatYearSessionPrice(minPrice) : "";
            const hasAnyAccess = fullOwned.length > 0 || partialOwned.length > 0;

            let accessMark: { text: string; ok: boolean } | null = null;
            if (fullOwned.length > 0) {
              // Prefer a dated full-access line when available.
              const withDate = fullOwned.find((c) => c.accessExpiresAt);
              accessMark = {
                text: fullAccessLabel(withDate?.accessExpiresAt ?? fullOwned[0].accessExpiresAt),
                ok: true,
              };
            } else if (partialOwned.length > 0) {
              accessMark = { text: "Частичный доступ", ok: false };
            }

            return (
              <a
                key={card.slug}
                className={`subject-card${comingSoon ? " disabled" : ""}`}
                onClick={() => {
                  if (comingSoon) {
                    message.info("Предмет ещё готовится");
                    return;
                  }
                  openSubject(card.slug);
                }}
                style={{ cursor: comingSoon ? "not-allowed" : "pointer", opacity: comingSoon ? 0.72 : 1 }}
              >
                <div className="subject-top">
                  <div className="subject-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</div>
                  <span className={`status${comingSoon ? " soon" : ""}`}>
                    {comingSoon ? "Готовится" : moduleLabel}
                  </span>
                </div>
                <h3>{name}</h3>
                <p>{desc}</p>
                {accessMark && (
                  <div className={`access-mark ${accessMark.ok ? "access-mark-ok" : "access-mark-warn"}`}>
                    {accessMark.text}
                    <NewBadge />
                  </div>
                )}
                {!comingSoon && priceLine && !hasAnyAccess && (
                  <div className="subject-price-line">
                    {priceLine}
                    <NewBadge />
                  </div>
                )}
                {hasAnyAccess && minPrice > 0 && (
                  <div className="subject-price-line muted">
                    Продлить: от {formatRub(sessionPriceFromYear(minPrice))} на 2 месяца
                  </div>
                )}
                <span className="open-label">
                  {comingSoon
                    ? "Скоро появится"
                    : <>Открыть модули <ArrowRightIcon size={14} color="#2563eb" /></>}
                </span>
              </a>
            );
          })}
        </section>
      ) : (
        <section className="subjects">
          {filtered.map((course) => {
            const subject = subjects[course.subject];
            const icon = subjectIcons[course.subject] || <BookOpenIcon size={28} color="#2563eb" />;
            const name = course.title || subject?.name;
            const desc =
              (course.description && course.description.trim()) ||
              subject?.description ||
              "Учебные материалы.";
            const prog = myProgress[course.id];
            const comingSoon = !course.isPublished;
            const fullAccess = isAdmin || !!course.fullAccess;
            const partialAccess = !fullAccess && !!course.partialAccess;
            const allowed = !comingSoon;
            const price = course.modulePriceMin || course.price || 0;
            const sectionCount = course._count?.sections || 0;
            const priceLine = price > 0 ? formatYearSessionPrice(price) : "";

            return (
              <a
                key={course.id}
                className={`subject-card${allowed ? "" : " disabled"}`}
                onClick={() => openCourse(course)}
                style={{ cursor: allowed ? "pointer" : "not-allowed", opacity: allowed ? 1 : 0.72 }}
              >
                <div className="subject-top">
                  <div className="subject-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</div>
                  <span className={`status${comingSoon ? " soon" : ""}`}>
                    {comingSoon
                      ? "Готовится"
                      : sectionCount > 0
                        ? `${sectionCount} ${moduleWord(sectionCount)}`
                        : "КУРС"}
                  </span>
                </div>
                <h3>{name}</h3>
                <p>{desc}</p>
                {fullAccess && (
                  <div className="access-mark access-mark-ok">
                    {fullAccessLabel(course.accessExpiresAt)}
                    <NewBadge />
                  </div>
                )}
                {partialAccess && (
                  <div className="access-mark access-mark-warn">
                    Частичный доступ
                    <NewBadge />
                  </div>
                )}
                {!comingSoon && !fullAccess && !partialAccess && priceLine && (
                  <div className="subject-price-line">
                    {priceLine}
                    <NewBadge />
                  </div>
                )}
                <span className="open-label">
                  {comingSoon
                    ? "Раздел скоро появится"
                    : <>Открыть модули <ArrowRightIcon size={14} color="#2563eb" /></>}
                </span>
                {allowed && prog && (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#64748b", marginBottom: 4 }}>
                      <span>Просмотрено: {prog.viewedTabs}/{prog.totalTabs}</span>
                      <span>{prog.totalTabs > 0 ? Math.round((prog.viewedTabs / prog.totalTabs) * 100) : 0}%</span>
                    </div>
                    <div className="progress-bar-bg">
                      <div className="progress-bar-fill" style={{ width: `${prog.totalTabs > 0 ? (prog.viewedTabs / prog.totalTabs) * 100 : 0}%` }} />
                    </div>
                  </div>
                )}
              </a>
            );
          })}
        </section>
      )}

      <section className="howto-section">
        <h2 className="howto-title">
          Как всё устроено
          <NewBadge />
        </h2>
        <div className="howto-grid">
          <div className="howto-card">
            <div className="howto-card-title">Срок доступа</div>
            <div className="howto-card-text">
              На год: 12 месяцев с момента оплаты.
              <br />
              На время сессии: 2 месяца, на 30% дешевле года. Продлить пропуск на 2 месяца можно за
              30% его цены.
            </div>
          </div>
          <div className="howto-card">
            <div className="howto-card-title">Оплата</div>
            <div className="howto-card-text">
              Через Telegram: напиши @mritiq название модуля, срок и имя пользователя на сайте.
              Доступ откроется до 24 часов. Сначала нужно войти или зарегистрироваться.
            </div>
          </div>
          <div className="howto-card">
            <div className="howto-card-title">Возврат</div>
            <div className="howto-card-text">
              Если не подошло — возврат в любой момент, за неиспользуемый срок, без скрытых
              удержаний. Деньги вернутся в течение 7 дней по п. 10 оферты.
            </div>
          </div>
          <div className="howto-card">
            <div className="howto-card-title">Баллы</div>
            <div className="howto-card-text">
              1 балл = 1 ₽. Получи 200 баллов, когда друг назовёт твой код при покупке.
              Баллами можно оплатить часть суммы или весь модуль на сайте.
            </div>
          </div>
          <div className="howto-card">
            <div className="howto-card-title">Автор</div>
            <div className="howto-card-text">
              Я Маша, студентка 5 курса ПИМУ. Сайт делаю одна, каждую тему сверяю с экзаменационными
              вопросами. 200+ человек готовились по моим материалам.
            </div>
          </div>
        </div>
        <p className="howto-offer-note">
          Подробности — в{" "}
          <a href={LEGAL.offerPath} target="_blank" rel="noopener noreferrer">
            публичной оферте
          </a>
          .
        </p>
      </section>
    </div>
  );
}
