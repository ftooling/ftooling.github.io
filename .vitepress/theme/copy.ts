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

export interface HomeFeature {
  heading: string
  body: string
  image: string
  alt: string
  width: number
  height: number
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
    title: string
    installLabel: string
    osUnix: string
    osWindows: string
    docsCta: string
    image: string
    imageAlt: string
    imageWidth: number
    imageHeight: number
  }
  features: HomeFeature[]
  addons: {
    title: string
    items: HomeAddon[]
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
      'fcode is an open source coding agent that runs on your computer. A native Rust binary in 1.27 ms, checked line edits, built-in /swarm, and add-ons.',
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
    title: 'fcode, an open source coding agent that runs on your computer',
    installLabel: 'Choose install command',
    osUnix: 'Linux / macOS',
    osWindows: 'Windows',
    docsCta: 'Read the docs',
    image: '/demo/home/desktop.webp',
    imageAlt:
      'fcode desktop app showing the checks matrix and session workspace for a coding task.',
    imageWidth: 1440,
    imageHeight: 900,
  },
  features: [
    {
      heading: 'Starts in 1.27 ms.',
      body: 'One native Rust binary, with no Python, Node, or Electron. It uses at most 4.1 MiB of memory; the background service uses 15.1 MiB when idle.',
      image: '/demo/home/tui.webp',
      alt: 'fcode Ratatui terminal UI welcome screen with a session prompt.',
      width: 1200,
      height: 720,
    },
    {
      heading: "It won't edit a line you just changed.",
      body: 'Line edits check the line first and save a checkpoint. `/undo` takes the last change back.',
      image: '/demo/home/notes.webp',
      alt: 'Terminal sample showing a stale line anchor rejected and /undo restoring a checkpointed edit.',
      width: 1200,
      height: 720,
    },
    {
      heading: 'Built-in /swarm.',
      body: 'Several agents work at the same time, each in its own copy of the repository. Another model checks the result.',
      image: '/demo/home/swarm.webp',
      alt: 'fcode side panel showing /swarm mission control with orchestrator, planner, critic, and worker agents.',
      width: 744,
      height: 648,
    },
  ],
  addons: {
    title: 'Add-ons',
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
      "fcode bilgisayarında çalışan açık kaynak bir kodlama ajanı. 1,27 ms'de açılan yerel Rust ikilisi, denetlenen satır düzenlemeleri, yerleşik /swarm ve eklentiler.",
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
    title: 'fcode, bilgisayarında çalışan açık kaynak bir kodlama ajanı',
    installLabel: 'Kurulum komutunu seç',
    osUnix: 'Linux / macOS',
    osWindows: 'Windows',
    docsCta: 'Dokümanları oku',
    image: '/demo/home/desktop.webp',
    imageAlt:
      'Kodlama görevi için kontrol tablosu ve oturum çalışma alanını gösteren fcode masaüstü uygulaması.',
    imageWidth: 1440,
    imageHeight: 900,
  },
  features: [
    {
      heading: "1,27 ms'de açılır.",
      body: 'Tek yerel Rust ikilisi, Python, Node ya da Electron yok. En fazla 4,1 MiB bellek kullanır; boşta bekleyen arka plan süreci ise 15,1 MiB.',
      image: '/demo/home/tui.webp',
      alt: 'fcode Ratatui terminal arayüzü karşılama ekranı ve oturum istemi.',
      width: 1200,
      height: 720,
    },
    {
      heading: 'Az önce değiştirdiğin satırı düzenlemez.',
      body: 'Satır düzenlemeleri önce satırı denetler ve bir kontrol noktası kaydeder. `/undo` son değişikliği geri alır.',
      image: '/demo/home/notes.webp',
      alt: 'Eski bir satır işaretinin reddedildiğini ve /undo komutunun kayıtlı düzenlemeyi geri aldığını gösteren terminal örneği.',
      width: 1200,
      height: 720,
    },
    {
      heading: 'Yerleşik /swarm.',
      body: 'Birkaç ajan aynı anda, her biri deponun kendi kopyasında çalışır. Sonucu başka bir model denetler.',
      image: '/demo/home/swarm.webp',
      alt: 'Orkestratör, planlayıcı, eleştirmen ve çalışan ajanları gösteren /swarm görev kontrolü fcode yan paneli.',
      width: 744,
      height: 648,
    },
  ],
  addons: {
    title: 'Eklentiler',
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
        sentence: 'ELF, PE ve Mach-O ikilileri için statik inceleme.',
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
