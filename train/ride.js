// 1인칭 붉은 양 열차: 시간표, 실사 영상, 앞자리 흔들림과 불빛, 카운트다운
{
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t), t * t * (3 - 2 * t));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// lead: 자정 순간이 영상의 몇 초인지 / x: 세로 화면에서 훑는 가로 위치(%)
// 순서는 실제로 새해가 오는 차례: 시드니(UTC+11), 서울(UTC+9)
const PLACES = [
  { id: 'station' },
  { id: 'sydney', nation: '호주', city: '시드니', name: '시드니', hello: 'Happy New Year', x: [33, 47] },
  { id: 'seoul', nation: '대한민국', city: '서울 종로', name: '보신각', hello: '제야의 종이 울립니다', lead: 2.7, len: 5.3, x: [50, 58] },
  { id: 'dawn', x: [60, 60] }];
const LAST = PLACES.length - 1;

/* ── 시간표 (초) ── */
// 전체가 1분 안에 끝납니다. BOARD: 탑승 안내가 떠 있는 때 / FIN: 해돋이 도착 뒤 인사가 나오는 때
const START = 8, LAUNCH = 2.6, RIDE = 2.2, COUNT = 3.5, BOARD = [.5, 2.8], FIN = 2, END = 12, WINDOWS = [.1, 2.75, 5.3];
const legs = [{ zero: START, depart: START }];
for (let k = 1; k <= LAST; k++) { const arrive = legs[k - 1].depart + RIDE + (k === 1 ? LAUNCH : 0), zero = arrive + COUNT; legs.push({ arrive, zero, depart: k === LAST ? Infinity : zero + (PLACES[k].len || 6.2) }); }
function scene(T) { // 지금 보여 줄 영상과 그 안의 시각
  if (T < START) return { clip: 'depart', at: 0, play: false, k: 0, move: 0 };
  if (T < START + LAUNCH) return { clip: 'depart', at: T - START, play: true, k: 0, move: ease((T - START) / 1.5) };
  let k = 1; while (T >= legs[k].depart) k++; const g = legs[k];
  if (T < g.arrive) return { clip: 'ride', at: WINDOWS[(k - 1) % 3] + T - (g.arrive - RIDE), play: true, k, move: 1, flip: k % 2 === 0 };
  if (k === LAST) return { clip: 'dawn', at: T - g.arrive, play: true, k, move: 0, still: true };
  const at = T - g.zero + (PLACES[k].lead || 0); return { clip: PLACES[k].id, at: Math.max(0, at), play: at >= 0, k, move: 0, still: true };
}

/* ── 영상 준비 ── */
// 영상 창은 처음에 모두 만들어 두고 끝까지 다시 씁니다. 절전 모드 아이폰이나 메신저 안 브라우저는
// 창마다 손가락 터치를 요구해서, 탑승하기를 누를 때 unlock()으로 한꺼번에 재생 허락을 받습니다.
const clips = new Map(), poster = { depart: 'station', ride: 'station' }, tubes = {};
for (const id of ['depart', 'ride', ...PLACES.slice(1).map(p => p.id)]) {
  const v = tubes[id] = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.onerror = () => { const o = clips.get(id); if (o && o.url && !o.direct) { o.direct = true; v.src = o.src; } }; // blob 재생이 막히면 파일을 바로 재생
  $('screen').append(v);
}
let blocked = false;
const start = v => v.play().then(() => { blocked = false; }, e => { if (e.name === 'NotAllowedError') blocked = true; });
function unlock() { blocked = false; for (const v of Object.values(tubes)) { start(v); if (!cur || v !== cur.v) v.pause(); } }
for (const n of ['touchend', 'click']) addEventListener(n, () => { if (blocked) unlock(); });
function clip(id) {
  if (clips.has(id)) return clips.get(id);
  const v = tubes[id], src = `media/${id}.mp4`, o = { v, id, src }; clips.set(id, o);
  v.style.backgroundImage = `url(media/${poster[id] || id}.jpg)`; // 영상이 늦어도 검은 화면 대신 사진이 보입니다.
  fetch(src).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { if (clips.get(id) !== o) return; o.url = URL.createObjectURL(new Blob([b], { type: 'video/mp4' })); v.src = o.url; }).catch(() => { if (clips.get(id) === o) v.src = src; });
  Sound.load(id); return o;
}
function drop(id) { const o = clips.get(id); if (!o) return; clips.delete(id); o.v.pause(); o.v.removeAttribute('src'); o.v.load(); o.v.classList.remove('on'); if (o.url) URL.revokeObjectURL(o.url); }
function stock(k) { const want = new Set(['ride', ...(k < 1 ? ['depart'] : []), ...[k - 1, k, k + 1, k + 2].filter(i => i > 0 && i <= LAST).map(i => PLACES[i].id)]); for (const id of [...clips.keys()]) if (!want.has(id)) drop(id); want.forEach(clip); }

