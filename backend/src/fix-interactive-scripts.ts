import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const allContent = await prisma.content.findMany({
    select: { id: true, type: true, data: true, title: true, tabId: true },
  });

  console.log(`Total content items: ${allContent.length}`);
  let fixedCount = 0;
  let alreadyGood = 0;

  for (const item of allContent) {
    const data = item.data as any;
    const html = data?.html || "";
    const scripts = data?.scripts || [];
    const exerciseScripts = data?.exercises?.scripts || [];

    if (item.type === "interactive" && exerciseScripts.length > 0 && scripts.length === 0) {
      console.log(`Fix #1: content ${item.id} (tab ${item.tabId}) - moving exercises.scripts to scripts`);
      await prisma.content.update({
        where: { id: item.id },
        data: { data: { html, scripts: exerciseScripts } as any },
      });
      fixedCount++;
      continue;
    }

    if (item.type === "text" && html.includes("HistoryExercises")) {
      console.log(`Fix #2: content ${item.id} (tab ${item.tabId}) - extracting scripts from HTML`);
      const scriptRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
      const extractedScripts: string[] = [];
      let cleanHtml = html;
      let match;
      while ((match = scriptRegex.exec(html)) !== null) {
        const scriptContent = match[1].trim();
        if (scriptContent.includes("HistoryExercises")) {
          extractedScripts.push(scriptContent);
          cleanHtml = cleanHtml.replace(match[0], "");
        }
      }
      cleanHtml = cleanHtml.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "");
      if (extractedScripts.length > 0) {
        console.log(`  -> Found ${extractedScripts.length} script(s), updating to interactive type`);
        await prisma.content.update({
          where: { id: item.id },
          data: { type: "interactive", data: { html: cleanHtml.trim(), scripts: extractedScripts } as any },
        });
        fixedCount++;
        continue;
      }
    }

    if (item.type === "interactive" && scripts.length > 0) {
      alreadyGood++;
    }
  }

  console.log(`\nDone. Fixed: ${fixedCount}, Already good: ${alreadyGood}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
