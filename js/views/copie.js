// Une copie de partiel blanc, en plein écran comme une partie : tout le sujet sur
// une feuille, réponses écrites, correction question par question ou copie rendue
// d'un coup, note sur 20.
import { h, md, fmt, prefersReducedMotion } from '../utils.js';
import { icon } from '../icons.js';
import * as store from '../state.js';
import { getPartiels } from '../data.js';
import { paperKey, autoMarks, scoreOf, noteOn20, pts, duration, answered } from '../partiels.js';
import { sound } from '../audio.js';
import { music } from '../music.js';
import { confirmDialog, canFullscreen, isFullscreen, enterFullscreen, exitFullscreen } from '../ui.js';
import { rain, createMonitor } from '../fx.js';
import { setMood } from '../themefx.js';
import { quizColorVars } from './box.js';

function mention(note) {
  if (note >= 18) return 'Excellent : tu es prêt.';
  if (note >= 15) return 'Très bonne copie.';
  if (note >= 12) return 'Bonne copie, encore quelques trous.';
  if (note >= 10) return 'La moyenne est là. On consolide.';
  if (note >= 7) return 'Encore un passage sur la fiche et ça rentre.';
  return 'On reprend la fiche tranquillement, puis on refait ce sujet.';
}

/** La note monte de 0 à sa valeur, par quarts de point. */
function animateNote(el, to) {
  if (prefersReducedMotion()) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 900);
    el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3)) * 4) / 4);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** "2 h" → 7200 secondes ; "1 h 30" → 5400. */
function secondsOf(text) {
  const m = String(text || '').match(/(\d+)\s*h\s*(\d+)?|(\d+)\s*min/);
  if (!m) return 7200;
  return m[3] ? Number(m[3]) * 60 : Number(m[1]) * 3600 + Number(m[2] || 0) * 60;
}

