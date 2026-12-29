---
layout: post
locale: tr
title: OS sandbox’ları ve kara kutu senaryoları
description: "fcode shell araçlarını Linux Landlock, macOS Seatbelt ve Windows AppContainer ile sınırlar; Python’suz crates/fcode-eval beş kara kutu senaryosunu çalıştırır."
date: 2026-12-25
readingMinutes: 12
tags: [Güvenlik, Sandbox, Test, Rust]
cover: /tr/blog/covers/os-sandboxing-and-black-box-evals.png
---

<div class="post-answer">
<p><strong>Kısa yanıt:</strong> fcode shell araçlarını işletim sistemi ilkelleriyle sınırlar: Linux Landlock, macOS Seatbelt ve Windows AppContainer, tek bir fail-closed sandbox-exec yardımcısının arkasında çalışır. Yerel Rust harness’ı crates/fcode-eval, beş kara kutu senaryosunu gerçek daemon ve CLI ikililerine karşı çalıştırır ve hiç Python çalışma zamanı kullanmadan CTRF JSON çıktısı üretir.</p>
</div>

fcode, shell araçlarını makinenizde çalıştıran yerel öncelikli Rust daemon’a sahip açık kaynak bir kodlama ajanıdır. `cargo` ya da `git` çalıştırabilen bir shell aracının araç zinciri dosyalarını okuması ve derleme çıktısı yazması gerekir. Aynı aracın SSH anahtarlarınızı değiştirmemesi, bulut kimlik bilgilerinizi okumaması ve ilke çevrimdışı dediğinde ağa çıkmaması gerekir. Yalnızca program adı izin listesi bu sınır için yetmez. Sınırı işletim sisteminin uygulaması gerekir.

v1.0.6 Linux shell komutlarını Landlock ile sınırlıyordu ve macOS ile Windows’ta fail-closed davranıyordu. v1.0.7 platform boşluğunu kapatıyor: daemon’un yönettiği shell yürütmesi artık tek bir `fcode-daemon sandbox-exec` yardımcısından geçiyor. Bu yardımcı Linux’ta Landlock uygular, macOS’ta Seatbelt’i `/usr/bin/sandbox-exec` üzerinden sarar ve Windows alt süreçlerini çalışma alanına özel bir AppContainer içinde başlatır. Yardımcı eksikse ya da sandbox kurulumu başarısız olursa komut 126 ile çıkar ve asla sandbox dışında çalışmaz.

Sürümün diğer yarısı, daemon’un ret ve eşzamanlılık altında doğru davrandığını nasıl kanıtladığımız. `crates/fcode-eval`, Python’suz, yerel Rust ile yazılmış bir kara kutu harness’ıdır. Gerçek daemon ve CLI ikililerini geçici git fikstürlerine ve loopback üzerindeki OpenAI uyumlu bir sahte sunucuya karşı başlatır, ardından CTRF uyumlu JSON karne üretir. Hiçbir şey iç `fcode-core` API’lerini içe aktarmaz; her doğrulama HTTP, CLI ya da disk sınırından geçer.

<div class="post-tldr">

<p class="post-box-title">Öne çıkanlar</p>

- **Tek yardımcı, üç işletim sistemi mekanizması.** Linux Landlock `HardRequirement` kullanır, macOS Seatbelt SBPL profili kullanır, Windows ise çalışma alanına özel AppContainer profili ve kapanışta öldüren Job Object kullanır.
- **Hata asla sandbox dışı çalıştırmaya dönmez.** Yardımcı eksikse ve kurulum hatalıysa çıkış kodu 126’dır; izinli araçlar yine proje tanımlı derleme betiklerini sınır içinde çalıştırabilir, düşmanca kod için VM ya da container kullanın.
- **Yerel eval’ler betik tutkalını kaldırır.** `fcode-eval` yalnızca Rust’tır, `stub` ya da `live` kipinde çalışır, `--filter` ve `--json` destekler ve CTRF uyumlu `schema_version: 1` raporu yazar.
- **Beş senaryo zor yolları kapsar.** `multi_repo`, `policy_denied`, `active_turn_queue`, `edit_verify_undo` ve `swarm_dedup` gerçek daemon ve CLI süreçlerine karşı çalışır.

