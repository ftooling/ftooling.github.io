// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Bilingual copy dictionary for the ftooling.dev portal.
// Voice: direct, technical, evidence-first, dry humor. No hype phrases, no em-dashes.

export type Locale = 'en' | 'tr'

export interface WordmarkCopy {
  formal: string
  playful: string
}

export interface SubstrateItem {
  num: string
  title: string
  body: string
}

export interface PrincipleItem {
  num: string
  title: string
  body: string
}

export interface StatItem {
  id: 'release' | 'providers' | 'presets' | 'platforms'
  value: string
  label: string
  note: string
}

export interface FaqItem {
  q: string
  a: string
}

export interface FaqCopy {
  kicker: string
  title: string
  lead: string
  items: FaqItem[]
}

export interface PortalCopy {
  meta: {
    title: string
    description: string
    ogLocale: string
    ogImageAlt: string
  }
  ui: {
    skip: string
    menuOpen: string
    menuClose: string
    menuLabel: string
    primaryNavLabel: string
    footerNavLabel: string
    themeToLight: string
    themeToDark: string
    themeLabel: string
    languageLabel: string
    switchToEnglish: string
    switchToTurkish: string
    homeLabel: string
    copy: string
    copied: string
    copyAria: string
    wordmarkHint: string
    externalLabel: string
    terminalLabel: string
  }
  nav: {
    verticals: string
    substrate: string
    principles: string
    brand: string
    faq: string
    docs: string
    github: string
  }
  hero: {
    kicker: string
    titleLead: string
    titleTail: string
    lead: string
    primary: string
    secondary: string
    releaseLabel: string
    releaseNotes: string
    publishedPrefix: string
    terminalTitle: string
    terminalMeta: string
  }
  substrate: {
    kicker: string
    title: string
    lead: string
    items: SubstrateItem[]
    footnote: string
    standards: string
    benchmarks: string
  }
  verticals: {
    kicker: string
    title: string
    lead: string
    accentLabel: string
    licenseLabel: string
    statusShipped: string
    statusBlueprint: string
    blueprintNote: string
    fcode: {
      role: string
      blurb: string
      docs: string
      github: string
      release: string
      platforms: string
    }
    fmath: {
      role: string
      blurb: string
    }
    fsecurity: {
      role: string
      blurb: string
    }
  }
  principles: {
    kicker: string
    title: string
    lead: string
    items: PrincipleItem[]
    quote: string
    quoteLabel: string
  }
  evidence: {
    kicker: string
    title: string
    lead: string
    stats: StatItem[]
    releaseLabel: string
    publishedPrefix: string
    releaseNotes: string
    benchmarks: string
    standards: string
    allReleases: string
    installTitle: string
    installLead: string
  }
  brand: {
    kicker: string
    title: string
    p1: string
    p2: string
    familyTitle: string
    familyNote: string
    repoLink: string
    tokensLink: string
    tiles: Record<'ftooling' | 'fcode' | 'fmath' | 'fsecurity', { role: string; status: string }>
  }
  faq: FaqCopy
  footer: {
    tagline: string
    productsTitle: string
    orgTitle: string
    statusTitle: string
    docs: string
    github: string
    releases: string
    benchmarks: string
    brandRepo: string
    githubOrg: string
    security: string
    contact: string
    fcodeLive: string
    fmathStatus: string
    fsecurityStatus: string
    license: string
    copyright: string
    privacyNote: string
  }
}

export const WORDMARKS: Record<'ftooling' | 'fcode' | 'fmath' | 'fsecurity', WordmarkCopy> = {
  ftooling: { formal: 'ftooling', playful: 'f*cktooling' },
  fcode: { formal: 'fcode', playful: 'f*ckcode' },
  fmath: { formal: 'fmath', playful: 'f*ckmath' },
  fsecurity: { formal: 'fsecurity', playful: 'f*cksecurity' },
}