/** Chrono : "4:05", "1:02:09" */
function clock(sec) {
  const hh = Math.floor(sec / 3600);
  const mm = Math.floor((sec % 3600) / 60);
  const ss = String(sec % 60).padStart(2, '0');
  return hh ? `${hh}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}

const COPIE_ROUTE = /^#\/partiels\/[\w-]+\/[\w-]+$/;
const newDraft = () => ({ v: 1, answers: {}, work: {}, marks: {}, done: {}, submitted: false, note: null, spent: 0, startedAt: Date.now() });

export function renderCopie(root, boxId, paperId) {
  const box = getPartiels(boxId);
  const paper = box?.papers.find((p) => p.id === paperId);
  if (!paper) {
    root.replaceChildren(h('div', { class: 'wrap view' },
      h('a', { class: 'backlink', href: box ? `#/partiels/${box.id}` : '#/' }, icon('back'), 'Retour'),
      h('div', { class: 'notice', style: { marginTop: '1.5rem' } },
        h('h1', { class: 'notice__title' }, 'Sujet introuvable'),
        h('p', { class: 'notice__desc' }, 'Ce partiel blanc n\'existe pas ou a été renommé.'))));
    return null;
  }
  store.markSeen(box.id);
  const key = paperKey(box, paper);
  let draft = store.copie(key) || newDraft();
  const qs = paper.questions;
  const refs = new Map();   // clé de question → éléments de la page
  const limit = secondsOf(paper.duration);
  let destroyed = false;

  /* ------------------------------------------------------- Sauvegarde */
  let saveTimer = 0;
  let discarded = false;   // « Refaire » : cette copie ne doit plus être enregistrée
  const saveNow = () => { clearTimeout(saveTimer); if (!discarded) store.setCopie(key, draft); };
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); };

  const earnedOf = (q) => (draft.done[q.key] ? scoreOf(q, draft.marks[q.key]) * q.points : 0);
  const earnedTotal = () => qs.reduce((a, q) => a + earnedOf(q), 0);
  const currentNote = () => noteOn20(earnedTotal(), paper.total);
  const kindOf = (q) => {
    const sc = scoreOf(q, draft.marks[q.key]);
    return sc >= 0.999 ? 'good' : sc > 0 ? 'mid' : 'bad';
  };

  /* -------------------------------------------------------- En-tête */
  const head = h('header', { class: 'copie__head' },
    h('div', { class: 'copie__top' },
      h('p', { class: 'copie__ue' }, [box.ue, box.subject].filter(Boolean).join(' · ')),
      h('div', { class: 'copie__ncopie', 'aria-hidden': 'true' }, 'N° de copie :', h('span', {}, String(paper.id).replace(/\D/g, '').padStart(3, '0')))),
    h('h1', { class: 'copie__title' }, paper.title),
    h('ul', { class: 'copie__meta', role: 'list' },
      h('li', {}, icon('timer'), `Durée conseillée : ${paper.duration || '2 h'}`),
      h('li', {}, icon('target'), `Barème : ${pts(paper.total)}`),
      h('li', {}, icon('book'), 'Sans document, calculatrice autorisée')),
    h('p', { class: 'copie__rules' },
      'Réponds comme sur ta copie, une idée par ligne. ',
      h('b', {}, 'Corriger'), ' affiche la correction d\'une question ; ',
      h('b', {}, 'Rendre la copie'), ' corrige tout et donne ta note. Les éléments attendus que tu as écrits sont cochés tout seuls : touche un élément pour corriger la détection.'));

  const resultSlot = h('section', { class: 'copie__result', 'aria-live': 'polite', hidden: true });

  /* ------------------------------------------------------ Questions */
  function autosize(el) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 4}px`;
  }

  /** Tableau d'énoncé (bilan biologique…) : la première ligne sert d'en-tête. */
  function tableEl(rows) {
    const [head, ...body] = rows;
    return h('div', { class: 'cq__tablewrap' }, h('table', { class: 'cq__table' },
      h('thead', {}, h('tr', {}, head.map((c) => h('th', { scope: 'col', html: md(c) })))),
      h('tbody', {}, body.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', i ? { html: md(c) } : { scope: 'row', html: md(c) })))))));
  }

  function questionEl(q) {
    const isCalc = q.type === 'calc';
    let field;
    let work = null;
    if (isCalc) {
      work = h('textarea', {
        class: 'field cq__work',
        rows: 2,
        placeholder: 'Pose ton calcul ici (brouillon, non noté)',
        'aria-label': `Calcul de la question ${q.label}`,
        spellcheck: 'false',
        onInput: () => { draft.work[q.key] = work.value; autosize(work); saveSoon(); },
      });
      work.value = draft.work[q.key] || '';
      field = h('input', {
        class: 'field cq__result',
        type: 'text',
        inputmode: 'decimal',
        autocomplete: 'off',
        placeholder: 'Résultat',
        'aria-label': `Résultat de la question ${q.label}${q.unit ? `, en ${q.unit}` : ''}`,
        onInput: () => { draft.answers[q.key] = field.value; saveSoon(); refreshBar(); },
      });
    } else {
      field = h('textarea', {
        class: 'field cq__text',
        rows: Math.min(6, Math.max(2, q.lines || q.need)),
        placeholder: q.need > 1 ? `Une idée par ligne (${q.need} attendues)` : 'Ta réponse',
        'aria-label': `Réponse à la question ${q.label}`,
        spellcheck: 'true',
        lang: 'fr',
        onInput: () => { draft.answers[q.key] = field.value; autosize(field); saveSoon(); refreshBar(); },
      });
    }
    field.value = draft.answers[q.key] || '';

    const checkBtn = h('button', {
      type: 'button',
      class: 'key key--ghost key--sm cq__check',
      onClick: () => correct(q, { focus: true }),
    }, icon('check'), 'Corriger');
    const corr = h('div', { class: 'cq__corr', 'aria-live': 'polite' });
    const scoreEl = h('span', { class: 'cq__score', hidden: true });

    const answerBox = isCalc
      ? h('div', { class: 'cq__calc' }, work,
        h('div', { class: 'cq__resrow' }, h('span', { class: 'cq__reslabel' }, 'Résultat'), field, q.unit ? h('span', { class: 'cq__unit' }, q.unit) : null))
      : field;

    const li = h('li', { class: 'cq', id: `q-${q.key.replace(/\./g, '-')}` },
      q.context ? h('p', { class: 'cq__context', html: md(q.context) }) : null,
      h('div', { class: 'cq__head' },
        h('span', { class: 'cq__letter' }, q.mark),
        h('p', { class: 'cq__prompt', html: md(q.prompt) }),
        h('span', { class: 'cq__pts' }, pts(q.points))),
      Array.isArray(q.table) && q.table.length ? tableEl(q.table) : null,
      answerBox,
      h('div', { class: 'cq__actions' }, checkBtn, scoreEl),
      corr);
    refs.set(q.key, { li, field, work, checkBtn, corr, scoreEl });
    return li;
  }

  /** Affiche la correction d'une question (éléments cochés, réponse attendue). */
  function renderCorr(q) {
    const r = refs.get(q.key);
    const marks = draft.marks[q.key] || [];
    const sc = scoreOf(q, marks);
    const kind = kindOf(q);
    r.li.dataset.state = kind;
    r.field.readOnly = true;
    if (r.work) r.work.readOnly = true;
    r.checkBtn.hidden = true;
    r.scoreEl.hidden = false;
    const found = Math.min(marks.filter(Boolean).length, q.need);
    r.scoreEl.replaceChildren(icon(kind === 'good' ? 'check' : kind === 'mid' ? 'tilde' : 'x'),
      `${q.type === 'calc' ? '' : `${found} sur ${q.need} · `}${fmt(Math.round(sc * q.points * 100) / 100)} / ${pts(q.points)}`);

    const toggle = (i) => {
      const m = draft.marks[q.key] || (draft.marks[q.key] = []);
      m[i] = !m[i];
      sound.play(m[i] ? 'select' : 'click');
      saveNow();
      renderCorr(q);
      refreshBar();
      if (draft.submitted) { draft.note = currentNote(); store.recordPartiel(key, draft.note); saveNow(); renderResult(false); }
    };
    const chip = (it, i, extra) => h('button', {
      type: 'button',
      class: `cq__item${it.alt ? ' is-alt' : ''}`,
      'aria-pressed': String(!!marks[i]),
      title: marks[i] ? 'Compté juste : touche pour le retirer' : 'Pas trouvé dans ta réponse : touche pour le compter',
      onClick: () => toggle(i),
    }, h('span', { class: 'cq__tick', 'aria-hidden': 'true' }, icon(marks[i] ? 'check' : 'x')), h('span', { html: md(it.t) }), extra);

    let body;
    if (q.type === 'calc') {
      body = [
        h('p', { class: 'cq__expect' }, 'Résultat attendu'),
        h('div', { class: 'cq__items' }, chip(q.items[0], 0)),
        q.steps ? h('div', { class: 'cq__steps' }, h('p', { class: 'cq__expect' }, 'Calcul'), h('p', { html: md(q.steps) })) : null,
      ];
    } else {
      const main = q.items.map((it, i) => ({ it, i })).filter(({ it }) => !it.alt);
      const alts = q.items.map((it, i) => ({ it, i })).filter(({ it, i }) => it.alt && marks[i]);
      const headTxt = q.need < main.length ? `${q.need} attendu${q.need > 1 ? 's' : ''} parmi :` : 'Attendu :';
      body = [
        h('p', { class: 'cq__expect' }, headTxt),
        h('div', { class: 'cq__items' },
          main.map(({ it, i }) => chip(it, i)),
          alts.map(({ it, i }) => chip(it, i, h('small', {}, ' accepté')))),
        kind !== 'good' ? h('p', { class: 'cq__nudge' }, icon('check'), 'Tu l\'avais écrit autrement ? Touche l\'élément pour le compter juste.') : null,
        q.answer ? h('p', { class: 'cq__model', html: md(q.answer) }) : null,
      ];
    }
    r.corr.replaceChildren(...[
      ...body,
      q.explain ? h('p', { class: 'cq__explain', html: md(q.explain) }) : null,
      q.src ? h('p', { class: 'cq__src' }, q.src) : null,
    ].filter(Boolean));
    r.corr.hidden = false;
  }

  /** Corrige une question : détection automatique des éléments, puis affichage. */
  function correct(q, { focus = false, silent = false } = {}) {
    if (draft.done[q.key]) return;
    draft.marks[q.key] = autoMarks(q, draft.answers[q.key]);
    draft.done[q.key] = true;
    saveNow();
    renderCorr(q);
    refreshBar();
    if (!silent) {
      const kind = kindOf(q);
      sound.play(kind === 'good' ? 'correct' : kind === 'mid' ? 'partial' : 'wrong');
      monitor?.kick(kind);
    }
    if (focus) refs.get(q.key).corr.querySelector('button')?.focus({ preventScroll: true });
  }

  /* --------------------------------------------------- Sections */
  const sectionEls = paper.sections.map((s) => h('section', { class: 'cs', id: `s-${s.n}` },
    h('h2', { class: 'cs__title' },
      h('span', { class: 'cs__n' }, s.n),
      h('span', { class: 'cs__name' }, s.title),
      h('span', { class: 'cs__pts' }, `(${pts(s.points)})`)),
    s.intro ? h('p', { class: 'cs__intro', html: md(s.intro) }) : null,
    s.parts
      ? s.parts.map((part) => h('div', { class: 'cp' },
        h('h3', { class: 'cp__title' },
          h('span', { class: 'cp__n' }, part.n),
          h('span', {}, part.title),
          h('span', { class: 'cs__pts' }, `(${pts(part.points)})`)),
        part.intro ? h('p', { class: 'cs__intro', html: md(part.intro) }) : null,
        h('ol', { class: 'cq-list', role: 'list' }, part.questions.map(questionEl))))
      : h('ol', { class: 'cq-list', role: 'list' }, s.questions.map(questionEl))));

  /* --------------------------------- Barre du haut : quitter, plaquette, chrono */
  const monitorCanvas = h('canvas', { class: 'stage__monitor', 'aria-hidden': 'true' });
  const quitBtn = h('button', { type: 'button', class: 'key key--sm key--icon stage__quit', 'aria-label': 'Quitter le partiel', onClick: () => askQuit() }, icon('x'));
  // une alvéole par question : remplie quand on a répondu, colorée une fois corrigée ; on y saute d'un clic
  const cells = qs.map((q) => h('button', {
    type: 'button',
    class: 'blister__cell',
    title: q.label,
    'aria-label': `Aller à la question ${q.label}`,
    onClick: () => goTo(q),
  }));
  const blister = h('div', { class: `blister copie-blister${qs.length > 30 ? ' blister--dense' : ''}`, role: 'group', 'aria-label': 'Questions du sujet' }, cells);
  const clockVal = h('span', { class: 'score__value' }, clock(draft.spent));
  const clockLabel = h('span', { class: 'score__label' }, `sur ${paper.duration || '2 h'}`);
  const fsBtn = canFullscreen()
    ? h('button', { type: 'button', class: 'key key--sm key--icon stage__quit copie-fs', onClick: () => { sound.play('click'); if (isFullscreen()) exitFullscreen(); else enterFullscreen(); } })
    : null;
  const refreshFs = () => {
    if (!fsBtn) return;
    const on = isFullscreen();
    fsBtn.replaceChildren(icon(on ? 'compress' : 'expand'));
    fsBtn.setAttribute('aria-label', on ? 'Quitter le plein écran' : 'Plein écran');
  };
  refreshFs();
  const topBar = h('header', { class: 'stage__bar copie-stagebar' }, quitBtn, blister,
    h('div', { class: 'score copie-clock', role: 'timer', 'aria-label': 'Temps passé' }, clockVal, clockLabel), fsBtn);

  function goTo(q) {
    const r = refs.get(q.key);
    r.li.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    if (!r.field.readOnly) r.field.focus({ preventScroll: true });
  }

  /* ----------------------------------------------------- Barre du bas */
  const timeEl = h('span', {});
  const countEl = h('span', {});
  const submitBtn = h('button', { type: 'button', class: 'key copie-bar__go', onClick: () => submit() }, icon('copie'), 'Rendre la copie');
  const noteEl = h('span', { class: 'copie-bar__note' });
  const redoBtn = h('button', { type: 'button', class: 'key key--ghost key--sm', onClick: () => redo() }, icon('retry'), 'Refaire');
  const bottomBar = h('div', { class: 'copie-bar' },
    h('div', { class: 'copie-bar__info' },
      h('span', { class: 'copie-bar__time' }, icon('timer'), timeEl),
      h('span', { class: 'copie-bar__count' }, countEl)),
    h('div', { class: 'copie-bar__actions' }, noteEl, redoBtn, submitBtn));
  const endBtn = h('button', { type: 'button', class: 'key', onClick: () => submit() }, icon('copie'), 'Rendre la copie');

  function refreshBar() {
    const nA = qs.filter((q) => answered(draft, q)).length;
    const nDone = qs.filter((q) => draft.done[q.key]).length;
    countEl.textContent = draft.submitted
      ? `${nDone} questions corrigées`
      : `${nA}/${qs.length} réponses${nDone ? `, ${nDone} corrigée${nDone > 1 ? 's' : ''}` : ''}`;
    timeEl.textContent = `${duration(draft.spent)}${paper.duration && !draft.submitted ? ` sur ${paper.duration}` : ''}`;
    submitBtn.hidden = draft.submitted;
    redoBtn.hidden = !draft.submitted && !nA && !nDone;
    noteEl.hidden = !draft.submitted;
    endBtn.hidden = draft.submitted;
    if (draft.submitted) noteEl.textContent = `${fmt(currentNote())}/20`;
    qs.forEach((q, i) => {
      const c = cells[i];
      const kind = draft.done[q.key] ? kindOf(q) : null;
      c.classList.toggle('is-good', kind === 'good');
      c.classList.toggle('is-mid', kind === 'mid');
      c.classList.toggle('is-bad', kind === 'bad');
      c.classList.toggle('is-filled', !kind && answered(draft, q));
    });
  }

  /* -------------------------------------------------------- Chrono */
  let monitor = null;
  const tick = setInterval(() => {
    if (document.hidden || draft.submitted) return;
    draft.spent += 1;
    clockVal.textContent = clock(draft.spent);
    clockVal.classList.toggle('is-over', draft.spent > limit);
    if (draft.spent % 15 === 0) {
      saveSoon();
      // le cœur du moniteur s'accélère à mesure que le temps file
      monitor?.setBpm(64 + 46 * Math.min(1, draft.spent / limit));
    }
    if (draft.spent % 60 === 0) refreshBar();
  }, 1000);

  /* -------------------------------------------------------- Résultat */
  function renderResult(animate) {
    const note = currentNote();
    const bySection = paper.sections.map((s) => {
      const got = s.questions.reduce((a, q) => a + earnedOf(q), 0);
      return { s, got: Math.round(got * 100) / 100 };
    });
    const weak = qs.filter((q) => scoreOf(q, draft.marks[q.key]) < 0.999);
    const prog = store.progressFor(key);
    const noteBig = h('b', { class: 'copie__note' }, animate ? '0' : fmt(note));
    const nextPaper = box.papers[box.papers.indexOf(paper) + 1];
    resultSlot.replaceChildren(
      h('div', { class: 'copie__score' },
        h('p', { class: 'copie__label' }, 'Ta note'),
        h('p', { class: 'copie__notewrap' }, noteBig, h('span', {}, '/20')),
        h('p', { class: 'copie__mention' }, mention(note)),
        h('p', { class: 'copie__small' },
          `Temps : ${duration(draft.spent)}.`,
          prog && prog.plays > 1 ? ` Record sur ce sujet : ${fmt(prog.best)}/20.` : '')),
      h('ul', { class: 'copie__bysec', role: 'list' }, bySection.map(({ s, got }) => h('li', {},
        h('a', { href: `#s-${s.n}`, onClick: (e) => { e.preventDefault(); document.getElementById(`s-${s.n}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
          h('span', {}, `${s.n}. ${s.title}`),
          h('span', { class: 'copie__bar', style: { '--p': String(s.points ? got / s.points : 0) } }),
          h('b', {}, `${fmt(got)}/${fmt(s.points)}`))))),
      weak.length ? h('div', { class: 'copie__weak' },
        h('p', {}, h('b', {}, `À revoir (${weak.length}) : `),
          weak.map((q, i) => [i ? ', ' : '', h('a', {
            href: `#q-${q.key.replace(/\./g, '-')}`,
            onClick: (e) => { e.preventDefault(); refs.get(q.key).li.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
          }, q.label)]))) : h('p', { class: 'copie__weak' }, h('b', {}, 'Aucune question à revoir. ')),
      h('div', { class: 'copie__actions' },
        h('button', { type: 'button', class: 'key', onClick: () => redo(), style: { '--k-bg': 'var(--c2)', '--k-ink': 'var(--c2-ink)' } }, icon('retry'), 'Refaire ce sujet'),
        nextPaper ? h('a', { class: 'key', href: `#/partiels/${box.id}/${nextPaper.id}`, style: { '--k-bg': 'var(--c4)', '--k-ink': 'var(--c4-ink)' } }, 'Sujet suivant') : null,
        h('a', { class: 'key key--ghost', href: `#/partiels/${box.id}` }, icon('shelf'), 'Tous les sujets')));
    resultSlot.hidden = false;
    if (animate) animateNote(noteBig, note);
  }

  async function submit() {
    if (draft.submitted || document.querySelector('dialog[open]')) return;
    const empty = qs.filter((q) => !answered(draft, q) && !draft.done[q.key]).length;
    const ok = await confirmDialog({
      title: 'Rendre la copie ?',
      text: empty
        ? `${empty} question${empty > 1 ? 's' : ''} sans réponse : ${empty > 1 ? 'elles compteront' : 'elle comptera'} 0. Toute la copie sera corrigée.`
        : 'Toute la copie va être corrigée. Tu pourras encore cocher un élément si tu l\'avais écrit autrement.',
      confirm: 'Rendre ma copie',
      cancel: 'Continuer',
    });
    if (!ok || destroyed) return;
    qs.forEach((q) => correct(q, { silent: true }));
    draft.submitted = true;
    draft.note = currentNote();
    draft.submittedAt = Date.now();
    const isRecord = store.recordPartiel(key, draft.note, { attempt: true });
    saveNow();
    refreshBar();
    renderResult(true);
    resultSlot.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const win = draft.note >= 10;
    monitor?.kick(win ? 'good' : 'bad');
    // comme à la fin d'une partie : musique de victoire ou de défaite selon le thème
    setTimeout(() => { if (!destroyed && !music.outcome(win)) sound.play('finish', draft.note / 20); }, 200);
    setMood(win ? 'win' : 'lose');
    if (draft.note >= 14 || isRecord) setTimeout(() => rain(draft.note >= 18 ? 200 : 110), 350);
  }

  async function redo() {
    if (document.querySelector('dialog[open]')) return;
    const ok = await confirmDialog({
      title: 'Refaire ce sujet ?',
      text: 'Ta copie actuelle est effacée et tu repars d\'une copie vierge. Ta meilleure note est gardée.',
      confirm: 'Copie vierge',
      cancel: 'Annuler',
      danger: true,
    });
    if (!ok || destroyed) return;
    discarded = true;
    clearTimeout(saveTimer);
    store.setCopie(key, newDraft());
    sound.play('whoosh');
    document.dispatchEvent(new CustomEvent('rerender'));   // main.js redessine l'écran (copie vierge)
  }

  /* --------------------------------------------------------- Quitter */
  async function askQuit() {
    if (document.querySelector('dialog[open]')) return;
    sound.play('click');
    const ok = await confirmDialog({
      title: 'Quitter le partiel ?',
      text: draft.submitted
        ? 'Ta copie corrigée reste disponible dans la liste des sujets.'
        : 'Ta copie est enregistrée : tu la retrouveras telle quelle en revenant sur ce sujet.',
      confirm: 'Quitter',
      cancel: 'Continuer le partiel',
      danger: !draft.submitted,
    });
    if (ok && !destroyed) location.hash = `#/partiels/${box.id}`;
  }

  function onKey(e) {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); askQuit(); }
  }
  document.addEventListener('keydown', onKey);
  document.addEventListener('fullscreenchange', refreshFs);
  document.addEventListener('webkitfullscreenchange', refreshFs);

  /* ---------------------------------------------------------- Page */
  const sheet = h('article', { class: 'notice copie' },
    head, resultSlot, sectionEls,
    h('div', { class: 'copie__end' }, h('p', {}, 'Fin du sujet.'), endBtn));

  const stage = h('div', { class: 'stage copie-stage', style: quizColorVars(box) },
    monitorCanvas, topBar,
    h('main', { class: 'copie-main' }, sheet),
    bottomBar);
  root.replaceChildren(stage);
  monitor = createMonitor(monitorCanvas);
  monitor.setBpm(64 + 46 * Math.min(1, draft.spent / limit));

  // copie reprise : corrections déjà faites, champs à la bonne hauteur
  qs.forEach((q) => {
    const r = refs.get(q.key);
    if (r.field.tagName === 'TEXTAREA' && r.field.value) autosize(r.field);
    if (r.work?.value) autosize(r.work);
    if (draft.done[q.key]) renderCorr(q);
  });
  if (draft.submitted) renderResult(false);
  refreshBar();
  saveNow();

  const onLeave = () => { if (!discarded) saveNow(); };
  window.addEventListener('pagehide', onLeave);
  return () => {
    destroyed = true;
    clearInterval(tick);
    monitor?.destroy();
    window.removeEventListener('pagehide', onLeave);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('fullscreenchange', refreshFs);
    document.removeEventListener('webkitfullscreenchange', refreshFs);
    if (!discarded) saveNow();
    // on sort du partiel (pas un autre sujet ni une copie vierge) : on quitte aussi le plein écran
    if (!COPIE_ROUTE.test(location.hash)) exitFullscreen();
  };
}
