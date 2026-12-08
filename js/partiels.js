// Partiels blancs : des sujets complets (questions écrites + calculs), notés sur 20.
// Données : data/partiels/<id>.json, listés dans "partiels" de data/catalog.json.
//
// Un sujet = des sections (1, 2, 3…), découpées ou non en parties (1.1, 1.2…),
// qui contiennent les questions (a, b, c…).
//
// Une question écrite attend des éléments ("items") : la réponse de l'étudiant est
// lue idée par idée et chaque élément retrouvé est coché. L'étudiant peut ensuite
// cocher ou décocher un élément si la détection s'est trompée (il l'avait écrit autrement).
// Un calcul attend un nombre ("answer"), avec une marge ("tolerance").
import { levenshtein, parseNumber, fmt } from './utils.js';

/* ------------------------------------------------------------------ Mots */
const STOP = new Set(['le', 'la', 'les', 'l', 'un', 'une', 'des', 'de', 'd', 'du', 'au', 'aux', 'a', 'et', 'en', 'par', 'pour', 'sur', 'dans', 'avec', 'ou', 'son', 'sa', 'ses', 'est', 'sont', 'qui', 'que', 'tres']);

/** "Douleur au point d'injection" → ["douleur", "point", "injection"] */
export function words(str) {
  return String(str ?? '').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[^a-z0-9*=]+/g, ' ')
    .trim().split(' ')
    .filter((w) => w && !STOP.has(w));
}

/** Une idée par ligne, virgule, point-virgule, tiret de liste… */
function segments(text) {
  return String(text ?? '')
    .split(/[\n,;•·()]+|\s[-–—]\s|\.\s|\.$/)
    .map((s) => words(s.replace(/[*=]/g, ' ')))
    .filter((s) => s.length);
}

/**
 * Un mot de l'étudiant correspond-il à un mot-clé ?
 *   « tca », « nfs », « qt » (moins de 4 lettres) : à l'identique ;
 *   « hemorrag » : racine, accepte hémorragie, hémorragique ; une faute de frappe
 *   passe, mais jamais dans les 4 premières lettres (« hypokali » ne doit pas
 *   accepter « hyperkaliémie ») ;
 *   « *olol » : fin de mot (bisoprolol, aténolol…) ;
 *   « =prednisone » : le mot exact (sans racine ni faute : ne pas confondre avec prednisolone).
 */
function wordMatch(w, k) {
  if (k[0] === '*') return w.length > k.length + 1 && w.endsWith(k.slice(1));
  if (k[0] === '=') return w === k.slice(1);
  if (w === k) return true;
  if (k.length < 4) return false;
  if (w.startsWith(k)) return true;
  if (k.length < 6 || w.slice(0, 4) !== k.slice(0, 4)) return false;
  const budget = k.length >= 9 ? 2 : 1;
  for (let len = k.length - 1; len <= k.length + 1; len++) {
    if (len > w.length) break;
    if (levenshtein(w.slice(0, len), k) <= budget) return true;
  }
  return false;
}

/** Les mots-clés se suivent dans l'idée (« temps quick »). */
function phraseIn(seg, ks) {
  outer: for (let i = 0; i + ks.length <= seg.length; i++) {
    for (let j = 0; j < ks.length; j++) if (!wordMatch(seg[i + j], ks[j])) continue outer;
    return true;
  }
  return false;
}

/**
 * Mots-clés d'un élément : "hemorrag" ou "temps quick" (mots qui se suivent),
 * "douleur & injection" (tous présents dans la même idée, dans n'importe quel ordre),
 * "amoxicil & !clavul" (le premier, sans le second dans la même idée).
 */
function compileKey(key) {
  const parts = String(key).split('&').map((raw) => {
    const neg = raw.trim().startsWith('!');
    return { neg, w: words(neg ? raw.trim().slice(1) : raw) };
  }).filter((p) => p.w.length);
  return parts.some((p) => !p.neg) ? parts : [];
}

/** Éléments retrouvés dans une réponse écrite : [true, false, …] */
export function detect(q, text) {
  const segs = segments(text);
  if (!segs.length) return q.items.map(() => false);
  return q.items.map((it) => it._keys.some((parts) => segs.some((seg) => parts.every((p) => phraseIn(seg, p.w) !== p.neg))));
}

/** Le résultat d'un calcul est-il juste ? */
export function calcOk(q, raw) {
  const v = parseNumber(raw);
  return v != null && Math.abs(v - q.answer) <= q.tolerance + 1e-9;
}

/** Correction automatique d'une question : éléments cochés d'office. */
export function autoMarks(q, answer) {
  return q.type === 'calc' ? [calcOk(q, answer)] : detect(q, answer);
}

/** Part des points obtenue (0 à 1) d'après les éléments cochés. */
export function scoreOf(q, marks) {
  if (!Array.isArray(marks)) return 0;
  const found = marks.filter(Boolean).length;
  return Math.min(found, q.need) / q.need;
}