export const INSTALL_COMMANDS = [
  {
    id: 'unix',
    label: 'Linux / macOS',
    command: 'curl -fsSL https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.sh | bash',
  },
  {
    id: 'windows',
    label: 'Windows PowerShell',
    command: 'irm https://raw.githubusercontent.com/ftooling/fcode/main/scripts/install.ps1 | iex',
  },
  {
    id: 'brew',
    label: 'Homebrew',
    command: 'brew install ftooling/tap/fcode',
  },
] as const

export interface TerminalLine {
  kind: 'cmd' | 'version' | 'comment'
  text: string
}

export function terminalScript(locale: Locale): TerminalLine[] {
  const comments =
    locale === 'tr'
      ? {
          doctor: '# ikililer, veri dizini, daemon ve sağlayıcı anahtarlarını denetle',
          tui: '# etkileşimli Ratatui TUI (gerekirse daemon’u başlatır)',
        }
      : {
          doctor: '# check binaries, data dir, daemon, and provider keys',
          tui: '# interactive Ratatui TUI (starts the daemon if needed)',
        }
  const prompt =
    locale === 'tr'
      ? 'fcode run "Mimariyi oku, ilgili testleri çalıştır ve kanıt sun."'
      : 'fcode run "Read the architecture, run the relevant tests, and report evidence."'
  return [
    { kind: 'cmd', text: 'fcode --version' },
    { kind: 'version', text: '' },
    { kind: 'cmd', text: 'fcode doctor' },
    { kind: 'comment', text: comments.doctor },
    { kind: 'cmd', text: 'fcode' },
    { kind: 'comment', text: comments.tui },
    { kind: 'cmd', text: prompt },
  ]
}

export const FOOTER_LINKS = {
  docs: 'https://ftooling.dev/fcode/',
  github: 'https://github.com/ftooling/fcode',
  releases: 'https://github.com/ftooling/fcode/releases',
  benchmarks: 'https://ftooling.dev/fcode/benchmarks',
  standards: 'https://ftooling.dev/fcode/standards',
  brandRepo: 'https://github.com/ftooling/brand',
  tokens: 'https://github.com/ftooling/brand/blob/main/tokens/tokens.css',
  guidelines: 'https://github.com/ftooling/brand/blob/main/GUIDELINES.md',
  org: 'https://github.com/ftooling',
  security: 'mailto:security@ftooling.dev',
  contact: 'mailto:hello@ftooling.dev',
} as const

