# Quizzoni

Site de révision pour les étudiants infirmiers de 2e année (IFSI de Bastia).
Quiz courts, 13 types de questions, 14 thèmes avec leurs propres sons, progression enregistrée dans le navigateur (et sur un compte, une fois les comptes activés).

Aucune installation, aucun framework : HTML, CSS et JavaScript.

**En ligne : https://madsaem.github.io/quizzoni/**

## Lancer le site en local

Le site doit passer par un petit serveur local (un double-clic sur `index.html` ne suffit pas).

- **Mac** : double-clic sur `start.command`, puis ouvrir http://localhost:8080 (s'ouvre tout seul).
  La première fois, si macOS bloque : clic droit sur le fichier, puis « Ouvrir ».
- **Windows** : double-clic sur `start.bat` (utilise PowerShell, déjà présent sur Windows).

## Le site en ligne

Le site est hébergé gratuitement par GitHub Pages, depuis le dépôt https://github.com/madsaem/quizzoni (branche `main`).

Pour mettre en ligne une modification (nouvelles questions, correction…) :

```
git add -A
git commit -m "Ce qui a changé"
git push
```

GitHub reconstruit le site tout seul : la nouvelle version est en ligne 1 à 2 minutes après. Si elle n'apparaît pas, recharger la page sans le cache (Cmd + Maj + R sur Mac, Ctrl + F5 sur Windows).

La progression des étudiants est enregistrée dans leur navigateur : une mise à jour du site ne l'efface pas.

## Organisation

```
index.html            page unique
css/themes.css        polices + couleurs des premiers thèmes
css/themes/           un fichier par thème ajouté (Automne, Scarlet, Gilded, Grunge, IFSI, David, Bazaar)
css/base.css          touches en relief, champs, dialogues
css/home.css          accueil, boîtes 3D, page d'un quiz
css/play.css          partie, types de questions, résultats
css/ambiances.css     fonds animés, contours et lueurs propres à certains thèmes
js/main.js            démarrage et navigation
js/views/             écrans : accueil, notice, partie, résultats
js/types/             un fichier par type de question
js/audio.js           sons synthétisés (un pack par thème)
js/sons.js            packs de sons des thèmes ajoutés
js/music.js           musique des thèmes (menu, victoire, défaite)
js/backdrop.js        fonds animés (ciel étoilé, étoiles et cœurs, hologramme)
js/fonds.js           fonds animés des thèmes ajoutés (feuilles, manoir, pièces, cave, drapeau, souk)
js/puffs.js           les deux puffs 3D du thème Mayuff (WebGL)
js/themefx.js         effets de réponse propres à un thème (fleurs, feuilles, pièces, couteaux, fond rose ou rouge)
js/compte.js          comptes : connexion et synchronisation de la progression
js/compte-config.js   configuration Firebase des comptes (à remplir, voir « Comptes »)
js/fx.js              confettis, secousse, tracé d'ECG
js/state.js           sauvegarde locale (records, erreurs, réglages, copies de partiels)
js/partiels.js        partiels blancs : numérotation, lecture des réponses écrites, note sur 20
js/views/partiels.js  page d'une boîte de partiels (liste des sujets, couverture de la fiche)
js/views/copie.js     la copie d'un partiel blanc (réponses, correction, note)
css/partiels.css      styles des partiels blancs
data/catalog.json     rayons, liste des quiz et des boîtes de partiels
data/quizzes/*.json   les questions
data/partiels/*.json  les sujets de partiels blancs
assets/schemas/       images des questions (SVG, PNG, JPG…)
assets/mayuff/        photos des deux puffs du thème Mayuff (textures 3D et monogrammes)
assets/audio/         musiques des thèmes (voir « Thèmes et sons »)
assets/fonts/         polices (libres : licence OFL, voir les fichiers de licence)
```

## Ajouter un quiz

1. Copier un fichier de `data/quizzes/`, par exemple `calculs-de-doses.json`, et le renommer (`mon-quiz.json`, sans espace ni accent).
2. Ajouter `"mon-quiz"` dans la liste `quizzes` de `data/catalog.json`.
3. Remplir l'en-tête :

