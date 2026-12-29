---
layout: post
locale: tr
title: Tek SQLite WAL daemon’u ve hash doğrulama
description: "fcode neden CLI, TUI, masaüstü, MCP ve ACP yüzeylerini tek yazıcılı SQLite WAL daemon’unda topluyor ve LINE#HASH düzenlemeleri eski hash’te nasıl reddediyor?"
date: 2026-12-23
updated: 2026-12-25
readingMinutes: 11
tags: [Rust, SQLite, Mimari]
cover: /tr/blog/covers/one-sqlite-wal-daemon-and-anchored-edits.png
---

fcode, Rust ile yazılmış yerel öncelikli açık kaynak bir kodlama ajanıdır. fcode’da CLI, Ratatui TUI, Tauri v2 masaüstü uygulaması, MCP istemcileri ve ACP istemcileri tek bir yerel daemon ile konuşur. Çoğu kodlama ajanı tek bir sohbet döngüsü olarak başlar; biri masaüstü uygulaması isteyince ikinci bir istemci eklenir. Terminal kendi dökümünü tutar, editör köprüsü bir başkasını tutar. Sonra bir çökme, hangi dosya düzenlemesinin gerçekten yapıldığı konusunda birbiriyle çelişen iki oturum geçmişi bırakabilir.

<figure class="post-screenshot">
  <img src="/demo/card/tui-welcome.webp" alt="fcode Ratatui terminal karşılama ekranı ve yerel oturum istemi." width="900" height="540" loading="lazy" decoding="async">
  <figcaption>Ratatui TUI başka bir ince istemcidir. Bu gerçek yakalama, aynı yerel fcode daemon modeline bağlı terminal yüzeyini gösterir.</figcaption>
</figure>

fcode bu daha pahalı tasarımın bedelini baştan öder. Oturum günlüğünün ve ajan döngüsünün sahibi tek bir yerel daemon’dur. CLI, Ratatui TUI, Tauri v2 masaüstü uygulaması, MCP istemcileri ve ACP istemcileri bu daemon’un istemcisidir. Hepsi aynı yalnızca ekleme yapılan SQLite günlüğünü loopback HTTP, Unix IPC ya da stdio üzerinden okur. TUI sürecinde ikinci bir geçmiş yoktur; yarım kalmış bir araç çağrısını görebilen istemci taraflı bir durum makinesi de yoktur.

<div class="post-tldr">

<p class="post-box-title">Öne çıkanlar</p>

- **Tek yazıcı, tek geçmiş.** `fcode.sqlite3` dosyasını yalnızca daemon açar; her yüzey günlüğü daemon API’leri üzerinden yeniden oynatır.
- **Düzenleme yazmadan önce doğrulanır.** `LINE#HASH` çapaları partinin tamamı için güncel dosya baytlarına karşı denetlenir; kaymış satır numarası `StaleAnchor` döndürür ve hiçbir şey yazılmaz.
- **Kontrol noktaları araç çağrısına bağlıdır.** `/undo`, ilgisiz dosyalara uzanmak yerine belirli oturum, tur ve çağrının önceki kopyasını geri yükler.
- **Kilitler `SIGKILL` sonrasında da temiz kalır.** Çalışma alanı değiştirme kilitleri süreç içi FIFO mutex ile dosya tanımlayıcısına bağlı işletim sistemi öğüt kilidini birleştirir; ölen daemon kalıcı kilit artığı bırakmaz.

</div>

