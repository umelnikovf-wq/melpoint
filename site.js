// Интерактив: листалка воркбуков, движение фото, подсказка у курсора, меню, копирование почты
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), fine = matchMedia('(hover: hover) and (pointer: fine)');
  const narrow = matchMedia('(max-width: 900px)');

  // Листалка
  const f = $('.flip');
  if (f) {
    const st = $('.stage', f), L = $('.l img', st), R = $('.r img', st), prev = $('.prev', f), next = $('.next', f), cnt = $('.cnt', f);
    const N = 11; // обложка + 10 страниц
    let book = 'a', at = 1, busy = false; // at: номер левой страницы разворота (0 = обложка); на телефоне номер страницы
    const src = n => f.dataset.base + book + '-' + String(n).padStart(2, '0') + '.jpg';
    const name = () => $(`[data-b=${book}]`, f).textContent;
    const label = n => name() + ', ' + (n ? f.dataset.pages + ' ' + n : f.dataset.cover);
    const load = n => { if (n >= 0 && n < N) { const i = new Image(); i.src = src(n); return i.decode().catch(() => {}); } };
    const step = d => narrow.matches ? at + d : d > 0 ? (at === 0 ? 1 : at + 2) : (at === 0 ? -1 : at === 1 ? 0 : at - 2);
    const ok = n => n >= 0 && n < N;
    const right = n => narrow.matches ? n : n === 0 ? 0 : n + 1;
    const put = (im, n) => { im.src = src(n); im.alt = label(n); };
    const ui = () => {
      st.classList.toggle('cover', at === 0);
      prev.disabled = !ok(step(-1)); next.disabled = !ok(step(1));
      cnt.textContent = at === 0 ? f.dataset.cover : narrow.matches ? at + ' / ' + (N - 1) : (at + 1) / 2 + ' / ' + (N - 1) / 2;
    };
    const show = () => { put(R, right(at)); if (!narrow.matches && at) put(L, at); ui(); };
    const go = async d => {
      const to = step(d);
      if (busy || !ok(to)) return;
      busy = true;
      const from = at, one = narrow.matches, fwd = d > 0;
      await Promise.all([load(to), load(right(to))]);
      if (calm.matches) { at = to; show(); busy = false; return; }
      const leaf = document.createElement('div'), a = new Image(), b = new Image(), A = document.createElement('div'), B = document.createElement('div');
      leaf.className = 'leaf'; a.alt = b.alt = '';
      a.src = src(right(fwd ? from : to)); b.src = src(one ? right(fwd ? from : to) : fwd ? to : from);
      A.append(a); B.append(b); leaf.append(A, B);
      await Promise.all([a.decode(), b.decode()]).catch(() => {});
      if (!fwd) leaf.style.transform = 'rotateY(-180deg)';
      st.append(leaf);
      if (fwd) put(R, right(to)); else if (!one && to) put(L, to);
      at = to; ui();
      if (!one && !fwd && !to) st.classList.add('cover');
      const an = leaf.animate([{ transform: fwd ? 'rotateY(0deg)' : 'rotateY(-180deg)' }, { transform: fwd ? 'rotateY(-180deg)' : 'rotateY(0deg)' }],
        { duration: 750, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
      await Promise.race([an.finished, new Promise(r => setTimeout(r, 1000))]).catch(() => {});
      show(); leaf.remove(); busy = false;
      load(step(1)); load(right(step(1)));
    };
    prev.onclick = () => go(-1); next.onclick = () => go(1);
    let x0 = null, moved = false;
    st.addEventListener('pointerdown', e => { x0 = e.clientX; moved = false; });
    st.addEventListener('pointerup', e => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 35) { moved = true; go(d < 0 ? 1 : -1); } });
    st.addEventListener('pointercancel', () => x0 = null);
    st.addEventListener('click', e => { if (moved) return; const r = st.getBoundingClientRect(); go(at && e.clientX < r.left + r.width * (narrow.matches ? .3 : .5) ? -1 : 1); });
    $$('.pick button', f).forEach(b => b.onclick = () => {
      if (busy || b.dataset.b === book) return;
      book = b.dataset.b; at = 0; $$('.pick button', f).forEach(o => o.setAttribute('aria-pressed', o === b)); show();
    });
    f.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
    narrow.addEventListener('change', () => { if (at && at % 2 === 0 && !narrow.matches) at--; show(); });
    st.dataset.tip = f.dataset.tip;
    at = 0; show();
  }

  // Жидкий хром: первый экран и подвал
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;uniform vec2 R,M;uniform float T,X,K;
  float h(vec2 p){vec2 q=p;float t=T*.16;for(int i=1;i<6;i++){float k=float(i);q+=vec2(sin(q.y*k*.9+t*1.3+k),cos(q.x*k*.8-t+k*1.7))*.62/k;}return sin(q.x*1.5+q.y*1.1)+.5*sin(q.y*2.1-q.x*.7);}
  vec3 env(vec3 r){vec3 c=mix(vec3(.015,.025,.036),vec3(.10,.21,.27),smoothstep(-.6,.9,r.y));
   c+=smoothstep(.62,.99,sin(r.y*4.6+r.x*2.4))*vec3(.70,.90,1.)*.85;
   c+=smoothstep(.72,1.,sin(r.x*4.2-r.y*2.6+1.1))*vec3(1.,.17,.13);return c;}
  void main(){vec2 u=gl_FragCoord.xy/R,p=(gl_FragCoord.xy-.5*R)/min(R.y,R.x*1.1)*2.3;vec2 m=(M-.5*R)/min(R.y,R.x*1.1)*2.3;
   vec2 d=p-m;p+=d*exp(-dot(d,d)*1.6)*K*.55;
   float e=.012,c=h(p);vec3 n=normalize(vec3(c-h(p+vec2(e,0.)),c-h(p+vec2(0.,e)),e*1.5));
   vec3 r=reflect(vec3(0.,0.,-1.),n);vec3 o=env(r);
   float a=R.x>R.y?X:.5,w=R.x>R.y?.30:.62;
   float k=smoothstep(w*1.75,w*.25,length((u-vec2(a,R.x>R.y?.55:.68))*vec2(1.,.62)));
   o=mix(vec3(.027,.043,.063),o,k);gl_FragColor=vec4(o,1.);}`;
  $$('.liq').forEach(cv => {
    const gl = cv.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!gl) return;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n), uR = U('R'), uM = U('M'), uT = U('T'), uK = U('K');
    gl.uniform1f(U('X'), +cv.dataset.x);
    let q = 1, mx = 0, my = 0, tx = 0, ty = 0, k = 0, tk = 0, seen = false, raf = 0, T = 14, last = 0;
    const size = () => { const b = cv.getBoundingClientRect(); q = Math.min(devicePixelRatio || 1, 1.5) * .75; cv.width = Math.max(1, b.width * q); cv.height = Math.max(1, b.height * q); gl.viewport(0, 0, cv.width, cv.height); draw(); };
    const draw = () => { gl.uniform2f(uR, cv.width, cv.height); gl.uniform2f(uM, mx, my); gl.uniform1f(uT, T); gl.uniform1f(uK, k); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const loop = t => { raf = 0; if (!seen || document.hidden) return; T += Math.min(.05, (t - last) / 1000 || 0); last = t; mx += (tx - mx) * .07; my += (ty - my) * .07; k += (tk - k) * .05; draw(); raf = requestAnimationFrame(loop); };
    const run = () => { if (!raf && !calm.matches) raf = requestAnimationFrame(t => { last = t; loop(t); }); };
    const box = cv.parentElement;
    box.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); tx = (e.clientX - b.left) * q; ty = (b.bottom - e.clientY) * q; tk = 1; }, { passive: true });
    box.addEventListener('pointerleave', () => tk = 0);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) run(); }).observe(cv);
    document.addEventListener('visibilitychange', run);
    new ResizeObserver(size).observe(cv);
  });

  // Имя: буквы тяжелеют рядом с курсором
  const hero = $('.hero'), ls = $$('h1 i');
  if (hero && fine.matches && !calm.matches) {
    let pos = [], x = -999, y = -999, on = false; const w = ls.map(() => 400);
    const read = () => pos = ls.map(l => { const b = l.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    const tick = () => {
      let go = false;
      ls.forEach((l, i) => { const t = 400 + 480 * Math.max(0, 1 - Math.hypot(pos[i][0] - x, pos[i][1] - y) / 260); w[i] += (t - w[i]) * .14; if (Math.abs(t - w[i]) > 1) go = true; l.style.fontWeight = Math.round(w[i]); });
      if (go) requestAnimationFrame(tick); else on = false;
    };
    const kick = () => { if (!on) { on = true; read(); requestAnimationFrame(tick); } };
    hero.addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; kick(); }, { passive: true });
    hero.addEventListener('pointerleave', () => { x = y = -999; kick(); });
  }

  // Экраны приложения стоят дугой и поворачиваются за курсором; работы наклоняются
  if (fine.matches && !calm.matches) {
    const cy = $('.cy'), sc = $('.screens');
    if (cy) cy.addEventListener('pointermove', e => sc.style.setProperty('--turn', ((e.clientX / innerWidth - .5) * -9).toFixed(2) + 'deg'), { passive: true });
    if (cy) cy.addEventListener('pointerleave', () => sc.style.setProperty('--turn', '0deg'));
    $$('.work').forEach(a => {
      a.addEventListener('pointermove', e => { const b = a.getBoundingClientRect(); a.style.setProperty('--rx', ((e.clientY - b.top) / b.height - .5) * -10 + 'deg'); a.style.setProperty('--ry', ((e.clientX - b.left) / b.width - .5) * 12 + 'deg'); }, { passive: true });
      a.addEventListener('pointerleave', () => { a.style.setProperty('--rx', '0deg'); a.style.setProperty('--ry', '0deg'); });
    });
  }

  // Подсказка рядом с курсором
  if (fine.matches) {
    const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true'); document.body.append(tip);
    addEventListener('pointermove', e => {
      const t = e.target.closest && e.target.closest('[data-tip]:not(.flip)');
      tip.classList.toggle('on', !!t);
      if (t) { tip.textContent = t.dataset.tip; tip.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 120)}px,${e.clientY + 18}px)`; }
    }, { passive: true });
    addEventListener('scroll', () => tip.classList.remove('on'), { passive: true });
  }

  // Текущий раздел в меню
  const links = $$('.top nav a[href^="#"]'), secs = links.map(a => $(a.getAttribute('href')));
  const mark = () => {
    let k = -1; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .4) k = i; });
    if (innerHeight + scrollY > document.documentElement.scrollHeight - 4) k = secs.length - 1;
    links.forEach((a, i) => a.classList.toggle('on', i === k));
  };
  addEventListener('scroll', mark, { passive: true }); mark();

  // Копирование почты
  const c = $('.copy');
  if (c) c.onclick = async () => { const o = c.textContent; try { await navigator.clipboard.writeText(c.dataset.mail); c.textContent = c.dataset.done; setTimeout(() => c.textContent = o, 1800); } catch { location.href = 'mailto:' + c.dataset.mail; } };
})();
