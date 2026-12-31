---
layout: product
slug: freverse
locale: tr
---

<p class="product-lead">freverse, fcode için statik program inceleme eklentisidir. Dosyaları bayt olarak inceler ve hedefi hiç çalıştırmaz.</p>

## Neleri inceler?

Saf Rust motoru `goblin` 0.10.7 ile ELF32/64, PE32/PE32+ ve Mach-O 32/64 dosyalarını, evrensel Mach-O dosyalarının ilk dilimi dahil, ayrıştırır. Raporlar SHA-256, biçim, mimari, bayt sırası, giriş noktası, görüntü tabanı, yorumlayıcı ve gereken kütüphaneleri içerir. Her bölüm adres, uzaklık, boyut, bayrak ve Shannon entropisi alır. Bayt başına 7,2 bit ve üzeri ya da paketleyici adları taşıyan bölümler paketleme veya şifreleme şüphesi olarak işaretlenir. İçe ve dışa aktarımlar, semboller ve fonksiyon adayları açık kırpma bayraklarıyla sınırlanır. NX, PIE, RELRO ve yığın koruma kanıtı ayrıştırılan başlık ve tablolardan gelir; eksik kanıt `unknown` olarak raporlanır. ASCII ve UTF-16LE dizeleri bayt uzaklıklarını korur ve yalnızca veri olarak kalır.

## Güvenlik ve kayıt

M0 salt statiktir ve fail-closed çalışır. Dinamik her istek `dynamic_disabled` ile reddedilir; MCP ya da eklenti paketinde dinamik araç yoktur. `.freverse/ledger.sqlite` SQLite kaydı hedefleri SHA-256 ile tekilleştirir; notlar ve hipotezler burada durur. SQLite WAL destekli yerel dosya sistemi kullan; ağ paylaşımları desteklenmez. `reverse_doctor`, `objdump`, `readelf`, `nm`, `strings`, `radare2`/`r2`, `rizin` ve Ghidra araçlarını yoklar ve eksik araçları dürüstçe bildirir. `disasm_adapter` tipli argüman, komut yorumlayıcısı yok, 10 saniye zaman aşımı ve sınırlı çıktı kullanır.

## MCP sunucusu ve fcode paketi

Paket `/reverse` ve `/decompile` kiplerini ve dört panel ekler: `binary_status`, `sections_entropy`, `findings_notes` ve `reverse_actions`. Stdio MCP sunucusu `inspect_binary`, `list_sections`, `extract_strings`, `disasm_adapter`, `export_report` ve `panel_snapshot` dahil 10 şema kilitli araç sunar. <a href="https://trackmcp.com/tool/ftooling--freverse" target="_blank" rel="noopener noreferrer">TrackMCP</a> dizininde listelenir.

## Kurulum

v0.1.0 sürümü `freverse`, `freverse-mcp`, eklenti paketi ve `SHA256SUMS.txt` içeren bir Linux x86_64 tarball dosyası yayınlar. Diğer platformlar Rust 1.90+ (edition 2024) ile kaynaktan derlenir. Eklentiyi yüklemeden önce <a href="https://ftooling.dev/fcode/tr/extensions" target="_self">fcode eklenti rehberine</a> bak. Kaynak kod <a href="https://github.com/ftooling/freverse" target="_blank" rel="noopener noreferrer">GitHub</a> üzerinde; sağlama toplamları <a href="https://github.com/ftooling/freverse/releases/download/v0.1.0/SHA256SUMS.txt" target="_blank" rel="noopener noreferrer">burada</a>.
