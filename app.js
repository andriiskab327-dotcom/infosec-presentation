/* =========================================================
   Інтерфейс: інтро «Made by Skab», навігація, анімації тексту
   ========================================================= */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const body = document.body;
  const slides = $$('.slide');
  const TOTAL = slides.length;
  const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';
  const EASE_IN = 'cubic-bezier(.6,0,.8,.25)';
  const params = new URLSearchParams(location.search);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let cur = -1, lockUntil = 0, started = false;
  const leaveTimers = new Map();

  /* ---------- Розбиття заголовків на слова ---------- */
  function split(el) {
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/([ \n\t]+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((p) => {
            if (!p) return;
            if (/^[ \n\t]+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const wi = document.createElement('span'); wi.className = 'wi'; wi.textContent = p;
            w.appendChild(wi); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
  }
  $$('[data-split]').forEach(split);

  // Лінії іконок — для анімації «малювання»
  $$('.ico svg *').forEach((n) => n.setAttribute('pathLength', '1'));
  $$('.slide').forEach((s) => $$('.ico', s).forEach((ic, k) => ic.style.setProperty('--dd', 0.55 + k * 0.09 + 's')));

  /* ---------- Тіки внизу ---------- */
  const ticks = $('#ticks');
  slides.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'tick'; b.setAttribute('aria-label', 'Слайд ' + (i + 1));
    if (i > 0 && s.dataset.topic !== slides[i - 1].dataset.topic) b.classList.add('gap');
    b.addEventListener('click', () => go(i, true));
    ticks.appendChild(b);
  });
  const tickEls = $$('.tick', ticks);
  $('#ctot').textContent = String(TOTAL).padStart(2, '0');

  /* ---------- Анімація входу / виходу ---------- */
  function items(slide) { return $$('[data-r], .wi', slide); }

  function enter(slide, dir, base) {
    const t = leaveTimers.get(slide); if (t) { clearTimeout(t); leaveTimers.delete(slide); }
    slide.getAnimations({ subtree: true }).forEach((a) => { if (!(window.CSSAnimation && a instanceof CSSAnimation)) a.cancel(); });
    slide.classList.add('is-active');
    slide.classList.remove('is-in');
    void slide.offsetWidth;
    slide.classList.add('is-in');
    let d = base, lastWasWord = false;
    items(slide).forEach((el) => {
      const isWord = el.classList.contains('wi');
      const kind = el.dataset.r;
      let kf, dur = 1100;
      if (isWord) {
        kf = [{ transform: `translateY(${dir > 0 ? 112 : -112}%) rotate(${dir > 0 ? 4 : -4}deg)` }, { transform: 'none' }];
        dur = 1250; d += lastWasWord ? 55 : 40;
      } else if (kind === 'num') {
        kf = [{ opacity: 0, transform: `translateX(${-60}px)` }, { opacity: 1, transform: 'none' }];
        dur = 1600;
      } else if (kind === 'line') {
        kf = [{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1 }];
        dur = 1600; d += 60;
      } else {
        kf = [{ opacity: 0, transform: `translateY(${dir > 0 ? 34 : -34}px)` }, { opacity: 1, transform: 'none' }];
        d += lastWasWord ? 160 : 62;
      }
      lastWasWord = isWord;
      if (reduce) { kf = [{ opacity: 0 }, { opacity: 1 }]; dur = 400; }
      el.animate(kf, { duration: dur, delay: d, easing: EASE_OUT, fill: 'both' });
    });
  }

  function leave(slide, dir) {
    slide.classList.remove('is-in');
    const list = items(slide);
    list.forEach((el, k) => {
      el.getAnimations().forEach((a) => { if (!(window.CSSAnimation && a instanceof CSSAnimation)) a.cancel(); });
      const isWord = el.classList.contains('wi');
      const kf = isWord
        ? [{ transform: 'none', opacity: 1 }, { transform: `translateY(${dir > 0 ? -105 : 105}%)`, opacity: 0.2 }]
        : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${dir > 0 ? -22 : 22}px)` }];
      el.animate(kf, { duration: isWord ? 520 : 480, delay: Math.min(k * 14, 220), easing: EASE_IN, fill: 'forwards' });
    });
    leaveTimers.set(slide, setTimeout(() => {
      slide.classList.remove('is-active');
      leaveTimers.delete(slide);
    }, 820));
  }

  /* ---------- Верхні індикатори ---------- */
  function roll(container, text, dir) {
    const old = container.lastElementChild;
    if (old && old.textContent === text) return;
    const n = document.createElement('span'); n.textContent = text;
    container.appendChild(n);
    n.animate([{ transform: `translateY(${dir > 0 ? 100 : -100}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: EASE_OUT, fill: 'both' });
    if (old) {
      const a = old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${dir > 0 ? -100 : 100}%)`, opacity: 0 }], { duration: 700, easing: EASE_OUT, fill: 'forwards' });
      a.onfinish = () => old.remove();
    }
  }

  function updateUI(n, dir) {
    roll($('#cnum'), String(n + 1).padStart(2, '0'), dir);
    roll($('#sect'), slides[n].dataset.label || '', dir);
    $('#msect').textContent = slides[n].dataset.label || '';
    tickEls.forEach((t, i) => { t.classList.toggle('on', i === n); t.classList.toggle('done', i < n); });
    $('#prog').style.width = ((n + 1) / TOTAL) * 100 + '%';
    $('#prev').disabled = n === 0;
    $('#next').disabled = n === TOTAL - 1;
    history.replaceState(null, '', '#' + (n + 1));
  }

  /* ---------- Перехід ---------- */
  function go(n, force) {
    n = Math.max(0, Math.min(TOTAL - 1, n));
    if (n === cur || !started) return;
    const now = performance.now();
    if (!force && now < lockUntil) return;
    lockUntil = now + 620;
    const dir = n > cur ? 1 : -1;
    const from = cur;
    if (cur >= 0) leave(slides[cur], dir);
    cur = n;
    slides[n].scrollTop = 0;
    enter(slides[n], dir, from < 0 ? 500 : 340);
    const labels = (slides[n].dataset.anchors || '').split('|').filter(Boolean);
    if (window.Scene && Scene.ok) Scene.go(n, labels, { from, burst: from < 0 });
    else setCssPalette(n);
    updateUI(n, dir);
  }
  const next = () => go(cur + 1);
  const prev = () => go(cur - 1);

  function setCssPalette(n) {
    if (!window.Scene || !Scene.palette) return;
    const p = Scene.palette(n);
    document.documentElement.style.setProperty('--acc', p[0].join(' '));
    document.documentElement.style.setProperty('--acc2', p[1].join(' '));
  }

  /* ---------- Керування ---------- */
  addEventListener('keydown', (e) => {
    if (!started) { skipIntro(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': case 'Enter':
        e.preventDefault(); next(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace':
        e.preventDefault(); prev(); break;
      case 'Home': e.preventDefault(); go(0, true); break;
      case 'End': e.preventDefault(); go(TOTAL - 1, true); break;
      case 'f': case 'F': case 'а': case 'А': toggleFS(); break;
    }
  });

  let wheelLock = 0;
  addEventListener('wheel', (e) => {
    if (!started) return;
    const now = performance.now();
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (now < wheelLock) { wheelLock = Math.max(wheelLock, now + 180); return; }
    if (Math.abs(d) < 18) return;
    wheelLock = now + 950;
    d > 0 ? next() : prev();
  }, { passive: true });

  let tx = 0, ty = 0, tt = 0;
  addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; tt = performance.now(); }, { passive: true });
  addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (performance.now() - tt > 800) return;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) dx < 0 ? next() : prev();
  }, { passive: true });

  $('#next').addEventListener('click', next);
  $('#prev').addEventListener('click', prev);
  $$('[data-go]').forEach((el) => el.addEventListener('click', () => go(+el.dataset.go, true)));

  function toggleFS() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen && document.exitFullscreen();
  }

  // Світло під курсором на картках
  addEventListener('pointermove', (e) => {
    const c = e.target.closest && e.target.closest('.card');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', e.clientX - r.left + 'px');
    c.style.setProperty('--my', e.clientY - r.top + 'px');
  });

  /* =========================================================
     ІНТРО «Made by Skab»
     ========================================================= */
  const intro = $('#intro');
  const typed = $('#typed');
  const caret = $('.caret', intro);
  const letters = $$('.intro-name .l', intro);
  const shine = $('.intro-name .shine', intro);
  const line = $('.intro-line', intro);
  const tag = $('.intro-tag', intro);
  const introIn = $('.intro-in', intro);
  const bars = $$('.bar', intro);
  const timers = [];
  let introDone = false;
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));

  function playIntro() {
    const word = 'Made by';
    for (let i = 0; i < word.length; i++) at(450 + i * 85 + (i > 3 ? 60 : 0), () => { typed.textContent = word.slice(0, i + 1); });
    at(1250, () => {
      letters.forEach((l, i) => {
        l.animate(
          [
            { opacity: 0, filter: 'blur(26px)', transform: 'translateY(.18em) scale(1.12)', letterSpacing: '.2em' },
            { opacity: 1, filter: 'blur(0px)', transform: 'none', letterSpacing: '0em' },
          ],
          { duration: 1500, delay: i * 140, easing: EASE_OUT, fill: 'forwards' }
        );
      });
    });
    at(2350, () => {
      shine.animate([{ backgroundPosition: '120% 0' }, { backgroundPosition: '-20% 0' }], { duration: 1500, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' });
      line.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1400, easing: EASE_OUT, fill: 'forwards' });
      tag.animate([{ opacity: 0, transform: 'translateY(8px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 1200, delay: 250, easing: EASE_OUT, fill: 'forwards' });
    });
    at(3000, () => caret.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'forwards' }));
    at(4100, outro);
  }

  function outro() {
    if (introDone) return;
    introDone = true;
    timers.forEach(clearTimeout);
    introIn.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.08)' }], { duration: 1000, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
    $('.intro-skip', intro).animate([{ opacity: 0 }], { duration: 400, fill: 'forwards' });
    setTimeout(() => {
      intro.animate([{ backgroundColor: 'rgba(0,0,0,1)' }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: 1600, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
      bars[0].animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }], { duration: 1500, delay: 200, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' });
      bars[1].animate([{ transform: 'none' }, { transform: 'translateY(101%)' }], { duration: 1500, delay: 200, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' });
      intro.style.pointerEvents = 'none';
      body.classList.remove('is-intro');
      started = true;
      go(startIndex(), true);
      setTimeout(() => intro.remove(), 1900);
    }, 750);
  }

  function skipIntro() { if (!introDone) outro(); }
  intro.addEventListener('click', skipIntro);

  function startIndex() {
    const h = parseInt((location.hash || '').slice(1), 10);
    return h >= 1 && h <= TOTAL ? h - 1 : 0;
  }

  /* ---------- Старт ---------- */
  const fontsReady = Promise.race([
    Promise.all([
      document.fonts.load('500 40px Unbounded', 'Інформаційна'),
      document.fonts.load('600 40px Unbounded', 'ДЯКУЮ'),
      document.fonts.load('italic 400 40px "Instrument Serif"', 'Skab'),
      document.fonts.load('400 16px "JetBrains Mono"', 'Made by'),
      document.fonts.load('400 16px Manrope', 'Текст'),
    ]),
    new Promise((r) => setTimeout(r, 2500)),
  ]).catch(() => {});

  fontsReady.then(() => {
    if (window.Scene) Scene.init();
    if (!window.Scene || !Scene.ok) setCssPalette(0);
    if (params.has('nointro')) { intro.style.display = 'none'; introDone = true; body.classList.remove('is-intro'); started = true; go(startIndex(), true); return; }
    playIntro();
  });
})();
