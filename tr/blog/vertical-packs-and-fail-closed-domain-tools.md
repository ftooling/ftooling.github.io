---
layout: post
locale: tr
title: Vertical Pack’ler, fail-closed alan araçları
description: "fcode Vertical Pack v2: host tarafından çizilen sınırlı paneller, yetenek alt kümesi denetimi ve fsecurity, fmath, freverse için v0.1.0 sınırları."
date: 2026-12-23
updated: 2026-12-25
readingMinutes: 10
tags: ["Vertical Pack’ler", Güvenlik, "Biçimsel Yöntemler"]
cover: /tr/blog/covers/vertical-packs-and-fail-closed-domain-tools.png
---

fcode, yerel öncelikli Rust çalışma zamanı olan açık kaynak bir kodlama ajanıdır ve alan araçlarını da aynı host üzerinde barındırır. Dosya düzenleyebilen ve terminal komutları çalıştırabilen bir kodlama ajanı genel amaçlı bir host’tur. Alan araçları istemden fazlasını ister: güvenlik denetçisi kapsam koruması ve bulgu defteri ister, ispat aracı kesin aritmetik ve `sorry` ifadesini reddeden bir QED kapısı ister, tersine mühendislik aracı sınırlı ayrıştırma ve kanıt defteri ister. Cazip kısayol her eklenti için gömülü bir webview olurdu. Bu, keyfi arayüz kazandırırken karşılığında tarayıcı korumalı alanını, ikinci bir stil sistemini ve güvenilir denetimlerin yanında her şeyi çizebilen panelleri getirir.

<figure class="post-screenshot">
  <img src="/demo/card/verticals-pack.webp" alt="fcode masaüstünde beyan tabanlı sürüm durumu, ayrıntılar ve kontroller panellerini gösteren Vertical Pack v2 çalışma alanı." width="720" height="450" loading="lazy" decoding="async">
  <figcaption>Vertical Pack v2 sınırlı JSON verisini host’un sahip olduğu slotlara çizer. Bu gerçek yakalama, fcode masaüstü uygulamasındaki beyan tabanlı çalışma alanı panellerini gösterir.</figcaption>
</figure>

fcode v1.0.6, `docs/adr/0017-vertical-packs-and-declarative-ui-panels.md` içinde daha sıkı yolu seçiyor. Eklentiler niyeti bildirir ve sınırlı JSON döndürür. Her pikseli host çizer ve her denetimin sahibi odur. Masaüstü ve Ratatui TUI aynı panel verisini farklı şablonlarla işler. Masaüstü webview’ine ya da terminale eklenti kaynaklı HTML, betik, stil veya ham CSS girmez.

<div class="post-tldr">

<p class="post-box-title">Öne çıkanlar</p>

- **Manifest çalıştırılabilir bir ilkedir.** Yetenekler kapalı bir kümeden gelir, kip gereksinimleri üst düzey yeteneklerin alt kümesi olmak zorundadır ve izin profilleri oturum tavanını aşamaz.
- **Paneller sınırlı veridir.** Her panel `schema_version: 1` JSON döndürür; 256 KiB üst sınırı, 15 saniye zaman aşımı vardır; host değerleri kaçışlar ve `#RRGGBB` vurgu rengini doğrular.
- **MCP köprüleri oturum çalışma alanını devralır.** `McpServerConfig.cwd`, stdio alt sürecinin dizinini kanonik oturum çalışma alanına ayarlar; daemon’un başlatma dizinine ya da fcode yapılandırma ve veri dizinlerine değil.
- **Üç v0.1.0 dikeyi aynı dili konuşur.** `fsecurity`, `fmath` ve `freverse` özet dosyalı Linux önizleme arşivleri yayınlar ve gerçek sınırlarını manifest ile belgelerde yazar.

</div>

