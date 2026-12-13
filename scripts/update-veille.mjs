// scripts/update-veille.mjs
// Exécuté quotidiennement par GitHub Actions.
// Récupère les flux RSS via RSS2JSON, met à jour les actualités récentes,
// collecte les articles du mois et archive automatiquement les 5 meilleurs
// articles des mois terminés (conservation : 12 mois).

import { readFile, writeFile } from "node:fs/promises";
import { summarizeArticle } from "./summarize-article.mjs";

const API_KEY = process.env.RSS2JSON_API_KEY;
if (!API_KEY) {
  throw new Error("Le secret GitHub RSS2JSON_API_KEY est absent.");
}



const FEEDS = [
  { url: "https://www.cert.ssi.gouv.fr/feed/", label: "CERT-FR" },
  { url: "https://www.cert.ssi.gouv.fr/alerte/feed/", label: "CERT-FR - Alertes" },

  { url: "https://www.lemondeinformatique.fr/flux/cybersecurite-conformite.xml", label: "Le Monde Informatique" },
  { url: "https://www.zataz.com/feed/", label: "ZATAZ" },
  { url: "https://www.zataz.com/search/fuite/feed/rss2/", label: "ZATAZ - Fuites de données" },

  { url: "https://krebsonsecurity.com/feed/", label: "KrebsOnSecurity" },
  { url: "https://www.bleepingcomputer.com/feed/", label: "BleepingComputer" },
  { url: "https://therecord.media/feed", label: "The Record" },
  { url: "https://www.securityweek.com/feed/", label: "SecurityWeek" },
  { url: "https://cyberscoop.com/feed/", label: "CyberScoop" },

  // Sources techniques complémentaires, moins prioritaires
  { url: "https://unit42.paloaltonetworks.com/feed/", label: "Unit 42 - Palo Alto Networks" },
  { url: "https://cloudblog.withgoogle.com/topics/threat-intelligence/rss/", label: "Google Threat Intelligence" },
  { url: "https://blog.talosintelligence.com/rss/", label: "Cisco Talos" }
];



const MAX_RECENT = 8;
const MAX_ARCHIVE_PER_MONTH = 5;
const RETENTION_MONTHS = 12;
const MIN_SCORE = 25;
const DATA_DIR = new URL("../data/", import.meta.url);

