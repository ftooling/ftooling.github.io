---
layout: post
locale: tr
title: Tek SQLite WAL daemon’u ve hash doğrulamalı düzenlemeler
description: "fcode neden CLI, Ratatui TUI, Tauri v2 masaüstü, MCP ve ACP istemcilerini tek yazıcılı bir daemon’un arkasında topluyor; LINE#HASH düzenlemeleri dosya kaydığında neden fail-closed davranıyor; kontrol noktaları ve SIGKILL kilit kurtarması bu çizgiyi nasıl koruyor."
date: 2026-12-23
readingMinutes: 10
tags: [Rust, SQLite, Mimari]
---

Çoğu kodlama ajanı tek bir sohbet döngüsü olarak başlar ve biri masaüstü uygulaması isteyince ikinci bir istemci ekler. Sonra terminal kendi dökümünü tutar, editör köprüsü bir başkasını tutar ve bir çökme, hangi dosya düzenlemesinin gerçekten yapıldığı konusunda birbiriyle çelişen iki oturum geçmişi bırakır.

fcode daha pahalı tasarımı baştan seçiyor: oturum günlüğünün ve ajan döngüsünün sahibi tek bir yerel daemon var; her yüzey o daemon’un istemcisi. CLI, Ratatui TUI, Tauri v2 masaüstü uygulaması, MCP istemcileri ve ACP istemcileri aynı yalnızca ekleme yapılan SQLite günlüğünü loopback HTTP, Unix IPC ya da stdio üzerinden okur. TUI sürecinde ikinci bir geçmiş yok. Yarım kalmış bir araç çağrısını gözlemleyebilen istemci taraflı bir durum makinesi yok.

Bu yazı daemon’un nasıl yazdığını, hash ile doğrulanan düzenlemelerin dosya kaydığında neden fail-closed davrandığını, yazma öncesi kontrol noktalarının `/undo` işlemini nasıl kesinleştirdiğini ve süreç bir değiştirici araç çağrısının ortasında `SIGKILL` aldığında neler olduğunu anlatıyor. Sonunda `benchmarks/results.json` içindeki ölçülmüş sayılar, ölçüm tarihleri ve uyarılarıyla birlikte yer alıyor.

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

Şema çekirdekte bilinçli olarak küçük. Migration 1 bir `sessions` projeksiyon tablosu ve sert bir benzersizlik kısıtı taşıyan yalnızca ekleme yapılan bir `events` tablosu oluşturur:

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

Her oturum 1’den başlayan kesinlikle artan bir `seq` değerine sahip. Her geçiş olayları ekler ve `sessions` projeksiyonunu tek bir SQLite işleminde günceller (`append_events_and_summary` ve `append_event_and_summary`). Kısıt ihlali `EventConflict` döndürür ve hiçbir şey commit edilmez. Bir çökme, commit edilmiş bir tur olayını boşta bir projeksiyonun yanında bırakamaz. Şemalar `PRAGMA user_version` ile ileriye taşınır; v1.0.6 oturum başına notlar için migration 5’i getirir ve bu notlar oturumla birlikte zincirleme silinir.

İstemciler veritabanını asla açmaz. Daemon’u çağırırlar. TUI, daemon ile HTTP ve SSE konuşan bir Ratatui istemcisi; masaüstü uygulaması ise yalnızca loopback `/api/v1` yollarını ileten dar bir Tauri komut izin listesinden geçer. Oynatım her yüzeyde aynıdır çünkü oynatım günlüğün kendisidir.

Takas dürüst: tek daemon tek bir koordinasyon noktasıdır. Proje bunu kabul eder, çünkü alternatif terminal, webview ve editör eklentisi arasında dağıtılmış durumdur ve tek yazıcıdan daha zor akıl yürütülür. Daemon varsayılan olarak loopback’e bağlanır. Loopback dışı bağlanmalar hem `FCODE_ALLOW_REMOTE_API=1` hem de bearer token ister; API loopback’te token doğrulaması yapmaz, yani model tek makinede tek güvenilir kullanıcıdır.