<figure class="post-diagram">
<svg viewBox="0 0 860 310" role="img" aria-label="Eklenti başına gömülü webview ile fcode Vertical Pack v2 karşılaştırması: manifest ve sınırlı JSON panelleri host’a ait masaüstü ve TUI şablonlarıyla çizilir.">
  <defs>
    <marker id="arrow-vertical-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>

  <rect x="8" y="12" width="396" height="286" rx="8" fill="var(--ft-bg-soft)" stroke="var(--ft-amber)" stroke-width="1.5"></rect>
  <text x="206" y="42" text-anchor="middle" fill="var(--ft-amber-ink)" font-family="IBM Plex Mono, monospace" font-size="12">Eklenti başına gömülü webview</text>
  <rect x="34" y="62" width="344" height="52" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="206" y="84" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">eklenti HTML / JS / CSS</text>
  <text x="206" y="102" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">güvenilir denetimlerin yanında sınırsız işaretleme</text>
  <rect x="34" y="130" width="344" height="52" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="206" y="152" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">tarayıcı korumalı alanı + ikinci tasarım sistemi</text>
  <text x="206" y="170" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">yalnızca masaüstü arayüzü ve yeni saldırı yüzeyi</text>
  <rect x="34" y="198" width="344" height="72" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="206" y="222" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">reddedilen takas</text>
  <text x="206" y="242" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">keyfi görsel, ortak TUI sözleşmesi yok</text>

  <rect x="456" y="12" width="396" height="286" rx="8" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="654" y="42" text-anchor="middle" fill="var(--ft-accent-ink)" font-family="IBM Plex Mono, monospace" font-size="12">Vertical Pack v2 host çizimi</text>
  <rect x="482" y="62" width="344" height="44" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="654" y="89" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">fcode-plugin.toml + MCP komutu</text>
  <path d="M 654 106 V 126" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical-tr)"></path>
  <rect x="482" y="130" width="344" height="52" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="654" y="152" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">izin listeleri + sınırlı JSON doğrulaması</text>
  <text x="654" y="170" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">256 KiB sınır / 15 s zaman aşımı / kaçışlı değerler</text>
  <path d="M 654 182 V 202" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-vertical-tr)"></path>
  <rect x="482" y="206" width="166" height="64" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="565" y="232" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Tauri v2 Masaüstü</text>
  <text x="565" y="250" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">host yuvaları</text>
  <rect x="660" y="206" width="166" height="64" rx="5" fill="var(--ft-bg-alt)" stroke="currentColor" stroke-width="1"></rect>
  <text x="743" y="232" text-anchor="middle" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="11">Ratatui TUI</text>
  <text x="743" y="250" text-anchor="middle" fill="var(--ft-text-3)" font-family="IBM Plex Mono, monospace" font-size="10">/panels katmanı</text>
</svg>
<figcaption>Bildirimsel paneller masaüstü ve terminal arasında tek veri sözleşmesi kurar: eklentiler sınırlı JSON döndürür, yuvaları, kaçışlamayı, denetimleri ve stili host sahiplenir.</figcaption>
</figure>

## Manifest bir sözleşmedir, öneri değil

Bir vertical pack tek bir `plugin/fcode-plugin.toml` dosyasıdır. v2 tabloları v1 eklenti şemasını eklemeli olarak genişletir:

```toml
[vertical]
id = "fsecurity"
display_name = "fsecurity"
playful_name = "f*cksecurity"
accent_hex = "#F59E0B"
accent_ink_dark = "#FBB43B"
accent_ink_light = "#B45309"
default_mode = "sec-audit"

[[modes]]
id = "hack"
slash_command = "/hack"
permission_profile = "ask"
required_capabilities = ["mcp.bridge", "network", "process"]

[[ui_panels]]
id = "scope_guard_status"
title = "Scope Guard"
slot = "topbar_badge"
kind = "status_ledger"
source_command = "panel-scope-guard"
refresh_on = "session_start"
```

`crates/fcode-plugin/src/manifest.rs` içindeki host doğrulayıcısı ve `crates/fcode-daemon/src/verticals.rs` içindeki çalışma zamanı, herhangi bir şey çalışmadan önce izin listelerini uygular:

