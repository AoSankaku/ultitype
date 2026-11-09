import { translate } from "./locale-messages";
import type { AppLanguage } from "./types";
import type { additionalThemeCatalog, dailyAndAcademicThemeCatalog } from "@/src/lib/challenge-theme-catalog";

type ThemeMetadata = { id: string; label: string };

// English fallback for newly added metadata until locale-specific translations are supplied.
const additionalEnglishLabels = {
  diary: "Diary", email: "Email", backup: "Backups", security: "Security", dolls: "Dolls", sea: "The sea",
  "summer-vacation": "Summer vacation", "winter-vacation": "Winter vacation", obon: "Obon",
  "spring-vacation": "Spring vacation", studying: "Studying", "live-music": "Live music",
  "japanese-paintings": "Japanese paintings", "world-paintings": "World paintings", psychology: "Psychology",
  linguistics: "Linguistics", statistics: "Statistics", investing: "Investing", "insect-collecting": "Insect collecting",
  "mountain-hiking": "Mountain hiking", "optical-discs": "DVDs and CDs", condiments: "Condiments", zoo: "Zoos",
  calculator: "Calculators", stationery: "Stationery", "online-shopping": "Online shopping",
  cryptocurrency: "Cryptocurrency", "university-systems": "University systems", "university-life": "University life",
  "earthquake-evacuation": "Earthquakes and evacuation", websites: "Websites", blogs: "Blogs",
  "app-development": "App development", "household-budget": "Household budgeting", savings: "Saving money",
  "home-bath": "Baths at home", "public-bath": "Public baths", "hot-springs": "Hot springs",
} satisfies Record<(typeof additionalThemeCatalog)[number][0], string>;

const dailyAndAcademicEnglishLabels = {
  "rice-side-dishes": "Side dishes for rice", "healthy-longevity": "Healthy life expectancy",
  "strength-training": "Strength training", "sandbox-games": "Sandbox games",
  "city-simulation-games": "City simulation games", "smartphone-tips": "Smartphone tips",
  "mobile-data": "Mobile data", "fps-games": "First-person shooter games", shirts: "Shirts", trousers: "Trousers",
  lighting: "Lighting", "restaurant-part-time": "Part-time restaurant work", subscriptions: "Subscriptions",
  "password-managers": "Password managers", "english-conversation": "English conversation",
  "internet-access": "Internet access", routers: "Routers", "qualification-study": "Studying for qualifications",
  airsoft: "Airsoft", "keyboard-preferences": "Keyboard preferences", "3d-printing": "3D printers",
  chargers: "Chargers", astronomy: "Astronomy", mathematics: "Mathematics", logic: "Logic",
  "social-sciences": "Social sciences", economics: "Economics", literature: "Literature",
  "business-administration": "Business administration", "education-studies": "Education studies",
  "art-studies": "Art studies", "physical-education": "Physical education", physics: "Physics", science: "Science",
  biology: "Biology", architecture: "Architecture", "electronic-engineering": "Electronic engineering",
  agriculture: "Agricultural science", "fisheries-science": "Fisheries science", "medical-science": "Medical science",
  dentistry: "Dentistry", "pharmaceutical-science": "Pharmaceutical science", nursing: "Nursing",
  "health-sciences": "Health sciences",
} satisfies Record<(typeof dailyAndAcademicThemeCatalog)[number][0], string>;
const fallbackEnglishLabels: Record<string, string> = { ...additionalEnglishLabels, ...dailyAndAcademicEnglishLabels };

const englishGroupLabels: Record<string, string> = {
  "暮らし・記録": "Daily life and journaling", "食べ物・買い物": "Food and shopping", "IT・ウェブ": "IT and the web",
  "学び・学校": "Learning and school", "学問・データ": "Academic subjects and data", "お金・経済": "Money and economics",
  "趣味・エンタメ": "Hobbies and entertainment", "芸術・文化": "Art and culture", "人との関わり": "Interpersonal relationships",
  "自然・お出かけ": "Nature and outings", "健康・安全": "Health and safety", "季節・行事": "Seasons and events",
  "人文・社会科学": "Humanities and social sciences", "自然科学": "Natural sciences",
  "工学・ものづくり": "Engineering and making", "医療・保健": "Medicine and health", "ゲーム・遊び": "Games and play",
};
const travelGroupLabels: Record<string, string> = {
  europe: "国外旅行・ヨーロッパ", africa: "国外旅行・アフリカ", asia: "国外旅行・アジア",
  "north-america": "国外旅行・北アメリカ", "south-america": "国外旅行・南アメリカ", oceania: "国外旅行・オセアニア",
};

export function getThemeGroupLabel(group: string, language: AppLanguage): string {
  const label = travelGroupLabels[group] ?? group;
  const translated = translate(language, label);
  return language !== "ja" && translated === label ? englishGroupLabels[group] ?? translated : translated;
}

// IDs provide stable English names without translating the practice passages.
export function getThemeLabel(theme: ThemeMetadata | undefined, language: AppLanguage): string {
  if (!theme) return translate(language, "タイピングのコツ");
  if (language === "ja") return theme.label;
  const name = getThemeOptionLabel(theme, language);
  if (theme.id.startsWith("travel-jp-")) {
    return translate(language, "theme.domestic", { name });
  }
  if (theme.id.startsWith("travel-")) {
    return translate(language, "theme.international", { name });
  }
  return name;
}

export function getThemeOptionLabel(theme: ThemeMetadata, language: AppLanguage): string {
  if (language === "ja") return theme.label.replace(/^(?:国内|国外)旅行・/u, "");
  if (theme.id.startsWith("travel-jp-")) {
    const prefecture = theme.id.slice("travel-jp-".length);
    return `${prefecture.charAt(0).toUpperCase()}${prefecture.slice(1)}`;
  }
  if (theme.id.startsWith("travel-")) {
    const region = theme.id.slice("travel-".length).toUpperCase();
    return new Intl.DisplayNames([language], { type: "region" }).of(region) ?? region;
  }
  const translated = translate(language, theme.label);
  return translated === theme.label
    ? fallbackEnglishLabels[theme.id] ?? translated
    : translated;
}