## Turlar çağırandan uzun yaşar, tersi değil

v1.0.5’e kadar HTTP üzerinden gönderilen bir istem pratikte istek geleceğine bağlıydı. Masaüstü penceresini kapatmak, host’taki daemon çalışmaya devam ederken çağıranı düşürebiliyordu. v1.0.6 tur sahipliğini değiştirdi (`docs/adr/0018-detached-turns-and-workspace-mutation-locks.md`):

- `POST /api/v1/sessions/{id}/prompt` ön plan tur yuvalarını eşzamanlı olarak ayırır, ardından daemon’a ait bir Tokio görevi başlatır.
- HTTP çağıranları bir watch kanalını bekler. HTTP geleceğini düşürmek yalnızca bekleyeni düşürür.
- Çağıranlar `async: true` gönderebilir, bir `turnId` alabilir, `GET /api/v1/sessions/{id}/turn` ile yoklayabilir ve olayları önce abone olan SSE akışıyla oynatabilir.
- Sonlanma geçişleri `end_session` ile aynı kilit altında sahiplenilir; böylece `SessionEnded` her zaman son olaydır.

Her araç çağrısı gönderilmeden önce günlükte ileri yazma kaydı alır. Çökmeden sonra başlangıç kurtarması eşleşmemiş kayıtları `ToolCallCompleted { ok: false }` ile kapatır ya da sonucu `indeterminate` olarak işaretler. Yetim kalmış bir yan etkiyi asla yeniden çalıştırmaz. Dosya sistemi yazması süreç ölmeden önce tamamlanmış da olabilir, tamamlanmamış da; günlük geri alma yapılmış gibi davranmak yerine bunu söyler.

## LINE#HASH düzenlemeleri fail-closed çalışır

Metin düzenlemeleri ajanların işi en sık bozduğu yerdir: model 10 ile 20. satırları okur, başka bir şey 12. satırı değiştirir ve sonraki yazma eski satır numaralarını kaymış bir dosyaya uygular.

`fcode-tools/src/hash_edit.rs` her satırı `line#hash` biçiminde adresler; hash, satır içeriğinin satır sonu olmadan SHA-256 özetinin ilk sekiz küçük harfli onaltılık karakteridir. Okuma görünümü şöyle çizilir:

```text
   1#2b1c9f04|fn main() {
   2#8a30d7e1|    run();
```

Bir düzenleme partisi bu çapalara bağlı `Replace`, `Delete` ya da `InsertAfter` işlemlerinden oluşan bir listedir. `apply_edits` dosyayı bir kez okur, boş listeleri ve yinelenen çapaları reddeder, ardından her çapayı tek bir bayta dokunmadan önce geçerli satır içeriğine göre doğrular. Uyuşmazlık `StaleAnchor { expected, actual }` döndürür ve hiçbir şey yazılmaz. Aralık dışındaki satır numaraları `LineOutOfRange` döndürür.

Tüm parti doğrulandıktan sonra bile satır vektörünün kopyası alınır, işlemler ters satır sırasıyla uygulanır (böylece önceki eklemeler sonraki indeksleri kaydırmaz), CRLF ya da sondaki satır sonu biçimi geri getirilir, dosyanın özgün izinleri korunur ve yazma UUIDv7 ile adlandırılan geçici bir dosya üzerinden yapılıp hedefin üzerine taşınır:

```rust
let temp = parent.join(format!(".fcode-edit-{}.tmp", Uuid::now_v7()));
fs::write(&temp, bytes)?;
fs::set_permissions(&temp, permissions)?;
fs::rename(&temp, path)?;
```

Windows’ta `std::fs::rename` atomik değiştirme ilkel öğesi sunmaz. Yeniden adlandırma başarısız olduğunda kod yalnızca geçici dosyayı siler ve hatayı yukarı taşır. Özgün dosya dokunulmadan kalır. Değiştirme semantiği daha zayıf bir platformda özgün dosyayı riske atmaktansa fail-closed davranmak daha iyidir.

