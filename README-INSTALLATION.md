# Mise en place de la veille automatique

## Fichiers
- `script_1.js` : affichage des actualités et archives dans le navigateur.
- `scripts/update-veille.mjs` : collecte RSS, calcul de pertinence et archivage mensuel.
- `.github/workflows/update-veille.yml` : exécution quotidienne par GitHub Actions.
- `data/latest.json` : jusqu'à 5 actualités récentes.
- `data/candidates.json` : articles collectés pendant les mois en cours/à archiver.
- `data/archives.json` : trois articles sélectionnés par mois, sur 12 mois glissants.

## Installation
1. Copier les fichiers et dossiers dans la racine du dépôt GitHub.
2. Dans GitHub : Settings > Secrets and variables > Actions > New repository secret.
3. Nom du secret : `RSS2JSON_API_KEY`. Valeur : une clé API RSS2JSON valide.
4. Dans Settings > Actions > General > Workflow permissions, autoriser les actions à lire et écrire dans le dépôt (si nécessaire).
5. Modifier `veille_technologique.html` pour ne garder que le thème réseaux et ajouter le conteneur d'archives (exemple ci-dessous).
6. Vérifier que le script est bien chargé avec `<script src="script_1.js"></script>`.
7. Dans l'onglet Actions, lancer manuellement « Mise à jour de la veille technologique ».

## HTML à conserver pour la rubrique
```html
<section class="theme-section" id="reseaux">
  <h3>🖥️ Administration Systèmes, Serveurs & Réseaux</h3>
  <div class="news-container" id="news-reseaux"></div>
</section>

<section class="theme-section" id="archives">
  <h3>🗂️ Archives des actualités marquantes</h3>
  <div id="archives-veille"></div>
</section>
```

## Fonctionnement
- Le workflow tourne chaque jour à 05:17 UTC.
- Les actualités récentes sont sélectionnées parmi les flux RSS (45 derniers jours), filtrées par mots-clés, triées par date et limitées à 5.
- Les articles pertinents sont conservés dans `candidates.json` au fil du mois.
- À partir du 3 du mois suivant, les trois meilleurs scores du mois terminé sont copiés dans `archives.json`.
- Les archives sont limitées aux 12 derniers mois calendaires.
- Le navigateur ne contacte plus RSS2JSON : il lit les fichiers JSON statiques du dépôt.

## Personnalisation
- Modifier `FEEDS` et `KEYWORDS` dans `scripts/update-veille.mjs`.
- `MAX_RECENT`, `MAX_ARCHIVE_PER_MONTH`, `RETENTION_MONTHS` et `MIN_SCORE` sont également configurables.

## Important
Le classement automatique est une estimation par mots-clés, pas une compréhension éditoriale. Il faut ajuster `KEYWORDS` au fil des résultats. Les flux RSS ne garantissent pas qu'un article sera présent longtemps : le workflow quotidien collecte les candidats au fil de l'eau.
