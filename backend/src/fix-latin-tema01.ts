import { PrismaClient } from "@prisma/client";
import * as fs from "fs";

const prisma = new PrismaClient();

const SOURCE_ROOT = process.env.SOURCE_ROOT || "/app/Pomogator.med_Полный_сайт";

function extractBodyContent(html: string): string {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) return bodyMatch[1].trim();
  return html;
}

function extractScripts(html: string): string[] {
  const regex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  const scripts: string[] = [];
  let match;
  while ((match = regex.exec(html)) !== null) {
    const content = match[1].trim();
    if (content.length > 10) scripts.push(content);
  }
  return scripts;
}

async function main() {
  const latinTabs = [
    { tabId: 516, file: "Латынь/topics/tema01/theory.html", title: "Теория" },
    { tabId: 516, file: "Латынь/topics/tema01/practice.html", title: "Практика" },
    { tabId: 516, file: "Латынь/topics/tema01/vocab.html", title: "Лексический минимум" },
  ];

  for (const lt of latinTabs) {
    const filePath = SOURCE_ROOT + "/" + lt.file;
    if (!fs.existsSync(filePath)) {
      console.log("File not found: " + filePath);
      continue;
    }
    const html = fs.readFileSync(filePath, "utf-8");
    const body = extractBodyContent(html);
    const scripts = extractScripts(html);
    
    // Find existing content item
    const existing = await prisma.content.findFirst({
      where: { tabId: lt.tabId, title: lt.title },
    });
    if (!existing) {
      console.log("Content not found for tab=" + lt.tabId + " title=" + lt.title);
      continue;
    }
    
    const hasHistoryExercises = scripts.some(s => s.includes("HistoryExercises"));
    const newType = hasHistoryExercises ? "interactive" : "text";
    
    console.log("Updating content " + existing.id + ": " + lt.title + " -> type=" + newType + " scripts=" + scripts.length);
    
    await prisma.content.update({
      where: { id: existing.id },
      data: {
        type: newType,
        data: { html: body, scripts: scripts.length > 0 ? scripts : undefined } as any,
      },
    });
  }
  
  console.log("Done");
}

main().catch(console.error).finally(() => prisma.$disconnect());