<figure class="post-diagram">
<svg viewBox="0 0 860 260" role="img" aria-label="Beş fcode yüzeyi tek SQLite WAL daemon’una bağlanır; daemon LINE#HASH doğrulaması ve yazma öncesi kontrol noktaları üzerinden yazar.">
  <defs>
    <marker id="arrow-daemon-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="8" y="8" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="33" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">CLI</text>
  <rect x="8" y="58" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="83" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Ratatui TUI</text>
  <rect x="8" y="108" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="133" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Tauri v2 Masaüstü</text>
  <rect x="8" y="158" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="183" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">MCP istemcileri</text>
  <rect x="8" y="208" width="144" height="40" rx="4" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="80" y="233" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">ACP istemcileri</text>

  <path d="M 152 28 H 190 V 118 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon-tr)"></path>
  <path d="M 152 78 H 190 V 122 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon-tr)"></path>
  <path d="M 152 128 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon-tr)"></path>
  <path d="M 152 178 H 190 V 134 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon-tr)"></path>
  <path d="M 152 228 H 190 V 138 H 228" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon-tr)"></path>

  <rect x="232" y="58" width="220" height="150" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="342" y="92" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13">SQLite WAL daemon</text>
  <text x="342" y="114" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">tek yazıcı</text>
  <text x="342" y="134" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">events + sessions projeksiyonu</text>
  <text x="342" y="152" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">UNIQUE(session_id, seq)</text>
  <text x="342" y="176" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">loopback HTTP / IPC / stdio</text>

  <path d="M 452 108 H 516" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon-tr)"></path>
  <path d="M 452 162 H 516" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-daemon-tr)"></path>

  <rect x="520" y="74" width="328" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="684" y="102" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">LINE#HASH parti doğrulaması</text>
  <text x="684" y="122" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">line#first8 / önce tüm çapalar</text>

  <rect x="520" y="156" width="328" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="684" y="184" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Ön kontrol noktası + kilit</text>
  <text x="684" y="204" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">old.bin / meta.json / workspace guard</text>
</svg>
<figcaption>Beş yüzey, tek günlük ve yazma anında iki kapı: değişiklikten önce çapa doğrulaması, ardından kontrol noktası ve kanonik çalışma alanı kilidi.</figcaption>
</figure>

## Günlük tek doğruluk kaynağıdır

`fcode-memory::MemoryStore` her daemon için tek bir SQLite veritabanı açar (varsayılan `fcode.sqlite3`) ve açık pragma ayarlarıyla yapılandırır:

```rust
self.conn.busy_timeout(Duration::from_secs(5))?;
self.conn
    .query_row("PRAGMA journal_mode=WAL", [], |row| row.get(0))?;
self.conn.pragma_update(None, "synchronous", "NORMAL")?;
self.conn.pragma_update(None, "foreign_keys", "ON")?;
self.conn.pragma_update(None, "wal_autocheckpoint", 1000)?;
```

Çekirdek şema bilinçli olarak küçük kalır. Migration 1 bir `sessions` projeksiyon tablosu ve sert bir benzersizlik kısıtı taşıyan yalnızca ekleme yapılan bir `events` tablosu oluşturur:

```sql
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    at TEXT NOT NULL,
    schema_version INTEGER NOT NULL,
    kind_json TEXT NOT NULL,
    UNIQUE(session_id, seq)
);
```

Her oturum 1’den başlayan kesinlikle artan bir `seq` değerine sahiptir. Her geçiş tek bir SQLite işleminde olayları ekler ve `sessions` projeksiyonunu günceller (`append_events_and_summary` ve `append_event_and_summary`). Kısıt ihlali `EventConflict` döndürür ve hiçbir şey commit edilmez. Bir çökme, commit edilmiş bir tur olayını boşta bir projeksiyonun yanında bırakamaz. Şemalar `PRAGMA user_version` ile ileriye taşınır; v1.0.6 oturum başına notlar için migration 5’i getirir ve bu notlar oturumla birlikte zincirleme silinir.

İstemciler veritabanını asla açmaz. Daemon’u çağırırlar. TUI, daemon ile HTTP ve SSE konuşan bir Ratatui istemcisidir. Masaüstü uygulaması yalnızca loopback `/api/v1` yollarını ileri taşıyan dar bir Tauri komut izin listesinden geçer. Oynatım her yüzeyde aynı görünür, çünkü oynatımın kendisi günlüktür.

Takas açık: tek daemon tek koordinasyon noktasıdır. Proje bunu kabul eder, çünkü alternatif terminal, webview ve editör eklentisi arasında dağıtılmış durumdur ve tek yazıcıdan daha zor akıl yürütülür. Daemon varsayılan olarak loopback’e bağlanır. Loopback dışı bağlanmalar hem `FCODE_ALLOW_REMOTE_API=1` hem de bearer token ister; API loopback’te token doğrulaması yapmaz. Model, tek makinede tek güvenilir kullanıcıdır.

## Turlar çağırandan uzun yaşar, tersi değil

v1.0.5’e kadar HTTP üzerinden gönderilen bir istem pratikte istek geleceğine bağlıydı. Masaüstü penceresini kapatmak, host’taki daemon çalışmaya devam ederken çağıranı düşürebiliyordu. v1.0.6 tur sahipliğini değiştirdi (`docs/adr/0018-detached-turns-and-workspace-mutation-locks.md`):

