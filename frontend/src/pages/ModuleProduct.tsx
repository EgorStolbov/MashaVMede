import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Spin, Empty, message } from "antd";
import { coursesAPI } from "../api";
import { BrandMark } from "../components/BrandMark";
import { TelegramIcon, ArrowRightIcon } from "../components/Icons";
import BuyButton from "../components/BuyButton";
import { formatRub, sessionPriceFromYear } from "../lib/pricing";
import { studyYearLabel } from "../lib/studyYears";
import { LEGAL } from "../lib/legal";

type DurationKind = "year" | "session";

interface TabInfo {
  id: number;
  title: string;
  isFreePreview?: boolean;
  hasAccess?: boolean;
}

interface SectionInfo {
  id: number;
  title: string;
  price?: number;
  hasAccess?: boolean;
  accessExpiresAt?: string | null;
  freeTabId?: number | null;
  tabs: TabInfo[];
}

interface CourseInfo {
  id: number;
  slug: string;
  title: string;
  subject: string;
  studyYear: number;
  price: number;
  accessDurationDays: number;
  sections: SectionInfo[];
  fullAccess?: boolean;
}

function priceFor(yearPrice: number, kind: DurationKind) {
  return kind === "year" ? yearPrice : sessionPriceFromYear(yearPrice);
}

function durationText(kind: DurationKind) {
  return kind === "year" ? "на год (12 месяцев)" : "на время сессии (2 месяца)";
}

