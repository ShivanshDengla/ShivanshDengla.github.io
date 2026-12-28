const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
const icon = (id) => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

document.documentElement.classList.add('js');

/* ---------- Salon name ---------- */
let salon = '';
const salonName = () => salon || 'Your Salon';

function applySalon(name) {
  salon = name.trim().slice(0, 28);
  $$('[data-salon]').forEach((el) => { el.textContent = salon || el.dataset.salon; });
  const slug = salon.toLowerCase().replace(/[^a-z0-9]/g, '');
  $('#siteUrl').textContent = (slug || 'yoursalon') + '.in';
  $('#salonInput').value = salon;
}

const params = new URLSearchParams(location.search);
applySalon(params.get('salon') || '');

const pBtn = $('#personaliseBtn');
const pPanel = $('#personalisePanel');
function togglePanel(open) {
  pPanel.hidden = !open;
  pBtn.setAttribute('aria-expanded', String(open));
  if (open) $('#salonInput').focus();
}
pBtn.addEventListener('click', () => togglePanel(pPanel.hidden));
pPanel.addEventListener('submit', (e) => {
  e.preventDefault();
  applySalon($('#salonInput').value);
  const url = new URL(location.href);
  if (salon) url.searchParams.set('salon', salon); else url.searchParams.delete('salon');
  history.replaceState(null, '', url);
  togglePanel(false);
  showStep(currentStep);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pPanel.hidden) togglePanel(false); });
document.addEventListener('click', (e) => {
  if (!pPanel.hidden && !pPanel.contains(e.target) && !pBtn.contains(e.target)) togglePanel(false);
});

/* ---------- Progress ---------- */
const bar = $('.progress span');
const onScroll = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- Visibility helpers ---------- */
function onView(el, cb, { threshold = 0.25, once = true } = {}) {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (once) {
        if (en.isIntersecting) { io.disconnect(); cb(true); }
      } else cb(en.isIntersecting);
    }
  }, { threshold });
  io.observe(el);
}

$$('.needs, .price-grid, .extras, .hero-copy').forEach((group) => {
  [...group.children].forEach((c, i) => c.style.setProperty('--d', `${i * 0.09}s`));
});
$$('.reveal').forEach((el) => onView(el, () => el.classList.add('in'), { threshold: 0.12 }));

/* ---------- FX ---------- */
function centerIn(container, el) {
  const c = container.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2 };
}

function fly(container, from, to, label, { tone = '', duration = 1000, lift = 120, glyph = 'send' } = {}) {
  if (reduced) return Promise.resolve();
  const a = from instanceof Element ? centerIn(container, from) : from;
  const b = to instanceof Element ? centerIn(container, to) : to;
  const el = document.createElement('div');
  el.className = `flyer ${tone}`;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `${icon(glyph)}<span>${esc(label)}</span>`;
  container.appendChild(el);
  const w = el.offsetWidth, h = el.offsetHeight;
  const cx = (a.x + b.x) / 2;
  const cy = Math.min(a.y, b.y) - lift;
  const pt = (t) => {
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y };
  };
  const frames = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = pt(t);
    const q = pt(Math.min(1, t + 0.02));
    const ang = Math.max(-25, Math.min(25, Math.atan2(q.y - p.y, Math.abs(q.x - p.x) || 1) * 57.3));
    const s = t < 0.15 ? 0.3 + (t / 0.15) * 0.8 : t > 0.85 ? 1.1 - ((t - 0.85) / 0.15) * 0.7 : 1.1 - (t - 0.15) * 0.1;
    frames.push({
      transform: `translate(${p.x - w / 2}px, ${p.y - h / 2}px) rotate(${ang * 0.5}deg) scale(${s})`,
      opacity: t > 0.92 ? 1 - (t - 0.92) / 0.08 : 1,
      offset: t,
    });
  }
  const color = tone === 'rose' ? 'var(--rose)' : tone === 'gold' ? 'var(--gold)' : 'var(--green)';
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const p = pt(t);
    setTimeout(() => {
      const d = document.createElement('i');
      d.className = 'trail';
      d.style.background = color;
      container.appendChild(d);
      d.animate([
        { transform: `translate(${p.x - 3}px, ${p.y - 3}px) scale(1)`, opacity: 0.7 },
        { transform: `translate(${p.x - 3}px, ${p.y - 3}px) scale(0)`, opacity: 0 },
      ], { duration: 450, easing: 'ease-out' }).onfinish = () => d.remove();
    }, duration * (0.1 + t * 0.8));
  }
  return el.animate(frames, { duration, easing: 'cubic-bezier(.45,.05,.35,1)' }).finished.then(() => el.remove());
}