- Üst düzey yetenekler kapalı bir kümeden gelir: `process`, `files`, `network`, `tools.register`, `commands.register`, `middleware.tool`, `ui.settings`, `ui.panels`, `vertical.mode`, `automation.trigger`, `mcp.bridge`.
- Bir `[vertical]` bloğu `ui.panels` gerektirir; boş olmayan `[[modes]]` `vertical.mode` gerektirir; `[[mcp_bridges]]` `mcp.bridge` gerektirir.
- Her kipin `required_capabilities` listesi üst düzey `capabilities` listesinin alt kümesi olmalıdır. Gereksinimi eksik bir kip etkinleştirilirse `mode_capability_missing` hatası verilir.
- `permission_profile` değerlerinden biri `ask`, `plan`, `auto-edit` ya da `swarm-auto` olabilir ve oturumun açık `runtime_mode` tavanını aşamaz.
- Panel `slot` değeri `sidebar`, `inspector`, `topbar_badge`, `workbench_tab` olabilir; `kind` değeri `status_ledger`, `key_value`, `table`, `log_stream`, `action_bar` olabilir; `refresh_on` değeri `session_start`, `turn_end`, `manual` olabilir.
- Bir panelin tam olarak tek bir kaynağı vardır: `source_command` ya da `source_mcp_tool`, ikisi birden değil. Bildirimsel `actions` taşıyan bir `action_bar` ikisine de sahip olmayabilir çünkü yükü host kendisi kurar.

Komut panel kaynakları bildirilen komutu bildirilen `args` ve boş bir ek argüman vektörüyle çalıştırır. MCP panel kaynakları `{}` ile çağrılır ve bir oturum gerektirir. Bu önemlidir çünkü panel kimliğine ihtiyaç duyan `panel_snapshot` gibi bir araç genel MCP kaynağı olarak kullanılamaz; her panelin panel kimliği `args` içine gömülmüş kendi komut girdisine ihtiyacı vardır.

## Panel verisi sınırlı JSON’dur

Her panel ortak bir wire biçimi döndürür: `schema_version: 1` ve bir `kind`. Host yükü herhangi bir işleyici görmeden önce doğrular: en fazla 256 KiB, liste başına en fazla 500 girdi, tablo satırları sütun sayısıyla eşleşir, dize hücreleri 8192 karakterle sınırlıdır ve yalnızca bilinen ton ve düzeyler kabul edilir. Getirmelerin 15 saniye zaman aşımı vardır.

Host işlediği her değeri kaçışlar. Bir eklenti işaretleme enjekte edemez. Vurgu rengi `#RRGGBB` olarak doğrulanır ve yalnızca host’a ait bir CSS özel değişkeni (`--vertical-accent`) üzerinden uygulanır. Masaüstü panelleri host’a ait yuvalarda işler; TUI etkin dikey rozetini başlığında gösterir ve panel verisini bir `/panels` katmanında sunar. Panel eylemleri ve kip eğik çizgi komutları her iki yüzeyden de aynı daemon API’lerini çağırır.

Dikkate değer bir güven kuralı daha var: MCP kaynaklı paneller, onay gerektiren oturumlarda güven ister. Güvenilmeyen bir MCP aracından veri çekebilen bir panel, oturum izin verene kadar engellenir. Panel komutu ve eklenti çalışma alanı doğrulayıcıları ayrıca fcode’un kendi yapılandırma ya da veri dizinlerindeki yolları reddeder.

## Oturum çalışma alanını stdio MCP köprülerine aktarmak

`fmath` gibi bir dikey bir stdio MCP sunucusu sunar (`fmath-mcp --ledger .fmath/ledger.sqlite`). Göreli bir defter yolu ya da kapsam dosyası, daemon’un başlatıldığı yere göre değil, oturumun çalışma alanına göre çözülmelidir. v1.0.6’dan önce etkinleştirilen bir dikey köprüsü daemon sürecinin çalışma dizinini devralıyordu.

v1.0.6 `McpServerConfig.cwd` alanını ekler. Yapılandırma NUL ve denetim karakterlerini reddeder, dizinin var olmasını şart koşar, yolunu kanonikleştirir ve stdio taşıması alt süreci `current_dir` bu kanonik yola ayarlanmış olarak başlatır. Dikey MCP köprüsü etkinleştirmesi oturumun kanonik çalışma alanı cwd değerini köprü yapılandırmasına yazar ve fcode yapılandırma ile veri dizinlerini reddeder. `mcp.json` ham doğrulaması ve ayrıştırması da aynı alanı kabul eder.

