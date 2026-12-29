/* Recipe Snap motion layer: screen entrances plus the high craft transitions.
 * It never touches recipes, storage or buttons. app.js calls RSMotion for a few things (opening and closing
 * pop ups, flying to the grocery list); the rest is found by comparing a screen before and after it redraws:
 *   data-odo="key"    a number: changed digits roll
 *   data-morph="key"  a label: shared letters slide, new ones fade in
 *   data-swap="key"   an icon: old and new blur into each other
 * With "reduce motion" on, every function here just shows the end result. */
(function () {
  'use strict';
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');
  const mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  const canMove = !!(Element.prototype.animate && window.MutationObserver);
  const still = () => !canMove || !!(mq && mq.matches);
  const OUT = 'cubic-bezier(.22, 1, .36, 1)', SPRING = 'cubic-bezier(.34, 1.56, .64, 1)';
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const centre = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

  // While text is split into pieces, the real words stay readable for screen readers and for us.
  const textOf = el => el.dataset.v != null ? el.dataset.v : el.textContent;
  function split(el, text) {
    const token = el._anim = {};
    el.dataset.v = text;
    const vis = mk('span', 'fx-vis'); vis.setAttribute('aria-hidden', 'true');
    el.replaceChildren(mk('span', 'sr-only', text), vis);
    return { vis, done(ms) { setTimeout(() => { if (el._anim === token) { el.textContent = text; delete el.dataset.v; el._anim = null; } }, ms); } };
  }

  // ---------- Odometer ----------
  function roll(el, from, to) {
    if (from === to) return;
    if (still()) { el.textContent = to; return; }
    const up = (parseFloat(to.replace(':', '.')) || 0) >= (parseFloat(from.replace(':', '.')) || 0) ? 1 : -1;
    const pair = /^[\d:.]*$/.test(from) && /^[\d:.]*$/.test(to);
    const n = Math.max(from.length, to.length);
    const shape = s => s.replace(/\d/g, '0');
    // Same layout ("10 min" to "20 min", "09:59" to "09:58"): digit by digit. Otherwise the whole amount rolls as one.
    const a = pair ? [...from.padStart(n)] : shape(from) === shape(to) ? [...from] : [from];
    const b = pair ? [...to.padStart(n)] : shape(from) === shape(to) ? [...to] : [to];
    const s = split(el, to);
    let k = 0;
    const cells = b.map((c, i) => {
      const cell = mk('span', 'fx-cell'), now = mk('span', '', c === ' ' && pair ? '' : c);
      cell.appendChild(now); s.vis.appendChild(cell);
      return { cell, now, old: a[i], c };
    });
    cells.reverse().forEach(({ cell, now, old, c }) => {
      if (old === c) return;
      const o = { duration: 300, easing: OUT, delay: k++ * 45, fill: 'backwards' };
      const was = mk('span', 'fx-old', old === ' ' && pair ? '' : old); cell.appendChild(was);
      now.animate([{ transform: `translateY(${up * 85}%)`, filter: 'blur(3px)', opacity: 0 }, { transform: 'none', filter: 'blur(0)', opacity: 1 }], o);
      was.animate([{ transform: 'none', filter: 'blur(0)', opacity: 1 }, { transform: `translateY(${up * -85}%)`, filter: 'blur(3px)', opacity: 0 }], Object.assign({}, o, { fill: 'both' }));
    });
    s.done(320 + k * 45);
  }

  // ---------- Text morph ----------
  function pairs(a, b) { // longest run of letters both words share, in order
    const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < a.length && j < b.length) { if (a[i] === b[j]) out.push([i++, j++]); else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    return out;
  }
  function morph(el, from, to) {
    if (from === to) return;
    if (still()) { el.textContent = to; return; }
    const s = split(el, to), mid = el.dataset.align !== 'left';
    const lay = (text, cls) => { const w = mk('span', cls); const L = [...text].map(c => { const x = mk('span', 'fx-ch', c); w.appendChild(x); return x; }); s.vis.appendChild(w); return { w, L }; };
    const now = lay(to, 'fx-word'), was = lay(from, 'fx-word fx-old');
    const w1 = now.w.offsetWidth, w0 = was.w.offsetWidth, shift = mid ? (w1 - w0) / 2 : 0;
    was.w.style.left = shift + 'px';
    const hitA = new Set(), hitB = new Set();
    pairs([...from], [...to]).forEach(([i, j]) => {
      hitA.add(i); hitB.add(j);
      was.L[i].style.opacity = 0;
      now.L[j].animate([{ transform: `translateX(${was.L[i].offsetLeft + shift - now.L[j].offsetLeft}px)` }, { transform: 'none' }], { duration: 340, easing: OUT });
    });
    was.L.forEach((x, i) => { if (!hitA.has(i)) x.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(2px)' }], { duration: 130, fill: 'both' }); });
    now.L.forEach((x, j) => { if (!hitB.has(j)) x.animate([{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 220, delay: 90, fill: 'backwards' }); });
    s.done(380);
  }

  // ---------- Icon swap ----------
  function swap(host, oldSvg) {
    const now = host.querySelector('svg');
    if (!now || still()) return;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const h = host.getBoundingClientRect(), r = now.getBoundingClientRect(), g = oldSvg.cloneNode(true);
    g.classList.add('fx-ghost');
    Object.assign(g.style, { left: r.left - h.left - host.clientLeft + 'px', top: r.top - h.top - host.clientTop + 'px', width: r.width + 'px', height: r.height + 'px' });
    host.appendChild(g);
    now.animate([{ opacity: 0, transform: 'scale(.5)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 240, easing: SPRING });
    g.animate([{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'scale(.5)', filter: 'blur(4px)' }], { duration: 170, easing: 'ease-out', fill: 'both' }).onfinish = () => g.remove();
  }
  // Show a check in a button for a moment, after something really worked
  function flash(btn, name) {
    const svg = btn && btn.querySelector('svg');
    if (!svg || btn._flash) return;
    const put = html => { const old = btn.querySelector('svg:not(.fx-ghost)'), t = mk('template'); t.innerHTML = html; old.replaceWith(t.content.firstChild); swap(btn, old); };
    const orig = svg.outerHTML;
    btn._flash = true; put(window.Icon(name));
    setTimeout(() => { put(orig); btn._flash = false; }, 1500);
  }

  // ---------- Genie: pop ups grow out of the button you tapped and get pulled back into it ----------
  let tapped = null, origin = null;
  const card = document.getElementById('overlayCard');
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    // Buttons inside a pop up vanish with it, so a second pop up keeps the first button as its home.
    if (b && !card.contains(b)) tapped = { el: b, at: performance.now() };
  }, true);
  function genieFrames(box, home) {
    const r = home.getBoundingClientRect(), c = centre(r);
    const x = c.x - box.left, y = c.y - box.top, below = c.y > box.top + box.height / 2;
    const px = Math.max(0, Math.min(100, x / box.width * 100)), lo = Math.max(0, px - 12), hi = Math.min(100, px + 12);
    const full = 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
    const neck = below ? `polygon(0% 0%, 100% 0%, ${hi}% 100%, ${lo}% 100%)` : `polygon(${lo}% 0%, ${hi}% 0%, 100% 100%, 0% 100%)`;
    return { at: `${x}px ${y}px`, frames: [
      { transform: 'none', clipPath: full, opacity: 1 },
      { transform: 'scale(.72, .8)', clipPath: neck, opacity: 1, offset: .4 },
      { transform: 'scale(.06, .04)', clipPath: neck, opacity: 0 }] };
  }
  const usable = h => { if (!h || !h.isConnected) return false; const r = h.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
  function openCard() {
    origin = tapped && performance.now() - tapped.at < 700 ? tapped.el : null;
    card.style.animation = '';
    if (still() || !usable(origin) || /processing|success/.test(overlay.className)) return;
    card.style.animation = 'none';
    const g = genieFrames(card.getBoundingClientRect(), origin);
    card.style.transformOrigin = g.at;
    card.animate(g.frames.slice().reverse().map(f => f.offset ? Object.assign({}, f, { offset: 1 - f.offset }) : f), { duration: 360, easing: OUT });
  }
  // Called just before the real pop up is hidden. A lifeless copy plays the exit, so nothing waits on it.
  function closeCard() {
    if (overlay.hidden || still()) return;
    const ghost = overlay.cloneNode(true), gc = ghost.firstElementChild, plain = /processing|success/.test(overlay.className);
    ghost.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    ghost.removeAttribute('id'); gc.removeAttribute('role'); gc.removeAttribute('aria-live'); gc.removeAttribute('aria-modal');
    ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true; ghost.classList.add('fx-exit');
    const live = card.querySelectorAll('input, textarea');
    ghost.querySelectorAll('input, textarea').forEach((n, i) => { if (n.type !== 'file') n.value = live[i].value; });
    document.body.appendChild(ghost); gc.scrollTop = card.scrollTop;
    const ms = plain ? 260 : 340;
    ghost.animate(plain ? [{ opacity: 1 }, { opacity: 0 }] : [{ backgroundColor: getComputedStyle(overlay).backgroundColor }, { backgroundColor: 'transparent' }], { duration: ms, fill: 'both', easing: 'ease-out' });
    if (!plain) {
      gc.style.animation = 'none';
      if (usable(origin)) { const g = genieFrames(gc.getBoundingClientRect(), origin); gc.style.transformOrigin = g.at; gc.animate(g.frames, { duration: ms, easing: 'cubic-bezier(.5, 0, .8, .4)', fill: 'both' }); }
      else gc.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(24px) scale(.97)' }], { duration: 200, easing: 'ease-in', fill: 'both' });
    }
    setTimeout(() => ghost.remove(), ms + 40);
  }

  // ---------- Arc: the dish hops from the button into the "added to your list" message ----------
  function arc(fromEl, emoji) {
    const toast = document.getElementById('toast');
    if (still() || !fromEl) return;
    const a = centre(fromEl.getBoundingClientRect());
    const bx = innerWidth / 2 - toast.offsetWidth / 2 + 22, by = toast.offsetTop + toast.offsetHeight / 2;
    const x = mk('div', 'fx-fly'), y = mk('div', 'fx-fly-in', emoji);
    x.setAttribute('aria-hidden', 'true'); x.appendChild(y); document.body.appendChild(x);
    x.style.left = a.x + 'px'; x.style.top = a.y + 'px';
    const ms = 620, dy = by - a.y, top = Math.min(0, dy) - 90;
    x.animate([{ transform: 'none' }, { transform: `translateX(${bx - a.x}px)` }], { duration: ms, easing: 'linear', fill: 'both' });
    y.animate([
      { transform: 'scale(.4)', opacity: 0, easing: 'cubic-bezier(.2, .7, .4, 1)' },
      { transform: `translateY(${top}px) scale(1.15)`, opacity: 1, offset: .45, easing: 'cubic-bezier(.6, 0, .8, .3)' },
      { transform: `translateY(${dy}px) scale(.5)`, opacity: .9 }], { duration: ms, fill: 'both' }).onfinish = () => {
      x.remove();
      toast.animate([{ scale: '1 1' }, { scale: '1.05 .9' }, { scale: '.98 1.04' }, { scale: '1 1' }], { duration: 320, easing: 'ease-out' });
    };
  }

  // ---------- Squash and stretch on switches ----------
  document.addEventListener('change', e => {
    const s = e.target.closest && e.target.closest('.switch') && e.target.parentNode.querySelector('.switch-ui');
    if (!s || still()) return;
    s.classList.remove('fx-squash'); void s.offsetWidth; s.classList.add('fx-squash');
    setTimeout(() => s.classList.remove('fx-squash'), 420);
  });

  // ---------- Edge glow while the app is working ----------
  if (canMove) {
    const glow = mk('div', 'edge-glow'); glow.setAttribute('aria-hidden', 'true');
    glow.append(mk('i'), mk('i')); document.body.appendChild(glow);
    new MutationObserver(() => glow.classList.toggle('on', !overlay.hidden && overlay.classList.contains('processing')))
      .observe(overlay, { attributes: true, attributeFilter: ['class', 'hidden'] });
  }

  // ---------- Before and after a redraw ----------
  function compare(was, now) {
    const old = {};
    was.querySelectorAll('[data-odo], [data-morph], [data-swap], [data-prog]').forEach(n => {
      for (const k of ['odo', 'morph', 'swap', 'prog']) if (n.dataset[k] != null) old[k + ':' + n.dataset[k]] = n;
    });
    const todo = [];
    now.querySelectorAll('[data-odo], [data-morph], [data-swap], [data-prog]').forEach(n => {
      for (const k of ['odo', 'morph', 'swap', 'prog']) {
        const o = n.dataset[k] != null && old[k + ':' + n.dataset[k]];
        if (!o) continue;
        if (k === 'swap') { const a = o.querySelector('svg:not(.fx-ghost)'), b = n.querySelector('svg'); if (a && b && a.outerHTML !== b.outerHTML) todo.push(() => swap(n, a)); }
        else if (k === 'prog') { if (o.style.transform !== n.style.transform) todo.push(() => n.animate([{ transform: o.style.transform }, { transform: n.style.transform }], { duration: 450, easing: OUT })); }
        else { const a = textOf(o), b = n.textContent; if (a !== b) todo.push(() => (k === 'odo' ? roll : morph)(n, a, b)); }
      }
    });
    todo.forEach(f => f());
  }

  // ---------- Screen entrances ----------
  const STAGGER = [
    '.home-hero', '.search', '.tiles > *', '.sec-head', '.hscroll > *', '.pcats > *', '.empty-card',
    '.chips', '.count-line', '.grid2 > *', '.rlist > *', '.recents > *', '.s-h',
    '.welcome > *', '.hero', '.title-row', '.scaler', '.ings li', '.steps li',
    '.gtabs', '.gsec', '.pf-menu > *', '.set-block'
  ].join(',');
  let lastHash = null, lastCookStep = null, cleanup = 0, barFrom = null;

  // The search bar on Home is a button. Remember where it was so it can open up into the real one.
  document.addEventListener('click', e => { const s = e.target.closest && e.target.closest('.search.fake'); if (s) barFrom = s.getBoundingClientRect(); }, true);
  function growSearch(root) {
    const bar = root.querySelector('.sbar .search'), from = barFrom; barFrom = null;
    if (!bar || !from) return false;
    const to = bar.getBoundingClientRect(), cancel = root.querySelector('.sbar .text-btn');
    bar.style.zIndex = 11; bar.style.position = 'relative';
    bar.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)`, width: from.width + 'px', flexBasis: from.width + 'px', flexGrow: 0, flexShrink: 0 },
      { transform: 'none', width: to.width + 'px', flexBasis: to.width + 'px', flexGrow: 0, flexShrink: 0 }], { duration: 380, easing: OUT });
    cancel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 180, fill: 'backwards' });
    return true;
  }

  function animateScreen(root) {
    const grew = growSearch(root);
    if (!grew) root.classList.add('rs-enter'); else root.classList.add('rs-enter', 'rs-still');
    let i = 0;
    for (const el of root.querySelectorAll(STAGGER)) {
      if (i > 24) break;
      if (el.closest('.rs-stagger') || (grew && el.closest('.sbar'))) continue;
      el.classList.add('rs-stagger');
      el.style.setProperty('--i', Math.min(i++, 9));   // everything has started within about 360ms
    }
    clearTimeout(cleanup);
    cleanup = setTimeout(() => {
      root.classList.remove('rs-enter', 'rs-still');
      root.querySelectorAll('.rs-stagger').forEach(el => { el.classList.remove('rs-stagger'); el.style.removeProperty('--i'); });
    }, 900);
  }

  if (canMove && app) new MutationObserver(list => {
    const root = app.firstElementChild;
    // Compare the address here instead of listening for changes: app.js redraws before other listeners hear about it.
    const entering = location.hash !== lastHash;
    lastHash = location.hash;
    if (!root || still()) { barFrom = null; return; }
    if (entering) animateScreen(root);
    else { const was = list.flatMap(m => [...m.removedNodes]).find(n => n.nodeType === 1); if (was && was.className.split(' ')[0] === root.className.split(' ')[0]) compare(was, root); }
    const step = app.querySelector('.cook-step');
    if (step) { if (lastCookStep !== null && step.textContent !== lastCookStep) step.classList.add('rs-step'); lastCookStep = step.textContent; }
    else lastCookStep = null;
  }).observe(app, { childList: true });

  // Set a number that ticks in place (timers, the servings box on the edit screen)
  function num(el, text) { text = String(text); if (el && textOf(el) !== text) roll(el, textOf(el), text); }
  window.RSMotion = { num, flash, arc, openCard, closeCard };
})();
