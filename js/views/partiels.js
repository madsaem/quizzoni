// Page d'une boîte de partiels blancs : la liste des sujets (contenu caché tant
// qu'on ne clique pas sur l'œil), un tirage au sort, la note obtenue à chacun.
import { h, fmt } from '../utils.js';
import { icon } from '../icons.js';
import * as store from '../state.js';
import { getPartiels } from '../data.js';
import { paperKey, answered, pts } from '../partiels.js';
import { sound } from '../audio.js';
import { enterFullscreen, toast } from '../ui.js';
import { quizColorVars, fitBoxText, spinStage } from './box.js';

const LAST_DRAW = 'quizzoni:dernier-tirage';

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

  /** Lancer un sujet : plein écran (pendant le clic, sinon le navigateur refuse), puis la copie. */
  const launch = (p) => {
    enterFullscreen();
    sound.play('whoosh');
    location.hash = `#/partiels/${box.id}/${p.id}`;
  };

  /* ------------------------------------------------------- Tirage au sort
     D'abord un sujet jamais commencé, sinon un sujet en cours, sinon n'importe
     lequel (sa copie repart alors à zéro, la meilleure note est gardée). Jamais deux
     fois de suite le même. */
  function draw() {
    const copyOf = (p) => store.copie(paperKey(box, p));
    const begun = (p) => {
      const c = copyOf(p);
      return !!c && (c.submitted || Object.keys(c.done || {}).length > 0 || p.questions.some((q) => answered(c, q)));
    };
    const untouched = box.papers.filter((p) => !begun(p));
    const going = box.papers.filter((p) => begun(p) && !copyOf(p).submitted);
    let pool = untouched.length ? untouched : going.length ? going : box.papers;
    let last = null;
    try { last = sessionStorage.getItem(LAST_DRAW); } catch { /* navigation privée */ }
    if (pool.length > 1) pool = pool.filter((p) => p.id !== last);
    const p = pool[Math.floor(Math.random() * pool.length)];
    try { sessionStorage.setItem(LAST_DRAW, p.id); } catch { /* rien */ }
    if (copyOf(p)?.submitted) store.clearCopie(paperKey(box, p));
    toast(`Tiré au sort : ${p.title}`);
    launch(p);
  }

  /* -------------------------------------------------------------- Sujets */
  const reveals = [];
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

    // contenu du sujet : caché (comme un spoiler) tant qu'on ne touche pas l'œil
    const contentId = `contenu-${p.id}`;
    const content = h('div', { class: 'paper__content', id: contentId, hidden: true },
      p.subtitle ? h('p', { class: 'paper__sub' }, p.subtitle) : null,
      h('ol', { class: 'paper__plan', role: 'list' }, p.sections.map((s) => h('li', {},
        h('b', {}, s.n), ' ', s.title,
        s.parts ? h('span', { class: 'paper__parts' }, ` : ${s.parts.map((pt) => pt.title).join(', ')}`) : null))));
    const mask = h('button', {
      type: 'button',
      class: 'paper__mask',
      'aria-label': `Dévoiler le contenu du ${p.title}`,
      onClick: () => setShown(true),
    }, h('span', { class: 'paper__bars', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {})),
      h('span', { class: 'paper__masklabel' }, icon('eye'), 'Contenu caché : touche pour dévoiler'));
    const eye = h('button', {
      type: 'button',
      class: 'paper__eye',
      'aria-controls': contentId,
      onClick: () => setShown(content.hidden),
    });
    function setShown(on, quiet = false) {
      content.hidden = !on;
      mask.hidden = on;
      eye.setAttribute('aria-expanded', String(on));
      eye.setAttribute('aria-label', on ? `Cacher le contenu du ${p.title}` : `Voir le contenu du ${p.title}`);
      eye.title = on ? 'Cacher le contenu' : 'Voir le contenu (spoiler)';
      eye.replaceChildren(icon(on ? 'eyeOff' : 'eye'));
      if (!quiet) { sound.play('click'); refreshAll(); }
    }
    setShown(false, true);
    reveals.push({ setShown, isShown: () => !content.hidden });

    return h('li', { class: 'paper', style: { '--i': i } },
      h('div', { class: 'paper__head' },
        h('span', { class: 'paper__num', 'aria-hidden': 'true' }, String(i + 1)),
        h('h3', { class: 'paper__title' }, p.title),
        prog ? h('span', { class: 'paper__best', title: 'Meilleure note' }, h('small', {}, 'Record'), `${fmt(prog.best)}/20`) : null,
        eye),
      mask,
      content,
      h('div', { class: 'paper__foot' },
        h('span', { class: 'paper__meta' }, `${nQ} questions, ${pts(p.total)}${p.duration ? `, ${p.duration}` : ''}`),
        status,
        h('a', {
          class: 'key key--sm paper__go',
          href: `#/partiels/${box.id}/${p.id}`,
          onClick: (e) => { e.preventDefault(); launch(p); },
        }, label)));
  });

  // « Tout dévoiler » / « Tout cacher »
  const allBtn = h('button', {
    type: 'button',
    class: 'linkbtn',
    onClick: () => {
      const show = !reveals.every((r) => r.isShown());
      reveals.forEach((r) => r.setShown(show, true));
      sound.play('click');
      refreshAll();
    },
  });
  function refreshAll() {
    const all = reveals.every((r) => r.isShown());
    allBtn.replaceChildren(icon(all ? 'eyeOff' : 'eye'), all ? 'Tout cacher' : 'Tout dévoiler');
  }
  refreshAll();

  const drawBtn = h('button', { type: 'button', class: 'key papers__draw', onClick: draw },
    icon('shuffle'), h('span', {}, h('b', {}, 'Sujet au hasard'), h('small', {}, 'Tu découvres le sujet en commençant')));

  /* ------------------------------------------------ Couverture de la fiche */
  let cover = null;
  if (Array.isArray(box.families) && box.families.length) {
    const has = (p, fam) => p.sections.some((s) => (s.fam || []).includes(fam)
      || (s.parts || []).some((pt) => (pt.fam || []).includes(fam))
      || s.questions.some((q) => (q.fam || []).includes(fam)));
    const table = h('div', { class: 'cover', role: 'region', 'aria-label': 'Familles couvertes par sujet', tabindex: '0', hidden: true },
      h('table', {},
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Famille'),
          box.papers.map((p, i) => h('th', { scope: 'col', title: p.title }, String(i + 1))))),
        h('tbody', {}, box.families.map((f) => h('tr', {},
          h('th', { scope: 'row' }, f.title),
          box.papers.map((p) => {
            const yes = has(p, f.id);
            return h('td', { class: yes ? 'is-on' : '' }, yes ? h('span', { class: 'cover__dot' }, h('span', { class: 'sr-only' }, 'oui')) : '');
          }))))));
    const coverBtn = h('button', {
      type: 'button',
      class: 'linkbtn',
      'aria-expanded': 'false',
      onClick: () => {
        table.hidden = !table.hidden;
        coverBtn.setAttribute('aria-expanded', String(!table.hidden));
        coverBtn.replaceChildren(icon(table.hidden ? 'eye' : 'eyeOff'), table.hidden ? 'Voir le tableau (spoiler)' : 'Cacher le tableau');
        sound.play('click');
      },
    }, icon('eye'), 'Voir le tableau (spoiler)');
    cover = h('section', { class: 'notice__block' },
      h('div', { class: 'block-head' }, h('h2', {}, 'Ce que couvrent les sujets'), coverBtn),
      h('p', { class: 'notice__hint', style: { marginTop: 0, marginBottom: '.7rem' } },
        'Chaque famille de la fiche tombe au moins une fois sur l\'ensemble des sujets. Les plus probables (anticoagulants, cardio, anti-inflammatoires, antibiotiques) reviennent souvent.'),
      table);
  }

  const notice = h('article', { class: 'notice', style: quizColorVars(box) },
    box.ue ? h('p', { class: 'notice__ue' }, box.ue) : null,
    h('h1', { class: 'notice__title' }, box.title),
    box.description ? h('p', { class: 'notice__desc' }, box.description) : null,
    h('section', { class: 'notice__block' },
      h('h2', {}, 'Comment ça marche'),
      h('ol', { class: 'howto', role: 'list' },
        h('li', {}, h('b', {}, 'Lance un sujet, ou tire-le au sort. '), 'Il s\'ouvre en plein écran, comme le jour du partiel. Le contenu des sujets reste caché ici, sauf si tu cliques sur l\'œil.'),
        h('li', {}, h('b', {}, 'Réponds comme sur ta copie. '), 'Une idée par ligne : les questions demandent 2 à 5 éléments.'),
        h('li', {}, h('b', {}, 'Corrige au fil de l\'eau ou rends la copie à la fin. '), 'Chaque élément attendu que tu as écrit est coché tout seul ; si tu l\'avais écrit autrement, touche-le pour le cocher. Ta note sur 20 suit.'),
        h('li', {}, h('b', {}, 'Ta copie est gardée. '), 'Tu peux quitter et revenir : tes réponses t\'attendent.'))),
    h('section', { class: 'notice__block' },
      h('div', { class: 'block-head' }, h('h2', {}, 'Les sujets'), allBtn),
      drawBtn,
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