- `POST /api/v1/sessions/{id}/prompt` ön plan tur yuvalarını eşzamanlı olarak ayırır, ardından daemon’a ait bir Tokio görevi başlatır.
- HTTP çağıranları bir watch kanalını bekler. HTTP geleceğini düşürmek yalnızca bekleyeni düşürür.
- Çağıranlar `async: true` gönderebilir, bir `turnId` alabilir, `GET /api/v1/sessions/{id}/turn` ile yoklayabilir ve olayları önce abone olan SSE akışıyla oynatabilir.
- Sonlanma geçişleri `end_session` ile aynı kilit altında sahiplenilir; böylece `SessionEnded` her zaman son olaydır.

Her araç çağrısı gönderilmeden önce günlükte ileri yazma kaydı alır. Çökmeden sonra başlangıç kurtarması eşleşmemiş kayıtları `ToolCallCompleted { ok: false }` ile kapatır ya da sonucu `indeterminate` olarak işaretler. Yetim kalmış bir yan etkiyi asla yeniden çalıştırmaz. Dosya sistemi yazması süreç ölmeden önce tamamlanmış da olabilir, tamamlanmamış da; günlük geri alma yapılmış gibi davranmak yerine bunu söyler.

## LINE#HASH düzenlemeleri kaymış çapada fail-closed davranır

Metin düzenlemeleri ajanların işi en sık bozduğu yerdir. Model 10 ile 20. satırları okur, başka bir şey 12. satırı değiştirir ve sonraki yazma eski satır numaralarını kaymış bir dosyaya uygular.

`fcode-tools/src/hash_edit.rs` her satırı `line#hash` biçiminde adresler; hash, satır içeriğinin satır sonu olmadan SHA-256 özetinin ilk sekiz küçük harfli onaltılık karakteridir. Okuma görünümü şöyle çizilir:

```text
   1#72879bbc|fn main() {
   2#07babcbd|    run();
```

Bir düzenleme partisi bu çapalara bağlı `Replace`, `Delete` ya da `InsertAfter` işlemlerinden oluşan bir listedir. `apply_edits` dosyayı bir kez okur, boş listeleri ve yinelenen çapaları reddeder, ardından her çapayı tek bir bayta dokunmadan önce geçerli satır içeriğine göre doğrular. Uyuşmazlık `StaleAnchor { expected, actual }` döndürür ve hiçbir şey yazılmaz. Aralık dışındaki satır numaraları `LineOutOfRange` döndürür.

Başka bir yazıcı okuma ile düzenleme arasında satırı kaydırdığında modelin gördüğü hata yolu şöyledir:

```diff
- okuma görünümü: 12#173e4451|    let retries = 3;
+ güncel dosya:    12#a81c1972|    let retries = 5;

  düzenleme:       Replace { anchor: 12#173e4451, text: "    let retries = 8;" }
  sonuç:           StaleAnchor { expected: "173e4451", actual: "a81c1972" }
  yazma durumu:    0 bayt değişti
```

Tüm parti doğrulandıktan sonra bile önce satır vektörünün kopyası alınır, işlemler ters satır sırasıyla uygulanır (böylece önceki eklemeler sonraki indeksleri kaydırmaz), CRLF ya da sondaki satır sonu biçimi geri getirilir, dosyanın özgün izinleri korunur ve yazma UUIDv7 ile adlandırılan geçici bir dosya üzerinden yapılıp hedefin üzerine taşınır:

```rust
let temp = parent.join(format!(".fcode-edit-{}.tmp", Uuid::now_v7()));
fs::write(&temp, bytes)?;
fs::set_permissions(&temp, permissions)?;
fs::rename(&temp, path)?;
```

Windows’ta `std::fs::rename` atomik değiştirme ilkel öğesi sunmaz. Yeniden adlandırma başarısız olduğunda kod yalnızca geçici dosyayı siler ve hatayı yukarı taşır. Özgün dosya dokunulmadan kalır. Değiştirme semantiği daha zayıf bir platformda özgün dosyayı riske atmaktansa fail-closed davranmak daha iyidir.

