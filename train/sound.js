// 배경 소리는 Web Audio로 즉석에서 만들고, 아리랑과 도시 현장음은 media/*.mp3를 씁니다. (불꽃, 열차, 큰북)
const Sound = (() => {
  let ac, comp, out, rev, mg, noise, rumble, on = true, next = 0, beat = 0, playing = false;
  function init() {
    if (ac) { ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { navigator.audioSession.type = 'playback'; } catch {} // 아이폰 무음 스위치가 켜져 있어도 들리게
    ac = new A();
    comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = on ? .9 : 0; out.connect(comp);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 2.6, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const r = ir.getChannelData(c); for (let i = 0; i < r.length; i++) r[i] = (Math.random() * 2 - 1) * (1 - i / r.length) ** 3; }
    mg = ac.createGain(); mg.connect(out); rev = ac.createConvolver(); rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .35; rev.connect(rg); rg.connect(out);
    const n = ac.createBufferSource(); n.buffer = noise; n.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    rumble = ac.createGain(); rumble.gain.value = 0; n.connect(f); f.connect(rumble); rumble.connect(out); n.start();
    rumble.f = f;
  }
  const env = (t, a, peak, dec, to) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); g.connect(to || out); if (!to) g.connect(rev); return g; };
  function osc(type, f, t, dur, g) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(g); o.start(t); o.stop(t + dur); return o; }
  function hiss(t, dur, type, f, q, g) { const s = ac.createBufferSource(); s.buffer = noise; const b = ac.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q; s.connect(b); b.connect(g); s.start(t, Math.random()); s.stop(t + dur); return b; }
  const ok = () => ac && ac.state === 'running' && on;
  function boom(big) { if (!ok()) return; const t = ac.currentTime + Math.random() * .05, v = big ? .5 : .26;
    osc('sine', 110, t, .6, env(t, .004, v, .5)).frequency.exponentialRampToValueAtTime(36, t + .4);
    hiss(t, 1, 'lowpass', 1500, .6, env(t, .004, v * .8, .8)).frequency.exponentialRampToValueAtTime(180, t + .7);
    if (Math.random() < .45) for (let i = 0; i < 9; i++) { const u = t + .35 + Math.random() * .8; hiss(u, .04, 'highpass', 3500, 1, env(u, .002, .07, .03)); } }
  function tick(last) { if (!ok()) return; const t = ac.currentTime; osc('triangle', last ? 1250 : 880, t, .14, env(t, .002, .4, .12)); }
  // 카운트다운 큰북
  function count(n) { if (!ok()) return; const t = ac.currentTime; osc('sine', 120, t, .9, env(t, .004, .85, .7)).frequency.exponentialRampToValueAtTime(48, t + .25); hiss(t, .08, 'lowpass', 900, 1, env(t, .002, .5, .06)); osc('triangle', n === 1 ? 660 : 440, t, .3, env(t, .004, .12, .25)); }
  // 영상의 현장음: 미리 받아 두었다가 영상과 같은 시각부터 재생합니다.
  const raw = {}, buf = {}; let src = null, sg = null;
  const load = id => raw[id] || (raw[id] = fetch(`media/${id}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).catch(() => null));
  async function clip(id, at, v = 1, fade) { hush(fade); if (!ac) return; const me = clip.now = {}, t0 = ac.currentTime; if (!buf[id]) { const b = await load(id); if (!b) return; try { buf[id] = await ac.decodeAudioData(b.slice(0)); } catch { return; } } if (clip.now !== me) return;
    const t = ac.currentTime, from = at + t - t0; if (from >= buf[id].duration) return; src = ac.createBufferSource(); src.buffer = buf[id]; sg = ac.createGain(); sg.gain.setValueAtTime(.0001, t); sg.gain.linearRampToValueAtTime(v, t + .06); src.connect(sg); sg.connect(out); src.start(t, from); }
  function hush(fade = .18) { clip.now = null; if (!src) return; const t = ac.currentTime; sg.gain.cancelScheduledValues(t); sg.gain.setTargetAtTime(0, t, fade); src.stop(t + fade * 5); src = null; }
  function whoosh() { if (!ok()) return; const t = ac.currentTime; const b = hiss(t, 1.8, 'bandpass', 250, 1.2, env(t, .7, .3, 1)); b.frequency.exponentialRampToValueAtTime(1700, t + .8); b.frequency.exponentialRampToValueAtTime(300, t + 1.7); }
  function speed(v) { if (!ac) return; const t = ac.currentTime; rumble.gain.setTargetAtTime(Math.min(.34, v * .3), t, .12); rumble.f.frequency.setTargetAtTime(160 + v * 700, t, .12); }
  // 본조아리랑 연주(가야금·대금·해금·장구)를 되풀이해 틉니다. mg로 장면마다 크기를 조절합니다.
  let song = null; load('arirang');
  async function music(level = 1) { if (!playing || !ac) return; mg.gain.setTargetAtTime(level * .8, ac.currentTime, .5);
    if (song) return; const me = song = { stop() {} }; const b = await load('arirang'); if (!b) return;
    if (!buf.arirang) { try { buf.arirang = await ac.decodeAudioData(b.slice(0)); } catch { return; } }
    if (song !== me || !playing) return; const n = song = ac.createBufferSource(); n.buffer = buf.arirang; n.loop = true; n.connect(mg); n.start(); }
  function play(v) { playing = v; if (song) { song.stop(); song = null; } if (!v && ac) speed(0); }
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); }); // 화면을 끄면 소리도 멈춤
  return { get node() { return { ac, comp }; }, init, load, clip, hush, drum: count, boom, tick, whoosh, speed, music, play,
    toggle() { on = !on; if (out) out.gain.setTargetAtTime(on ? .9 : 0, ac.currentTime, .05); return on; } };
})();