</div>

<figure class="post-diagram">
<svg viewBox="0 0 860 340" role="img" aria-label="fcode daemon shell göndericisi sandbox-exec yardımcısını çağırır; yardımcı Linux Landlock, macOS Seatbelt ya da Windows AppContainer seçer ve alt süreci çalışma alanına sınırlı başlatır.">
  <defs>
    <marker id="arrow-sandbox-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="10" y="118" width="190" height="104" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="105" y="148" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">fcode daemon</text>
  <text x="105" y="168" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">run_command + ilke</text>
  <text x="105" y="188" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">izin listesi / ortam temizliği</text>
  <text x="105" y="206" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">126 çıkışında fail closed</text>

  <path d="M 200 170 H 248" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox-tr)"></path>

  <rect x="252" y="118" width="196" height="104" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="350" y="148" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">sandbox-exec yardımcısı</text>
  <text x="350" y="170" text-anchor="middle" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="10">yerel mekanizmayı seçer</text>
  <text x="350" y="190" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">kanonik çalışma alanı</text>
  <text x="350" y="208" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">asla sandbox dışına düşmez</text>

  <path d="M 448 144 H 486 V 74 H 520" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox-tr)"></path>
  <path d="M 448 170 H 520" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox-tr)"></path>
  <path d="M 448 196 H 486 V 266 H 520" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-sandbox-tr)"></path>

  <rect x="524" y="40" width="326" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="687" y="68" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Linux: Landlock HardRequirement</text>
  <text x="687" y="88" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">çalışma alanına yazma, sistem kökleri salt okunur</text>

  <rect x="524" y="136" width="326" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="687" y="164" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">macOS: Seatbelt SBPL</text>
  <text x="687" y="184" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">/usr/bin/sandbox-exec -p + kimlik bilgisi retleri</text>

  <rect x="524" y="232" width="326" height="68" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1"></rect>
  <text x="687" y="260" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12">Windows: çalışma alanına özel AppContainer</text>
  <text x="687" y="280" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">ACL + yetenek SID + kapanışta Job Object</text>
</svg>
<figcaption>Daemon bir aracın kendi kendini sınırlandırmasını istemez. Yerel shell komutlarını, tek başarı yolu alt süreci yerel işletim sistemi sandbox’ında çalıştırmak olan tek bir yardımcıdan geçirir.</figcaption>
</figure>

## Tek yardımcı, üç işletim sistemi sandbox’ı

`crates/fcode-tools/src/sandbox.rs` ilkeyi ve mekanizma seçimini tanımlar. İlke küçük ve açıktır:

```rust
pub struct SandboxPolicy {
    /// Writable workspace root.
    pub workspace: PathBuf,
    /// Read-only roots (typically language toolchains and system paths).
    pub read_only: Vec<PathBuf>,
    /// Allow outbound/inbound sockets.
    pub allow_network: bool,
}
```

`WorkspaceDispatcher::run_command`, yerel shell komutlarını `fcode-daemon sandbox-exec <workspace> -- <program> <args>` üzerinden yönlendirir. Yardımcı Linux’ta Landlock uygular, macOS’ta Seatbelt’i sarar ve Windows’ta AppContainer başlatır. Shell sarmalayıcıları, mutlak yollar, çalışma alanı ikilileri ve doğrudan yorumlayıcılar varsayılan ham izin listesinde reddedilir. Alt süreç ortamı sandbox sınırı uygulanmadan önce temizlenir; `API_KEY`, `TOKEN`, `SECRET`, `PASSWORD`, `CREDENTIAL`, `SSH_AUTH_SOCK` ve `OPENCODE*` değişkenleri kaldırılır.

<div class="post-compare" tabindex="0" role="region" aria-label="Linux, macOS ve Windows sandbox matrisi">

