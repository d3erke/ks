/* olcum.js mantık testi — bağımlılıksız (node:test + vm, sahte belge).
 * Çalıştırma: node --test test/
 * olcum.js dosyası DEĞİŞTİRİLMEZ: kaynak okunur, yer tutucu kimlik yalnız bellekte sahte kimlikle değiştirilir. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const KOK = path.join(__dirname, '..');
const KAYNAK = fs.readFileSync(path.join(KOK, 'olcum.js'), 'utf8');
const YER_TUTUCU = "var GA_KIMLIK = 'G-XXXXXXXXXX';";
const KIMLIK_SATIRI = /var GA_KIMLIK = '[^']*';/;
const SAHTE = 'G-TEST123456';
const ANAHTAR = 'cerez-tercihi';
const METIN = 'Ziyaret sayısını ölçmek için Google Analytics çerezi kullanmak istiyoruz. Kabul etmezseniz site aynı şekilde çalışır.';

/* ---------------- sahte DOM ---------------- */
class Dugum {
  constructor(belge, ad) {
    this.ownerDocument = belge; this.tagName = ad.toUpperCase(); this.nodeType = 1;
    this.ozellik = new Map(); this.children = []; this.parentNode = null;
    this._metin = ''; this.dinleyici = {}; this.style = {}; this.className = ''; this.id = '';
  }
  setAttribute(k, v) { if (k === 'class') this.className = String(v); else if (k === 'id') this.id = String(v); else this.ozellik.set(k, String(v)); }
  getAttribute(k) { if (k === 'class') return this.className || null; if (k === 'id') return this.id || null; return this.ozellik.has(k) ? this.ozellik.get(k) : null; }
  hasAttribute(k) { return this.getAttribute(k) !== null; }
  removeAttribute(k) { if (k === 'class') this.className = ''; else if (k === 'id') this.id = ''; else this.ozellik.delete(k); }
  get hidden() { return this.ozellik.has('hidden'); }
  set hidden(v) { if (v) this.ozellik.set('hidden', ''); else this.ozellik.delete('hidden'); }
  get firstChild() { return this.children[0] || null; }
  get firstElementChild() { return this.children.find((c) => c.nodeType === 1) || null; }
  appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; this.children.push(c); return c; }
  insertBefore(c, ref) {
    if (!ref) return this.appendChild(c);
    if (c.parentNode) c.parentNode.removeChild(c);
    const i = this.children.indexOf(ref); if (i < 0) throw new Error('insertBefore: ref çocuk değil');
    c.parentNode = this; this.children.splice(i, 0, c); return c;
  }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; return c; }
  contains(d) { for (let x = d; x; x = x.parentNode) if (x === this) return true; return false; }
  get textContent() { return this._metin + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.children = []; this._metin = String(v); }
  addEventListener(t, f) { (this.dinleyici[t] = this.dinleyici[t] || []).push(f); }
  removeEventListener(t, f) { this.dinleyici[t] = (this.dinleyici[t] || []).filter((g) => g !== f); }
  focus() { this.ownerDocument.activeElement = this; }
  click() { return olayGonder(this, 'click', {}); }
}
function olayGonder(hedef, tur, ek) {
  const olay = Object.assign({ type: tur, target: hedef, defaultPrevented: false, durdu: false }, ek);
  olay.preventDefault = () => { olay.defaultPrevented = true; };
  olay.stopPropagation = () => { olay.durdu = true; };
  for (let x = hedef; x && !olay.durdu; x = x.parentNode) {
    olay.currentTarget = x;
    for (const f of (x.dinleyici && x.dinleyici[tur]) || []) f.call(x, olay);
  }
  return olay;
}
function tumu(kok) { const s = []; (function gez(d) { for (const c of d.children || []) { if (c.nodeType === 1) { s.push(c); gez(c); } } })(kok); return s; }

