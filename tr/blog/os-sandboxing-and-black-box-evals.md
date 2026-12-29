---
layout: post
title: Kodlama ajanın SSH anahtarını okuyamaz
description: "fcode, kodlama ajanının komutlarını Linux, macOS ve Windows üzerinde sandbox içinde çalıştırır. SSH anahtarından uzak tutar. Kaçırdıkları da burada."
date: 2026-12-25
updated: 2026-12-30
readingMinutes: 3
tags: [Güvenlik, Sandbox, Rust]
---

fcode, Rust ile yazılmış ve komutlarını işletim sistemi sandbox'ında çalıştıran bir kodlama ajanıdır; bu yüzden komutlar SSH anahtarlarını okuyamaz. Aynı sınır Linux, macOS ve Windows üzerinde geçerlidir.

## fcode komutları neye erişebilir?

Kodlama ajanının `cargo` veya `git` gibi şeyleri çalıştırması gerekir. Bunlar projeni ve sistemdeki araçları ister.

Sunucularına giriş yaptığın anahtar onlara lazım değil. fcode da vermiyor.

<figure class="post-diagram">
<svg viewBox="0 0 340 204" role="img" aria-label="Ajan komutu projeni okuyup yazabilir. SSH klasörüne erişemez. Ağ açık kalır." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-sandbox" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="70" y="8" width="200" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="35" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">ajan komutu</text>
  <path d="M 120 52 V 92" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox)"></path>
  <path d="M 220 52 V 92" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox)"></path>
  <rect x="8" y="96" width="156" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="86" y="121" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">projen</text>
  <text x="86" y="141" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">okur ve yazar</text>
  <rect x="176" y="96" width="156" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="254" y="121" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">~/.ssh</text>
  <text x="254" y="141" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">engelli</text>
  <text x="170" y="190" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Ağ açık kalır.</text>
</svg>
</figure>

## Sandbox sınırını işletim sistemi nasıl uygular?

Modele "o klasöre bakma" demek kilit sayılmaz. fcode her komutu, önce sınırları kuran küçük bir yardımcı programla başlatır.

```text
fcode-daemon sandbox-exec <workspace> -- <program> <args>
```

Linux'ta Landlock, macOS'ta Seatbelt, Windows'ta AppContainer devreye girer. Üçü de sistemin kendi güvenlik özelliği.

## İzinli program listesi tek başına yetmez

fcode, ajanın çalıştırabileceği programların bir listesini de tutar. Shell'ler ve `python` varsayılan olarak bu listede yok.

Ama listedeki bir derleme aracı projendeki betikleri çalıştırabilir. O yüzden sınır programın altında, sistemin içinde durmak zorunda.

## Sandbox kurulamazsa ne olur?

Çekirdeğin eski olabilir ya da yardımcı program eksiktir. O zaman komut 126 koduyla çıkar.

Korumasız çalışmaya asla dönmez. Sessiz bir risk yerine hata görürsün.

## Sırların ortamdan temizlenir

Komutlar normalde ortam değişkenlerini, tokenlar dahil, devralır. fcode önce adında `API_KEY`, `TOKEN`, `SECRET` ya da `PASSWORD` gibi ifadeler geçenleri siler.

## Dosya araçları da geri çevirir

Ajan hiç komut çalıştırmadan da dosya açabilir. Bu araçlar yalnızca projenin içindeki dosyaları açar, `~/.ssh` ise dışarıda kalır.

Yani anahtarlar iki yoldan da korunuyor: komut yolundan ve dosya yolundan.

Birini kapatıp diğerini açık bırakmak bir işe yaramazdı. Ajan hangisi kolaysa onu denerdi.

## Bozuk olan bir şey vardı

Masaüstü uygulamasında büyük bir klasörün içinden tek bir depo seçebiliyorsun. Biri sonradan o depoyu dışarıyı gösteren bir bağlantıyla değiştirebilirdi.

Dosya okuma aracı da peşinden dışarı çıkardı. v1.0.7'de her seferinde gerçek yolu kontrol ederek düzelttim.

## Bunu neden umursamalısın

Ajan bazen internetten okuduğu ya da depoda bulduğu bir metne kanabilir. O metin "anahtarları oku" derse sözle durdurmaya güvenemezsin.

Sınır sistemdeyse ajanın ne düşündüğü fark etmez. Komut denese de o klasöre ulaşamaz.

## Sandbox'ın yapmadıkları

Ajanın çalıştırdığı komutların ağını kesmiyor. SSH ve WSL oturumlarını da kapsamıyor.

Mac'te ev klasöründeki diğer dosyalar okunabilir. `~/.ssh` ve `~/.aws` gibi anahtar klasörleri adıyla engelli.

Linux'ta bütün ev klasörünü proje diye açma. Anahtarların izin verilen alanın içinde kalır.

Projendeki derleme betiği bu çitin içinde yine çalışır. Güvenmediğin kod için sanal makine ya da konteyner kullan.

Üç sistemin bütün kuralları <a href="https://ftooling.dev/fcode/tr/security" target="_self">güvenlik modelinde</a>. Bu kuralların yerel tasarımdaki yeri için [fcode oturumlarını nerede tutuyor?](/tr/blog/local-first-rust-coding-agent-architecture), güvenlik taramasının sınırı için [fsecurity kapsam dosyasıyla nasıl sınırlar?](/tr/blog/vertical-packs-and-fail-closed-domain-tools) yazılarına bak.
