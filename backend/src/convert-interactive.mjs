import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

function parseParasitologyQuiz(script) {
  const items = [];
  const regex = /\{[\s]*topic:\s*'([^']*)'[\s\S]*?text:\s*'([^']*)'[\s\S]*?options:\s*\[([^\]]+)\][\s\S]*?correct:\s*(\d+)[\s\S]*?\}/g;
  let m;
  while ((m = regex.exec(script))) {
    const opts = m[3].match(/'([^']+)'/g)?.map(o => o.replace(/^'|'$/g, "")) || [];
    items.push({ q: m[2], options: opts, correct: parseInt(m[4], 10) });
  }
  return items;
}

function extractLatinPractice(script) {
  const blocks = [];
  // Find all renderVariantPicker sections
  const vpRegex = /renderVariantPicker\(\s*'([^']+)'[^;]+;/g;
  let vpm;
  while ((vpm = vpRegex.exec(script))) {
    const vpId = vpm[1];
    const vpStart = vpm.index;
    // Get surrounding context (up to next section)
    const nextSection = script.indexOf("// =====", vpStart + 10);
    const section = script.substring(vpStart, nextSection > 0 ? nextSection : vpStart + 3000);

    // Extract multi-select quiz
    const msqMatch = section.match(/renderMultiSelectQuiz\([^,]+,\s*\[([\s\S]*?)\]\)/);
    if (msqMatch) {
      const qMatch = msqMatch[1].match(/q:\s*'([^']+)'/);
      const optMatches = [...msqMatch[1].matchAll(/\{text:\s*'([^']+)',\s*correct:\s*(true|false)\}/g)];
      if (qMatch && optMatches.length > 0) {
        blocks.push({ type: "multi-select-quiz", title: qMatch[1].substring(0, 60), data: { question: qMatch[1], options: optMatches.map(o => ({ text: o[1], correct: o[2] === "true" })) } });
      }
    }

    // Extract matching
    if (section.includes("renderMatching")) {
      const pairRegex = /\{left:\s*'([^']+)',\s*right:\s*'([^']+)'\}/g;
      const pairs = [];
      let pm;
      while ((pm = pairRegex.exec(section))) pairs.push({ left: pm[1], right: pm[2] });
      if (pairs.length > 0) blocks.push({ type: "matching", title: "Соответствия", data: { pairs } });
    }

    // Extract stress pick
    if (section.includes("renderStressPick")) {
      const spMatch = section.match(/renderStressPick\([^,]+,\s*\[([\s\S]*?)\]\)/);
      if (spMatch) {
        const wordRegex = /\{plain:\s*'([^']+)'[\s\S]*?stressed:\s*'([^']+)'\}/g;
        const words = [];
        let wm;
        while ((wm = wordRegex.exec(spMatch[1]))) words.push({ plain: wm[1], stressed: wm[2] });
        if (words.length > 0) blocks.push({ type: "stress-pick", title: "Ударение", data: { words } });
      }
    }
  }
  return blocks;
}

function extractLatinVocab(script) {
  const blocks = [];
  // VocabList
  const vlMatch = script.match(/renderVocabList\('[^']+',\s*(\[[\s\S]*?\])\s*\)/);
  if (vlMatch) {
    try {
      const items = eval(vlMatch[1]);
      blocks.push({ type: "vocab-list", title: "Лексический минимум", data: { items } });
    } catch (e) { console.log("  VocabList error:", e.message); }
  }
  // PronunciationCards
  const pcMatch = script.match(/renderPronunciationCards\('[^']+',\s*(\[[\s\S]*?\])\s*\)/);
  if (pcMatch) {
    try {
      const items = eval(pcMatch[1]);
      blocks.push({ type: "pronunciation-cards", title: "Произношение", data: { items } });
    } catch (e) { console.log("  PronCards error:", e.message); }
  }
  // VocabPractice
  const vpMatch = script.match(/renderVocabPractice\('[^']+',\s*(\[[\s\S]*?\])\s*\)/);
  if (vpMatch) {
    try {
      const items = eval(vpMatch[1]);
      blocks.push({ type: "vocab-practice", title: "Практика лексики", data: { items } });
    } catch (e) { console.log("  VocabPractice error:", e.message); }
  }
  return blocks;
}

async function main() {
  const items = await prisma.content.findMany({ where: { type: "interactive" }, orderBy: { id: "asc" } });
  console.log("Found " + items.length + " interactive items\n");

  for (const item of items) {
    const data = item.data || {};
    const scripts = data.scripts || [];
    const script = scripts[0] || "";
    console.log("--- ID " + item.id + ": " + (item.title || "") + " ---");
    const newBlocks = [];

    if (item.id >= 1747 && item.id <= 1749) {
      const questions = parseParasitologyQuiz(script);
      console.log("  " + questions.length + " quiz questions");
      if (questions.length > 0) newBlocks.push({ title: item.title || "Тест", type: "quiz-test", data: { questions } });
    } else if (item.id === 1772) {
      const pb = extractLatinPractice(script);
      console.log("  " + pb.length + " practice blocks");
      pb.forEach(b => console.log("    " + b.type + ": " + b.title));
      newBlocks.push(...pb);
    } else if (item.id === 1773) {
      const vb = extractLatinVocab(script);
      console.log("  " + vb.length + " vocab blocks");
      vb.forEach(b => console.log("    " + b.type + ": " + b.title));
      newBlocks.push(...vb);
    }

    if (newBlocks.length === 0) { console.log("  SKIP\n"); continue; }

    await prisma.content.delete({ where: { id: item.id } });
    console.log("  Deleted ID " + item.id);
    let nextSort = item.sortOrder;
    for (const block of newBlocks) {
      const ci = await prisma.content.create({ data: { tabId: item.tabId, title: block.title, type: block.type, data: block.data, sortOrder: nextSort } });
      console.log("  Created ID " + ci.id + ": " + block.type);
      nextSort++;
    }
    const rest = await prisma.content.findMany({ where: { tabId: item.tabId, sortOrder: { gt: item.sortOrder } }, orderBy: { sortOrder: "asc" } });
    let fixSort = nextSort;
    for (const r of rest) { if (r.sortOrder !== fixSort) await prisma.content.update({ where: { id: r.id }, data: { sortOrder: fixSort } }); fixSort++; }
    console.log("");
  }
  const remaining = await prisma.content.count({ where: { type: "interactive" } });
  console.log("=== DONE. Remaining interactive: " + remaining + " ===");
}
main().catch(console.error).finally(() => prisma.$disconnect());