```json
{
  "title": "Soins d'urgence",
  "short": "Urgences",              // texte sur la tranche de la boîte
  "subtitle": "RCP, Glasgow, anaphylaxie",
  "ue": "UE 4.3",
  "badge": "S4",
  "shelf": "S4",                    // id d'un rayon de catalog.json
  "color": "c6",                    // c1 à c6 : suit le thème choisi
  "icon": "pill",                   // logo en filigrane : pill, lungs, virus, talk, vial, syringe (js/icons.js)
  "wip": "Texte affiché sur la notice", // facultatif : ruban « En construction » sur la boîte
  "description": "Texte de la notice.",
  "tags": ["mots", "pour", "la recherche"],
  "time": { "number": 90 },         // facultatif : secondes par type en mode Défi
  "categories": [                   // facultatif : chapitres à cocher avant la partie
    { "id": "anticoag", "title": "Anticoagulants" },
    { "id": "cardio", "title": "Cardiovasculaire" }
  ],
  "questions": [ ... ]
}
```

Les commentaires `//` ci-dessus sont là pour l'explication : un vrai fichier JSON n'en accepte pas.

Quand une boîte est entièrement réorganisée (catégories refaites), on change son champ `"rev"` (par exemple `"rev": "2026-12-02"`) : chez les étudiants, les filtres de catégories et de types de cette boîte repartent sur « tout coché » ; la difficulté et le nombre de questions restent mémorisés.

Pour séparer une catégorie en deux, on garde l'`id` de l'ancienne et on ajoute à la nouvelle `"from": "<id de l'ancienne>"` : chez les étudiants qui avaient coché l'ancienne, la nouvelle est cochée aussi. Une catégorie ajoutée plus tard est cochée d'office ; on lui met `"added": "<date>"` pour que ce soit vrai aussi chez ceux dont les réglages datent d'avant le 30/11/2026.

Si une question est mal écrite, elle est ignorée et un bandeau jaune l'indique sur l'accueil ; le détail s'affiche dans la console du navigateur (F12).

## Les types de questions

Champs communs à toutes les questions : `type`, `prompt` (l'énoncé), `explain` (la correction, facultative mais conseillée), `time` (secondes en mode Défi, facultatif), `media` (une image au-dessus de l'énoncé : `{ "src": "assets/schemas/x.png", "alt": "description" }`).

`variants` : d'autres façons de poser **la même** question. À chaque tirage, le site choisit au hasard entre `prompt` et ses variantes (jamais deux fois de suite la même), pour qu'on ne reconnaisse pas une question à sa formulation. Ce n'est pas une nouvelle question : le compteur, les records et « Mes erreurs » ne changent pas. Chaque variante doit garder les mêmes données et la même réponse (pour un vrai/faux, la même vérité).

```json
{ "type": "truefalse", "prompt": "La théophylline a une marge thérapeutique étroite.",
  "variants": ["La zone thérapeutique de la théophylline est étroite.",
               "Entre dose efficace et dose toxique, la théophylline laisse peu de marge."],
  "answer": true }
```

Deux champs servent aux réglages de partie :
- `level` : difficulté, `1` (facile), `2` (moyen) ou `3` (difficile). Sans ce champ, la question est « moyenne ». Les questions moyennes rapportent 25 % de points en plus, les difficiles 50 %.
- `cat` : l'`id` d'une des `categories` du quiz. Obligatoire si le quiz a des catégories, sinon la question est ignorée.

```json
{ "cat": "anticoag", "level": 3, "type": "text", "prompt": "Antidote du dabigatran ?", "answers": ["Praxbind", "idarucizumab"] }
```

Deux champs facultatifs aident à faire évoluer une boîte :
- `id` : identifiant fixe (ex. `28-avc-01`). Sans lui, la question est reconnue par son énoncé : la reformuler la ferait sortir de la liste « Mes erreurs » des étudiants. Avec un `id`, on peut la réécrire librement.
- `src` : le document d'où vient la question (ex. `memo`), décrit dans la liste `sources` du quiz. Pratique pour repérer les recoupements quand un nouveau cours arrive.

Une question doit se comprendre seule : les questions sont tirées au hasard, celle d'avant n'est donc pas forcément affichée.

