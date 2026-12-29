---
layout: post
locale: tr
title: Yerel öncelikli Rust kodlama ajanı mimarisi
description: "fcode’u yerel öncelikli bir kodlama ajanı yapan şey: CLI, TUI ve masaüstü arkasında tek Rust daemon, SQLite WAL günlüğü ve LINE#HASH düzenleme doğrulaması."
date: 2026-12-25
readingMinutes: 11
tags: [Mimari, Rust, "Yerel öncelikli"]
cover: /tr/blog/covers/local-first-rust-coding-agent-architecture.png
---

<div class="post-answer">
<p><strong>Tanım:</strong> fcode yerel öncelikli bir kodlama ajanıdır; çünkü oturum durumu, SQLite WAL günlüğü, çalışma alanı kilitleri, düzenleme kontrol noktaları ve araç yürütmesi sizin makinenizde tek bir yerel Rust daemon’un sahipliğindedir. Model anahtarları ortamınızdan okunur ve istekler yalnızca sizin yapılandırdığınız sağlayıcıya gider; bağımlılık ağacında Python, Node ya da Electron çalışma zamanı yoktur.</p>
</div>

fcode, Rust ile yazılmış açık kaynak bir kodlama ajanıdır. Yerel öncelikli çalışır: makinenizdeki tek bir yerel Rust daemon oturumlara, araçlara ve düzenlemelere sahip olur; CLI, Ratatui TUI, Tauri v2 masaüstü uygulaması, MCP istemcileri ve ACP istemcileri aynı daemon’un ince yüzeyleri olarak kalır. Kodlama ajanı kimlik bilgilerinize, depolara ve shell’e yakın çalıştığı için bu çalışma zamanı sınırı uygulama ayrıntısı değil ürün kararıdır.

<figure class="post-screenshot">
  <img src="/demo/card/desktop-sessions.webp" alt="fcode Tauri v2 masaüstü uygulamasında oturum çalışma alanı ve kontroller matrisi." width="720" height="450" loading="lazy" decoding="async">
  <figcaption>Tauri v2 masaüstü uygulaması aynı yerel daemon’un ince istemcilerinden biridir. Bu gerçek yakalama, bir oturum çalışma alanını ve kontroller matrisini gösterir.</figcaption>
</figure>

<div class="post-tldr">

<p class="post-box-title">Öne çıkanlar</p>

- **Yerel öncelikli olmak yerel kontrol düzlemi demektir.** Oturumlar, olaylar, kontrol noktaları, notlar, çalışma alanı kilitleri ve sağlayıcı anahtarları makinede kalır; telemetri isteğe bağlıdır ve varsayılan olarak kapalıdır.
- **Tek daemon, çok protokol.** CLI, Ratatui TUI, Tauri v2 masaüstü, stdio MCP sunucusu (`rmcp 3.14.0`), ACP (`agent-client-protocol 5.9.0`) ve loopback HTTP/SSE aynı olay kaynaklı günlüğü oynatır.
- **Güvenlik kontrolleri gerçek yazma ve yürütme sınırlarında.** `LINE#HASH` tüm düzenleme partisini yazmadan önce doğrular; shell araçları Linux Landlock, macOS Seatbelt ya da Windows AppContainer üzerinden tek bir fail-closed yardımcıyla çalışır.
- **Yerel Rust’ın gerçek maliyetleri var.** Daha uzun derleme süreleri, platformlar arası imzalama işi, Windows ACL uç durumları ve MCP araçları için SHA-256 şema kilitleri bu takasın parçasıdır.

</div>