Gönderici bir dosyayı değiştirmeden önce `CheckpointStore` önceki kopyayı `<data-dir>/checkpoints/<session>/<turn>/<call>/` altına `meta.json` ve dosya var olduysa `old.bin` ile yazar. Yol, üst dizin, kök ya da sürücü öneki bileşeni içermeden çalışma alanının içinde olmalıdır; dosya sınırı 16 MiB’dir; dizinler Unix’te `0700`, kontrol noktası baytları `0600` kipini alır. Geri alma çağrıları ters yazma sırasıyla geri yükler; böylece `/undo` ve masaüstü diff incelemesi, değişikliği yapan tam araç çağrısına sınırlıdır ve ilgisiz dosyalara dokunamaz.

## Yazmanın ortasında SIGKILL

Tek daemon üzerindeki birden çok oturum aynı depoyu hedefleyebilir. Git’in `.git/index.lock` dosyası öğüt niteliğindedir ve sıraya sokmak yerine hata verir; hiçbir şey onları sıraya sokmazsa iki dosya aracı yazmaları iç içe geçirebilir.

`crates/fcode-daemon/src/workspace_lock.rs` içindeki `WorkspaceLockRegistry`, kilitleri `gix` ile bulunan kanonik depo köküne göre anahtarlar; git deposu olmayan çalışma alanlarında kanonik çalışma dizinine düşer. Her kök, süreç içi FIFO zaman uyumsuz mutex ile daemon veri dizini altındaki bir `.guard` yan dosyası üzerindeki işletim sistemi öğüt dosya kilidini (`fs2`) birleştirir. Değiştirici araçlar (`write_file`, `edit_file`, `delete_file` ve `run_command` içindeki değiştirici `git` alt komutları) koruyucuyu tüm araç çağrısı boyunca tutar.

Çekişme sınırlı 30 saniyelik bir beklemeyle sıraya girer ve sonra yapılandırılmış bir hata döndürür:

```text
workspace_lock_busy: repository `<root>` is locked by another session; retry after the current mutation completes
```

Dosya kilidi açık bir dosya tanımlayıcısına bağlıdır. `SIGKILL` geldiğinde çekirdek tanımlayıcıyı kapatır ve öğüt kilidi serbest bırakır; böylece yeniden başlayan daemon kökü hemen alabilir, elle kilit silmek gerekmez. Kayıt defteri başlangıcında, üzerinde tutulan öğüt kilit bulunmayan `.guard` yan dosyaları temizlenir. Öğüt kilit tutulmuyorsa `.guard` dosyası asla tutuluyor sayılmaz.

v1.0.6 entegrasyon testi `sigkill_mid_mutation_recovers_journal_and_leaves_no_stale_locks` tüm zinciri gerçek süreçlerle sınar:

1. Yavaş ve başarısız olan bir `pre-commit` kancası ve eşzamansız olarak değiştirici bir git komutu gönderen sahte bir modelle, geçici bir depoya karşı gerçek bir daemon başlatır.
2. İkinci bir oturum aynı kanonik depo kilidinde sıraya girer ve ilk oturum kilidi tutarken yazması çalışmaz.
3. Test daemon sürecinde `kill()` çağırır, ayrılmış git kancasının bitmesini bekler ve `.git/index.lock` dosyasının gittiğini doğrular.
4. Daemon’u aynı veri dizininde yeniden başlatır, `workspace-locks` listesinin boş olduğunu doğrular, sıraya girmiş yetim yazmanın asla yeniden oynatılmadığını doğrular ve iki oturumun da günlük üzerinden kurtarıldığını denetler.

Tasarımın en çok güvendiğim parçası bu test. Kilit kurtarma kayıtlarını yazmak ucuz, yanlış yapmak kolay; süreci CI içinde öldürmek ise tek inandırıcı denetim.

## CI ölçümleri ne söylüyor