| İşletim sistemi | Mekanizma | Dosya sistemi yalıtımı | Ağ | Yardımcı ve yol | Test edilmiş uyarılar |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Linux | Landlock ABI V5, `CompatLevel::HardRequirement` | Kanonik çalışma alanında tam erişim; salt okunur sistem kökleri (`/bin`, `/usr`, `/lib`, `/lib64`, `/etc`, `/sys`, `/run`, `/opt`); açık `/dev/null`; `/proc` açılmaz; cargo ve git yapılandırma kökleri topluca açılmaz | Bu Landlock kural kümesi soketleri sınırlamaz; shell izin listesi ve ortam temizliği yine uygulanır | `fcode-daemon sandbox-exec` Landlock’u alt sürece uygular, daemon’a değil | Landlock çağıran süreç için geri alınamaz; desteklenmeyen çekirdek ya da kurulum hatası fail closed olur; CI probu çalışma alanı içi yazmanın geçtiğini, dışının reddedildiğini doğrular |
| macOS | `/usr/bin/sandbox-exec -p` üzerinden Seatbelt SBPL | Global `file-write*` ret, ardından yalnızca kanonik çalışma alanı, `workspace/.fcode-tmp`, `/dev/null`, `/dev/zero`, `/dev/tty`, `/dev/urandom`, `/dev/random` için izin; `~/.ssh`, `~/.aws`, `~/.gnupg`, fcode yapılandırma dizinleri, `.git-credentials`, `.npmrc`, `.netrc`, `.pypirc`, `.kube`, `.config/gh`, `.docker` için okuma retleri en sonda | `allow_network` yanlışken `(deny network*)` eklenir | `/usr/bin/sandbox-exec` alt süreci `fcode-daemon sandbox-exec` üzerinden sarar; profil üretimi saf Rust kalır ve güvensiz yol tırnaklarını reddeder | Son eşleşme kazanır sırası kimlik bilgisi retlerini izinlerden sonra tutar; macOS CI’da gerçek kaçış probu çalışır; masaüstü PTY sabit shell komut yüzeyini korur |
| Windows | Çalışma alanına özel AppContainer profili `fcode-ws-<workspace hash>` | AppContainer SID’ine çalışma alanı ve kapsamlı `.fcode-tmp` için yazma ACL’leri, program ve araç zinciri kökleri için okuma/çalıştırma, üst dizinlerde kalıtımsız geçiş ve okuma nitelikleri, asgari mount-manager sorgu erişimi, veri tutmayan `\\.\NUL` için en iyi çabayla okuma/yazma | `internetClient` yetenek SID’i yalnızca `allow_network` doğruysa verilir | `fcode-daemon sandbox-exec` arkasında `fcode-winjob::appcontainer::run`; alt süreç `PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES` ile kapanışta öldüren Job Object içinde başlar | Alt süreç kendi profil deposuna ve `ALL APPLICATION PACKAGES` veren konumlara standart AppContainer erişimini korur; `WRITE_DAC` yoksa ana makine DACL’ine dokunulmaz; kaçış testi çalışma alanı dışındaki olağan kullanıcı geçici yollarını dener |

</div>

İki sınır aynı paragrafta yer almalı. Birincisi, masaüstü PTY mevcut Linux Landlock yardımcı yolunu korur; Windows ve macOS PTY oturumları Güvenlik Modeli’nde belgelenen sabit shell komut yüzeyini kullanır, oysa daemon’un yönettiği shell aracı yürütmesi üç hedefte de sandbox içindedir. İkincisi, sandbox yalnızca işletim sistemi mekanizmalarının gerçekten uyguladığı sınırları (ağ soketi filtrelemesi olmadan Linux Landlock’ta dosya sistemi; macOS Seatbelt ve Windows AppContainer’da dosya sistemi ve ağ erişimi) uygular, kodun niyetini değil. İzinli bir `cargo`, `pnpm` ya da `git` komutu yine çalışma alanı içinde proje tanımlı derleme betiklerini çalıştırabilir. Güvenilmeyen depoları güvenilmeyen girdi gibi ele alın ve düşmanca kod için VM ya da container kullanın.

## v1.0.7 denetimlerinde ne başarısız oldu

v1.0.7 sürüm adayı döngüsünde (rc.2 ile rc.4 arası) birden fazla düşmanca denetim turu ve CodeRabbit Advanced Tier incelemesi vardı. Bulguların çoğu eksik özellik değildi. Güvenlik sınırının mutlu yolda doğru görünüp bir kip değişimi, sembolik bağlantı takası, sıra dışı bir DACL ya da taşıma ayrıntısı altında bozulduğu yerlerdi.