Gönderici bir dosyayı değiştirmeden önce `CheckpointStore` önceki kopyayı `<data-dir>/checkpoints/<session>/<turn>/<call>/` altına `meta.json` ve dosya var olduysa `old.bin` ile yazar. Yol, üst dizin, kök ya da sürücü öneki bileşeni içermeden çalışma alanının içinde olmalıdır; dosya sınırı 16 MiB’dir; dizinler Unix’te `0700`, kontrol noktası baytları `0600` kipini alır. Geri alma çağrıları ters yazma sırasıyla geri yükler; böylece `/undo` ve masaüstü diff incelemesi, değişikliği yapan tam araç çağrısına sınırlıdır ve ilgisiz dosyalara dokunamaz.

<div class="post-warstory">

<p class="post-box-title">Saha notu: yazma ortasında SIGKILL ve reddedilen çift geçmiş tasarımları</p>

Tek daemon üzerindeki birden çok oturum aynı depoyu hedefleyebilir. Git’in `.git/index.lock` dosyası öğüt niteliğindedir ve sıraya sokmak yerine hata verir; hiçbir şey onları sıraya sokmazsa iki dosya aracı yazmaları iç içe geçirebilir. `crates/fcode-daemon/src/workspace_lock.rs` içindeki `WorkspaceLockRegistry`, kilitleri `gix` ile bulunan kanonik depo köküne göre anahtarlar; git deposu olmayan çalışma alanlarında kanonik çalışma dizinine düşer. Her kök, süreç içi FIFO zaman uyumsuz mutex ile daemon veri dizini altındaki bir `.guard` yan dosyası üzerindeki işletim sistemi öğüt dosya kilidini (`fs2`) birleştirir. Değiştirici araçlar koruyucuyu tüm araç çağrısı boyunca tutar, sınırlı 30 saniyelik bir beklemeyle sıraya girer ve ardından yapılandırılmış bir `workspace_lock_busy` hatası döndürür.

Dosya kilidi açık bir dosya tanımlayıcısına bağlıdır. `SIGKILL` geldiğinde çekirdek tanımlayıcıyı kapatır ve öğüt kilidi serbest bırakır; böylece yeniden başlayan daemon kökü hemen alabilir, elle kilit silmek gerekmez. Kayıt defteri başlangıcında, üzerinde tutulan öğüt kilit bulunmayan `.guard` yan dosyaları temizlenir. v1.0.6 entegrasyon testi `sigkill_mid_mutation_recovers_journal_and_leaves_no_stale_locks` tüm zinciri gerçek süreçlerle sınar: geçici bir depoda yavaş ve başarısız bir `pre-commit` kancasıyla daemon başlatır, ikinci bir oturumu aynı kanonik kilitte sıraya sokar, daemon sürecini öldürür, ayrılmış git kancasının bitmesini bekler, aynı veri dizininde yeniden başlatır ve `.git/index.lock` dosyasının gittiğini, `workspace-locks` listesinin boş olduğunu, yetim yazmanın asla yeniden oynatılmadığını ve iki oturumun da günlük üzerinden kurtarıldığını doğrular.

Reddedilen alternatifler de tasarımın parçası. TUI ya da masaüstü sürecinde ikinci bir döküm tutmadık, çünkü bir çökmeden sonra iki geçmiş çelişir ve aralarında tarafsız bir hakem yoktur. Çok yazıcılı CRDT ya da makineler arası eşitleme katmanı kurmadık, çünkü ürün sınırı tek yerel dosya sisteminde tek güvenilir kullanıcıdır. Kesintiye uğramış bir yan etkiyi geri alınmış saymadık. Başlangıç kurtarması `indeterminate` kaydeder ve yetim çağrıyı yeniden çalıştırmayı reddeder. Bu yanıt sahte bir geri almadan daha az rahatlatıcıdır ve doğrudur.

</div>

## CI ölçümleri ne söylüyor

