---
layout: post
title: PowerShell komutu neden hiç dönmüyor?
description: "PowerShell'de bir komut, alt süreç çıktı borusunu açık tutunca takılabilir. fcode bir kodlama ajanı ve düzeltme bir sonraki sürümle geliyor."
date: 2027-01-02
updated: 2027-01-02
readingMinutes: 3
tags: [Windows, Rust, Güvenilirlik]
---

PowerShell'de `fcode doctor | Out-Null` komutunu çalıştırdım ve 120 saniye sonra istem hâlâ geri gelmemişti. fcode, geliştirdiğim kodlama ajanı; komut işini bitirmişti ama arka plandaki yardımcı süreç çıktı borusunu açık tutuyordu.

## Açık bırakılan musluk boruyu bekletir

Boru, birinin açık bıraktığı musluktur. Okuyan uç son damlayı bekler. Borunun bittiğini ancak her yazan kendi ucunu kapatınca görür. `Out-Null` çıktıyı okuyup atar ama yine de o ucu bekler. Komut da onunla birlikte bekler. Bu yüzden komutun bitmesi, çıktıyı üreten her sürecin işini gerçekten bırakmasına bağlıdır. Raporda doktor komutu, daemon denilen arka plan yardımcısını Windows 11 Pro ve PowerShell 7 üzerinde yeni bir alt süreç olarak başlattı. Alt süreç borunun yazma ucunu devraldı. Yaşadığı sürece o ucu açık tuttu. Kimse çıktıyı okumuyordu, ama boru açık kaldı. Aynı sorun, çıktısı bir boruya yönlendirilen her komutta yeniden ortaya çıkabilir.

## Windows alt sürece boruyu da veriyor

Windows'ta bir alt süreç, ebeveyninin devralınabilir tüm tanıtıcılarını birlikte alır. Buna PowerShell'in komuta verdiği borunun yazma ucu da dahildir. Daemon o boruyu kullanmıyordu, ama işletim sistemi yine de onu geçirdi. Linux'ta daemon kendi süreç grubunda başlıyor. Windows'ta da ayrı çalışıyor, üstelik başlatmadan önce standart tanıtıcıların çocuğa geçmesini engelleyen bir adım daha gerekiyor. Başka bir deyişle alt süreç, kendisine verilmeyen bir çıktı yolunu da yanında taşıyordu. Devralınan o tanıtıcı, boruyu daemonun bütün ömrü boyunca açık tutmaya yetti.

<figure class="post-diagram">
<svg viewBox="0 0 560 250" role="img" aria-label="Düzeltmeden önce PowerShell fcode doctor komutunu çalıştırır ve daemon borunun yazma ucunu devraldığı için istem bekler. Düzeltmeden sonra daemon boruyu devralmadan bir günlük dosyasına yazar, böylece boru kapanır ve istem geri döner." style="max-width:560px;margin:0 auto">
  <defs>
    <marker id="arrow-pipe-before-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
    <marker id="arrow-pipe-after-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <line x1="280" y1="16" x2="280" y2="234" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.5"></line>
  <text x="140" y="24" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="17" font-weight="600" text-anchor="middle">Önce</text>
  <rect x="64" y="40" width="152" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="140" y="63" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">PowerShell</text>
  <path d="M 140 74 V 100" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-before-tr)"></path>
  <text x="126" y="93" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="end">boru</text>
  <rect x="52" y="104" width="176" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="140" y="127" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">fcode doctor</text>
  <path d="M 140 138 V 158" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-before-tr)"></path>
  <rect x="76" y="162" width="128" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="140" y="185" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">daemon</text>
  <path d="M 204 179 H 250 V 86 H 148" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" stroke-dasharray="5 4" marker-end="url(#arrow-pipe-before-tr)"></path>
  <text x="176" y="152" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">boruyu açık tutar</text>
  <text x="140" y="228" fill="var(--ft-accent)" font-family="IBM Plex Mono, monospace" font-size="15" text-anchor="middle">istem bekler</text>
  <text x="420" y="24" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="17" font-weight="600" text-anchor="middle">Sonra</text>
  <rect x="344" y="40" width="152" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="420" y="63" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">PowerShell</text>
  <path d="M 420 74 V 100" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-after-tr)"></path>
  <text x="434" y="93" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="13">boru kapanır</text>
  <rect x="332" y="104" width="176" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="420" y="127" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">fcode doctor</text>
  <path d="M 420 138 V 158" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-after-tr)"></path>
  <rect x="336" y="162" width="128" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="400" y="185" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" text-anchor="middle">daemon</text>
  <path d="M 464 179 H 492" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-after-tr)"></path>
  <text x="497" y="183" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="12">günlük</text>
  <text x="420" y="228" fill="var(--ft-accent)" font-family="IBM Plex Mono, monospace" font-size="15" text-anchor="middle">istem döner</text>
</svg>
</figure>

## Daemon artık boruyu tutmuyor

Düzeltme daemonun girişini boş bırakıyor ve çıktısını bir günlük dosyasına yazıyor. Windows'ta başlatmadan hemen önce ebeveyn, kendi üç standart tanıtıcısındaki devralma bayrağını temizliyor. Böylece daemon çağıranın borusunu tutamıyor ve komut bitince boru kapanıyor. Bu değişiklik, arka plandaki yardımcı sürecin çıktısını veya girişini komutu çalıştıran terminale bağlamamasını sağlıyor. Bu küçük fark, çıktıyı bekleyen her çağıranın istemini geri getiriyor. Daemon pid dosyasını artık yalnızca portu ve dinleyicisi bağlandıktan sonra yazıyor; 120 saniyelik bir regresyon testi de istemin geri döndüğünü kontrol ediyor. Düzeltme birleşti ve bir sonraki sürümle geliyor.

```powershell
# Windows PowerShell 7'de takılan komut.
fcode doctor | Out-Null
```

## Kendi programında iki şeyi kontrol et

- Arka planda bir alt süreç başlatıyorsan ve çıktısını kimse okumayacaksa girişini boş bırak, çıktısını bir günlük dosyasına yaz. Böylece okuyucu, kimsenin kullanmadığı bir uç yüzünden beklemez.
- Windows'ta başlatmadan önce standart tanıtıcılarının devralma bayrağını temizle; yoksa alt süreç senin borunu açık tutabilir. Bu adımı atlarsan aynı takılma senin programında da görülebilir.

Kurulumu <a href="https://ftooling.dev/fcode/tr/" target="_self">fcode dokümanları</a> anlatıyor, diğer yazılar [mühendislik blogunda](/tr/blog/). Kod [PR #134](https://github.com/ftooling/fcode/pull/134) içinde.