/*
const KEYWORDS = [
  // Intrusions et compromissions confirmées
  ["cyberattack", 6], ["cyber attack", 6],
  ["cyber intrusion", 7], ["data breach", 6], ["security breach", 6],
  ["network breach", 7], ["system compromise", 7],
  ["compromised", 5], ["intrusion", 6], ["compromission", 7],
  ["piratage", 5], ["attaque informatique", 6],
  ["attaque cyber", 6], ["rançongiciel", 6], ["ransomware", 5],
  ["extortion", 4], ["exfiltration", 5], ["data theft", 5],
  ["stolen data", 4], ["unauthorized access", 6],
  ["initial access", 5], ["lateral movement", 5],

  // Infrastructures critiques
  ["critical infrastructure", 9],
  ["infrastructure critique", 10], ["infrastructures critiques", 10],
  ["power grid", 9], ["electric grid", 9], ["electricity", 5],
  ["électricité", 6], ["réseau électrique", 9],
  ["water treatment", 9], ["water supply", 8],
  ["traitement de l'eau", 9], ["distribution d'eau", 8],
  ["hospital", 7], ["healthcare", 7], ["hôpital", 7],
  ["système de santé", 7], ["health system", 7],
  ["telecommunications", 7], ["telecom", 6],
  ["transportation", 6], ["railway", 7], ["airport", 6],
  ["pipeline", 8], ["oil and gas", 8], ["nuclear", 8],
  ["industrial control system", 10],
  ["scada", 9], ["operational technology", 9], ["ot network", 8],
  ["manufacturing plant", 7], ["usine", 5], ["industrie", 4],

  // Administrations et services publics
  ["government", 7], ["government agency", 8],
  ["ministry", 7], ["municipality", 6],
  ["administration", 6], ["public sector", 7],
  ["local government", 7], ["federal agency", 8],
  ["collectivité", 6], ["ministère", 7],
  ["service public", 7], ["agence gouvernementale", 8],

  // Entreprises spécialisées en cybersécurité
  ["cybersecurity company", 6], ["security vendor", 6],
  ["security provider", 5], ["managed security", 5],
  ["security firm", 5], ["éditeur de sécurité", 6],
  ["entreprise de cybersécurité", 6],

  // Grandes plateformes et fournisseurs cloud
  ["cloud provider", 5], ["cloud infrastructure", 5],
  ["cloud service", 4], ["hyperscaler", 5],
  ["microsoft", 3], ["google", 3],
  ["amazon web services", 3], ["apple", 3],
  ["social platform", 4], ["online platform", 3],
  ["plateforme numérique", 4], ["fournisseur cloud", 5],

  // Erreurs humaines et failles inattendues
  ["human error", 7], ["social engineering", 7],
  ["phishing", 5], ["help desk", 7], ["helpdesk", 7],
  ["identity verification", 7], ["credential theft", 7],
  ["stolen credentials", 7], ["exposed credentials", 7],
  ["misconfiguration", 8], ["misconfigured", 7],
  ["configuration error", 7], ["mauvaise configuration", 8],
  ["erreur humaine", 7], ["identifiants exposés", 7],
  ["compte oublié", 6], ["forgotten account", 6],
  ["excessive permissions", 6], ["privilege abuse", 6],
  ["exposed database", 7], ["exposed server", 6],
  ["forgotten server", 6], ["forgotten asset", 6],
  ["attack surface", 5], ["exposed interface", 6],
  ["supply chain attack", 7], ["third-party compromise", 7],
  ["trusted relationship", 5], ["remote access", 4],

  // Architecture et mécanismes de sécurité
  ["network segmentation", 6], ["segmentation réseau", 6],
  ["identity and access management", 5],
  ["privilege escalation", 5], ["authentication bypass", 6],
  ["multi-factor authentication", 4], ["mfa bypass", 7],
  ["zero trust", 4], ["security architecture", 4],
  ["single point of failure", 5], ["legacy system", 4],
  ["système obsolète", 5], ["système industriel", 6],

  // Analyses techniques et retours d'expérience
  ["root cause", 5], ["post-mortem", 5],
  ["incident response", 4], ["forensic investigation", 5],
  ["attack timeline", 5], ["technical analysis", 3],
  ["rapport d'incident", 5], ["analyse technique", 4],
  ["retour d'expérience", 4], ["enquête", 3],

  // Vulnérabilités : intéressantes surtout lorsqu'elles sont exploitées
  ["actively exploited", 5], ["exploited in the wild", 6],
  ["exploitation confirmed", 6], ["zero-day exploited", 7],
  ["vulnerability exploited", 6], ["faille exploitée", 6],
  ["vulnérabilité exploitée", 6], ["cve-", 0]
];
*/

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
  const title = normalize(article.title || "");
  const description = normalize(article.description || "");
  const text = `${title} ${description}`;

  // Il faut qu'un incident réel soit mentionné.
  const incidentTerms = [
    "data breach", "security breach", "cyberattack", "cyber attack",
    "hacked", "compromised", "intrusion", "unauthorized access",
    "data theft", "data exfiltration", "stolen data",
    "ransomware attack", "compromission", "piratage",
    "attaque informatique", "attaque cyber", "acces non autorise",
    "donnees volees", "exfiltration"
  ];

  // Le mécanisme doit être suffisamment concret et inhabituel.
  const mechanismTerms = [
    "default password", "default credentials", "weak password",
    "password reuse", "mot de passe par defaut", "mot de passe faible",
    "forgotten account", "dormant account", "unused account",
    "compte oublie", "compte inactif",
    "exposed admin", "exposed administration", "exposed interface",
    "exposed server", "publicly exposed", "interface exposee",
    "serveur expose", "serveur de test", "test server",
    "misconfiguration", "misconfigured", "mauvaise configuration",
    "cloud misconfiguration", "bucket exposed", "database exposed",
    "base de donnees exposee", "stockage expose",
    "service desk impersonation",
    "social engineering", "ingenierie sociale",
    "identity verification", "verification d'identite",
    "mfa fatigue", "mfa bypass", "bypass mfa",
    "exposed vpn", "vpn exposed",
    "excessive permissions", "overprivileged",
    "droits excessifs", "permissions excessives",
    "stolen credentials", "credentials stolen",
    "identifiants voles", "identifiants exposes",
    "human error", "human mistake", "erreur humaine",

    // Compromission d'un prestataire ou d'un fournisseur
    "third-party compromise", "third party compromise",
    "compromised supplier", "supplier breach",
    "prestataire compromis", "sous-traitant compromis",
    "fournisseur compromis",

    // Indices génériques à associer à un incident précis
    "third-party", "third party", "supplier", "contractor",
    "prestataire", "sous-traitant", "fournisseur",
    "help desk", "helpdesk", "service desk",
    "remote access", "acces distant",
    "aws", "google", "microsoft", "apple",
    "edf", "enedis", "rte", "orange", "airbus",
    "hopital", "hospital", "ministere", "collectivite",
    "mairie", "prefecture", "operateur telecom",
    "reseau electrique",
  ];

  const hasIncident = incidentTerms.some(term => text.includes(term));
  const hasMechanism = mechanismTerms.some(term => text.includes(term));
  const genericTerms = [
    "third-party", "third party", "supplier", "contractor",
    "prestataire", "sous-traitant", "fournisseur",
    "help desk", "helpdesk", "service desk",
    "remote access", "acces distant",
    "aws", "google", "microsoft", "apple",
    "edf", "enedis", "rte", "orange", "airbus",
    "hopital", "hospital", "ministere", "collectivite",
    "mairie", "prefecture", "operateur telecom",
    "reseau electrique"
  ];

  const hasSpecificMechanism = mechanismTerms.some(term =>
      !genericTerms.includes(term) && text.includes(term)
  );

  const hasGenericTerm = genericTerms.some(term => {
    if (/^[a-z0-9]{2,4}$/.test(term)) {
      return new RegExp(`\\b${term}\\b`).test(text);
    }
    return text.includes(term);
  });

  if (!hasIncident || !hasMechanism) return 0;