Mise en forme possible dans les textes : `**gras**`, `*italique*`, `O~2~` (indice), `m^2^` (exposant).

| Type | À quoi ça sert |
|---|---|
| `choice` | QCM de 2 à 6 propositions, une ou plusieurs bonnes réponses |
| `truefalse` | Vrai ou faux |
| `text` | Réponse à écrire, fautes de frappe tolérées |
| `number` | Calcul, avec unité et marge d'erreur |
| `slider` | Placer une valeur sur un curseur |
| `range` | Placer une fourchette (deux bornes) |
| `hotspot` | Cliquer au bon endroit d'une image |
| `label` | Légender un schéma |
| `order` | Remettre des étapes dans l'ordre |
| `match` | Associer deux colonnes |
| `suffix` | Des noms sans leur fin : écrire le suffixe commun (-pril, -olol…) |
| `cite` | Citer plusieurs éléments (« Cite 3 HBPM »), dans n'importe quel ordre |
| `sort` | Glisser des étiquettes dans 2 à 5 familles |

```json
{ "type": "choice", "prompt": "…", "options": ["A", "B", "C", "D"], "answer": 0 }
{ "type": "choice", "prompt": "…", "options": ["A", "B", "C"], "answer": [0, 2] }
{ "type": "truefalse", "prompt": "…", "answer": true }
{ "type": "text", "prompt": "…", "answers": ["nœud sinusal", "nœud sino-atrial"] }
{ "type": "text", "prompt": "…", "answers": ["15"], "match": "exact" }
{ "type": "number", "prompt": "…", "answer": 41.67, "tolerance": 1, "unit": "gouttes/min",
  "answerText": "environ 42 gouttes/min" }
{ "type": "slider", "prompt": "…", "min": 80, "max": 100, "step": 1, "answer": 95,
  "tolerance": 1, "unit": "%" }
{ "type": "range", "prompt": "…", "min": 2, "max": 7, "step": 0.1, "answer": [3.5, 5.0],
  "tolerance": 0.2, "unit": "mmol/L" }
{ "type": "order", "prompt": "…", "items": ["Étape 1", "Étape 2", "Étape 3"] }
{ "type": "match", "prompt": "…", "left": "Médicament", "right": "Antidote",
  "pairs": [["AVK", "Vitamine K"], ["Morphine", "Naloxone"]] }
{ "type": "suffix", "prompt": "…", "words": ["Ramipril", "Périndopril", "Énalapril"], "suffix": "pril" }
{ "type": "cite", "prompt": "Cite 3 HBPM.", "need": 3,
  "answers": [["énoxaparine", "Lovenox"], ["tinzaparine", "Innohep"], "daltéparine"] }
{ "type": "sort", "prompt": "…", "groups": [
    { "name": "IEC", "items": ["Ramipril", "Périndopril"] },
    { "name": "ARA II", "items": ["Losartan", "Valsartan"] } ] }
```

Remarques :
- Les nombres s'écrivent avec un point dans le JSON (`2.5`) ; l'étudiant peut taper `2,5`.
- `choice` mélange les propositions ; `"shuffle": false` garde l'ordre (utile pour « Palier 1, 2, 3 »).
- `order` : écrire les étapes **dans le bon ordre**, le site les mélange.
- `slider` et `range` donnent une partie des points quand on est proche sans être dans la marge.
- `suffix` : chaque mot de `words` doit finir par `suffix` ; le site affiche le début du mot et l'étudiant écrit la fin.
- `cite` : un élément peut avoir des synonymes (`["énoxaparine", "Lovenox"]`) qui ne comptent qu'une fois. Sans `need`, il faut tout citer. Les fautes de frappe sont tolérées, sauf sur la première lettre.
- `sort` : on glisse les étiquettes à la souris ou au doigt, ou on touche une étiquette puis sa zone (au clavier : chiffres 1 à 5). Entre 4 et 24 étiquettes.
- QCM à plusieurs réponses : le nombre de bonnes réponses s'affiche au-dessus des propositions.

### Questions tirées au sort

Pour qu'une question ne revienne pas toujours identique, elle peut contenir une **réserve** dans laquelle chaque partie tire au hasard. C'est toujours la même question (même identifiant, mêmes records) : seul le contenu affiché change.