Depoya işlenmiş `benchmarks/results.json`, GitHub tarafından barındırılan Ubuntu ve Windows çalıştırıcılarında v1.0.6 koşusunu kaydeder (şema 1, üretim zamanı `2026-12-23T17:46:35Z`, commit `e1b15f2`, iş akışı koşusu [51396888809](https://github.com/ftooling/fcode/actions/runs/51396888809)). Sayıları evrensel bir liderlik tablosu değil, aynı çalıştırıcıda eşleştirilmiş bir anlık görüntü olarak değerlendirin.

<div class="post-compare" tabindex="0" role="region" aria-label="Ölçülmüş fcode v1.0.6 benchmark sonuçları">

| Ölçüm | Değer | Bağlam |
| :--- | ---: | :--- |
| `fcode --version` sıcak medyan | 1.27 ms | Ubuntu çalıştırıcısı, hyperfine 2.0.0, rustc 1.100.1 |
| `fcode --version` soğuk medyan | 1.33 ms | 5 koşu, ısınma yok |
| `fcode --version` tepe RSS | 4.1 MiB | Ubuntu çalıştırıcısı |
| `fcode --version` sıcak medyan | 30.92 ms | Windows çalıştırıcısı |
| Daemon boşta RSS | 15,496 KiB (15.1 MiB) | İç mikro benchmark |
| 10 oturumla daemon RSS | 16,456 KiB (16.1 MiB) | İç mikro benchmark |
| Hash okuma, 20k satır | 2.00 ms | Ubuntu iç mikro benchmark |
| 200 atomik LINE#HASH düzenlemesi | 4.32 ms (46,269 edits/s) | Ubuntu iç mikro benchmark |
| Windows hash okuma / düzenleme verimi | 2.05 ms / 30,276 edits/s | Windows iç mikro benchmark |
| Depo arama medyanı | 38.90 ms | Ubuntu iç mikro benchmark |
| Süreç içi MCP gönderimi medyanı | 0.42 ms | Ubuntu iç mikro benchmark |
| SQLite WAL + sqlite-vec + FTS5 RRF (`k=60`) | 2.72 ms | Ubuntu iç mikro benchmark |
| CLI rakipleri, sıcak `--version` medyanı | opencode 105.09 ms; claude 11.66 ms; codex 42.10 ms; aider 823.50 ms; gemini 1665.54 ms | Aynı CI işi, Ubuntu |

</div>

Bu sayıların yanında taşınması gereken uyarılar: çalıştırıcılar paylaşımlı GitHub VM’leri, rakip sürümleri değişir (bu koşuda `opencode v2.6.4`, `claude 2.1.357`, `codex-cli 0.180.0`, `gemini 0.74.1`, `aider 0.86.2`) ve mikro benchmark’lar model çıkarımı olmadan adı geçen kod yollarını ölçer. Sayfa önbelleği soğuk bir geliştirici dizüstünde soğuk başlangıç, sıcak CI medyanıyla eşleşmez. CLI karşılaştırmasını Ubuntu’da `scripts/bench-compare.sh benchmarks/results.json` ile ya da Windows’ta `scripts/bench-compare-windows.ps1` ile yeniden üretin.

## Koruduğumuz sınırlar

- Tek daemon tek yazıcıdır. Çok yazıcılı CRDT, makineler arası eşitleme ve istemci taraflı çevrimdışı günlük yoktur.
- SQLite WAL yerel bir dosya sistemi varsayar. Ağ paylaşımı desteklenen bir günlük konumu değildir.
- Günlük kalıcı niyeti ve uzlaştırmayı garanti eder; kesintiye uğramış bir yan etkinin geri alındığını iddia etmez. `indeterminate` gerçek bir yanıttır.
- Kontrol noktaları git commit’leri değil, dosya önceki kopyalarıdır. Oturum, tur ve araç çağrısına göre kapsamlanır ve depo geçmişinizle değil, veri diziniyle birlikte sona erer.
- `LINE#HASH`, yazma anındaki bir içerik denetimidir. Kilit değildir: çalışma alanı değiştirme kilidi onları sıraya sokmadıkça iki oturum okuma ile yazma arasında yine yarışabilir.

Bunların hepsi herkese açık kaynakta, [github.com/ftooling/fcode](https://github.com/ftooling/fcode) adresinde. İlgili dosyalar: `crates/fcode-memory/src/store.rs`, `crates/fcode-tools/src/hash_edit.rs`, `crates/fcode-daemon/src/checkpoints.rs`, `crates/fcode-daemon/src/workspace_lock.rs` ve `crates/fcode-daemon/tests/v106.rs`. Komut yüzeyinin tamamı, ürün sınırları ve kurulum adımları için <a href="https://ftooling.dev/fcode/tr/" target="_self">fcode dokümanlarını</a> okuyun.