/* ── 진행 ── */
let T = -1, t = 0, name = '', cur = null, z = 1, stall = 0, held = false, rec = false, duck = 0, lum = .1, lit = .15, lastLook = 0, sounding = '';
const eye = document.createElement('canvas'); eye.width = 16; eye.height = 9; const ec = eye.getContext('2d', { willReadFrequently: true });
function look(v) { try { ec.drawImage(v, 0, 0, 16, 9); const d = ec.getImageData(0, 0, 16, 7).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .35 + d[i + 1] * .5 + d[i + 2] * .15; lum = s / (d.length / 4) / 255; } catch { lum = .25; } }
function pose(t, move) {
  const m = calm ? 0 : move, sh = f => Math.sin(t * f) * .6 + Math.sin(t * f * 2.3 + 1) * .4, idle = Math.sin(t * 1.1);
  return { m, sh, idle, roll: m * (Math.sin(t * 1.7) * 1.7 + sh(19) * .16), sx: m * (Math.sin(t * 1.3) * 12 + sh(23) * 2), sy: m * (Math.sin(t * 2.1) * 9 + sh(27) * 3) + idle * 1.2 };
}
function frame(dt) {
  t += dt; const s = scene(Math.max(T, 0)), o = clip(s.clip), v = o.v;
  if (seen.k !== s.k) { seen.k = s.k; stock(s.k); [...$('route').children].forEach((b, i) => { b.classList.toggle('now', i + 1 === s.k); }); }
  if (cur !== o) { const old = cur; cur = o; v.style.zIndex = ++z; v.classList.toggle('flip', !!s.flip); v.classList.toggle('near', s.clip === 'seoul'); if (v.readyState > 0 && Math.abs(v.currentTime - s.at) > .05) v.currentTime = s.at; v.classList.add('on'); if (old) setTimeout(() => { if (cur !== old) { old.v.classList.remove('on'); old.v.pause(); if (old.id === 'ride') { const n = WINDOWS[s.k % 3]; try { old.v.currentTime = n; } catch {} } } }, 620); }
  const end = v.duration ? v.duration - .06 : 99, at = Math.min(s.at, end);
  if (rec) T += dt;
  else if (s.play && !held && T >= 0) { if (v.readyState < 3 && stall < (blocked ? .4 : 8) && at < end) { stall += dt; if (v.paused) start(v); } else { stall = 0; T += dt; if (at >= end) v.pause(); else { if (v.paused) start(v); if (Math.abs(v.currentTime - at) > .3) v.currentTime = at; } } }
  else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - at) > .05 && v.readyState > 0 && !v.seeking) v.currentTime = at; if (T >= 0 && !held) T += dt; }
  // 현장음
  const want = s.play && T >= 0 && !held ? s.clip + s.k : ''; if (want !== sounding) { sounding = want; want ? Sound.clip(s.clip, s.at, s.clip === 'ride' || s.clip === 'depart' ? .75 : s.clip === 'seoul' || s.clip === 'dawn' ? 1 : 2, s.clip === 'ride' && PLACES[s.k - 1].id === 'seoul' ? 1.6 : .18) : Sound.hush(); }
  // 세로 화면에서는 명소를 천천히 훑어봅니다.
  const x = PLACES[s.k].x; v.style.backgroundPosition = v.style.objectPosition = s.still && x ? `${mix(x[0], x[1], ease((T - legs[s.k].arrive - 1) / 9)).toFixed(2)}% 50%` : '50% 50%';
  // 앞자리: 달릴 때 흔들리고, 불꽃이 터지면 밝아집니다.
  const { m, sh, idle, roll, sx, sy } = pose(t, s.move);
  duck += ((s.clip === 'seoul' && innerWidth > innerHeight ? 1 : 0) - duck) * Math.min(1, dt * 4); // 종이 보이게 몸을 낮춥니다.
  $('seat').style.transform = `translate(${sx.toFixed(2)}px,${sy.toFixed(2)}px) rotate(${roll.toFixed(3)}deg)`;
  $('lamb').style.transform = `translate(${(m * Math.sin(t * 1.7 + .5) * 9).toFixed(2)}px,calc(${(m * sh(6) * 5 + idle * 2).toFixed(2)}px + ${(duck * 62).toFixed(1)}%)) rotate(${(m * Math.sin(t * 1.9 + .4) * 4 + idle * .5).toFixed(3)}deg)`;
  $('screen').style.transform = m ? `translate(${(-sx * .5).toFixed(2)}px,${(-sy * .5).toFixed(2)}px) rotate(${(-roll * .7).toFixed(3)}deg) scale(${(1 + m * .045).toFixed(4)})` : '';
  if (t - lastLook > .08) { lastLook = t; if (v.readyState > 1) look(v); }
  lit += (clamp((lum - .1) * 2.4, .04, .95) - lit) * Math.min(1, dt * 14); for (const e of lits) e.style.opacity = lit.toFixed(3);
  hud(s); Sound.music(s.clip === 'seoul' ? .12 : s.still && s.k < LAST ? .4 : s.move ? .5 : 1);
  cls('lamb', 'look', T < START || s.clip === 'dawn'); // 역과 해돋이에서는 돌아보며 웃습니다.
}