```json
{ "type": "choice", "prompt": "Ramipril : quels effets indésirables ?",
  "options": ["Toux sèche", "Hypotension", "Hyperkaliémie", "Hypokaliémie", "Bradycardie", "Œdèmes des chevilles"],
  "answer": [0, 1, 2], "pick": 4, "correct": [1, 3] }
{ "type": "choice", "prompt": "Lequel de ces médicaments est un antiviral ?",
  "options": ["Oseltamivir", "Aciclovir", "Fluconazole", "Amoxicilline", "Nystatine"],
  "answer": [0, 1], "pick": 4, "correct": 1 }
{ "type": "truefalse", "prompt": "Le furosémide expose à une hypokaliémie.", "answer": true,
  "opposites": ["Le furosémide expose à une hyperkaliémie."] }
{ "type": "match", "pairs": [["Ramipril", "IEC"], ["Périndopril", "IEC"], ["Losartan", "ARA II"], …], "pick": 4 }
{ "type": "sort", "groups": [ … 5 familles … ], "pick": { "groups": 3, "items": [2, 3] } }
{ "type": "suffix", "words": ["Ramipril", "Périndopril", "Énalapril", "Captopril", "Lisinopril"], "suffix": "pril", "pick": 4 }
```

- `choice` : `pick` = nombre de propositions affichées (2 à 6), tirées parmi `options` (qui peut alors en contenir plus de 6). `correct` = nombre de bonnes réponses parmi elles : un nombre, ou `[min, max]`. Avec `"correct": 1`, c'est un QCM à une seule réponse dont la bonne change à chaque partie. Sans `correct`, il y a au moins une bonne réponse et au moins un piège.
- `truefalse` : `opposites` = des énoncés sur le même point mais de vérité contraire. Une partie sur deux, l'un d'eux remplace l'énoncé et la réponse s'inverse. L'explication (`explain`) doit donc convenir aux deux cas : ne pas la commencer par « Vrai » ou « Faux ».
- `match` : `pick` = nombre de paires affichées. Un même élément peut figurer dans plusieurs paires de la réserve (plusieurs IEC pour « IEC ») : le tirage ne montre jamais deux paires qui se disputent la même case.
- `sort` : `pick.groups` = nombre de familles affichées, `pick.items` = nombre d'étiquettes par famille (un nombre, ou `[min, max]` pour que le compte ne trahisse pas la dernière).
- `suffix` : `pick` = nombre de noms affichés.
- « Rejouer » refait un tirage ; « À revoir » remontre exactement ce qui a été raté.

Pour que la bonne réponse ne se repère pas d'elle-même, les pièges doivent être plausibles (des effets indésirables d'autres médicaments, pas des propositions hors sujet) et d'une longueur comparable aux bonnes réponses : on met le détail dans `explain` plutôt que dans la proposition.

### Questions sur image

Les positions sont en **pourcentage** de l'image (0 à 100, depuis le coin haut gauche), donc elles restent justes quelle que soit la taille de l'écran.

```json
{
  "type": "hotspot",
  "prompt": "Clique sur le ventricule gauche.",
  "image": "assets/schemas/coeur.svg",
  "alt": "Schéma du cœur vu de face, sans légende",
  "zones": [
    { "id": "vg", "label": "le ventricule gauche", "shape": "rect", "x": 52.5, "y": 56.4, "w": 34, "h": 37 },
    { "id": "od", "label": "l'oreillette droite", "shape": "circle", "x": 33, "y": 45, "r": 12 }
  ],
  "answer": "vg"
}
```

- `rect` : `x`, `y` = coin haut gauche, `w`, `h` = largeur et hauteur. `circle` : `x`, `y` = centre, `r` = rayon (en % de la largeur).
- `answer` peut être une liste (`["qrs1", "qrs2"]`) quand plusieurs zones sont justes.
- Les zones qui ne sont pas la réponse servent à dire à l'étudiant où il a cliqué (« Ton repère est sur : … »).

```json
{
  "type": "label",
  "prompt": "Légende le schéma du cœur.",
  "image": "assets/schemas/coeur.svg",
  "pins": [ { "x": 33, "y": 45.5, "answer": "Oreillette droite" } ],
  "distractors": ["Veine porte"]
}
```

