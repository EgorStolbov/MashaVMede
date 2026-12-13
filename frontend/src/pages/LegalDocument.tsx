import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Spin } from "antd";
import { BrandMark } from "../components/BrandMark";
import SiteFooter from "../components/SiteFooter";
import { LEGAL } from "../lib/legal";

type DocKind = "policy" | "consent" | "offer";

const META: Record<DocKind, { title: string; html: string; download: string }> = {
  policy: {
    title: LEGAL.policyTitle,
    html: "/legal/privacy-policy.html",
    download: "/legal/01_Politika_obrabotki_PDn.docx",
  },
  consent: {
    title: LEGAL.consentTitle,
    html: "/legal/consent.html",
    download: "/legal/02_Soglasie_na_obrabotku_PDn.docx",
  },
  offer: {
    title: LEGAL.offerTitle,
    html: "/legal/offer.html",
    download: "/legal/03_Publichnaya_oferta_mashavmede_ru.docx",
  },
};

export default function LegalDocumentPage({ kind }: { kind: DocKind }) {
  const meta = META[kind];
  const [html, setHtml] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    fetch(meta.html)
      .then((r) => {
        if (!r.ok) throw new Error("load failed");
        return r.text();
      })
      .then((text) => {
        if (cancelled) return;
        const match = text.match(/<body[^>]*>([\s\S]*)<\/body>/i);
        setHtml(match ? match[1] : text);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [meta.html]);

  return (
    <div className="legal-page">
      <header className="legal-page-header">
        <Link to="/" className="legal-page-brand">
          <BrandMark size={28} />
          mashavmede.ru
        </Link>
        <nav className="legal-page-nav">
          <Link to={LEGAL.offerPath} className={kind === "offer" ? "active" : ""}>
            Оферта
          </Link>
          <Link to={LEGAL.policyPath} className={kind === "policy" ? "active" : ""}>
            Политика
          </Link>
          <Link to={LEGAL.consentPath} className={kind === "consent" ? "active" : ""}>
            Согласие
          </Link>
          <a href={meta.download} download>
            Скачать .docx
          </a>
        </nav>
      </header>

      <main className="legal-page-main">
        {loading ? (
          <div style={{ textAlign: "center", padding: 48 }}>
            <Spin />
          </div>
        ) : error ? (
          <p>Не удалось загрузить документ. Попробуйте скачать файл.</p>
        ) : (
          <article className="legal-doc" dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
