import { useState, type CSSProperties } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button, Checkbox, Modal, message } from "antd";
import { paymentsAPI } from "../api";
import { useAuthStore } from "../store/auth";
import { LEGAL } from "../lib/legal";
import { formatRub } from "../lib/pricing";

type Props = {
  courseId?: number;
  sectionId?: number;
  price: number;
  /** Human title for Telegram discount request */
  itemTitle: string;
  /** e.g. «на год» / «на время сессии (2 месяца)» — included in Telegram text */
  durationLabel?: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
  onSuccess?: () => void;
};

function telegramBuyUrl(opts?: {
  itemTitle?: string;
  price?: number;
  username?: string;
  isModule?: boolean;
  durationLabel?: string;
}) {
  if (!opts?.itemTitle) return LEGAL.buyTelegramUrl;
  const kind = opts.isModule ? "модуль" : "пакет модулей";
  const who = opts.username ? `Логин: ${opts.username}. ` : "";
  const dur = opts.durationLabel ? `, срок: ${opts.durationLabel}` : "";
  const pricePart =
    opts.price && opts.price > 0 ? ` за ${opts.price} ₽` : "";
  const text =
    `Здравствуйте! ${who}Хочу купить ${kind} «${opts.itemTitle}»${pricePart}${dur}.`;
  const base = LEGAL.buyTelegramUrl.replace(/\/$/, "");
  return `${base}?text=${encodeURIComponent(text)}`;
}

function telegramDiscountUrl(opts: {
  itemTitle: string;
  price: number;
  points: number;
  username?: string;
  isModule: boolean;
  durationLabel?: string;
}) {
  const kind = opts.isModule ? "модуль" : "пакет модулей";
  const who = opts.username ? `Логин: ${opts.username}. ` : "";
  const dur = opts.durationLabel ? ` Срок: ${opts.durationLabel}.` : "";
  const text =
    `Здравствуйте! ${who}Хочу купить ${kind} «${opts.itemTitle}» ` +
    `(полная цена ${opts.price} ₽).${dur} У меня ${opts.points} баллов — ` +
    `прошу скидку за счёт баллов` +
    (opts.points > 0 ? ` (списать ${opts.points} баллов).` : ".");
  const base = LEGAL.buyTelegramUrl.replace(/\/$/, "");
  return `${base}?text=${encodeURIComponent(text)}`;
}

export default function BuyButton({
  courseId,
  sectionId,
  price,
  itemTitle,
  durationLabel,
  label,
  className,
  style,
  onSuccess,
}: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const setUserPoints = useAuthStore((s) => s.setUserPoints);
  const points = user?.points ?? 0;
  const [open, setOpen] = useState(false);
  const [offerOk, setOfferOk] = useState(false);
  const [loading, setLoading] = useState(false);

  if (price <= 0) return null;

  const enough = points >= price;
  const hasPoints = !!user && points > 0;
  const btnLabel = label || (sectionId ? `Купить модуль · ${formatRub(price)}` : "Купить пакет модулей");

  const goTelegram = () => {
    window.open(
      telegramBuyUrl({
        itemTitle,
        price,
        username: user?.username,
        isModule: !!sectionId,
        durationLabel,
      }),
      "_blank",
      "noopener,noreferrer"
    );
  };

  const goDiscountRequest = () => {
    window.open(
      telegramDiscountUrl({
        itemTitle,
        price,
        points,
        username: user?.username,
        isModule: !!sectionId,
        durationLabel,
      }),
      "_blank",
      "noopener,noreferrer"
    );
    setOpen(false);
  };

  const handleClick = () => {
    if (!user) {
      // Guests must log in first; return here after login to continue purchase.
      const next = `${location.pathname}${location.search}`;
      navigate(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (hasPoints) {
      setOfferOk(false);
      setOpen(true);
      return;
    }
    goTelegram();
  };

  const handlePayWithPoints = async () => {
    if (!enough) {
      message.warning(`Нужно ${price} баллов, сейчас ${points}`);
      return;
    }
    if (!offerOk) {
      message.warning("Примите условия публичной оферты");
      return;
    }
    setLoading(true);
    try {
      const { data } = await paymentsAPI.buyWithPoints(
        { courseId, sectionId },
        { offerAccepted: true, offerVersion: LEGAL.offerVersion }
      );
      setUserPoints(data.points);
      message.success(
        sectionId
          ? `Модуль открыт. Списано ${data.amount} баллов`
          : `Пакет модулей открыт. Списано ${data.amount} баллов`
      );
      setOpen(false);
      setOfferOk(false);
      onSuccess?.();
    } catch (err: any) {
      message.error(err.response?.data?.error || "Не удалось оплатить баллами");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={className || "course-buy-btn"}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          textDecoration: "none",
          cursor: "pointer",
          border: "none",
          ...style,
        }}
        onClick={handleClick}
      >
        {btnLabel}
      </button>

      <Modal
        title={sectionId ? "Покупка модуля" : "Покупка пакета модулей"}
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        destroyOnClose
      >
        <p style={{ marginBottom: 16, color: "#475569", lineHeight: 1.5 }}>
          «{itemTitle}» — <strong>{formatRub(price)}</strong>
          <br />
          У вас <strong>{points}</strong> баллов (1 балл = 1 ₽).
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              background: enough ? "#f0fdf4" : "#f8fafc",
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Оплатить баллами</div>
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 10 }}>
              {enough
                ? `Списать ${price} баллов и открыть доступ сразу — без участия админа.`
                : `Не хватает ${price - points} баллов для полной оплаты. Можно запросить скидку у админа на сумму ваших баллов.`}
            </div>
            {enough && (
              <Checkbox
                checked={offerOk}
                onChange={(e) => setOfferOk(e.target.checked)}
                style={{ marginBottom: 10 }}
              >
                Принимаю условия{" "}
                <a href={LEGAL.offerPath} target="_blank" rel="noopener noreferrer">
                  публичной оферты
                </a>
              </Checkbox>
            )}
            <Button
              type="primary"
              block
              loading={loading}
              disabled={!enough || (enough && !offerOk)}
              onClick={handlePayWithPoints}
            >
              {enough ? `Списать ${price} баллов` : "Недостаточно баллов"}
            </Button>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              background: "#eff6ff",
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 6 }}>
              Запросить скидку за счёт баллов
            </div>
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 10 }}>
              Откроется Telegram с готовым сообщением: цена {formatRub(price)}, ваши{" "}
              {points} баллов — попросите скидку.
            </div>
            <Button block onClick={goDiscountRequest}>
              Написать в Telegram
            </Button>
          </div>

          <Button type="link" onClick={goTelegram} style={{ alignSelf: "flex-start", padding: 0 }}>
            Купить за полную цену в Telegram
          </Button>
        </div>
      </Modal>
    </>
  );
}
