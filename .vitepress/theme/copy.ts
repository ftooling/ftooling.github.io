// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Bilingual copy dictionary for the short ftooling.dev home page.
// Voice: direct, plain, short sentences. No hype, no em-dashes.

export type Locale = 'en' | 'tr'
export type ProductSlug =
  | 'ftooling'
  | 'fcode'
  | 'fsecurity'
  | 'fmath'
  | 'vertical-template'
  | 'freverse'

export interface WordmarkCopy {
  formal: string
  playful: string
}

export interface HomeFeatureImage {
  src: string
  alt: string
  width: number
  height: number
  portrait?: boolean
}

export interface HomeFeatureDiagram {
  title: string
  label: string
  items: Array<{ value: string; label: string }>
}

export interface HomeFeature {
  heading: string
  body: string
  source?: { label: string; href: string }
  image?: HomeFeatureImage
  diagram?: HomeFeatureDiagram
}

export interface HomeInstall {
  quickLabel: string
  quickCommand: string
  installLabel: string
  osUnix: string
  osWindows: string
  managers: string
  guideLink: string
  guideHref: string
}

export interface HomeAddon {
  slug: 'fsecurity' | 'fmath' | 'freverse'
  name: string
  sentence: string
}

export function fcodeHref(locale: Locale, path = ''): string {
  const clean = path.replace(/^\/+/, '')
  return locale === 'tr'
    ? `https://ftooling.dev/fcode/tr/${clean}`
    : `https://ftooling.dev/fcode/${clean}`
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
    languageLabel: string
    switchToEnglish: string
    switchToTurkish: string
    homeLabel: string
    copy: string
    copied: string
    copyAria: string
    externalLabel: string
  }
  nav: {
    addons: string
    blog: string
    docs: string
    github: string
  }
  hero: {
    kicker: string
    titleLead: string
    titleTail: string
    docsCta: string
    githubCta: string
    releaseLabel: string
    publishedPrefix: string
    imageDark: string
    imageLight: string
    imageAltDark: string
    imageAltLight: string
    imageWidth: number
    imageHeight: number
  }
  install: HomeInstall
  features: HomeFeature[]
  addons: {
    title: string
    items: HomeAddon[]
    pagesLabel: string
  }
  blog: {
    title: string
  }
  footer: {
    tagline: string
    docs: string
    github: string
    blog: string
    benchmarks: string
    standards: string
    security: string
    brand: string
    contact: string
    copyright: string
    license: string
  }
}

export const WORDMARKS: Record<ProductSlug, WordmarkCopy> = {
  ftooling: { formal: 'ftooling', playful: 'f*cktooling' },
  fcode: { formal: 'fcode', playful: 'f*ckcode' },
  fsecurity: { formal: 'fsecurity', playful: 'f*cksecurity' },
  fmath: { formal: 'fmath', playful: 'f*ckmath' },
  'vertical-template': { formal: 'vertical-template', playful: 'vertical-template' },
  freverse: { formal: 'freverse', playful: 'f*ckreverse' },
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
] as const

export const FOOTER_LINKS = {
  docs: 'https://ftooling.dev/fcode/',
  github: 'https://github.com/ftooling/fcode',
  releases: 'https://github.com/ftooling/fcode/releases',
  benchmarks: 'https://ftooling.dev/fcode/benchmarks',
  standards: 'https://ftooling.dev/fcode/standards',
  blog: '/blog/',
  brandRepo: 'https://github.com/ftooling/brand',
  tokens: 'https://github.com/ftooling/brand/blob/main/tokens/tokens.css',
  webSystem: 'https://github.com/ftooling/brand/blob/main/docs/WEB_SYSTEM.md',
  org: 'https://github.com/ftooling',
  fsecurity: 'https://github.com/ftooling/fsecurity',
  fmath: 'https://github.com/ftooling/fmath',
  freverse: 'https://github.com/ftooling/freverse',
  verticalTemplate: 'https://github.com/ftooling/vertical-template',
  security: 'mailto:security@ftooling.dev',
  contact: 'mailto:hello@ftooling.dev',
} as const