Pour trouver les coordonnées d'un point : ouvrir l'image dans un logiciel qui affiche la position de la souris, puis diviser par la largeur (ou la hauteur) de l'image et multiplier par 100.

## Partiels blancs

Une boîte de partiels contient des **sujets complets** à faire comme le jour de l'examen : questions écrites (« Citez 4 indications… »), puis calculs. L'étudiant écrit ses réponses (une idée par ligne), corrige une question ou rend toute la copie, et obtient une note sur 20. Sa copie en cours reste enregistrée dans le navigateur ; la meilleure note de chaque sujet suit le compte.

Sur la page de la boîte, le contenu des sujets est caché (lignes caviardées) : l'œil de chaque sujet, ou « Tout dévoiler », l'affiche. « Sujet au hasard » tire d'abord un sujet jamais commencé, puis un sujet en cours, puis n'importe lequel (sa copie repart alors à zéro). Un sujet s'ouvre en plein écran comme une partie : barre du site masquée, moniteur, une alvéole par question (on y saute d'un clic), chrono, bouton ✕ ou touche Échap pour quitter (la copie est gardée). Le plein écran du navigateur est demandé au clic sur « Commencer » (pas sur iPhone, qui ne le permet pas) ; un bouton de la barre le coupe ou le remet.

La boîte se déclare dans `data/catalog.json`, liste `partiels`, et vit dans `data/partiels/<id>.json` :

```json
{
  "title": "Partiels blancs", "short": "Partiels 2.11", "ue": "UE 2.11", "badge": "S3",
  "shelf": "S3", "after": "pharmacologie",   // rangée sur le rayon juste après cette boîte
  "color": "c1", "icon": "copie",
  "families": [ { "id": "anticoag", "title": "Anticoagulants" } ],   // tableau « Ce que couvrent les sujets »
  "papers": [
    { "id": "p1", "title": "Partiel blanc n°1", "duration": "2 h", "sections": [
      { "title": "Cardiologie", "fam": ["anticoag"], "parts": [
        { "title": "Les AOD", "questions": [ … ] } ] },
      { "title": "Calculs de doses", "intro": "Texte affiché avant les questions", "questions": [ … ] }
    ] }
  ]
}
```

Les sections sont numérotées 1, 2, 3…, les parties 1.1, 1.2…, les questions a), b), c)… Une section peut avoir des parties (`parts`) ou directement des `questions`.

