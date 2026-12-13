import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

function extractFromInteractive(html: string): { quizzes: any[]; tasks: any[] } {
  const quizzes: any[] = [];
  const tasks: any[] = [];

  // Extract test-items
  const testRegex = /<div class="test-item"[^>]*data-correct="(\d+)"[^>]*>([\s\S]*?)(?=<div class="test-item"|<div class="term-tasks"|<\/div>\s*<\/div>\s*<\/div>)/g;
  let m;
  while ((m = testRegex.exec(html)) !== null) {
    const correct = parseInt(m[1]);
    const body = m[2];
    const qMatch = body.match(/<div class="question">(.*?)<\/div>/s);
    const optMatches = [...body.matchAll(/data-value="(\d+)"[^>]*>.*?<\/span>\s*(.*?)<\/label>/gs)];
    const explMatch = body.match(/<div class="explanation">(.*?)<\/div>/s);
    if (qMatch && optMatches.length > 0) {
      quizzes.push({
        q: qMatch[1].replace(/<[^>]+>/g, '').trim(),
        options: optMatches.map(o => o[2].replace(/<[^>]+>/g, '').trim()),
        correct,
        explanation: explMatch ? explMatch[1].replace(/<[^>]+>/g, '').trim() : '',
      });
    }
  }

  // Extract term-tasks
  const termRegex = /<div class="term-task"[^>]*data-term="([^"]*)"[^>]*>[\s\S]*?<div class="definition">(.*?)<\/div>/g;
  while ((m = termRegex.exec(html)) !== null) {
    tasks.push({
      term: m[1],
      definition: m[2].replace(/<[^>]+>/g, '').trim(),
    });
  }

  return { quizzes, tasks };
}

async function main() {
  console.log("=== Fixing interactive quizzes in parasitology ===\n");

  const course = await prisma.course.findFirst({ where: { subject: "parasitology" } });
  if (!course) { console.log("No course"); return; }

  // Find all interactive content
  const interactiveContent = await prisma.content.findMany({
    where: { type: "interactive" },
    include: { tab: { include: { section: true } } },
  });

  console.log(`Found ${interactiveContent.length} interactive content items\n`);

  for (const content of interactiveContent) {
    const data = content.data as any;
    const html = data.html || "";
    const { quizzes, tasks } = extractFromInteractive(html);

    console.log(`Tab: "${content.tab.title}" (id=${content.tabId}) section="${content.tab.section.title}"`);
    console.log(`  title="${content.title}" quizzes=${quizzes.length} tasks=${tasks.length}`);

    if (quizzes.length === 0 && tasks.length === 0) {
      console.log(`  SKIP - no parseable quiz/task data\n`);
      continue;
    }

    // Delete the old interactive content
    await prisma.content.delete({ where: { id: content.id } });
    console.log(`  Deleted interactive content id=${content.id}`);

    let sortOrder = 0;

    // Create quiz blocks
    if (quizzes.length > 0) {
      // Store all quizzes as a single exercises block
      await prisma.content.create({
        data: {
          tabId: content.tabId,
          title: content.title,
          type: "exercises",
          data: {
            tests1: quizzes,
          },
          sortOrder: sortOrder++,
        },
      });
      console.log(`  Created exercises block with ${quizzes.length} quiz questions`);
    }

    // Store tasks as a text block with their definitions
    if (tasks.length > 0) {
      const taskHtml = `<div class="term-tasks-container"><h3>Определения терминов</h3>${tasks.map((t: any) => `<div class="term-block" style="margin:12px 0;padding:12px;background:#fafafa;border-radius:8px;"><strong>${t.term}</strong><br/>${t.definition}</div>`).join('')}</div>`;
      await prisma.content.create({
        data: {
          tabId: content.tabId,
          title: "Определения",
          type: "text",
          data: { html: taskHtml },
          sortOrder: sortOrder++,
        },
      });
      console.log(`  Created text block with ${tasks.length} term definitions`);
    }

    console.log();
  }

  console.log("Done!");
}

main().catch(console.error).finally(() => prisma.$disconnect());
