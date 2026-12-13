const { PrismaClient } = require("@prisma/client");

const FIX_CSS = `

/* ===== Mobile overflow fix (auto) ===== */
.tab-content-inner {
  max-width: 100%;
  min-width: 0;
  overflow-wrap: break-word;
  word-wrap: break-word;
}
.tab-content-inner h2,
.tab-content-inner h3,
.example-card .card-title {
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}
.example-card .card-title {
  align-items: flex-start;
}
.example-card .card-subtitle {
  display: block;
  flex: 1 1 100%;
  margin-left: 0 !important;
  margin-top: 4px;
  font-size: 13px;
  font-weight: 400;
  color: #64748b;
}
.parasite-item .name,
.system-item .loc-name,
.system-item .loc-parasite,
.definition-card,
.card-desc {
  overflow-wrap: anywhere;
  word-break: break-word;
}
@media (max-width: 700px) {
  .parasite-grid,
  .system-grid {
    grid-template-columns: 1fr !important;
  }
  .example-card .card-title {
    flex-direction: column;
    align-items: flex-start;
  }
}
`;

const SUBTITLE_RE =
  /<span style="font-size:13px;font-weight:400;color:#64748b;margin-left:auto;">([^<]*)<\/span>/g;

async function main() {
  const prisma = new PrismaClient();
  const targets = await prisma.$queryRaw`
    SELECT id, data FROM contents
    WHERE type = 'html-code'
      AND (
        data::text ILIKE '%Паразитоценоз%'
        OR data::text ILIKE '%example-card .card-title%'
      )
  `;

  let updated = 0;
  for (const row of targets) {
    const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    let html = data.html || "";
    let css = data.css || "";
    let changed = false;

    SUBTITLE_RE.lastIndex = 0;
    if (SUBTITLE_RE.test(html)) {
      SUBTITLE_RE.lastIndex = 0;
      html = html.replace(SUBTITLE_RE, '<span class="card-subtitle">$1</span>');
      changed = true;
    }

    if (!css.includes("Mobile overflow fix (auto)")) {
      css = css + FIX_CSS;
      changed = true;
    }

    if (!changed) continue;

    await prisma.$executeRaw`
      UPDATE contents
      SET data = ${JSON.stringify({ ...data, html, css })}::jsonb
      WHERE id = ${row.id}
    `;
    updated++;
    console.log("updated", row.id);
  }

  console.log("done, updated=", updated, "scanned=", targets.length);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