/* alan adı bilen çerez kavanozu (RFC 6265'in bize gereken kadarı) */
function kavanozYap(host, tohum) {
  const kayitlar = new Map(); // ad|alan|yol → {ad, deger, alan, yalnizHost}
  const yazmalar = [];
  function yaz(satir) {
    yazmalar.push(satir);
    const [ilk, ...ozler] = satir.split(';').map((s) => s.trim());
    const esit = ilk.indexOf('=');
    const ad = ilk.slice(0, esit), deger = ilk.slice(esit + 1);
    let alan = null, yol = '/', sona = null, maxAge = null;
    for (const o of ozler) {
      const [k, v = ''] = o.split('=');
      const kk = k.toLowerCase();
      if (kk === 'domain') alan = v.replace(/^\./, '').toLowerCase();
      else if (kk === 'path') yol = v;
      else if (kk === 'expires') sona = Date.parse(v);
      else if (kk === 'max-age') maxAge = Number(v);
    }
    if (alan !== null && !(host === alan || host.endsWith('.' + alan))) return; // tarayıcı reddeder
    const yalnizHost = alan === null;
    const a = yalnizHost ? host : alan;
    const anahtar = ad + '|' + a + '|' + yol;
    if ((sona !== null && sona < Date.now()) || (maxAge !== null && maxAge <= 0)) { kayitlar.delete(anahtar); return; }
    kayitlar.set(anahtar, { ad, deger, alan: a, yalnizHost, yol });
  }
  function oku() {
    return [...kayitlar.values()]
      .filter((c) => (c.yalnizHost ? c.alan === host : host === c.alan || host.endsWith('.' + c.alan)))
      .map((c) => c.ad + '=' + c.deger).join('; ');
  }
  for (const t of tohum || []) kayitlar.set(t.ad + '|' + t.alan + '|/', { ad: t.ad, deger: t.deger, alan: t.alan, yalnizHost: !!t.yalnizHost, yol: '/' });
  return { yaz, oku, kayitlar, yazmalar };
}

const GA_TOHUM = [
  { ad: '_ga', deger: 'GA1.1.111.222', alan: 'huseyinamca.com' },
  { ad: '_ga_TEST123456', deger: 'GS1.1.333', alan: 'huseyinamca.com' },
  { ad: 'ha-lang', deger: 'tr', alan: 'www.huseyinamca.com', yalnizHost: true },
];

