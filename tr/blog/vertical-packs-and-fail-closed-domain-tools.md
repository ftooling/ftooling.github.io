---
layout: post
locale: tr
title: Vertical Pack’ler ve kapalı kalan alan araçları
description: "fcode Vertical Pack v2 sözleşmesi: ana makinenin çizdiği bildirimsel paneller, yetenek alt kümesi denetimi ve stdio MCP köprülerine oturum çalışma dizini aktarımı; fsecurity Scope Guard ve fmath kanıt kapıları üzerinden anlatım."
date: 2026-12-23
readingMinutes: 9
tags: ["Vertical Pack’ler", Güvenlik, Biçimsel Yöntemler]
---

Dosya düzenleyebilen ve terminal komutları çalıştırabilen bir kodlama ajanı genel amaçlı bir ana makinedir. Alan araçları istemden fazlasını ister: bir güvenlik denetçisi kapsam koruması ve bulgu defteri ister; bir ispat yardımcısı kesin aritmetik ve `sorry` ifadesini reddeden bir QED kapısı ister. Bunları eklemenin cazip yolu her eklenti için gömülü bir webview olurdu. Bu, keyfi arayüz sağlar ama karşılığında tarayıcı korumalı alanı, ikinci bir stil sistemi ve güvenilir denetimlerin yanında her şeyi çizebilen paneller demektir.

fcode v1.0.6, `docs/adr/0017-vertical-packs-and-declarative-ui-panels.md` içinde daha sıkı yolu seçiyor: eklentiler niyetini bildirir ve sınırlı JSON döndürür; her pikseli ana makine çizer ve her denetimin sahibi odur. Masaüstü ve Ratatui TUI aynı panel verisini farklı şablonlarla işler. Masaüstü webview’inde ya da terminalde eklenti kaynaklı HTML, betik, stil veya ham CSS yoktur.

Bu yazı v2 manifest sözleşmesini, onun üzerine kurulmuş üç gerçek dikeyi (`fsecurity`, `fmath` ve `freverse`), stdio MCP köprüleri için `cwd` aktarım düzeltmesini ve tasarımın bilinçli olarak dar kaldığı yerleri ele alıyor.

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

`crates/fcode-plugin/src/manifest.rs` içindeki ana makine doğrulayıcısı ve `crates/fcode-daemon/src/verticals.rs` içindeki çalışma zamanı, herhangi bir şey çalışmadan önce izin listelerini uygular:

- Üst düzey yetenekler kapalı bir kümeden gelmelidir: `process`, `files`, `network`, `tools.register`, `commands.register`, `middleware.tool`, `ui.settings`, `ui.panels`, `vertical.mode`, `automation.trigger`, `mcp.bridge`.
- Bir `[vertical]` bloğu `ui.panels` gerektirir; boş olmayan `[[modes]]` `vertical.mode` gerektirir; `[[mcp_bridges]]` `mcp.bridge` gerektirir.
- Her kipin `required_capabilities` listesi üst düzey `capabilities` listesinin alt kümesi olmalıdır. Gereksinimi eksik bir kip etkinleştirilirse `mode_capability_missing` hatası verilir.
- `permission_profile` değerlerinden biri `ask`, `plan`, `auto-edit` ya da `swarm-auto` olabilir. Bir vertical kipi oturumun açık `runtime_mode` tavanını aşamaz.
- Panel `slot` değeri `sidebar`, `inspector`, `topbar_badge`, `workbench_tab` olabilir. Panel `kind` değeri `status_ledger`, `key_value`, `table`, `log_stream`, `action_bar` olabilir. `refresh_on` değeri `session_start`, `turn_end`, `manual` olabilir.
- Bir panelin tam olarak tek bir kaynağı vardır: `source_command` ya da `source_mcp_tool`, ikisi birden değil. Bildirimsel `actions` taşıyan bir `action_bar` ikisine de sahip olmayabilir çünkü yükü ana makine kendisi kurar.
- Komut panel kaynakları bildirilen komutu bildirilen `args` ve boş bir ek argüman vektörüyle çalıştırır. MCP panel kaynakları `{}` ile çağrılır ve bir oturum gerektirir. Bu önemlidir çünkü panel kimliğine ihtiyaç duyan `panel_snapshot` gibi bir araç genel MCP kaynağı olarak kullanılamaz; her panelin panel kimliği `args` içine gömülmüş kendi komut girdisine ihtiyacı vardır.