Depoya işlenmiş `benchmarks/results.json`, GitHub tarafından barındırılan Ubuntu ve Windows çalıştırıcılarında v1.0.6 koşusunu kaydeder (şema 1, üretim zamanı `2026-12-23T17:46:35Z`, commit `e1b15f2`, iş akışı koşusu [51396888809](https://github.com/ftooling/fcode/actions/runs/51396888809)). Sayıları evrensel bir liderlik tablosu değil, aynı çalıştırıcıda eşleştirilmiş bir anlık görüntü olarak değerlendirin.

Ubuntu çalıştırıcısından seçilmiş medyanlar (`hyperfine 2.0.0`, `rustc 1.100.1`):

| Ölçüm | Değer |
| :--- | ---: |
| `fcode --version` sıcak medyan | 1.27 ms |
| `fcode --version` soğuk medyan (5 koşu, ısınma yok) | 1.33 ms |
| `fcode --version` tepe RSS | 4.1 MiB |
| `opencode --version` sıcak medyan | 105.09 ms |
| `claude --version` sıcak medyan | 11.66 ms |
| `codex --version` sıcak medyan | 42.10 ms |
| `aider --version` sıcak medyan | 823.50 ms |
| `gemini --version` sıcak medyan | 1665.54 ms |

Aynı işten iç mikro benchmark’lar:

| Metrik | Değer |
| :--- | ---: |
| Daemon boşta RSS | 15,496 KiB (15.1 MiB) |
| 10 oturumla daemon RSS | 16,456 KiB (16.1 MiB) |
| Hash okuma, 20k satır | 2.00 ms |
| 200 atomik LINE#HASH düzenlemesi | 4.32 ms |
| Hash düzenleme verimi | 46,269 edits/s |
| Depo arama medyanı | 38.90 ms |
| Süreç içi MCP gönderimi medyanı | 0.42 ms |
| SQLite WAL + sqlite-vec + FTS5 RRF (`k=60`) medyanı | 2.72 ms |

Bu sayıların yanında taşınması gereken uyarılar: çalıştırıcılar paylaşımlı GitHub VM’leri, rakip sürümleri değişir (bu koşuda `opencode v2.6.4`, `claude 2.1.357`, `codex-cli 0.180.0`, `gemini 0.74.1`, `aider 0.86.2`) ve mikro benchmark’lar model çıkarımı olmadan adı geçen kod yollarını ölçer. Sayfa önbelleği soğuk bir geliştirici dizüstünde soğuk başlangıç, sıcak CI medyanıyla eşleşmez. Windows çalıştırıcısı `fcode --version` değerini sıcakta 30.92 ms ölçtü; iç Windows mikro benchmark’ları 2.05 ms hash okuma ve 30,276 edits/s kaydetti. CLI karşılaştırmasını Ubuntu’da `scripts/bench-compare.sh benchmarks/results.json` ile ya da Windows’ta `scripts/bench-compare-windows.ps1` ile yeniden üretin.

## Koruduğumuz sınırlar

- Tek daemon tek yazıcıdır. Çok yazıcılı CRDT, makineler arası eşitleme ve istemci taraflı çevrimdışı günlük yoktur.
- SQLite WAL yerel bir dosya sistemi varsayar. Ağ paylaşımı desteklenen bir günlük konumu değildir.
- Günlük kalıcı niyeti ve uzlaştırmayı garanti eder; kesintiye uğramış bir yan etkinin geri alındığını iddia etmez. `indeterminate` gerçek bir yanıttır.
- Kontrol noktaları git commit’leri değil, dosya önceki kopyalarıdır. Oturum, tur ve araç çağrısına göre kapsamlanır ve depo geçmişinizle değil, veri diziniyle birlikte sona erer.
- `LINE#HASH`, yazma anındaki bir içerik denetimidir. Kilit değildir: çalışma alanı değiştirme kilidi onları sıraya sokmadıkça iki oturum okuma ile yazma arasında yine yarışabilir.

Bunların hepsi herkese açık kaynakta, [github.com/ftooling/fcode](https://github.com/ftooling/fcode) adresinde. İlgili dosyalar: `crates/fcode-memory/src/store.rs`, `crates/fcode-tools/src/hash_edit.rs`, `crates/fcode-daemon/src/checkpoints.rs`, `crates/fcode-daemon/src/workspace_lock.rs` ve `crates/fcode-daemon/tests/v106.rs`.
