---
layout: post
title: kill komutu oturumumu bitirdi
description: "Linux'ta fcode 1.0.5 ile 1.0.9, kapanan MCP sunucusunda ya da eklenti zaman aşımında başka süreçlere sinyal gönderebiliyordu. 1.0.10 düzeltiyor."
date: 2026-12-31
updated: 2026-12-31
readingMinutes: 3
tags: [Rust, Linux, Güvenilirlik]
---

Linux'ta fcode 1.0.5 ile 1.0.9 arası, açık olan başka programlarını sonlandırabiliyordu. O sonlandırma kodunu ben yazdım ve Ubuntu 24.04'te kapanan bir MCP sunucusu ya da eklenti zaman aşımı bunu başlatmaya yetiyordu.

## İki normal işlem ters gitti

Stdio MCP sunucusunu kapat ya da bir eklenti komutunun zaman aşımına uğramasını bekle. Unix'te bu iki yol da sistemden çocuğu ve yardımcılarını durdurmasını istiyordu. Eski kod, kapanan MCP sunucusunun ya da zaman aşımına uğrayan eklentinin arkasındaki yardımcıları da durdurmayı amaçlıyordu.

Bir çocuk kendi yardımcılarını başlatabilir; bu yardımcılar da aynı gruba dahildir. Süreç grubunu öldürmek için çocuğun süreç kimliği eksi işaretiyle verilir. Kod ise procps içindeki harici `kill` programını `-KILL` ve `-<pid>` ile çalıştırıyordu.

Ubuntu 24.04'te procps sürümü 4.0.4. Bu `kill`, eksi işaretli biçimi yanlış okuyor. Senin kullanıcınla çalışan başka süreçlere sinyal gönderebiliyor, çocukları da arkada bırakabiliyordu. Yanlış okunan tek bir komut, yalnızca MCP sunucusunu ya da eklentiyi değil, aynı kullanıcıya ait başka işleri de etkileyebiliyordu.

<figure class="post-diagram">
<svg viewBox="0 0 340 226" role="img" aria-label="fcode SIGKILL sinyalini yalnızca çocuğun süreç grubuna gönderir. Aynı kullanıcının başka gruplardaki süreçlerine dokunulmaz. Pid 0 ve pid 1 reddedilir, çocuk en son toplanır." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-kill-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="110" y="8" width="120" height="40" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="33" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">fcode</text>
  <path d="M 118 48 V 82" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-kill-tr)"></path>
  <text x="126" y="70" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11">SIGKILL</text>
  <path d="M 222 48 V 82" fill="none" stroke="var(--ft-text-2)" stroke-width="1.5" stroke-dasharray="4 4"></path>
  <text x="230" y="70" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11">dokunulmaz</text>
  <rect x="8" y="86" width="156" height="74" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="86" y="107" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">çocuk grubu</text>
  <text x="86" y="126" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">MCP sunucusu / eklenti</text>
  <text x="86" y="143" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">ve alt süreçleri</text>
  <rect x="176" y="86" width="156" height="74" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="254" y="107" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">diğer süreçler</text>
  <text x="254" y="126" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">aynı kullanıcı</text>
  <text x="254" y="143" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">korunur</text>
  <text x="170" y="190" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">pid 0 ve 1 reddedilir</text>
  <text x="170" y="212" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">çocuk en son toplanır</text>
</svg>
</figure>

## Eski yolun çalıştırdığı komut

Aşağıdakiler komutun biçimi, yer tutucuyla birlikte. Çalıştırma.

```bash
# Yalnızca örnek. Bu satırı kopyalayıp çalıştırma.
kill -KILL -<child-pid>
```

Eksi işareti bütün bir süreç grubunu istediğini söyler. Etkilenen procps sürümünde bu istek grubun dışındaki süreçlere de ulaşıyordu.

## Düzeltme tek grubun içinde kalıyor

2026-12-28 tarihli 1.0.10 sürümü harici programı bırakıyor. fcode artık çekirdeğin `kill` sistem çağrısını tek bir ortak yardımcı üzerinden, `fcode-winjob::kill_process_group` ile doğrudan çağırıyor.

Yardımcı pid 0 ve pid 1'i reddediyor. Pozitif bir süreç kimliğine sığmayan sayıları da reddediyor. Zaten gitmiş bir grup başarı sayılıyor.

MCP istemcisinin kapanışı ve sonlandırması bu yardımcıyı kullanıyor. Eklenti komutları da kullanıyor. Eklenti sonlandırması artık önce grubu durduruyor, gerekirse öldürmeyi başlatıyor, çocuğu en son topluyor. Aynı gruptaki arka plan yardımcısı da onunla duruyor. Zaman aşımı sonlandırması, çocuk toplandıktan sonra gruba sinyal göndermiyor.

Böylece kapanan istemcinin ya da zaman aşımına uğrayan komutun arkasında süreç kalmıyor.

Windows kod yolları değişmedi.

## Testler grup sınırını kapsıyor

Yeni testler bir alt süreci olan bir çocuk başlatıyor. Grup öldürüldükten sonra test alt sürecin gittiğini ve çıktı borusunun kapandığını kontrol ediyor. Başka bir test başka gruptaki sürecin yaşadığını doğruluyor. Üçüncü test pid 0, pid 1 ve aralık dışı değerlerin reddedilmesini bekliyor. Eklenti testi de çıktısını açık tutan bir arka plan yardımcısı çalıştırıp zaman aşımından sonra yazmayı bıraktığını kontrol ediyor.

## Açık kalan bir durum var

Düzeltme, değiştirmediği bir durumu da not ediyor. Bildirilen bir komut, arka plandaki bir çocuk çıktısını açık tutarsa süresiz bekleyebiliyor.

## Sürümünü kontrol et

Linux'ta procps 4.0.4 kullanıyorsan etkilenen makinelerdeki fcode sürümüne bak. Sürüm notları etkilenen aralığı 1.0.5 ile 1.0.9 olarak veriyor. Bu sayılar yalnızca Linux ve bu procps sürümü için geçerli. Güncelleme yalnızca bu aralıktaki sürümleri kullanan makineler için gerekli. 1.0.10 ya da daha yeni bir sürüme geç.

Bütün değişiklik [PR #103](https://github.com/ftooling/fcode/pull/103) içinde. Kurulumu <a href="https://ftooling.dev/fcode/tr/" target="_self">fcode dokümanları</a> anlatıyor; diğer yazılar [mühendislik blogunda](/tr/blog/).
