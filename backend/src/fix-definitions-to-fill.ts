import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  console.log("=== Converting Определения text blocks → fill blocks ===\n");

  // Find all "Определения" text blocks
  const defBlocks = await prisma.content.findMany({
    where: { title: "Определения", type: "text" },
    include: { tab: true },
  });

  console.log(`Found ${defBlocks.length} text blocks to convert\n`);

  for (const block of defBlocks) {
    const data = block.data as any;
    const html = data.html || "";

    // Parse term blocks from HTML
    const termRegex = /<strong>(.*?)<\/strong><br\/>(.*?)<\/div>/gs;
    const pairs: { term: string; definition: string }[] = [];
    let m;
    while ((m = termRegex.exec(html)) !== null) {
      pairs.push({
        term: m[1].trim(),
        definition: m[2].trim(),
      });
    }

    console.log(`Tab ${block.tabId} "${block.tab.title}": found ${pairs.length} term pairs`);

    if (pairs.length === 0) {
      console.log("  SKIP - no parseable pairs\n");
      continue;
    }

    // Delete the old text block
    await prisma.content.delete({ where: { id: block.id } });
    console.log(`  Deleted text block id=${block.id}`);

    // Create fill blocks (definition → term as question/answer)
    let sortOrder = block.sortOrder;
    for (const pair of pairs) {
      await prisma.content.create({
        data: {
          tabId: block.tabId,
          title: pair.term,
          type: "fill",
          data: {
            question: pair.definition,
            answer: pair.term,
          },
          sortOrder: sortOrder++,
        },
      });
    }
    console.log(`  Created ${pairs.length} fill blocks\n`);
  }

  console.log("Done!");
}

main().catch(console.error).finally(() => prisma.$disconnect());