Bu, ince bir hata sınıfını düzeltir: farklı depolardaki iki fcode oturumu artık aynı vertical pack’i yanlışlıkla `.fsecurity/ledger.sqlite` ya da `.fmath/ledger.sqlite` paylaşmadan çalıştırabilir ve daemon’un kendi başlatma dizini bir aracın dosya sistemi görünümüne asla sızmaz.

## Üç dikey, tek dil

<div class="post-compare" tabindex="0" role="region" aria-label="fsecurity, fmath ve freverse v0.1.0 karşılaştırması">

| Dikey | Gerçek yetenekler | Taşıma ve arayüzler | v0.1.0 sürüm durumu | Bilinen v0.1.0 sınırları |
| :--- | :--- | :--- | :--- | :--- |
| `fsecurity` | `scope.toml` izin ve ret listeleriyle fail-closed Scope Guard, DNS sabitlemeli SSRF denetimleri, her zaman engellenen metadata ve link-local adresleri, açık loopback/özel bayraklar, gizlenmiş kanıt defteri, deterministik Markdown/SARIF 2.1.0/HackerOne taslakları, `/sec-audit`, `/hack`, `/bounty` | CLI, 10 şema kilitli araçlı stdio MCP sunucusu, dört panel (`scope_guard_status`, `findings_table`, `attack_surface`, `report_actions`), Vertical Pack v2 | `fsecurity-v0.1.0-x86_64-unknown-linux-gnu.tar.gz` Linux x86_64 önizleme arşivi ve `SHA256SUMS.txt`; diğer platformlarda Rust 1.90+ ile kaynaktan derleme | Yalnızca Linux x86_64 dosyaları; raporlar insan incelemesi için taslaktır ve asla kendini göndermez; eksik harici araçlar kapsam boşluğu olarak bildirilir; ağ bağımlılık bağdaştırıcıları isteğe bağlı ortam bayrakları ister |
| `fmath` | Kesin tam sayılar, rasyoneller, ifadeler, deterministik karşı örnekli rasyonel fonksiyon denkliği, isteğe bağlı `sorry` reddeden Lean 4 QED kapısı, sınırlı Z3 SMT çalıştırıcısı, isteğe bağlı izin listeli SymPy AST köprüsü, beş durumlu SQLite kanıt defteri, `/math`, `/prove` | CLI, 11 şema kilitli araçlı `fmath-mcp` stdio sunucusu, dört panel (`proof_status_badge`, `proof_goals`, `claim_ledger`, `qed_actions`), Vertical Pack v2 | Linux `fmath` ve `fmath-mcp` ikilileri, `fmath-plugin` paketi ve `SHA256SUMS.txt`; diğer platformlarda kaynaktan derleme | Yalnızca Linux ikilileri; Lean 4, Z3 ve SymPy isteğe bağlıdır ve eksikse dürüstçe bildirilir; SymPy olmadan `sin`/`sqrt` `unknown` kalır; özel aksiyomlar ve `native_decide` varsayılan olarak reddedilir |
| `freverse` | Saf Rust `goblin` 0.10.7 ile ELF32/64, PE32/PE32+ ve Mach-O 32/64 ayrıştırma, bölüm Shannon entropisi ve pack şüphesi, sınırlı import/export/sembol ve ASCII/UTF-16LE string çıkarımı, NX/PIE/RELRO/stack-canary kanıtı, SQLite kanıt defteri, `/reverse`, `/decompile` | CLI, 10 şema kilitli araçlı `freverse-mcp` stdio sunucusu, dört panel (`binary_status`, `sections_entropy`, `findings_notes`, `reverse_actions`), Vertical Pack v2 | `freverse-v0.1.0-x86_64-unknown-linux-gnu.tar.gz` Linux x86_64 önizleme arşivi; içinde `freverse`, `freverse-mcp`, eklenti paketi ve `SHA256SUMS.txt`; diğer platformlarda kaynaktan derleme | Yalnızca Linux x86_64 dosyaları; M0 yalnızca statik ve fail-closed; çıktılar asla çalıştırılmaz, hata ayıklanmaz ya da öykünülmez; dinamik istekler `dynamic_disabled` ile reddedilir |