<figure class="post-diagram">
<svg viewBox="0 0 860 330" role="img" aria-label="fcode yığın topolojisi: CLI, Ratatui TUI, Tauri v2 Masaüstü, MCP ve ACP tek yerel daemon’a bağlanır; daemon SQLite WAL, OS shell sandbox, LINE#HASH kontrol noktaları ve Vertical Pack v2 bileşenlerine sahiptir.">
  <defs>
    <marker id="arrow-arch-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="8" y="8" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="34" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">fcode CLI</text>
  <rect x="8" y="66" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="92" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Ratatui TUI</text>
  <rect x="8" y="124" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="150" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Tauri v2 Masaüstü</text>
  <rect x="8" y="182" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="208" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">MCP istemcileri</text>
  <rect x="8" y="240" width="152" height="42" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="84" y="266" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">ACP istemcileri</text>

  <path d="M 160 29 H 192 V 144 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch-tr)"></path>
  <path d="M 160 87 H 192 V 153 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch-tr)"></path>
  <path d="M 160 145 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch-tr)"></path>
  <path d="M 160 203 H 192 V 163 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch-tr)"></path>
  <path d="M 160 261 H 192 V 172 H 218" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch-tr)"></path>

  <rect x="222" y="58" width="212" height="214" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="328" y="92" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13">tek daemon</text>
  <text x="328" y="116" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">ajan döngüsü + tur sahipliği</text>
  <text x="328" y="138" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">günlük sahibi / tek yazıcı</text>
  <text x="328" y="160" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">HTTP / SSE loopback + IPC</text>
  <text x="328" y="182" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">çalışma alanı kilit kaydı</text>
  <text x="328" y="204" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">ayrılmış turlar + oynatım</text>
  <text x="328" y="232" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">varsayılan olarak yerel</text>
  <text x="328" y="250" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">açık sağlayıcı izin listesi</text>

  <path d="M 434 95 H 508" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch-tr)"></path>
  <path d="M 434 239 H 508" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch-tr)"></path>
  <path d="M 434 156 H 770 V 142" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch-tr)"></path>
  <path d="M 434 178 H 770 V 192" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-arch-tr)"></path>

  <rect x="512" y="52" width="164" height="86" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="594" y="82" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">SQLite WAL</text>
  <text x="594" y="102" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">events + sessions</text>
  <text x="594" y="120" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">UNIQUE(session_id, seq)</text>

  <rect x="688" y="52" width="164" height="86" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="770" y="82" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">OS shell sandbox</text>
  <text x="770" y="102" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">Landlock / Seatbelt</text>
  <text x="770" y="120" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">AppContainer</text>

  <rect x="512" y="196" width="164" height="86" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="594" y="226" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">LINE#HASH</text>
  <text x="594" y="246" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">çapa doğrulaması</text>
  <text x="594" y="264" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">ön kontrol noktaları</text>

  <rect x="688" y="196" width="164" height="86" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="770" y="226" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Vertical Pack v2</text>
  <text x="770" y="246" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">bildirimsel paneller</text>
  <text x="770" y="264" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">yetenek alt kümeleri + MCP</text>
</svg>
<figcaption>Tek yerel daemon her istemci yüzeyi ile sahip olduğu dört katman arasında oturur: SQLite WAL günlüğü, OS shell sandbox, LINE#HASH kontrol noktalı düzenlemeler ve Vertical Pack v2 panelleri.</figcaption>
</figure>

## Bir kodlama ajanını yerel öncelikli yapan nedir?

<div class="post-answer">
<p><strong>Kısa yanıt:</strong> bir kodlama ajanı kontrol düzlemi, kalıcı durumu, kimlik bilgileri ve araç yürütmesi kullanıcının makinesinde kaldığında ve uzak model çağrıları yalnızca kullanıcının açıkça yapılandırdığı sağlayıcılara gittiğinde yerel önceliklidir. Yerel öncelikli olmak yalnızca çevrimdışı çalışmak demek değildir.</p>
</div>

fcode kontrol düzlemini yerel daemon’da ve yerel bir SQLite veritabanında tutar. Oturumlar, yalnızca ekleme yapılan olaylar, oturum başına notlar, yazma öncesi kontrol noktaları, çalışma alanı kilit yan dosyaları ve yapılandırma yerel veri ve yapılandırma dizinlerinde yaşar. Sağlayıcı API anahtarları ortam değişkenlerinden gelir. `ApiKey` redakte edilmiş bir `Debug` uygulamasına sahiptir ve serileştirilmez. Sağlayıcı HTTP hataları yanıt gövdesini saklar.

Araç yürütmesi de yereldir. Dosya araçları yolları kanonik çalışma alanı ilkesinden geçirir. `LINE#HASH` düzenlemeleri tek bir bayta dokunmadan önce kaymada fail closed davranır. Shell komutları Linux Landlock, macOS Seatbelt ya da Windows AppContainer uygulayan, ortamı temizleyen ve sandbox kurulumu başarısız olursa 126 ile çıkan tek bir yardımcıdan geçer. Çalışma alanı değiştirme kilitleri açık dosya tanımlayıcılarına bağlı işletim sistemi öğüt kilitleridir; ölen daemon kalıcı kilit artığı bırakmaz.

