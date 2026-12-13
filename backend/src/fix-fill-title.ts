import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  console.log("=== Moving fill blocks into Интерактив paragraph ===\n");

  // Find all tabs that have both exercises and fill blocks
  const tabs = await prisma.tab.findMany({
    include: { contents: true },
  });

  for (const tab of tabs) {
    const exercises = tab.contents.filter(c => c.type === "exercises");
    const fills = tab.contents.filter(c => c.type === "fill");

    if (exercises.length === 0 || fills.length === 0) continue;

    // Get the exercises block title (e.g. "Интерактив")
    const exTitle = exercises[0].title;

    console.log(`Tab ${tab.id} "${tab.title}": exercises title="${exTitle}", ${fills.length} fill blocks`);

    // Update all fill blocks in this tab to share the same title as exercises
    const result = await prisma.content.updateMany({
      where: { tabId: tab.id, type: "fill" },
      data: { title: exTitle },
    });

    console.log(`  Updated ${result.count} fill blocks → title="${exTitle}"`);
  }

  console.log("\nDone!");
}

main().catch(console.error).finally(() => prisma.$disconnect());