export const en: PortalCopy = {
  meta: {
    title: 'ftooling · local-first Rust agent tools',
    description:
      'ftooling builds native, local-first Rust tools where autonomous agents plan, edit, verify, and ship across hard technical verticals. First shipped product: fcode.',
    ogLocale: 'en_US',
    ogImageAlt:
      'ftooling card: Autonomous agent tools for the hard verticals. One native Rust core; fcode is shipped, fmath and fsecurity are in design.',
  },
  ui: {
    skip: 'Skip to content',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    menuLabel: 'Main navigation',
    primaryNavLabel: 'Primary',
    footerNavLabel: 'Footer navigation',
    themeToLight: 'Switch to light theme',
    themeToDark: 'Switch to dark theme',
    themeLabel: 'Color theme',
    languageLabel: 'Language',
    switchToEnglish: 'Switch to English',
    switchToTurkish: 'Switch to Turkish',
    homeLabel: 'ftooling home',
    copy: 'Copy',
    copied: 'Copied',
    copyAria: 'Copy install command',
    wordmarkHint: 'Toggle playful spelling',
    externalLabel: 'opens in a new tab',
    terminalLabel: 'Example fcode terminal session',
  },
  nav: {
    verticals: 'Products',
    substrate: 'Architecture',
    principles: 'Principles',
    brand: 'Brand',
    faq: 'FAQ',
    docs: 'fcode docs',
    github: 'GitHub',
  },
  hero: {
    kicker: 'FTOOLING / LOCAL-FIRST RUST TOOLS',
    titleLead: 'Autonomous agent tools for the',
    titleTail: 'hard verticals.',
    lead: 'ftooling is a small, stubborn Rust shop. We build native, local-first tools where autonomous agents plan, edit, verify, and ship with evidence. No Python runtime, no Electron, no surprise telemetry.',
    primary: 'Explore fcode',
    secondary: 'See the architecture',
    releaseLabel: 'Latest fcode release',
    releaseNotes: 'Release notes',
    publishedPrefix: 'Published',
    terminalTitle: 'fcode / cli',
    terminalMeta: 'Linux / macOS',
  },
  substrate: {
    kicker: '01 / ARCHITECTURE',
    title: 'One native engine under every product.',
    lead: 'Every ftooling product is designed around one local Rust core: event-sourced journal, explicit approvals, artifacts that stay on your machine. fcode proves it today; fmath and fsecurity come next.',
    items: [
      {
        num: '01',
        title: 'Event-sourced journal',
        body: 'One daemon owns an append-only SQLite journal. CLI, TUI, desktop, MCP, and ACP clients replay the same history, no parallel state.',
      },
      {
        num: '02',
        title: 'Hash-verified edits',
        body: 'Writes verify LINE#HASH anchors and fail closed on drift. Every change gets a checkpoint first.',
      },
      {
        num: '03',
        title: 'Built-in /swarm',
        body: 'Orchestrator, planner, cross-family critic, and worktree workers run as engine sessions with logical file locks and critic veto.',
      },
      {
        num: '04',
        title: 'Local-first by default',
        body: 'Keys, sessions, and repo data stay local. Telemetry is opt-in, scrubbed locally, and honors DO_NOT_TRACK=1.',
      },
      {
        num: '05',
        title: 'Zero runtime overhead',
        body: 'Static Rust binaries. No Python, Node, or Electron wrappers. fcode --version starts in about 1 ms; idle daemon sits near 14 MiB.',
      },
      {
        num: '06',
        title: 'Strict security boundaries',
        body: 'Model allowlists, capability-scoped plugins, workspace-root checks, and zero hidden provider fallbacks. Crossing a boundary asks first.',
      },
    ],
    footnote: 'Shipped fcode engine properties. Details live in the fcode docs and benchmark report.',
    standards: 'Open standards',
    benchmarks: 'Benchmarks',
  },
  verticals: {
    kicker: '02 / PRODUCTS',
    title: 'Three hard verticals. One grammar.',
    lead: 'Each product runs on the same native core with its own mark, accent, and workflow, plus a shared engine, brand, and release discipline.',
    accentLabel: 'Accent',
    licenseLabel: 'License',
    statusShipped: 'Shipped',
    statusBlueprint: 'Blueprint',
    blueprintNote: 'In design. No public binary or repo yet.',
    fcode: {
      role: 'Native Rust coding agent',
      blurb:
        'One event-sourced daemon behind CLI, Ratatui TUI, Tauri v2 desktop, MCP, ACP, and built-in /swarm. 330+ providers, LINE#HASH edits, EN/TR interfaces.',
      docs: 'fcode docs',
      github: 'GitHub',
      release: 'Release notes',
      platforms: 'Linux / macOS / Windows',
    },
    fmath: {
      role: 'Formal verification tool',
      blurb:
        'Lean 4 proof states, QED checks, and spec-to-proof loops for machine-checked certainty. Designed for the planned native core.',
    },
    fsecurity: {
      role: 'Security audit tool',
      blurb:
        'Scoped recon, focused audit passes, and guardrails that stay inside scope. Signal Amber, not Matrix green. Designed for the planned native core.',
    },
  },
  principles: {
    kicker: '03 / OPERATING RULES',
    title: 'Zero bloat is a rule.',
    lead: 'The goal is blunt: autonomous agents at full speed, drudgery gone. No runtime bloat, hidden telemetry, or claims without evidence.',
    items: [
      {
        num: '01',
        title: 'Local first.',
        body: 'Project data, credentials, and session history stay on your machine. Cloud calls reach only the provider you configure.',
      },
      {
        num: '02',
        title: 'Evidence, not claims.',
        body: 'Every claim ties to versioned benchmark JSON, SHA-256 checksums, and CI gates. No invented metrics or round-number theater.',
      },
      {
        num: '03',
        title: 'Ship when it is real.',
        body: 'fcode ships with checksums and installers. fmath and fsecurity stay labeled blueprint until binaries exist.',
      },
      {
        num: '04',
        title: 'Own the whole stack.',
        body: 'Rust from daemon to Tauri desktop. No Python, Node, or Electron wrapper in the dependency tree.',
      },
    ],
    quote: 'For engineers who read diffs, not dashboards.',
    quoteLabel: 'Working note',
  },
  evidence: {
    kicker: '04 / EVIDENCE',
    title: 'Shipped: fcode.',
    lead: 'Every number below comes from the public fcode repository and latest GitHub release.',
    stats: [
      { id: 'release', value: '', label: 'Latest release', note: '' },
      { id: 'providers', value: '330+', label: 'providers in catalog', note: 'Explicit model allowlist' },
      { id: 'presets', value: '6', label: 'MCP presets', note: 'No credentials needed' },
      { id: 'platforms', value: '3', label: 'desktop targets', note: 'Linux, macOS, Windows' },
    ],
    releaseLabel: 'Latest release',
    publishedPrefix: 'Published',
    releaseNotes: 'Release notes',
    benchmarks: 'Benchmarks',
    standards: 'Open standards',
    allReleases: 'All releases',
    installTitle: 'Install fcode.',
    installLead: 'Installers verify SHA256SUMS.txt before touching your PATH.',
  },
  brand: {
    kicker: '05 / NAME AND BRAND',
    title: 'Formal in code. Playful on hover.',
    p1: 'ftooling is the formal name in packages, DNS, installers, and allowlists. Hover or tap a wordmark for the f*ck spelling: roughly the sound of a release build breaking at 2 AM.',
    p2: 'Same pact everywhere: fcode, fmath, and fsecurity stay plain in binaries, repos, URLs, installers, and search results. The playful spelling never ships in a command.',
    familyTitle: 'Four marks, one silhouette.',
    familyNote: 'Each product keeps the notched f silhouette plus one signature: rounded bar (fcode), proof slash (fmath), audit wedge (fsecurity).',
    repoLink: 'ftooling/brand',
    tokensLink: 'Tokens and guidelines',
    tiles: {
      ftooling: { role: 'Parent org. Obsidian Dark and Bone Light, Signal Red', status: 'Organization' },
      fcode: { role: 'Surgical diffs, speed, compiler heat', status: 'Shipped' },
      fmath: { role: 'Lean 4 proofs, QED clarity', status: 'Blueprint' },
      fsecurity: { role: 'Focused audit, scope guard', status: 'Blueprint' },
    },
  },
  faq: {
    kicker: '06 / FAQ',
    title: 'Straight answers.',
    lead: 'Short answers to what engineers ask before installing or citing the stack.',
    items: [
      {
        q: 'What is fcode?',
        a: "fcode is ftooling's shipped native Rust coding agent. One event-sourced daemon serves the CLI, Ratatui TUI, Tauri v2 desktop app, MCP and ACP clients, and built-in /swarm.",
      },
      {
        q: 'Is fcode free and open source?',
        a: 'Yes. fcode is licensed under AGPL-3.0-or-later. Source and releases are public at github.com/ftooling/fcode, and model provider keys are read from your environment.',
      },
      {
        q: 'Does fcode send telemetry?',
        a: 'Telemetry is opt-in and disabled by default. DO_NOT_TRACK=1 or FCODE_TELEMETRY=0 disables diagnostics globally. Keys, sessions, and repository data stay on your machine.',
      },
      {
        q: 'Are fmath and fsecurity available to install?',
        a: 'No. fmath and fsecurity are blueprint products in design. There are no public binaries, repositories, or install commands yet; fcode is the only shipped product.',
      },
      {
        q: 'How do I verify an fcode release?',
        a: 'Download archives or installers from the GitHub release page and verify SHA256SUMS.txt. Install scripts verify the checksum file before touching your PATH. Code signing is pending SignPath Foundation approval.',
      },
    ],
  },
  footer: {
    tagline: 'Local-first Rust tools for autonomous agents.',
    productsTitle: 'Products',
    orgTitle: 'Organization',
    statusTitle: 'Status',
    docs: 'fcode docs',
    github: 'fcode on GitHub',
    releases: 'Releases',
    benchmarks: 'Benchmarks',
    brandRepo: 'ftooling/brand',
    githubOrg: 'GitHub org',
    security: 'Security: security@ftooling.dev',
    contact: 'Contact: hello@ftooling.dev',
    fcodeLive: 'fcode release',
    fmathStatus: 'fmath · blueprint',
    fsecurityStatus: 'fsecurity · blueprint',
    license: 'AGPL-3.0-or-later',
    copyright: 'Copyright (C) 2026 Furkan Köykıran',
    privacyNote: 'No trackers. No third-party scripts.',
  },
}

