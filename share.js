// 人に渡す版だけで読み込む。data.js・note.js の後、app.js の前。
// 1) 男性・女性の言い方を切り替える　2) 端末の声とオフラインの準備を見る　3)「使い方」のページ
(() => {
const D = globalThis.DATA, { W, S, PH, GR } = D, store = globalThis.localStorage;
const get = k => { try { return store?.getItem(k); } catch { return null; } }, put = (k, v) => { try { store?.setItem(k, v); } catch {} };
const ME = 'thai-kaiwa-me', SETUP = 'thai-kaiwa-setup', OFF = 'thai-kaiwa-offline';
const me = globalThis.THAI_ME || get(ME) || 'm', chosen = !!get(ME);

/* ---------- 教材：例の名前と、男女の言い方 ---------- */
const add = (th, k, ja, note = '') => { W[th] = { th, k, ja, note }; D.D[th] = k; };
delete W['ยูกิ']; delete D.D['ยูกิ'];
add('ยูกิ', 'ユー0・キ1', 'ユキ（名前の例）', '声に出すときは、自分の名前に言いかえる');
const Q = ['ไหม', 'อะไร', 'ที่ไหน', 'ไหน', 'เท่าไร', 'กี่', 'หรือ', 'หรือยัง', 'ใคร', 'เมื่อไร'];
// 女性の言い方：ครับ → 言い切りは ค่ะ、質問・นะ の後・呼びかけは คะ。ผม → ฉัน
const she = t => t.split('| |').map(p => { const a = p.split('|'), ask = a.some(w => Q.includes(w)); return a.map((w, i) => w === 'ผม' ? 'ฉัน' : w !== 'ครับ' ? w : ask || ['นะ', 'น้อง', 'พี่'].includes(a[i - 1]) ? 'คะ' : 'ค่ะ').join('|'); }).join('| |');
const sheText = s => s.replace(/(นะ|น้อง|พี่)ครับ/g, '$1คะ').replace(/ครับ/g, 'ค่ะ').replace(/ผม/g, 'ฉัน');
const nameT = t => t.split('|').map(w => w === 'ยูกิ' ? 'ยูกิ' : w).join('|'), nameJ = s => s.replace('ユキ', 'ユキ');
const f = me === 'f', line = t => f ? she(nameT(t)) : nameT(t);
if (f) add('ฉัน', 'チャン4', 'わたし（女性）', 'あらたまった場では ดิฉัน とも言う');
if (f) D.D['ดิฉัน'] = 'ディ1・チャン4';
S.forEach(s => {
  s.words = s.words.flatMap(w => w === 'ยูกิ' ? ['ยูกิ'] : w === 'ผม' && f ? ['ฉัน', 'ผม'] : [w]);
  s.lines = s.lines.map(([w, t, ja]) => [w, w === 'm' ? line(t) : t, nameJ(ja)]);
  s.pat.items = s.pat.items.map(([t, ja]) => [line(t), nameJ(ja)]);
  if (f) { s.key = sheText(s.key); s.pat.name = sheText(s.pat.name); s.pat.tip = sheText(s.pat.tip); s.rule = s.rule.map(sheText); }
});
PH.forEach(g => g[1].forEach(p => { p[0] = line(p[0]); }));
if (f) GR.forEach(g => { g[1] = sheText(g[1]); g[2].forEach(p => { p[0] = line(p[0]); }); });
if (typeof document === 'undefined') return;

/* ---------- 端末の声 ---------- */
const ss = window.speechSynthesis, th = () => (ss?.getVoices() || []).filter(v => /^th/i.test(v.lang));
const best = () => { const a = th(), score = v => (v.localService ? 4 : 0) + (/premium|enhanced|プレミアム|拡張/i.test(v.name) ? 2 : 0) + (/kanya|narisa/i.test(v.name) ? 1 : 0); return a.sort((x, y) => score(y) - score(x))[0] || null; };
const voiceState = () => !ss ? 'none' : best() ? (best().localService ? 'local' : 'net') : ss.getVoices().length ? 'missing' : 'unknown';
// 低い声・高い声で、相手と自分を聞き分けられるようにする
const pitch = v => ({ f: 1.05, f2: .85, m: f ? 1.25 : .7, m2: .55 })[v] || 1;
// iPhone は、最初に指で触れたときに声を出す許可が決まる
let primed = false, quiet = 0; const prime = () => { if (primed || !ss) return; primed = true; if (ss.speaking || ss.pending) return; // この操作で声が出ているなら、準備はいらない
  const u = new SpeechSynthesisUtterance(' '), done = () => { quiet = 0; }; u.volume = 0; u.lang = 'th-TH'; if (best()) u.voice = best(); u.onend = u.onerror = done; quiet = performance.now(); ss.speak(u); };
const priming = () => quiet > 0 && performance.now() - quiet < 800; // 準備中の無音を打ち消すと、次の声まで消える
addEventListener('click', prime, { once: true }); // ボタンの処理が終わった後に動く
let toast; const warn = () => { if (toast || location.hash === '#guide') return; toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); toast.innerHTML = '<span>この端末に、タイ語の声が見つかりません。文字とルビだけで進められます。</span><a href="#guide">声の入れ方</a><button aria-label="閉じる">×</button>'; document.body.append(toast); $('button', toast).onclick = $('a', toast).onclick = () => toast.remove(); };

/* ---------- オフラインの準備 ---------- */
const $ = (s, r = document) => r.querySelector(s), VER = document.documentElement.dataset.ver;
const off = { state: !('serviceWorker' in navigator) || !isSecureContext ? 'no' : get(OFF) === VER ? 'ok' : 'wait' }, seen = new Set(), tell = () => seen.forEach(fn => fn());
// 教材とアプリに出てくる文字の書体を全部読み込んで、端末に残す
async function fonts() {
  performance.setResourceTimingBufferSize?.(900);
  const src = (await Promise.all(['index.html', 'app.js', 'data.js', 'note.js', 'share.js'].map(u => fetch(u).then(r => r.text())))).join(''), all = [...new Set(src)], jp = all.filter(c => c > ' ' && !/[฀-๿]/.test(c)).join(''), thai = all.filter(c => /[฀-๿]/.test(c)).join('');
  await Promise.all([...[500, 700, 900].map(w => document.fonts.load(`${w} 16px "Zen Kaku Gothic New"`, jp)), ...[400, 600].map(w => document.fonts.load(`${w} 16px "Noto Sans Thai Looped"`, thai + '0Aa ')), document.fonts.load('500 16px "Kanit"', thai + '0Aa ')]);
  const c = await caches.open('thai-kaiwa-fonts'), urls = [...new Set(performance.getEntriesByType('resource').map(r => r.name).filter(u => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)))];
  await Promise.all(urls.map(async u => { if (!await c.match(u)) await c.add(u); }));
}
async function ready() {
  if (off.state === 'no') return;
  try {
    await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    if (off.state !== 'ok') { await fonts().catch(e => console.warn('fonts', e)); put(OFF, VER); off.state = 'ok'; tell(); }
    navigator.storage?.persist?.().catch(() => {});
  } catch (e) { console.warn('sw', e); off.state = navigator.onLine ? 'ng' : off.state; tell(); }
}
addEventListener('load', () => setTimeout(ready, 600));
let ask = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; tell(); }); addEventListener('appinstalled', () => { ask = null; tell(); });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/* ---------- 画面 ---------- */
const ua = navigator.userAgent, OS = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'and' : /Mac/.test(ua) ? 'mac' : 'win';
const inApp = /\bLine\/|FBAN|FBAV|Instagram|; wv\)/i.test(ua);
const url = () => location.origin + location.pathname + '?openExternalBrowser=1';
const setMe = v => { put(ME, v); location.reload(); };
const meBtns = ruby => `<div class="me2">${[['m', '男性の言い方', 'ครับ'], ['f', '女性の言い方', 'ค่ะ']].map(([v, j, t]) => `<button data-me="${v}" aria-pressed="${chosen && me === v}">${ruby(t)}<b>${j}</b></button>`).join('')}</div>`;
const bindMe = () => document.querySelectorAll('[data-me]').forEach(b => b.onclick = () => setMe(b.dataset.me));
// ホームの上に出す、最初の準備（2つ終わると消える）
const setup = ruby => get(SETUP) ? '' : `<section class="setup"><div>${chosen ? `<h2>声が出るか、確かめてください</h2><p>「サワッディー」と聞こえたら準備完了です。</p><div class="row"><button class="go" id="sv" data-say="สวัสดี" data-v="f">声を出す</button><button class="btn2" id="sy">聞こえた</button><a class="btn2" href="#guide">聞こえない</a></div>` : `<h2>はじめに、あなたの言い方を選んでください</h2><p>タイ語は、文の最後につける言葉が話す人の性別で変わります。あとで「使い方」から変えられます。</p>${meBtns(ruby)}`}</div></section>`;
const bindSetup = () => { bindMe(); const y = $('#sy'); if (y) y.onclick = () => { put(SETUP, 1); $('.setup').remove(); }; };
const VO = { ios: '設定 → アクセシビリティ → 読み上げコンテンツ（機種により「読み上げと音声」）→ 声 → タイ語', and: '設定 → ユーザー補助 → テキスト読み上げ → 使っている音声エンジンの設定 → 音声データをインストール → タイ語', mac: 'システム設定 → アクセシビリティ → 読み上げコンテンツ → システムの声 → 声を管理 → タイ語', win: '設定 → 時刻と言語 → 音声認識（音声）→ 音声を追加 → タイ語。入れたあと、ブラウザを開き直します' };
const IN = { ios: 'Safari で開き、共有ボタン（四角から上向きの矢印）→「ホーム画面に追加」', and: 'Chrome で開き、右上の「⋮」→「ホーム画面に追加」または「アプリをインストール」', mac: 'Safari は「ファイル → Dockに追加」、Chrome はアドレス欄の右の「インストール」', win: 'Chrome か Edge で開き、アドレス欄の右の「インストール」' };
function guide({ app, ruby, esc, out, put: restore }) {
  const draw = () => {
    if (location.hash !== '#guide') return seen.delete(draw);
    const v = voiceState(), o = off.state;
    const V = { local: ['ok', 'タイ語の声が入っています', 'この声は端末の中にあるので、電波がなくても鳴ります。'], net: ['mid', 'タイ語の声は、通信が必要なものだけです', '電波がある所では鳴ります。オフラインでも使うには、下の手順で端末に声を入れてください。'], missing: ['ng', 'タイ語の声が、まだ入っていません', '下の手順で入れると鳴るようになります。声がなくても、文字とルビで進められます。'], unknown: ['mid', '声の有無を、まだ確かめられません', '「声を出す」を押して、聞こえるか確かめてください。'], none: ['ng', 'このブラウザでは声を出せません', 'Safari か Chrome で開き直してください。'] }[v];
    const O = { ok: ['ok', 'オフラインの準備ができています', 'この端末では、電波がなくても全部の場面を使えます。'], wait: ['mid', 'オフラインの準備をしています', 'このまま少しお待ちください。通信できる場所で1回だけ必要です。'], ng: ['ng', 'オフラインの準備ができませんでした', '通信できる場所で、ページを開き直してください。'], no: ['ng', 'このブラウザではオフラインで使えません', 'Safari か Chrome で、ふつうに（プライベートモードでなく）開いてください。'] }[o];
    const st = a => `<p class="st ${a[0]}"><b>${a[1]}</b><span>${a[2]}</span></p>`;
    app.innerHTML = `<div class="wrap guide"><h1 style="font-size:32px">使い方</h1>${inApp ? '<div class="note"><b>LINEなどのアプリの中で開いています。</b>声が出なかったり、記録が残らなかったりします。メニューから「Safariで開く」または「ブラウザで開く」を選んでください。</div>' : ''}
    <h2 class="sec">あなたの言い方</h2><p class="lead">会話の「わたし」のセリフと、手帳のひと言が切り替わります。覚えた記録はそのまま残ります。</p>${meBtns(ruby)}
    <h2 class="sec">声</h2>${st(V)}<div class="row"><button class="btn2" data-say="สวัสดี" data-v="f">声を出す</button></div><p>声は、お使いの端末の読み上げ機能で出します。聞こえないときは、音量とマナーモードも確かめてください。</p>${v === 'local' ? '' : `<p><b>タイ語の声の入れ方</b><br>${VO[OS]}</p>`}
    <h2 class="sec">電波がない所で使う</h2>${st(O)}${installed() ? '<p>ホーム画面のアプリとして開いています。</p>' : `<p><b>ホーム画面に置く（おすすめ）</b><br>${IN[OS]}</p>${ask ? '<div class="row"><button class="go" id="ins">ホーム画面に追加する</button></div>' : ''}${OS === 'ios' ? '<p>iPhone では、Safari とホーム画面のアプリで記録が別々になります。先にホーム画面へ追加し、そのアイコンから一度開いてから始めてください。Safari のまま使うと、7日ほど使わない間に記録が消えることがあります。</p>' : OS === 'mac' ? '<p>Mac の Safari では、7日ほど使わないと記録が消えることがあります。Dock に追加したアプリでは消えにくくなりますが、記録は空の状態から始まります。先に下の「記録を保存する」で保存し、Dock のアプリで「保存した記録を読み込む」を押してください。</p>' : ''}`}
    <h2 class="sec">記録</h2><p>覚えた言葉と進み具合は、この端末の中だけに残ります。ほかの人からは見えず、作った人にも届きません。機種を変えたり、ブラウザのデータを消したりすると、記録も消えます。その前に記録を保存しておくと、あとで読み込めます。</p><div class="row"><button class="btn2" id="exp">記録を保存する</button><button class="btn2" id="imp">保存した記録を読み込む</button><input type="file" id="fil" accept=".json,application/json" hidden><span id="rcm" role="status"></span></div>
    <h2 class="sec">友だちに教える</h2><p>下のリンクを送るだけで使えます。登録もログインもいりません。記録は人ごとに別々です。</p><p class="url">${esc(url())}</p><div class="row"><button class="go" id="shr">${navigator.share ? 'リンクを送る' : 'リンクをコピー'}</button><span id="shm" role="status"></span></div></div>`;
    bindMe(); const i = $('#ins'); if (i) i.onclick = async () => { const a = ask; ask = null; a.prompt(); await a.userChoice; draw(); };
    $('#exp').onclick = () => { const a = document.createElement('a'), d = new Date(), z = n => String(n).padStart(2, '0'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'thai-kaiwa', v: 1, p: out() })], { type: 'application/json' })); a.download = `thai-kaiwa-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
    $('#imp').onclick = () => $('#fil').click();
    $('#fil').onchange = async e => { const f = e.target.files[0], m = $('#rcm'); if (!f) return; try { if (f.size > 2e6) throw Error('大きすぎる'); restore(JSON.parse(await f.text())); m.textContent = '記録を読み込みました'; } catch { m.textContent = '読み込めませんでした。このアプリで保存したファイルを選んでください'; } e.target.value = ''; };
    $('#shr').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'マリと話すタイ語', text: '会話しながらタイ文字も読めるようになるアプリ', url: url() }); else { await navigator.clipboard.writeText(url()); $('#shm').textContent = 'コピーしました'; } } catch (e) { if (e.name !== 'AbortError') $('#shm').textContent = '上のリンクを長押ししてコピーしてください'; } };
  };
  seen.add(draw); draw();
}
ss?.addEventListener?.('voiceschanged', tell);
window.SHARE = { me, best, priming, pitch, warn, voiceState, guide, setup, bindSetup,
  src: '言葉と言い回しは、タイ語の学習動画2本（<a href="https://youtu.be/JtZsCaz05WA" target="_blank" rel="noopener">タイトレ「超初心者向けタイ語フレーズ100選」</a>、<a href="https://youtu.be/Yn3XbR8JFec" target="_blank" rel="noopener">ゆみかさん「基本動詞トップ25選」</a>）と、旅行会話の本2冊の場面と語彙を参考に、会話に組み直しました。登場人物と会話は創作です。個人が作った学習用のアプリで、動画や本の制作者とは関係ありません。声は端末の読み上げ音声なので、慣れてきたら動画で本物の発音も聞いてください。' };
})();