</div>

### fsecurity: soket açılmadan önce ret

`fsecurity`, v0.1.0’da kapsam sınırlı güvenlik denetimi, yetkili sızma testi ve açıklama dikeyidir. Vaadi çoğunlukla olumsuzdur: açık bir `scope.toml` izin listesinin dışındaki her şey reddedilir; bulut metadata ve link-local adresleri her zaman engellenir. Yeni başlatılmış bir kapsama karşı yerel bir v0.1.0 koşusunun çıktıları (boşluklar kırpılmış):

```text
$ fsecurity scope init --path scope.toml --mode active --loopback
wrote scope.toml
next: edit url_prefixes/cidrs for your authorized targets, then run `fsecurity scope check <url> --scope scope.toml`

$ fsecurity scope check --scope scope.toml http://127.0.0.1:8080/ --probe active --json
{
  "allowed": true,
  "decision": { "target": "local-lab", "resolved": ["127.0.0.1"], "probe": "active" }
}

$ fsecurity scope check --scope scope.toml https://example.com/ --probe active --json
{
  "allowed": false,
  "error": { "code": "prefix_not_allowed", "message": "URL `https://example.com/` is outside the allowlisted URL prefixes" }
}

$ fsecurity scope check --scope scope.toml http://169.254.169.254/latest/meta-data/ --probe passive --json
{
  "allowed": false,
  "error": { "code": "metadata_endpoint", "message": "metadata endpoint `169.254.169.254` is always blocked" }
}
```

Deftere giren bir bulgu deterministik bir tekilleştirme anahtarı (`sha256(module|asset|location|title)`), kanıt özeti, depolamadan önce gizleme, önem derecesi, CWE, OWASP ve CVSS üst verisi alır. Depolama SQLite ve yalnızca ekleme yapılan bir `evidence.jsonl` dosyasıdır. Raporlar deterministik Markdown, SARIF 2.1.0 ya da HackerOne tarzı taslaklar olarak dışa aktarılır; hiçbir şey kendini göndermez. `/sec-audit` `plan`, `/hack` ve `/bounty` ise `ask` profiliyle çalışır. 10 şema kilitli MCP aracı, araç şemaları `schema-lock.json` dosyasından saparsa sunucuyu başlatmayı reddeder.

### fmath: kendinden emin tahmin yerine kesin durumlar

`fmath`, v0.1.0’da kanıt taşıyan kesin matematik ve biçimsel doğrulama dikeyidir. Temel kuralı şudur: kesin hesaplama, sayısal kanıt ve biçimsel ispat farklı durumlardır ve hiçbir zaman tek duruma indirgenmezler. SQLite kanıt defteri iddiaları beş durumla saklar: `unverified`, `checked_numeric`, `smt_unsat`, `qed_formal` ve `refuted`. `ledger update`, kapıdan geçen kayıtlı bir Lean denemesi olmadan `qed_formal` ayarlamayı, kayıtlı bir Z3 `unsat` olmadan `smt_unsat` ayarlamayı ve boş olmayan bir karşı örnek olmadan `refuted` ayarlamayı reddeder.

```text
$ fmath eval "(x + 1/6) / 2" --var x=1/3 --json
{ "expression": "(x + 1/6) / 2", "canonical": "1/4", "numerator": "1", "denominator": "4" }

$ fmath check-equiv "(x + 1)^2" "x^2 + 2*x + 1" --json
{ "equivalent": true, "status": "equivalent", "method": "rational_function_normalization" }

