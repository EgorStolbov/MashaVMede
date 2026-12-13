/** Human-readable access period from days. */
export function formatAccessDuration(days: number): string {
  const d = Math.max(1, Math.round(days || 30));
  if (d % 30 === 0) {
    const months = d / 30;
    if (months === 1) return "1 месяц";
    if (months >= 2 && months <= 4) return `${months} месяца`;
    return `${months} месяцев`;
  }
  if (d === 1) return "1 день";
  if (d >= 2 && d <= 4) return `${d} дня`;
  return `${d} дней`;
}

export function formatRub(n: number): string {
  return new Intl.NumberFormat("ru-RU").format(n) + " ₽";
}

/** Session (= 2 months) is 30% cheaper than year price. */
export const SESSION_DISCOUNT = 0.3;
export const SESSION_MONTHS = 2;
export const SESSION_DAYS = 60;

/** Full-course pack is 10% cheaper than buying modules separately. */
export const PACKAGE_DISCOUNT = 0.1;

export function sessionPriceFromYear(yearPrice: number): number {
  const p = Math.max(0, Math.round(yearPrice || 0));
  if (p <= 0) return 0;
  return Math.max(1, Math.round(p * (1 - SESSION_DISCOUNT)));
}

/** Package year price from sum of module year prices (−10%). */
export function packagePriceFromModulesSum(modulesSum: number): number {
  const sum = Math.max(0, Math.round(modulesSum || 0));
  if (sum <= 0) return 0;
  return Math.max(1, Math.round(sum * (1 - PACKAGE_DISCOUNT)));
}

/** Short dual-price line for catalog cards. */
export function formatYearSessionPrice(yearPrice: number): string {
  const year = Math.max(0, Math.round(yearPrice || 0));
  if (year <= 0) return "";
  const session = sessionPriceFromYear(year);
  return `от ${formatRub(year)} на год · от ${formatRub(session)} на сессию`;
}
