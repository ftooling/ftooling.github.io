---
layout: post
title: kill komutu Ubuntu'da oturumumu bitirdi
description: "Ubuntu 24.04'te fcode 1.0.5-1.0.9, kapanan yardımcı yüzünden aynı kullanıcının başka süreçlerini bitirebiliyordu. 1.0.10 durdurmayı çocuk grubunda tutuyor."
date: 2026-12-31
updated: 2026-12-31
readingMinutes: 3
tags: [Rust, Linux, Güvenilirlik]
---

fcode içinde küçük bir yardımcı sunucuyu kapattım ve bütün oturumum onunla bitti. fcode, geliştirdiğim kodlama ajanı; 1.0.5 ile 1.0.9 arasındaki sürümlerde eski sonlandırma kodu Ubuntu 24.04'te harici kill programını bir çocuk grubunu durdurmak için çağırıyordu, o sürüm ise isteği yanlış okuyordu.

## Eksi işareti bütün grubu ister

Bir alt süreç kendi yardımcılarını başlatabilir; bu yardımcılar onunla aynı süreç grubundadır. Bütün grubu durdurmak için çocuğun süreç numarasının önüne eksi işareti koyulur. Eksi işareti, numarayı bütün bir grup için istek haline getirir. Eski sonlandırma kodu harici `kill` programını bu negatif numarayla çalıştırıyordu. MCP sunucusu, fcode'un konuştuğu küçük bir yardımcı programdır. Eklenti komutu ise bir görev için başlattığı başka bir yardımcıdır.

<div class="language-bash" role="img" aria-label="Yalnızca örnek. Bu satırı kopyalayıp çalıştırma: kill eksi KILL ve eksi işaretli çocuk süreç kimliği."><span class="lang">bash</span><pre><code># Yalnızca örnek. Bu satırı kopyalayıp çalıştırma.
kill -KILL -&lt;child-pid&gt;</code></pre></div>

## Ubuntu 24.04 eksi işaretini yanlış okuyor

Ubuntu 24.04'te procps sürümü 4.0.4. Bu sürümdeki kill, eksi işaretli biçimi yanlış okuyor. İstek çocuğun grubunun dışındaki süreçlere ulaşabiliyor ya da çocuğun yardımcılarını ayakta bırakabiliyordu. Yani tek bir MCP yardımcısını kapatmak, aynı kullanıcının başka süreçlerine sinyal gönderebiliyordu. O süreçlerin ne fcode ile ne de kapanan sunucuyla ilgisi vardı. Bir programı kapatmak, hiç ilgisi olmayan başka bir programı da kapatabiliyordu. Aynı kullanıcının tarayıcısı ya da düzenleyicisi de sinyali alabilirdi.

<figure class="post-diagram">
<svg viewBox="0 0 640 260" role="img" aria-label="Düzeltmeden önce fcode harici kill programını eksi işaretli süreç kimliğiyle çağırır, yanlış okunan işaret aynı kullanıcının diğer programlarına ulaşır ve oturum bitebilir. Düzeltmeden sonra fcode çekirdeğin kill sistem çağrısını çağırır, yalnızca çocuk grubunu durdurur ve diğer programlara dokunmaz." style="max-width:640px;margin:0 auto">
  <defs>
    <marker id="arrow-kill-before-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
    <marker id="arrow-kill-after-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <line x1="320" y1="14" x2="320" y2="246" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.5"></line>
  <text x="160" y="26" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="600" text-anchor="middle">Önce</text>
  <rect x="74" y="38" width="172" height="32" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="160" y="59" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">fcode</text>
  <path d="M 160 70 V 94" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-before-tr)"></path>
  <rect x="74" y="98" width="172" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="160" y="120" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">harici kill</text>
  <path d="M 160 132 V 146 H 78 V 164" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-before-tr)"></path>
  <path d="M 160 132 V 146 H 252 V 164" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-before-tr)"></path>
  <rect x="22" y="168" width="112" height="42" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="78" y="193" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">çocuk grubu</text>
  <rect x="186" y="168" width="132" height="42" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="252" y="186" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">diğer programlar</text>
  <text x="252" y="200" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10" text-anchor="middle">aynı kullanıcı</text>
  <text x="160" y="238" fill="var(--ft-accent)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">oturumum bitebilir</text>
  <text x="480" y="26" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="600" text-anchor="middle">Sonra</text>
  <rect x="394" y="38" width="172" height="32" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="480" y="59" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">fcode</text>
  <path d="M 480 70 V 94" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-after-tr)"></path>
  <rect x="394" y="98" width="172" height="34" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="480" y="120" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">çekirdek kill</text>
  <path d="M 480 132 V 146 H 402 V 164" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-after-tr)"></path>
  <path d="M 480 132 V 146 H 570 V 164" fill="none" stroke="var(--ft-text-2)" stroke-width="1.5" stroke-dasharray="4 4"></path>
  <rect x="346" y="168" width="112" height="42" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="402" y="186" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">çocuk grubu</text>
  <text x="402" y="200" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10" text-anchor="middle">durur</text>
  <rect x="514" y="168" width="112" height="42" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="570" y="186" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">diğer programlar</text>
  <text x="570" y="200" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10" text-anchor="middle">dokunulmaz</text>
  <text x="480" y="238" fill="var(--ft-accent)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">yalnızca grup durur</text>
</svg>
</figure>

## Düzeltme yalnızca çocuk grubunu durduruyor

2026-12-28 tarihli 1.0.10 sürümü harici programı çağırmayı bırakıyor. MCP kapanışı ve eklenti sonlandırması artık tek bir ortak yardımcıyla doğrudan çekirdeğe soruyor, çocuğun grubunu durduruyor ve süreç 0, süreç 1 ile süreç kimliğine sığmayan sayıları reddediyor. Çağıranlar grup durdurmasından sonra çocuğun çıkmasını bekliyor. Zaten gitmiş bir grup başarı sayılıyor ve Windows yolları değişmedi. Böylece kapanan yardımcının grubu dışında hiçbir sürece dokunulmuyor.

Yeni testler alt süreci olan bir çocuk başlatıyor, başka gruptaki bir sürecin yaşadığını doğruluyor, sıfır, bir ve aralık dışı sayıları deniyor ve arka plandaki yardımcının zaman aşımından sonra yazmayı bıraktığını kontrol ediyor. Bir test de grup durunca çocuğun alt sürecinin çıktı borusunun kapandığına bakıyor. Bir durum değişmedi: bildirilen bir komut, arka plandaki çocuk çıktısını açık tutarsa hâlâ süresiz bekleyebiliyor.

## Sürümünü kontrol et

Linux'ta procps 4.0.4 kullanıyorsan o makinedeki fcode sürümüne bak. Etkilenen aralık 1.0.5 ile 1.0.9; 1.0.10 ya da daha yeni bir sürüme geç. Sürüm notları bu aralığı Linux ve procps 4.0.4 ile sınırlıyor. Güncellemeden sonra durdurma yalnızca kendi grubunda kalır.

Kurulumu <a href="https://ftooling.dev/fcode/tr/" target="_self">fcode dokümanları</a> anlatıyor; diğer yazılar [mühendislik blogunda](/tr/blog/). Değişikliğin tamamı [PR #103](https://github.com/ftooling/fcode/pull/103) içinde.
