// Page d'une boîte de partiels blancs : la liste des sujets, ce qu'ils couvrent,
// la note obtenue à chacun.
import { h, fmt } from '../utils.js';
import { icon } from '../icons.js';
import * as store from '../state.js';
import { getPartiels } from '../data.js';
import { paperKey, answered, pts } from '../partiels.js';
import { sound } from '../audio.js';
import { quizColorVars, fitBoxText, spinStage } from './box.js';

export function renderPartiels(root, id) {
  const box = getPartiels(id);
  const back = h('a', { class: 'backlink', href: '#/' }, icon('back'), 'Retour aux rayons');
  if (!box) {
    root.replaceChildren(h('div', { class: 'wrap view' }, back,
      h('div', { class: 'notice', style: { marginTop: '1.5rem' } },
        h('h1', { class: 'notice__title' }, 'Boîte introuvable'),
        h('p', { class: 'notice__desc' }, 'Ces partiels n\'existent pas ou ont été renommés. Retourne aux rayons pour choisir une autre boîte.'))));
    return;
  }
  store.markSeen(box.id);

  /* -------------------------------------------------------------- Sujets */
  const cards = box.papers.map((p, i) => {
    const key = paperKey(box, p);
    const prog = store.progressFor(key);
    const draft = store.copie(key);
    const nQ = p.questions.length;
    const nA = draft ? p.questions.filter((q) => answered(draft, q)).length : 0;
    const status = draft?.submitted
      ? h('span', { class: 'paper__status is-done' }, icon('check'), `Copie rendue : ${fmt(draft.note)}/20`)
      : draft && nA
        ? h('span', { class: 'paper__status is-going' }, icon('copie'), `En cours : ${nA} réponse${nA > 1 ? 's' : ''} sur ${nQ}`)
        : h('span', { class: 'paper__status' }, 'Pas encore fait');
    const label = draft?.submitted ? 'Revoir la copie' : draft && nA ? 'Reprendre' : 'Commencer';
    return h('li', { class: 'paper', style: { '--i': i } },
      h('div', { class: 'paper__head' },
        h('span', { class: 'paper__num', 'aria-hidden': 'true' }, String(i + 1)),
        h('div', {},
          h('h3', { class: 'paper__title' }, p.title),
          p.subtitle ? h('p', { class: 'paper__sub' }, p.subtitle) : null),
        prog ? h('span', { class: 'paper__best', title: 'Meilleure note' }, h('small', {}, 'Record'), `${fmt(prog.best)}/20`) : null),
      h('ol', { class: 'paper__plan', role: 'list' }, p.sections.map((s) => h('li', {},
        h('b', {}, s.n), ' ', s.title,
        s.parts ? h('span', { class: 'paper__parts' }, ` : ${s.parts.map((pt) => pt.title).join(', ')}`) : null))),
      h('div', { class: 'paper__foot' },
        h('span', { class: 'paper__meta' }, `${nQ} questions, ${pts(p.total)}${p.duration ? `, ${p.duration}` : ''}`),
        status,
        h('a', {
          class: 'key key--sm paper__go',
          href: `#/partiels/${box.id}/${p.id}`,
          onClick: () => sound.play('whoosh'),
        }, label)));
  });

  /* ------------------------------------------------ Couverture de la fiche */
  let cover = null;
  if (Array.isArray(box.families) && box.families.length) {
    const has = (p, fam) => p.sections.some((s) => (s.fam || []).includes(fam)
      || (s.parts || []).some((pt) => (pt.fam || []).includes(fam))
      || s.questions.some((q) => (q.fam || []).includes(fam)));
    cover = h('section', { class: 'notice__block' },
      h('h2', {}, 'Ce que couvrent les sujets'),
      h('p', { class: 'notice__hint', style: { marginTop: 0, marginBottom: '.7rem' } },
        'Chaque famille de la fiche tombe au moins une fois. Les plus probables (anticoagulants, cardio, anti-inflammatoires, antibiotiques) reviennent souvent.'),
      h('div', { class: 'cover', role: 'region', 'aria-label': 'Familles couvertes par sujet', tabindex: '0' },
        h('table', {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Famille'),
            box.papers.map((p, i) => h('th', { scope: 'col', title: p.title }, String(i + 1))))),
          h('tbody', {}, box.families.map((f) => h('tr', {},
            h('th', { scope: 'row' }, f.title),
            box.papers.map((p) => {
              const yes = has(p, f.id);
              return h('td', { class: yes ? 'is-on' : '' }, yes ? h('span', { class: 'cover__dot' }, h('span', { class: 'sr-only' }, 'oui')) : '');
            })))))));
  }

  const notice = h('article', { class: 'notice', style: quizColorVars(box) },
    box.ue ? h('p', { class: 'notice__ue' }, box.ue) : null,
    h('h1', { class: 'notice__title' }, box.title),
    box.description ? h('p', { class: 'notice__desc' }, box.description) : null,
    h('section', { class: 'notice__block' },
      h('h2', {}, 'Comment ça marche'),
      h('ol', { class: 'howto', role: 'list' },
        h('li', {}, h('b', {}, 'Réponds comme sur ta copie. '), 'Une idée par ligne : les questions demandent 2 à 5 éléments, comme le jour du partiel.'),
        h('li', {}, h('b', {}, 'Corrige au fil de l\'eau ou rends la copie à la fin. '), 'Chaque élément attendu que tu as écrit est coché tout seul.'),
        h('li', {}, h('b', {}, 'Vérifie la correction. '), 'Si tu l\'avais écrit autrement, touche l\'élément pour le cocher (ou le décocher). Ta note sur 20 suit.'),
        h('li', {}, h('b', {}, 'Ta copie est gardée. '), 'Tu peux fermer la page et revenir : tes réponses t\'attendent.'))),
    h('section', { class: 'notice__block' },
      h('h2', {}, 'Les sujets'),
      h('ol', { class: 'papers', role: 'list' }, cards)),
    cover,
    box.source ? h('p', { class: 'notice__hint' }, box.source) : null);

  const layout = h('div', { class: 'intro intro--partiels', style: quizColorVars(box) },
    h('div', {}, spinStage(box), h('p', { class: 'intro__hint' }, 'Fais tourner la boîte')),
    notice);

  root.replaceChildren(h('div', { class: 'wrap view' }, back, layout,
    h('footer', { class: 'site-footer' }, h('p', {}, 'Les corrections suivent la fiche de révisions pharmaco S3 et le cours de l\'UE 2.11. En cas de doute, c\'est le cours qui fait foi.'))));
  fitBoxText(root);
}
