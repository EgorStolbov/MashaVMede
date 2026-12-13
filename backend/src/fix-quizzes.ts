import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient();
const SOURCE = "/Users/kira/Downloads/Telegram Desktop/Pomogator.med_полный_сайт/паразитология";

function extractQuestions(html: string): any[] {
  const jsonMatch = html.match(/const allQuestions\s*=\s*(\[[\s\S]*?\]);/);
  if (jsonMatch) {
    try { return JSON.parse(jsonMatch[1]); } catch {}
  }
  const jsMatch = html.match(/allQuestions\s*=\s*(\[[\s\S]*?\]);/);
  if (jsMatch) {
    let raw = jsMatch[1].replace(/\/\/[^\n]*/g, '').replace(/'/g, '"').replace(/(\{|\,)\s*(\w+)\s*:/g, '$1 "$2":');
    try { return JSON.parse(raw); } catch {
      try { return (new Function(`return ${jsMatch[1]}`))() as any[]; } catch {}
    }
  }
  return [];
}

async function main() {
  console.log("=== Fixing parasitology quizzes ===");

  const course = await prisma.course.findFirst({ where: { subject: "parasitology" } });
  if (!course) { console.log("No course"); return; }

  const quizMappings = [
    { file: "protists/prot_interactive_test.html", section: "Простейшие", tab: "Интерактив" },
    { file: "helminths/helm_interactive_test.html", section: "Гельминты", tab: "Интерактив" },
    { file: "arachno/arach_interactive_test.html", section: "Арахноэнтомология", tab: "Интерактив" },
  ];

  for (const qm of quizMappings) {
    const filePath = path.join(SOURCE, qm.file);
    if (!fs.existsSync(filePath)) { console.log(`SKIP: ${qm.file}`); continue; }

    const html = fs.readFileSync(filePath, "utf-8");
    const questions = extractQuestions(html);
    if (!questions.length) { console.log(`SKIP (no questions): ${qm.file}`); continue; }

    console.log(`\n${qm.file}: ${questions.length} questions`);

    const section = await prisma.section.findFirst({ where: { courseId: course.id, title: qm.section } });
    if (!section) { console.log(`  Section not found: ${qm.section}`); continue; }

    const tab = await prisma.tab.findFirst({ where: { sectionId: section.id, title: qm.tab } });
    if (!tab) { console.log(`  Tab not found: ${qm.tab}`); continue; }

    // Delete existing content in this tab
    const existing = await prisma.content.findMany({ where: { tabId: tab.id } });
    for (const c of existing) {
      await prisma.content.delete({ where: { id: c.id } });
    }
    console.log(`  Deleted ${existing.length} old content items`);

    // Create a single exercises block with all questions
    await prisma.content.create({
      data: {
        tabId: tab.id,
        title: "Тест",
        type: "exercises",
        data: {
          tests1: questions.map((q: any) => ({
            q: q.question,
            options: q.options || [],
            correct: q.correct ?? 0,
            explanation: q.explanation || "",
          })),
        },
        sortOrder: 0,
      },
    });
    console.log(`  Created exercises block with ${questions.length} questions`);
  }

  console.log("\nDone!");
}

main().catch(console.error).finally(() => prisma.$disconnect());