## Panel verisi sınırlı JSON’dur

Her panel ortak bir tel biçimi döndürür: `schema_version: 1` ve bir `kind`. Ana makine yükü herhangi bir işleyici görmeden önce doğrular: en fazla 256 KiB, liste başına en fazla 500 girdi, tablo satırları sütun sayısıyla eşleşir, dize hücreleri 8192 karakterle sınırlıdır ve yalnızca bilinen ton ve düzeyler kabul edilir. Getirmelerin 15 saniye zaman aşımı vardır.

Ana makine işlediği her değeri kaçışlar. Bir eklenti işaretleme enjekte edemez. Vurgu rengi `#RRGGBB` olarak doğrulanır ve yalnızca ana makineye ait bir CSS özel değişkeni (`--vertical-accent`) üzerinden uygulanır. Masaüstü panelleri ana makineye ait yuvalarda işler; TUI etkin dikey rozetini başlığında gösterir ve panel verisini bir `/panels` katmanında sunar. Panel eylemleri ve kip eğik çizgi komutları her iki yüzeyden de aynı daemon API’lerini çağırır.

Dikkate değer bir güven kuralı daha var: MCP kaynaklı paneller, onay gerektiren oturumlarda güven ister. Güvenilmeyen bir MCP aracından veri çekebilen bir panel, oturum izin verene kadar engellenir. Panel komutu ve eklenti çalışma alanı doğrulayıcıları ayrıca fcode’un kendi yapılandırma ya da veri dizinlerindeki yolları reddeder.

## Oturum çalışma alanını stdio MCP köprülerine aktarmak

`fmath` gibi bir dikey bir stdio MCP sunucusu sunar (`fmath-mcp --ledger .fmath/ledger.sqlite`). Göreli bir defter yolu ya da kapsam dosyası, daemon’un başlatıldığı yere göre değil, oturumun çalışma alanına göre çözülmelidir. v1.0.6’dan önce etkinleştirilen bir dikey köprüsü daemon sürecinin çalışma dizinini devralıyordu.

v1.0.6 `McpServerConfig.cwd` alanını ekler. Yapılandırma NUL ve denetim karakterlerini reddeder, dizinin var olmasını şart koşar, yolunu kanonikleştirir ve stdio taşıması alt süreci `current_dir` bu kanonik yola ayarlanmış olarak başlatır. Dikey MCP köprüsü etkinleştirmesi oturumun kanonik çalışma alanı cwd değerini köprü yapılandırmasına yazar ve fcode yapılandırma ile veri dizinlerini reddeder. `mcp.json` ham doğrulaması ve ayrıştırması da aynı alanı kabul eder.

Bu, ince bir hata sınıfını düzeltir: farklı depolardaki iki fcode oturumu artık aynı vertical pack’i yanlışlıkla `.fsecurity/ledger.sqlite` ya da `.fmath/ledger.sqlite` paylaşmadan çalıştırabilir ve daemon’un kendi başlatma dizini bir aracın dosya sistemi görünümüne asla sızmaz.

## fsecurity: soket açılmadan önce ret

`fsecurity`, v0.1.0’da kapsam sınırlı güvenlik denetimi, yetkili sızma testi ve açıklama dikeyidir. v0.1.0 GitHub sürümü bir Linux x86_64 arşivi (`fsecurity-v0.1.0-x86_64-unknown-linux-gnu.tar.gz`) ve `SHA256SUMS.txt` yayınlar; diğer platformlarda Rust 1.90+ ile kaynaktan derleyin. AGPL-3.0-or-later.

Vaadi çoğunlukla olumsuzdur. Açık bir `scope.toml` izin listesinin dışındaki her şey reddedilir. `fsecurity-core::scope` içindeki Scope Guard tam ve joker alan adlarını, CIDR’ları, URL öneklerini, yöntemleri, yolları, hariç tutulan yolları, pasif/etkin kip anahtarını, derin ve harici araç isteğe bağlı kapılarını, hedef başına RPS sınırlayıcısını, istek bütçesini ve zaman pencerelerini destekler. DNS yanıtları SSRF doğrulaması için sabitlenir. Bulut metadata ve link-local adresleri her zaman engellenir. Loopback ve özel aralıklar hem açık bir bayrak hem de eşleşen bir CIDR ya da önek ister.

Yeni başlatılmış bir kapsama karşı yerel bir v0.1.0 koşusunun çıktıları (boşluklar kırpılmış):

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

