// script_1.js
// Le navigateur ne contacte plus RSS2JSON directement.
// Il lit les fichiers JSON générés quotidiennement par GitHub Actions.

const LATEST_URL = "data/latest.json";
const ARCHIVES_URL = "data/archives.json";
const MAX_DESCRIPTION_LENGTH = 450;

function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
}

function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "Date inconnue"
        : date.toLocaleDateString("fr-FR");
}


function createArticleCard(article) {
    const pair = createElement("div", "news-pair");

    // Carte de l'article
    const card = createElement("article", "news-item");

    const heading = createElement("h4");
    const link = createElement("a");
    link.href = article.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = article.title || "Article sans titre";
    heading.appendChild(link);

    const fullDescription = article.description || "";
    const shortDescription = fullDescription.length > MAX_DESCRIPTION_LENGTH
        ? fullDescription.slice(0, MAX_DESCRIPTION_LENGTH).trimEnd() + "…"
        : fullDescription;

    const description = createElement("p", "", shortDescription);
    const meta = createElement(
        "small",
        "",
        `Source : ${article.source || article.domain || "Flux RSS"} – ${formatDate(article.pubDate)}`
    );

    card.append(heading, description, meta);
    pair.appendChild(card);

    // Carte du résumé IA, uniquement s'il existe
    const summaryText = article.aiSummary?.summary;

    if (summaryText) {
        const summaryCard = createElement("aside", "ai-summary-card");

        const summaryHeading = createElement("h4", "", "Résumé IA");
        const summaryParagraph = createElement("p", "", summaryText);

        summaryCard.append(summaryHeading, summaryParagraph);
        pair.appendChild(summaryCard);
    }

    return pair;
}


async function loadJson(path) {
    const response = await fetch(`${path}?v=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) {
        throw new Error(`Impossible de charger ${path} (HTTP ${response.status})`);
    }
    return response.json();
}

async function afficherVeille() {
    const latestContainer = document.getElementById("news-reseaux");
    const archivesContainer = document.getElementById("archives-veille");

    if (!latestContainer || !archivesContainer) {
        console.error("Les conteneurs HTML de la veille sont introuvables.");
        return;
    }

    latestContainer.textContent = "Chargement des actualités...";
    archivesContainer.textContent = "Chargement des archives...";

    try {
        const [latestData, archivesData] = await Promise.all([
            loadJson(LATEST_URL),
            loadJson(ARCHIVES_URL)
        ]);

        latestContainer.replaceChildren();

        const recentArticles = [...(latestData.articles || [])]
            .sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
        if (recentArticles.length === 0) {
            latestContainer.textContent = "Aucun nouvel article pertinent pour le moment.";
        } else {
            recentArticles.forEach(article => {
                latestContainer.appendChild(createArticleCard(article));
            });
        }

        archivesContainer.replaceChildren();

        const months = Object.entries(archivesData.months || {})
            .sort(([a], [b]) => b.localeCompare(a));

        if (months.length === 0) {
            archivesContainer.textContent = "Les premières archives mensuelles seront disponibles après la prochaine clôture de mois.";
            return;
        }

        months.forEach(([monthKey, articles]) => {
            const [year, month] = monthKey.split("-");
            const monthDate = new Date(Number(year), Number(month) - 1, 1);
            const monthTitle = monthDate.toLocaleDateString("fr-FR", {
                month: "long",
                year: "numeric"
            });

            const section = createElement("section", "archive-month");
            const heading = createElement("h3", "", monthTitle);
            const list = createElement("div", "archive-articles");

            [...(articles || [])]
                .sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime())
                .forEach(article => {
                    list.appendChild(createArticleCard(article));
                });

            section.append(heading, list);
            archivesContainer.appendChild(section);
        });

    } catch (error) {
        console.error("Erreur d'affichage de la veille :", error);
        latestContainer.textContent = "Impossible de charger les actualités.";
        archivesContainer.textContent = "Impossible de charger les archives.";
    }
}

document.addEventListener("DOMContentLoaded", afficherVeille);
