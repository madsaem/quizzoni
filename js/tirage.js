// Tirage au sort dans une question : à chaque partie, une question peut montrer
// une partie seulement de ses données (des paires, des familles, des propositions…).
// Chaque type décrit son tirage dans une fonction draw(q) ; ce fichier regroupe
// les petits outils communs.

/** Entier au hasard entre a et b inclus. */
export function randInt(a, b) {
  return a + Math.floor(Math.random() * (b - a + 1));
}

/** Un élément au hasard. */
export function oneOf(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** "3" ou "[2, 4]" → [min, max] ; null si mal écrit. */
export function spanOf(v) {
  if (Number.isInteger(v)) return [v, v];
  if (Array.isArray(v) && v.length === 2 && v.every(Number.isInteger) && v[0] <= v[1]) return [v[0], v[1]];
  return null;
}

/** "pick" : nombre entier entre lo et hi (message d'erreur sinon). */
export function checkPick(pick, lo, hi, what) {
  if (!Number.isInteger(pick) || pick < lo || pick > hi) return `"pick" doit être un nombre entre ${lo} et ${hi} (${what})`;
  return null;
}