<div class="post-warstory">

<p class="post-box-title">Saha notu: v1.0.7 denetimlerinde yakalanan hatalar</p>

- **`SE_DACL_PROTECTED` ve NULL DACL’leri korumak.** Windows sınırlama yardımcısı çalışma alanı AppContainer SID’i için mevcut DACL’lere tek bir ACE ekler. Erken bir sürüm korumalı DACL denetim bitini düşürebiliyor ya da NULL DACL’i `SetEntriesInAclW` fonksiyonuna `OldAcl` olarak verip herkese erişim veren mevcut NULL DACL’i yalnızca AppContainer geçiş izni taşıyan bir ACL ile değiştirebiliyordu. Ana makine uygulamaları üst dizinlere erişimini kaybedebiliyordu. Düzeltme tanımlayıcı denetim bitlerini okur, görüldüğünde `SE_DACL_PROTECTED` ve `SE_DACL_AUTO_INHERITED` bitlerini yeniden uygular ve mevcut NULL DACL’i hem tanıtıcı hem üst dizin izin yollarında zaten istenen erişimi veriyor sayar.
- **`\\.\NUL` üzerinde çalıştırma biti yok.** Bazı Windows sürümleri `\Device\Null` DACL’ine AppContainer paket SID’lerini eklemez; bu yüzden Git for Windows ve derleyici alt süreçleri `NUL` ya da `/dev/null` açarken `Permission denied` ile başarısız olur. En iyi çabayla verilen izin yalnızca bu çalışma alanının SID’ine okuma/yazma erişimi ekler, `FILE_ALL_ACCESS` vermez ve `0x20` `FILE_EXECUTE`/`FILE_TRAVERSE` bitini açıkça dışarıda bırakır. Eşleşen mevcut ACE’ler yeniden kullanılır, yenisi eklenmez; `WRITE_DAC` yoksa ana makine DACL’i değişmez.
- **CWE-863: `ask` kipindeki Python onayını `ask` kipine sınırlamak.** `ask` kipindeki etkileşimli onay, açıkça onaylanmış `python` ya da `python3` çağrısının varsayılan ham shell izin listesini genişletmeden OS sandbox içinde çalışmasına izin verir. Hata şuydu: oturum genelindeki `ApproveForSession` bayrağı `swarm-auto` kipine geçince yaşıyordu; motor onay bayrağını göndericiye aktarmaya devam ediyor ve ilke otonom kipte izin listesinde olmayan Python’a izin veriyordu. Düzeltme broker onayını yalnızca güncel izin kipi `ask` iken dışa aktarır ve güncel kipi Python istisna sınırında yeniden denetler; böylece onay beklemesi sırasında kip değişimi istisnayı koruyamaz.
- **CWE-693: SSH ve WSL Python istisnasını reddetmek.** Onaylı Python çağrısı yerel yetkilendirme denetimini geçiyordu, ancak SSH ve WSL oturumlarında `remote_command` onu `sandboxed_command` üzerinden yönlendirmek yerine doğrudan çalıştırıyordu; Python uzak çalışma alanının dışına yazabiliyordu. Düzeltme, eşdeğer bir uzak sandbox olmadıkça uzak oturumlarda onay istisnasını reddeder ve onayın uzak yürütmeyi yetkilendiremediği hatalarda “Python onayla” önerisini kaldırır.
- **CWE-61: kanonik etkin depoyu yeniden doğrulamak.** Masaüstü çok depolu seçim kanonik alt depo yolunu saklar. Gönderici bu saklanan yolu oturum çalışma alanına karşı yeniden denetlemeden kullanıyordu. Seçili alt depo çalışma alanı dışındaki bir dizine sembolik bağlantıyla değiştirilirse `Policy::new` yolu dış dizine kanonikleştiriyor ve sonraki göreli `read_file` çalışma alanı dışını okuyabiliyordu. Düzeltme, ilkeyi kurmadan önce seçili yolu ve oturum çalışma alanını birlikte kanonikleştirir; seçili yol çalışma alanına eşit ya da onun içinde değilse uzak host’lar dahil fail closed davranır.
- **Yerel Tauri `status: 0` `SessionBusy`.** Daemon yapılandırılmış HTTP 409 `SessionBusy` ve isteğe bağlı FIFO `enqueue: true` kuyruğu döndürür. Yerel Tauri köprüsünde `apiPost` hatayı HTTP durumunu korumadan `DaemonApiError` olarak açıyor; köprü metni `daemon HTTP 409` içerse ve ayrıştırılan kod `SessionBusy` olsa bile `status: 0` kalıyordu. Yeni masaüstü kuyruk kurtarması `status === 409` denetlediği için kurulu uygulamada hiç tetiklenmiyordu. Düzeltme yapılandırılmış `SessionBusy` kodunu HTTP durumundan bağımsız tanır, yeniden denerken durdurma isteği ve kuyruk sırası değişmezlerini korur ve hızlı gönderimlerde çökme kartını kaldırır.