Model çağrıları açıktır. fcode ortamda anahtarı bulunan sağlayıcıları kaydeder ve loopback bağlantı noktalarında yerel OpenAI uyumlu sunucuları yoklar. `/connect` 330+ sağlayıcılı bir katalogda arama yapar ve her sağlayıcı açık bir model listesi taşır. Listede olmayan bir model herhangi bir HTTP isteği kurulmadan `ModelNotAllowed` ile reddedilir. Çıkarım yapılandırdığınız uzak bir sağlayıcıda ya da loopback’teki yerel bir sunucuda olabilir; yerel öncelikli olmak daemon’un, durumun, kimlik bilgilerinin ve yürütme sınırının sizin denetiminizde kalmasıdır.

Telemetri aynı kuralı izler. İsteğe bağlıdır ve varsayılan olarak kapalıdır. `DO_NOT_TRACK=1` ya da `FCODE_TELEMETRY=0` tanılamayı global olarak kapatır. Yerel kullanım muhasebesi yerel bir SQLite `TelemetryStore` içinde yaşar; OTLP dışa aktarımı isteğe bağlıdır ve varsayılan olarak kapalıdır. Portal ve blog statik sayfalardır ve varlıkları kendi sunucularından servis edilir; tek bir üçüncü taraf betik yüklerler: `ftooling.dev` üzerinde Microsoft Clarity. Tarayıcı Do Not Track ya da Global Privacy Control gönderiyorsa o da yüklenmez.

## `fcode`, çalışma zamanı tabanlı kodlama ajanlarından nasıl ayrılır?

<div class="post-answer">
<p><strong>Kısa yanıt:</strong> fcode statik ikililer ve paylaşılan olay kaynaklı günlük taşıyan yerel Rust tek daemon mimarisidir. Tipik çalışma zamanı tabanlı kodlama ajanları bir Node, Bun ya da Python uygulaması veya paketlenmiş bir çalışma zamanı gönderir ve durumu süreçte ya da istemci başına dökümlerde tutar. Projeler değişir; bu tabloyu evrensel bir sıralama değil, mimari farkları okumak için bir çerçeve olarak kullanın.</p>
</div>

<div class="post-compare" tabindex="0" role="region" aria-label="Yerel Rust tek daemon ile tipik çalışma zamanı tabanlı kodlama ajanlarının mimari karşılaştırması">

| Boyut | Yerel Rust tek daemon (`fcode`) | Tipik Node, Bun ya da Python çalışma zamanı tabanlı ajanlar |
| :--- | :--- | :--- |
| Çalışma zamanı bağımlılığı | Statik Rust ikilileri; bağımlılık ağacında Python, Node, LiteLLM ya da Electron çalışma zamanı yok; kaynaktan derleme için Rust 1.90+ (edition 2024) | Ana makine çalışma zamanı ya da paketlenmiş bir çalışma zamanı ister; paket yöneticisi ve yerel modül uygunluğu projeye göre değişir |
| Durum ve günlük modeli | Tek daemon `UNIQUE(session_id, seq)` taşıyan yalnızca ekleme yapılan SQLite WAL günlüğünün tek yazıcısıdır; CLI, TUI, masaüstü, MCP ve ACP aynı geçmişi oynatır | Sıklıkla süreç başına ya da istemci başına döküm durumu; bazı projeler yerel daemon veya veritabanı kullanır, bazıları yüzey başına ayrı geçmiş tutar |
| OS shell sandbox | Daemon’un yönettiği shell komutları tek bir fail-closed `sandbox-exec` yardımcısından geçer: Linux Landlock, macOS Seatbelt, Windows AppContainer | Geniş ölçüde değişir: izin listeleri, isteğe bağlı süreç yalıtımı, container sarmalayıcıları ya da devredilmiş sandbox; her host’ta garanti yoktur |
| Düzenleme doğrulaması | `LINE#HASH` her satırda SHA-256 özetinin ilk 8 küçük harfli onaltılık karakterini çapalar; tüm partiyi yazmadan önce doğrular ve araç çağrısı başına ön kontrol noktası saklar | Sıklıkla dize değiştirme ya da satır yaması; doğrulama, atomik değiştirme davranışı ve geri alma kapsamı uygulamaya göre değişir |
| Protokol desteği | `rmcp 3.14.0` üzerinde SHA-256 şema kilitli araçlarla stdio MCP sunucusu, `agent-client-protocol 5.9.0` üzerinde ACP, loopback HTTP/SSE, yerleşik `/swarm` | MCP yaygındır; ACP desteği daha seyrektir; taşıma ve şema davranışı projeye göre değişir |
| Alan paketleri | Yetenek alt kümeleri, `256 KiB` sınırlı bildirimsel paneller, host sahipli çizim ve çalışma alanını devralan stdio MCP köprüleriyle Vertical Pack v2 manifesti | Eklenti ya da uzantı API’leri, MCP sunucuları veya özel araç kayıtları; arayüz sandbox’ı ve yetenek denetimi değişir |
| Sürüm sınırı | Linux, macOS ve Windows için SHA-256 özetleriyle doğrulanan kararlı kurulumlar (`v1.0.7` kararlı Latest) | Dağıtım modeli değişir: npm/pip kurulumu, bağımsız çalışma zamanı ya da satıcı yönetimli hizmet |
| Lisans | AGPL-3.0-or-later | Projeye göre değişir: MIT, Apache-2.0, kaynağı açık ya da tescilli |

