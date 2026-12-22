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
          doctor: '# ikili dosyaları, veri dizinini, daemon’u ve sağlayıcı anahtarlarını denetle',
          tui: '# etkileşimli Ratatui TUI (gerekirse daemon’u başlatır)',
        }
      : {
          doctor: '# check binaries, data dir, daemon, and provider keys',
          tui: '# interactive Ratatui TUI (starts the daemon if needed)',
        }
  return [
    { kind: 'cmd', text: 'fcode --version' },
    { kind: 'version', text: '' },
    { kind: 'cmd', text: 'fcode doctor' },
    { kind: 'comment', text: comments.doctor },
    { kind: 'cmd', text: 'fcode' },
    { kind: 'comment', text: comments.tui },
    {
      kind: 'cmd',
      text: 'fcode run "Read the architecture, run the relevant tests, and report evidence."',
    },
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
    title: 'ftooling · local-first Rust agent workbenches',
    description:
      'ftooling builds local-first, native Rust workbenches where autonomous agents plan, edit, verify, and ship across hard technical verticals. First shipped vertical: fcode.',
    ogLocale: 'en_US',
    ogImageAlt: 'ftooling: local-first Rust agent workbenches',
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
    wordmarkHint: 'Toggle playful wordmark',
    externalLabel: 'opens in a new tab',
    terminalLabel: 'Example fcode terminal session',
  },
  nav: {
    verticals: 'Verticals',
    substrate: 'Substrate',
    principles: 'Principles',
    brand: 'Brand',
    docs: 'fcode docs',
    github: 'GitHub',
  },
  hero: {
    kicker: 'FTOOLING / LOCAL-FIRST RUST TOOLING',
    titleLead: 'Agent workbenches for the',
    titleTail: 'hard verticals.',
    lead: 'ftooling is a small, stubborn Rust tooling org. We build native, local-first workbenches where autonomous agents plan, edit, verify, and ship with real evidence. No Python runtime, no Electron shell, no telemetry you did not ask for.',
    primary: 'Explore fcode',
    secondary: 'Read the substrate',
    releaseLabel: 'Latest fcode release',
    releaseNotes: 'Release notes',
    publishedPrefix: 'Published',
    terminalTitle: 'fcode / shell',
    terminalMeta: 'Linux / macOS',
  },
  substrate: {
    kicker: '01 / THE SUBSTRATE',
    title: 'One native engine under every vertical.',
    lead: 'Every ftooling workbench is designed to run on the same local Rust substrate: one event-sourced journal, explicit approvals, and artifacts that stay on your machine. fcode proves the substrate today. fmath and fsecurity inherit it next.',
    items: [
      {
        num: '01',
        title: 'Event-sourced journal',
        body: 'A single daemon owns an append-only SQLite journal. CLI, TUI, Desktop, MCP, and ACP clients replay the same history instead of keeping parallel state.',
      },
      {
        num: '02',
        title: 'Anchored edits',
        body: 'File writes use LINE#HASH anchors and fail closed on drift. Checkpoints land before every mutation, so every change is traceable.',
      },
      {
        num: '03',
        title: 'Built-in /swarm',
        body: 'Orchestrator, planner, cross-family critic, and worktree workers run as real engine sessions with logical file locks and critic veto.',
      },
      {
        num: '04',
        title: 'Local-first by default',
        body: 'Keys, sessions, and repository data stay on the machine. Telemetry is opt-in, scrubbed locally, and honors DO_NOT_TRACK=1.',
      },
      {
        num: '05',
        title: 'No heavyweight runtime',
        body: 'Static Rust binaries replace Python, Node, and Electron wrappers. fcode --version starts in roughly a millisecond, and the idle daemon stays near 14 MiB.',
      },
      {
        num: '06',
        title: 'Explicit boundaries',
        body: 'Model allowlists, capability-scoped plugins, workspace-root checks, and zero hidden provider fallbacks. If an action crosses a boundary, it asks first.',
      },
    ],
    footnote: 'These are shipped fcode engine properties. Verified details live in the fcode docs and benchmark report.',
    standards: 'Open standards',
    benchmarks: 'Benchmarks',
  },
  verticals: {
    kicker: '02 / THE VERTICALS',
    title: 'Three hard verticals. One grammar.',
    lead: 'Each vertical is a plug-and-play environment on the same native substrate: its own mark, accent, and workflow surface, with a shared engine, brand, and release discipline.',
    accentLabel: 'Accent',
    licenseLabel: 'License',
    statusShipped: 'Shipped',
    statusBlueprint: 'Blueprint',
    blueprintNote: 'In design. No public binary or repository yet.',
    fcode: {
      role: 'Native Rust coding-agent workbench',
      blurb:
        'One event-sourced daemon behind a Ratatui TUI, Tauri v2 Desktop app, headless CLI, MCP, ACP, and built-in /swarm. Ships with a 330+ provider catalog, LINE#HASH anchored edits, and EN/TR interfaces.',
      docs: 'Read fcode docs',
      github: 'GitHub',
      release: 'Release notes',
      platforms: 'Linux / macOS / Windows',
    },
    fmath: {
      role: 'Formal verification workbench',
      blurb:
        'Lean 4 proof states, QED checks, and spec-to-proof loops for teams that need machine-checked certainty. Runs on the same planned native substrate as fcode.',
    },
    fsecurity: {
      role: 'Security audit workbench',
      blurb:
        'Scoped recon, high-voltage audit passes, and guardrails that stay inside the agreed scope. Signal Amber instead of the usual Matrix green. Runs on the same planned native substrate as fcode.',
    },
  },
  principles: {
    kicker: '03 / OPERATING RULES',
    title: 'Zero bloat is a policy, not a slogan.',
    lead: 'The target is blunt: push autonomous agent efficiency to 100% and delete the drudgery in between. Getting there means refusing the shortcuts that rot: runtime bloat, hidden telemetry, and claims without evidence.',
    items: [
      {
        num: '01',
        title: 'Local first, always.',
        body: 'Project data, credentials, and session history live on your machine. Cloud calls go only to the model provider you configure.',
      },
      {
        num: '02',
        title: 'Evidence or it did not happen.',
        body: 'Claims tie to versioned benchmark JSON, SHA-256 checksums, and CI gates. No invented metrics, no round-number theater.',
      },
      {
        num: '03',
        title: 'Ship when it is real.',
        body: 'fcode is shipped with checksums and installers. fmath and fsecurity stay labeled blueprint until binaries exist.',
      },
      {
        num: '04',
        title: 'Own the whole stack.',
        body: 'Rust from daemon to Tauri desktop. No Python, no Node, and no Electron wrapper hiding in the dependency tree.',
      },
    ],
    quote: 'We build tools for people who would rather read a diff than a dashboard.',
    quoteLabel: 'Working note',
  },
  evidence: {
    kicker: '04 / SHIPPED EVIDENCE',
    title: 'The shipped vertical: fcode.',
    lead: 'Everything below comes from the public fcode repository and its latest GitHub release. Numbers stay tied to source.',
    stats: [
      { id: 'release', value: '', label: 'Latest release', note: '' },
      { id: 'providers', value: '330+', label: 'providers in the catalog', note: 'Explicit model allowlist' },
      { id: 'presets', value: '6', label: 'built-in MCP presets', note: 'No credentials required' },
      { id: 'platforms', value: '3', label: 'desktop targets', note: 'Linux, macOS, Windows' },
    ],
    releaseLabel: 'Latest release',
    publishedPrefix: 'Published',
    releaseNotes: 'Release notes',
    benchmarks: 'Benchmarks',
    standards: 'Open standards',
    allReleases: 'All releases',
    installTitle: 'Install the shipped vertical.',
    installLead: 'Installers fetch a release and verify SHA256SUMS.txt before touching your PATH.',
  },
  brand: {
    kicker: '05 / NAME AND BRAND',
    title: 'Formal on the wire. Playful on hover.',
    p1: 'ftooling is the formal name in package IDs, DNS records, installers, and enterprise allowlists. Hover, focus, or click any wordmark on this page and it answers to f*cktooling, which is roughly the sound of a release build breaking at 2 AM.',
    p2: 'The same pact covers every vertical. fcode, fmath, and fsecurity stay plain wherever machines read them: binaries, repositories, URLs, installers, and search results. The playful spelling is optional and never ships in a command.',
    familyTitle: 'Four marks, one silhouette.',
    familyNote: 'Each vertical keeps the notched f silhouette and adds one geometric signature: a rounded bar for fcode, a proof slash for fmath, an audit wedge for fsecurity.',
    repoLink: 'ftooling/brand',
    tokensLink: 'Design tokens and guidelines',
    tiles: {
      ftooling: { role: 'Parent org. Obsidian and Bone White with Signal Red', status: 'Organization' },
      fcode: { role: 'Compiler heat, surgical diffs, speed', status: 'Shipped' },
      fmath: { role: 'Lean 4 proofs, QED clarity', status: 'Blueprint' },
      fsecurity: { role: 'High-voltage audit, scope guard', status: 'Blueprint' },
    },
  },
  footer: {
    tagline: 'Local-first Rust workbenches for autonomous agents.',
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
    title: 'ftooling · yerel öncelikli Rust ajan atölyeleri',
    description:
      'ftooling, otonom ajanların zorlu teknik alanlarda planladığı, düzenlediği, doğruladığı ve kanıtla teslim ettiği yerel öncelikli Rust atölyeleri kurar. İlk yayındaki dikey: fcode.',
    ogLocale: 'tr_TR',
    ogImageAlt: 'ftooling: yerel öncelikli Rust ajan atölyeleri',
  },
  ui: {
    skip: 'İçeriğe geç',
    menuOpen: 'Menüyü aç',
    menuClose: 'Menüyü kapat',
    menuLabel: 'Ana gezinme',
    primaryNavLabel: 'Birincil',
    footerNavLabel: 'Alt bilgi gezinmesi',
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
    wordmarkHint: 'Eğlenceli yazımı aç veya kapat',
    externalLabel: 'yeni sekmede açılır',
    terminalLabel: 'Örnek fcode terminal oturumu',
  },
  nav: {
    verticals: 'Dikeyler',
    substrate: 'Çekirdek',
    principles: 'İlkeler',
    brand: 'Marka',
    docs: 'fcode belgeleri',
    github: 'GitHub',
  },
  hero: {
    kicker: 'FTOOLING / YEREL ÖNCELİKLİ RUST ARAÇLARI',
    titleLead: 'Zorlu alanlar için',
    titleTail: 'otonom ajan atölyeleri.',
    lead: 'ftooling, küçük ve inatçı bir Rust araç ekibi. Otonom ajanların planladığı, düzenlediği, doğruladığı ve kanıtla teslim ettiği yerel öncelikli atölyeler kuruyoruz. Python çalışma zamanı yok, Electron kabuğu yok, açıkça izin vermediğin telemetri hiç yok.',
    primary: 'fcode’u keşfet',
    secondary: 'Çekirdeği incele',
    releaseLabel: 'Güncel fcode sürümü',
    releaseNotes: 'Sürüm notları',
    publishedPrefix: 'Yayın tarihi',
    terminalTitle: 'fcode / kabuk',
    terminalMeta: 'Linux / macOS',
  },
  substrate: {
    kicker: '01 / ORTAK ÇEKİRDEK',
    title: 'Her dikeyin altında tek bir yerel motor.',
    lead: 'Her ftooling atölyesi aynı yerel Rust çekirdeği üzerinde çalışacak şekilde tasarlanır: tek bir olay kaynaklı günlük, açık onaylar ve makineden dışarı çıkmayan çıktılar. fcode bu çekirdeği bugün kanıtlıyor; fmath ve fsecurity sıradaki dikeyler.',
    items: [
      {
        num: '01',
        title: 'Olay kaynaklı günlük',
        body: 'Tek bir daemon yalnızca ekleme yapılan bir SQLite günlüğünün sahibi. CLI, TUI, Desktop, MCP ve ACP istemcileri ayrı geçmişler tutmak yerine aynı kaydı oynatır.',
      },
      {
        num: '02',
        title: 'Çapalı düzenlemeler',
        body: 'Dosya yazımları LINE#HASH çapaları kullanır ve kayma algılandığında güvenli tarafta kalır. Her değişiklikten önce kontrol noktası alınır; her adım izlenebilir.',
      },
      {
        num: '03',
        title: 'Yerleşik /swarm',
        body: 'Orkestratör, planlayıcı, farklı model ailelerinden eleştirmen ve worktree çalışanları gerçek motor oturumları olarak koşar; mantıksal dosya kilitleri ve eleştirmen vetosu devrededir.',
      },
      {
        num: '04',
        title: 'Önce yerel',
        body: 'Anahtarlar, oturumlar ve depo verileri makinede kalır. Telemetri isteğe bağlıdır, yerelde temizlenir ve DO_NOT_TRACK=1 ayarına uyar.',
      },
      {
        num: '05',
        title: 'Ağır çalışma zamanı yok',
        body: 'Statik Rust ikilileri Python, Node ve Electron sarmalayıcılarının yerini alır. fcode --version yaklaşık bir milisaniyede açılır; boştaki daemon yaklaşık 14 MiB kalır.',
      },
      {
        num: '06',
        title: 'Açık sınırlar',
        body: 'Model izin listeleri, yetki kapsamlı eklentiler, çalışma alanı kökü kontrolleri ve gizli sağlayıcı yedeği yok. Bir işlem sınırı aşacaksa önce sorar.',
      },
    ],
    footnote: 'Bunlar fcode motorunun yayında olan özellikleri. Doğrulanmış ayrıntılar fcode belgelerinde ve benchmark raporunda.',
    standards: 'Açık standartlar',
    benchmarks: 'Benchmark sonuçları',
  },
  verticals: {
    kicker: '02 / DİKEYLER',
    title: 'Üç zorlu alan. Tek görsel dil.',
    lead: 'Her dikey aynı yerel çekirdek üzerinde tak-çalıştır bir ortam: kendi işareti, vurgu rengi ve iş akışı yüzeyi var; motor, marka ve sürüm disiplini ortak.',
    accentLabel: 'Vurgu',
    licenseLabel: 'Lisans',
    statusShipped: 'Yayında',
    statusBlueprint: 'Taslak',
    blueprintNote: 'Tasarım aşamasında. Henüz herkese açık ikili ya da depo yok.',
    fcode: {
      role: 'Yerel Rust kodlama ajanı atölyesi',
      blurb:
        'Tek bir olay kaynaklı daemon; Ratatui TUI, Tauri v2 Desktop uygulaması, başsız CLI, MCP, ACP ve yerleşik /swarm aynı günlük üzerinde. 330+ sağlayıcı kataloğu, LINE#HASH çapalı düzenlemeler ve EN/TR arayüzle gelir.',
      docs: 'fcode belgelerini oku',
      github: 'GitHub',
      release: 'Sürüm notları',
      platforms: 'Linux / macOS / Windows',
    },
    fmath: {
      role: 'Biçimsel doğrulama atölyesi',
      blurb:
        'Lean 4 kanıt durumları, QED kontrolleri ve makine tarafından denetlenmiş kesinlik isteyen ekipler için spesifikasyondan kanıta döngüler. fcode ile aynı planlanan yerel çekirdek üzerinde çalışacak.',
    },
    fsecurity: {
      role: 'Güvenlik denetimi atölyesi',
      blurb:
        'Kapsamı belirlenmiş keşif, yüksek gerilim denetim turları ve mutabık kalınan kapsamın dışına çıkmayan koruma hatları. Alışıldık Matrix yeşili yerine Signal Amber. fcode ile aynı planlanan yerel çekirdek üzerinde çalışacak.',
    },
  },
  principles: {
    kicker: '03 / ÇALIŞMA İLKELERİ',
    title: 'Sıfır şişkinlik bir slogan değil, politika.',
    lead: 'Hedef net: otonom ajan verimliliğini %100’e taşımak ve aradaki insan angaryasını silmek. Oraya gitmek, çürüyen kısayolları reddetmekten geçiyor: şişkin çalışma zamanları, gizli telemetri ve kanıtsız iddialar.',
    items: [
      {
        num: '01',
        title: 'Önce yerel, her zaman.',
        body: 'Proje verileri, kimlik bilgileri ve oturum geçmişi makinede kalır. Bulut çağrıları yalnızca senin yapılandırdığın model sağlayıcısına gider.',
      },
      {
        num: '02',
        title: 'Kanıt yoksa olmamıştır.',
        body: 'İddialar sürümlenmiş benchmark JSON’larına, SHA-256 sağlama toplamlarına ve CI kapılarına bağlanır. Uydurma metrik yok, yuvarlak rakam gösterisi yok.',
      },
      {
        num: '03',
        title: 'Gerçek olunca sevk edilir.',
        body: 'fcode sağlama toplamları ve kurulum dosyalarıyla yayında. fmath ve fsecurity, ortada ikili olana kadar taslak etiketiyle kalır.',
      },
      {
        num: '04',
        title: 'Yığının tamamı bizim.',
        body: 'Daemon’dan Tauri masaüstüne kadar her şey Rust. Bağımlılık ağacında saklanan Python, Node ya da Electron sarmalayıcısı yok.',
      },
    ],
    quote: 'Gösterge paneline bakmaktansa diff okumayı yeğleyenler için araç yapıyoruz.',
    quoteLabel: 'Çalışma notu',
  },
  evidence: {
    kicker: '04 / YAYINDAKİ KANIT',
    title: 'Yayındaki dikey: fcode.',
    lead: 'Aşağıdaki her şey herkese açık fcode deposundan ve güncel GitHub sürümünden gelir. Rakamlar kaynağa bağlı kalır.',
    stats: [
      { id: 'release', value: '', label: 'Güncel sürüm', note: '' },
      { id: 'providers', value: '330+', label: 'sağlayıcı kataloğu', note: 'Açık model izin listesi' },
      { id: 'presets', value: '6', label: 'yerleşik MCP ön ayarı', note: 'Kimlik bilgisi gerektirmez' },
      { id: 'platforms', value: '3', label: 'masaüstü hedefi', note: 'Linux, macOS, Windows' },
    ],
    releaseLabel: 'Güncel sürüm',
    publishedPrefix: 'Yayın tarihi',
    releaseNotes: 'Sürüm notları',
    benchmarks: 'Benchmark sonuçları',
    standards: 'Açık standartlar',
    allReleases: 'Tüm sürümler',
    installTitle: 'Yayındaki dikeyi kur.',
    installLead: 'Kurulum betikleri sürümü indirir ve PATH’e dokunmadan önce SHA256SUMS.txt dosyasını doğrular.',
  },
  brand: {
    kicker: '05 / İSİM VE MARKA',
    title: 'Kayıtlarda resmi, hover’da yaramaz.',
    p1: 'ftooling; paket kimliklerinde, DNS kayıtlarında, kurulum dosyalarında ve kurumsal izin listelerinde görünen resmi isim. Bu sayfadaki herhangi bir wordmark’ın üzerine gel, odaklan ya da tıkla: karşına f*cktooling çıkar; gece 02.00’de kırılan bir sürüm derlemesinin sesi de yaklaşık budur.',
    p2: 'Aynı anlaşma her dikey için geçerli. fcode, fmath ve fsecurity; ikililerde, depolarda, URL’lerde, kurulumlarda ve arama sonuçlarında makinelerin okuduğu her yerde sade kalır. Eğlenceli yazım isteğe bağlıdır ve hiçbir komuta girmez.',
    familyTitle: 'Dört işaret, tek siluet.',
    familyNote: 'Her dikey çentikli f siluetini korur ve tek bir geometrik imza ekler: fcode için yuvarlak çubuk, fmath için kanıt eğik çizgisi, fsecurity için denetim kaması.',
    repoLink: 'ftooling/brand',
    tokensLink: 'Tasarım belirteçleri ve kılavuz',
    tiles: {
      ftooling: { role: 'Çatı marka: Obsidian ve Bone White, vurgu Signal Red', status: 'Çatı kuruluş' },
      fcode: { role: 'Derleyici harı, cerrahi diff, hız', status: 'Yayında' },
      fmath: { role: 'Lean 4 kanıtları, QED netliği', status: 'Taslak' },
      fsecurity: { role: 'Yüksek gerilim denetim, kapsam koruması', status: 'Taslak' },
    },
  },
  footer: {
    tagline: 'Otonom ajanlar için yerel öncelikli Rust atölyeleri.',
    productsTitle: 'Ürünler',
    orgTitle: 'Kuruluş',
    statusTitle: 'Durum',
    docs: 'fcode belgeleri',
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
