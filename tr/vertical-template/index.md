---
layout: product
slug: vertical-template
locale: tr
---

<p class="product-lead">vertical-template, yeni fcode dikey paketleri için yeniden kullanılabilir bir Rust başlangıcıdır. Yalnızca kaynak yayınlar; derlenmiş sürümü yoktur.</p>

## Neleri içerir?

Rust çalışma alanı, kimliği doğrulayan ve panel sözleşmesini tanımlayan `vertical-core` ile `rmcp` 3.14.0 üzerinde çalışan bir stdio MCP sunucusunu bir arada tutar. SHA-256 `schema-lock.json` dosyası araç şemalarını kilitler; şema değişince sunucu başlamayı reddeder. Depoda ayrıca `fcode-plugin.toml` v2 dikey paket bildirimi, bildirimsel panel verileri, CI iş akışları, hijyen denetimi ve paket hazırlama betiği bulunur.

## Yeni paket hazırla

`scripts/init-vertical.py` ağacı kopyalar, `vertical-core`, `vertical-mcp` ve `vertical_*` adlarını değiştirir, eklenti bildirimini yeniden yazar, erişilebilir mürekkep renklerini türetir ve betiği oluşturulan depodan kaldırır. Şablon Steel Slate varsayılanlarını taşır: `#64748B` vurgu, koyu yüzeyde `#94A3B8`, açık yüzeyde `#475569` mürekkep ve WCAG AA karşıtlık denetimleri. Başlangıcı doğrulamak için `python3 scripts/test_init_vertical.py` ve `cargo test -p vertical-mcp --test hydrate_template` komutlarını çalıştır.

## MCP sunucusu ve fcode paketi

Şablon iki şema kilitli MCP aracı sunar. `panel_snapshot`, `panel` argümanına göre beş sınırlı panel anlık görüntüsünden (`status`, `details`, `items`, `activity`, `actions`) birini döndürür; `vertical_info` kimlik meta verisini verir. Eklenti bildirimi `plan` izin profiliyle `/default` kipini tanımlar ve her panel için bildirilen komutları kullanır; böylece ana uygulama, sıradan bir çalıştırılabilir dosyadan sınırlı JSON alabilir.

## Kurulum

v0.1.0 sürümü yalnızca kaynak etiketidir; derlenmiş dosya yoktur. Çalışma alanını Rust 1.90+ (edition 2024) ile derleyip çalıştır; depodaki Python betiği paket hazırlamayı yürütür. Oluşturulan paketi yüklemeden önce <a href="https://ftooling.dev/fcode/tr/extensions" target="_self">fcode eklenti rehberine</a> bak. Kaynak kod <a href="https://github.com/ftooling/vertical-template" target="_blank" rel="noopener noreferrer">GitHub</a> üzerinde ve <a href="https://github.com/ftooling/vertical-template/releases/tag/v0.1.0" target="_blank" rel="noopener noreferrer">v0.1.0 sürümünde</a>.
