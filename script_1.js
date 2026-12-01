// ==========================================
/*const urls = {
    cyber: [
        "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.lemondeinformatique.fr%2Fflux-rss%2Fthematique%2Fsecurite%2Frss.xml&api_key=56ebzcqcrlqnh3dok7efnx7wxb3ikipndjfx4yhv",
        "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.it-connect.fr%2Ffeed%2F&api_key=56ebzcqcrlqnh3dok7efnx7wxb3ikipndjfx4yhv",
        "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.lemondeinformatique.fr%2Fflux-rss%2Fthematique%2Ffirewall%2Frss.xml&api_key=56ebzcqcrlqnh3dok7efnx7wxb3ikipndjfx4yhv",
    ],
    reseaux: [
        "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.lemondeinformatique.fr%2Fflux-rss%2Fthematique%2Freseaux%2Frss.xml&api_key=56ebzcqcrlqnh3dok7efnx7wxb3ikipndjfx4yhv",
        "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.it-connect.fr%2Ffeed%2F&api_key=56ebzcqcrlqnh3dok7efnx7wxb3ikipndjfx4yhv",
    ]
};

// === Fonction pour afficher les articles ===
function afficherArticles(data, elementId) {
    const container = document.getElementById(elementId);
    if (!data.items || data.items.length === 0) return;

    data.items.forEach(article => {
        const div = document.createElement("div");
        div.classList.add("news-item");
        div.innerHTML = `
            <h4><a href="${article.link}" target="_blank">${article.title}</a></h4>
            <p>${article.description || ""}</p>
            <small>Source : ${article.author || "RSS"} – ${new Date(article.pubDate).toLocaleDateString("fr-FR")}</small>
        `;
        container.appendChild(div);
    });
}

// === Fonction pour charger plusieurs flux ===
function chargerFluxMultiple(urlArray, elementId) {
    const container = document.getElementById(elementId);
    container.innerHTML = ""; // Vide le conteneur au départ

    urlArray.forEach(url => {
        fetch(url)
        .then(res => res.json())
        .then(data => {
            afficherArticles(data, elementId);
        })
        .catch(err => console.error(`Erreur flux ${url}:`, err));
    });
}

// === Charger tous les flux ===
chargerFluxMultiple(urls.cyber, "news-cyber");
chargerFluxMultiple(urls.reseaux, "news-reseaux");*/
// ==========================================


// ==========================================
// CONFIGURATION DE LA VEILLE TECHNOLOGIQUE
// ==========================================

// Flux RSS utilisés
const urls = [
    "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.lemondeinformatique.fr%2Fflux-rss%2Fthematique%2Freseaux%2Frss.xml&api_key=56ebzcqcrlqnh3dok7efnx7wxb3ikipndjfx4yhv",

    "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.it-connect.fr%2Ffeed%2F&api_key=56ebzcqcrlqnh3dok7efnx7wxb3ikipndjfx4yhv"
];

// Nombre maximum d'articles affichés
const MAX_ARTICLES = 5;

// Ancienneté maximale des articles (en jours)
const MAX_AGE_DAYS = 45;

// Pertinence minimale
const SCORE_MINIMUM = 2;


// ==========================================
// MOTS-CLES DE LA VEILLE
// ==========================================

const motsCles = [
    "windows server",
    "active directory",
    "ad ds",
    "group policy",
    "gpo",
    "dhcp",
    "dns",
    "serveur web",
    "apache",
    "nginx",
    "iis",
    "vpn",
    "virtualisation",
    "vmware",
    "hyper-v",
    "proxmox",
    "linux",
    "debian",
    "ubuntu server",
    "vlan",
    "tcp/ip",
    "routage",
    "routeur",
    "switch",
    "commutateur",
    "architecture réseau",
    "infrastructure réseau",
    "réseau informatique",
    "datacenter",
    "firewall",
    "pare-feu",
    "reverse proxy",
    "stockage réseau",
    "supervision réseau",
    "serveur",
    "cybersécurité des infrastructures"
];


// ==========================================
// NORMALISATION DU TEXTE
// ==========================================