export const en: PortalCopy = {
  meta: {
    title: 'fcode · open source Rust coding agent | ftooling',
    description:
      'fcode is an open source coding agent that runs on your computer. In the v1.0.6 Ubuntu benchmark, fcode --version took 1.27 ms and peaked at 4.1 MiB RSS.',
    ogLocale: 'en_US',
    ogImageAlt:
      'ftooling card: Autonomous agent tools for the hard verticals. One native Rust core; fcode is shipped, fsecurity, fmath, and freverse ship v0.1.0 preview releases, vertical-template is a v0.1.0 source template.',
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
    languageLabel: 'Language',
    switchToEnglish: 'Switch to English',
    switchToTurkish: 'Switch to Turkish',
    homeLabel: 'ftooling home',
    copy: 'Copy',
    copied: 'Copied',
    copyAria: 'Copy install command',
    externalLabel: 'opens in a new tab',
  },
  nav: {
    addons: 'Add-ons',
    blog: 'Blog',
    docs: 'Docs',
    github: 'GitHub',
  },
  hero: {
    kicker: 'FCODE / OPEN SOURCE RUST CODING AGENT',
    titleLead: 'fcode, an open source coding agent',
    titleTail: 'that runs on your computer',
    docsCta: 'Read the docs',
    githubCta: 'View on GitHub',
    releaseLabel: 'Stable',
    publishedPrefix: 'Published',
    imageDark: '/demo/home/session-dark.webp',
    imageLight: '/demo/home/session-light.webp',
    imageAltDark:
      'fcode desktop app in dark theme showing a session in acme-api that adds a Retry-After header with a file edit diff and passing tests.',
    imageAltLight:
      'fcode desktop app in light theme showing a session in acme-api that adds a Retry-After header with a file edit diff and passing tests.',
    imageWidth: 1680,
    imageHeight: 1050,
  },
  install: {
    quickLabel: 'Quick start',
    quickCommand: 'npx @ftooling/fcode',
    installLabel: 'Choose install command',
    osUnix: 'Linux / macOS',
    osWindows: 'Windows',
    managers: 'Also on npm, Homebrew, and Scoop.',
    guideLink: 'Install guide',
    guideHref: fcodeHref('en', 'getting-started'),
  },
  features: [
    {
      heading: 'Starts in 1.27 ms.',
      body: 'One native Rust binary, with no Python, Node, or Electron. In the v1.0.6 Ubuntu benchmark, `fcode --version` took 1.27 ms median and 4.1 MiB peak RSS; the idle daemon used 15.1 MiB.',
      source: { label: 'Benchmark source', href: fcodeHref('en', 'benchmarks') },
      diagram: {
        title: 'Ubuntu benchmark',
        label: 'Measured Ubuntu benchmark for v1.0.6',
        items: [
          { value: '1.27 ms', label: 'fcode --version median' },
          { value: '4.1 MiB', label: 'fcode --version peak RSS' },
          { value: '15.1 MiB', label: 'idle daemon RSS' },
        ],
      },
    },
    {
      heading: "It won't edit a line you just changed.",
      body: 'Line edits check the line and save a checkpoint, so stale line edits are refused. Whole-file writes are not anchor-checked yet. `/undo` restores the last change.',
      source: { label: 'Edit contract', href: fcodeHref('en', 'standards') },
      image: {
        src: '/demo/home/diff-dark.webp',
        alt: 'fcode desktop Inspector Diff panel showing a rate limiter edit to src/middleware/rateLimit.ts with Unified and Side-by-side controls.',
        width: 742,
        height: 530,
      },
    },
    {
      heading: 'Built-in /swarm.',
      body: 'Several agents run at once in separate git worktrees. A critic model checks the plan; file locks stop conflicting writes.',
      source: { label: 'Swarm docs', href: fcodeHref('en', 'swarm') },
      image: {
        src: '/demo/home/mission-dark.webp',
        alt: 'fcode desktop Mission Control panel showing agents, running workers, file-lock badges, and the agent message log for a /swarm run.',
        width: 742,
        height: 1068,
        portrait: true,
      },
    },
  ],
  addons: {
    title: 'Add-ons',
    pagesLabel: 'Product pages',
    items: [
      {
        slug: 'fsecurity',
        name: 'fsecurity',
        sentence: 'Security audits that reject any target outside a scope file.',
      },
      {
        slug: 'fmath',
        name: 'fmath',
        sentence: 'Exact rational math with counterexamples and a Lean 4 proof gate.',
      },
      {
        slug: 'freverse',
        name: 'freverse',
        sentence: 'Static analysis for ELF, PE, and Mach-O binaries.',
      },
    ],
  },
  blog: {
    title: 'Latest posts',
  },
  footer: {
    tagline: 'Open source tools for coding agents.',
    docs: 'Docs',
    github: 'GitHub',
    blog: 'Blog',
    benchmarks: 'Benchmarks',
    standards: 'Standards',
    security: 'Security',
    brand: 'Brand',
    contact: 'Contact',
    copyright: '© 2026 ftooling',
    license: 'AGPL-3.0-or-later',
  },
}

