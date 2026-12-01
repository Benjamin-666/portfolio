// scripts/update-veille.mjs
// Exécuté quotidiennement par GitHub Actions.
// Récupère les flux RSS via RSS2JSON, met à jour les actualités récentes,
// collecte les articles du mois et archive automatiquement les 3 meilleurs
// articles des mois terminés (conservation : 12 mois).

import { readFile, writeFile } from "node:fs/promises";

const API_KEY = process.env.RSS2JSON_API_KEY;
if (!API_KEY) {
  throw new Error("Le secret GitHub RSS2JSON_API_KEY est absent.");
}

const FEEDS = [
  {
    url: "https://www.lemondeinformatique.fr/flux-rss/thematique/reseaux/rss.xml",
    label: "Le Monde Informatique"
  },
  {
    url: "https://www.it-connect.fr/feed/",
    label: "IT-Connect"
  }
  // Tu peux ajouter ici d'autres flux RSS utiles à ta veille.
];

const MAX_RECENT = 5;
const MAX_ARCHIVE_PER_MONTH = 3;
const RETENTION_MONTHS = 12;
const MIN_SCORE = 3;
const DATA_DIR = new URL("../data/", import.meta.url);

const KEYWORDS = [
  ["active directory", 5], ["windows server", 5], ["domain controller", 5],
  ["contrôleur de domaine", 5], ["kerberos", 4], ["ldap", 3],
  ["dns", 3], ["dhcp", 3], ["vpn", 3], ["wireguard", 3], ["ipsec", 3],
  ["vlan", 3], ["routage", 3], ["routeur", 2], ["switch", 2],
  ["commutateur", 2], ["architecture réseau", 4], ["réseau informatique", 3],
  ["infrastructure réseau", 4], ["firewall", 3], ["pare-feu", 3],
  ["reverse proxy", 4], ["nginx", 3], ["apache", 3], ["iis", 3],
  ["serveur web", 4], ["linux", 2], ["debian", 2], ["ubuntu server", 3],
  ["proxmox", 4], ["vmware", 4], ["hyper-v", 4], ["virtualisation", 4],
  ["virtualization", 4], ["docker", 3], ["kubernetes", 3],
  ["datacenter", 3], ["centre de données", 3], ["stockage", 1],
  ["supervision", 2], ["zabbix", 3], ["prometheus", 3],
  ["cybersécurité", 2], ["vulnérabilité", 2], ["cve-", 2],
  ["ransomware", 2], ["zero trust", 4], ["authentification", 2],
  ["haute disponibilité", 4], ["réplication", 3], ["sauvegarde", 2],
  ["microsoft", 1], ["windows", 1], ["serveur", 1]
];