/* ── 글자 ── */
const seen = {}, lits = document.querySelectorAll('.lit');
const cls = (id, n, on) => { on = !!on; if (seen[id + n] !== on) { seen[id + n] = on; $(id).classList.toggle(n, on); } };
const digits = s => [...s].map(x => `<i${x === ':' ? ' class="c"' : ''}>${x}</i>`).join('');
function hud(s) {
  const run = T >= 0, k = s.k, g = legs[k], town = s.still && k < LAST, u = town ? T - g.zero : -99, a = town ? T - g.arrive : -99, done = k === LAST && s.still;
  cls('board', 'on', run && T > BOARD[0] && T < BOARD[1]); cls('sign', 'on', T > START - 5.05 && T < START + .7);
  if (run && T > START - 5.1 && T < START + 1) { const sec = clamp(Math.floor(T - START + 60), 55, 60), z0 = sec === 60; if (seen.sec !== sec) { seen.sec = sec; $('sign').children[0].textContent = z0 ? '새해 열차, 출발합니다' : '새해 열차 출발까지'; $('sign').children[1].textContent = z0 ? '2027년 1월 1일' : '2026년 12월 31일'; $('sign').children[2].innerHTML = digits(z0 ? '12:00:00' : '11:59:' + sec); Sound.tick(z0); if (z0) Sound.whoosh(); } }
  if (town && seen.town !== k) { seen.town = k; seen.n = 0; seen.z = 0; const p = PLACES[k], e = $('city'); e.textContent = p.city; const n = document.createElement('small'); n.textContent = p.nation; e.prepend(n); $('now').children[1].textContent = `${/하버|베이/.test(p.nation) ? p.city + ' ' + p.nation : p.nation + ' ' + p.city} · ${p.hello}`; }
  cls('city', 'on', town && a > .25 && u < 0); cls('dim', 'on', town && a > .2 && u < 0);
  const n = town && u < 0 && u >= -3 ? Math.ceil(-u) : 0;
  if (seen.n !== n) { seen.n = n; $('count').innerHTML = n ? `<b>${n}</b>` : ''; if (n) { $('when').textContent = `2026년 12월 31일 11:59:${60 - n}`; Sound.drum(n); } }
  cls('when', 'on', n);
  if (town && u >= 0 && !seen.z) { seen.z = 1; if (u < .5) { $('flash').animate([{ opacity: calm ? 0 : .55 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' }); Sound.boom(true); } }
  cls('now', 'on', town && u >= .15);
  // 영상이 바뀌는 순간 어둠을 지나갑니다.
  let d = 9; for (let i = 1; i <= LAST; i++) d = Math.min(d, Math.abs(T - legs[i].arrive), Math.abs(T - legs[i - 1].depart - (i === 1 ? LAUNCH : 0))); $('veil').style.opacity = calm && s.move ? 1 : clamp(1 - d / .4).toFixed(2) * .8;
  cls('route', 'on', run && T > START && !done); const fin = done && T > g.arrive + FIN; cls('end', 'on', fin); $('end').inert = !fin; cls('end', 'told', done && T > g.arrive + FIN + 3);
  if ((s.clip === 'ride') !== seen.r) { seen.r = s.clip === 'ride'; if (seen.r && k > 1) Sound.whoosh(); }
}
$('route').innerHTML = PLACES.slice(1, LAST).map((p, i) => `<button type="button" data-k="${i + 1}" aria-label="${p.name}">${p.name}</button>`).join('');
$('route').onclick = e => { const k = +e.target.dataset.k; if (k) seek(legs[k].arrive - .1); };
function seek(v) { T = v; stall = 0; seen.town = seen.sec = null; sounding = ''; Sound.hush(); }

/* ── 탑승 ── */
const tidy = () => $('who').value.trim(), plate = () => { $('plate').textContent = name || '새해역'; $('plate').style.fontSize = name.length > 9 ? 'calc(var(--cw)*.0125)' : name.length > 6 ? 'calc(var(--cw)*.0165)' : ''; };
// 이름은 적은 그대로 쓰고, 뒤에 오는 말만 맞춥니다.
// '모연택' → 모연택이 … 탑승하셨습니다 / '친구에게' → 친구에게 … 승차권이 도착했습니다 / '친구야', '민수!' → … 열차가 출발합니다
function words(v) {
  const core = v.replace(/[^\p{L}\p{N}]+$/u, '') || v, stop = /[!?.,~…]$/.test(v), c = core.at(-1), n = c.charCodeAt(0) - 0xac00, to = /(에게|한테|께)$/.test(core);
  const josa = (n >= 0 && n < 11172 ? n % 28 : /[0136-8b-df-hj-np-tv-xz]/i.test(c)) ? '이' : '가';
  const [tail, l1, l2] = to ? ['', '2027년 승차권이', '도착했습니다'] : /께서$/.test(core) ? ['', '2027년 열차에', '탑승하셨습니다'] : stop || /야$/.test(core) ? ['', '2027년 열차가', '출발합니다'] : [josa, '2027년 열차에', '탑승하셨습니다'];
  return { tail, l1, l2, to, call: v + (stop ? '' : ',') };
}
function ride(at = 0) { const w = words(name), br = () => document.createElement('br'); $('board').firstElementChild.replaceChildren(name + w.tail, br(), `${w.l1} ${w.l2}`); $('end').querySelector('h2').replaceChildren(w.call + ' ', br(), '2027년 새해가 밝았습니다'); /* 문장을 통째로 써서, 예전 화면이 기기에 남아 있어도 멈추지 않습니다. */ cls('board', 'long', name.length > 8); plate(); $('ticket').classList.add('go'); $('ticket').inert = true; seek(at); Sound.play(true); }
$('f').onsubmit = e => { e.preventDefault(); const v = tidy(); $('err').hidden = !!v; if (!v) return $('who').focus(); name = v; $('who').blur(); Sound.init(); unlock(); ride(jump); jump = 0; };
$('who').oninput = () => { $('err').hidden = $('sent').hidden = $('url').hidden = true; name = tidy(); plate(); };
$('again').onclick = () => { Sound.init(); unlock(); ride(); };
$('snd').onclick = () => { const on = Sound.toggle(); $('snd').textContent = on ? '소리 끄기' : '소리 켜기'; $('snd').setAttribute('aria-pressed', on); };

/* ── 보내기: 이름을 담은 링크. 받는 분은 이름이 적힌 승차권에서 탑승하기만 누르면 됩니다. ── */
const HOME = window.claude || location.protocol !== 'https:' ? 'https://claude.ai/artifact/HSut4dekiPpp2sevSucPwL' : location.origin + location.pathname; // 이 연하장의 주소
const pack = s => 'm-' + [...Array(s.length)].map((_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join(''); // 주소에는 영문과 숫자만 쓸 수 있어 글자 번호로 적습니다.
const address = v => `${HOME}#${pack(v)}`;
const unpack = h => /^#[nm]-([0-9a-f]{4}){1,13}(-s)?$/.test(h) ? h.slice(3).replace('-s', '').match(/.{4}/g).map(x => String.fromCharCode(parseInt(x, 16))).join('').trim() + (h[1] === 'n' ? '님' : '') : ''; // n-: '님'이 저절로 붙던 때 보낸 링크
$('send').onclick = async () => {
  const v = tidy(); $('err').hidden = !!v; if (!v) return $('who').focus();
  const url = address(v), say = s => { $('sent').textContent = s; $('sent').hidden = false; };
  try { await navigator.clipboard.writeText(`${words(v).to ? v : words(v).call} 2027년 새해 열차 승차권이 도착했습니다.\n${url}`); $('url').hidden = true; say(`보낼 링크를 복사했습니다. 메신저에 붙여 넣어 보내 주세요.`); }
  catch { $('url').value = url; $('url').hidden = false; $('url').select(); say('아래 링크를 길게 눌러 복사한 뒤 보내 주세요.'); }
};
let jump = 0;
function invited() { const v = unpack(location.hash); if (!v || T >= 0) return; $('who').value = v; name = tidy(); plate(); $('guest').textContent = name; $('guest').hidden = false; $('ticket').classList.add('guest'); if (/-s$/.test(location.hash)) { jump = legs[LAST].arrive + FIN; $('ride').textContent = '동영상 받으러 가기'; } /* -s: 카톡에서 저장하려고 넘어온 경우라 마지막 화면으로 바로 갑니다. */ /* 받는 분은 이름을 고칠 수 없고 탑승하기만 누릅니다. */ $('err').hidden = $('sent').hidden = $('url').hidden = true; }
addEventListener('hashchange', invited);

let last = 0; const loop = now => { const dt = Math.min(.4, (now - last) / 1000 || 0); last = now; frame(dt); if (!rec) requestAnimationFrame(loop); };
window.card = { words, josa: v => words(v).tail, address, BOARD, FIN, END, seek, legs, scene, pose, ride, clips, frame, hold: v => held = v, record: v => { rec = true; ride(v); t = v; }, get T() { return T; }, get name() { return name; } }; // save.js와 점검에서 씁니다.
plate(); stock(0); invited();
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ name: $('who').value, T }));
const boot = d => { if (d?.name) { $('who').value = d.name; name = tidy(); plate(); if (d.T >= 0) ride(d.T); } requestAnimationFrame(loop); };
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