</div>

Karşılaştırma yaygın bir biçimi anlatır, hüküm vermez. Bazı çalışma zamanı tabanlı ajanlar yerel bir hizmet sarar, bazıları güçlü sandbox’lar gönderir ve çoğu MCP’yi iyi destekler. Bakılması gereken mimari farklar şunlardır: günlük nerede yaşıyor, hangi süreç ona sahip, dosya sistemi sınırını ne uyguluyor ve düzenleme aracı yazmadan önce içeriği doğruluyor mu?

## Yerel Rust’ın gerçek takasları neler?

<div class="post-answer">
<p><strong>Kısa yanıt:</strong> yerel Rust statik ikililer, tek yazıcı, öngörülebilir bellek davranışı ve açık hata kipleri kazandırır. Bedeli daha yavaş derlemeler, platforma özel imzalama ve sandbox testlerinde daha fazla iş ve daha sıkı bağımlılık ile şema denetimidir.</p>
</div>

### Derleme süreleri

Rust çalışma alanı bir betik çalışma zamanından daha yavaş derlenir. `fcode` Rust 1.90+ ve edition 2024 ister; daemon, CLI, TUI, masaüstü uygulaması, MCP ve ACP yüzeylerinin sürüm derlemesi `npm install` ya da `pip install -e .` işleminden daha ağırdır. Bu maliyet katkıcılara ve CI’ya düşer. Karşılığında kullanıcılar statik ikililer indirir ve makinede bir dil çalışma zamanına ihtiyaç duymaz. Depoya işlenmiş v1.0.6 benchmark anlık görüntüsü Ubuntu çalıştırıcısında `fcode --version` için 1.27 ms sıcak medyan ve daemon boşta RSS için 15.1 MiB kaydetti; ancak bunlar aynı çalıştırıcıda ölçülmüş, uyarıları olan sayılardır, evrensel bir sıralama değildir.

### Platformlar arası imzalama

Yerel masaüstü dağıtımının bir imzalama kuyruğu vardır. SignPath Foundation fcode’u ücretsiz açık kaynak kod imzalama için onayladı ve GitHub Actions test imzalaması doğrulandı. Üretim Authenticode imzalaması yalnızca SignPath HSM sürüm sertifikası verildiğinde etkinleşir. O zamana kadar sürüm dosyaları imzasızdır ve `SHA256SUMS.txt` ile doğrulanır; kurulum betikleri `PATH`’e dokunmadan önce özet dosyasını doğrular. Bu dürüst bir durumdur ama yalnızca web üzerinden çalışan bir araçtan daha fazla operasyon işi demektir.

### Windows ACL uç durumları

Windows AppContainer tek bir API çağrısı değildir. Çalışma alanına özel profil, çalışma alanı ve kapsamlı geçici dizin için yazma ACL’leri, araç zinciri kökleri için okuma/çalıştırma, üst dizinlerde kalıtımsız geçiş bilgisi, asgari mount-manager sorgu erişimi ve veri tutmayan `\\.\NUL` için `0x20` çalıştırma biti olmadan en iyi çabayla okuma/yazma erişimi verir. ACL birleştirmesi `SE_DACL_PROTECTED` ve NULL DACL’leri korumak zorundadır. Bu ayrıntıların her biri gerçek Windows CI testi ve `WRITE_DAC` yokken fail-closed bir yol ister.

### `rmcp` şema kilidi

MCP sunucusu `rmcp 3.14.0` üzerine kuruludur. Araç şemaları `schema-lock.json` içinde SHA-256 ile kilitlenir ve derleme ile test zamanında doğrulanır. Bağımlılık ya da araç şeması değişikliği kilidi güncellemeyi ve protokol uyumluluğunu incelemeyi gerektirir. Görüşülen MCP protokolü `2025-03-26`, `2025-06-18`, `2025-11-25` ve `2026-07-28` sürümlerini destekler. ACP `agent-client-protocol 5.9.0` üzerine kuruludur. Şemaları kilitlemek araç kaymasını önler; aynı zamanda yükseltmeleri bilinçli iş haline getirir.