const COLORS = ['#f04e7a', '#ffc23d', '#16a34a', '#8b5cf6', '#ff9a62'];
function burst(container, target, { count = 16, spread = 70, ring = true } = {}) {
  if (reduced) return;
  const p = target instanceof Element ? centerIn(container, target) : target;
  if (ring) {
    const r = document.createElement('i');
    r.className = 'ring';
    container.appendChild(r);
    r.animate([
      { transform: `translate(${p.x}px, ${p.y}px) scale(.4)`, opacity: 0.9 },
      { transform: `translate(${p.x}px, ${p.y}px) scale(2.4)`, opacity: 0 },
    ], { duration: 600, easing: 'ease-out' }).onfinish = () => r.remove();
  }
  for (let i = 0; i < count; i++) {
    const d = document.createElement('i');
    d.className = 'particle' + (i % 2 ? ' sq' : '');
    d.style.background = COLORS[i % COLORS.length];
    container.appendChild(d);
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = spread * (0.6 + Math.random() * 0.6);
    const x = p.x + Math.cos(ang) * dist, y = p.y + Math.sin(ang) * dist;
    d.animate([
      { transform: `translate(${p.x - 4}px, ${p.y - 4}px) scale(1)`, opacity: 1 },
      { transform: `translate(${x - 4}px, ${y - 4}px) scale(.9) rotate(120deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${x - 4}px, ${y + 16}px) scale(0) rotate(200deg)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => d.remove();
  }
}

function bump(el) {
  if (reduced) return;
  el.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 0.98 }, { scale: 1 }], { duration: 450, easing: 'ease-out' });
}

/* ---------- Hero ---------- */
const heroStage = $('#heroStage');
const stack = $('#notifStack');
const heroPhone = $('#heroPhone');
const store = $('#storefront');
const heroMsgs = [
  { fly: '⭐ Review?', tone: 'gold', text: 'Loved your new look? Leave us a quick Google review.' },
  { fly: '15% off', tone: 'rose', text: 'Time for a trim? Show this for 15% off Mon–Thu.' },
  { fly: 'Diwali offer', tone: '', text: 'Happy Diwali! Enjoy 20% off all services this week.' },
  { fly: 'We miss you', tone: '', text: "It's been a while! Your favourite stylist has a slot open." },
];
let heroIdx = 0;
let heroVisible = false;
let heroRunning = false;

function addNotif(m) {
  const n = document.createElement('div');
  n.className = 'notif';
  n.innerHTML = `${icon('chat')}<div><strong>${esc(salonName())}</strong><span>${m.text}</span></div><small>now</small>`;
  stack.prepend(n);
  const limit = innerWidth < 640 ? 2 : 3;
  while (stack.children.length > limit) stack.lastElementChild.remove();
}

async function heroLoop() {
  if (heroRunning) return;
  heroRunning = true;
  while (heroVisible) {
    if (!document.hidden) {
      const m = heroMsgs[heroIdx++ % heroMsgs.length];
      const target = centerIn(heroStage, stack);
      target.y = stack.getBoundingClientRect().top - heroStage.getBoundingClientRect().top + 30;
      const storeVisible = store.offsetParent !== null;
      const from = storeVisible ? store : { x: -10, y: heroStage.clientHeight * 0.75 };
      await fly(heroStage, from, target, m.fly, { tone: m.tone, duration: 1100, lift: 140 });
      addNotif(m);
      burst(heroStage, target, { count: 10, spread: 50 });
      bump(heroPhone);
    }
    await wait(1500);
  }
  heroRunning = false;
}
addNotif(heroMsgs[heroIdx++]);
if (!reduced) onView(heroStage, (v) => { heroVisible = v; if (v) heroLoop(); }, { once: false, threshold: 0.2 });

/* ---------- Drift ---------- */
const crowd = $('#crowd');
const drift = $('#drift');
const lost = new Set([1, 2, 4, 6, 7, 9]);
for (let i = 0; i < 10; i++) {
  const p = document.createElement('div');
  p.className = 'crowd-p ' + (lost.has(i) ? 'lost' : 'stay');
  p.style.setProperty('--d', `${i * 0.12}s`);
  p.innerHTML = icon('person');
  crowd.appendChild(p);
}
let driftVisible = false;
let driftRunning = false;
async function driftLoop() {
  if (driftRunning) return;
  driftRunning = true;
  while (driftVisible) {
    await wait(800);
    drift.classList.add('gone');
    await wait(4500);
    drift.classList.remove('gone');
    await wait(2600);
  }
  driftRunning = false;
}
if (reduced) drift.classList.add('gone');
else onView(drift, (v) => { driftVisible = v; if (v) driftLoop(); }, { once: false, threshold: 0.3 });

/* ---------- Counter form ---------- */
const form = $('#counterForm');
const saveBtn = $('#saveBtn');
const demoStage = $('#demoStage');
const savedPill = $('#savedPill');
let saving = false;

$$('#serviceChips .chip').forEach((chip) => chip.addEventListener('click', () => {
  $$('#serviceChips .chip').forEach((c) => { c.classList.toggle('on', c === chip); c.setAttribute('aria-pressed', String(c === chip)); });
}));

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (saving) return;
  const nameInput = $('#cName');
  const name = nameInput.value.trim();
  if (!name) { nameInput.focus(); return; }
  saving = true;
  saveBtn.classList.add('done');
  burst(demoStage, saveBtn, { count: 22, spread: 90 });
  await wait(200);
  await fly(demoStage, saveBtn, savedPill, 'Scheduled', { duration: 950, lift: 110 });
  savedPill.classList.add('on');
  $('#savedText').textContent = `${name} is saved. The system takes it from here.`;
  burst(demoStage, savedPill, { count: 14, spread: 60 });
  bump(savedPill);
  await wait(900);
  saveBtn.classList.remove('done');
  saving = false;
});

/* ---------- Journey ---------- */
const chatBody = $('#chatBody');
const journeyStage = $('#journeyStage');
const steps = $$('.j-step');
const stepWrap = $('#journeySteps');
const STEP_TIME = 6500;
stepWrap.style.setProperty('--step-time', STEP_TIME + 'ms');
let currentStep = 0;
let stepToken = 0;
let autoTimer = null;
let manual = false;
let journeyVisible = false;

function stepContent(i) {
  const s = esc(salonName());
  return [
    {
      day: 'Today · 2 hours later',
      card: `<div class="bubble-card gold"><div class="bubble-stars">${[0, 1, 2, 3, 4].map((n) => `<svg style="--i:${n}"><use href="#i-star"/></svg>`).join('')}</div></div>`,
      text: `Hi Priya! Thanks for visiting ${s} today. Enjoyed your haircut? A quick Google review would mean a lot to us.`,
      cta: 'Leave a review', time: '6:42 pm', reply: 'Done! Loved it 😊',
    },
    {
      day: '30 days later',
      card: `<div class="bubble-card rose"><small>Just for you</small><b>15% OFF</b><small>Monday – Thursday</small></div>`,
      text: `Hi Priya, time for a trim? Show this message at ${s} for 15% off, Monday to Thursday.`,
      cta: 'Book my slot', time: '11:00 am', reply: 'Can I come on Wednesday at 4?',
    },
    {
      day: 'Diwali week',
      card: `<div class="bubble-card fest"><small>Happy Diwali</small><b>20% OFF</b><small>All services</small></div>`,
      text: `Wishing you a bright Diwali from ${s}! Get festive-ready with 20% off this week.`,
      cta: 'Claim offer', time: '10:30 am', reply: 'Booking for me and my sister!',
    },
  ][i];
}

async function showStep(i) {
  currentStep = i;
  const token = ++stepToken;
  steps.forEach((s, n) => {
    s.classList.remove('active');
    s.setAttribute('aria-pressed', String(n === i));
  });
  void stepWrap.offsetWidth;
  steps[i].classList.add('active');
  const c = stepContent(i);
  if (journeyVisible) {
    const flyers = [['Review', 'gold', 'star'], ['15% off', 'rose', 'scissors'], ['20% off', '', 'gift']][i];
    const count = i === 2 ? 3 : 1;
    for (let n = 0; n < count; n++) {
      setTimeout(() => fly(journeyStage, steps[i], $('#chatPhone'), flyers[0], { tone: flyers[1], glyph: flyers[2], duration: 800, lift: 80 + n * 40 }), n * 160);
    }
  }
  chatBody.innerHTML = `<div class="chat-day">${c.day}</div><div class="typing"><i></i><i></i><i></i></div>`;
  await wait(700);
  if (token !== stepToken) return;
  $('.typing', chatBody).remove();
  chatBody.insertAdjacentHTML('beforeend', `<div class="bubble">${c.card}${c.text}<div class="meta">${c.time}</div><span class="bubble-cta">${c.cta}</span></div>`);
  await wait(1500);
  if (token !== stepToken) return;
  chatBody.insertAdjacentHTML('beforeend', `<div class="bubble me">${c.reply}<div class="meta">${c.time} ${icon('ticks')}</div></div>`);
}

function scheduleNext() {
  clearTimeout(autoTimer);
  if (manual || reduced || !journeyVisible) return;
  autoTimer = setTimeout(() => { showStep((currentStep + 1) % steps.length); scheduleNext(); }, STEP_TIME);
}
steps.forEach((s, i) => s.addEventListener('click', () => {
  manual = true;
  clearTimeout(autoTimer);
  stepWrap.classList.add('manual');
  showStep(i);
  if (innerWidth <= 1020) {
    const r = $('#chatPhone').getBoundingClientRect();
    if (r.top > innerHeight * 0.45) $('#chatPhone').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  }
}));
if (reduced) stepWrap.classList.add('manual');
showStep(0);
onView($('#chatPhone'), (v) => {
  journeyVisible = v;
  if (v && !manual && !reduced) { showStep(currentStep); scheduleNext(); } else clearTimeout(autoTimer);
}, { once: false, threshold: 0.5 });

/* ---------- Pricing ---------- */
function countUp(el) {
  const end = +el.dataset.count;
  if (reduced) return;
  const t0 = performance.now();
  const dur = 1300;
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(end * e).toLocaleString('en-IN');
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
$$('[data-count]').forEach((el) => onView(el, () => countUp(el), { threshold: 0.6 }));