export const tr: PortalCopy = {
  meta: {
    title: 'ftooling · yerel Rust ajan araçları',
    description:
      'ftooling, otonom ajanların zorlu teknik alanlarda planlayıp düzenlemesi, doğrulaması ve kanıtla teslim etmesi için yerel Rust araçları geliştirir. İlk yayındaki ürün: fcode.',
    ogLocale: 'tr_TR',
    ogImageAlt:
      'ftooling kartı: Zorlu alanlar için otonom ajan araçları. Tek yerel Rust çekirdeği; fcode yayında, fmath ve fsecurity tasarım aşamasında.',
  },
  ui: {
    skip: 'İçeriğe geç',
    menuOpen: 'Menüyü aç',
    menuClose: 'Menüyü kapat',
    menuLabel: 'Mobil menü',
    primaryNavLabel: 'Ana menü',
    footerNavLabel: 'Alt menü',
    themeToLight: 'Açık temaya geç',
    themeToDark: 'Koyu temaya geç',
    themeLabel: 'Renk teması',
    languageLabel: 'Dil',
    switchToEnglish: 'İngilizceye geç',
    switchToTurkish: 'Türkçeye geç',
    homeLabel: 'ftooling ana sayfa',
    copy: 'Kopyala',
    copied: 'Kopyalandı',
    copyAria: 'Kurulum komutunu kopyala',
    wordmarkHint: 'Eğlenceli yazımı aç/kapat',
    externalLabel: 'yeni sekmede açılır',
    terminalLabel: 'Örnek fcode terminal oturumu',
  },
  nav: {
    verticals: 'Ürünler',
    substrate: 'Mimari',
    principles: 'İlkeler',
    brand: 'Marka',
    faq: 'SSS',
    docs: 'fcode dokümanları',
    github: 'GitHub',
  },
  hero: {
    kicker: 'FTOOLING / YEREL RUST AJAN ARAÇLARI',
    titleLead: 'Zorlu alanlar için',
    titleTail: 'otonom ajan araçları.',
    lead: 'ftooling, küçük ve inatçı bir Rust ekibi. Ajanların planlayıp düzenlediği, doğrulayıp kanıtla teslim ettiği yerel Rust araçları geliştiriyoruz. Python çalışma zamanı yok, Electron yok, habersiz telemetri yok.',
    primary: 'fcode’u incele',
    secondary: 'Mimariyi gör',
    releaseLabel: 'Güncel fcode sürümü',
    releaseNotes: 'Sürüm notları',
    publishedPrefix: 'Yayın tarihi',
    terminalTitle: 'fcode / cli',
    terminalMeta: 'Linux / macOS',
  },
  substrate: {
    kicker: '01 / MİMARİ',
    title: 'Her ürünün altında tek yerel motor.',
    lead: 'Her ftooling ürünü tek bir yerel Rust çekirdeği için tasarlandı: olay kaynaklı günlük, açık onaylar ve makinede kalan çıktılar. fcode bunu bugün kanıtlıyor; fmath ve fsecurity sırada.',
    items: [
      {
        num: '01',
        title: 'Olay tabanlı günlük',
        body: 'Tek bir daemon yalnızca ekleme yapılan bir SQLite günlüğü tutar. CLI, TUI, masaüstü, MCP ve ACP istemcileri aynı geçmişi oynatır, ayrı durum tutmaz.',
      },
      {
        num: '02',
        title: 'Hash doğrulamalı düzenleme',
        body: 'Yazımlar satır ve hash’i LINE#HASH ile doğrular; kayma olursa yazmaz. Her değişiklikten önce kontrol noktası alınır; her adım izlenebilir.',
      },
      {
        num: '03',
        title: 'Yerleşik /swarm',
        body: 'Orkestratör, planlayıcı, farklı model ailelerinden eleştirmen ve worktree çalışanları gerçek motor oturumları olarak çalışır; mantıksal dosya kilitleri ve eleştirmen vetosu devrededir.',
      },
      {
        num: '04',
        title: 'Varsayılan olarak yerel',
        body: 'Anahtarlar, oturumlar ve depo verileri makinede kalır. Telemetri isteğe bağlıdır, yerelde temizlenir ve DO_NOT_TRACK=1 ayarına uyar.',
      },
      {
        num: '05',
        title: 'Sıfır çalışma zamanı yükü',
        body: 'Statik Rust ikilileri; Python, Node ya da Electron sarmalayıcısı yok. fcode --version yaklaşık 1 ms’de açılır, boştaki daemon yaklaşık 14 MiB kalır.',
      },
      {
        num: '06',
        title: 'Kesin güvenlik sınırları',
        body: 'Model izin listeleri, yetki kapsamlı eklentiler, çalışma alanı kökü kontrolleri ve gizli sağlayıcı yedeği yok. Bir işlem sınırı aşacaksa önce sorar.',
      },
    ],
    footnote: 'Bunlar fcode motorunun yayındaki özellikleri. Ayrıntılar fcode dokümanlarında ve benchmark raporunda.',
    standards: 'Açık standartlar',
    benchmarks: 'Benchmark sonuçları',
  },
  verticals: {
    kicker: '02 / ÜRÜNLER',
    title: 'Üç zorlu alan. Tek dil.',
    lead: 'Her ürün aynı yerel çekirdekte kendi işareti, vurgu rengi ve iş akışıyla çalışır; motor, marka ve sürüm disiplini ortak.',
    accentLabel: 'Vurgu',
    licenseLabel: 'Lisans',
    statusShipped: 'Yayında',
    statusBlueprint: 'Taslak',
    blueprintNote: 'Tasarım aşamasında. Henüz herkese açık bir ikili ya da depo yok.',
    fcode: {
      role: 'Yerel Rust kodlama ajanı',
      blurb:
        'Tek olay kaynaklı daemon; CLI, Ratatui TUI, Tauri v2 masaüstü, MCP, ACP ve yerleşik /swarm. 330+ sağlayıcı, LINE#HASH düzenlemeleri, EN/TR arayüz.',
      docs: 'fcode dokümanları',
      github: 'GitHub',
      release: 'Sürüm notları',
      platforms: 'Linux / macOS / Windows',
    },
    fmath: {
      role: 'Biçimsel doğrulama aracı',
      blurb:
        'Lean 4 kanıt durumları, QED kontrolleri ve makineyle doğrulanmış kesinlik için spesifikasyondan kanıta döngüler. Planlanan yerel çekirdek için tasarlandı.',
    },
    fsecurity: {
      role: 'Güvenlik denetimi aracı',
      blurb:
        'Belirlenen kapsamda keşif, odaklı denetim turları ve sınır dışına çıkmayan koruma hatları. Matrix yeşili yerine Signal Amber. Planlanan yerel çekirdek için tasarlandı.',
    },
  },
  principles: {
    kicker: '03 / ÇALIŞMA İLKELERİ',
    title: 'Sıfır şişkinlik bir kuraldır.',
    lead: 'Hedef net: otonom ajanlar tam hızda, angarya yok. Şişkin çalışma zamanı, gizli telemetri ya da kanıtsız iddia yok.',
    items: [
      {
        num: '01',
        title: 'Önce yerel',
        body: 'Proje verileri, kimlik bilgileri ve oturum geçmişi makinede kalır. Bulut çağrıları yalnızca yapılandırdığın sağlayıcıya gider.',
      },
      {
        num: '02',
        title: 'İddia değil kanıt',
        body: 'Her iddia sürümlenmiş benchmark JSON’una, SHA-256 sağlama toplamına ve CI kapısına bağlanır. Uydurma metrik ya da yuvarlak rakam yok.',
      },
      {
        num: '03',
        title: 'Hazır olunca yayınla',
        body: 'fcode sağlama toplamları ve kurulum betikleriyle yayında. fmath ve fsecurity, ikilileri çıkana kadar taslak etiketiyle kalır.',
      },
      {
        num: '04',
        title: 'Tüm katmanlar Rust',
        body: 'Daemon’dan Tauri masaüstü uygulamasına kadar her şey Rust. Bağımlılık ağacında Python, Node ya da Electron sarmalayıcısı yok.',
      },
    ],
    quote: 'Pano izlemek yerine diff okuyan mühendisler için.',
    quoteLabel: 'Çalışma notu',
  },
  evidence: {
    kicker: '04 / KANIT',
    title: 'Yayında: fcode.',
    lead: 'Aşağıdaki her rakam herkese açık fcode deposundan ve güncel GitHub sürümünden gelir.',
    stats: [
      { id: 'release', value: '', label: 'Güncel sürüm', note: '' },
      { id: 'providers', value: '330+', label: 'katalogdaki sağlayıcı', note: 'Açık model izin listesi' },
      { id: 'presets', value: '6', label: 'MCP ön ayarı', note: 'Kimlik bilgisi gerekmez' },
      { id: 'platforms', value: '3', label: 'masaüstü hedefi', note: 'Linux, macOS, Windows' },
    ],
    releaseLabel: 'Güncel sürüm',
    publishedPrefix: 'Yayın tarihi',
    releaseNotes: 'Sürüm notları',
    benchmarks: 'Benchmark sonuçları',
    standards: 'Açık standartlar',
    allReleases: 'Tüm sürümler',
    installTitle: 'fcode’u kur.',
    installLead: 'Kurulum betikleri PATH’e dokunmadan önce SHA256SUMS.txt dosyasını doğrular.',
  },
  brand: {
    kicker: '05 / İSİM VE MARKA',
    title: 'Kodda resmi, üzerine gelince eğlenceli.',
    p1: 'ftooling; paketlerde, DNS’te, kurulumlarda ve izin listelerinde resmi isim. Wordmark’a gelince ya da dokununca f*ck’li yazım çıkar: gece 02.00’de kırılan bir sürüm derlemesinin sesi.',
    p2: 'Aynı kural her üründe geçerli. fcode, fmath ve fsecurity; ikililerde, depolarda, URL’lerde, kurulumlarda ve arama sonuçlarında hep sade kalır. Eğlenceli yazım isteğe bağlıdır, hiçbir komuta girmez.',
    familyTitle: 'Dört işaret, tek siluet.',
    familyNote: 'Her ürün çentikli f siluetini korur ve tek bir geometrik imza ekler: fcode için yuvarlak çubuk, fmath için eğik çizgi, fsecurity için denetim üçgeni.',
    repoLink: 'ftooling/brand',
    tokensLink: 'Token’lar ve kılavuz',
    tiles: {
      ftooling: { role: 'Çatı kuruluş. Obsidian Dark ve Bone Light, Signal Red', status: 'Çatı kuruluş' },
      fcode: { role: 'Cerrahi diff’ler, hız, hızlı derleme', status: 'Yayında' },
      fmath: { role: 'Lean 4 kanıtları, QED netliği', status: 'Taslak' },
      fsecurity: { role: 'Odaklı denetim, kapsam koruması', status: 'Taslak' },
    },
  },
  faq: {
    kicker: '06 / SSS',
    title: 'Kısa ve net yanıtlar.',
    lead: 'Kurulumdan önce mühendislerin sorduğu sorulara kısa yanıtlar.',
    items: [
      {
        q: 'fcode nedir?',
        a: 'fcode, ftooling’in yayındaki yerel Rust kodlama ajanıdır. Tek bir olay kaynaklı daemon; CLI, Ratatui TUI, Tauri v2 masaüstü uygulaması, MCP ve ACP istemcileri ile yerleşik /swarm aynı geçmişi oynatır.',
      },
      {
        q: 'fcode ücretsiz ve açık kaynak mı?',
        a: 'Evet. fcode AGPL-3.0-or-later lisansıyla yayınlanır. Kaynak kodu ve sürümler github.com/ftooling/fcode adresinde herkese açıktır; model sağlayıcı anahtarları senin ortamından okunur.',
      },
      {
        q: 'fcode telemetri gönderir mi?',
        a: 'Telemetri isteğe bağlıdır ve varsayılan olarak kapalıdır. DO_NOT_TRACK=1 ya da FCODE_TELEMETRY=0 tanılarını tamamen kapatır. Anahtarlar, oturumlar ve depo verileri makinede kalır.',
      },
      {
        q: 'fmath ve fsecurity kurulabilir mi?',
        a: 'Hayır. fmath ve fsecurity tasarım aşamasındaki taslak ürünlerdir. Henüz herkese açık ikili, depo ya da kurulum komutu yoktur; yayındaki tek ürün fcode’tur.',
      },
      {
        q: 'Bir fcode sürümünü nasıl doğrularım?',
        a: 'Arşivleri ya da kurulum dosyalarını GitHub sürüm sayfasından indir ve SHA256SUMS.txt dosyasını doğrula. Kurulum betikleri PATH’e dokunmadan önce sağlama toplamını kontrol eder. Kod imzalama SignPath Foundation onayı bekliyor.',
      },
    ],
  },
  footer: {
    tagline: 'Otonom ajanlar için yerel Rust araçları.',
    productsTitle: 'Ürünler',
    orgTitle: 'Kuruluş',
    statusTitle: 'Durum',
    docs: 'fcode dokümanları',
    github: 'GitHub’da fcode',
    releases: 'Sürümler',
    benchmarks: 'Benchmark sonuçları',
    brandRepo: 'ftooling/brand',
    githubOrg: 'GitHub organizasyonu',
    security: 'Güvenlik: security@ftooling.dev',
    contact: 'İletişim: hello@ftooling.dev',
    fcodeLive: 'fcode sürümü',
    fmathStatus: 'fmath · taslak',
    fsecurityStatus: 'fsecurity · taslak',
    license: 'AGPL-3.0-or-later',
    copyright: 'Copyright (C) 2026 Furkan Köykıran',
    privacyNote: 'İzleyici yok. Üçüncü taraf betiği yok.',
  },
}

export const COPY: Record<Locale, PortalCopy> = { en, tr }
