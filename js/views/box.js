// La boîte de médicament en 3D qui représente un quiz.
import { h, fmt } from '../utils.js';
import { icon } from '../icons.js';
import * as store from '../state.js';
import { bestNote } from '../partiels.js';

/** Couleur d'un quiz : "c1"…"c6" (suit le thème) ou une couleur CSS. */
export function quizColorVars(quiz) {
  const c = quiz.color || 'c2';
  if (/^c[1-6]$/.test(c)) return { '--c': `var(--${c})`, '--c-ink': `var(--${c}-ink)` };
  return { '--c': c, '--c-ink': '#fff' };
}

let burstPath = null;
function starburst(points = 18, inner = 0.84) {
  if (burstPath) return burstPath;
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI * i) / points - Math.PI / 2;
    const r = i % 2 ? 50 * inner : 50;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)}% ${(50 + r * Math.sin(a)).toFixed(1)}%`);
  }
  burstPath = `polygon(${pts.join(', ')})`;
  return burstPath;
}

/**
 * Texte des boîtes : réduit le titre (et le nom sur la tranche) tant qu'ils dépassent.
 * Les polices des thèmes n'ont pas toutes la même largeur ; à rappeler quand le thème,
 * la taille de l'écran ou les polices chargées changent.
 */
export function fitBoxText(root = document) {
  root.querySelectorAll('.box__title').forEach((el) => {
    el.style.fontSize = '';
    const content = el.closest('.box__content');
    let size = parseFloat(getComputedStyle(el).fontSize);
    const min = size * 0.5;
    const over = () => el.scrollWidth > el.clientWidth + 1 || (content && content.scrollHeight > content.clientHeight + 1);
    for (let i = 0; i < 24 && over() && size > min; i++) {
      size *= 0.94;
      el.style.fontSize = `${size}px`;
    }
  });
  root.querySelectorAll('.box__side span').forEach((el) => {
    el.style.fontSize = '';
    const side = el.parentElement;
    let size = parseFloat(getComputedStyle(el).fontSize);
    const min = size * 0.5;
    const over = () => el.offsetHeight > side.clientHeight - 10 || el.offsetWidth > side.clientWidth - 6;
    for (let i = 0; i < 20 && over() && size > min; i++) {
      size *= 0.92;
      el.style.fontSize = `${size}px`;
    }
  });
}

/**
 * Partiels blancs : pas une boîte de médicament mais une pile de copies doubles
 * (feuille à grands carreaux, marge rouge, tampon « Partiel blanc », note entourée).
 */
function renderPaperStack(quiz, { href, sticker }) {
  const best = bestNote(quiz, store.progressFor);
  const n = quiz.papers.length;
  const dose = `${n} sujet${n > 1 ? 's' : ''} complet${n > 1 ? 's' : ''}`;
  const isNew = sticker && best == null && !store.isSeen(quiz.id);
  const tag = href ? 'a' : 'div';
  const duration = quiz.papers[0]?.duration || '';

  const front = h('div', { class: 'box__face sheet' },
    h('div', { class: 'sheet__head' }, h('span', {}, quiz.ue || ''), h('span', {}, quiz.badge || '')),
    h('div', { class: 'sheet__stamp' }, 'Partiel blanc'),
    h('div', { class: 'box__content sheet__content' },
      h('h3', { class: 'box__title sheet__title' }, quiz.sheetTitle || quiz.subject || quiz.title),
      h('p', { class: 'sheet__name' }, h('span', {}, 'Nom :'), h('i', {})),
      h('p', { class: 'sheet__dose' }, `${dose}${duration ? ` · ${duration}` : ''}`)),
    h('div', { class: `sheet__grade${best == null ? ' is-empty' : ''}`, 'aria-hidden': 'true' },
      h('b', {}, best == null ? '' : fmt(best)), h('small', {}, '/20')),
    quiz.wip ? h('div', { class: 'box__wip', 'aria-hidden': 'true' }, h('span', {}, 'En construction')) : null);

  const body = h('div', { class: 'box__body' },
    h('div', { class: 'box__face sheet sheet--back sheet--b2', 'aria-hidden': 'true' }),
    h('div', { class: 'box__face sheet sheet--back sheet--b1', 'aria-hidden': 'true' }),
    front,
    h('div', { class: 'box__face box__side', 'aria-hidden': 'true' }),
    h('div', { class: 'box__face box__top', 'aria-hidden': 'true' }),
    h('div', { class: 'sheet__clip', 'aria-hidden': 'true' }),
    isNew ? h('div', {
      class: 'sticker',
      style: { clipPath: starburst(), transform: 'translateZ(6px) rotate(-14deg)' },
      'aria-hidden': 'true',
    }, 'Nouveau') : null);

  const record = best == null ? ' Pas encore fait.' : ` Meilleure note : ${fmt(best)} sur 20.`;
  const label = `${quiz.title}${quiz.ue ? `, ${quiz.ue}` : ''}. ${dose}.${record}`;
  return h(tag, {
    class: 'box box--paper',
    href,
    style: quizColorVars(quiz),
    'aria-label': href ? label : null,
  }, body, h('div', { class: 'box__shadow', 'aria-hidden': 'true' }));
}

export function renderBox(quiz, { href = null, sticker = true } = {}) {
  // une boîte de partiels blancs contient des sujets, notés sur 20
  const isPartiels = quiz.kind === 'partiels';
  if (isPartiels) return renderPaperStack(quiz, { href, sticker });
  const best = isPartiels ? bestNote(quiz, store.progressFor) : null;
  const prog = isPartiels ? (best != null ? { best } : null) : store.progressFor(quiz.id);
  const n = isPartiels ? quiz.papers.length : quiz.questions.length;
  const dose = isPartiels ? `${n} sujet${n > 1 ? 's' : ''} complet${n > 1 ? 's' : ''}` : `Boîte de ${n} question${n > 1 ? 's' : ''}`;
  const tag = href ? 'a' : 'div';
  // « Nouveau » jusqu'à la première ouverture de la boîte
  const isNew = sticker && !prog && !store.isSeen(quiz.id);

  const front = h('div', { class: 'box__face box__front' },
    quiz.icon ? icon(quiz.icon, 'box__logo') : null,
    h('div', { class: 'box__band' }, h('span', {}, quiz.ue || ''), h('span', {}, isNew ? '' : quiz.badge || '')),
    h('div', { class: 'box__content' },
      h('h3', { class: 'box__title' }, quiz.title),
      quiz.subtitle ? h('p', { class: 'box__sub' }, quiz.subtitle) : null,
      h('p', { class: 'box__dose' }, icon('box'), dose),
      h('div', { class: 'box__stripes', 'aria-hidden': 'true' })),
    prog ? h('div', { class: 'box__stamp', 'aria-hidden': 'true' }, h('small', {}, 'Record'),
      h('b', {}, isPartiels ? `${fmt(prog.best)}/20` : `${prog.bestPct} %`)) : null,
    quiz.wip ? h('div', { class: 'box__wip', 'aria-hidden': 'true' }, h('span', {}, 'En construction')) : null);

  const body = h('div', { class: 'box__body' },
    front,
    h('div', { class: 'box__face box__side', 'aria-hidden': 'true' }, h('span', {}, quiz.short || quiz.title)),
    h('div', { class: 'box__face box__top', 'aria-hidden': 'true' }),
    isNew ? h('div', {
      class: 'sticker',
      style: { clipPath: starburst(), transform: 'translateZ(3px) rotate(-14deg)' },
      'aria-hidden': 'true',
    }, 'Nouveau') : null);

  const record = !prog ? ' Pas encore fait.' : isPartiels ? ` Meilleure note : ${fmt(prog.best)} sur 20.` : ` Record : ${prog.bestPct} %.`;
  const label = `${quiz.title}${quiz.ue ? `, ${quiz.ue}` : ''}. ${dose}.${quiz.wip ? ' En construction.' : ''}${record}`;
  return h(tag, {
    class: 'box',
    href,
    style: quizColorVars(quiz),
    'aria-label': href ? label : null,
  }, body, h('div', { class: 'box__shadow', 'aria-hidden': 'true' }));
}

/** La boîte posée sur son étagère, qu'on fait tourner au doigt ou à la souris. */
export function spinStage(quiz) {
  const box = renderBox(quiz, { sticker: false });
  const body = box.querySelector('.box__body');
  const stageEl = h('div', { class: 'intro__stage', 'aria-hidden': 'true' }, box);
  let drag = null;
  stageEl.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    stageEl.setPointerCapture(e.pointerId);
    body.style.transition = 'none';
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const ry = Math.max(-80, Math.min(40, -18 + dx * 0.45));
    const rx = Math.max(-35, Math.min(20, -8 - dy * 0.25));
    body.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  });
  const release = () => {
    if (!drag) return;
    drag = null;
    body.style.transition = 'transform .9s cubic-bezier(.34, 1.56, .64, 1)';
    body.style.transform = '';
  };
  stageEl.addEventListener('pointerup', release);
  stageEl.addEventListener('pointercancel', release);
  return stageEl;
}
