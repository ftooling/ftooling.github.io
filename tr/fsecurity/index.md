---
layout: product
slug: fsecurity
locale: tr
---

<p class="product-lead">fsecurity, fcode için kapsam sınırlı bir güvenlik denetimi eklentisidir. Kapsam dosyasında yazmayan hedefleri reddeder.</p>

## Neyi denetler?

Beyaz kutu denetimi salt okunurdur; gizli anahtarları, tehlikeli çağrıları, Dockerfile, GitHub Actions, Compose ve Terraform dosyalarını tarar. Bağımlılık bağdaştırıcıları `osv-scanner`, `cargo-audit` ve `npm audit` araçlarını kapsar ve sen açmadıkça ağa çıkmaz. Kapsam denetimli HTTP sorguları başlıkları, çerezleri, CORS, yönlendirmeleri ve TLS durumunu inceler. Dış araç bağdaştırıcıları `nuclei`, `nmap`, `ffuf`, `subfinder`, `httpx` ve `semgrep` için tipli argüman ve kapsam denetimi kullanır.

## Kapsam ve kanıt

`scope.toml` izin verilen alan adlarını, CIDR bloklarını, URL öneklerini, HTTP yöntemlerini ve yolları listeler. Kapsam dışı hedefler, metadata adresleri ve link-local adresler engellenir. Loopback ve özel aralıklar için açık bayrak ve CIDR gerekir. Bulgular yerel bir SQLite kaydına ve yalnızca eklenen `evidence.jsonl` dosyasına yazılır; kanıt özetleri maskelenir. Dışa aktarım deterministik Markdown, SARIF 2.1.0 ve insan incelemesi için HackerOne tarzı taslaklardır. Hiçbir rapor otomatik gönderilmez.

## MCP sunucusu ve fcode paketi

Paket `/sec-audit`, `/hack` ve `/bounty` kiplerini ve dört panel ekler: `scope_guard_status`, `findings_table`, `attack_surface` ve `report_actions`. Stdio MCP sunucusu `scope_validate`, `audit_workspace`, `probe_http_surface`, `export_report` ve `panel_snapshot` dahil 10 şema kilitli araç sunar. <a href="https://trackmcp.com/tool/ftooling--fsecurity" target="_blank" rel="noopener noreferrer">TrackMCP</a> dizininde listelenir.

## Kurulum

v0.1.0 sürümü Linux x86_64 tarball dosyası ve `SHA256SUMS.txt` içerir. Diğer platformlar Rust 1.90+ (edition 2024) ile kaynaktan derlenir. Eklentiyi yüklemeden önce <a href="https://ftooling.dev/fcode/tr/extensions" target="_self">fcode eklenti rehberine</a> bak. Kaynak kod <a href="https://github.com/ftooling/fsecurity" target="_blank" rel="noopener noreferrer">GitHub</a> üzerinde; sağlama toplamları <a href="https://github.com/ftooling/fsecurity/releases/download/v0.1.0/SHA256SUMS.txt" target="_blank" rel="noopener noreferrer">sürüm dosyalarında</a>.