### Bulut IDE ne zaman daha uygun olur?

fcode yerel bir araçtır. Ekip yönetimli uzak hesaplama, tarayıcı ya da ince istemci erişimi, merkezi yönetim ve faturalama, barındırılan arama ve dizinleme, sıfır yerel kurulum, satıcı yönetimli model kotaları ya da aynı çalışma alanında gerçek zamanlı çok kullanıcılı işbirliği istiyorsa bulut IDE daha iyi bir seçim olabilir. fcode ise yerel ikililer, yerel anahtarlar, yerel oturumlar, yeniden oynatılabilir günlükler, işletim sistemi düzeyinde shell sınırı, incelenebilir AGPL kaynağı ve loopback yerel sağlayıcılar kadar uzak modellerle de çalışan bir araç isteyen mühendisler için uygundur.

<div class="post-warstory">

<p class="post-box-title">Takas saha notu: yerel öncelikli sözün bakım maliyeti</p>

v1.0.7 sürüm adayı denetimleri (rc.2 ile rc.4 arası), yerel öncelikli sınırın bir slogan değil bakım taahhüdü olduğunu en açık gösteren örnektir. Windows AppContainer yardımcısı çalışma alanı için tek ACE eklerken `SE_DACL_PROTECTED` ve NULL DACL’leri korumak zorundaydı; `\\.\NUL` izni de Git for Windows’un `NUL` açabilmesi için cihaz erişimini gevşetmeden `0x20` çalıştırma bitini dışarıda bırakmalıydı. `ask` kipindeki Python onay yolunun ikinci bir kip denetimine ihtiyacı vardı; böylece oturum onayı `swarm-auto` kipine geçince yaşayamazdı (CWE-863). SSH ve WSL oturumları bu istisnayı tamamen reddetmeliydi, çünkü uzak yürütme yerel sandbox’ı paylaşmıyordu (CWE-693). Etkin depo seçimi her ilke kurulumundan önce kanonik yeniden doğrulama ister; aksi halde sembolik bağlantı takası çalışma alanından kaçabilirdi (CWE-61). Masaüstü tarafında yerel Tauri köprüsü HTTP 409 `SessionBusy` yanıtını `status: 0` yapıyordu; yapılandırılmış hata kodu durumdan bağımsız tanınana kadar kuyruk kurtarması çalışmadı. Bu hataların hiçbiri mutlu yol demosunda görünmez. Hepsi mimarinin sahiplendiğini söylediği sınırın tam üzerinde oturur.

</div>

## Bugün ne yayınlanıyor?

fcode Linux, macOS ve Windows için kurulum ve özet dosyalarıyla platformlar arası GA üründür. Güncel kararlı sürüm `/release.json` içinde canlı izlenir (`v1.0.7` Latest’tir). `fsecurity`, `fmath` ve `freverse` `SHA256SUMS.txt` ile Linux v0.1.0 önizleme dosyaları yayınlar; `vertical-template` ikili dosya içermeyen bir v0.1.0 kaynak sürümü yayınlar.

Günlük şeması tek oturuşta incelenebilecek kadar küçüktür: `sessions` ve yalnızca ekleme yapılan `events` tablosu, `PRAGMA user_version` ile ileriye taşınır. Daemon SQLite’ı WAL kipinde, `synchronous=NORMAL`, `foreign_keys=ON`, `wal_autocheckpoint=1000` ve 5 saniyelik `busy_timeout` ile açar:

```rust
self.conn.busy_timeout(Duration::from_secs(5))?;
self.conn
    .query_row("PRAGMA journal_mode=WAL", [], |row| row.get(0))?;
self.conn.pragma_update(None, "synchronous", "NORMAL")?;
self.conn.pragma_update(None, "foreign_keys", "ON")?;
self.conn.pragma_update(None, "wal_autocheckpoint", 1000)?;
```

Kaynak, kurulumlar ve özet dosyaları [github.com/ftooling/fcode](https://github.com/ftooling/fcode) adresinde. Ürün sınırları, güvenlik modeli, benchmark’lar ve protokol ayrıntıları <a href="https://ftooling.dev/fcode/tr/" target="_self">fcode dokümanlarında</a>.