function kur(se = {}) {
  const host = se.host || 'www.huseyinamca.com';
  const kavanoz = kavanozYap(host, se.cerezler || []);
  const belge = { readyState: 'interactive', activeElement: null, dinleyici: {} };
  belge.createElement = (ad) => new Dugum(belge, ad);
  belge.createTextNode = (m) => ({ nodeType: 3, textContent: String(m), parentNode: null, children: [] });
  belge.documentElement = new Dugum(belge, 'html');
  belge.head = belge.documentElement.appendChild(new Dugum(belge, 'head'));
  belge.body = belge.documentElement.appendChild(new Dugum(belge, 'body'));
  belge.addEventListener = (t, f) => { (belge.dinleyici[t] = belge.dinleyici[t] || []).push(f); };
  belge.removeEventListener = () => {};
  belge.querySelectorAll = (sec) => {
    const m = /^([a-z]*)\[([a-z-]+)\]$/.exec(sec);
    if (!m) throw new Error('sahte querySelectorAll yalnız "etiket[ozellik]" destekler: ' + sec);
    return tumu(belge.documentElement).filter((d) => (!m[1] || d.tagName === m[1].toUpperCase()) && d.hasAttribute(m[2]));
  };
  belge.querySelector = (sec) => belge.querySelectorAll(sec)[0] || null;
  belge.getElementById = (id) => tumu(belge.documentElement).find((d) => d.id === id) || null;
  Object.defineProperty(belge, 'cookie', { get: () => kavanoz.oku(), set: (v) => kavanoz.yaz(v) });

  // sayfa iskeleti: başlık, ana bölüm, alt bilgide "Çerez tercihi" bağlantısı
  belge.body.appendChild(new Dugum(belge, 'header'));
  const altBilgi = belge.body.appendChild(new Dugum(belge, 'footer'));
  const baglanti = altBilgi.appendChild(new Dugum(belge, 'a'));
  baglanti.setAttribute('href', 'cerez.html'); baglanti.setAttribute('data-cerez-tercih', ''); baglanti.textContent = 'Çerez tercihi';
  let tercihDugmesi = null, durum = null;
  if (se.cerezSayfasi) {
    tercihDugmesi = belge.body.appendChild(new Dugum(belge, 'button'));
    tercihDugmesi.setAttribute('type', 'button'); tercihDugmesi.setAttribute('data-cerez-tercih', ''); tercihDugmesi.hidden = true;
    tercihDugmesi.textContent = 'Seçimimi değiştir';
    durum = belge.body.appendChild(new Dugum(belge, 'p'));
    durum.setAttribute('data-cerez-durum', '');
  }

  const depoSayac = { get: 0, set: 0 };
  const depoVeri = new Map(Object.entries(se.depo || {}));
  const depo = {
    getItem(k) { depoSayac.get++; if (se.depoKipi === 'okumaHatasi') throw new Error('SecurityError'); return depoVeri.has(k) ? depoVeri.get(k) : null; },
    setItem(k, v) { depoSayac.set++; if (se.depoKipi === 'yazmaHatasi') throw new Error('QuotaExceededError'); depoVeri.set(k, String(v)); },
    removeItem(k) { depoVeri.delete(k); },
  };
  const uyarilar = [];
  const ctx = {
    document: belge,
    location: { hostname: host, pathname: '/', protocol: 'https:' },
    console: { warn: (...a) => uyarilar.push(a.join(' ')), log: () => {}, error: (...a) => uyarilar.push(a.join(' ')) },
  };
  ctx.window = ctx;
  if (se.depoKipi === 'erisimHatasi') Object.defineProperty(ctx, 'localStorage', { get() { throw new Error('SecurityError: erişim yok'); } });
  else ctx.localStorage = depo;

  const kimlik = se.kimlik === undefined ? SAHTE : se.kimlik;
  let kod = KAYNAK;
  if (kimlik !== null) {
    // Kimlik satırı yer tutucu da olabilir, gerçek kimlik de (yayındaki dosya gerçek kimliği taşır).
    assert.ok(KIMLIK_SATIRI.test(KAYNAK), 'olcum.js kimlik satırını içermeli');
    kod = KAYNAK.replace(KIMLIK_SATIRI, `var GA_KIMLIK = '${kimlik}';`);
  }
  vm.runInNewContext(kod, ctx, { filename: 'olcum.js' });
  const pencere = () => belge.body.children.find((d) => d.className && d.className.split(' ').includes('cerez-pencere')) || null;
  const gtagEtiketleri = () => belge.head.children.filter((d) => d.tagName === 'SCRIPT' && /googletagmanager\.com\/gtag\/js/.test(d.src || ''));
  // vm bağlamındaki nesnelerin prototipi farklı: deepStrictEqual için JSON'dan geçirilir (Date → metin)
  const dataLayer = () => (ctx.dataLayer || []).map((a) => JSON.parse(JSON.stringify(Array.from(a))));
  const dugme = (secim) => tumu(pencere()).find((d) => d.tagName === 'BUTTON' && d.getAttribute('data-cerez-secim') === secim);
  const kayit = () => (depoVeri.has(ANAHTAR) ? JSON.parse(depoVeri.get(ANAHTAR)) : null);
  const gaCerezleri = () => [...kavanoz.kayitlar.values()].filter((c) => /^_ga/.test(c.ad)).map((c) => c.ad);
  return { ctx, belge, kavanoz, baglanti, tercihDugmesi, durum, depoVeri, depoSayac, uyarilar, pencere, gtagEtiketleri, dataLayer, dugme, kayit, gaCerezleri };
}
const kayitDeger = (secim) => JSON.stringify({ secim, tarih: '2026-12-01' });
const acikMi = (p) => !!p && !p.hidden;

/* ---------------- testler ---------------- */

test('yer tutucu kimlik: hiçbir şey yapmaz (pencere yok, depo okunmaz, istek yok)', () => {
  // Yayındaki dosya gerçek kimliği taşıdığı için yer tutucu burada açıkça verilir.
  const s = kur({ kimlik: 'G-XXXXXXXXXX', cerezler: GA_TOHUM });
  assert.equal(s.pencere(), null);
  assert.equal(s.belge.body.children.length, 2, 'body de yalnız header + footer kalmalı');
  assert.equal(s.belge.head.children.length, 0, 'head e stil ya da betik eklenmemeli');
  assert.equal(s.ctx.dataLayer, undefined);
  assert.equal(s.depoSayac.get, 0, 'localStorage okunmamalı');
  assert.equal(s.kavanoz.yazmalar.length, 0, 'çerez yazılmamalı/silinmemeli');
  const olay = s.baglanti.click();
  assert.equal(olay.defaultPrevented, false, 'bağlantı normal çalışıp cerez.html e gitmeli');
});

