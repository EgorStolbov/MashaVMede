import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  console.log("=== Fixing sort order for exercises blocks ===\n");

  const exerciseContents = await prisma.content.findMany({
    where: { type: "exercises" },
    include: { tab: true },
  });

  for (const content of exerciseContents) {
    const maxSort = await prisma.content.aggregate({
      where: { tabId: content.tabId },
      _max: { sortOrder: true },
    });
    const targetSort = (maxSort._max.sortOrder ?? -1) + 1;

    if (content.sortOrder !== targetSort) {
      await prisma.content.update({
        where: { id: content.id },
        data: { sortOrder: targetSort },
      });
      console.log(
        `Tab ${content.tabId} "${content.tab.title}": moved "${content.title}" from sortOrder=${content.sortOrder} → ${targetSort}`
      );
    }
  }

  // Also fix term-definition text blocks (Определения) — put them after exercises
  const defContents = await prisma.content.findMany({
    where: { title: "Определения", type: "text" },
    include: { tab: true },
  });

  for (const content of defContents) {
    const maxSort = await prisma.content.aggregate({
      where: { tabId: content.tabId },
      _max: { sortOrder: true },
    });
    const targetSort = (maxSort._max.sortOrder ?? -1) + 1;

    if (content.sortOrder !== targetSort) {
      await prisma.content.update({
        where: { id: content.id },
        data: { sortOrder: targetSort },
      });
      console.log(
        `Tab ${content.tabId} "${content.tab.title}": moved "${content.title}" from sortOrder=${content.sortOrder} → ${targetSort}`
      );
    }
  }

  console.log("\nDone!");
}

main().catch(console.error).finally(() => prisma.$disconnect());
