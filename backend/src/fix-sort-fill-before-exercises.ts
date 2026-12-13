import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  console.log("=== Reordering: fill before exercises ===\n");

  const tabs = await prisma.tab.findMany({
    include: { contents: true },
  });

  for (const tab of tabs) {
    const exercises = tab.contents.filter(c => c.type === "exercises");
    const fills = tab.contents.filter(c => c.type === "fill");
    const others = tab.contents.filter(c => c.type !== "exercises" && c.type !== "fill");

    if (exercises.length === 0 || fills.length === 0) continue;

    console.log(`Tab ${tab.id} "${tab.title}": ${fills.length} fill + ${exercises.length} exercises`);

    // Find the start sort position (after all text blocks)
    const maxTextSort = others.reduce((max, c) => Math.max(max, c.sortOrder), -1);
    let sort = maxTextSort + 1;

    // Fills first
    for (const fill of fills) {
      await prisma.content.update({
        where: { id: fill.id },
        data: { sortOrder: sort },
      });
      sort++;
    }

    // Then exercises
    for (const ex of exercises) {
      await prisma.content.update({
        where: { id: ex.id },
        data: { sortOrder: sort },
      });
      sort++;
    }

    console.log(`  Reordered: fills=${maxTextSort + 1}..${sort - 2}, exercises=${sort - 1}`);
  }

  console.log("\nDone!");
}

main().catch(console.error).finally(() => prisma.$disconnect());
