import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();
const SOURCE_ROOT = process.env.SOURCE_ROOT || path.resolve(__dirname, "../../Pomogator.med_полный_сайт");

// ============================================================
// Types
// ============================================================
interface NavTab {
  id: string;
  title: string;
  tabs: string[];
}

interface NavSection {
  id: string;
  title: string;
  items: NavTab[];
}

interface ManifestEntry {
  sectionId: string;
  sectionTitle: string;
  title: string;
  totalTabs: number;
  readyTabs: number;
  ready: boolean;
  complete: boolean;
  tabs: { exists: boolean; isInteractive: boolean }[];
}

// ============================================================
// Helpers
// ============================================================
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[а-яё]/g, (c) => {
      const map: Record<string, string> = {
        а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo",
        ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
        н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
        ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
        ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
      };
      return map[c] || c;
    })
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function readFileIfExists(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    return null;
  }
}

function extractBodyContent(html: string): string {
  // Extract content between <body> tags, or return raw if no body
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (bodyMatch) return bodyMatch[1].trim();
  return html;
}

function stripScripts(html: string): string {
  return html.replace(/<script[\s\S]*?<\/script>/gi, "");
}

function stripStyles(html: string): string {
  return html.replace(/<style[\s\S]*?<\/style>/gi, "");
}
function fixImagePaths(html: string, courseSubject: string): string {
  // Fix relative image paths to absolute /uploads/ paths
  html = html.replace(/src="images\//g, `src="/uploads/${courseSubject}/`);
  html = html.replace(/src="topics\//g, `src="/uploads/${courseSubject}/topics/`);
  // Also fix srcset and background-image
  html = html.replace(/url\(['"]?images\//g, `url('/uploads/${courseSubject}/`);
  return html;
}


// ============================================================
// Subject: Parasitology
// ============================================================
const PARA_NAV: NavSection[] = [
  {
    id: "general", title: "Общая паразитология",
    items: [
      { id: "about_parasitology", title: "О паразитологии и паразитизме", tabs: ["Определение", "Разделы медицинской паразитологии", "Межвидовые связи в биоценозе и паразитизм", "Происхождение и распространение паразитизма", "Интерактив"] },
      { id: "about_parasites", title: "О паразитах", tabs: ["Классификация паразитов", "Жизненные циклы и феномен смены хозяев", "Инвазия: термины и пути заражения", "Интерактив"] },
      { id: "parasite_host", title: "Паразит и Хозяин", tabs: ["Межвидовые связи в биоцинозе и паразитизм", "Классификация болезней", "Виды хозяев", "Взаимодействие особей", "Популяционный уровень взаимодействия", "Паразитоценоз", "Интерактив"] },
      { id: "scientists", title: "Ученые", tabs: ["Вклад ученых", "Интерактив"] },
      { id: "natural_focality", title: "Природная очаговость", tabs: ["Учение Павловского", "Создатели учения", "Классификация и структура природного очага", "Ландшафтные зоны", "Принципы борьбы", "Интерактив"] },
    ],
  },
  {
    id: "protists", title: "Простейшие",
    items: [
      { id: "general_char", title: "Общая характеристика", tabs: ["Систематика", "Морфология", "Типы ассимиляции и способы питания", "Половое и бесполое размножение", "Интерактив"] },
      { id: "geoprotists", title: "Геопротисты", tabs: ["Дизентерийная амёба", "Лямблия кишечная", "Балантидий кишечный"] },
      { id: "contagious_protist", title: "Контагиозный протист", tabs: ["Урогенитальная трихомонада"] },
      { id: "bioprotists", title: "Биопротисты", tabs: ["Морфологические формы кинетопластидных", "Лейшмании", "Trypanosoma brucei", "Trypanosoma cruzi", "Малярийный плазмодий", "Токсоплазма"] },
      { id: "protists_interactive", title: "Интерактив", tabs: ["Тест", "Задачи"] },
    ],
  },
  {
    id: "helminths", title: "Гельминты",
    items: [
      { id: "helminth_theory", title: "Теория", tabs: ["Методы гельминтоовоскопии", "Учение Скрябина", "Организация борьбы", "Исаев Л.М.", "Интерактив"] },
      { id: "helminth_flatworms", title: "Тип Плоские черви", tabs: ["Классификация и характерные черты организации"] },
      { id: "helminth_lesson1", title: "Занятие 1", tabs: ["Печеночный сос.", "Кошачий сос.", "Ланцетовидный сос.", "Легочный сос.", "Шистосомы", "Общая схема", "Интерактив"] },
      { id: "helminth_lesson2", title: "Занятие 2", tabs: ["Бычий цепень", "Свиной цепень", "Широкий лентец", "📊 Сравнительная таблица (бычий, свиной, широкий)", "Карликовый цепень", "Альвеококк", "Эхинококк", "📊 Итоговая таблица всех цестод", "Интерактив"] },
      { id: "helminth_roundworms", title: "Тип Круглые черви", tabs: ["Классификация и характерные черты организации"] },
      { id: "helminth_lesson3", title: "Занятие 3", tabs: ["Аскарида", "Острица", "Власоглав", "Анкилостома", "Угрица кишечная", "Трихинелла", "Ришта", "Филярии", "📊 Итоговая таблица нематод", "Интерактив"] },
      { id: "helminths_interactive", title: "Интерактив", tabs: ["Тест", "Задачи"] },
    ],
  },
  {
    id: "arachno", title: "Арахноэнтомология",
    items: [
      { id: "arachno_general_arthropods", title: "Общая характеристика членистоногих", tabs: ["Общая характеристика и медицинское значение", "Ароморфозы и идиоадаптации"] },
      { id: "arachno_arachnida", title: "Класс паукообразные", tabs: ["Общая характеристика класса", "Общая характеристика клещей", "Сравнительная таблица клещей", "Иксодовые клещи", "Аргасовые клещи", "Чесоточный зудень", "Железница угревая"] },
      { id: "arachno_insecta", title: "Класс насекомые", tabs: ["Общая характеристика класса", "Специфические переносчики", "Механические переносчики", "Эктопаразиты", "Комары и Москиты", "Общая характеристика вшей", "Три вида вшей", "Постельный клоп", "Поцелуйный клоп", "Блохи", "Тараканы", "Общая характеристика мух", "Муха Це-це", "Домашнаяя муха и Осенняя жигалка", "Вольфартова муха"] },
      { id: "arachno_interactive", title: "Интерактив", tabs: ["Тест", "Задачи"] },
    ],
  },
  {
    id: "ecology", title: "Основы экологии",
    items: [
      { id: "ecology_49", title: "Вопрос 49", tabs: ["Определение экологии", "Среда и факторы", "Экосистема и биоценоз", "Интерактив"] },
      { id: "ecology_50", title: "Вопрос 50", tabs: ["Биотические взаимоотношения", "Экологические стратегии", "Интерактив"] },
      { id: "ecology_51", title: "Вопрос 51", tabs: ["Теория экологической ниши"] },
      { id: "ecology_53", title: "Вопрос 53", tabs: ["Экология человека", "Закон взаимодействия", "Факторы риска", "Интерактив"] },
      { id: "ecology_54", title: "Вопрос 54", tabs: ["Адаптация человека", "Хронология адаптивных типов", "Интерактив"] },
      { id: "ecology_55", title: "Вопрос 55", tabs: ["Экологический кризис и риск", "Классификация кризисов", "Основные проблемы", "Интерактив"] },
      { id: "ecology_56", title: "Вопрос 56", tabs: ["Радиация как фактор", "Защитные механизмы", "Радиация в медицине", "Радиационный гормезис", "Интерактив"] },
    ],
  },
];

const PARA_FILE_MAP: Record<string, string[]> = {
  about_parasitology: ["general/gen_about_definition.html", "general/gen_about_sections.html", "general/gen_about_origin.html", "general/gen_about_distribution.html", "general/gen_about_parasitology_interactive.html"],
  about_parasites: ["general/gen_parasites_classification.html", "general/gen_parasites_lifecycles.html", "general/gen_parasites_invasion.html", "general/gen_parasites_interactive.html"],
  parasite_host: ["general/gen_host_interspecific.html", "general/gen_host_disease_class.html", "general/gen_host_host_types.html", "general/gen_host_interaction.html", "general/gen_host_population.html", "general/gen_host_parasitocenosis.html", "general/gen_host_interactive.html"],
  scientists: ["general/gen_scientists_contribution.html", "general/gen_scientists_interactive.html"],
  natural_focality: ["general/gen_focality_pavlovsky.html", "general/gen_focality_creators.html", "general/gen_focality_structure.html", "general/gen_focality_landscape.html", "general/gen_focality_control.html", "general/gen_focality_interactive.html"],
  general_char: ["protists/prot_general_systematics.html", "protists/prot_general_morphology.html", "protists/prot_general_nutrition.html", "protists/prot_general_reproduction.html", "protists/prot_general_interactive.html"],
  geoprotists: ["protists/prot_geo_amoeba.html", "protists/prot_geo_giardia.html", "protists/prot_geo_balantidium.html"],
  contagious_protist: ["protists/prot_contagious_trichomonas.html"],
  bioprotists: ["protists/prot_bio_kinetoplastid_forms.html", "protists/prot_bio_leishmania.html", "protists/prot_bio_trypanosoma_brucei.html", "protists/prot_bio_trypanosoma_cruzi.html", "protists/prot_bio_plasmodium.html", "protists/prot_bio_toxoplasma.html"],
  protists_interactive: ["protists/prot_interactive_test.html", "protists/prot_interactive_tasks.html"],
  helminth_theory: ["helminths/helm_theory_methods.html", "helminths/helm_theory_skryabin.html", "helminths/helm_theory_control.html", "helminths/helm_theory_ismailov.html", "helminths/helm_theory_interactive.html"],
  helminth_flatworms: ["helminths/helm_flatworms_classification.html"],
  helminth_lesson1: ["helminths/helm_lesson1_liver_fluke.html", "helminths/helm_lesson1_cat_fluke.html", "helminths/helm_lesson1_lancet_fluke.html", "helminths/helm_lesson1_lung_fluke.html", "helminths/helm_lesson1_schistosomes.html", "helminths/helm_lesson1_scheme.html", "helminths/helm_lesson1_interactive.html"],
  helminth_lesson2: ["helminths/helm_lesson2_taenia_saginatus.html", "helminths/helm_lesson2_taenia_solium.html", "helminths/helm_lesson2_diphyllobothrium.html", "helminths/helm_lesson2_comparison_tapeworms.html", "helminths/helm_lesson2_hymenolepis.html", "helminths/helm_lesson2_alveococcus.html", "helminths/helm_lesson2_echinococcus.html", "helminths/helm_lesson2_final_table_cestodes.html", "helminths/helm_lesson2_interactive.html"],
  helminth_roundworms: ["helminths/helm_roundworms_classification.html"],
  helminth_lesson3: ["helminths/helm_lesson3_ascaris.html", "helminths/helm_lesson3_enterobius.html", "helminths/helm_lesson3_trichuris.html", "helminths/helm_lesson3_ancylostoma_necator.html", "helminths/helm_lesson3_strongyloides.html", "helminths/helm_lesson3_trichinella.html", "helminths/helm_lesson3_dracunculus.html", "helminths/helm_lesson3_filariae.html", "helminths/helm_lesson3_final_table_nematodes.html", "helminths/helm_lesson3_interactive.html"],
  helminths_interactive: ["helminths/helm_interactive_test.html", "helminths/helm_interactive_tasks.html"],
  arachno_general_arthropods: ["arachno/arach_general_intro.html", "arachno/arach_general_aromor.html"],
  arachno_arachnida: ["arachno/arach_arachnida_overview.html", "arachno/arach_arachnida_general_ticks.html", "arachno/arach_arachnida_comparison.html", "arachno/arach_arachnida_ixodid.html", "arachno/arach_arachnida_argasid.html", "arachno/arach_arachnida_scabies.html", "arachno/arach_arachnida_demodex.html"],
  arachno_insecta: ["arachno/arach_insecta_overview.html", "arachno/arach_insecta_specific_vectors.html", "arachno/arach_insecta_mechanical.html", "arachno/arach_insecta_ectoparasites.html", "arachno/arach_insecta_mosquitoes.html", "arachno/arach_insecta_lice_general.html", "arachno/arach_insecta_lice_species.html", "arachno/arach_insecta_bedbug.html", "arachno/arach_insecta_triatomine.html", "arachno/arach_insecta_fleas.html", "arachno/arach_insecta_cockroaches.html", "arachno/arach_insecta_flies_general.html", "arachno/arach_insecta_tsetse.html", "arachno/arach_insecta_housefly_stablefly.html", "arachno/arach_insecta_wolfart.html"],
  arachno_interactive: ["arachno/arach_interactive_test.html", "arachno/arach_interactive_tasks.html"],
  ecology_49: ["ecology/ecology_49_definition.html", "ecology/ecology_49_factors.html", "ecology/ecology_49_ecosystem.html", "ecology/ecology_49_interactive.html"],
  ecology_50: ["ecology/ecology_50_relationships.html", "ecology/ecology_50_strategies.html", "ecology/ecology_50_interactive.html"],
  ecology_51: ["ecology/ecology_51_niche.html"],
  ecology_53: ["ecology/ecology_53_human_ecology.html", "ecology/ecology_53_law.html", "ecology/ecology_53_risk_factors.html", "ecology/ecology_53_interactive.html"],
  ecology_54: ["ecology/ecology_54_adaptation.html", "ecology/ecology_54_chronology.html", "ecology/ecology_54_interactive.html"],
  ecology_55: ["ecology/ecology_55_crisis.html", "ecology/ecology_55_classification.html", "ecology/ecology_55_problems.html", "ecology/ecology_55_interactive.html"],
  ecology_56: ["ecology/ecology_56_radiation.html", "ecology/ecology_56_defense.html", "ecology/ecology_56_medicine.html", "ecology/ecology_56_hormesis.html", "ecology/ecology_56_interactive.html"],
};

// ============================================================
// Subject: History
// ============================================================
const HISTORY_NAV: NavSection[] = [
  {
    id: "ancient", title: "Древняя Русь и Московское царство",
    items: [
      { id: "tema01", title: "Образование государства Русь во второй половине IX — первой трети XI в.", tabs: ["Краткий конспект", "Первый этап", "Второй этап", "Третий этап", "Четвёртый этап", "Доп. информация", "Интерактив"] },
      { id: "tema02", title: "Русские земли в середине XIII — XV вв. Образование Российского государства.", tabs: ["Краткий конспект", "Монгольское нашествие", "Возвышение Москвы", "Формирование гос-ва и свержение ига", "Изменение соц. структуры", "Доп. информация", "Интерактив"] },
      { id: "tema03", title: "Россия в XVI в. Внутренняя и внешняя политика Ивана IV.", tabs: ["Краткий конспект", "Реформы Ивана Грозного", "Опричнина", "Внешняя политика", "Доп. информация", "Интерактив"] },
      { id: "tema04", title: "Россия на рубеже XVI—XVII вв. Смутное время.", tabs: ["Краткий конспект", "Причины начала Смуты", "Эпоха самозванцев и интервенция", "Ополчения и избрание династии", "Итоги Смуты", "Интерактив"] },
      { id: "tema05", title: "Россия в XVII в.: первые Романовы на российском престоле.", tabs: ["Краткий конспект", "Утверждение самодержавия", "Крепостное право", "Бунташный век", "Подчинение церкви", "Внешняя политика", "Интерактив"] },
    ],
  },
  {
    id: "empire18", title: "Российская империя XVIII века",
    items: [
      { id: "tema06", title: "Россия в эпоху преобразований Петра I.", tabs: ["Материалы"] },
      { id: "tema07", title: "Россия в XVIII в.: от дворцовых переворотов к политике Просвещенного абсолютизма.", tabs: ["Материалы"] },
    ],
  },
  {
    id: "empire19", title: "Российская империя XIX — начала XX в.",
    items: [
      { id: "tema08", title: "Внутренняя и внешняя политика Александра I.", tabs: ["Материалы"] },
      { id: "tema09", title: "Россия в эпоху Николая I.", tabs: ["Материалы"] },
      { id: "tema10", title: "Время Великих реформ Александра II. Политика Александра III.", tabs: ["Материалы"] },
      { id: "tema11", title: "Российская империя на рубеже XIX — начала XX вв. Первая российская революция.", tabs: ["Материалы"] },
      { id: "tema12", title: "Российская империя в 1907—1914 гг.", tabs: ["Материалы"] },
      { id: "tema13", title: "Россия в Первой мировой войне.", tabs: ["Материалы"] },
      { id: "tema14", title: "Наука и культура России XVIII — начала XX в.", tabs: ["Материалы"] },
    ],
  },
  {
    id: "ussr", title: "СССР",
    items: [
      { id: "tema15", title: "Великая Российская революция 1917—1922 гг. Создание СССР.", tabs: ["Материалы"] },
      { id: "tema16", title: "От Новой экономической политики к индустриализации (1920—1930-е гг.).", tabs: ["Материалы"] },
      { id: "tema17", title: "Внешняя политика СССР в 1920—1930-е гг.", tabs: ["Материалы"] },
      { id: "tema18", title: "Великая Отечественная война.", tabs: ["Материалы"] },
      { id: "tema19", title: "Послевоенный период.", tabs: ["Материалы"] },
      { id: "tema20", title: "СССР в середине 1950-х — первой половине 1960-х годов.", tabs: ["Материалы"] },
      { id: "tema21", title: "СССР во второй половине 1960-х — первой половине 1980-х годов.", tabs: ["Материалы"] },
      { id: "tema22", title: "Политика Перестройки в СССР. Образование Российской Федерации.", tabs: ["Материалы"] },
      { id: "tema23", title: "Цивилизационные достижения в советский период.", tabs: ["Материалы"] },
      { id: "tema24", title: "Культурное пространство в XX — начале XXI вв.", tabs: ["Материалы"] },
    ],
  },
  {
    id: "modern", title: "Современная Россия",
    items: [
      { id: "tema25", title: "Либеральные экономические реформы 1990-х гг. и их результаты.", tabs: ["Материалы"] },
      { id: "tema26", title: "Социально-экономическое развитие Российской Федерации в XXI в.", tabs: ["Материалы"] },
      { id: "tema27", title: "Политическое развитие Российской Федерации.", tabs: ["Материалы"] },
      { id: "tema28", title: "Внешняя политика России в 1990-е гг.", tabs: ["Материалы"] },
    ],
  },
];

const HISTORY_FILE_MAP: Record<string, string[]> = {
  tema01: ["topics/tema01/intro.html", "topics/tema01/stage1.html", "topics/tema01/stage2.html", "topics/tema01/stage3.html", "topics/tema01/stage4.html", "topics/tema01/extra.html", "topics/tema01/interactive.html"],
  tema02: ["topics/tema02/intro.html", "topics/tema02/stage1.html", "topics/tema02/stage2.html", "topics/tema02/stage3.html", "topics/tema02/stage4.html", "topics/tema02/extra.html", "topics/tema02/interactive.html"],
  tema03: ["topics/tema03/intro.html", "topics/tema03/stage1.html", "topics/tema03/stage2.html", "topics/tema03/stage3.html", "topics/tema03/extra.html", "topics/tema03/interactive.html"],
  tema04: ["topics/tema04/intro.html", "topics/tema04/stage1.html", "topics/tema04/stage2.html", "topics/tema04/stage3.html", "topics/tema04/stage4.html", "topics/tema04/interactive.html"],
  tema05: ["topics/tema05/intro.html", "topics/tema05/stage1.html", "topics/tema05/stage2.html", "topics/tema05/stage3.html", "topics/tema05/stage4.html", "topics/tema05/stage5.html", "topics/tema05/interactive.html"],
};

// ============================================================
// Subject: Latin
// ============================================================
const LATIN_NAV: NavSection[] = [
  {
    id: "anatomy", title: "Анатомическая терминология",
    items: [
      { id: "tema01", title: "Латинский алфавит. Фонетика. Долгота и краткость слога. Правила ударения", tabs: ["Теория", "Практика", "Лексический минимум"] },
      { id: "tema02", title: "Структура анатомического термина. Имя существительное.", tabs: ["Материалы"] },
      { id: "tema03", title: "Существительное в формах единственного и множественного числа.", tabs: ["Материалы"] },
      { id: "tema04", title: "Имя прилагательное. Грамматические категории.", tabs: ["Материалы"] },
      { id: "tema05", title: "Имя прилагательное. Термины с согласованным определением.", tabs: ["Материалы"] },
      { id: "tema06", title: "Степени сравнения имён прилагательных", tabs: ["Материалы"] },
      { id: "tema07", title: "Префиксальные и сложные прилагательные.", tabs: ["Материалы"] },
      { id: "tema08", title: "Самоподготовка к контрольной работе", tabs: ["Материалы"] },
      { id: "tema09", title: "Третье склонение существительных.", tabs: ["Материалы"] },
      { id: "tema10", title: "Третье склонение: мужской род.", tabs: ["Материалы"] },
      { id: "tema11", title: "Третье склонение: женский род", tabs: ["Материалы"] },
      { id: "tema12", title: "Третье склонение: средний род", tabs: ["Материалы"] },
      { id: "tema13", title: "Самоподготовка к итоговой контрольной работе", tabs: ["Материалы"] },
      { id: "tema14", title: "Причастия в анатомической терминологии", tabs: ["Материалы"] },
      { id: "tema15", title: "Числительные в анатомической терминологии", tabs: ["Материалы"] },
    ],
  },
];

const LATIN_FILE_MAP: Record<string, string[]> = {
  tema01: ["topics/tema01/theory.html", "topics/tema01/practice.html", "topics/tema01/vocab.html"],
};

// ============================================================
// Subject: Chemistry
// ============================================================
const CHEMISTRY_LESSONS = [
  { id: "lesson-1", number: 1, title: "Растворы. Способы выражения концентраций", totalItems: 75, menuKeys: ["tasks1", "tasks2", "tests1", "tests2"] },
  { id: "lesson-2", number: 2, title: "Основы количественного анализа. Метод нейтрализации", totalItems: 65, menuKeys: ["tasks1", "tasks2", "tests1", "tests2"] },
  { id: "lesson-3", number: 3, title: "Методы оксидиметрии", totalItems: 70, menuKeys: ["tasks1_1", "tasks1_2", "tasks1_3", "tasks2", "tasks3", "tasks4_8", "tests1", "tests2"] },
  { id: "lesson-4", number: 4, title: "Химическая термодинамика", totalItems: 30, menuKeys: ["tasks1", "tasks2", "tests1", "tests2"] },
  { id: "lesson-5", number: 5, title: "Кинетика реакций", totalItems: 37, menuKeys: ["tasks1", "tasks2", "tasks3", "tests1", "tests2", "tests3"] },
  { id: "lesson-6", number: 6, title: "Химическое равновесие", totalItems: 33, menuKeys: ["tasks1", "tasks2", "tests1", "tests2"] },
  { id: "lesson-7", number: 7, title: "Растворы 2.0", totalItems: 41, menuKeys: ["tasks1", "tasks2", "tasks3", "tests1", "tests2"] },
  { id: "lesson-8", number: 8, title: "Ионные равновесия", totalItems: 68, menuKeys: ["questions", "tasks1", "tasks2", "tests1", "tests2"] },
  { id: "lesson-9", number: 9, title: "Гомеостаз", totalItems: 84, menuKeys: ["questions", "tasks1", "tasks2", "tasks3", "tests1", "tests2", "tests3"] },
  { id: "lesson-10", number: 10, title: "Электрохимия", totalItems: 66, menuKeys: ["questions", "tasks", "tests1", "tests2"] },
];

// ============================================================
// Seed Functions
// ============================================================

async function seedAdmin() {
  const existing = await prisma.user.findUnique({ where: { username: "admin" } });
  if (existing) {
    console.log("Admin user already exists, skipping");
    return existing;
  }

  const passwordHash = await bcrypt.hash("admin123", 10);
  const admin = await prisma.user.create({
    data: { username: "admin", passwordHash, role: "ADMIN" },
  });
  console.log("Created admin user (admin / admin123)");
  return admin;
}

async function seedSPASubject(
  subject: string,
  courseTitle: string,
  courseDescription: string,
  navData: NavSection[],
  fileMap: Record<string, string[]>,
  sourceSubdir: string
) {
  console.log(`\n--- Seeding: ${courseTitle} ---`);

  const slug = slugify(courseTitle);
  const existingCourse = await prisma.course.findUnique({ where: { slug } });
  if (existingCourse) {
    console.log(`  Deleting existing course "${courseTitle}" (id=${existingCourse.id})...`);
    await prisma.course.delete({ where: { id: existingCourse.id } });
  }

  const course = await prisma.course.create({
    data: {
      slug,
      title: courseTitle,
      description: courseDescription,
      subject,
      isPublished: true,
    },
  });
  console.log(`  Created course: ${course.title} (id=${course.id})`);

  let sectionOrder = 0;
  for (const section of navData) {
    const dbSection = await prisma.section.create({
      data: {
        courseId: course.id,
        title: section.title,
        sortOrder: sectionOrder++,
      },
    });

    let tabOrder = 0;
    for (const item of section.items) {
      const files = fileMap[item.id] || [];

      const dbTab = await prisma.tab.create({
        data: {
          sectionId: dbSection.id,
          title: item.title,
          sortOrder: tabOrder++,
        },
      });

      // Load content fragments
      let contentOrder = 0;
      for (let i = 0; i < files.length; i++) {
        const filePath = path.join(SOURCE_ROOT, sourceSubdir, files[i]);
        const html = readFileIfExists(filePath);
        if (!html) {
          // Create placeholder for missing file
          await prisma.content.create({
            data: {
              tabId: dbTab.id,
              title: item.tabs[i] || `Параграф ${i + 1}`,
              type: "text",
              data: { html: `<p class="placeholder">Контент загружается...</p>`, missing: true, originalPath: files[i] },
              sortOrder: contentOrder++,
            },
          });
          continue;
        }

        const cleaned = fixImagePaths(stripScripts(stripStyles(extractBodyContent(html))), subject);

        // Check if this is an interactive tab
        const isInteractive = i === files.length - 1 && (
          item.tabs[i]?.includes("Интерактив") ||
          item.tabs[i] === "Тест" ||
          item.tabs[i] === "Задачи"
        );

        // Extract inline scripts for interactive content
        const scriptMatches = html.match(/<script>([\s\S]*?)<\/script>/gi);
        let exercises = null;
        if (isInteractive && scriptMatches) {
          const exerciseScripts = scriptMatches
            .map((s) => s.replace(/<\/?script>/gi, ""))
            .filter((s) => s.trim().length > 0);
          if (exerciseScripts.length > 0) {
            exercises = { scripts: exerciseScripts };
          }
        }

        const contentData: any = {
          tabId: dbTab.id,
          title: item.tabs[i] || `Параграф ${i + 1}`,
          type: isInteractive ? "interactive" : "text",
          data: { html: cleaned },
          sortOrder: contentOrder++,
        };
        if (exercises) {
          contentData.data = { ...contentData.data, exercises };
        }

        await prisma.content.create({ data: contentData });
      }

      // If no files mapped but tabs exist, create placeholder content
      if (files.length === 0) {
        for (let i = 0; i < item.tabs.length; i++) {
          await prisma.content.create({
            data: {
              tabId: dbTab.id,
              title: item.tabs[i],
              type: "text",
              data: { html: `<p class="placeholder">Материалы готовятся...</p>` },
              sortOrder: contentOrder++,
            },
          });
        }
      }
    }
  }

  console.log(`  Done: ${course.title}`);
}

async function seedChemistry() {
  console.log(`\n--- Seeding: Химия (Тренажёр) ---`);

  const slug = slugify("Химия (Тренажёр)");
  const existingCourse = await prisma.course.findUnique({ where: { slug } });
  if (existingCourse) {
    console.log(`  Course already exists, skipping`);
    return;
  }

  const course = await prisma.course.create({
    data: {
      slug,
      title: "Химия (Тренажёр)",
      description: "10 занятий · Интерактивный тренажёр по химии",
      subject: "chemistry",
      isPublished: true,
    },
  });
  console.log(`  Created course: ${course.title} (id=${course.id})`);

  const lessonsSection = await prisma.section.create({
    data: { courseId: course.id, title: "Занятия", sortOrder: 0 },
  });

  for (const lesson of CHEMISTRY_LESSONS) {
    const dbTab = await prisma.tab.create({
      data: {
        sectionId: lessonsSection.id,
        title: lesson.title,
        sortOrder: lesson.number - 1,
      },
    });

    const filePath = path.join(SOURCE_ROOT, "химия", `${lesson.id}.html`);
    const html = readFileIfExists(filePath);

    if (html) {
      // Extract LESSON and data objects
      const lessonMatch = html.match(/const LESSON\s*=\s*(\{[\s\S]*?\});/);
      const dataMatch = html.match(/const data\s*=\s*(\{[\s\S]*?\});/);

      let lessonMeta = null;
      let exercisesData = null;

      if (lessonMatch) {
        try {
          lessonMeta = JSON.parse(lessonMatch[1]);
        } catch { /* skip */ }
      }

      if (dataMatch) {
        try {
          exercisesData = JSON.parse(dataMatch[1]);
        } catch {
          // data contains HTML strings with special chars, try eval-like approach
          // Store raw for now
          exercisesData = { raw: dataMatch[1].substring(0, 50000) };
        }
      }

      // Store menu structure
      await prisma.content.create({
        data: {
          tabId: dbTab.id,
          type: "lesson-meta",
          data: {
            lessonId: lesson.id,
            lessonNumber: lesson.number,
            totalItems: lesson.totalItems,
            menuKeys: lesson.menuKeys,
            lessonMeta,
          },
          sortOrder: 0,
        },
      });

      // Store exercise data
      if (exercisesData) {
        await prisma.content.create({
          data: {
            tabId: dbTab.id,
            type: "exercises",
            data: exercisesData,
            sortOrder: 1,
          },
        });
      }
    } else {
      await prisma.content.create({
        data: {
          tabId: dbTab.id,
          type: "text",
          data: { html: `<p class="placeholder">Занятие готовится...</p>` },
          sortOrder: 0,
        },
      });
    }
  }

  // Reference tables section
  const tablesSection = await prisma.section.create({
    data: { courseId: course.id, title: "Справочные таблицы", sortOrder: 1 },
  });

  const tablesTab = await prisma.tab.create({
    data: { sectionId: tablesSection.id, title: "Интерактивные справочные таблицы", sortOrder: 0 },
  });

  const tablesDataPath = path.join(SOURCE_ROOT, "химия", "tables-data.js");
  const tablesHtmlPath = path.join(SOURCE_ROOT, "химия", "tables.html");
  const tablesJs = readFileIfExists(tablesDataPath);
  const tablesHtml = readFileIfExists(tablesHtmlPath);

  if (tablesJs || tablesHtml) {
    const jsMatch = tablesJs?.match(/const\s+tablesData\s*=\s*(\{[\s\S]*?\});/);
    let tablesStructured = null;
    if (jsMatch) {
      try {
        tablesStructured = JSON.parse(jsMatch[1]);
      } catch {
        tablesStructured = { raw: jsMatch[1].substring(0, 100000) };
      }
    }

    await prisma.content.create({
      data: {
        tabId: tablesTab.id,
        type: "reference-tables",
        data: {
          html: tablesHtml ? stripScripts(stripStyles(extractBodyContent(tablesHtml))) : "",
          tablesData: tablesStructured,
        },
        sortOrder: 0,
      },
    });
  }

  console.log(`  Done: ${course.title}`);
}

// ============================================================
// Main
// ============================================================
async function main() {
  console.log("=== Pomogator.med Seed Script ===\n");

  // Ensure upload directory exists
  const uploadDir = process.env.UPLOAD_DIR || "./uploads";
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  // 1. Create admin user
  await seedAdmin();

  // 2. Seed Parasitology
  await seedSPASubject(
    "parasitology",
    "Паразитология",
    "Полный курс по паразитологии: общая паразитология, простейшие, гельминты, арахноэнтомология, экология",
    PARA_NAV,
    PARA_FILE_MAP,
    "Паразитология"
  );

  // 3. Seed History
  await seedSPASubject(
    "history",
    "История России",
    "Курс по истории России от Древней Руси до современности",
    HISTORY_NAV,
    HISTORY_FILE_MAP,
    "история"
  );

  // 4. Seed Latin
  await seedSPASubject(
    "latin",
    "Латынь",
    "Латинский язык для медицинских терминов",
    LATIN_NAV,
    LATIN_FILE_MAP,
    "Латынь"
  );

  // 5. Seed Chemistry
  await seedChemistry();

  // 6. Copy images
  console.log("\n--- Copying images ---");
  const imageDirs = [
    { src: "Паразитология/images", dest: "parasitology" },
  ];

  for (const { src, dest } of imageDirs) {
    const srcPath = path.join(SOURCE_ROOT, src);
    if (!fs.existsSync(srcPath)) continue;

    const destPath = path.join(uploadDir, dest);
    if (!fs.existsSync(destPath)) {
      fs.mkdirSync(destPath, { recursive: true });
    }

    const copyDir = (from: string, to: string) => {
      const entries = fs.readdirSync(from, { withFileTypes: true });
      for (const entry of entries) {
        const fromPath = path.join(from, entry.name);
        const toPath = path.join(to, entry.name);
        if (entry.isDirectory()) {
          fs.mkdirSync(toPath, { recursive: true });
          copyDir(fromPath, toPath);
        } else {
          fs.copyFileSync(fromPath, toPath);
        }
      }
    };

    copyDir(srcPath, destPath);
    console.log(`  Copied: ${src} -> uploads/${dest}`);
  }

  // Copy history media
  const historyMediaSrc = path.join(SOURCE_ROOT, "история");
  for (const tema of ["tema01", "tema02", "tema03", "tema04", "tema05"]) {
    const mediaPath = path.join(historyMediaSrc, "topics", tema, "media");
    if (!fs.existsSync(mediaPath)) continue;
    const destMedia = path.join(uploadDir, "history", tema, "media");
    fs.mkdirSync(destMedia, { recursive: true });
    const entries = fs.readdirSync(mediaPath);
    for (const entry of entries) {
      fs.copyFileSync(path.join(mediaPath, entry), path.join(destMedia, entry));
    }
    console.log(`  Copied: история/topics/${tema}/media`);
  }

  // Copy latin media
  const latinMediaSrc = path.join(SOURCE_ROOT, "Латынь", "topics", "tema01");
  if (fs.existsSync(latinMediaSrc)) {
    const entries = fs.readdirSync(latinMediaSrc);
    for (const entry of entries) {
      if (entry.endsWith(".html")) continue;
      const src = path.join(latinMediaSrc, entry);
      const dest = path.join(uploadDir, "latin", "tema01");
      fs.mkdirSync(dest, { recursive: true });
      fs.copyFileSync(src, path.join(dest, entry));
    }
    console.log(`  Copied: Латынь/topics/tema01 media`);
  }

  console.log("\n=== Seed complete! ===");
  console.log("Admin credentials: admin / admin123");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