Deftere giren bir bulgu deterministik bir tekilleştirme anahtarı (`sha256(module|asset|location|title)`), kanıt özeti, depolamadan önce gizleme, önem derecesi, CWE, OWASP ve CVSS üst verisi alır. Depolama SQLite ve yalnızca ekleme yapılan bir `evidence.jsonl` dosyasıdır. Raporlar deterministik Markdown, SARIF 2.1.0 ya da HackerOne tarzı taslaklar olarak dışa aktarılır. Dışa aktarımlar insan incelemesi için taslaktır; hiçbir şey kendini göndermez.

`fcode-plugin.toml` paketi üç kip bildirir:

- `/sec-audit`, `permission_profile = "plan"`: bir çalışma alanının salt okunur beyaz kutu denetimi; sırlar, Rust, TypeScript/JavaScript, Python ve Go için tehlikeli alıcılar, Dockerfile, GitHub Actions, Compose ve Terraform denetimleri ve varsayılan olarak çevrimdışı bağımlılık bağdaştırıcıları dahil.
- `/hack`, `permission_profile = "ask"`: yukarıdaki Scope Guard akışı. Varsayılan pasif; etkin ve derin sondalar eşleşen kapsam bayrakları ister.
- `/bounty`, `permission_profile = "ask"`: ilke öncelikli triyaj ve açıklama taslağı; aynı defter anahtarlarıyla yinelenenleri önleme.

10 şema kilitli MCP aracı (araç şemaları `schema-lock.json` dosyasından saparsa sunucu başlamayı reddeder) ve dört panel bildirir: `scope_guard_status` (üst çubuk durum defteri), `findings_table` (denetçi tablosu), `attack_surface` (çalışma tezgahı tablosu) ve `report_actions` (ana makinenin kurduğu eylem çubuğu). `plugin_contract.rs` testi yuva ve tür izin listelerini, panel başına tek kaynağı, bildirilen komut başvurularını, yetenek alt kümelerini ve belge uyumunu denetler.

Dürüst kapsam sınırı CLI’da da vardır. `fsecurity doctor`, `nuclei`, `nmap`, `ffuf`, `semgrep`, `cargo-audit` ve `osv-scanner` gibi harici araçları listeler ve eksik ikilileri kapsam boşlukları olarak bildirir. Bağdaştırıcılar araç çıktısı uydurmaz. Harici bağdaştırıcılar tipli argv alır (asla terminal yorumlayıcısı), başlatmadan önce kapsamı doğrular ve ağa çıkmak için `FSECURITY_ENABLE_DEPENDENCY_AUDIT=1` ya da `FSECURITY_ENABLE_NPM_AUDIT=1` ister.

## fmath: kendinden emin tahmin yerine kesin durumlar

`fmath`, v0.1.0’da kanıt taşıyan kesin matematik ve biçimsel doğrulama dikeyidir. v0.1.0 GitHub sürümü Linux `fmath` ve `fmath-mcp` ikililerini, `fmath-plugin` paketini ve `SHA256SUMS.txt` dosyasını yayınlar; diğer platformlarda kaynaktan derleyin. AGPL-3.0-or-later. Temel kuralı şudur: kesin hesaplama, sayısal kanıt ve biçimsel ispat farklı durumlardır. Hiçbir zaman tek duruma indirgenmezler.

SQLite kanıt defteri iddiaları tam olarak beş durumla saklar:

| Durum | Anlamı |
| :--- | :--- |
| `unverified` | Kaydedildi, denetim eklenmedi |
| `checked_numeric` | Yalnızca kesin yerel değerlendirme ya da deterministik örnekleme |
| `smt_unsat` | Temiz tek bir `unsat` kararı veren kayıtlı Z3 denemesi |
| `qed_formal` | Kapalı kalan kapıdan geçen kayıtlı Lean 4 denemesi |
| `refuted` | Somut bir karşı örnek eklendi |

`ledger update`, kapıdan geçen kayıtlı bir Lean denemesi olmadan `qed_formal` ayarlamayı, kayıtlı bir Z3 `unsat` olmadan `smt_unsat` ayarlamayı ve boş olmayan bir karşı örnek olmadan `refuted` ayarlamayı reddeder.

Yerel bir v0.1.0 koşusunun çıktıları (boşluklar kırpılmış):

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

