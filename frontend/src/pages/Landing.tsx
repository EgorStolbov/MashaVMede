import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/auth";
import { BrandMark } from "../components/BrandMark";
import {
  StethoscopeIcon, BookOpenIcon, ChemistryIcon,
  ParasitologyIcon, HistoryIcon, LatinIcon,
  TelegramIcon, ArrowRightIcon, CheckIcon,
} from "../components/Icons";
import SiteFooter from "../components/SiteFooter";

const features = [
  {
    icon: <BookOpenIcon size={28} color="#2563eb" />,
    title: "Конспекты и таблицы",
    text: "Структурированные материалы по предметам медвуза.",
  },
  {
    icon: <ChemistryIcon size={28} color="#2563eb" />,
    title: "Тренажёры",
    text: "Интерактивные тесты и задачи для самопроверки.",
  },
  {
    icon: <CheckIcon size={28} color="#2563eb" />,
    title: "Прогресс",
    text: "Отслеживай свои успехи по каждому предмету.",
  },
];

const subjects = [
  { icon: <ParasitologyIcon size={32} color="#2563eb" />, name: "Паразитология" },
  { icon: <HistoryIcon size={32} color="#2563eb" />, name: "История России" },
  { icon: <LatinIcon size={32} color="#2563eb" />, name: "Латынь" },
  { icon: <ChemistryIcon size={32} color="#2563eb" />, name: "Химия" },
];

export default function Landing() {
  const navigate = useNavigate();
  const { token } = useAuthStore();

  return (
    <div className="landing">
      <nav className="landing-nav">
        <div className="landing-nav-inner">
          <div className="landing-brand">
            <div className="landing-brand-mark">
              <BrandMark size={36} />
            </div>
            <span className="landing-brand-name">
              mashavmede<span>.ru</span>
            </span>
          </div>
          <div className="landing-nav-actions">
            {token ? (
              <button className="landing-btn landing-btn-primary" onClick={() => navigate("/catalog")}>
                Каталог курсов
              </button>
            ) : (
              <>
                <button className="landing-btn landing-btn-ghost" onClick={() => navigate("/login")}>
                  Войти
                </button>
                <button className="landing-btn landing-btn-primary" onClick={() => navigate("/register")}>
                  Регистрация
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      <section className="landing-hero">
        <div className="landing-eyebrow">
          <StethoscopeIcon size={16} color="#2563eb" />
          Для студентов медвуза
        </div>
        <h1>
          Учиться проще, когда всё{" "}
          <span>в одном месте.</span>
        </h1>
        <p>
          Конспекты, таблицы, тренажёры и интерактивные материалы по годам обучения.
          В каждом модуле первая тема бесплатна — можно смотреть без регистрации.
        </p>
        <div className="landing-hero-actions">
          <button
            className="landing-btn landing-btn-primary landing-btn-lg"
            onClick={() => navigate("/catalog")}
          >
            Выбрать материалы
            <ArrowRightIcon size={18} color="#fff" />
          </button>
          <a
            className="landing-btn landing-btn-ghost landing-btn-lg"
            href="https://t.me/pomogator_pimu"
            target="_blank"
            rel="noopener noreferrer"
          >
            <TelegramIcon size={18} color="#2563eb" />
            Telegram «Маша в меде»
          </a>
        </div>
      </section>

      <section className="landing-section">
        <div className="landing-features">
          {features.map((f, i) => (
            <div key={i} className="landing-feature">
              <div className="landing-feature-icon">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section">
        <h2 className="landing-section-title">Предметы</h2>
        <p className="landing-section-sub">
          Первая тема каждого модуля открыта без регистрации. Открой каталог и смотри вводную тему сразу.
        </p>
        <div className="landing-subjects">
          {subjects.map((s, i) => (
            <button
              key={i}
              type="button"
              className="landing-subject"
              onClick={() => navigate("/catalog")}
              style={{ cursor: "pointer", border: "none", background: "inherit", font: "inherit", textAlign: "left" }}
            >
              <div className="landing-subject-icon">{s.icon}</div>
              <span>{s.name}</span>
            </button>
          ))}
        </div>
        <div style={{ marginTop: 24, textAlign: "center" }}>
          <button
            className="landing-btn landing-btn-primary"
            onClick={() => navigate("/catalog")}
          >
            Открыть каталог материалов
            <ArrowRightIcon size={16} color="#fff" />
          </button>
        </div>
      </section>

      <section className="landing-section">
        <div className="landing-cta">
          <h2>Готов начать?</h2>
          <p>
            Смотри бесплатные вводные темы без аккаунта. Чтобы сохранить прогресс и купить модули — войди или зарегистрируйся.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              className="landing-btn landing-btn-on-dark landing-btn-lg"
              onClick={() => navigate("/catalog")}
            >
              Смотреть материалы
            </button>
            {!token && (
              <button
                className="landing-btn landing-btn-lg"
                onClick={() => navigate("/register")}
                style={{ background: "#fff", color: "#1e3a8a" }}
              >
                Регистрация
              </button>
            )}
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