$ fmath check-equiv "(x + 1)^2" "x^2 + 2*x + 2" --json
{
  "equivalent": false,
  "status": "not_equivalent",
  "counterexample": { "assignment": { "x": "-3" }, "lhs": "4", "rhs": "5", "difference": "-1" }
}
```

Lean 4 kapısı, fail-closed kuralların en sıkı olduğu yerdir. `fmath verify-lean` yalıtılmış geçici bir `.lean` dosyası yazar, zaman aşımı ve çıktı sınırlarını uygular ve adlandırılmış her teorem ya da lemma için `#print axioms` ekler. Bir sonuç yalnızca Lean hata tanılaması olmadan çıktığında, yorumlar ya da dizeler dışında `sorry` veya `admit` tanımlayıcısı geçmediğinde, en az bir adlandırılmış teorem ya da lemma bulunduğunda, adlandırılmış her bildirimin aksiyom raporu olduğunda, bildirilen her aksiyom onaylı izin listesinde olduğunda (varsayılan olarak `propext`, `Classical.choice`, `Quot.sound`) ve hiçbir yerde `sorryAx`, `admit` ya da onaysız bir aksiyom geçmediğinde `qed_formal` olur. `native_decide` güven aksiyomları ve özel aksiyomlar varsayılan olarak reddedilir; MCP araç argümanları izin listesini genişletemez. Derleme zamanı yürütme yapıları (`#eval`, `#exit`, `#run`, `run_cmd`, `run_elab`, `run_meta`, `run_tac`, `unsafe`, `implemented_by`, `extern`, `initialize`, `builtin_initialize`, `macro`, `macro_rules`, `syntax`, `elab`, `elab_rules`, `declare_syntax_cat`, `add_decl`) Lean başlatılmadan önce reddedilir.

Z3 denetimleri aynı disiplini izler: `:timeout`, `:memory_max_size` ya da `:memory_high_watermark` değerlerini geçersiz kılan betikler reddedilir; ayrıştırılan durum atomlarının sayısı `(check-sat)` komutlarının sayısına eşit olmalıdır ki `(echo "unsat")` sonucu taklit edemesin; yalnızca tek bir temiz `unsat` `smt_unsat` sayılır. Bir `sat` modeli ispat değil, karşı örnek ya da tanıktır. Arka uçlar dürüstçe algılanır: Lean, Z3 ya da SymPy olmayan bir makinede `fmath doctor` ve `status_ledger` paneli bunu söyler.

### freverse: M0’da yalnızca statik