function normalize(value = "") {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function stripHtml(value = "") {
  return String(value)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreArticle(article) {
  const title = normalize(article.title);
  const description = normalize(article.description);
  let score = 0;

  for (const [word, weight] of KEYWORDS) {
    const keyword = normalize(word);
    if (title.includes(keyword)) score += weight * 3;
    if (description.includes(keyword)) score += weight;
  }

  return score;
}

function monthKey(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return null;
  // Les dates des flux sont interprétées selon leur fuseau/UTC d'origine.
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthDistanceFromCurrent(key, currentYear, currentMonth) {
  const [year, month] = key.split("-").map(Number);
  return (currentYear - year) * 12 + (currentMonth - month);
}

function canonicalLink(link = "") {
  try {
    const url = new URL(link);
    url.hash = "";
    // On retire les paramètres de tracking les plus courants.
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
    }
    return url.toString().replace(/\/+$/, "").toLowerCase();
  } catch {
    return normalize(link).trim();
  }
}

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(new URL(path, DATA_DIR), "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJson(path, value) {
  await writeFile(
    new URL(path, DATA_DIR),
    JSON.stringify(value, null, 2) + "\n",
    "utf8"
  );
}

async function fetchFeed(feed) {
  const endpoint = new URL("https://api.rss2json.com/v1/api.json");
  endpoint.searchParams.set("rss_url", feed.url);
  endpoint.searchParams.set("api_key", API_KEY);

  const response = await fetch(endpoint, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${feed.label}: HTTP ${response.status}`);

  const data = await response.json();
  if (data.status !== "ok") {
    throw new Error(`${feed.label}: ${data.message || "réponse RSS2JSON invalide"}`);
  }

  return (data.items || []).map(item => {
    const link = item.link || "";
    let domain = feed.label;
    try {
      domain = new URL(link).hostname.replace(/^www\./, "");
    } catch {}

    const pubDate = item.pubDate || item.date || "";
    const article = {
      title: stripHtml(item.title || "Article sans titre"),
      link,
      description: stripHtml(item.description || item.content || "").slice(0, 500),
      pubDate,
      source: feed.label || domain,
      domain
    };

    return { ...article, score: scoreArticle(article) };
  });
}

function uniqueArticles(articles) {
  const byLink = new Map();
  for (const article of articles) {
    const key = canonicalLink(article.link) || normalize(article.title);
    if (!key) continue;

    const existing = byLink.get(key);
    if (!existing || article.score > existing.score) {
      byLink.set(key, article);
    }
  }
  return [...byLink.values()];
}

function sortByImportance(articles) {
  return [...articles].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime();
  });
}

const feedResults = await Promise.allSettled(FEEDS.map(fetchFeed));
const fetchedArticles = [];

feedResults.forEach((result, index) => {
  if (result.status === "fulfilled") {
    fetchedArticles.push(...result.value);
  } else {
    console.error(`Flux ignoré (${FEEDS[index].label}) :`, result.reason);
  }
});

if (feedResults.every(result => result.status === "rejected")) {
  throw new Error("Aucun flux RSS n'a pu être récupéré. Les fichiers existants sont conservés.");
}

const now = new Date();
const currentKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
const currentMonthNumber = now.getUTCMonth() + 1;
const currentYear = now.getUTCFullYear();

const recentCutoff = now.getTime() - 45 * 24 * 60 * 60 * 1000;
const relevantFetched = uniqueArticles(
  fetchedArticles.filter(article => {
    const date = new Date(article.pubDate).getTime();
    return article.link && Number.isFinite(date) &&
      date <= now.getTime() && date >= recentCutoff &&
      article.score >= MIN_SCORE;
  })
);

const latest = sortByImportance(relevantFetched)
  .sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate))
  .slice(0, MAX_RECENT)
  .map(({ score, ...article }) => article);

const candidatesData = await readJson("candidates.json", { articles: [] });
const archivesData = await readJson("archives.json", { months: {} });

const combinedCandidates = uniqueArticles([
  ...(candidatesData.articles || []),
  ...fetchedArticles.filter(article => {
    const date = new Date(article.pubDate).getTime();
    return article.link && Number.isFinite(date) &&
      date <= now.getTime() && article.score >= MIN_SCORE;
  })
]);

// On archive un mois clôturé à partir du 3 du mois suivant,
// pour laisser une petite marge aux flux RSS et aux exécutions GitHub Actions.
if (now.getUTCDate() >= 3) {
  const monthKeys = [...new Set(
    combinedCandidates.map(article => monthKey(article.pubDate)).filter(Boolean)
  )];

  for (const key of monthKeys) {
    const distance = monthDistanceFromCurrent(key, currentYear, currentMonthNumber);

    if (distance < 1 || distance > RETENTION_MONTHS) continue;
    if (archivesData.months[key]) continue;

    const monthArticles = combinedCandidates.filter(
      article => monthKey(article.pubDate) === key
    );

    const selected = sortByImportance(uniqueArticles(monthArticles))
      .slice(0, MAX_ARCHIVE_PER_MONTH)
      .map(({ score, ...article }) => article);

    if (selected.length > 0) {
      archivesData.months[key] = selected;
      console.log(`${key} : ${selected.length} article(s) archivé(s).`);
    }
  }
}

// Conservation des 12 derniers mois calendaires.
for (const key of Object.keys(archivesData.months)) {
  const distance = monthDistanceFromCurrent(key, currentYear, currentMonthNumber);
  if (distance < 1 || distance > RETENTION_MONTHS) {
    delete archivesData.months[key];
  }
}

// Les candidats archivés ou trop anciens ne sont plus nécessaires.
const candidateCutoffDistance = RETENTION_MONTHS + 1;
const retainedCandidates = combinedCandidates.filter(article => {
  const key = monthKey(article.pubDate);
  if (!key) return false;
  const distance = monthDistanceFromCurrent(key, currentYear, currentMonthNumber);
  return distance >= 0 && distance < candidateCutoffDistance;
});

archivesData.updatedAt = now.toISOString();
candidatesData.articles = retainedCandidates;
const latestData = {
  updatedAt: now.toISOString(),
  articles: latest
};

await writeJson("latest.json", latestData);
await writeJson("candidates.json", candidatesData);
await writeJson("archives.json", archivesData);

console.log(`Actualités récentes publiées : ${latest.length}`);
console.log(`Mois archivés : ${Object.keys(archivesData.months).length}`);
