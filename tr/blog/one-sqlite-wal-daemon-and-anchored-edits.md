---
layout: post
title: Ajandan önce 12. satırı sen değiştirdin
description: "Rust ile yazdığım kodlama ajanı fcode okuduğu her satırı işaretler. Eski işaretle gelen satır düzenlemesi reddedilir. Tüm dosya yazımı kontrolsüz."
date: 2026-12-23
updated: 2026-12-30
readingMinutes: 3
tags: [Rust, Düzenleme, Kodlama ajanı]
---

fcode, Rust ile yazılmış bir kodlama ajanıdır ve eski satır düzenlemelerini reddeder: ajan 12. satırı okuduktan sonra sen değiştirdiysen o düzenleme yazılmaz. Her düzenlemeyi yalnızca satır numarasına değil, ajanın gördüğü metne bağlar.

## fcode her satırı nasıl işaretler?

Ajan bir dosyayı okurken fcode her satırın başına numara ve kısa bir kod koyar. Kod o satırın yazısından üretilir.

```text
   1#72879bbc|fn main() {
   2#07babcbd|    run();
```

Tek bir karakter değişirse kod da değişir. Teknik adı hash, burada SHA-256'nın ilk sekiz karakteri.

## Neden yalnızca satır numarası yetmez?

Numaralar kayar. Dosyanın en üstüne tek satır eklersen altındaki her şey bir aşağı iner.

Yalnızca "12. satırı değiştir" diyen bir ajan artık yanlış yere vurur. Kod bunu yakalar, çünkü 12. satırda başka bir yazı vardır.

## Ajan okuduğu satırı nasıl doğrular?

Bir satırı değiştirmek isteyen ajan numarayı ve kodu geri gönderir. fcode yazmadan önce dosyayı tekrar okuyup karşılaştırır.

<figure class="post-diagram">
<svg viewBox="0 0 340 280" role="img" aria-label="Ajan bir satırı okur, sen değiştirirsin, ajan düzenlemeye çalışır ve fcode hiçbir şey yazmadan reddeder." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-daemon" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="30" y="8" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="35" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Ajan 12. satırı okur</text>
  <path d="M 170 52 V 72" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <rect x="30" y="76" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="103" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Sen 12. satırı değiştirirsin</text>
  <path d="M 170 120 V 140" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <rect x="30" y="144" width="280" height="44" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="171" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Ajan düzenlemeye çalışır</text>
  <path d="M 170 188 V 208" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon)"></path>
  <rect x="30" y="212" width="280" height="58" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="237" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">Reddedilir</text>
  <text x="170" y="257" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="14" text-anchor="middle">hiçbir şey yazılmaz</text>
</svg>
</figure>

Dosyalara dokunan tek kişi sen değilsin. Bir kod biçimlendirici, bir `git checkout` ya da ikinci bir oturum da değiştirebilir.

Kontrol bunu kimin yaptığına bakmaz. Sadece satır hâlâ aynı mı, ona bakar.

## Çakışınca ne oluyor

Ajan `retries = 3` satırını okumuş olsun. O yazamadan sen değeri 5 yapıyorsun.

```diff
- ajanın gördüğü:      12#173e4451|    let retries = 3;
+ dosyadaki:   12#a81c1972|    let retries = 5;
```

Düzenleme yazılmaz, ajana şu cevap döner:

```text
stale anchor 12#173e4451: current line hashes to a81c1972
```

Böylece bildiğinin eskidiğini anlar ve dosyayı yeniden okuyabilir.

## Tek yanlış satır hepsini iptal eder

Ajan çoğu zaman birkaç satırı birden değiştirir. fcode önce hepsini kontrol eder.

Kodlardan biri tutmazsa hiçbiri yazılmaz. Dosyan yarım düzenlenmiş kalmaz.

## Vazgeçtin mi? /undo yaz

Kontrolden geçen bir düzenleme yine de kötü fikir olabilir. fcode dosyayı değiştirmeden önce bir kopyasını saklar.

```text
/undo
```

Bu komut saklanan kopyayı geri koyar, git commit atmış olman gerekmez.

## Beklerken çalışmaya devam et

Ajan bazen uzun uzun düşünür. Sen o sırada aynı dosyada bir şeyler düzeltmek isteyebilirsin.

Satır düzenlemesiyle gelirse değiştirdiğin satıra eski bilgiyle yazamaz. Reddedilir ve dosyayı yeniden okur.

## Bir şey ayarlaman gerekmiyor

fcode'da satır düzenlemeleri zaten böyle çalışıyor. Açmayı hatırlaman gereken bir ayar ya da kuracağın bir eklenti yok.

Terminal, masaüstü uygulaması ve editörler bu aracı ortak kullanıyor. Yani satır düzenlemelerinde hepsinde aynı kural geçerli.

## Neyi yakalamaz

Ajan bir dosyayı baştan sona yeniden de yazabilir, orada henüz böyle bir kontrol yok. `/undo` o durumda da senin sürümünü geri getirir.

Kontrol yalnızca düzenlenen satırlara bakar. Düzenlemenin dayandığı başka bir yeri değiştirdiysen bunu fark etmez.

Bir kilit de değil. O yüzden fcode üzerinden aynı depoda çalışan ajanlar sırayla yazar.

Bence yine de bir ajana verebileceğin en ucuz korumalardan biri. fcode'un başka neleri sakladığı <a href="https://ftooling.dev/fcode/tr/memory" target="_self">oturum ve hafıza sayfasında</a>. fcode'un yerel tasarımı için [oturumlarını nerede tuttuğunu](/tr/blog/local-first-rust-coding-agent-architecture), komutların nereye dokunabildiği için de [sandbox'ın SSH anahtarlarını nasıl koruduğunu](/tr/blog/os-sandboxing-and-black-box-evals) okuyabilirsin.
