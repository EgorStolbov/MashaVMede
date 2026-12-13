/** Persistent anonymous device id for account device limits. */
const STORAGE_KEY = "pomogator:deviceId";

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
}

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(STORAGE_KEY);
    if (id && /^[a-zA-Z0-9_-]{8,128}$/.test(id)) return id;
    id = randomId();
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    return randomId();
  }
}