`sin` ve `sqrt` örneklenir ve isteğe bağlı SymPy bağdaştırıcısı kurulup istenmedikçe `unknown` olarak kalır. Örnekleme asla ispata dönüşmez. SymPy köprüsü, Rust ayrıştırıcısının oluşturduğu izin listesine tabi bir JSON AST’yi `python3 -I -B -c` ile çalışan sabit bir betiğe gönderir; girdi üzerinde asla `sympify`, `eval` ya da `exec` çağırmaz.

Lean 4 kapısı, kapalı kalma kurallarının en sıkı olduğu yerdir. `fmath verify-lean` bir kaynak dizesi ya da çalışma alanı içindeki bir dosya kabul eder, yalıtılmış geçici bir `.lean` dosyası yazar, zaman aşımı ve çıktı sınırlarını uygular ve adlandırılmış her teorem ya da lemma için `#print axioms name` ekler. Bir sonuç yalnızca tüm bunlar sağlandığında `qed_formal` olur:

1. Lean hata tanılaması olmadan başarıyla çıkar.
2. Yorumlar ya da dizeler dışında hiçbir `sorry` ya da `admit` tanımlayıcısı geçmez.
3. En az bir adlandırılmış `theorem` ya da `lemma` vardır. Yalnızca anonim `example` içeren dosyalar kapalı kalır.
4. Adlandırılmış her bildirimin bir `#print axioms` raporu vardır.
5. Bildirilen her aksiyom onaylı izin listesindedir (varsayılan olarak `propext`, `Classical.choice`, `Quot.sound`).
6. Hiçbir yerde `sorryAx`, `admit` ya da onaysız bir aksiyom geçmez.

`native_decide` güven aksiyomları ve özel aksiyomlar varsayılan olarak reddedilir. MCP araç argümanları izin listesini genişletemez; yalnızca operatör sunucu başlangıcında `FMATH_LEAN_APPROVED_AXIOMS` ayarlayabilir ya da yerelde `--approve-axiom MyAxiom` gönderebilir. `sorryAx` ve `admit` asla onaylanamaz. Derleme zamanı yürütme yapıları (`#eval`, `#exit`, `#run`, `run_cmd`, `run_elab`, `run_meta`, `run_tac`, `unsafe`, `implemented_by`, `extern`, `initialize`, `builtin_initialize`, `macro`, `macro_rules`, `syntax`, `elab`, `elab_rules`, `declare_syntax_cat`, `add_decl`) Lean başlatılmadan önce reddedilir. Alt süreçler terminal yorumlayıcısı olmadan ve fcode içinde temizlenmiş bir ortamla çalışır.

Z3 denetimleri aynı dürüstlük disiplinine sahiptir: `:timeout`, `:memory_max_size` ya da `:memory_high_watermark` değerlerini geçersiz kılan betikler reddedilir; ayrıştırılan durum atomlarının sayısı `(check-sat)` komutlarının sayısına eşit olmalıdır ki `(echo "unsat")` sonucu taklit edemesin; yalnızca tek bir temiz `unsat` `smt_unsat` sayılır. Bir `sat` modeli ispat değil, karşı örnek ya da tanıktır.

Arka uçlar dürüstçe algılanır. Lean, Z3 ya da SymPy olmayan bir makinede `fmath doctor` bunu söyler ve panel de yansıtır:

```text
$ fmath panel status_ledger
{
  "badge": { "label": "NO CLAIMS", "tone": "neutral" },
  "items": [
    { "label": "QED formal", "value": "0" },
    { "label": "Lean backend", "tone": "warn", "value": "unavailable" },
    { "label": "Z3 backend", "tone": "warn", "value": "unavailable" }
  ],
  "kind": "status_ledger",
  "schema_version": 1
}
```

Paket `/math` ve `/prove` kiplerini, 11 şema kilitli MCP aracını ve dört paneli (`proof_status_badge`, `proof_goals`, `claim_ledger`, `qed_actions`) bildirir. `plugin_contract.rs`, kip `required_capabilities` listelerinin üst düzey yetenek listesinin alt kümesi olduğunu doğrular.

## Şablon ve sıradaki dikey