test('geçersiz kimlik biçimi: hiçbir şey yapmaz ve uyarı yazar', () => {
  const s = kur({ kimlik: 'UA-12345-1' });
  assert.equal(s.pencere(), null);
  assert.equal(s.gtagEtiketleri().length, 0);
  assert.ok(s.uyarilar.some((u) => /GA_KIMLIK/.test(u)), 'konsola uyarı düşmeli');
});

test('seçim yok: pencere görünür, etiketli, iki eş düğme, metin aynen, Google a istek yok', () => {
  const s = kur({ cerezler: GA_TOHUM });
  const p = s.pencere();
  assert.ok(acikMi(p), 'pencere açık olmalı');
  assert.equal(s.belge.body.firstElementChild, p, 'pencere body nin ilk çocuğu olmalı (ilk sekme durağı)');
  assert.equal(p.getAttribute('role'), 'dialog');
  assert.ok(p.getAttribute('aria-label') || p.getAttribute('aria-labelledby'), 'pencere etiketli olmalı');
  assert.equal(p.getAttribute('aria-modal'), null, 'odak hapsi yok: aria-modal olmamalı');
  const aciklamaId = p.getAttribute('aria-describedby');
  assert.ok(aciklamaId, 'aria-describedby olmalı');
  const aciklama = s.belge.getElementById(aciklamaId);
  assert.ok(aciklama, 'açıklama öğesi bulunmalı');
  assert.ok(aciklama.textContent.includes(METIN), 'metin aynen geçmeli');
  const ayrinti = tumu(p).find((d) => d.tagName === 'A');
  assert.equal(ayrinti.textContent, 'Ayrıntı');
  assert.match(ayrinti.getAttribute('href'), /^\/?cerez\.html$/);
  const evet = s.dugme('evet'), hayir = s.dugme('hayır');
  assert.equal(evet.textContent, 'Kabul et');
  assert.equal(hayir.textContent, 'Reddet');
  assert.equal(evet.className, hayir.className, 'iki düğme aynı sınıfta (eşit ağırlık)');
  assert.equal(evet.getAttribute('type'), 'button');
  assert.equal(hayir.getAttribute('type'), 'button');
  assert.ok(s.belge.head.children.some((d) => d.tagName === 'STYLE'), 'pencere stili eklenmeli');
  assert.equal(s.gtagEtiketleri().length, 0, 'gtag.js yüklenmemeli');
  assert.equal(s.ctx.dataLayer, undefined, 'dataLayer kurulmamalı');
  assert.equal(s.belge.activeElement, null, 'ilk açılışta odak çalınmamalı');
  assert.deepEqual(s.gaCerezleri().sort(), ['_ga', '_ga_TEST123456'], 'seçim yokken mevcut çerezlere dokunulmaz');
});

test('kayıt "evet": pencere yok, onay varsayılanı → js → config sırası, sonra gtag.js', () => {
  const s = kur({ depo: { [ANAHTAR]: kayitDeger('evet') } });
  assert.ok(!acikMi(s.pencere()), 'pencere görünmemeli');
  const dl = s.dataLayer();
  assert.deepEqual(dl[0], ['consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' }]);
  assert.equal(dl[1][0], 'js');
  assert.equal(dl[2][0], 'config');
  assert.equal(dl[2][1], SAHTE);
  assert.equal(dl[2][2].allow_google_signals, false);
  assert.equal(dl[2][2].allow_ad_personalization_signals, false);
  const e = s.gtagEtiketleri();
  assert.equal(e.length, 1);
  assert.equal(e[0].src, 'https://www.googletagmanager.com/gtag/js?id=' + SAHTE);
  assert.equal(e[0].async, true);
  assert.equal(s.ctx['ga-disable-' + SAHTE], false);
});

