---
layout: post
title: Kodlama ajanın kendi bilgisayarında yaşar
description: "fcode, Rust ile yazılmış yerel bir kodlama ajanı. Oturumların ve geçmişin diskinde kalır, istemlerin yalnızca senin seçtiğin model sağlayıcısına gider."
date: 2026-12-25
updated: 2026-12-30
readingMinutes: 3
tags: [Yerel öncelikli, Rust, Mimari]
---

fcode, Rust ile yazılmış, kendi bilgisayarında çalışan açık kaynaklı bir kodlama ajanıdır. Geçmişin, ayarların ve araçların sende kalsın diye onu bu yüzden Rust ile yazdım.

<figure class="post-screenshot">
  <img src="/demo/card/desktop-sessions.webp" alt="fcode masaüstü uygulaması, koyu temada bir oturum çalışma alanı ve kontrol tablosu gösteriyor." width="720" height="450" loading="lazy" decoding="async">
  <figcaption>Masaüstü uygulaması. Terminalde de aynı oturumları görürsün.</figcaption>
</figure>

## Tek bir yerel program ajanı nasıl çalıştırır?

Terminal, masaüstü uygulaması ve editörün, arka planda çalışan aynı programla konuşuyor. Ajanı o çalıştırıyor, dosyaları o değiştiriyor, geçmişi o yazıyor.

Geçmiş, diskindeki bir SQLite veritabanında duruyor. SQLite tek dosyada yaşayan bir veritabanı, sunucu kurman gerekmiyor.

<figure class="post-diagram">
<svg viewBox="0 0 340 240" role="img" aria-label="Terminal, masaüstü uygulaması ve editör bilgisayarındaki fcode ile konuşur. fcode model isteklerini seçtiğin sağlayıcıya gönderir." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-arch" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="30" y="8" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="35" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Terminal, masaüstü, editör</text>
  <path d="M 170 52 V 80" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <rect x="30" y="84" width="280" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="109" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">fcode</text>
  <text x="170" y="129" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">geçmiş, dosya, araç</text>
  <path d="M 170 142 V 182" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch)"></path>
  <path d="M 8 169 H 332" stroke="currentColor" stroke-width="1" stroke-dasharray="4 4"></path>
  <text x="70" y="163" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">bilgisayarın</text>
  <rect x="30" y="186" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="213" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Seçtiğin model sağlayıcısı</text>
</svg>
</figure>

## Pencereyi kapatınca ne olur?

Görevin sahibi, komutu yazdığın pencere değil, arka plandaki program. Masaüstü uygulamasını kapatsan bile ajan çalışmaya devam edebilir.

Tekrar açtığında aynı oturumu bulursun. İstersen kaldığın yerden terminalde de sürdürebilirsin.

Geçmiş tek yerde tutulduğu için "hangisi doğruydu" diye düşünmezsin. Terminalde ne gördüysen masaüstünde de onu görürsün.

## Yerel olması internetsiz demek değil

Modelin bir yerde çalışması gerekiyor. Bulutta bir sağlayıcı seçersen istemlerin ve içlerindeki kod oraya gider.

İstersen fcode'u kendi bilgisayarında çalışan bir model sunucusuna bağlayabilirsin. O zaman model de sende olur.

## Kodunu kimin göreceğine sen karar verirsin

fcode API anahtarlarını ortam değişkenlerinden okur. Yalnızca anahtarını bulduğu sağlayıcıları ve yerel model sunucularını kurar.

Sağlayıcı listesinde arama yapmak için `/connect` yaz. Model o listede yoksa fcode hiçbir şey göndermeden durur.

```text
/connect
```

Kullanım verisi gönderimi, sen açana kadar kapalı. Ayrıntılar <a href="https://ftooling.dev/fcode/tr/providers" target="_self">sağlayıcı rehberinde</a> ve <a href="https://ftooling.dev/fcode/tr/privacy" target="_self">gizlilik sayfasında</a>.

## fcode için Python ya da Node gerekir mi?

Linux, macOS ya da Windows için hazır programı indiriyorsun. Çalıştırmak için Python, Node veya Electron istemiyor.

```bash
curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash
```

Windows kullanıyorsan PowerShell komutu <a href="https://ftooling.dev/fcode/tr/getting-started" target="_self">başlangıç sayfasında</a>.

## Denemesi kolay

Kur, projenin klasörünü aç ve elindeki sağlayıcının anahtarını ortamda hazır tut. Sonra `/connect` ile sağlayıcını seç.

İlk iş olarak küçük bir şey iste, mesela tek bir fonksiyonu açıklamasını. Nasıl davrandığını gördükçe daha büyüğünü verirsin.

## Komutlar bir duvarın arkasında çalışır

Ajan bilgisayarında araç çalıştırabildiği için fcode bu komutların neye dokunacağını sınırlar. Linux, macOS ve Windows'ta her sistemin kendi güvenlik özelliğini kullanır.

Bu duvar daha çok dosyalarla ilgili. Hiçbir şey ters gidemez diye bir söz değil.

## Hepsini okuyabilirsin

fcode, AGPL lisanslı özgür bir yazılım. Anahtarlarına ve dosyalarına dokunan her satır açıkta duruyor.

Bana inanmak zorunda değilsin. [GitHub'daki koda](https://github.com/ftooling/fcode) girip kendin bak.

## Hâlâ can sıkan yanlar

fcode'u kaynaktan derlemek uzun sürüyor, çünkü Rust her şeyi baştan derliyor. Bunu yalnızca kodu değiştirmek istersen yaşarsın.

Sürümler henüz imzalı değil, sistemin seni uyarabilir. Kurulum betiği indirdiği dosyayı yayımlanan sağlama toplamıyla, yani dosyanın parmak iziyle karşılaştırır.

Bulut tarafı da yapmadım. Oturumların bir sunucuda dursun, ekipçe girelim diyorsan fcode sana göre değil.

Bu komutların arkasındaki dosya koruması için [fcode eski satır düzenlemesini nasıl reddeder?](/tr/blog/one-sqlite-wal-daemon-and-anchored-edits) ve tarama sınırı için [fsecurity güvenlik testini kapsam dosyasıyla nasıl sınırlar?](/tr/blog/vertical-packs-and-fail-closed-domain-tools) yazılarına bak.