export const tr: PortalCopy = {
  meta: {
    title: 'fcode · açık kaynak Rust kodlama ajanı | ftooling',
    description:
      "fcode bilgisayarında çalışan açık kaynak bir kodlama ajanı. v1.0.6 Ubuntu kıyaslamasında fcode --version 1,27 ms sürdü ve tepe RSS 4,1 MiB oldu.",
    ogLocale: 'tr_TR',
    ogImageAlt:
      'ftooling kartı: Zorlu alanlar için otonom ajan araçları. Tek yerel Rust çekirdeği; fcode yayında, fsecurity, fmath ve freverse v0.1.0 önizleme sürümleri yayınlıyor, vertical-template v0.1.0 kaynak şablonu.',
  },
  ui: {
    skip: 'İçeriğe geç',
    menuOpen: 'Menüyü aç',
    menuClose: 'Menüyü kapat',
    menuLabel: 'Ana gezinme',
    primaryNavLabel: 'Birincil',
    footerNavLabel: 'Alt gezinme',
    themeToLight: 'Açık temaya geç',
    themeToDark: 'Koyu temaya geç',
    languageLabel: 'Dil',
    switchToEnglish: 'İngilizceye geç',
    switchToTurkish: 'Türkçeye geç',
    homeLabel: 'ftooling ana sayfa',
    copy: 'Kopyala',
    copied: 'Kopyalandı',
    copyAria: 'Kurulum komutunu kopyala',
    externalLabel: 'yeni sekmede açılır',
  },
  nav: {
    addons: 'Eklentiler',
    blog: 'Blog',
    docs: 'Dokümanlar',
    github: 'GitHub',
  },
  hero: {
    kicker: 'FCODE / AÇIK KAYNAK RUST KODLAMA AJANI',
    titleLead: 'fcode, bilgisayarında çalışan',
    titleTail: 'açık kaynak bir kodlama ajanı',
    docsCta: 'Dokümanları oku',
    githubCta: "GitHub'da gör",
    releaseLabel: 'Kararlı sürüm',
    publishedPrefix: 'Yayın tarihi',
    imageDark: '/demo/home/session-dark.webp',
    imageLight: '/demo/home/session-light.webp',
    imageAltDark:
      'fcode masaüstü uygulaması koyu temada acme-api içinde Retry-After başlığı ekleyen, dosya düzenleme farkı ve geçen testleri gösteren bir oturum gösteriyor.',
    imageAltLight:
      'fcode masaüstü uygulaması açık temada acme-api içinde Retry-After başlığı ekleyen, dosya düzenleme farkı ve geçen testleri gösteren bir oturum gösteriyor.',
    imageWidth: 1680,
    imageHeight: 1050,
  },
  install: {
    quickLabel: 'Hızlı başlangıç',
    quickCommand: 'npx @ftooling/fcode',
    installLabel: 'Kurulum komutunu seç',
    osUnix: 'Linux / macOS',
    osWindows: 'Windows',
    managers: 'Ayrıca npm, Homebrew ve Scoop üzerinde.',
    guideLink: 'Kurulum kılavuzu',
    guideHref: fcodeHref('tr', 'getting-started'),
  },
  features: [
    {
      heading: "1,27 ms'de açılır.",
      body: 'Tek yerel Rust programı, Python, Node ya da Electron yok. v1.0.6 Ubuntu kıyaslamasında `fcode --version` medyan 1,27 ms sürdü ve 4,1 MiB tepe RSS kullandı; boşta bekleyen daemon 15,1 MiB kullandı.',
      source: { label: 'Kıyaslama kaynağı', href: fcodeHref('tr', 'benchmarks') },
      diagram: {
        title: 'Ubuntu kıyaslaması',
        label: 'v1.0.6 için ölçülen Ubuntu kıyaslaması',
        items: [
          { value: '1,27 ms', label: 'fcode --version medyanı' },
          { value: '4,1 MiB', label: 'fcode --version tepe RSS' },
          { value: '15,1 MiB', label: 'boşta daemon RSS' },
        ],
      },
    },
    {
      heading: 'Az önce değiştirdiğin satırı düzenlemez.',
      body: 'Satır düzenlemeleri satırı denetler ve kontrol noktası kaydeder; eski satır düzenlemeleri reddedilir. Tüm dosya yazımları henüz çapa denetiminden geçmez. `/undo` son değişikliği geri alır.',
      source: { label: 'Düzenleme sözleşmesi', href: fcodeHref('tr', 'standards') },
      image: {
        src: '/demo/home/diff-dark.webp',
        alt: 'fcode masaüstü Denetçi Diff paneli, src/middleware/rateLimit.ts dosyasında hız sınırlayıcı düzenlemesini ve Unified ile Side-by-side denetimlerini gösteriyor.',
        width: 742,
        height: 530,
      },
    },
    {
      heading: 'Yerleşik /swarm.',
      body: "Birkaç ajan ayrı worktree'lerde aynı anda çalışır. Bir eleştirmen model planı denetler; dosya kilitleri çakışan yazmaları önler.",
      source: { label: 'Swarm dokümanı', href: fcodeHref('tr', 'swarm') },
      image: {
        src: '/demo/home/mission-dark.webp',
        alt: 'fcode masaüstü Görev Kontrolü paneli, bir /swarm koşusunun ajanlarını, çalışan işçilerini, dosya kilidi rozetlerini ve ajan mesaj günlüğünü gösteriyor.',
        width: 742,
        height: 1068,
        portrait: true,
      },
    },
  ],
  addons: {
    title: 'Eklentiler',
    pagesLabel: 'Ürün sayfaları',
    items: [
      {
        slug: 'fsecurity',
        name: 'fsecurity',
        sentence: 'Kapsam dosyasının dışındaki hedefleri reddeden güvenlik denetimleri.',
      },
      {
        slug: 'fmath',
        name: 'fmath',
        sentence: 'Karşı örnekler ve Lean 4 kanıt kapısıyla kesin rasyonel matematik.',
      },
      {
        slug: 'freverse',
        name: 'freverse',
        sentence: 'ELF, PE ve Mach-O dosyaları için statik inceleme.',
      },
    ],
  },
  blog: {
    title: 'Son yazılar',
  },
  footer: {
    tagline: 'Kodlama ajanları için açık kaynak araçlar.',
    docs: 'Dokümanlar',
    github: 'GitHub',
    blog: 'Blog',
    benchmarks: 'Kıyaslamalar',
    standards: 'Standartlar',
    security: 'Güvenlik',
    brand: 'Marka',
    contact: 'İletişim',
    copyright: '© 2026 ftooling',
    license: 'AGPL-3.0-or-later',
  },
}

export const COPY: Record<Locale, PortalCopy> = { en, tr }