Format « situation clinique » (UE 2.5, comme la formative de l'IFSI) : `"numbering": "continuous"` sur le sujet numérote les sections I, II… et les questions 1 à N sur tout le sujet (clés de sauvegarde `q1`, `q2`…). Une question peut porter `"context"` (la suite de la situation, affichée juste avant elle : « À J5, … ») et `"table"` (un tableau, première ligne = en-tête ; une cellule vide affiche « … », à remplir sur la copie). Champs de la boîte : `sheetTitle` (titre écrit sur la pile de copies du rayon), `coverageNote` (texte au-dessus du tableau de couverture), `footer` (pied de page).

Sur le rayon, une boîte de partiels n'est pas une boîte de médicament mais une pile de copies doubles (feuille à grands carreaux, tampon « Partiel blanc », meilleure note entourée en rouge), dessinée par `renderPaperStack` dans `js/views/box.js`.

Question écrite : la réponse est lue idée par idée (ligne, virgule, point-virgule) et chaque élément attendu retrouvé est coché.

```json
{ "prompt": "Citez 3 effets indésirables de l'énoxaparine (Lovenox).", "points": 0.5, "need": 3,
  "items": [
    { "t": "Hémorragie", "k": ["hemorrag", "saign"] },
    { "t": "TIH", "k": ["tih", "thrombopeni", "baisse & plaquet"] },
    { "t": "Douleur au point d'injection", "k": ["douleur & inject", "douleur & point"] },
    { "t": "Hématome", "k": ["hematom"], "alt": true }
  ],
  "explain": "Correction affichée après la réponse.", "src": "Fiche · HBPM" }
```

- `need` : nombre d'éléments à citer (par défaut, tous les éléments non `alt`). Les points sont proportionnels aux éléments trouvés.
- `alt` : réponse acceptée en plus, affichée seulement si l'étudiant l'a écrite.
- `k`, les mots-clés (sans accents, en minuscules) : une racine de 4 lettres ou plus accepte la suite du mot (`hemorrag` → hémorragique) et une petite faute, jamais dans les 4 premières lettres (pour ne pas confondre hypo- et hyper-) ; un sigle de moins de 4 lettres doit être écrit tel quel (`tca`) ; `=mot` exige le mot exact (`=prednisone`, pour ne pas accepter prednisolone) ; `*olol` cherche une fin de mot ; `a & b` demande les deux dans la même idée ; `a & !b` demande a sans b (`amoxicil & !clavul`).
- Si la détection se trompe, l'étudiant touche l'élément pour le cocher ou le décocher.

Calcul :

```json
{ "type": "calc", "prompt": "…Quel débit programmer ?", "points": 0.5, "answer": 2, "unit": "mL/h", "tolerance": 0.05,
  "steps": "Concentration : 25 000 ÷ 50 = 500 UI/mL.\nDébit : 1 000 ÷ 500 = **2 mL/h**." }
```

Lecture du résultat : le nombre suivi de l'unité attendue (« 3 ampoules soit 6 mL » → 6), sinon celui suivi d'une abréviation (« 42 gttes/min » pour `gouttes/min` ; pour un débit, le « / » est exigé, donc le « 20 gouttes » d'une formule n'est pas pris), sinon un nombre écrit dans une autre unité si la question la déclare (`"convert": { "g": 1000 }` : « 1,2 g » vaut 1 200 mg), sinon le dernier nombre écrit. L'espace des milliers est recollée (« 1 200 mg »).

## Thèmes et sons

Quatorze thèmes, choisis avec le bouton **Thèmes** en haut à droite :

- **Officine** (clair), **Garde de nuit** (sombre), **Contraste élevé** (noir, contours jaunes et blancs), **Nuit étoilée** (ciel animé) ;
- **Pinksoni** : rose, étoiles filantes qui éclatent en cœurs, fleurs qui éclosent sur les bonnes réponses ;
- **Mayuff** : deux puffs en 3D (WebGL, cernées de noir), fumée dans les touches, fond rose ou rouge selon la réponse ;
- **Warfare** : hologramme vert, police façon Bank Gothic, musique de menu, de victoire et de défaite ;
- **Automne** : soleil bas, arbres roux, feuilles qui tombent, boutons en tricot jacquard, feuilles qui jaillissent des bonnes réponses ;
- **Scarlet** : manoir écarlate sous une lune de sang, chauves-souris, lance rouge qui traverse le ciel, arrêt du temps avec couteaux d'argent ;
- **Gilded** : cuir frappé d'un monogramme doré et irisé, boutons cousus aux rivets dorés, pièces d'or ;
- **Grunge** : cave rouillée, ampoule qui grésille, toiles d'araignée, tôle larmée sur les boutons, bruit de fond inquiétant ;
- **IFSI** : feuille d'écolier à carreaux Seyès, titres manuscrits, boutons de site des années 2000 ;
- **David** : drapeau bleu et blanc qui flotte en fond, Hava Nagila au menu ;
- **Bazaar** : souk en grès, arcades, lanternes, enseignes en arabe, boutons en zellige, musique à l'oud et au darbouka.

Chacun a ses couleurs (`css/themes.css` ou `css/themes/<thème>.css`), parfois un décor animé (`js/backdrop.js`, `js/fonds.js`) et son pack de sons (`js/audio.js`, `js/sons.js`), générés par le navigateur.

Pour ajouter un thème : copier un fichier de `css/themes/` et le lier dans `index.html`, ajouter le thème dans la liste `THEMES` de `js/ui.js`, et un pack de sons du même nom dans `js/sons.js`.

Musiques : Warfare, Scarlet et David (fichiers fournis ; pour David, Hava Nagila), Grunge et Bazaar (composées par le navigateur).

Dans Réglages, **Bruitages** et **Musique** se coupent séparément. **Réduire les animations** fige le site ; le réglage d'animations de l'ordinateur n'est pas suivi automatiquement (sous Windows, « Effets d'animation » coupé figeait tout le site sans qu'on le sache) : les réglages le signalent seulement. Le bouton haut-parleur en haut coupe les deux, puis rétablit les réglages d'avant. Chaque thème musical a son `assets/audio/<thème>/pistes.json`.

### Musique du thème Warfare

Le thème Warfare joue une musique sur les menus (Opening Titles), se tait pendant la partie, puis joue un extrait de victoire (Extraction Point, de 2:20 à 2:34 avec fondu, à partir de 50 % de réussite) ou de défaite (Mission Failed). Elles se coupent dans Réglages (« Musique des thèmes ») ou avec le bouton son. Sans fichier, des musiques composées par le navigateur prennent le relais.

Les fichiers publiés sont des versions préparées (`menu.mp3`, `victoire.mp3`, `defaite.mp3`) ; les originaux restent dans `assets/audio/warfare/originaux/`, ignoré par git. Pour changer de fichier, le déposer dans `assets/audio/warfare/` puis écrire son nom dans `assets/audio/warfare/pistes.json` :

```json
"menu":     { "fichier": "menu.mp3", "volume": 0.5 },
"victoire": { "fichier": "victoire.mp3", "debut": 0, "duree": 0, "volume": 0.8 },
"defaite":  { "fichier": "defaite.mp3", "debut": 0, "duree": 0, "volume": 0.8 }
```

- `debut` : la seconde à laquelle commencer (pour partir directement du refrain, par exemple).
- `duree` : combien de secondes jouer avant le fondu (0 = jusqu'à la fin).
- La rubrique `sons` remplace les bruitages : `"click": "clic.wav"`, `"correct": "…"`, `"wrong": "…"`, `"select": "…"`, `"whoosh": "…"`.

Le dépôt GitHub et le site sont publics : tout fichier poussé dans `assets/audio/` est téléchargeable. Pour qu'un fichier reste sur ton ordinateur, ajoute son nom dans `.gitignore` : il jouera en local mais ne sera pas envoyé en ligne.

## Comptes

Le bouton **Compte** en haut à droite permet de se connecter (Google, Microsoft, GitHub, e-mail et mot de passe…) pour retrouver sa progression sur tous ses appareils. Seuls les résultats partent en ligne : records, erreurs à revoir, statistiques, boîtes déjà ouvertes. Les réglages restent propres à chaque appareil.

Projet Firebase : `quizzoni` (connexion Google, Microsoft et e-mail ; configuration dans `js/compte-config.js`, règles de la base dans `firebase/firestore.rules`, déployées avec `firebase deploy --only firestore:rules` depuis le dossier `firebase/`). Pour refaire la configuration dans un nouveau projet :

1. Sur https://console.firebase.google.com, créer un projet (par exemple `quizzoni`), sans Google Analytics.
2. **Authentication** > Commencer > Sign-in method : activer **Google** et **Adresse e-mail/Mot de passe**. Microsoft, GitHub, Facebook demandent en plus de créer une application chez eux (la console explique quoi copier).
3. **Authentication** > Settings > Domaines autorisés : ajouter `madsaem.github.io`.
4. **Firestore Database** > Créer une base (mode production, région Europe), puis onglet Règles, coller et publier :

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /progression/{uid} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow write: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['data', 'updatedAt'])
        && request.resource.data.data is string
        && request.resource.data.data.size() < 500000;
    }
  }
}
```

5. Paramètres du projet > Vos applications > icône web `</>` : enregistrer l'application, copier l'objet `firebaseConfig` dans `js/compte-config.js` (constante `FIREBASE`), et ajuster la liste `PROVIDERS` selon les moyens de connexion activés.
6. Pousser sur GitHub : le bouton Compte propose alors la connexion.

## Ajouter un type de question

Copier un fichier de `js/types/` (par exemple `truefalse.js`), l'adapter, puis l'ajouter dans `js/types/index.js`. Le haut de `index.js` décrit ce que chaque type doit fournir.

## Réglages d'une partie

Sur la page d'un quiz (la « notice »), avant de commencer :
- **Catégories** (si le quiz en a) : on coche les chapitres à réviser ;
- **Types de questions** (si la boîte en a plusieurs) : on garde seulement les types voulus (QCM, vrai ou faux…). Les compteurs tiennent compte des catégories et de la difficulté choisies ;
- **Difficulté** : tous niveaux, facile, moyen ou difficile ;
- **Nombre de questions** : 10, 20, 30, toutes, ou un nombre au choix (« Autre »), tirées au hasard ;
- **Mode** : Entraînement ou Défi.

Le nombre de questions disponibles s'affiche à chaque choix, et les réglages sont mémorisés pour chaque quiz.

## Contenu

Rayon **Semestre 3** : Pharmacologie (UE 2.11), Processus obstructifs (UE 2.8), Processus infectieux (UE 2.5), Soins éducatifs et préventifs (UE 4.6, en construction : éducation thérapeutique pour l'instant). Rayon **Spécialisées** : Valeurs normales et Calculs de doses.

La boîte Processus infectieux (UE 2.5) a été reconstruite le 02/12/2026 (526 questions, les anciennes ont été retirées) et suit les cours : fac de M. Poli (fièvre et examens, tuberculose) et de Mme Falchi (virus et infections virales, grippe et virus respiratoires, inflammation), puis IFSI : précautions standard et isolements, IAS et ISO, schémas du cœur, des poumons et de l'appareil digestif (`assets/schemas/coeur-anatomie.svg`, `poumons.svg`, `appareil-digestif.svg`), et une catégorie par pathologie au niveau de la synthèse du cours (définition, causes, complications majeures, examens et pourquoi, surveillance, traitement et pourquoi). Les identifiants sont en `25-<catégorie>-NN`. Les fiches de synthèse en PDF correspondantes sont sur le Mac, dans `Bureau/2.5/Fiches de synthèse`.

La boîte **Partiels blancs** (UE 2.11, ajoutée le 08/12/2026) contient 8 sujets sur 20 points construits sur le plan du partiel blanc de pharmacologie (1. cardiologie en 3 parties, 2. une pathologie, 3. anti-inflammatoires, 4. infectiologie, 5. une question courte, 6. calculs de doses dont un débit au pousse-seringue, 7. PCA). Le sujet n°1 reprend les thèmes du blanc fait en cours. Les corrections suivent la fiche de révisions pharmaco S3 ; quand la fiche ne dit rien (signes cliniques de l'infection urinaire, règle des 5B…), la question l'indique sous la correction. Le mode d'action n'est jamais demandé.

La boîte **Partiels blancs UE 2.5** (`partiels-ue25`, ajoutée le 12/12/2026) contient 10 sujets sur 20 points au format de la formative de Mme Guicheney : deux situations cliniques qui avancent dans le temps, environ 25 questions numérotées (hypothèses, signes à relever, examens argumentés, bilan biologique en tableau à interpréter avec les normes, surveillances, isolements, 2 ou 3 calculs de dose et de débit). Le sujet n°1 est la formative elle-même, corrigée sur le cours. Les notions de la fac (M. Poli, Mme Falchi, tutorat) sont posées dans les situations. Corrections : cours de Mme Guicheney, fiches de synthèse UE 2.5, cours de la fac ; ce qui en sort est signalé sous la question.

La boîte Pharmacologie (313 questions) reprend la fiche de révision pharmaco S3 (anticoagulants, antibiotiques, antiviraux et antifongiques, cardio, asthme et BPCO, digestif, anti-inflammatoires, urologie, vaccins), avec une large part sur les effets indésirables et la surveillance. 186 questions tirent leurs médicaments, leurs familles ou leurs propositions au sort à chaque partie. Les questions ajoutées le 30/11/2026 ont un `id` en `ph2-<catégorie>-NN`. Quelques questions vont au-delà de la fiche (statines, antifongiques, antiparasitaires, types de vaccins, relais héparine-AVK) : elles portent `"src": "complement"`. Les questions ont été rédigées à partir des repères usuels de la formation (référentiel 2009, numéros d'UE indicatifs). Elles doivent être relues par des étudiants ou des formateurs avant une diffusion large : certaines valeurs varient selon les laboratoires et les protocoles des services.
