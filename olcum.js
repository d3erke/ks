var GA_KIMLIK = 'G-V11QBRCJ97';
/* olcum.js — Google Analytics 4, çerez onayıyla (temel onay kipi). Bağımlılık yok.
 * Kimlik yer tutucuysa hiçbir şey yapmaz. Ziyaretçi "Kabul et" demeden Google'dan dosya yüklenmez,
 * çerez yazılmaz. Seçim localStorage'da ("cerez-tercihi") durur; alt bilgideki [data-cerez-tercih]
 * bağlantısı pencereyi yeniden açar. Ayrıntı: docs/ga4-olcum.md */
(function () {
  'use strict';
  var w = window, d = document;
  if (GA_KIMLIK === 'G-XXXXXXXXXX') return;
  if (!/^G-[A-Z0-9]{4,}$/.test(GA_KIMLIK)) {
    w.console.warn('olcum.js: GA_KIMLIK geçersiz, "G-" ile başlamalı: ' + GA_KIMLIK);
    return;
  }

  var ANAHTAR = 'cerez-tercihi';
  var KAPAT = 'ga-disable-' + GA_KIMLIK;
  var METIN = 'Ziyaret sayısını ölçmek için Google Analytics çerezi kullanmak istiyoruz. Kabul etmezseniz site aynı şekilde çalışır.';
  var bellek = null;      // bu sayfada verilen seçim; localStorage çalışmazsa tek kaynak budur
  var yuklendi = false;   // gtag.js bu sayfada eklendi mi
  var pencere = null, tetik = null;

  /* localStorage gizli pencerede ya da kapalı depoda hata fırlatabilir: o zaman seçim yok sayılır,
     pencere görünür ve verilen seçim yalnız bu sayfa için geçerli olur (bilinçli geri dönüş). */
  function depo() {
    try { return w.localStorage || null; } catch (e) { return null; }
  }
  function secimOku() {
    if (bellek) return bellek;
    var ls = depo(), ham = null, k = null;
    if (!ls) return null;
    try { ham = ls.getItem(ANAHTAR); } catch (e) { return null; }
    if (!ham) return null;
    try { k = JSON.parse(ham); } catch (e) { return null; }   // bozuk kayıt = seçim yok
    return k && (k.secim === 'evet' || k.secim === 'hayır') ? k.secim : null;
  }
  function secimYaz(secim) {
    bellek = secim;
    var ls = depo();
    if (!ls) return;
    try {
      ls.setItem(ANAHTAR, JSON.stringify({ secim: secim, tarih: new Date().toISOString().slice(0, 10) }));
    } catch (e) { /* yazılamadı: seçim yalnız bu sayfada (bellek) geçerli */ }
  }

  function gtag() { w.dataLayer.push(arguments); }
  function gaAc() {
    w[KAPAT] = false;
    if (yuklendi) { gtag('consent', 'update', { analytics_storage: 'granted' }); return; }
    yuklendi = true;
    w.dataLayer = w.dataLayer || [];
    if (typeof w.gtag !== 'function') w.gtag = gtag;
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    gtag('js', new Date());
    gtag('config', GA_KIMLIK, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = d.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_KIMLIK);
    s.onerror = function () { w.console.warn('olcum.js: gtag.js yüklenemedi (ağ ya da içerik engelleyici).'); };
    d.head.appendChild(s);
  }
  function gaKapat() {
    w[KAPAT] = true;   // yüklü gtag.js bu sayfada artık istek göndermez
    if (yuklendi) gtag('consent', 'update', { analytics_storage: 'denied' });
    cerezSil();
  }
  /* _ga ve _ga_<kimlik> çerezleri üst alan adına (.huseyinamca.com) yazılır; yalnız path=/ ile silmek
     yetmez, ana makine ve her üst alan adı için ayrı ayrı süresi geçmiş çerez yazılır. */
  function cerezSil() {
    var adlar = [], alanlar = [''], host = String(w.location.hostname || ''), p, i;
    String(d.cookie || '').split(';').forEach(function (c) {
      var ad = c.split('=')[0].replace(/^\s+|\s+$/g, '');
      if (/^_ga/.test(ad) || ad === '_gid') adlar.push(ad);
    });
    if (!adlar.length) return;
    if (!/^[\d.]+$/.test(host)) {
      p = host.split('.');
      for (i = 0; i < p.length - 1; i++) alanlar.push('; domain=' + p.slice(i).join('.'));
    }
    adlar.forEach(function (ad) {
      alanlar.forEach(function (alan) {
        d.cookie = ad + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=/' + alan;
      });
    });
  }

  function stilEkle() {
    var st = d.createElement('style');
    st.id = 'cerez-stil';
    st.textContent =
      '.cerez-pencere{position:fixed;z-index:80;left:16px;bottom:calc(var(--bar-h,env(safe-area-inset-bottom,0px)) + 16px);' +
      'width:min(440px,calc(100% - 32px));box-sizing:border-box;margin:0;padding:18px 18px 16px;background:var(--paper);color:var(--ink);' +
      'border:1px solid var(--line);border-radius:16px;box-shadow:0 12px 32px rgba(46,36,24,.18);font-family:var(--font-body);' +
      'font-size:15px;line-height:1.5;text-align:left;animation:cerez-gir .2s ease-out}' +
      '.cerez-pencere[hidden]{display:none}.cerez-pencere:focus{outline:none}.cerez-pencere:focus-visible{outline:2px solid var(--brick);outline-offset:2px}' +
      '.cerez-metin{margin:0 0 12px;font-size:15px;line-height:1.5;color:var(--ink)}' +
      '.cerez-ayrinti{display:inline-block;padding:12px 4px;margin:-12px -4px;color:var(--brick);font-weight:700;text-decoration:underline;text-underline-offset:3px}' +
      '.cerez-dugmeler{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
      '.cerez-dugme{min-height:44px;margin:0;padding:10px 14px;border:1.5px solid var(--ink);border-radius:999px;background:transparent;' +
      'color:var(--ink);font:700 15px/1.2 var(--font-body);cursor:pointer;-webkit-appearance:none;appearance:none}' +
      '.cerez-dugme:hover{background:var(--ink);color:var(--paper)}' +
      '.cerez-dugme:focus-visible,.cerez-ayrinti:focus-visible{outline:2px solid var(--brick);outline-offset:2px}' +
      '@media(max-width:620px){.cerez-pencere{left:12px;right:12px;width:auto;bottom:calc(var(--bar-h,env(safe-area-inset-bottom,0px)) + 12px);padding:12px 14px}' +
      '.cerez-metin{font-size:14px;line-height:1.45;margin-bottom:10px}}' +
      '@keyframes cerez-gir{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}' +
      '@media (prefers-reduced-motion:reduce){.cerez-pencere{animation:none}}';
    d.head.appendChild(st);
  }
  function dugme(metin, secim) {
    var b = d.createElement('button');
    b.setAttribute('type', 'button');
    b.className = 'cerez-dugme';
    b.setAttribute('data-cerez-secim', secim);
    b.textContent = metin;
    b.addEventListener('click', function () { sec(secim); });
    return b;
  }
  function pencereKur() {
    if (pencere) return;
    stilEkle();
    pencere = d.createElement('div');
    pencere.className = 'cerez-pencere';
    pencere.setAttribute('role', 'dialog');
    pencere.setAttribute('aria-label', 'Çerez tercihi');
    pencere.setAttribute('aria-describedby', 'cerez-metin');
    pencere.setAttribute('tabindex', '-1');   // odak alabilir, sekme sırasına girmez
    pencere.hidden = true;
    var p = d.createElement('p'), a = d.createElement('a'), satir = d.createElement('div');
    p.id = 'cerez-metin';
    p.className = 'cerez-metin';
    p.appendChild(d.createTextNode(METIN + ' '));
    a.setAttribute('href', '/cerez.html');
    a.className = 'cerez-ayrinti';
    a.textContent = 'Ayrıntı';
    p.appendChild(a);
    satir.className = 'cerez-dugmeler';
    satir.appendChild(dugme('Kabul et', 'evet'));
    satir.appendChild(dugme('Reddet', 'hayır'));
    pencere.appendChild(p);
    pencere.appendChild(satir);
    pencere.addEventListener('keydown', function (e) { if (e.key === 'Escape') kapat(); });
    d.body.insertBefore(pencere, d.body.firstChild);   // ilk sekme durağı; görünüşte altta sabit
  }
  function ac(kaynak) {
    pencereKur();
    pencere.hidden = false;
    tetik = kaynak || null;
    if (tetik) pencere.focus();   // yalnız ziyaretçi açtıysa; odak tarafsız (pencere), ilk açılışta odak çalınmaz
  }
  function kapat() {
    if (!pencere || pencere.hidden) return;
    pencere.hidden = true;
    if (tetik && typeof tetik.focus === 'function') tetik.focus();
    tetik = null;
  }
  function durumYaz() {
    var l = d.querySelectorAll('[data-cerez-durum]'), s = secimOku(), i;
    var m = s === 'evet' ? 'Şu anki seçiminiz: Google Analytics çerezini kabul ettiniz.'
      : s === 'hayır' ? 'Şu anki seçiminiz: Google Analytics çerezini reddettiniz.'
      : 'Henüz bir seçim yapmadınız.';
    for (i = 0; i < l.length; i++) l[i].textContent = m;
  }
  function sec(secim) {
    secimYaz(secim);
    if (secim === 'evet') gaAc(); else gaKapat();
    durumYaz();
    kapat();
  }
  function basla() {
    var l = d.querySelectorAll('[data-cerez-tercih]'), s = secimOku(), i;
    for (i = 0; i < l.length; i++) (function (el) {
      if (el.hidden) el.hidden = false;   // cerez.html'deki düğme yalnız bu betik çalışınca görünür
      el.addEventListener('click', function (e) { e.preventDefault(); ac(el); });
    })(l[i]);
    if (s === 'evet') gaAc();
    else if (s === 'hayır') gaKapat();
    durumYaz();
    if (!s) ac(null);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', basla); else basla();
})();
