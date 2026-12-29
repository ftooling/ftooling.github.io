---
layout: post
title: Güvenlik eklentisi hayır demeyi biliyor
description: "fsecurity, Rust ile yazılmış kodlama ajanı fcode için yerel bir eklenti. Kapsam dosyana yazmadığın hiçbir adresi test etmeyi kabul etmiyor."
date: 2026-12-23
updated: 2026-12-30
readingMinutes: 3
tags: [Güvenlik, Rust, Vertical Pack]
---

fcode, Rust ile yazılmış bir kodlama ajanıdır; fsecurity ise güvenlik testlerini kapsam dosyasıyla sınırlayan yerel eklentisidir. Kapsam dosyana yazmadığın hiçbir adresi test etmeyi kabul etmez.

## Güvenlik taraması neden kapsam dosyası ister?

Ajandan güvenlik açığı aramasını iste, bulduğu her bağlantının peşine düşer. İzinsiz sistem test etmek başını ciddi derde sokabilir.

O yüzden fsecurity, neye dokunabileceğini yazan bir dosyayla başlar. Listede olmayan her şey yasak.

<figure class="post-diagram">
<svg viewBox="0 0 340 228" role="img" aria-label="fsecurity her adresi scope.toml ile karşılaştırır. Listedekilere izin verir, gerisini reddeder." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-vertical" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="70" y="8" width="200" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="35" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">adres</text>
  <path d="M 170 52 V 72" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical)"></path>
  <rect x="70" y="76" width="200" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="103" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">scope.toml</text>
  <path d="M 120 120 V 156" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical)"></path>
  <path d="M 220 120 V 156" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical)"></path>
  <rect x="8" y="160" width="156" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="86" y="185" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">listede</text>
  <text x="86" y="205" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">izin var</text>
  <rect x="176" y="160" width="156" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="254" y="185" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">listede yok</text>
  <text x="254" y="205" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">reddedilir</text>
</svg>
</figure>

## Kapsam dosyasını nasıl oluşturursun?

Bu komut dosyayı oluşturur, burada kendi bilgisayarına izin vererek. Sonra dosyayı test etme iznin olan yerlere göre düzenlersin.

```text
$ fsecurity scope init --path scope.toml --mode active --loopback
wrote scope.toml
```

## Listedeki adres geçer

Kendi yerel deneme sunucun sorun değil (çıktı kısaltıldı):

```text
$ fsecurity scope check --scope scope.toml http://127.0.0.1:8080/ --probe active --json
{
  "allowed": true,
  "decision": { "target": "local-lab", "resolved": ["127.0.0.1"], "probe": "active" }
}
```

## Kapsam dışındaki adrese ne olur?

Listeye kimsenin eklemediği bir site:

```text
$ fsecurity scope check --scope scope.toml https://example.com/ --probe active --json
{
  "allowed": false,
  "error": { "code": "prefix_not_allowed", "message": "URL `https://example.com/` is outside the allowlisted URL prefixes" }
}
```

## Bazı adresler hiçbir zaman açılmaz

Bulut sunucularında, giriş bilgisi dağıtabilen bir iç adres var. Listen ne derse desin fsecurity onu engeller.

```text
$ fsecurity scope check --scope scope.toml http://169.254.169.254/latest/meta-data/ --probe passive --json
{
  "allowed": false,
  "error": { "code": "metadata_endpoint", "message": "metadata endpoint `169.254.169.254` is always blocked" }
}
```

## Model dil dökerek geçemez

Kontrol, istemin içine yazılmış bir rica değil, düz kod. Modelin ikna edici cevabı hiçbir şeyi değiştirmez.

Aynı komutları model olmadan sen de çalıştırabilirsin. Listene güvenmeden önce böyle deneyebilirsin.

Reddedilen her adres nedenini de söyler. Neyin eksik olduğunu tahmin etmek zorunda kalmazsın.

## Kanıtı da saklar

Bir şey bulduğunda nerede ve ne bulduğu yerel kayıtta durur. Aynı bulgu ikinci kez gelirse tekrar tekrar çoğalmaz.

Her kayıtta bir ciddiyet derecesi de olur. Böylece neyle önce uğraşacağını görürsün.

## Riskli modlar önce sorar

`/sec-audit` plan modunda başlar, yani önce ne yapacağını ortaya koyar. `/hack` ve `/bounty` ise sorma modunda: fcode bir şey yapmadan önce senden onay ister.

## Rapor taslağı çıkarır, göndermez

Bulgular yerel bir kayda yazılır, gizli bilgiler kaydedilmeden karartılır. fsecurity bunlardan rapor taslağı hazırlayabilir.

Sen okursun, neyin gideceğine sen karar verirsin. Kendi kendine hiçbir şey yollanmaz.

## fcode'a paket olarak takılır

Vertical pack, tek bir işe özel araçlar ve paneller getiren bir eklenti. Bu paket `/sec-audit`, `/hack` ve `/bounty` gibi komutlar ekler.

Paket yalnızca veri gönderir, paneli fcode kendisi çizer. Pencerene kendi web sayfasını sokamaz.

## Daha yolun başında

fsecurity henüz v0.1.0 önizleme. Hazır indirme yalnızca Linux x86_64 için var, diğerlerinde kaynaktan derliyorsun.

İznin yerini de tutmaz. Listeye yanlış satır yazarsan sorumluluk yine sende.

Kod [GitHub'da](https://github.com/ftooling/fsecurity), eklentilerin nasıl takıldığı <a href="https://ftooling.dev/fcode/tr/extensions" target="_self">eklenti rehberinde</a>. Komutların sınırı için [fcode sandbox'ının SSH anahtarlarını nasıl koruduğunu](/tr/blog/os-sandboxing-and-black-box-evals), tarama sürerken eski kalan düzenlemeler için de [fcode'un eski satır düzenlemesini nasıl reddettiğini](/tr/blog/one-sqlite-wal-daemon-and-anchored-edits) okuyabilirsin.
