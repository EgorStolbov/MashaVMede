/** Current public legal document revisions (must match backend/legal/*). */
export const LEGAL = {
  consentVersion: "2026-09-07",
  policyVersion: "2026-09-07",
  offerVersion: "2026-09-07",
  /** PDF opens in browser for viewing (+ download from viewer). */
  policyPath: "/legal/policy.pdf",
  consentPath: "/legal/consent.pdf",
  offerPath: "/legal/offer.pdf",
  policyTitle: "Политика обработки персональных данных",
  consentTitle: "Согласие на обработку персональных данных",
  offerTitle: "Публичная оферта",
  /** Seller / contact (self-employed). */
  sellerName: "Самозанятая Барц Мария Владимировна",
  inn: "213007531512",
  phoneDisplay: "+7 933 434-65-78",
  phoneHref: "tel:+79334346578",
  email: "barcmaria4@gmail.com",
  /** Purchase contact — all «Купить» buttons open this chat instead of online payment. */
  buyTelegramUrl: "https://t.me/mritiq",
} as const;
