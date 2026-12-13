const fs = require("fs");
const path = require("path");
const http = require("http");

const API_BASE = process.env.API_BASE || "http://localhost:3000";
const SOURCE_ROOT =
  process.env.SOURCE_ROOT ||
  "/Users/kira/Downloads/Telegram Desktop/Pomogator.med_полный_сайт";

let TOKEN = null;

// ============ HTTP HELPERS ============

function apiRequest(method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(API_BASE + urlPath);
    const postData = body ? JSON.stringify(body) : null;
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        "Content-Type": "application/json",
        ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
        ...(postData ? { "Content-Length": Buffer.byteLength(postData) } : {}),
      },
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          if (res.statusCode >= 400) {
            reject(new Error(`API ${res.statusCode}: ${json.error || data}`));
          } else {
            resolve(json);
          }
        } catch {
          reject(new Error(`API ${res.statusCode}: ${data}`));
        }
      });
    });
    req.on("error", reject);
    if (postData) req.write(postData);
    req.end();
  });
}

// ============ HTML PARSING ============

function parseHtmlFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf-8");

  // Check if it's a full HTML page (has <!DOCTYPE or <html)
  const isFullPage = /<!DOCTYPE|<html[\s>]/i.test(raw);

  if (isFullPage) {
    return parseFullPage(raw, filePath);
  } else {
    return parseSnippet(raw, filePath);
  }
}

function parseFullPage(raw, filePath) {
  // Extract LESSON and data objects if present (chemistry format)
  const lessonMatch = raw.match(/const\s+LESSON\s*=\s*(\{[\s\S]*?\});/);
  const dataMatch = raw.match(/const\s+data\s*=\s*(\{[\s\S]*?\});/);

  if (lessonMatch && dataMatch) {
    return parseChemistryLesson(raw, filePath);
  }

  // Generic full page: extract body content
  const bodyMatch = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const html = bodyMatch ? bodyMatch[1] : raw;

  // Extract style blocks
  const styles = [];
  const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = styleRegex.exec(raw)) !== null) {
    styles.push(m[1]);
  }

  // Extract script blocks (excluding external scripts)
  const scripts = [];
  const scriptRegex = /<script(?:\s[^>]*)?>([^<]*(?:<(?!\/script>)[^<]*)*)<\/script>/gi;
  while ((m = scriptRegex.exec(raw)) !== null) {
    const content = m[1].trim();
    if (content && !content.includes("quiz-engine.js") && !content.includes("LESSON")) {
      scripts.push(content);
    }
  }

  // Strip scripts/styles from body so they are not double-executed (html + js).
  const htmlClean = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");

  return {
    html: cleanHtml(htmlClean, filePath),
    css: styles.join("\n"),
    js: scripts.join("\n"),
  };
}

function parseSnippet(raw, filePath) {
  // Extract <style> blocks
  const styles = [];
  const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = styleRegex.exec(raw)) !== null) {
    styles.push(m[1]);
  }

  // Extract <script> blocks
  const scripts = [];
  const scriptRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = scriptRegex.exec(raw)) !== null) {
    const content = m[1].trim();
    if (content) scripts.push(content);
  }

  // Extract HTML content (everything that's not <style> or <script>)
  let html = raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .trim();

  html = cleanHtml(html, filePath);

  return {
    html,
    css: styles.join("\n"),
    js: scripts.join("\n"),
  };
}

