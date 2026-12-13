const base = import.meta.env.BASE_URL || "/";

/** Rewrite absolute /uploads/... paths to respect Vite base (/pomogator/ in prod). */
export function withUploadBase(html: string | undefined | null): string {
  if (!html) return "";
  return html
    .replace(/(src|href|poster|data-src)=(["'])\/uploads\//g, `$1=$2${base}uploads/`)
    .replace(/url\((['"]?)\/uploads\//g, `url($1${base}uploads/`);
}

export function uploadUrl(path: string): string {
  if (!path) return path;
  if (path.startsWith("/uploads/")) return `${base}uploads/${path.slice("/uploads/".length)}`;
  if (path.startsWith("uploads/")) return `${base}${path}`;
  return path;
}

export function appBaseUrl(): string {
  return base;
}
