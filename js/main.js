/* =========================================================
   MAIN — shared by every page. Each block checks that its
   elements exist, so the same file runs on index / projects / contact.
   ========================================================= */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const small = matchMedia('(max-width: 768px)').matches;
  const G = window.gsap, ST = window.ScrollTrigger;
  const hasGSAP = !!(G && ST);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  const sfx = window.SFX || new Proxy({}, { get: () => () => Promise.resolve(false) });

  if (hasGSAP) G.registerPlugin(ST);

  /* ---------- helpers ---------- */
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_<>#*+=';
  function scramble(el, text, { duration = 650, sound = true } = {}) {
    if (!el) return;
    const final = text ?? el.dataset.final ?? el.textContent;
    el.dataset.final = final;
    if (reduce) { el.textContent = final; return; }
    cancelAnimationFrame(el._scr);
    const start = performance.now(), len = final.length;
    const step = now => {
      const p = Math.min(1, (now - start) / duration);
      let out = '';
      for (let i = 0; i < len; i++) {
        const ch = final[i];
        out += (ch === ' ' || i < p * len) ? ch : GLYPHS[Math.random() * GLYPHS.length | 0];
      }
      el.textContent = out;
      if (sound) sfx.tick();
      if (p < 1) el._scr = requestAnimationFrame(step);
      else el.textContent = final;
    };
    el._scr = requestAnimationFrame(step);
  }

  function splitWords(el) {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
            else { const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s); }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return $$('.w', el);
  }

  /* Phones held upright show only the middle strip of a 16:9 clip, stretched to full height.
     Full-screen clips (hero, contact) therefore get a portrait cut of the 720p file
     ({id}-portrait.mp4, 480×720, same centred framing): about 3× the detail of the 360p file. */
  const mqPortrait = matchMedia('(max-aspect-ratio: 3/4)');
  const PORTRAIT = ['11303', '45033', '14151', '47783', '5839'];
  const portraitFor = v => mqPortrait.matches && PORTRAIT.includes(v.dataset.id) &&
    (v.classList.contains('clip') || !!v.closest('.cpage'));
  // A computer always gets 720p, however narrow the window: a narrow window or a preview panel
  // still sits on a sharp screen. Phones: hero and contact use the portrait cut, the research
  // panels 720p (shown full width); anything else 360p (in practice the projects-page header).
  const mqPhone = matchMedia('(max-width: 768px) and (pointer: coarse)');
  const srcFor = v => `assets/video/${v.dataset.id}-${portraitFor(v) ? 'portrait'
    : mqPhone.matches && !v.classList.contains('field__video') ? 360 : 720}.mp4`;
  /* Muted videos autoplay in normal phone browsers. Some refuse anyway (iPhone Low Power
     Mode, some in-app browsers) and would only play after a tap, in a player with a pause
     button. Then every video is swapped for a short looping animated WebP of the same clip
     (assets/loop/{id}.webp): images need no permission and no tap, and show no controls.
     The first tap anywhere swaps the real videos back in (leaveLoops below). */
  let loops = false;
  const afterLoops = []; // what each section restarts when the real videos come back (leaveLoops)
  // leftOnce/gaveUp: if video is refused again after a tap had brought it back, keep the
  // loops for the rest of the visit rather than flicker between the two on every tap
  let leaving = false, leftOnce = false, gaveUp = false;
  function useLoops() {
    if (loops) return;
    loops = true;
    if (leftOnce) gaveUp = true;
    document.documentElement.classList.add('loops');
    let first = null;
    const later = []; // hero clips not on screen yet: fetched after the visible one
    $$('video[data-id]').forEach(v => {
      v.pause(); v.removeAttribute('src'); v.load(); // stop downloading the mp4
      if (v._loop) return; // its image is still up from before
      const img = new Image();
      v._loop = img;
      img.className = v.className.replace(/\bis-on\b/, '').trim() + ' vloop';
      img.alt = '';
      if (v.poster) img.style.backgroundImage = `url("${v.poster}")`; // shown until the loop arrives
      const src = `assets/loop/${v.dataset.id}${portraitFor(v) ? '-portrait' : ''}.webp`;
      if (!v.closest('.hero')) { img.loading = 'lazy'; img.src = src; }
      else if (v.classList.contains('is-on')) { img.src = src; first = img; }
      else later.push(() => { img.src = src; });
      v.after(img);
    });
    let started = false;
    const fetchLater = () => { if (!started) { started = true; later.forEach(f => f()); } };
    if (first) first.addEventListener('load', fetchLater, { once: true });
    setTimeout(fetchLater, first ? 4000 : 0);
  }
  const safePlay = v => {
    if (loops) return;
    const p = v.play();
    if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') useLoops(); });
  };
  const loadVideo = v => { if (!loops && !v.getAttribute('src') && v.dataset.id) { v.src = srcFor(v); v.preload = 'auto'; } };

  /* The first tap brings the real videos back. A tap is the permission these browsers ask
     for, but it only counts for videos asked to play during the tap: so every video is asked
     (and paused again) inside it, and the one on screen gets its file and keeps playing. If
     that is allowed, the others follow from their sections (afterLoops). Each loop image
     stays on top until its video is actually playing, so the swap shows no gap. If video is
     still refused, the loops stay and the next tap tries again. */
  const shown = v => {
    const r = v.getBoundingClientRect();
    return r.width > 0 && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > 60 &&
      (!v.classList.contains('clip') || v.classList.contains('is-on'));
  };
  const dropLoop = v => {
    const img = v._loop;
    if (!img || v._dropArmed) return;
    v._dropArmed = true;
    const go = () => { v._dropArmed = false; if (!loops && v._loop === img) { img.remove(); v._loop = null; } };
    const onPlaying = () => {
      v.removeEventListener('playing', onPlaying);
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go); // first frame is on screen
      else setTimeout(go, 150);
    };
    if (!v.paused && v.readyState >= 2) onPlaying(); else v.addEventListener('playing', onPlaying);
  };
  // a touch that moved (a scroll) is no permission: skip it rather than start a download for nothing
  let touch0 = null, touchMoved = false;
  addEventListener('touchstart', e => { const t = e.touches[0]; touch0 = t && [t.clientX, t.clientY]; touchMoved = false; }, { passive: true, capture: true });
  addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (t && touch0 && Math.hypot(t.clientX - touch0[0], t.clientY - touch0[1]) > 10) touchMoved = true;
  }, { passive: true, capture: true });
  function leaveLoops(e) {
    if (!loops || gaveUp || (e && e.type === 'touchend' && touchMoved)) return;
    const vids = $$('video[data-id]');
    if (!vids.length) return;
    const test = leaving ? null : vids.find(shown) || vids[0];
    vids.forEach(v => {
      if (v === test || (leaving && v._testing)) return;
      const p = v.play(); if (p && p.catch) p.catch(() => {});
      v.pause();
    });
    if (!test) return;
    test.src = srcFor(test); test.preload = 'auto';
    const p = test.play();
    if (!p || !p.then) { test.pause(); test.removeAttribute('src'); test.load(); return; }
    leaving = true; test._testing = true;
    const done = ok => {
      leaving = false; test._testing = false;
      if (!loops) return;
      if (!ok) { test.pause(); test.removeAttribute('src'); test.load(); return; }
      loops = false; leftOnce = true;
      document.documentElement.classList.remove('loops');
      if (!shown(test)) test.pause();
      vids.forEach(dropLoop);
      afterLoops.forEach(f => f());
    };
    // AbortError: interrupted (a hero cut paused it) after the permission check had passed
    p.then(() => done(true), e => done(!!e && e.name === 'AbortError'));
  }
  ['touchend', 'click', 'keydown'].forEach(t => addEventListener(t, leaveLoops, true));

  /* play a video only while it is on screen */
  const playInView = (v, margin = '150px') => {
    let on = false;
    new IntersectionObserver(es => {
      on = es[0].isIntersecting;
      if (on) { loadVideo(v); safePlay(v); } else v.pause();
    }, { rootMargin: margin }).observe(v);
    afterLoops.push(() => { if (on) { loadVideo(v); safePlay(v); } });
  };
  // the frame changed shape after loading (phone turned sideways, preview panel resized):
  // switch loaded clips to the matching file
  const reSource = () => $$('video[data-id]').forEach(v => {
    const cur = v.getAttribute('src');
    if (!cur || cur === srcFor(v)) return;
    const playing = !v.paused;
    v.src = srcFor(v);
    if (playing) safePlay(v);
  });
  [mqPortrait, mqPhone].forEach(mq => { if (mq.addEventListener) mq.addEventListener('change', reSource); });

  /* ---------- timecode + clock ---------- */
  const tcEls = $$('[data-timecode]');
  if (tcEls.length) {
    const t0 = performance.now();
    setInterval(() => {
      const ms = performance.now() - t0, f = Math.floor(ms / 40) % 25;
      const s = Math.floor(ms / 1000), pad = n => String(n).padStart(2, '0');
      const txt = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f)}`;
      tcEls.forEach(e => { e.textContent = txt; });
    }, 40);
  }
  const clock = $('#clock');
  if (clock) {
    const tickClock = () => {
      try { clock.textContent = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour12: false }); }
      catch (e) { clock.textContent = new Date().toLocaleTimeString(); }
    };
    tickClock(); setInterval(tickClock, 1000);
  }

  /* ---------- sound: on by default ----------
     Browsers only allow audio after a user gesture, so sound is "armed"
     from the first frame and starts on the first click / tap / key press
     anywhere on the page. The small bottom-left control mutes it. */
  const snd = $('#snd'), sndHint = $('#snd-hint');
  let soundPref = store.get('jz-snd') !== 'off';
  let soundLive = false;
  function paintSound() {
    if (!snd) return;
    snd.classList.toggle('is-on', soundLive);
    snd.classList.toggle('is-muted', !soundPref);
    snd.classList.toggle('is-armed', soundPref && !soundLive);
    snd.setAttribute('aria-pressed', String(soundLive));
    snd.setAttribute('aria-label', soundLive ? 'Mute sound' : 'Turn sound on');
  }
  function soundOn() {
    soundPref = true; store.set('jz-snd', 'on');
    return sfx.setEnabled(true).then(ok => {
      const was = soundLive;
      soundLive = !!ok && soundPref;
      paintSound();
      if (soundLive && !was) { sfx.thunk(0.7); setTimeout(() => sfx.beep(), 160); }
      return soundLive;
    });
  }
  const running = () => soundLive && sfx.state() === 'running';
  function soundOff() {
    soundPref = false; soundLive = false; store.set('jz-snd', 'off');
    sfx.setEnabled(false); paintSound();
  }
  if (!sfx.supported || !sfx.supported()) { if (snd) snd.hidden = true; }
  else {
    if (sndHint) sndHint.textContent = fine ? 'Click anywhere for sound' : 'Tap for sound';
    paintSound();
    // some browsers let a page start sound by itself (e.g. after earlier visits): try once
    if (soundPref) soundOn();

    /* Phones only accept a finished tap (pointerup / touchend / click) as permission
       to play, and suspend audio when the page goes to the background. So these
       listeners stay on: any later tap resumes sound that should be on but isn't. */
    const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    const onGesture = e => {
      if (e.target instanceof Element && e.target.closest('#snd')) return;
      if (!soundPref || running()) return;
      soundOn();
    };
    GESTURES.forEach(t => addEventListener(t, onGesture, true));
    if (snd) snd.addEventListener('click', () => { if (running()) soundOff(); else soundOn(); });
  }

  /* ---------- custom cursor ---------- */
  if (fine && !reduce && $('#cursor')) {
    root.classList.add('has-cursor');
    const cur = $('#cursor'), dot = $('.cursor__dot', cur), ring = $('.cursor__ring', cur), lbl = $('#cursor-label');
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, lastHover = null, lastHoverSfx = 0;
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; }, { passive: true });
    const raf = () => {
      rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
      dot.style.transform = `translate(${x}px,${y}px)`;
      ring.style.transform = `translate(${rx}px,${ry}px)`;
      lbl.style.left = rx + 'px'; lbl.style.top = ry + 'px';
      requestAnimationFrame(raf);
    };
    raf();
    document.addEventListener('pointerover', e => {
      const t = e.target.closest('a, button, [data-cursor]');
      if (t === lastHover) return;
      lastHover = t;
      cur.classList.toggle('is-hover', !!t);
      lbl.textContent = t ? (t.dataset.cursor || '') : '';
      if (t && performance.now() - lastHoverSfx > 60) { lastHoverSfx = performance.now(); sfx.click(0.55); }
    });
    addEventListener('pointerdown', () => { cur.classList.add('is-down'); sfx.click(1); });
    addEventListener('pointerup', () => cur.classList.remove('is-down'));
    document.addEventListener('mouseleave', () => { cur.style.opacity = 0; });
    document.addEventListener('mouseenter', () => { cur.style.opacity = 1; });
  } else {
    document.addEventListener('pointerdown', e => { if (e.target.closest('a, button')) sfx.click(0.8); });
  }

  /* ---------- scramble on hover ---------- */
  $$('[data-scramble-hover], .nav__links a').forEach(a => {
    a.dataset.final = a.textContent;
    a.addEventListener('pointerenter', () => scramble(a, a.dataset.final, { duration: 380 }));
  });

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    if (hasGSAP) {
      lenis.on('scroll', ST.update);
      G.ticker.add(t => lenis.raf(t * 1000));
      G.ticker.lagSmoothing(0);
    } else {
      const r = t => { lenis.raf(t); requestAnimationFrame(r); }; requestAnimationFrame(r);
    }
  }
  const scrollToTarget = (target, offset = 0) => {
    if (lenis) lenis.scrollTo(target, { duration: 1.5, offset });
    else if (target === 0) scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    else scrollTo({ top: target.getBoundingClientRect().top + scrollY + offset, behavior: reduce ? 'auto' : 'smooth' });
  };

  /* ---------- mobile menu ---------- */
  const menuBtn = $('#menu-btn'), menu = $('#menu');
  if (menuBtn && menu) {
    const setMenu = open => {
      menu.hidden = !open;
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.textContent = open ? 'Close' : 'Menu';
      document.body.classList.toggle('is-locked', open);
      if (lenis) { if (open) lenis.stop(); else lenis.start(); }
    };
    menuBtn.addEventListener('click', () => setMenu(menu.hidden));
    $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
    addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });
  }

  /* ---------- same-page anchor links (index.html#research etc.) ---------- */
  const norm = p => p.replace(/index\.html$/, '');
  $$('a[href*="#"]').forEach(a => a.addEventListener('click', e => {
    const url = new URL(a.href, location.href);
    if (!url.hash || norm(url.pathname) !== norm(location.pathname)) return;
    const target = url.hash === '#top' ? 0 : $(url.hash);
    if (target === null) return;
    e.preventDefault();
    sfx.whoosh();
    scrollToTarget(target);
  }));

  /* ---------- nav: solid backing once the page has scrolled ---------- */
  const nav = $('#nav');
  if (nav) {
    const paintNav = () => nav.classList.toggle('is-solid', scrollY > 40);
    addEventListener('scroll', paintNav, { passive: true }); paintNav();
  }

  /* ---------- nav: mark the current page ---------- */
  const page = document.body.dataset.page;
  if (page && page !== 'home') {
    $$(`.nav a[href="${page}.html"]`).forEach(a => a.classList.add('is-active'));
  }

  /* ---------- hero montage (home) ---------- */
  const hero = $('#top.hero');
  let heroIntro = () => {};
  if (hero) {
    const clips = $$('.clip', hero);
    loadVideo(clips[0]);
    safePlay(clips[0]);
    // load the rest once the first clip can play (or after a short wait)
    let restLoaded = false;
    const loadRest = () => {
      if (restLoaded) return; restLoaded = true;
      clips.slice(1).forEach((c, i) => setTimeout(() => { loadVideo(c); c.load(); }, 200 + i * 450));
    };
    clips[0].addEventListener('canplay', loadRest, { once: true });
    setTimeout(loadRest, 2500);

    const heroTitle = $('#hero-title');
    const titleWords = splitWords(heroTitle);
    const hudLabel = $('#hud-label'), heroLine = $('#hero-line'), hudStat = $('#hud-stat'), hudClip = $('#hud-clip');
    const track = $('#track'), flash = $('#hero-flash');
    let ci = 0, montageTimer = null, heroVisible = true;

    function moveTrack() {
      if (!track) return;
      const side = Math.random() < 0.5;
      const left = side ? 10 + Math.random() * 16 : 68 + Math.random() * 16;
      const top = 22 + Math.random() * 46;
      const sz = 40 + Math.random() * 46;
      Object.assign(track.style, { left: left + '%', top: top + '%', width: sz + 'px', height: sz + 'px' });
    }
    function cut() {
      if (!heroVisible || document.hidden) return;
      // cut to the next clip that can show something: its video, or its poster while it loads
      // (a clip whose autoplay was blocked never loads, so requiring video data would drop it for good)
      let next = -1;
      for (let k = 1; k <= clips.length; k++) {
        const j = (ci + k) % clips.length;
        if (clips[j].readyState >= 2 || clips[j].poster) { next = j; break; }
      }
      if (next < 0 || next === ci) return;
      const prev = clips[ci], c = clips[next];
      ci = next;
      loadVideo(c);
      safePlay(c);
      c.classList.remove('is-on'); void c.offsetWidth; // restart drift
      prev.classList.remove('is-on'); c.classList.add('is-on');
      setTimeout(() => prev.pause(), 80);
      if (hasGSAP) G.fromTo(flash, { opacity: 0.5 }, { opacity: 0, duration: 0.35, ease: 'power2.out' });
      sfx.thunk(0.6); sfx.glitch();
      scramble(hudLabel, c.dataset.label);
      scramble(heroLine, c.dataset.line.toUpperCase(), { duration: 560, sound: false });
      scramble(hudStat, c.dataset.stat, { duration: 420, sound: false });
      hudClip.textContent = ci + 1;
      moveTrack();
    }
    const startMontage = () => { if (!reduce && !montageTimer) montageTimer = setInterval(cut, 3600); };

    // a browser may refuse autoplay without saying so: if the first clip is still
    // stopped after 4 s on screen, switch to the looping images (useLoops above)
    setTimeout(() => { if (heroVisible && !document.hidden && clips[ci].paused) useLoops(); }, 4000);

    new IntersectionObserver(es => {
      heroVisible = es[0].isIntersecting;
      const c = clips[ci];
      if (heroVisible) safePlay(c); else c.pause();
    }, { threshold: 0.15 }).observe(hero);

    // a tap brought the real videos back (leaveLoops): play the clip on screen, fetch the rest
    afterLoops.push(() => {
      const c = clips[ci];
      loadVideo(c);
      if (heroVisible && !document.hidden) safePlay(c);
      clips.forEach((x, i) => {
        if (x !== c) setTimeout(() => { if (!loops && !x.getAttribute('src')) { loadVideo(x); x.load(); } }, 300 + i * 450);
      });
    });

    heroIntro = () => {
      if (!hasGSAP || reduce) { startMontage(); return; }
      G.set(['.hero__content .eyebrow', '.hero__sub', '.hero__scroll', '.hud'], { opacity: 0 });
      G.set(titleWords, { opacity: 0, y: 40, filter: 'blur(14px)' });
      G.timeline({ delay: 0.15 })
        .fromTo(flash, { opacity: 0.6 }, { opacity: 0, duration: 0.7, ease: 'power2.out' }, 0)
        .to('.hud', { opacity: 1, duration: 0.4 }, 0.1)
        .to('.hero__content .eyebrow', { opacity: 1, duration: 0.8 }, 0.2)
        .to(titleWords, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.3, ease: 'expo.out', stagger: 0.12 }, 0.3)
        .to('.hero__sub', { opacity: 1, duration: 0.8 }, 0.9)
        .to('.hero__scroll', { opacity: 1, duration: 0.8 }, 1.3)
        .add(() => { scramble(hudLabel, clips[0].dataset.label, { sound: false }); startMontage(); }, 0.6);
    };
  }

  /* ---------- research fields (home) ---------- */
  const fieldsEl = $('#fields');
  if (fieldsEl) {
    const fields = $$('.field', fieldsEl);
    const n = fields.length;
    const vids = fields.map(f => $('.field__video', f));
    const LIT_MS = 4200;
    let active = -1, litIdx = 0, litTimer = null, inView = false, hovering = false;

    function light(i) {
      fields.forEach(f => f.classList.remove('is-lit'));
      if (i < 0) return;
      void fields[i].offsetWidth; // restart the progress bar
      fields[i].classList.add('is-lit');
    }
    // auto-showcase: highlight one field after another (never opens one by itself)
    function schedule() {
      clearTimeout(litTimer);
      const ok = !reduce && inView && !hovering && active < 0 && !document.hidden;
      if (!ok) { light(-1); return; }
      light(litIdx);
      litTimer = setTimeout(() => { litIdx = (litIdx + 1) % n; sfx.tick(); schedule(); }, LIT_MS);
    }

    function keepInView(f) {
      if (small) {
        const top = f.getBoundingClientRect().top;
        if (top < 40 || top > innerHeight * 0.3) scrollToTarget(f, -58);
        return;
      }
      const r = fieldsEl.getBoundingClientRect();
      if (r.top < 60 || r.bottom > innerHeight + 4) scrollToTarget(fieldsEl.closest('section'));
    }

    function open(i) {
      if (i === active) return;
      const first = active < 0;
      active = i;
      fieldsEl.classList.add('is-open');
      fields.forEach((f, k) => {
        f.classList.toggle('is-active', k === i);
        $('.field__hit', f).setAttribute('aria-expanded', String(k === i));
      });
      const f = fields[i];
      f.classList.add('is-entering');
      setTimeout(() => f.classList.remove('is-entering'), first ? 420 : 300);
      f.classList.remove('is-flash'); void f.offsetWidth; f.classList.add('is-flash');
      const idx = $('.field__idx b', f);
      scramble(idx, idx.dataset.final || idx.textContent, { duration: 500, sound: false });
      if (first) { sfx.whoosh(); setTimeout(() => sfx.thunk(0.55), 140); }
      else { sfx.glitch(); sfx.thunk(0.4); }
      schedule();
      setTimeout(() => keepInView(f), small ? 60 : 0);
      setTimeout(() => $('.field__close', f).focus({ preventScroll: true }), 450);
    }
    function close(sound = true) {
      if (active < 0) return;
      const f = fields[active];
      active = -1;
      fieldsEl.classList.remove('is-open');
      fields.forEach(x => { x.classList.remove('is-active'); $('.field__hit', x).setAttribute('aria-expanded', 'false'); });
      if (sound) sfx.thunk(0.35);
      schedule();
      if (f.contains(document.activeElement)) $('.field__hit', f).focus({ preventScroll: true });
    }

    fields.forEach((f, i) => {
      $('.field__hit', f).addEventListener('click', () => open(i));
      $('.field__close', f).addEventListener('click', () => close());
      $$('.field__nav', f).forEach(b => b.addEventListener('click', () => open((i + +b.dataset.step + n) % n)));
      f.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') litIdx = i; });
    });
    fieldsEl.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovering = true; schedule(); } });
    fieldsEl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hovering = false; schedule(); } });

    addEventListener('keydown', e => {
      if (active < 0 || (menu && !menu.hidden)) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') open((active + 1) % n);
      else if (e.key === 'ArrowLeft') open((active - 1 + n) % n);
    });
    document.addEventListener('visibilitychange', schedule);

    // videos play while the strip is on screen; leaving the strip closes it
    let stripOn = false;
    new IntersectionObserver(es => {
      const e = es[0];
      inView = e.intersectionRatio >= 0.3;
      stripOn = e.isIntersecting;
      if (stripOn) vids.forEach(v => { loadVideo(v); safePlay(v); });
      else vids.forEach(v => v.pause());
      if (e.intersectionRatio < 0.12 && active >= 0) close(false);
      schedule();
    }, { threshold: [0, 0.12, 0.3, 0.6] }).observe(fieldsEl);
    afterLoops.push(() => { if (stripOn) vids.forEach(v => { loadVideo(v); safePlay(v); }); });
  }

  /* ---------- background videos on sub-pages ---------- */
  $$('video.bgvid').forEach(v => playInView(v, '0px'));

  /* ---------- word-by-word reveal ---------- */
  $$('.reveal-text').forEach(el => {
    const words = splitWords(el);
    if (!hasGSAP || reduce) { words.forEach(w => { w.style.opacity = 1; }); return; }
    ST.create({
      trigger: el, start: 'top 90%', end: 'top 45%', scrub: true,
      onUpdate: self => {
        const k = self.progress * (words.length + 1.5);
        words.forEach((w, i) => { w.style.opacity = Math.max(0.18, Math.min(1, k - i)); });
      },
    });
  });

  /* ---------- sub-page title intro ---------- */
  $$('[data-intro]').forEach(el => {
    const words = splitWords(el);
    if (!hasGSAP || reduce) return;
    G.fromTo(words, { opacity: 0, y: 34, filter: 'blur(12px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.3, ease: 'expo.out', stagger: 0.1, delay: 0.2 });
  });

  heroIntro();

  /* occasional eerie ping while sound is live */
  (function pingLoop() {
    setTimeout(() => { if (soundLive && !document.hidden) sfx.ping(); pingLoop(); }, 11000 + Math.random() * 9000);
  })();

  if (!hasGSAP) return;

  /* ---------- rail + nav state (home) ---------- */
  const sections = $$('main > section[data-code]');
  const ticks = $('#rail-ticks'), railCode = $('#rail-code');
  if (ticks && sections.length) {
    sections.forEach((s, i) => { for (let k = 0; k < 4; k++) { const t = document.createElement('i'); if (!k) t.className = 'major'; t.dataset.sec = i; ticks.appendChild(t); } });
    const navLinks = $$('.nav__links a');
    let curSec = -1;
    const setSection = i => {
      if (i === curSec) return;
      const first = curSec < 0;
      curSec = i;
      $$('i', ticks).forEach(t => t.classList.toggle('on', +t.dataset.sec === i && t.classList.contains('major')));
      railCode.textContent = sections[i].dataset.code;
      const id = '#' + sections[i].id;
      navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href').endsWith(id)));
      if (!first) sfx.beep();
    };
    sections.forEach((s, i) => ST.create({ trigger: s, start: 'top 55%', end: 'bottom 55%', onToggle: self => { if (self.isActive) setSection(i); } }));
  }

  /* ---------- light section reveals ---------- */
  if (!reduce) {
    const fadeUp = (targets, trigger) => { if (!$(trigger)) return; G.from(targets, { opacity: 0, y: 26, duration: 1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger, start: 'top 84%' } }); };
    fadeUp('.now .eyebrow, .now__fields', '.now');
    fadeUp('.research .sec-head > *', '.research');
    if ($('.fields')) {
      G.from('.fields', { clipPath: 'inset(8% 0% 8% 0%)', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.fields', start: 'top 80%' }, onStart: () => sfx.whoosh() });
    }
    if (hero) G.to('.hero__content', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  }
})();