function parseChemistryLesson(raw, filePath) {
  const chemDir = path.dirname(filePath);
  const stylePath = path.join(chemDir, "style.css");
  const enginePath = path.join(chemDir, "quiz-engine.js");

  const css = fs.existsSync(stylePath) ? fs.readFileSync(stylePath, "utf-8") : "";
  const quizEngine = fs.existsSync(enginePath) ? fs.readFileSync(enginePath, "utf-8") : "";

  // Pull inline script that defines LESSON + data (before external quiz-engine)
  const inlineScripts = [];
  const scriptRegex = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let sm;
  while ((sm = scriptRegex.exec(raw)) !== null) {
    const content = sm[1].trim();
    if (!content) continue;
    if (/quiz-engine\.js/.test(sm[0])) continue;
    if (content.includes("const LESSON") || content.includes("const data")) {
      inlineScripts.push(content);
    }
  }

  const bodyMatch = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  let html = bodyMatch ? bodyMatch[1] : raw;
  html = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<div class="crumb">[\s\S]*?<\/div>/i, "")
    .trim();

  const jsParts = [...inlineScripts];
  if (quizEngine) jsParts.push(quizEngine);

  if (inlineScripts.length === 0) {
    console.warn("  Chemistry lesson missing LESSON/data:", filePath);
  }

  return {
    html: html || "<div id=\"app\"><p>Ошибка парсинга урока</p></div>",
    css,
    js: jsParts.join("\n\n"),
  };
}