// Un terme générique doit être accompagné d'un mécanisme concret.
  if (hasGenericTerm && !hasSpecificMechanism) return 0;


  let score = 25;

  // Organisations de la liste prioritaire et grandes cibles françaises.
  const priorityTargets = [
    "national security agency", "central intelligence agency",
    "us department of defense", "pentagon", "us cyber command",
    "government communications headquarters", "secret intelligence service",
    "direction generale de la securite exterieure", "anssi",
    "bundesnachrichtendienst", "federal office for information security",
    "unit 8200", "mossad", "federal security service",
    "ministry of state security", "australian signals directorate",

    "federal reserve", "european central bank", "bank of england",
    "banque de france", "swiss national bank",
    "bank for international settlements", "swift",
    "depository trust", "new york stock exchange", "nasdaq",
    "visanet", "mastercard",

    "google", "alphabet", "microsoft", "amazon web services",
    "apple", "cloudflare", "akamai",
    "palo alto networks", "crowdstrike", "ibm security", "palantir",

    "bahnhof", "pionen", "swiss fort knox", "switch supernap",
    "iron mountain", "lefdal mine datacenter", "icann", "cern",

    "international atomic energy agency",
    "national nuclear security administration",
    "commissariat a l'energie atomique", "nasa", "european space agency",
    "lockheed martin",

    // Autres organisations françaises et infrastructures critiques
    "edf", "enedis", "rte", "orange", "airbus",
    "hopital", "hospital", "ministere", "collectivite",
    "mairie", "prefecture", "operateur telecom", "reseau electrique"
  ];

  if (priorityTargets.some(term => text.includes(normalize(term)))) {
    score += 12;
  }

  // Priorité géographique : France, puis Europe.
  const franceTerms = [
    "france", "francais", "francaise", "paris",
    "ministere francais", "hopital francais",
    "collectivite francaise", "anssi", "cert-fr"
  ];

  const europeTerms = [
    "europe", "european", "europeen", "europeenne",
    "européen", "européenne", "allemagne", "germany",
    "royaume-uni", "united kingdom", "belgique", "belgium",
    "suisse", "switzerland", "italie", "italy",
    "espagne", "spain", "pays-bas", "netherlands"
  ];

  if (franceTerms.some(term => text.includes(normalize(term)))) {
    score += 8;
  } else if (europeTerms.some(term => text.includes(normalize(term)))) {
    score += 4;
  }

  // Bonus si l'article explique explicitement la cause.
  const explanationTerms = [
    "root cause", "how attackers gained access",
    "initial access", "attack vector", "post-mortem",
    "cause de l'incident", "origine de l'attaque",
    "comment les pirates", "point d'entree",
    "a permis aux attaquants", "a permis aux pirates"
  ];

  if (explanationTerms.some(term => text.includes(normalize(term)))) {
    score += 8;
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

function attachStoredSummary(article) {
  const key = canonicalLink(article.link);
  if (!key) return article;

  const storedSummary = summariesData[key];

  if (!storedSummary || !storedSummary.summary) {
    return article;
  }

  return {
    ...article,
    aiSummary: storedSummary
  };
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

const previousLatestData = await readJson("latest.json", {
  articles: []
});

const summariesData = await readJson("summaries.json", {});

const previousArticles = (previousLatestData.articles || [])
    .filter(article => {
      const date = new Date(article.pubDate).getTime();

      return article.link &&
          Number.isFinite(date) &&
          date <= now.getTime() &&
          date >= recentCutoff;
    })
    .map(article => ({ ...article, score: scoreArticle(article) }))
    .filter(article => article.score >= MIN_SCORE);

const latest = sortByImportance(
    uniqueArticles([
      ...relevantFetched,
      ...previousArticles
    ])
)
    .slice(0, MAX_RECENT)
    .map(({ score, ...article }) => article);

const candidatesData = await readJson("candidates.json", { articles: [] });
const archivesData = await readJson("archives.json", { months: {} });

const candidateCutoff = now.getTime() -
    (RETENTION_MONTHS + 1) * 31 * 24 * 60 * 60 * 1000;

const combinedCandidates = uniqueArticles([
  ...(candidatesData.articles || []).map(article => ({
    ...article,
    score: scoreArticle(article)
  })),
  ...fetchedArticles.filter(article => {
    const date = new Date(article.pubDate).getTime();
    return article.link &&
        Number.isFinite(date) &&
        date <= now.getTime() &&
        date >= candidateCutoff &&
        article.score >= MIN_SCORE;
  })
]).filter(article => {
  const date = new Date(article.pubDate).getTime();
  return Number.isFinite(date) &&
      date >= candidateCutoff &&
      article.score >= MIN_SCORE;
});

// On archive un mois clôturé à partir du 3 du mois suivant,
// pour laisser une petite marge aux flux RSS et aux exécutions GitHub Actions.
if (now.getUTCDate() >= 3) {
  const monthKeys = [...new Set(
    combinedCandidates.map(article => monthKey(article.pubDate)).filter(Boolean)
  )];

  for (const key of monthKeys) {
    const distance = monthDistanceFromCurrent(key, currentYear, currentMonthNumber);

    if (distance < 1 || distance > RETENTION_MONTHS) continue;


    const existingArchivedArticles = (
        archivesData.months[key] || []
    ).map(article => ({
      ...article,
      score: scoreArticle(article)
    }));

    const newMonthArticles = combinedCandidates.filter(
        article => monthKey(article.pubDate) === key
    );

    const monthArticles = [
      ...existingArchivedArticles,
      ...newMonthArticles
    ];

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

// Génère les résumés manquants pour les articles publiés
// dans les actualités et les archives.
const articlesToSummarize = new Map();

for (const article of latest) {
  const key = canonicalLink(article.link);
  if (key) articlesToSummarize.set(key, article);
}

for (const articles of Object.values(archivesData.months)) {
  for (const article of articles) {
    const key = canonicalLink(article.link);
    if (key) articlesToSummarize.set(key, article);
  }
}

for (const [key, article] of articlesToSummarize) {
  // Un article déjà traité ne sera pas envoyé une seconde fois.
  if (
    summariesData[key] &&
    summariesData[key].status !== "inaccessible"
  ) {
    continue;
  }

  try {
    console.log(`Génération du résumé : ${article.title}`);

    const result = await summarizeArticle(article);

    // Enregistre le résultat, même si le contenu est insuffisant
    // ou inaccessible, afin de ne pas recommencer chaque jour.
    if (result.status === "ok" && result.summary) {
      summariesData[key] = {
        ...result,
        processedAt: now.toISOString()
      };

      console.log("Résumé IA enregistré.");
    } else if (
        result.status === "insufficient" ||
        result.status === "inaccessible"
    ) {
      summariesData[key] = {
        status: result.status,
        reason: result.reason || "",
        processedAt: now.toISOString()
      };

      console.log(`Résumé non disponible : ${result.status}`);
    }
  } catch (error) {
    // Une erreur temporaire de l'API ne bloque pas les flux RSS.
    console.error(
        `Erreur de génération du résumé pour "${article.title}" :`,
        error.message
    );
  }
}

// Sauvegarde permanente des résultats.
await writeJson("summaries.json", summariesData);


// Réassocie les résumés existants aux articles récents.
const latestWithSummaries = latest.map(attachStoredSummary);

// Réassocie les mêmes résumés aux articles archivés.
for (const key of Object.keys(archivesData.months)) {
  archivesData.months[key] = archivesData.months[key].map(
      attachStoredSummary
  );
}

archivesData.updatedAt = now.toISOString();
candidatesData.articles = retainedCandidates;

const latestData = {
  updatedAt: now.toISOString(),
  articles: latestWithSummaries
};

await writeJson("latest.json", latestData);
await writeJson("candidates.json", candidatesData);
await writeJson("archives.json", archivesData);

console.log(`Actualités récentes publiées : ${latest.length}`);
console.log(`Mois archivés : ${Object.keys(archivesData.months).length}`);
