/* Recipe Snap motion layer: adds entrance animations when you move between screens,
 * a little pop when you favorite something, and a slide when cooking steps change.
 * It only adds and removes CSS classes. It never touches recipes, storage or buttons. */
(function () {
  'use strict';
  const app = document.getElementById('app');
  if (!app || !window.MutationObserver) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduce && reduce.matches;

  const STAGGER = [
    '.home-hero', '.search', '.tiles > *', '.sec-head', '.hscroll > *', '.pcats > *', '.empty-card',
    '.chips', '.count-line', '.grid2 > *', '.rlist > *', '.colls .rcard',
    '.welcome > *', '.detail-head', '.scaler', '.ings li', '.steps li',
    '.gtabs', '.gsec', '.pf-menu > *', '.set-block'
  ].join(',');

  let entering = true;      // first paint animates too
  let popFav = null;
  let lastCookStep = null;
  let cleanup = 0;

  window.addEventListener('hashchange', () => { entering = true; });
  document.addEventListener('click', e => {
    const f = e.target.closest && e.target.closest('[data-fav-id], [data-act="fav"]');
    if (f) popFav = f.dataset.favId || 'top';
  }, true);

  function animateScreen(root) {
    root.classList.add('rs-enter');
    let i = 0;
    root.querySelectorAll(STAGGER).forEach(el => {
      if (i > 16 || el.closest('.rs-stagger')) return;   // keep it quick: only the first few things
      el.classList.add('rs-stagger');
      el.style.setProperty('--i', i++);
    });
    clearTimeout(cleanup);
    cleanup = setTimeout(() => {
      root.classList.remove('rs-enter');
      root.querySelectorAll('.rs-stagger').forEach(el => { el.classList.remove('rs-stagger'); el.style.removeProperty('--i'); });
    }, 1400);
  }

  new MutationObserver(() => {
    const root = app.firstElementChild;
    if (!root || still()) { entering = false; popFav = null; return; }
    if (entering) { entering = false; animateScreen(root); }
    if (popFav) {
      const b = popFav === 'top' ? app.querySelector('[data-act="fav"]') : app.querySelector(`[data-fav-id="${CSS.escape(popFav)}"]`);
      popFav = null;
      if (b) { b.classList.add('rs-pop'); setTimeout(() => b.classList.remove('rs-pop'), 600); }
    }
    const step = app.querySelector('.cook-step');
    if (step) {
      if (step.textContent !== lastCookStep) { step.classList.add('rs-step'); lastCookStep = step.textContent; }
    } else lastCookStep = null;
  }).observe(app, { childList: true });
})();