export default function ModuleProduct() {
  const { slug, sectionId: sectionIdParam } = useParams<{ slug: string; sectionId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const subjectSlug = searchParams.get("subject") || "";
  const year = searchParams.get("year") || "";

  const [course, setCourse] = useState<CourseInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [duration, setDuration] = useState<DurationKind>("year");

  const sectionId = parseInt(sectionIdParam || "", 10);

  useEffect(() => {
    if (!slug || !Number.isFinite(sectionId)) return;
    setLoading(true);
    coursesAPI
      .get(slug)
      .then((res) => setCourse(res.data))
      .catch((err: any) => {
        message.error(err.response?.data?.error || "Модуль не найден");
        setCourse(null);
      })
      .finally(() => setLoading(false));
  }, [slug, sectionId]);

  const section = useMemo(
    () => course?.sections?.find((s) => s.id === sectionId) || null,
    [course, sectionId]
  );

  const backUrl = subjectSlug
    ? `/catalog/subject/${subjectSlug}${year ? `?year=${year}` : ""}`
    : "/catalog";

  if (loading) {
    return (
      <div style={{ textAlign: "center", paddingTop: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!course || !section) {
    return <Empty description="Модуль не найден" style={{ marginTop: 100 }} />;
  }

  const yearPrice = section.price || 0;
  const buyPrice = priceFor(yearPrice, duration);
  const fullModule = !!(course.fullAccess || section.hasAccess);
  const freeTabId = section.freeTabId || section.tabs.find((t) => t.isFreePreview)?.id;
  const openUrl = `/course/${course.slug}?sectionId=${section.id}${
    freeTabId ? `&tabId=${freeTabId}` : ""
  }`;

  return (
    <div className="shell" style={{ width: "100%", padding: "22px 0 46px" }}>
      <header className="topbar">
        <a className="brand" onClick={() => navigate("/catalog")} style={{ cursor: "pointer" }}>
          <BrandMark size={42} />
          <span className="brand-name">mashavmede<span>.ru</span></span>
        </a>
        <a
          className="btn btn-secondary"
          href="https://t.me/pomogator_pimu"
          target="_blank"
          rel="noopener noreferrer"
          style={{ minHeight: 42, padding: "0 16px", fontSize: 14, borderRadius: 12, display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          <TelegramIcon size={16} color="#2563eb" />
          Маша в меде
        </a>
      </header>

      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => navigate(backUrl)}
        style={{ marginBottom: 18, minHeight: 40, padding: "0 14px", fontSize: 13, borderRadius: 10 }}
      >
        ← Все предметы и цены
      </button>

      <div className="module-product-eyebrow">
        {studyYearLabel(course.studyYear)} · {course.title}
      </div>
      <h1 style={{ margin: "0 0 8px", fontSize: 30, color: "#1e3a8a", lineHeight: 1.2 }}>
        {section.title}
      </h1>
      <p style={{ margin: "0 0 24px", color: "#64748b", maxWidth: 640 }}>
        {section.tabs.length} тем: теория и интерактив. Первая тема открыта без регистрации.
      </p>

      <div className="module-product-grid">
        <section className="profile-card">
          <div className="profile-card-label">Что входит в модуль</div>
          <ol className="module-topic-list">
            {section.tabs.map((tab, i) => (
              <li key={tab.id}>
                <span>{tab.title || `Тема ${i + 1}`}</span>
                {tab.isFreePreview && !fullModule && (
                  <span className="module-badge free">Бесплатно</span>
                )}
              </li>
            ))}
          </ol>
          <p className="profile-card-text" style={{ marginBottom: 0 }}>
            В каждой теме: теория и интерактивные тренажёры. Материалы можно открывать с любого из
            пяти устройств.
          </p>
        </section>

        <section className="profile-card module-product-buy">
          <div className="profile-card-label">
            Выбери срок доступа
            <span className="badge-new">Новое</span>
          </div>
          {yearPrice > 0 ? (
            <>
              <div className="duration-picker">
                <button
                  type="button"
                  className={`duration-option${duration === "session" ? " active" : ""}`}
                  onClick={() => setDuration("session")}
                >
                  <div>
                    <div className="duration-option-label">На время сессии</div>
                    <div className="duration-option-meta">2 месяца · на 30% дешевле года</div>
                  </div>
                  <div className="duration-option-price">
                    {formatRub(sessionPriceFromYear(yearPrice))}
                  </div>
                </button>
                <button
                  type="button"
                  className={`duration-option${duration === "year" ? " active" : ""}`}
                  onClick={() => setDuration("year")}
                >
                  <div>
                    <div className="duration-option-label">На год</div>
                    <div className="duration-option-meta">12 месяцев с момента оплаты</div>
                  </div>
                  <div className="duration-option-price">{formatRub(yearPrice)}</div>
                </button>
              </div>
              <p className="profile-card-text">
                Продлить сессию на 2 месяца можно за 30% цены ({formatRub(Math.round(yearPrice * 0.3))})
                через Telegram.
              </p>
              <BuyButton
                sectionId={section.id}
                courseId={course.id}
                price={buyPrice}
                itemTitle={section.title}
                durationLabel={durationText(duration)}
                label={
                  fullModule
                    ? `Продлить · ${formatRub(buyPrice)}`
                    : `Купить в Telegram · ${formatRub(buyPrice)}`
                }
                className="course-buy-btn pack-buy-btn"
                style={{ width: "100%", marginBottom: 10 }}
                onSuccess={() => coursesAPI.get(slug!).then((r) => setCourse(r.data))}
              />
              <p className="profile-card-text" style={{ marginBottom: 12, fontSize: 13 }}>
                Напиши @mritiq: название модуля, выбранный срок и имя пользователя, с которым ты
                зарегистрирован на сайте.
              </p>
            </>
          ) : (
            <p className="profile-card-text">Покупка этого модуля пока не настроена.</p>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: "100%", minHeight: 44 }}
            onClick={() => navigate(openUrl)}
          >
            {fullModule ? "Открыть темы" : "Смотреть бесплатную тему"}{" "}
            <ArrowRightIcon size={14} color="#2563eb" />
          </button>
        </section>
      </div>

      <section className="profile-card" style={{ marginTop: 24 }}>
        <div className="profile-card-label">Условия этого продукта</div>
        <table className="terms-table">
          <tbody>
            <tr>
              <th>Состав</th>
              <td>
                {section.title}: {section.tabs.length} тем, теория и интерактив
              </td>
            </tr>
            <tr>
              <th>Формат</th>
              <td>Доступ через сайт, личный кабинет</td>
            </tr>
            <tr>
              <th>Срок и цена</th>
              <td>Выбранный вариант: сессия (2 месяца) или год</td>
            </tr>
            <tr>
              <th>Автопродление</th>
              <td>Нет, разовый платёж</td>
            </tr>
            <tr>
              <th>Продление</th>
              <td>Сессию можно продлить на 2 месяца за 30% цены через Telegram</td>
            </tr>
            <tr>
              <th>Как получить доступ</th>
              <td>После оплаты и подтверждения чека, обычно до 24 часов</td>
            </tr>
            <tr>
              <th>Возврат</th>
              <td>
                Если не подошло — возврат в любой момент, за неиспользуемый срок, без скрытых
                удержаний. Деньги вернутся в течение 7 дней по п. 10{" "}
                <a href={LEGAL.offerPath} target="_blank" rel="noopener noreferrer">
                  оферты
                </a>
                . Писать/звонить для возврата — @mritiq, {LEGAL.email}, {LEGAL.phoneDisplay}
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}