/** "0,5 point", "2 points" */
export function pts(n) { return `${fmt(n)} point${n >= 2 ? 's' : ''}`; }

/** "1 h 05", "12 min" */
export function duration(sec) {
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

/* ------------------------------------------------------------ Vérification */
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

function prepareQuestion(q, at, problems) {
  if (!q || !q.prompt) { problems.push(`${at} : il manque "prompt".`); return false; }
  q.points = typeof q.points === 'number' && q.points > 0 ? q.points : 1;
  if (q.type === 'calc') {
    if (typeof q.answer !== 'number') { problems.push(`${at} : "answer" doit être un nombre.`); return false; }
    q.tolerance = typeof q.tolerance === 'number' ? q.tolerance : 0;
    q.need = 1;
    q.items = [{ t: q.answerText || `${fmt(q.answer)}${q.unit ? ` ${q.unit}` : ''}` }];
    return true;
  }
  q.type = 'write';
  if (!Array.isArray(q.items) || !q.items.length) { problems.push(`${at} : il faut une liste "items".`); return false; }
  if (q.items.some((it) => !it || !it.t || !Array.isArray(it.k) || !it.k.length)) {
    problems.push(`${at} : chaque élément de "items" a un texte "t" et des mots-clés "k".`);
    return false;
  }
  q.items.forEach((it) => { it._keys = it.k.map(compileKey).filter((parts) => parts.length); });
  const main = q.items.filter((it) => !it.alt).length || q.items.length;
  q.need = Number.isInteger(q.need) && q.need >= 1 ? Math.min(q.need, q.items.length) : main;
  return true;
}

/** Numérote et vérifie les questions d'un bloc (une section sans partie, ou une partie). */
function prepareBlock(block, prefix, where, problems) {
  block.questions = (Array.isArray(block.questions) ? block.questions : [])
    .filter((q, i) => prepareQuestion(q, `${where}, ${prefix} ${LETTERS[i] || i + 1})`, problems));
  block.questions.forEach((q, i) => {
    q.letter = LETTERS[i] || String(i + 1);
    q.key = `${prefix}.${q.letter}`;
    q.label = `${prefix} ${q.letter})`;
  });
  block.points = block.questions.reduce((a, q) => a + q.points, 0);
  return block.questions.length > 0;
}

/**
 * Vérifie une boîte de partiels et prépare ses sujets (numéros, mots-clés compilés,
 * total des points). Renvoie false si elle est inutilisable.
 */
export function preparePartiels(box, problems) {
  const where0 = `Partiels « ${box.id} »`;
  if (!Array.isArray(box.papers) || !box.papers.length) { problems.push(`${where0} : il manque la liste "papers".`); return false; }
  const ids = new Set();
  box.papers = box.papers.filter((p, pi) => {
    const where = `${where0}, ${p.title || `sujet ${pi + 1}`}`;
    if (!p.id || ids.has(p.id)) { problems.push(`${where} : "id" manquant ou en double.`); return false; }
    ids.add(p.id);
    if (!Array.isArray(p.sections) || !p.sections.length) { problems.push(`${where} : il manque "sections".`); return false; }
    p.sections = p.sections.filter((s, si) => {
      s.n = String(si + 1);
      if (Array.isArray(s.parts)) {
        s.parts = s.parts.filter((part, pi2) => {
          part.n = `${s.n}.${pi2 + 1}`;
          return prepareBlock(part, part.n, where, problems);
        });
        s.questions = s.parts.flatMap((part) => part.questions);
        s.points = s.parts.reduce((a, part) => a + part.points, 0);
        return s.parts.length > 0;
      }
      return prepareBlock(s, s.n, where, problems);
    });
    p.questions = p.sections.flatMap((s) => s.questions);
    p.total = p.questions.reduce((a, q) => a + q.points, 0);
    if (!p.questions.length) { problems.push(`${where} : aucune question valable.`); return false; }
    return true;
  });
  return box.papers.length > 0;
}

/** Clé de sauvegarde d'un sujet : "partiels-pharmaco/p3". */
export const paperKey = (box, paper) => `${box.id}/${paper.id}`;

/** Note sur 20, arrondie au quart de point. */
export function noteOn20(earned, total) {
  if (!total) return 0;
  return Math.round((earned / total) * 20 * 4) / 4;
}

/** Meilleure note obtenue sur l'ensemble des sujets d'une boîte (ou null). */
export function bestNote(box, progressFor) {
  let best = null;
  box.papers.forEach((p) => {
    const pr = progressFor(paperKey(box, p));
    if (pr && typeof pr.best === 'number') best = best == null ? pr.best : Math.max(best, pr.best);
  });
  return best;
}

/** La question a-t-elle une réponse écrite ? */
export function answered(draft, q) {
  return !!String(draft?.answers?.[q.key] ?? '').trim();
}