function normaliser(texte) {

    return (texte || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

}


// ==========================================
// CALCUL DE LA PERTINENCE
// ==========================================

function calculerPertinence(article) {

    const titre = normaliser(article.title);
    const description = normaliser(article.description);

    let score = 0;

    motsCles.forEach(mot => {

        const motNormalise = normaliser(mot);

        if (titre.includes(motNormalise)) {
            score += 3;
        }

        if (description.includes(motNormalise)) {
            score += 1;
        }

    });

    return score;
}


// ==========================================
// VERIFICATION DE LA DATE
// ==========================================

function articleRecent(article) {

    const date = new Date(article.pubDate);

    if (isNaN(date.getTime())) {
        return false;
    }

    const age = (Date.now() - date.getTime())
        / (1000 * 60 * 60 * 24);

    return age >= 0 && age <= MAX_AGE_DAYS;
}


// ==========================================
// SUPPRESSION DES DOUBLONS
// ==========================================

function supprimerDoublons(articles) {

    const articlesUniques = new Map();

    articles.forEach(article => {

        const cle = article.link
            ? article.link.trim().replace(/\/+$/, "").toLowerCase()
            : normaliser(article.title);

        if (!articlesUniques.has(cle)) {
            articlesUniques.set(cle, article);
        }

    });

    return Array.from(articlesUniques.values());
}


// ==========================================
// NETTOYAGE DES DESCRIPTIONS
// ==========================================

function nettoyerDescription(description) {

    const element = document.createElement("div");

    element.innerHTML = description || "";

    return element.textContent.trim();

}


// ==========================================
// AFFICHAGE DES ARTICLES
// ==========================================

function afficherArticles(articles, elementId) {

    const container = document.getElementById(elementId);

    if (!articles.length) {

        container.textContent =
            "Aucun nouvel article pertinent pour le moment.";

        return;
    }

    articles.forEach(article => {

        const div = document.createElement("div");
        div.classList.add("news-item");

        const titre = document.createElement("h4");
        const lien = document.createElement("a");

        lien.href = article.link;
        lien.target = "_blank";
        lien.rel = "noopener noreferrer";
        lien.textContent = article.title || "Article sans titre";

        titre.appendChild(lien);

        const description = document.createElement("p");

        description.textContent =
            nettoyerDescription(article.description);

        const source = document.createElement("small");

        const date = new Date(article.pubDate);

        source.textContent =
            "Source : " +
            (article.author || "Flux RSS") +
            " – " +
            date.toLocaleDateString("fr-FR");

        div.appendChild(titre);
        div.appendChild(description);
        div.appendChild(source);

        container.appendChild(div);

    });

}


// ==========================================
// RECUPERATION DES FLUX RSS
// ==========================================

async function chargerFluxMultiple(urlArray, elementId) {

    const container = document.getElementById(elementId);

    if (!container) {

        console.error("Conteneur introuvable :", elementId);
        return;
    }

    container.textContent = "Chargement des articles...";

    try {

        // Récupération simultanée des flux
        const resultats = await Promise.allSettled(

            urlArray.map(async url => {

                const response = await fetch(url);

                if (!response.ok) {

                    throw new Error(
                        "Erreur HTTP : " + response.status
                    );

                }

                const data = await response.json();

                if (data.status !== "ok") {

                    throw new Error(
                        data.message || "Erreur RSS2JSON"
                    );

                }

                return data.items || [];

            })

        );


        // Regroupement des articles
        let tousLesArticles = [];

        resultats.forEach((resultat, index) => {

            if (resultat.status === "fulfilled") {

                tousLesArticles.push(...resultat.value);

            } else {

                console.error(
                    "Erreur du flux :",
                    urlArray[index],
                    resultat.reason
                );

            }

        });


        // Filtrage par date
        tousLesArticles = tousLesArticles.filter(articleRecent);


        // Filtrage par pertinence
        tousLesArticles = tousLesArticles
            .map(article => ({

                ...article,

                score: calculerPertinence(article)

            }))
            .filter(article => article.score >= SCORE_MINIMUM);


        // Suppression des doublons
        tousLesArticles = supprimerDoublons(tousLesArticles);


        // Tri du plus récent au plus ancien
        tousLesArticles.sort((a, b) => {

            return new Date(b.pubDate) - new Date(a.pubDate);

        });


        // Limitation du nombre d'articles
        const articlesSelectionnes =
            tousLesArticles.slice(0, MAX_ARTICLES);


        // Affichage final
        container.innerHTML = "";

        afficherArticles(articlesSelectionnes, elementId);


        console.log(
            "Veille systèmes et réseaux :",
            articlesSelectionnes.length,
            "articles affichés."
        );

    } catch (error) {

        console.error("Erreur de récupération :", error);

        container.textContent =
            "Impossible de récupérer les articles actuellement.";

    }

}


// ==========================================
// LANCEMENT DE LA VEILLE
// ==========================================

chargerFluxMultiple(urls, "news-reseaux");