function uploadsPrefixForFile(filePath) {
  const norm = filePath.replace(/\\/g, "/");
  if (norm.includes("/Паразиология/") || norm.includes("/parasitology/")) {
    return "/uploads/parasitology";
  }
  if (norm.includes("/история/") || norm.includes("/history/")) {
    const tema = norm.match(/\/(tema\d+)\//);
    return tema ? `/uploads/history/${tema[1]}` : "/uploads/history";
  }
  if (norm.includes("/Латынь/") || norm.includes("/latin/")) {
    const tema = norm.match(/\/(tema\d+)\//);
    return tema ? `/uploads/latin/${tema[1]}` : "/uploads/latin";
  }
  if (norm.includes("/химия/") || norm.includes("/chemistry/")) {
    return "/uploads/chemistry";
  }
  return "/uploads";
}

function cleanHtml(html, filePath) {
  const base = uploadsPrefixForFile(filePath || "");

  html = html.replace(/src=(["'])images\//g, `src=$1/uploads/parasitology/images/`);
  html = html.replace(/url\((['"]?)images\//g, `url($1/uploads/parasitology/images/`);
  html = html.replace(/src=(["'])media\//g, `src=$1${base}/media/`);
  html = html.replace(/src=(["'])(?!https?:|\/|#|data:)([^"']+\.(?:png|jpe?g|gif|webp|svg|mp3|m4a|mp4))/gi, `src=$1${base}/$2`);

  html = html
    .replace(/href="style\.css"/g, "")
    .replace(/<link[^>]*quiz-engine\.css[^>]*>/gi, "")
    .replace(/<link[^>]*history-engine\.css[^>]*>/gi, "")
    .replace(/<link[^>]*para-engine\.css[^>]*>/gi, "")
    .replace(/<link[^>]*latin-engine\.css[^>]*>/gi, "")
    .replace(/<link[^>]*href=["']style\.css["'][^>]*>/gi, "")
    .trim();

  // Strip broken filesystem paths if any slipped in
  html = html.replace(/src=(["'])\/Users\/[^"']+/g, `src=$1`);
  html = html.replace(/src=(["'])\/app\/Pomogator[^"']+/g, `src=$1`);

  return html;
}

// ============ COURSE DEFINITIONS ============

function getParasitologyStructure() {
  const generalDir = path.join(SOURCE_ROOT, "Паразитология", "general");
  const protistsDir = path.join(SOURCE_ROOT, "Паразитология", "protists");
  const helminthsDir = path.join(SOURCE_ROOT, "Паразитология", "helminths");
  const arachnoDir = path.join(SOURCE_ROOT, "Паразитология", "arachno");

  return {
    title: "Паразитология",
    description: "Медицинская паразитология — общая паразитология, простейшие, гельминты, арахноэнтомология",
    subject: "parasitology",
    sections: [
      {
        title: "Общая паразитология",
        topics: [
          {
            title: "О паразитологии и паразитизме",
            files: [
              "gen_about_definition.html",
              "gen_about_distribution.html",
              "gen_about_origin.html",
              "gen_about_sections.html",
              "gen_about_parasitology_interactive.html",
            ],
            dir: generalDir,
          },
          {
            title: "О паразитах",
            files: [
              "gen_parasites_classification.html",
              "gen_parasites_invasion.html",
              "gen_parasites_lifecycles.html",
              "gen_parasites_interactive.html",
            ],
            dir: generalDir,
          },
          {
            title: "Паразит и Хозяин",
            files: [
              "gen_host_host_types.html",
              "gen_host_interaction.html",
              "gen_host_interspecific.html",
              "gen_host_population.html",
              "gen_host_parasitocenosis.html",
              "gen_host_disease_class.html",
              "gen_host_interactive.html",
            ],
            dir: generalDir,
          },
          {
            title: "Учёные-паразитологи",
            files: ["gen_scientists_contribution.html", "gen_scientists_interactive.html"],
            dir: generalDir,
          },
          {
            title: "Природная очаговость",
            files: [
              "gen_focality_pavlovsky.html",
              "gen_focality_structure.html",
              "gen_focality_landscape.html",
              "gen_focality_control.html",
              "gen_focality_creators.html",
              "gen_focality_interactive.html",
            ],
            dir: generalDir,
          },
        ],
      },
      {
        title: "Простейшие (Protozoa)",
        topics: [
          {
            title: "Общая характеристика простейших",
            files: [
              "prot_general_systematics.html",
              "prot_general_morphology.html",
              "prot_general_nutrition.html",
              "prot_general_reproduction.html",
              "prot_general_interactive.html",
            ],
            dir: protistsDir,
          },
          {
            title: "Геопротисты",
            files: [
              "prot_geo_amoeba.html",
              "prot_geo_giardia.html",
              "prot_geo_balantidium.html",
            ],
            dir: protistsDir,
          },
          {
            title: "Урок 1: Амёба, Лямблия, Трихомонада, Балантидий",
            files: [
              "prot_lesson1_amoeba.html",
              "prot_lesson1_giardia.html",
              "prot_lesson1_trichomonas.html",
              "prot_lesson1_balantidium.html",
              "prot_contagious_trichomonas.html",
            ],
            dir: protistsDir,
          },
          {
            title: "Биопротисты",
            files: [
              "prot_bio_leishmania.html",
              "prot_bio_plasmodium.html",
              "prot_bio_toxoplasma.html",
              "prot_bio_trypanosoma_brucei.html",
              "prot_bio_trypanosoma_cruzi.html",
              "prot_bio_kinetoplastid_forms.html",
            ],
            dir: protistsDir,
          },
          {
            title: "Практика и тесты по простейшим",
            files: ["prot_interactive_tasks.html", "prot_interactive_test.html"],
            dir: protistsDir,
          },
        ],
      },
      {
        title: "Гельминты (Helminths)",
        topics: [
          {
            title: "Теория гельминтологии",
            files: [
              "helm_theory_ismailov.html",
              "helm_theory_methods.html",
              "helm_theory_control.html",
              "helm_theory_skryabin.html",
              "helm_theory_interactive.html",
            ],
            dir: helminthsDir,
          },
          {
            title: "Классификация плоских и круглых червей",
            files: [
              "helm_flatworms_classification.html",
              "helm_roundworms_classification.html",
            ],
            dir: helminthsDir,
          },
          {
            title: "Урок 1: Трематоды (дигенетические сосальщики)",
            files: [
              "helm_lesson1_liver_fluke.html",
              "helm_lesson1_cat_fluke.html",
              "helm_lesson1_lancet_fluke.html",
              "helm_lesson1_lung_fluke.html",
              "helm_lesson1_schistosomes.html",
              "helm_lesson1_scheme.html",
              "helm_lesson1_interactive.html",
            ],
            dir: helminthsDir,
          },
          {
            title: "Урок 2: Цестоды (ленточные черви)",
            files: [
              "helm_lesson2_taenia_saginatus.html",
              "helm_lesson2_taenia_solium.html",
              "helm_lesson2_diphyllobothrium.html",
              "helm_lesson2_echinococcus.html",
              "helm_lesson2_alveococcus.html",
              "helm_lesson2_hymenolepis.html",
              "helm_lesson2_comparison_tapeworms.html",
              "helm_lesson2_final_table_cestodes.html",
              "helm_lesson2_interactive.html",
            ],
            dir: helminthsDir,
          },
          {
            title: "Урок 3: Нематоды (круглые черви)",
            files: [
              "helm_lesson3_ascaris.html",
              "helm_lesson3_trichuris.html",
              "helm_lesson3_enterobius.html",
              "helm_lesson3_trichinella.html",
              "helm_lesson3_ancylostoma_necator.html",
              "helm_lesson3_strongyloides.html",
              "helm_lesson3_filariae.html",
              "helm_lesson3_dracunculus.html",
              "helm_lesson3_final_table_nematodes.html",
              "helm_lesson3_interactive.html",
            ],
            dir: helminthsDir,
          },
          {
            title: "Практика и тесты по гельминтам",
            files: ["helm_interactive_tasks.html", "helm_interactive_test.html"],
            dir: helminthsDir,
          },
        ],
      },
      {
        title: "Арахноэнтомология (Arthropoda)",
        topics: [
          {
            title: "Общая характеристика членистоногих",
            files: ["arach_general_intro.html", "arach_general_aromor.html"],
            dir: arachnoDir,
          },
          {
            title: "Арахниды (Клещи)",
            files: [
              "arach_arachnida_overview.html",
              "arach_arachnida_general_ticks.html",
              "arach_arachnida_ixodid.html",
              "arach_arachnida_argasid.html",
              "arach_arachnida_demodex.html",
              "arach_arachnida_scabies.html",
              "arach_arachnida_comparison.html",
            ],
            dir: arachnoDir,
          },
          {
            title: "Насекомые (Insecta)",
            files: [
              "arach_insecta_overview.html",
              "arach_insecta_lice_general.html",
              "arach_insecta_lice_species.html",
              "arach_insecta_fleas.html",
              "arach_insecta_mosquitoes.html",
              "arach_insecta_flies_general.html",
              "arach_insecta_housefly_stablefly.html",
              "arach_insecta_tsetse.html",
              "arach_insecta_wolfart.html",
              "arach_insecta_bedbug.html",
              "arach_insecta_cockroaches.html",
              "arach_insecta_triatomine.html",
              "arach_insecta_ectoparasites.html",
              "arach_insecta_mechanical.html",
              "arach_insecta_specific_vectors.html",
            ],
            dir: arachnoDir,
          },
          {
            title: "Практика и тесты по арахноэнтомологии",
            files: ["arach_interactive_tasks.html", "arach_interactive_test.html"],
            dir: arachnoDir,
          },
        ],
      },
    ],
  };
}

function getChemistryStructure() {
  const chemDir = path.join(SOURCE_ROOT, "химия");
  return {
    title: "Химия",
    description: "Химия для медиков — растворы, анализ, окислительно-восстановительные методы, термодинамика, кинетика, равновесие, электрохимия",
    subject: "chemistry",
    sections: [
      {
        title: "Химия (интерактивные тренажёры)",
        topics: [
          { title: "Занятие 1. Растворы. Способы выражения концентраций", files: ["lesson-1.html"], dir: chemDir },
          { title: "Занятие 2. Количественный анализ / Нейтрализация", files: ["lesson-2.html"], dir: chemDir },
          { title: "Занятие 3. Оксидиметрические методы", files: ["lesson-3.html"], dir: chemDir },
          { title: "Занятие 4. Химическая термодинамика", files: ["lesson-4.html"], dir: chemDir },
          { title: "Занятие 5. Кинетика химических реакций", files: ["lesson-5.html"], dir: chemDir },
          { title: "Занятие 6. Химическое равновесие", files: ["lesson-6.html"], dir: chemDir },
          { title: "Занятие 7. Растворы 2.0", files: ["lesson-7.html"], dir: chemDir },
          { title: "Занятие ионные равновесия", files: ["lesson-8.html"], dir: chemDir },
          { title: "Занятие 9. Гомеостаз", files: ["lesson-9.html"], dir: chemDir },
          { title: "Занятие 10. Электрохимия", files: ["lesson-10.html"], dir: chemDir },
        ],
      },
    ],
  };
}

function getLatinStructure() {
  const latinDir = path.join(SOURCE_ROOT, "Латынь", "topics", "tema01");
  return {
    title: "Латынь (Медицинская терминология)",
    description: "Латинский язык для медицинских терминов — алфавит, фонетика, ударение, лексический минимум",
    subject: "latin",
    sections: [
      {
        title: "Анатомическая терминология",
        topics: [
          {
            title: "Тема 1. Латинский алфавит. Фонетика. Долгота и краткость слога. Правила ударения",
            files: ["theory.html", "practice.html", "vocab.html"],
            dir: latinDir,
          },
        ],
      },
    ],
  };
}

function getHistoryStructure() {
  const historyDir = path.join(SOURCE_ROOT, "история", "topics");
  return {
    title: "История России",
    description: "История России от Древней Руси до современности",
    subject: "history",
    sections: [
      {
        title: "Древняя Русь и Московское царство",
        topics: [
          {
            title: "Тема 1. Образование государства Русь",
            files: ["intro.html", "stage1.html", "stage2.html", "stage3.html", "stage4.html", "extra.html", "interactive.html"],
            dir: path.join(historyDir, "tema01"),
          },
          {
            title: "Тема 2. Русские земли XIII—XV вв.",
            files: ["intro.html", "stage1.html", "stage2.html", "stage3.html", "stage4.html", "extra.html", "interactive.html"],
            dir: path.join(historyDir, "tema02"),
          },
          {
            title: "Тема 3. Россия в XVI в. Иван IV",
            files: ["intro.html", "stage1.html", "stage2.html", "stage3.html", "extra.html", "interactive.html"],
            dir: path.join(historyDir, "tema03"),
          },
          {
            title: "Тема 4. Смутное время",
            files: ["intro.html", "stage1.html", "stage2.html", "stage3.html", "extra.html", "interactive.html"],
            dir: path.join(historyDir, "tema04"),
          },
          {
            title: "Тема 5. Россия в XVII в. Первые Романовы",
            files: ["intro.html", "stage1.html", "stage2.html", "stage3.html", "stage4.html", "stage5.html", "extra.html", "interactive.html"],
            dir: path.join(historyDir, "tema05"),
          },
        ],
      },
    ],
  };
}

// ============ FILE NAME TO TITLE ============

const FILE_TITLE_MAP = {
  // === Паразитология: Общая паразитология ===
  "gen_about_definition": "Определение паразитологии",
  "gen_about_distribution": "Распространение паразитов",
  "gen_about_origin": "Происхождение паразитизма",
  "gen_about_sections": "Разделы паразитологии",
  "gen_about_parasitology_interactive": "Интерактив: Общая паразитология",
  "gen_parasites_classification": "Классификация паразитов",
  "gen_parasites_invasion": "Инвазия и инфекция",
  "gen_parasites_lifecycles": "Жизненные циклы паразитов",
  "gen_parasites_interactive": "Интерактив: О паразитах",
  "gen_host_host_types": "Типы хозяев",
  "gen_host_interaction": "Взаимодействие паразита и хозяина",
  "gen_host_interspecific": "Межвидовые отношения",
  "gen_host_population": "Популяционная паразитология",
  "gen_host_parasitocenosis": "Паразитоценоз",
  "gen_host_disease_class": "Классификация заболеваний",
  "gen_host_interactive": "Интерактив: Паразит и хозяин",
  "gen_scientists_contribution": "Вклад учёных-паразитологов",
  "gen_scientists_interactive": "Интерактив: Учёные",
  "gen_focality_pavlovsky": "Природная очаговость Павловского",
  "gen_focality_structure": "Структура очагов",
  "gen_focality_landscape": "Ландшафтная очаговость",
  "gen_focality_control": "Контроль очагов",
  "gen_focality_creators": "Создатели теории очаговости",
  "gen_focality_interactive": "Интерактив: Очаговость",

  // === Паразитология: Простейшие ===
  "prot_general_systematics": "Систематика простейших",
  "prot_general_morphology": "Морфология простейших",
  "prot_general_nutrition": "Питание простейших",
  "prot_general_reproduction": "Размножение простейших",
  "prot_general_interactive": "Интерактив: Общая характеристика",
  "prot_geo_amoeba": "Амёба дизентерийная",
  "prot_geo_giardia": "Лямблия кишечная",
  "prot_geo_balantidium": "Балантидий кишечный",
  "prot_lesson1_amoeba": "Амёба",
  "prot_lesson1_giardia": "Лямблия",
  "prot_lesson1_trichomonas": "Трихомонада",
  "prot_lesson1_balantidium": "Балантидий",
  "prot_contagious_trichomonas": "Контагиозная трихомонада",
  "prot_bio_leishmania": "Лейшмании",
  "prot_bio_plasmodium": "Плазмодии (малярия)",
  "prot_bio_toxoplasma": "Токсоплазма",
  "prot_bio_trypanosoma_brucei": "Трипаносома Брюса",
  "prot_bio_trypanosoma_cruzi": "Трипаносома Крузи",
  "prot_bio_kinetoplastid_forms": "Формы кинетопластид",
  "prot_interactive_tasks": "Задачи по простейшим",
  "prot_interactive_test": "Тест по простейшим",

  // === Паразитология: Гельминты ===
  "helm_theory_ismailov": "Исмайлов — теория гельминтологии",
  "helm_theory_methods": "Методы диагностики",
  "helm_theory_control": "Меры борьбы с гельминтами",
  "helm_theory_skryabin": "Скрябин — эволюционная теория",
  "helm_theory_interactive": "Интерактив: Теория гельминтологии",
  "helm_flatworms_classification": "Плоские черви — классификация",
  "helm_roundworms_classification": "Круглые черви — классификация",
  "helm_lesson1_liver_fluke": "Печёночный сосальщик",
  "helm_lesson1_cat_fluke": "Кошачья двуустка",
  "helm_lesson1_lancet_fluke": "Ланцетовидная двуустка",
  "helm_lesson1_lung_fluke": "Лёгочный сосальщик",
  "helm_lesson1_schistosomes": "Шистосомы",
  "helm_lesson1_scheme": "Схемы жизненных циклов трематод",
  "helm_lesson1_interactive": "Интерактив: Трематоды",
  "helm_lesson2_taenia_saginatus": "Бычий цепень (Taenia saginata)",
  "helm_lesson2_taenia_solium": "Свиной цепень (Taenia solium)",
  "helm_lesson2_diphyllobothrium": "Широкий лентец",
  "helm_lesson2_echinococcus": "Эхинококк",
  "helm_lesson2_alveococcus": "Альвеококк",
  "helm_lesson2_hymenolepis": "Гименолепидоз (Hymenolepis nana)",
  "helm_lesson2_comparison_tapeworms": "Сравнение ленточных червей",
  "helm_lesson2_final_table_cestodes": "Сводная таблица цестод",
  "helm_lesson2_interactive": "Интерактив: Цестоды",
  "helm_lesson3_ascaris": "Аскарида (Ascaris lumbricoides)",
  "helm_lesson3_trichuris": "Власоглав (Trichuris trichiura)",
  "helm_lesson3_enterobius": "Острица (Enterobius vermicularis)",
  "helm_lesson3_trichinella": "Трихинелла (Trichinella spiralis)",
  "helm_lesson3_ancylostoma_necator": "Анкилостома и некатор",
  "helm_lesson3_strongyloides": "Стронгилоидес",
  "helm_lesson3_filariae": "Филярии",
  "helm_lesson3_dracunculus": "Дракункул (медуза)",
  "helm_lesson3_final_table_nematodes": "Сводная таблица нематод",
  "helm_lesson3_interactive": "Интерактив: Нематоды",
  "helm_interactive_tasks": "Задачи по гельминтам",
  "helm_interactive_test": "Тест по гельминтам",

  // === Паразитология: Арахноэнтомология ===
  "arach_general_intro": "Введение в арахноэнтомологию",
  "arach_general_aromor": "Морфология и систематика",
  "arach_arachnida_overview": "Обзор арахнид",
  "arach_arachnida_general_ticks": "Общая характеристика клещей",
  "arach_arachnida_ixodid": "Иксодовые клещи",
  "arach_arachnida_argasid": "Аргасовые клещи",
  "arach_arachnida_demodex": "Демодекс (уволочная железница)",
  "arach_arachnida_scabies": "Чесоточный клещ",
  "arach_arachnida_comparison": "Сравнение клещей",
  "arach_insecta_overview": "Обзор насекомых",
  "arach_insecta_lice_general": "Вши — общая характеристика",
  "arach_insecta_lice_species": "Виды вшей",
  "arach_insecta_fleas": "Блохи",
  "arach_insecta_mosquitoes": "Комары",
  "arach_insecta_flies_general": "Мухи — общая характеристика",
  "arach_insecta_housefly_stablefly": "Домашняя и осенняя муха",
  "arach_insecta_tsetse": "Муха цеце (Glossina)",
  "arach_insecta_wolfart": "Вольфартова муха",
  "arach_insecta_bedbug": "Клоп постельный",
  "arach_insecta_cockroaches": "Тараканы",
  "arach_insecta_triatomine": "Триатомовые клопы (трипаносомоносители)",
  "arach_insecta_ectoparasites": "Эктопаразиты",
  "arach_insecta_mechanical": "Механические переносчики",
  "arach_insecta_specific_vectors": "Специфические переносчики",
  "arach_interactive_tasks": "Задачи по арахноэнтомологии",
  "arach_interactive_test": "Тест по арахноэнтомологии",

  // === Химия ===
  "lesson-1": "Растворы и концентрации",
  "lesson-2": "Количественный анализ",
  "lesson-3": "Оксидиметрические методы",
  "lesson-4": "Химическая термодинамика",
  "lesson-5": "Кинетика химических реакций",
  "lesson-6": "Химическое равновесие",
  "lesson-7": "Растворы 2.0",
  "lesson-8": "Ионные равновесия",
  "lesson-9": "Гомеостаз",
  "lesson-10": "Электрохимия",

  // === Латынь ===
  "theory": "Теория",
  "practice": "Практика",
  "vocab": "Лексический минимум",

  // === История ===
  "intro": "Введение",
  "stage1": "Этап 1",
  "stage2": "Этап 2",
  "stage3": "Этап 3",
  "stage4": "Этап 4",
  "stage5": "Этап 5",
  "extra": "Дополнительный материал",
  "interactive": "Интерактив",
};

function fileNameToTitle(filename) {
  const base = path.basename(filename, ".html");
  if (FILE_TITLE_MAP[base]) return FILE_TITLE_MAP[base];
  // Fallback: convert underscores and hyphens to spaces, capitalize
  return base
    .replace(/_/g, " ")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bhtml\b/gi, "")
    .trim();
}

// ============ MAIN MIGRATION ============

async function login() {
  console.log("Logging in as admin...");
  const res = await apiRequest("POST", "/api/auth/login", {
    username: "admin",
    password: "admin123",
  });
  TOKEN = res.token || res.data?.token;
  if (!TOKEN) throw new Error("Failed to get auth token");
  console.log("  Logged in successfully");
}

async function deleteAllCourses() {
  console.log("\nDeleting existing courses...");
  const list = await apiRequest("GET", "/api/admin/courses?limit=100");
  const courses = list.courses || [];
  for (const c of courses) {
    console.log(`  Deleting course: ${c.title} (id=${c.id})`);
    await apiRequest("DELETE", `/api/admin/courses/${c.id}`);
  }
  console.log(`  Deleted ${courses.length} courses`);
}

async function createCourse(def) {
  console.log(`\nCreating course: ${def.title}`);
  const course = await apiRequest("POST", "/api/admin/courses", {
    title: def.title,
    description: def.description,
    subject: def.subject,
    isPublished: true,
  });
  console.log(`  Course created (id=${course.id})`);
  return course;
}

async function createSection(courseId, title, sortOrder) {
  const section = await apiRequest("POST", `/api/admin/courses/${courseId}/sections`, {
    title,
    sortOrder,
  });
  return section;
}

async function createTab(sectionId, title, sortOrder) {
  const tab = await apiRequest("POST", `/api/admin/sections/${sectionId}/tabs`, {
    title,
    sortOrder,
  });
  return tab;
}

async function createContent(tabId, title, html, css, js, sortOrder) {
  const content = await apiRequest("POST", `/api/admin/tabs/${tabId}/content`, {
    title: title || null,
    type: "html-code",
    data: { html, css, js },
    sortOrder: sortOrder || 0,
  });
  return content;
}

async function migrateCourse(courseDef) {
  const course = await createCourse(courseDef);
  let globalTabCount = 0;

  for (let si = 0; si < courseDef.sections.length; si++) {
    const sectionDef = courseDef.sections[si];
    console.log(`  Section: ${sectionDef.title}`);
    const section = await createSection(course.id, sectionDef.title, si);

    for (let ti = 0; ti < sectionDef.topics.length; ti++) {
      const topicDef = sectionDef.topics[ti];
      console.log(`    Tab: ${topicDef.title} (${topicDef.files.length} files)`);
      const tab = await createTab(section.id, topicDef.title, ti);

      for (let fi = 0; fi < topicDef.files.length; fi++) {
        const filename = topicDef.files[fi];
        const filePath = path.join(topicDef.dir, filename);

        if (!fs.existsSync(filePath)) {
          console.log(`      SKIP (not found): ${filename}`);
          continue;
        }

        try {
          const parsed = parseHtmlFile(filePath);
          const fileTitle = fileNameToTitle(filename);
          await createContent(tab.id, fileTitle, parsed.html, parsed.css, parsed.js, fi);
          console.log(`      OK: ${filename} (${parsed.html.length} chars html)`);
        } catch (err) {
          console.error(`      ERROR: ${filename}: ${err.message}`);
        }
      }

      globalTabCount++;
    }
  }

  console.log(`  Course "${courseDef.title}" complete: ${globalTabCount} tabs`);
  return course;
}

async function main() {
  const only = process.argv[2]; // e.g. chemistry | parasitology | history | latin
  try {
    await login();

    const all = [
      { key: "parasitology", def: getParasitologyStructure() },
      { key: "chemistry", def: getChemistryStructure() },
      { key: "latin", def: getLatinStructure() },
      { key: "history", def: getHistoryStructure() },
    ];

    const selected = only
      ? all.filter((c) => c.key === only || c.def.subject === only)
      : all;

    if (selected.length === 0) {
      throw new Error(`Unknown course filter: ${only}`);
    }

    if (!only) {
      await deleteAllCourses();
    } else {
      console.log(`\nDeleting existing courses for subject=${selected[0].def.subject}...`);
      const list = await apiRequest("GET", "/api/admin/courses?limit=100");
      const courses = list.courses || [];
      for (const c of courses) {
        if (c.subject === selected[0].def.subject) {
          console.log(`  Deleting course: ${c.title} (id=${c.id})`);
          await apiRequest("DELETE", `/api/admin/courses/${c.id}`);
        }
      }
    }

    let totalTabs = 0;
    for (const { def } of selected) {
      await migrateCourse(def);
      totalTabs += def.sections.reduce((sum, s) => sum + s.topics.length, 0);
    }

    console.log(`\n========================================`);
    console.log(`Migration complete!`);
    console.log(`  Courses: ${selected.length}`);
    console.log(`  Total tabs: ${totalTabs}`);
    console.log(`========================================`);
  } catch (err) {
    console.error("\nFATAL ERROR:", err);
    process.exit(1);
  }
}

main();