test('"Kabul et": seçim kaydedilir, pencere kapanır, gtag bir kez yüklenir', () => {
  const s = kur();
  s.dugme('evet').click();
  const k = s.kayit();
  assert.equal(k.secim, 'evet');
  assert.match(k.tarih, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(!acikMi(s.pencere()));
  assert.equal(s.gtagEtiketleri().length, 1);
  // yeniden açıp tekrar kabul: ikinci betik eklenmez
  s.baglanti.click();
  s.dugme('evet').click();
  assert.equal(s.gtagEtiketleri().length, 1, 'gtag.js ikinci kez eklenmemeli');
  assert.equal(s.dataLayer().filter((a) => a[0] === 'config').length, 1, 'config bir kez');
});

test('kayıt "hayır": pencere yok, gtag yok, _ga çerezleri üst alan adında da silinir, başka çereze dokunulmaz', () => {
  const s = kur({ depo: { [ANAHTAR]: kayitDeger('hayır') }, cerezler: GA_TOHUM });
  assert.ok(!acikMi(s.pencere()));
  assert.equal(s.gtagEtiketleri().length, 0);
  assert.equal(s.ctx.dataLayer, undefined);
  assert.deepEqual(s.gaCerezleri(), [], '_ga ve _ga_<kimlik> silinmeli');
  assert.match(s.belge.cookie, /ha-lang=tr/, 'ilgisiz çerez kalmalı');
});

test('kabul ettikten sonra "Reddet": yeniden açılır, GA durdurulur, çerezler silinir, odak geri döner', () => {
  const s = kur({ depo: { [ANAHTAR]: kayitDeger('evet') }, cerezler: GA_TOHUM });
  assert.equal(s.gtagEtiketleri().length, 1);
  const olay = s.baglanti.click();
  assert.equal(olay.defaultPrevented, true, 'bağlantı sayfadan ayrılmadan pencereyi açmalı');
  assert.ok(acikMi(s.pencere()), 'pencere yeniden açılmalı');
  // odak tarafsız: düğmelerden birine değil pencerenin kendisine (Enter kazara kabul etmesin)
  assert.equal(s.belge.activeElement, s.pencere(), 'odak pencereye gelmeli');
  assert.equal(s.pencere().getAttribute('tabindex'), '-1', 'pencere odak alabilmeli, sekme sırasına girmemeli');
  s.dugme('hayır').click();
  assert.equal(s.kayit().secim, 'hayır');
  assert.equal(s.ctx['ga-disable-' + SAHTE], true, 'ga-disable bayrağı açılmalı');
  const son = s.dataLayer().filter((a) => a[0] === 'consent' && a[1] === 'update').pop();
  assert.deepEqual(son, ['consent', 'update', { analytics_storage: 'denied' }]);
  assert.deepEqual(s.gaCerezleri(), []);
  assert.match(s.belge.cookie, /ha-lang=tr/);
  assert.ok(!acikMi(s.pencere()));
  assert.equal(s.belge.activeElement, s.baglanti, 'odak bağlantıya dönmeli');
  // aynı sayfada yeniden kabul: ikinci betik yok, bayrak kalkar, onay güncellenir
  s.baglanti.click();
  s.dugme('evet').click();
  assert.equal(s.gtagEtiketleri().length, 1);
  assert.equal(s.ctx['ga-disable-' + SAHTE], false);
  assert.deepEqual(s.dataLayer().pop(), ['consent', 'update', { analytics_storage: 'granted' }]);
});

test('"hayır"dan sonraki sayfa yüklemesi: Google a istek gitmez', () => {
  const ilk = kur({ cerezler: GA_TOHUM });
  ilk.dugme('hayır').click();
  const kayit = ilk.depoVeri.get(ANAHTAR);
  const sonraki = kur({ depo: { [ANAHTAR]: kayit } });
  assert.equal(sonraki.gtagEtiketleri().length, 0);
  assert.equal(sonraki.ctx.dataLayer, undefined);
  assert.ok(!acikMi(sonraki.pencere()));
});

test('ilk ziyarette "Reddet": GA hiç yüklenmez, ga-disable açılır', () => {
  const s = kur();
  s.dugme('hayır').click();
  assert.equal(s.gtagEtiketleri().length, 0);
  assert.equal(s.ctx.dataLayer, undefined, 'reddedilince gtag kuyruğu bile kurulmamalı');
  assert.equal(s.ctx['ga-disable-' + SAHTE], true);
});

test('localStorage erişimi hata verirse: site bozulmaz, pencere görünür, seçim o sayfa için geçerli', () => {
  const s = kur({ depoKipi: 'erisimHatasi' });
  assert.ok(acikMi(s.pencere()));
  assert.doesNotThrow(() => s.dugme('evet').click());
  assert.equal(s.gtagEtiketleri().length, 1, 'kabul o sayfa için geçerli');
  assert.ok(!acikMi(s.pencere()));
});

test('localStorage okunur ama yazılamazsa: kabul o sayfa için geçerli, hata fırlamaz', () => {
  const s = kur({ depoKipi: 'yazmaHatasi' });
  assert.ok(acikMi(s.pencere()));
  assert.doesNotThrow(() => s.dugme('evet').click());
  assert.equal(s.gtagEtiketleri().length, 1);
});

test('localStorage okuma hatası (getItem fırlatır): pencere görünür', () => {
  const s = kur({ depoKipi: 'okumaHatasi' });
  assert.ok(acikMi(s.pencere()));
  assert.equal(s.gtagEtiketleri().length, 0);
});

test('bozuk kayıt seçim yok sayılır', () => {
  for (const bozuk of ['{bozuk', '"evet"', JSON.stringify({ secim: 'belki', tarih: '2026-12-01' }), 'evet']) {
    const s = kur({ depo: { [ANAHTAR]: bozuk } });
    assert.ok(acikMi(s.pencere()), 'bozuk kayıtta pencere açılmalı: ' + bozuk);
    assert.equal(s.gtagEtiketleri().length, 0);
  }
});

test('Escape pencereyi kaydetmeden kapatır', () => {
  const s = kur();
  olayGonder(s.dugme('evet'), 'keydown', { key: 'Escape' });
  assert.ok(!acikMi(s.pencere()));
  assert.equal(s.kayit(), null, 'Escape seçim kaydetmez');
  assert.equal(s.gtagEtiketleri().length, 0);
});

test('cerez.html: gizli "seçimi değiştir" düğmesi açılır, durum yazılır, düğme pencereyi açar', () => {
  const s = kur({ cerezSayfasi: true, depo: { [ANAHTAR]: kayitDeger('hayır') } });
  assert.equal(s.tercihDugmesi.hidden, false, 'düğme görünür olmalı');
  assert.match(s.durum.textContent, /reddettiniz/i);
  s.tercihDugmesi.click();
  assert.ok(acikMi(s.pencere()));
  s.dugme('evet').click();
  assert.match(s.durum.textContent, /kabul ettiniz/i);
  const bos = kur({ cerezSayfasi: true });
  assert.match(bos.durum.textContent, /henüz/i);
});

/* ---------------- renk karşıtlığı (AA) ---------------- */
function degiskenler(dosya) {
  const css = fs.readFileSync(path.join(KOK, dosya), 'utf8');
  const kok = /:root\s*\{([^}]*)\}/.exec(css)[1];
  const d = {};
  for (const m of kok.matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})/g)) d[m[1]] = m[2];
  return d;
}
function parlaklik(hex) {
  const k = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2];
}
const karsitlik = (a, b) => { const [x, y] = [parlaklik(a), parlaklik(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('pencerede kullanılan değişken çiftleri üç paletin hepsinde AA (≥ 4.5)', () => {
  // olcum.js yalnız bu değişkenleri kullanır: --paper zemin, --ink yazı/kenar, --brick bağlantı; üzerine gelince --ink zemin + --paper yazı
  for (const dosya of ['style.css', 'index.html', 'menu.html']) {
    const v = degiskenler(dosya);
    for (const [on, arka] of [['ink', 'paper'], ['brick', 'paper'], ['paper', 'ink']]) {
      assert.ok(v[on] && v[arka], `${dosya}: --${on} / --${arka} tanımlı olmalı`);
      const o = karsitlik(v[on], v[arka]);
      assert.ok(o >= 4.5, `${dosya}: --${on} üstünde --${arka} karşıtlığı ${o.toFixed(2)} < 4.5`);
    }
  }
  for (const degisken of ['paper', 'ink', 'brick', 'line', 'font-body']) {
    assert.match(KAYNAK, new RegExp('var\\(--' + degisken), `olcum.js --${degisken} kullanmalı`);
  }
  assert.doesNotMatch(KAYNAK, /var\(--(bg|bg-soft|dark|muted|navy)[,)]/, 'iki paletin birinde olmayan değişken kullanılmamalı');
});