`freverse` (`f*ckreverse`), v0.1.0’da statik öncelikli tersine mühendislik dikeyidir ve [github.com/ftooling/freverse](https://github.com/ftooling/freverse) adresinde yayınlanır. ELF32/64, PE32/PE32+ ve Mach-O 32/64 dosyalarını saf Rust `goblin` 0.10.7 ile ayrıştırır, bölümleri Shannon entropisi ve pack şüphesiyle raporlar, sınırlı import/export/sembol ve ASCII/UTF-16LE string çıkarır, NX/PIE/RELRO/stack-canary kanıtını dürüstçe verir ve hedefleri, notları, hipotezleri `.freverse/ledger.sqlite` içinde tutar. M0 sınırı katıdır: çıktılar bayt olarak ayrıştırılır, asla çalıştırılmaz, hata ayıklanmaz ya da öykünülmez; dinamik istekler `dynamic_disabled` ile fail-closed reddedilir.

## Şablon ve çalışmadan önce ne başarısız oldu

`vertical-template`, `github.com/ftooling/vertical-template` adresindeki yeniden kullanılabilir başlangıç noktasıdır. v0.1.0 sürümü ikili dosya içermeyen bir kaynak sürümüdür; yeni bir dikeyi Rust 1.90+ ve depoya işlenmiş Python betiğiyle kurun. Bir `vertical-core` kimlik ve panel sözleşmesi, `panel_snapshot` ve `vertical_info` sunan bir `rmcp` 3.14 stdio sunucusu, SHA-256 şema kilidi testleri, izin verilen her türü kapsayan beş panelli doğrulanmış bir `fcode-plugin.toml` ve Steel Slate varsayılanları (`#64748B`, koyu mürekkep `#94A3B8`, açık mürekkep `#475569`) ile kontrast testleri içerir; inceleme sırasında reddedilen mor varsayılanlar yerine bu varsayılanlar kullanılır.

<div class="post-warstory">

<p class="post-box-title">Saha notu: sözleşmeyi değiştiren yerel QA bulguları</p>

- **Yetenek alt kümeleri gerçek bir manifest hatasını yakaladı.** `fsecurity`’nin `/hack` ve `/bounty` kipleri `["mcp.bridge", "network", "process"]` gerektirir, ancak ilk manifest üst düzey `capabilities` listesinde `network` değerini atlamıştı. Sözleşme testi ve host doğrulayıcısı bu uyuşmazlığı `mode_capability_missing` ile reddeder. Düzeltme `network` değerini bildirmek ve `plugin_contract.rs` içine açık bir alt küme testi eklemek oldu.
- **Panel komut argümanları manifestte yer alır.** Host bir panel komutunu bildirilen argümanları ve boş bir ek argüman vektörüyle çalıştırır, MCP panel kaynaklarını `{}` ile çağırır. Genel bir `panel_snapshot` MCP aracı bu yoldan panel kimliği alamaz, bu yüzden her panel `args = ["panel", "--panel", "findings_table"]` gibi kendi komut girdisini bildirir. `action_bar` panelinin hiç kaynağı yoktur; yükünü host bildirilen eylemlerden kurar.
- **`cwd` aktarımı depolar arası defter sızıntısını bitirdi.** `McpServerConfig.cwd` öncesinde etkin bir stdio köprüsü daemon’un başlatma dizininde açılıyordu; farklı depolardaki iki oturum göreli `.fsecurity/ledger.sqlite` ya da `.fmath/ledger.sqlite` yollarını yanlışlıkla aynı yere çözebiliyordu. v1.0.6 alt sürece kanonik oturum çalışma alanını devreder; NUL, denetim karakterleri, olmayan dizinler ve fcode yapılandırma veya veri dizinlerini reddeder.
- **`freverse` yerel QA’da dosya sistemi varsayımlarını görünür kıldı.** Yerel QA’da non-WAL bir defter yolu ext4 üzerinde 14.48 saniyede zaman aşımına uğradı; tmpfs üzerindeki aynı yol 20 ms sürdü. Çıkarım “ext4 yavaştır” değil; WAL kipi ve yerel dosya sistemi dağıtım sınırının parçasıdır. Ağ paylaşımları desteklenmez ve dikey non-WAL bir yolu hızlandırdığını iddia etmez.
- **`fmath` çift kuvvetli aralık sınırını görünür kıldı.** Yerel QA, `Interval::pow_u32` içinde tekrarlanan aralık çarpımının sıfırı kesen bir aralığın çift kuvvetinde negatif alt sınır bırakabildiğini buldu. v0.1.0 aralık aritmetiğini ispat değil sınırlı bir yardımcı olarak korur: biçimsel durumlar yine Lean 4 `qed_formal` kapısı ya da Z3 `smt_unsat` sonucu ister; `fmath` bu sınırı örneklemenin arkasına gizlemez, belgeler.

</div>

## Koruduğumuz sınırlar

Host’a ait model, dikeye özel görsel efektlerden ve özel widget araç takımlarından feragat eder. Karşılığında masaüstü ve TUI aynı veriyi işler, eklentiler işaretleme enjekte edemez, yükler sınırlı kalır, her yetenek tek bir manifest farkında görünür ve her dikey platform ile statik analiz sınırlarını açıkça yazar.

Kaynak ve sözleşmeler: [fsecurity](https://github.com/ftooling/fsecurity), [fmath](https://github.com/ftooling/fmath), [freverse](https://github.com/ftooling/freverse), [vertical-template](https://github.com/ftooling/vertical-template) ve fcode host’u: <a href="https://ftooling.dev/fcode/tr/" target="_self">ftooling.dev/fcode/tr/</a>. `fsecurity`, `fmath` ve `freverse` `SHA256SUMS.txt` ile Linux v0.1.0 önizleme dosyaları yayınlar; `vertical-template` ikili dosya içermeyen bir v0.1.0 kaynak sürümü yayınlar.
