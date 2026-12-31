// 동영상으로 받기: 미리 만든 media/card.mp4(이름 자리만 비운 전체 여정)에 이름을 얹어 새 MP4를 만듭니다.
// 모든 일은 보는 사람의 기기 안에서 일어나고, 이름은 어디로도 보내지 않습니다.
{
const $ = id => document.getElementById(id), b = $('save');
const LIB = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.6/dist/bundles/mediabunny.min.mjs';
const W = 360, H = 640, SCALE = 2, FPS = 24, CW = Math.max(W, H * .93); // card.mp4를 찍을 때의 화면 크기
const ease = t => (t = Math.max(0, Math.min(1, t)), 1 - (1 - t) ** 2.4);
const MYUNG = '"Song Myung","Gowun Batang",AppleMyungjo,Batang,serif', BRUSH = '"East Sea Dokdo","Nanum Brush Script",cursive';

/* ── 이름이 들어가는 세 곳 ── */
function line(c, parts, x, y, font, max, rim = 0) { // [글자, 색] 조각들을 가운데 정렬. 길면 줄여서 맞춥니다.
  c.font = font; c.textAlign = 'left'; const w = parts.reduce((s, p) => s + c.measureText(p[0]).width, 0), k = Math.min(1, max / w), m = c.measureText('가');
  c.save(); c.translate(x, y); c.scale(k, k); let at = -w / 2; const base = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
  if (rim) { c.strokeStyle = '#fff'; c.lineWidth = rim * 2; c.lineJoin = 'round'; c.strokeText(parts.map(p => p[0]).join(''), at, base); }
  for (const [s, color] of parts) { c.fillStyle = color; c.fillText(s, at, base); at += c.measureText(s).width; } c.restore();
}
function plate(c, T, name) {
  const p = card.pose(T, card.scene(T).move), size = name.length > 9 ? .0125 : name.length > 6 ? .0165 : .025;
  c.save(); c.translate(W / 2 + p.sx, H * .78 + p.sy); c.rotate(p.roll * Math.PI / 180);
  line(c, [[name, '#f2c14e']], CW * .002, CW * .053, `400 ${CW * size}px ${MYUNG}`, CW * .17); c.restore();
}
function board(c, T, name) {
  const [on, off] = card.BOARD, a = T < (on + off) / 2 ? ease((T - on) / .45) : 1 - ease((T - off) / .45); if (a <= 0) return;
  const say = card.words(name), f = name.length > 8 ? 23 : 30, h = f * 1.25, x = 20, y = 96 + (1 - a) * 16, w = W - 40, tall = 20 + f + h * 3;
  c.save(); c.globalAlpha = a; c.shadowColor = '#000a'; c.shadowBlur = 50; c.shadowOffsetY = 48; c.fillStyle = '#f2c14e'; c.fillRect(x - 3, y - 3, w + 6, tall + 6); c.shadowColor = 'transparent';
  c.fillStyle = '#8e1b12'; c.fillRect(x, y, w, tall); c.fillStyle = '#f4e8cd'; c.fillRect(x, y + 10, w, tall - 20);
  [[[name + say.tail, '#1d1512']], [[say.l1, '#1d1512']], [[say.l2, '#1d1512']]].forEach((p, i) => line(c, p, W / 2, y + 10 + f / 2 + h * (i + .5), `400 ${f}px ${MYUNG}`, w - f * 1.6)); c.restore();
}
function finale(c, T, name) {
  const a = ease((T - card.legs.at(-1).arrive - card.FIN) / 1.4); if (a <= 0) return; const f = W * .114, y = 66 + (1 - a) * 20;
  c.save(); c.globalAlpha = a; line(c, [[card.words(name).call, '#000']], W / 2, y + f / 2, `400 ${f}px ${BRUSH}`, W - 40, f * .075); line(c, [['2027년 새해가 밝았습니다', '#000']], W / 2, y + f * 1.5, `400 ${f}px ${BRUSH}`, W - 40, f * .075); c.restore();
}
function paint(c, T, name) { c.setTransform(SCALE, 0, 0, SCALE, 0, 0); plate(c, T, name); board(c, T, name); finale(c, T, name); c.setTransform(1, 0, 0, 1, 0, 0); }

/* ── 만들기 ── */
async function make(name, tell) {
  const get = async () => { const r = await fetch('media/card.mp4?v=5343f177'); if (!r.ok) throw Error('card.mp4 ' + r.status); return r.blob(); };
  const text = name + '이가,2027년 승차권이 도착했습니다 열차가 출발합니다 열차에 탑승하셨습니다 새해가 밝았습니다';
  const [M, base] = await Promise.all([import(LIB), get(), document.fonts.load(`400 30px "Song Myung"`, text), document.fonts.load(`400 40px "East Sea Dokdo"`, text)]);
  const input = new M.Input({ source: new M.BlobSource(base), formats: [M.MP4] }), vt = await input.getPrimaryVideoTrack(), at = await input.getPrimaryAudioTrack(), total = await vt.computeDuration();
  const cv = document.createElement('canvas'); cv.width = W * SCALE; cv.height = H * SCALE; const c = cv.getContext('2d', { alpha: false });
  const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
  const video = new M.CanvasSource(cv, { codec: 'avc', bitrate: 3e6, keyFrameInterval: 2 }), audio = new M.EncodedAudioPacketSource('aac');
  out.addVideoTrack(video, { frameRate: FPS }); out.addAudioTrack(audio); await out.start();
  // 소리는 모두에게 같으므로 다시 압축하지 않고 그대로 옮깁니다.
  const sound = (async () => { const meta = { decoderConfig: await at.getDecoderConfig() }; for await (const p of new M.EncodedPacketSink(at).packets()) await audio.add(p, meta); audio.close(); })();
  sound.catch(() => {});
  for await (const s of new M.VideoSampleSink(vt).samples()) { const T = Math.max(0, s.timestamp); s.draw(c, 0, 0, cv.width, cv.height); s.close(); paint(c, T, name); await video.add(T, 1 / FPS); tell(T / total); }
  video.close(); await sound; await out.finalize(); return new Blob([out.target.buffer], { type: 'video/mp4' });
}

/* ── 단추 ── */
let saver = null, done = null, busy = false;
const label = s => { b.textContent = s; };
const tip = s => { $('where').textContent = s; $('where').hidden = !s; };
const WHERE = () => IOS ? '공유 창이 뜨면 ‘비디오 저장’을 누르세요. 뜨지 않으면 ‘파일’ 앱의 다운로드 폴더에 있습니다.' : /Android/.test(navigator.userAgent) ? '‘내 파일’ 앱의 다운로드 폴더에 있습니다.' : '컴퓨터의 다운로드 폴더에 있습니다.';
// 클로드 밖(일반 웹 주소)에서 저장하기: 아이폰은 공유 창, 나머지는 다운로드. 카톡 안에서는 파일 저장이 막혀 있어 바깥 브라우저로 넘깁니다.
const UA = navigator.userAgent, KAKAO = /KAKAOTALK/i.test(UA), INAPP = /NAVER|Instagram|FBAN|FBAV|Line\/|; wv\)/i.test(UA), IOS = /iPhone|iPad/.test(UA) || (/Mac/.test(UA) && navigator.maxTouchPoints > 1);
const web = async (blob, name) => {
  const file = new File([blob], name, { type: 'video/mp4' });
  if (IOS && navigator.canShare?.({ files: [file] })) { try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') throw { code: 'declined' }; } }
  if (INAPP) throw { code: 'inapp' };
  link(blob, name);
};
const link = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
async function save() {
  try { await saver(done.blob, `2027 새해 열차 - ${done.name.replace(/[\\/:*?"<>|]/g, '')}.mp4`); label('다시 저장하기'); tip(WHERE()); }
  catch (e) { label('동영상 저장하기'); tip(e?.code === 'declined' ? '저장을 취소했습니다. 다시 누르면 저장할 수 있습니다.' : '이 화면에서는 저장되지 않습니다. 사파리나 크롬에서 열어 주세요.'); }
}
b.onclick = async () => {
  const name = card.name; if (busy) return;
  if (KAKAO && !window.claude) { tip('카카오톡 안에서는 저장할 수 없어 사파리나 크롬으로 엽니다. 열리지 않으면 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.'); location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(card.address(name) + '-s'); return; }
  if (!saver) { busy = true; tip('잠시만 기다려 주세요.'); await Promise.race([ready, new Promise(r => setTimeout(r, 8000))]); busy = false; tip(saver ? '' : NO); if (!saver) return; }
  if (done?.name === name) return save();
  busy = b.disabled = true; done = null; tip(''); let lock, p = -1; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
  label('동영상 만드는 중');
  try { const blob = await make(name, v => { const n = Math.floor(v * 100); if (n !== p) { p = n; label(`동영상 만드는 중 ${n}%`); } }); done = { name, blob }; label('동영상 저장하기'); }
  catch (e) { console.error(e); label('다시 만들기'); }
  busy = b.disabled = false; lock?.release?.().catch(() => {});
};
const NO = !window.VideoEncoder || !window.VideoDecoder ? '이 기기에서는 동영상을 만들 수 없습니다. 최신 크롬이나 사파리에서 열어 주세요.' : '이 화면에서는 저장할 수 없습니다. 이 연하장을 만든 클로드 계정으로 로그인한 사파리나 크롬에서 열면 저장됩니다.';
window.card.make = make; // 점검용
// 저장은 클로드에 로그인한 화면에서만 됩니다. 만든 분에게는 단추를 늘 보여 주고 안 되면 까닭을 알려 주며, 이름 링크로 온 분에게는 될 때만 보여 줍니다.
b.hidden = $('ticket').classList.contains('guest');
const ready = (async () => {
  if (KAKAO && !window.claude) { b.hidden = false; return; }
  if (!window.VideoEncoder || !window.VideoDecoder) return;
  if (window.claude?.use) { const d = await window.claude.use('downloads'); if (d) saver = (blob, filename) => d.save({ filename, data: blob }); } else saver = web;
  if (saver) b.hidden = false;
})();
}
