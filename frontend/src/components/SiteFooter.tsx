import { LEGAL } from "../lib/legal";

export default function SiteFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer className={compact ? "site-footer site-footer-compact" : "site-footer"}>
      <div className="site-footer-brand">
        <strong>mashavmede.ru</strong>
        {!compact && <span> · материалы по курсам обучения</span>}
      </div>

      <div className="site-footer-contacts">
        <div>
          {LEGAL.sellerName}, ИНН {LEGAL.inn}
        </div>
        <div className="site-footer-contacts-line">
          <span>Для связи:</span>
          <a href={LEGAL.phoneHref}>{LEGAL.phoneDisplay}</a>
          <span aria-hidden="true">·</span>
          <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
        </div>
      </div>

      <div className="site-footer-links">
        <a href={LEGAL.offerPath} target="_blank" rel="noopener noreferrer">
          {LEGAL.offerTitle}
        </a>
        <span aria-hidden="true">·</span>
        <a href={LEGAL.policyPath} target="_blank" rel="noopener noreferrer">
          {LEGAL.policyTitle}
        </a>
        <span aria-hidden="true">·</span>
        <a href={LEGAL.consentPath} target="_blank" rel="noopener noreferrer">
          {LEGAL.consentTitle}
        </a>
      </div>
    </footer>
  );
}