</div>

## Python olmadan yerel kara kutu değerlendirmesi

`crates/fcode-eval`, gerçek `fcode-daemon` ve `fcode` CLI ikililerini süren küçük bir Rust ikilisidir. Ayrı yapılandırma ve veri dizinleriyle geçici bir kök oluşturur, rastgele bir bağlantı noktasında loopback üzerinde OpenAI uyumlu sahte sunucu başlatır, daemon’u geçici bir SQLite veritabanı ve soket üzerinde çalıştırır ve stub kipinde daemon ortamından kimlik bilgilerini temizler. Her senaryo gerçek bir git fikstür deposu alır. Harness iç `fcode-core` API’lerini asla içe aktarmaz; her doğrulama HTTP, CLI ya da disk sınırından geçer.

Komut satırı bilinçli olarak sade kalır:

```text
$ cargo run -p fcode-eval -- --mode stub --json /tmp/fcode-eval-stub.json
PASS multi_repo (... ms): selected repo-04 git status/diagnostics passed; parent summary 9 repos; CLI smoke passed
PASS policy_denied (... ms): 3 policy denials classified without backend prefix; canary untouched; follow-up healthy
PASS active_turn_queue (... ms): delayed turn + queued follow-ups drained FIFO; 409 structured retryable; locks clear
PASS edit_verify_undo (... ms): read_file/edit_file/verify diff matched; /undo restored exact SHA-256 and clean git
PASS swarm_dedup (... ms): swarm reached terminal state; one healthy + one failing worker; prefixes deduplicated; locks clear
fcode-eval summary: 5 passed, 0 failed
```

`--mode stub` deterministik çalışır ve CI’da koşar. `--mode live`, `FCODE_EVAL_LIVE_API_KEY`, `FCODE_EVAL_LIVE_BASE_URL` ve `FCODE_EVAL_LIVE_MODEL` tanımlıysa isteğe bağlı bir `live_provider` senaryosunu da destekler; sağlayıcıyı bağlar, bir `auto-edit` oturumu açar ve `max_steps: 4` ile `max_tokens: 512` sınırlarıyla tek bir istem gönderir. `--filter <name>` tek senaryo çalıştırır. `--json <path>` CTRF uyumlu bir rapor yazar: `schema_version: 1`, araç adı `fcode-eval`, seçilen kip, bir `report` nesnesi ve aynı özet ile test satırlarını taşıyan bir `results` nesnesi. Her satır `name`, `status` (`passed` ya da `failed`), `duration`, `message` ve `trace` kaydeder.

Beş senaryo birim testlerin kaçırdığı hata biçimlerini hedefler:

