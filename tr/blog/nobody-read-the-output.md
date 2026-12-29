---
layout: post
title: Çıktıyı kimse okumadı
description: "Windows'ta PowerShell'de fcode doctor 120 saniye takıldı. Daemon alt süreci boruyu açık tutuyordu. Düzeltme main dalında, henüz sürümde değil."
date: 2027-01-02
updated: 2027-01-02
readingMinutes: 3
tags: [Windows, Rust, Güvenilirlik]
---

Windows'ta `fcode doctor | Out-Null` komutu 120 saniye sonra hâlâ dönmemişti. Çalıştıran kişi komutu elle durdurdu. #112 numaralı konu, fcode 1.0.10 (`a0f4aed`) resmi `x86_64-pc-windows-msvc` arşivi, Windows 11 Pro ve PowerShell 7 üzerindeki takılmayı anlatıyor. Komuttan önce daemon çalışmıyordu.

## Boru her yazıcıyı bekler

`fcode doctor`, çalışan daemon yoksa yenisini başlatır. PowerShell'de `Out-Null` komutun çıktısını bir borudan okuyup atar. Komut, o borunun yazma ucunu tutan her süreç kendi ucunu kapatana kadar bitmez.

Windows'ta alt süreçler devralınabilir tanıtıcıları varsayılan olarak devralır. PowerShell borusunun yazma ucuyla başlayan bir alt süreç, yaşadığı sürece boruyu açık tutar. Kimse çıktıyı okumasa bile.

Rapor bunu olası neden olarak gösteriyor. Daemon, PowerShell borusunun yazma ucunu devralmıştı; `fcode doctor` da hâlâ çalışan bir daemonu bekledi.

<figure class="post-diagram">
<svg viewBox="0 0 340 232" role="img" aria-label="PowerShell, fcode doctor komutunu Out-Null üzerinden çalıştırır. Daemon boş stdin ile başlar, stdout ve stderr dosyalarını daemon.log'a yazar ve boru tanıtıcısı devralmaz. Böylece boru kapanır ve istem geri döner. Daemon, daemon.pid dosyasını HTTP portunu ve IPC dinleyicisini bağladıktan sonra yazar." style="max-width:420px;margin:0 auto">
  <defs>
    <marker id="arrow-pipe-tr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ft-accent)"></path>
    </marker>
  </defs>
  <rect x="44" y="8" width="252" height="40" rx="6" fill="var(--ft-bg-soft)" stroke="currentColor" stroke-width="1.5"></rect>
  <text x="170" y="33" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">PowerShell | Out-Null</text>
  <path d="M 170 48 V 86" fill="none" stroke="var(--ft-accent)" stroke-width="1.5" marker-end="url(#arrow-pipe-tr)"></path>
  <text x="178" y="70" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11">boru devralınmaz</text>
  <rect x="60" y="90" width="220" height="82" rx="6" fill="var(--ft-bg-soft)" stroke="var(--ft-accent)" stroke-width="1.5"></rect>
  <text x="170" y="112" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="13" text-anchor="middle">daemon</text>
  <text x="170" y="132" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">stdin boş</text>
  <text x="170" y="150" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">stdout ve stderr daemon.log'a</text>
  <text x="170" y="200" fill="var(--ft-text-1)" font-family="IBM Plex Mono, monospace" font-size="12" text-anchor="middle">boru kapanır, istem döner</text>
  <text x="170" y="222" fill="var(--ft-text-2)" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">daemon.pid port ve IPC bağlandıktan sonra</text>
</svg>
</figure>

## Daemon boruyu almadan başlıyor

Düzeltme `ensure_daemon` içinde. `std::process::Command` komutunu `OsStr` yollarıyla kuruyor. Alt sürecin stdin'i boş; stdout ve stderr `daemon.log` dosyasına yazıyor. Unix'te kendi süreç grubunda başlıyor. Windows'ta `CREATE_NO_WINDOW (0x0800_0000)` ve `CREATE_NEW_PROCESS_GROUP (0x0000_0200)` bayraklarını alıyor.

Windows başlatmasından hemen önce `fcode_winjob::clear_standard_handle_inheritance()`, geçerli sürecin stdin, stdout ve stderr tanıtıcılarındaki `HANDLE_FLAG_INHERIT` bayrağını temizliyor. Geçersiz ya da boş tanıtıcıları atlıyor; bayat `ERROR_INVALID_HANDLE` hatasını zaten temiz sayıyor. Sonra `drop(child)` daemonu işletim sistemine bırakıyor.

## Pid dosyasını artık daemon yazıyor

Aynı değişiklik `daemon.pid` dosyasını kimin yazacağını da belirliyor. Daemon dosyayı `<--db klasörü>/daemon.pid` yoluna, HTTP portunu ve IPC dinleyicisini bağladıktan sonra yazıyor. CLI ve masaüstü uygulaması artık o dosyaya yazmıyor. Böylece iki daemon birlikte başlarsa portu kaybeden, çalışan daemonun pid dosyasının yerine kendi pid'ini koyamıyor.

Masaüstü güncelleme kapanışı da bir süreci durdurmadan önce daha fazlasına bakıyor. Pid'in `fcode-daemon.exe` olup olmadığını ve normalize edilmiş `--db` yolunun eşleşip eşleşmediğini doğruluyor. Veritabanı yolu ortam üzerinden geçiriliyor.

## 120 saniyelik regresyon testi

`crates/fcode-daemon/tests/cli_daemon_pipes.rs` dosyası 120 saniyelik `START_DEADLINE` ile bir regresyon testi ekliyor. Test pid temizliğini, aynı portta ikinci daemonun pid'i değiştirmeden çıkmasını, Linux'ta stdin'in `/dev/null` ile karşılaştırılmasını ve `FCODE_IPC_SOCKET` geçersiz kılmasını kapsıyor.

## Ne zaman geliyor

```powershell
# Windows PowerShell 7'de bildirilen komut.
fcode doctor | Out-Null
```

[PR #134](https://github.com/ftooling/fcode/pull/134), 2026-12-29'da `b96ca8bc49746c7f181002cb270fc36df10d9e5f` commitiyle birleşti. Kayıt, değişiklik günlüğünde Unreleased altında duruyor. Yani bir sonraki sürümle gelecek ve henüz bir sürümde yok. O zamana kadar Windows'ta `fcode doctor` takılırsa rapor boruyu neyin açık tuttuğunu anlatıyor.

Rapor [konu #112](https://github.com/ftooling/fcode/issues/112) içinde. Kurulumu <a href="https://ftooling.dev/fcode/tr/" target="_self">fcode dokümanları</a> anlatıyor; diğer yazılar [mühendislik blogunda](/tr/blog/).
