// ORTAK HATİM web sayfası. Uygulamadaki HatimService ile AYNI veriyi kullanır
// (Desktop\ezan_vakitleri\lib\data\services\hatim_service.dart). Alan adı ya da
// kural değişirse iki tarafı da değiştir. Kullanıcı metni hiçbir yerde HTML
// olarak basılmaz (yalnız textContent).
(() => {
  'use strict';
  const ANAHTAR = 'AIzaSyAP5MjxWYpXKGu7Lf7wvoMhqSXVwQxZrLY';
  const KOK = 'https://firestore.googleapis.com/v1/projects/ezan-vakitleri-app/databases/(default)/documents/hatimler/';
  const PLAY = 'https://play.google.com/store/apps/details?id=com.onursel.ezan_vakitleri';
  const APPLE = 'https://apps.apple.com/app/id6802690786';
  const kok = document.getElementById('kok'), pencere = document.getElementById('pencere'), onayKutu = document.getElementById('onay');

  const dil = (navigator.languages || [navigator.language || 'en']).map(d => d.slice(0, 2).toLowerCase()).map(d => d === 'in' ? 'id' : d).find(d => METIN[d]) || 'en';
  const M = METIN[dil];
  const m = (k, p = {}) => Object.entries(p).reduce((s, [a, b]) => s.split('{' + a + '}').join(b), M[k]);
  document.documentElement.lang = dil;
  document.documentElement.dir = ['ar', 'ur', 'fa'].includes(dil) ? 'rtl' : 'ltr';
  document.title = m('hatimTitle');

  const kod = (new URLSearchParams(location.search).get('k') || '').toUpperCase();
  const gecerli = /^[A-HJ-NP-Z2-9]{8}$/.test(kod);
  // Gizli sekmede localStorage kapalı olabilir: o zaman yalnız bu oturumda tutulur.
  const bellek = {};
  const depo = {
    al(k) { try { return localStorage.getItem(k); } catch { return bellek[k] ?? null; } },
    yaz(k, v) { bellek[k] = v; try { localStorage.setItem(k, v); } catch { } },
  };

  function el(ad, ozellik = {}, ...cocuk) {
    const e = document.createElement(ad);
    for (const [k, v] of Object.entries(ozellik)) k === 'tik' ? e.addEventListener('click', v) : k in e ? e[k] = v : e.setAttribute(k, v);
    e.append(...cocuk.filter(c => c != null));
    return e;
  }

  let jeton, jetonBitis = 0, uid, giris;
  async function istek(url, secenek = {}) {
    const k = new AbortController(), z = setTimeout(() => k.abort(), 15000);
    try { return await fetch(url, { ...secenek, signal: k.signal }); }
    catch { throw 'hatimErrNet'; } finally { clearTimeout(z); }
  }
  const kimlik = () => jeton && Date.now() < jetonBitis ? Promise.resolve() : giris ??= girisYap().finally(() => giris = null);
  async function girisYap() {
    const eski = depo.al('hatim_yenileme');
    const kaydet = (t, y, u, s) => { jeton = t; uid = u; jetonBitis = Date.now() + (s - 120) * 1000; depo.yaz('hatim_yenileme', y); };
    if (eski) {
      const r = await istek('https://securetoken.googleapis.com/v1/token?key=' + ANAHTAR, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: eski }) });
      if (r.ok) { const j = await r.json(); return kaydet(j.id_token, j.refresh_token, j.user_id, +j.expires_in); }
      if (!/USER_NOT_FOUND|INVALID_REFRESH_TOKEN|TOKEN_EXPIRED/.test(await r.text())) throw 'hatimErr';
    }
    const r = await istek('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + ANAHTAR, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"returnSecureToken":true}' });
    if (!r.ok) throw 'hatimErr';
    const j = await r.json(); kaydet(j.idToken, j.refreshToken, j.localId, +j.expiresIn);
  }
  async function belge(yol, secenek = {}, yazma) {
    await kimlik();
    const r = await istek(KOK + kod + yol, { ...secenek, headers: { authorization: 'Bearer ' + jeton, 'content-type': 'application/json' } });
    if (r.ok) return coz(await r.json());
    throw r.status === 404 ? 'hatimErrNone' : r.status === 403 ? (yazma ? 'hatimErrTaken' : 'hatimErrNone') : 'hatimErr';
  }
  function coz({ fields: f }) {
    const c = {};
    for (const [n, z] of Object.entries(f.cuzler.mapValue.fields || {})) { const x = z.mapValue.fields; c[n] = { ad: x.ad.stringValue, uid: x.uid.stringValue, ok: x.ok.booleanValue === true }; }
    return { ad: f.ad.stringValue, niyet: f.niyet.stringValue, sahipAd: f.sahipAd.stringValue, bitis: new Date(f.bitis.timestampValue), c };
  }
  const oku = () => belge('');
  const yaz = async (n, z) => { await kimlik(); return belge('?updateMask.fieldPaths=son&updateMask.fieldPaths=' + encodeURIComponent('cuzler.`' + n + '`') + '&currentDocument.exists=true',
    { method: 'PATCH', body: JSON.stringify({ fields: { son: { stringValue: '' + n }, cuzler: { mapValue: { fields: z ? { [n]: { mapValue: { fields: { ad: { stringValue: z.ad }, uid: { stringValue: uid }, ok: { booleanValue: z.ok } } } } } : {} } } } }) }, true); };

  let h, mesgul = false, surum = 0, onayZaman;
  function onay(metin, hata) {
    onayKutu.textContent = metin; onayKutu.className = 'acik' + (hata ? ' hata' : '');
    clearTimeout(onayZaman); onayZaman = setTimeout(() => onayKutu.className = '', 4000);
  }
  async function tazele(ilk) {
    const s = ++surum;
    try { const y = await oku(); if (s === surum) { h = y; ciz(); } }
    catch (e) { if (s !== surum) return; if (typeof e !== 'string') e = 'hatimErr'; if (e === 'hatimErrNone') h = null; if (!h) hataCiz(e); else if (ilk) onay(m(e), true); }
  }
  async function islem(is, basari) {
    if (mesgul) return; mesgul = true; const s = ++surum; ciz();
    try { const y = await is(); if (s === surum) h = y; onay(basari); }
    catch (e) { onay(m(typeof e === 'string' ? e : 'hatimErr'), true); if (e !== 'hatimErrNet') setTimeout(tazele, 0); }
    finally { mesgul = false; if (h) ciz(); }
  }

  const ust = () => el('div', { className: 'ust' }, el('img', { src: 'ikon.png', alt: '' }), m('hatimTitle'));
  function indir() {
    const android = /Android/i.test(navigator.userAgent), ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const k = el('div', { className: 'indir' }, el('p', {}, m('webGet')));
    if (android) k.append(el('a', { className: 'dugme dolu', href: `intent://selwareapps.com/hatim/?k=${gecerli ? kod : ''}#Intent;scheme=https;package=com.onursel.ezan_vakitleri;S.browser_fallback_url=${encodeURIComponent(PLAY)};end` }, m('webOpen')));
    if (!ios) k.append(el('a', { className: 'dugme', href: PLAY, rel: 'noopener' }, 'Google Play'));
    if (!android) k.append(el('a', { className: 'dugme', href: APPLE, rel: 'noopener' }, 'App Store'));
    return k;
  }
  const alt = () => el('footer', {}, el('a', { href: dil === 'tr' ? '/ezan-vakitleri/gizlilik/' : '/en/ezan-vakitleri/privacy/' }, m('webPrivacy')));
  function hataCiz(e) {
    kok.replaceChildren(ust(), el('div', { className: 'bekle' }, el('p', {}, m(e)), el('br'), el('button', { className: 'dolu', tik: () => { bekle(); tazele(true); } }, m('retry'))), indir(), alt());
  }
  const bekle = () => kok.replaceChildren(ust(), el('div', { className: 'bekle' }, '…'));

  function ciz() {
    const sayi = Object.values(h.c), okunan = sayi.filter(c => c.ok).length;
    // Yeniden çizimde klavye odağı kaybolmasın.
    const odak = document.activeElement?.dataset?.no;
    const kutu = (etiket, n) => el('div', {}, el('b', {}, '' + n), etiket);
    const izgara = el('div', { className: 'izgara' });
    for (let n = 1; n <= 30; n++) {
      const c = h.c[n], benim = c && c.uid === uid;
      const d = el('button', { className: 'cuz' + (c ? c.ok ? ' okundu' : ' alindi' : '') + (benim ? ' benim' : ''), disabled: mesgul, tik: () => dokun(n) },
        el('b', {}, n + (c?.ok ? ' ✓' : '')), el('span', {}, c ? c.ad : m('hatimFree')));
      d.dataset.no = n;
      d.setAttribute('aria-label', m('juzN', { n }) + ', ' + (c ? c.ad + ', ' + m(c.ok ? 'hatimRead' : 'hatimTaken') : m('hatimFree')));
      izgara.append(d);
    }
    kok.replaceChildren(ust(),
      ...(okunan === 30 ? [el('div', { className: 'bitti' }, el('b', {}, m('hatimFinished')), m('hatimDoneBody'))] : []),
      el('section', { className: 'ozet' }, el('h1', {}, h.ad), h.niyet ? el('p', {}, h.niyet) : null,
        el('div', { className: 'sayi' }, kutu(m('hatimFree'), 30 - sayi.length), kutu(m('hatimTaken'), sayi.length - okunan), kutu(m('hatimRead'), okunan)),
        el('p', {}, m('hatimBy', { ad: h.sahipAd })),
        el('p', {}, m('hatimEnds', { t: h.bitis.toLocaleDateString(dil === 'ar' || dil === 'fa' ? dil + '-u-ca-gregory' : dil, { day: 'numeric', month: 'long', year: 'numeric' }) }))),
      sayi.length < 30 ? el('p', { className: 'yonerge' }, m('webPick')) : null ?? '', izgara,
      el('p', { className: 'not' }, m('webDevice')), indir(), alt());
    if (odak) kok.querySelector(`[data-no="${odak}"]`)?.focus();
  }

  function ac(...icerik) { pencere.replaceChildren(...icerik); if (!pencere.open) pencere.showModal(); }
  const kapat = () => pencere.close();
  const iptal = () => el('button', { tik: kapat }, m('cancel'));
  function dokun(n) {
    const c = h.c[n];
    if (!c) {
      const g = el('input', { maxLength: 24, value: depo.al('hatim_ad') || '', autocomplete: 'given-name', id: 'ad' });
      const al = () => { const ad = g.value.trim(); if (!ad) return g.focus(); if (!depo.al('hatim_ad')) depo.yaz('hatim_ad', ad); kapat(); islem(() => yaz(n, { ad, ok: false }), m('hatimTook', { n })); };
      g.addEventListener('keydown', e => { if (e.key === 'Enter') al(); });
      return ac(el('h2', {}, m('hatimTakeTitle', { n })), el('label', { htmlFor: 'ad' }, m('hatimReader')), g, el('p', { className: 'not' }, m('hatimNameNote')), el('button', { className: 'dolu', tik: al }, m('hatimTakeTitle', { n })), iptal());
    }
    if (c.uid !== uid) return onay(m('hatimTakenBy', { n, ad: c.ad }));
    ac(el('h2', {}, m('hatimTakenBy', { n, ad: c.ad })),
      el('button', { className: 'dolu', tik: () => { kapat(); islem(() => yaz(n, { ad: c.ad, ok: !c.ok }), c.ok ? m('hatimTakenBy', { n, ad: c.ad }) : m('hatimMarked', { n })); } }, m(c.ok ? 'hatimUnmark' : 'hatimMark')),
      el('button', { tik: () => ac(el('h2', {}, m('hatimRelease')), el('p', {}, m('hatimReleaseAsk', { n, ad: c.ad })), el('button', { className: 'dolu', tik: () => { kapat(); islem(() => yaz(n, null), m('hatimReleased', { n })); } }, m('hatimRelease')), iptal()) }, m('hatimRelease')), iptal());
  }

  // iPhone: uygulama yüklüyse üstte Safari'nin kendi "Aç" şeridi çıkar.
  if (gecerli) document.head.append(el('meta', { name: 'apple-itunes-app', content: `app-id=6802690786, app-argument=https://selwareapps.com/hatim/?k=${kod}` }));
  if (!gecerli) return hataCiz('hatimErrNone');
  bekle(); tazele(true);
  setInterval(() => { if (!document.hidden && !mesgul && !pencere.open && h) tazele(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !mesgul && !pencere.open) tazele(); });
})();
