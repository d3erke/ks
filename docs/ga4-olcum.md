# Google Analytics 4 ve çerez onayı (dal `ga4-2026-12`, 07.12.2026)

## Ne eklendi
- `olcum.js`: GA4'ü temel onay kipiyle yükler, bağımlılığı yok. Ziyaretçi "Kabul et" demeden Google'dan dosya yüklenmez, çerez yazılmaz.
  - Kabul edilince sıra şöyle: `consent default` (üç reklam alanı `denied`, `analytics_storage` `granted`), `js`, `config` (`allow_google_signals: false`, `allow_ad_personalization_signals: false`). Ardından `gtag.js` yüklenir.
  - "Reddet" seçilince `window['ga-disable-<kimlik>'] = true` yapılır, `consent update` ile `analytics_storage` `denied` olur. `_ga` ile başlayan çerezler ana makinede ve her üst alan adında silinir.
  - Seçim `localStorage` içinde `cerez-tercihi` anahtarında durur, örnek: `{"secim":"evet","tarih":"2026-12-07"}`. Değer `evet` ya da `hayır` olur. localStorage çalışmazsa seçim yalnız o sayfa için geçerlidir.
  - Pencerenin stilini betik kendisi ekler (`.cerez-pencere`). Yalnız sayfanın kendi değişkenlerini kullanır: `--paper`, `--ink`, `--brick`, `--line`, `--font-body`. menu.html'de alttaki çubuğun üstünde durur (`--bar-h`).
- Yedi sayfaya `<script defer src="/olcum.js"></script>` eklendi (Vercel sayaç etiketinin hemen altına; o etikete dokunulmadı). Alt bilgiye "Çerez tercihi" bağlantısı kondu. Bağlantı `cerez.html`'e gider; betik çalışıyorsa sayfadan ayrılmadan pencereyi yeniden açar.
- `cerez.html`: bilgi sayfası (`noindex`, site haritasında yok). "Seçimimi değiştir" düğmesi yalnız betik çalışınca görünür.
- `test/olcum.test.js`: bağımlılıksız mantık testi (sahte belge ve alan adı bilen çerez kavanozu).

## Kimlik nereye yazılır
`olcum.js` dosyasının ilk satırı: `var GA_KIMLIK = 'G-XXXXXXXXXX';` → GA4 mülkünün ölçüm kimliği (`G-…`). Yer tutucu kaldıkça betik hiçbir şey yapmaz, pencere de açılmaz. Biçim `G-` ile başlamıyorsa betik konsola uyarı yazar ve yine çalışmaz.

## Sınama
- `node --test test/`: 16 test. Kimlik yalnız bellekte değiştirilir, dosyaya dokunulmaz.
- Yayından sonra elle bakılacaklar: gizli pencerede ilk ziyarette pencere görünür, Ağ sekmesinde `googletagmanager` isteği yoktur. "Kabul et" denince istek gider ve GA4 Gerçek Zamanlı raporunda ziyaret görünür. "Çerez tercihi" → "Reddet" denince `_ga` çerezleri silinir, sonraki sayfada istek gitmez.

## Geri alma
- Yalnız ölçümü kapatmak için kimliği yer tutucuya döndürmek yeter (`G-XXXXXXXXXX`).
- Tamamen geri almak için: `git checkout main -- index.html menu.html kuru-fasulye.html tas-kebabi.html ortakent-lokanta.html bodrum-ev-yemekleri.html ulasim.html`, ardından `olcum.js`, `cerez.html`, `test/` ve bu notu kaldırın.