- **`multi_repo`.** Dokuz fikstür deposu oluşturur, `POST /api/v1/sessions/{id}/cwd` ile `repo-04` seçer ve git durumu/rev-parse ile `project_diagnostics` komutlarının o kanonik alt depoda çalıştığını doğrular. Üst oturum `kind: multi-repo` ve `repos: 9` görmelidir; gerçek `fcode run --cwd ...` CLI duman testi aynı daemon’a karşı koşar.
- **`policy_denied`.** `swarm-auto` kipinde üç reddedilen araç çağrısı sürer, her tamamlamanın `tool policy denied:` dediğini ve asla `model backend failed:` demediğini doğrular, canary dosyasının dokunulmadığını denetler ve oturumun kilitlenmediğini göstermek için sağlıklı bir takip istemi gönderir.
- **`active_turn_queue`.** Gecikmeli bir async tur başlatır, `enqueue: true, async: true` olan iki takip istemini sıraya koyar ve FIFO sırasıyla boşaldıklarını doğrular. Eşzamanlı kuyruksuz prob HTTP 409, `code: "SessionBusy"` ve `retryable: true` almalıdır; boşalma sonrası çalışma alanı kilitleri temizdir ve oturum silme başarılıdır.
- **`edit_verify_undo`.** `target.txt` dosyasını okuyup düzenleyen bir `auto-edit` istemi çalıştırır, düzenleme çıktısını ve git farkını önceki kopyaya karşı denetler, `/api/v1/sessions/{id}/undo` çağırır ve geri yüklenen dosyanın temel SHA-256 ile eşleştiğini ve `git status --porcelain` çıktısının temiz olduğunu doğrular.
- **`swarm_dedup`.** Planlayıcı, eleştirmen ve çalışan stub modelleriyle `/api/v1/swarms` başlatır, iki çalışanın farklı kimliklerle açıldığını, birinin sağlıklı birinin hatalı olduğunu denetler, hatalı çalışanın arka uç hata önekinin swarm olaylarında tam bir kez geçtiğini doğrular, terminal `run_completed` ya da `run_failed` olayını ister ve kilitlerin temizlendiğini ve oturum listesinin sorunsuz döndüğünü denetler.

`fcode-eval --mode stub`, `.github/workflows/ci.yml` içine bağlıdır; `.github/workflows/eval-nightly.yml` gecelik yolu çalıştırır. Yararlı ayrım şudur: deterministik süreç düzeyi denetimler her değişikliği kapıda süzer; canlı sağlayıcı denetimleri isteğe bağlı ve sınırlı kalır, böylece bir model kesintisi daemon gerilemesi gibi görünmez.

## Takaslar ve kalan risk

- **İşletim sistemi sandbox’ı kod inceleyicisi değil, sınırdır.** İzinli derleme araçları çalışma alanı içinde proje tanımlı derleme betiklerini çalıştırabilir. Seatbelt ve AppContainer dosya sistemi ve ağ erişimini kısıtlarken mevcut Linux Landlock kural kümesi dosya sistemini sınırlar ve ağ soketlerini filtrelemez; hiçbiri niyeti incelemez.
- **Platform davranışı farklıdır.** Linux Landlock desteklenen bir ABI ister ve çağıran süreç için geri alınamaz. macOS Seatbelt, `sandbox-exec` üzerinden geçirilen profil okur. Windows AppContainer ACL’lere, yetenek SID’lerine, kapanışta öldüren Job Object’e ve `WRITE_DAC` varsa en iyi çabayla verilen ana makine izinlerine bağlıdır.
- **Yardımcı fail closed davranır.** Eksik yardımcı ya da herhangi bir sandbox kurulum hatası 126 ile çıkar. Güvenlik sınırı için doğru hata kipi budur; aynı zamanda platform hataları sessizce sandbox dışı çalışma olarak değil, reddedilen komut olarak görünür.
- **Kara kutu eval’ler birim testlerden yavaştır.** Gerçek daemon, loopback stub ve git fikstürleri başlatmak milisaniye değil saniye maliyetlidir. Karşılığı, kuyruk sırası, ilke ret sınıflandırması, geri alma baytları ve swarm hata öneklerinin kullanıcıların geçtiği aynı sınırlardan doğrulanmasıdır.

Uygulama [github.com/ftooling/fcode](https://github.com/ftooling/fcode) deposunda `crates/fcode-tools/src/sandbox.rs`, `crates/fcode-winjob/src/appcontainer.rs`, `crates/fcode-eval/src/main.rs` ve `docs/adr/0019-v107-os-sandbox-boundaries.md` dosyalarında. Güvenlik modeli ve bildirim yolu <a href="https://ftooling.dev/fcode/tr/" target="_self">ftooling.dev/fcode/tr/</a> adresinde belgelenmiştir.