`vertical-template`, `github.com/ftooling/vertical-template` adresindeki yeniden kullanılabilir başlangıç noktasıdır. v0.1.0 sürümü ikili dosya içermeyen bir kaynak sürümüdür; yeni bir dikeyi Rust 1.90+ ve depoya işlenmiş Python betiğiyle kurun. Bir `vertical-core` kimlik ve panel sözleşmesi, `panel_snapshot` ve `vertical_info` sunan bir `rmcp` 3.14 stdio sunucusu, SHA-256 şema kilidi testleri, izin verilen her türü kapsayan beş panelli doğrulanmış bir `fcode-plugin.toml` ve Python ile Rust iskelet testleri taşıyan bir Python kurulum betiği içerir. Varsayılanları Steel Slate (`#64748B`, koyu mürekkep `#94A3B8`, açık mürekkep `#475569`) ve inceleme sırasında reddedilen mor varsayılanlar yerine kontrast testleridir.

`freverse` (`f*ckreverse`), v0.1.0’da statik öncelikli tersine mühendislik dikeyidir ve [github.com/ftooling/freverse](https://github.com/ftooling/freverse) adresinde yayınlanır. v0.1.0 GitHub sürümü `freverse`, `freverse-mcp`, eklenti paketi ve `SHA256SUMS.txt` içeren `freverse-v0.1.0-x86_64-unknown-linux-gnu.tar.gz` arşivini yayınlar; diğer platformlarda Rust 1.90+ ile kaynaktan derleyin. ELF32/64, PE32/PE32+ ve Mach-O 32/64 dosyalarını saf Rust `goblin` 0.10.7 ile ayrıştırır, bölümleri Shannon entropisi ve pack şüphesiyle raporlar, sınırlı import/export/sembol ve ASCII/UTF-16LE string çıkarır, NX/PIE/RELRO/stack-canary kanıtını dürüstçe verir ve hedefleri, notları, hipotezleri `.freverse/ledger.sqlite` içinde tutar. 10 şema kilitli MCP aracı, dört bildirimsel panel (`binary_status`, `sections_entropy`, `findings_notes`, `reverse_actions`) ve `/reverse` ile `/decompile` kipleri sunar. Vurgu rengi Acid Lime `#84CC16` ve M0 sınırı katıdır: çıktılar bayt olarak ayrıştırılır, asla çalıştırılmaz, hata ayıklanmaz ya da öykünülmez; dinamik istekler `dynamic_disabled` ile kapalı kalır.

## Çalışmadan önce ne başarısız oldu

İki uygulama ayrıntısını açıkta tutmakta fayda var:

- **Yetenek alt kümeleri gerçek bir hatayı yakaladı.** `fsecurity`’nin `/hack` ve `/bounty` kipleri `["mcp.bridge", "network", "process"]` gerektirir, ancak ilk manifest üst düzey `capabilities` listesinde `network` değerini atlamıştı. Sözleşme testi ve ana makine doğrulayıcısı bu uyuşmazlığı `mode_capability_missing` ile reddeder. Düzeltme `network` değerini bildirmek ve `plugin_contract.rs` içine açık bir alt küme testi eklemek oldu.
- **Panel komut argümanları manifestte yer alır.** Ana makine bir panel komutunu bildirilen argümanları ve boş bir ek argüman vektörüyle çalıştırır, MCP panel kaynaklarını `{}` ile çağırır. Genel bir `panel_snapshot` MCP aracı ana makinenin MCP kaynak yolundan panel kimliği alamaz, bu yüzden her panel `args = ["panel", "--panel", "findings_table"]` gibi kendi komut girdisini bildirir. `action_bar` panelinin hiç kaynağı yoktur; yükünü ana makine bildirilen eylemlerden kurar.

Ana makineye ait modelin takası, bir dikeyin kendine özgü görsel efektler ya da özel bir widget araç takımı gönderememesidir. Karşılığında masaüstü ve TUI aynı veriyi işler, eklentiler işaretleme enjekte edemez, yükler sınırlı kalır ve her yetenek tek bir manifest farkında görünür.

Kaynak ve sözleşmeler: [fsecurity](https://github.com/ftooling/fsecurity), [fmath](https://github.com/ftooling/fmath), [freverse](https://github.com/ftooling/freverse), [vertical-template](https://github.com/ftooling/vertical-template) ve fcode ana makinesi: <a href="https://ftooling.dev/fcode/tr/" target="_self">ftooling.dev/fcode/tr/</a>. `fsecurity`, `fmath` ve `freverse` `SHA256SUMS.txt` ile Linux v0.1.0 önizleme dosyaları yayınlar; `vertical-template` ikili dosya içermeyen bir v0.1.0 kaynak sürümü yayınlar.
