import type { Request } from "express";
import fs from "fs";
import path from "path";
import multer from "multer";
import { config } from "./config";

export function decodeOriginalName(name: string): string {
  try {
    return Buffer.from(name, "latin1").toString("utf8");
  } catch {
    return name;
  }
}

function sanitizeBaseName(name: string): string {
  const cleaned = name
    .normalize("NFC")
    .replace(/[^\w\u0400-\u04FF.\-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_\.]+|[_\.]+$/g, "")
    .slice(0, 80);
  return cleaned || "file";
}

/** timestamp-random__original.ext — unique URL + searchable original name */
export function buildStoredFilename(originalName: string): string {
  const decoded = decodeOriginalName(originalName);
  const ext = path.extname(decoded).slice(0, 20);
  const base = sanitizeBaseName(path.basename(decoded, path.extname(decoded)));
  const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  return `${unique}__${base}${ext}`;
}

export function originalNameFromStored(stored: string): string {
  const m = stored.match(/^\d+-\d+__(.+)$/);
  if (m) return m[1];
  const legacy = stored.match(/^\d+-\d+-(.+)$/);
  if (legacy && /[a-zA-Zа-яА-Я]/.test(legacy[1])) return legacy[1];
  return stored;
}

export function createUploadMiddleware() {
  if (!fs.existsSync(config.uploadDir)) {
    fs.mkdirSync(config.uploadDir, { recursive: true });
  }
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.uploadDir),
    filename: (_req, file, cb) => {
      cb(null, buildStoredFilename(file.originalname));
    },
  });
  return multer({ storage, limits: { fileSize: 500 * 1024 * 1024 } });
}

export type UploadListItem = {
  url: string;
  filename: string;
  originalName: string;
  size: number;
  mtime: number;
};

function shouldSkipEntry(name: string): boolean {
  return name.startsWith("._") || name === ".DS_Store" || name.startsWith(".");
}

export function listUploadedFiles(): UploadListItem[] {
  const uploadDir = config.uploadDir;
  const files: UploadListItem[] = [];

  function walkDir(dir: string, base: string) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (shouldSkipEntry(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkDir(fullPath, base);
      } else {
        const rel = path.relative(base, fullPath);
        const stat = fs.statSync(fullPath);
        files.push({
          url: `/uploads/${rel.replace(/\\/g, "/")}`,
          filename: entry.name,
          originalName: originalNameFromStored(entry.name),
          size: stat.size,
          mtime: stat.mtimeMs,
        });
      }
    }
  }

  walkDir(uploadDir, uploadDir);
  files.sort((a, b) => b.mtime - a.mtime);
  return files;
}

export function uploadJson(file: NonNullable<Request["file"]>) {
  const originalName = decodeOriginalName(file.originalname);
  return {
    url: `/uploads/${file.filename}`,
    filename: file.filename,
    originalName,
  };
}

export function ensureUploadDir() {
  if (!fs.existsSync(config.uploadDir)) {
    fs.mkdirSync(config.uploadDir, { recursive: true });
  }
}
