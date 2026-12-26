// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Bilingual copy dictionary for the ftooling.dev portal.
// Voice: direct, technical, evidence-first, dry humor. No hype phrases, no em-dashes.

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

export interface ShowcaseStep {
  command: string
  output: string[]
  note: string
}

export interface ShowcaseShot {
  src: string
  alt: string
  caption: string
}

export interface ShowcaseLink {
  label: string
  href: string
  external?: boolean
}

export interface ShowcaseTab {
  id: 'fcode' | 'fsecurity' | 'fmath' | 'freverse'
  label: string
  role: string
  status: string
  accentName: string
  accentHex: string
  title: string
  meta: string
  summary: string
  steps: ShowcaseStep[]
  shotsLabel: string
  shots: ShowcaseShot[]
  links: ShowcaseLink[]
}

export interface SurfaceFrame {
  src: string
  label: string
  alt: string
}

export interface SurfaceCardCopy {
  id: 'desktop' | 'terminal' | 'swarm' | 'verticals'
  name: string
  role: string
  meta: string
  accentName: string
  accentHex: string
  summary: string
  kind: 'frames' | 'video'
  frames: SurfaceFrame[]
  video?: {
    webm: string
    mp4: string
    still: string
    label: string
    alt: string
  }
  linkLabel: string
}

export interface SurfacesCopy {
  kicker: string
  title: string
  lead: string
  hint: string
  cards: SurfaceCardCopy[]
}

export interface EcosystemLogo {
  id:
    | 'rust'
    | 'sqlite'
    | 'tauri'
    | 'ratatui'
    | 'mcp'
    | 'acp'
    | 'lean4'
    | 'z3'
    | 'opentelemetry'
    | 'actions'
    | 'github'
    | 'cloudflare'
    | 'signpath'
    | 'openai'
    | 'anthropic'
    | 'gemini'
    | 'ollama'
  name: string
}

export interface EcosystemCopy {
  kicker: string
  label: string
  micro: string
  coreTitle: string
  infraTitle: string
  providersTitle: string
  providersNote: string
  signpathNote: string
  core: EcosystemLogo[]
  infra: EcosystemLogo[]
  providers: EcosystemLogo[]
}

export interface FactRow {
  product: string
  status: string
  interfaces: string
  boundary: string
}

export interface FactsCopy {
  kicker: string
  title: string
  lead: string
  definition: string
  columns: [string, string, string, string]
  rows: FactRow[]
  sourcesLabel: string
  sourceLabels: {
    docs: string
    benchmarks: string
    security: string
    llms: string
  }
}

export function fcodeHref(locale: Locale, path = ''): string {
  const clean = path.replace(/^\/+/, '')
  return locale === 'tr'
    ? `https://ftooling.dev/fcode/tr/${clean}`
    : `https://ftooling.dev/fcode/${clean}`
}

export interface ProductLink {
  label: string
  href: string
  external?: boolean
}

export interface ProductCard {
  slug: Exclude<ProductSlug, 'ftooling' | 'fcode'>
  role: string
  version: string
  status: string
  accentName: string
  accentHex: string
  blurb: string
  capabilities: string[]
  boundary: string
  links: ProductLink[]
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
    showcaseLabel: string
    showcaseTabsLabel: string
    showcaseCopy: string
    showcaseCopied: string
    showcaseCopyAria: string
    showcaseReplay: string
    showcaseReplaying: string
    showcaseReplayAria: string
    showcaseStepLabel: string
    showcaseCommandLabel: string
    showcaseShotsLabel: string
    showcaseSourceNote: string
    surfacePreviewAria: string
    surfaceHint: string
    surfaceFrameLabel: string
  }
  nav: {
    verticals: string
    substrate: string
    principles: string
    blog: string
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
    prereleaseLabel: string
    prereleaseTag: string
    prereleaseHref: string
    installLabel: string
    osUnix: string
    osWindows: string
  }
  showcase: {
    kicker: string
    title: string
    lead: string
    tabs: ShowcaseTab[]
  }
  surfaces: SurfacesCopy
  ecosystem: EcosystemCopy
  facts: FactsCopy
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
    highlightsLabel: string
    capabilitiesLabel: string
    boundaryLabel: string
    releasesLabel: string
    fcode: {
      role: string
      blurb: string
      docs: string
      github: string
      release: string
      platforms: string
      highlights: string[]
    }
    cards: ProductCard[]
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
    webSystemLink: string
    tiles: Record<ProductSlug, { role: string; status: string }>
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
    blog: string
    brandRepo: string
    githubOrg: string
    security: string
    contact: string
    fcodeLive: string
    fsecurityStatus: string
    fmathStatus: string
    templateStatus: string
    freverseStatus: string
    license: string
    copyright: string
    privacyNote: string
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
  {
    id: 'brew',
    label: 'Homebrew',
    command: 'brew install ftooling/tap/fcode',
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
  guidelines: 'https://github.com/ftooling/brand/blob/main/GUIDELINES.md',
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
    title: 'ftooling · local-first Rust agent tools',
    description:
      'ftooling builds native, local-first Rust tools where autonomous agents plan, edit, verify, and ship across hard technical verticals: fcode, fsecurity, fmath, freverse, and vertical-template.',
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
    showcaseLabel: 'Real product showcase',
    showcaseTabsLabel: 'Choose a product surface',
    showcaseCopy: 'Copy command',
    showcaseCopied: 'Copied',
    showcaseCopyAria: 'Copy showcase command',
    showcaseReplay: 'Replay steps',
    showcaseReplaying: 'Replaying',
    showcaseReplayAria: 'Replay command sequence',
    showcaseStepLabel: 'Step',
    showcaseCommandLabel: 'Command',
    showcaseShotsLabel: 'Real product captures',
    showcaseSourceNote: 'Commands and extracted output lines come from real tool runs and repository files.',
    surfacePreviewAria: 'Preview the {{name}} surface',
    surfaceHint: 'Hover or focus to preview',
    surfaceFrameLabel: 'Frame',
  },
  nav: {
    verticals: 'Products',
    substrate: 'Architecture',
    principles: 'Principles',
    blog: 'Blog',
    brand: 'Brand',
    faq: 'FAQ',
    docs: 'fcode docs',
    github: 'GitHub',
  },
  hero: {
    kicker: 'FTOOLING / LOCAL-FIRST RUST TOOLS',
    titleLead: 'Autonomous agent tools for',
    titleTail: 'hard engineering.',
    lead: 'Native Rust tools where agents plan, edit, verify, and ship with evidence. No Python runtime, no Electron, no surprise telemetry.',
    primary: 'Explore fcode',
    secondary: 'See the architecture',
    releaseLabel: 'Stable',
    releaseNotes: 'Release notes',
    publishedPrefix: 'Published',
    prereleaseLabel: 'Prerelease',
    prereleaseTag: 'v1.0.7-rc.3',
    prereleaseHref: 'https://github.com/ftooling/fcode/releases/tag/v1.0.7-rc.3',
    installLabel: 'Choose install command',
    osUnix: 'macOS / Linux',
    osWindows: 'Windows',
  },
  showcase: {
    kicker: 'COMMAND EXPLORER',
    title: 'Run the commands. Read the output.',
    lead: 'Four product surfaces, one daemon grammar. Switch tabs, copy a command, or replay the verified sequence.',
    tabs: [
      {
        id: 'fcode',
        label: 'fcode',
        role: 'Native Rust coding agent',
        status: 'Shipped · {{version}}',
        accentName: 'Signal Red',
        accentHex: '#E5484D',
        title: 'fcode / cli + journal',
        meta: 'CLI / TUI / Desktop',
        summary:
          'One event-sourced daemon behind the CLI, Ratatui TUI, and Tauri v2 desktop app. v1.0.7 adds OS shell sandboxing, multi-repo diagnostics, active-turn queueing, native black-box evals, and hardened installers.',
        steps: [
          {
            command: 'fcode --version',
            output: ['fcode {{version}}'],
            note: 'Static Rust binary shipped for Linux, macOS, and Windows.',
          },
          {
            command: 'fcode doctor',
            output: ['doctor: OK'],
            note: 'Checks the data directory, daemon, credentials, and sibling binaries.',
          },
          {
            command:
              'fcode swarm "Add a small health-check endpoint and verify it with the test suite."',
            output: [
              'journal: RunStarted, PlanProposed, CriticReviewed, RunCompleted',
              'workers: isolated git worktrees, critic veto before spawn',
            ],
            note: 'Built-in /swarm runs planner and critic as real engine sessions, not prompt tricks.',
          },
        ],
        shotsLabel: 'Real fcode captures from the repository',
        shots: [
          {
            src: '/demo/desktop-dark.png',
            alt: 'fcode Tauri v2 desktop app in dark theme showing a session workspace and diff review panels.',
            caption: 'Tauri v2 desktop: sessions, diff review, journal replay.',
          },
          {
            src: '/demo/desktop-swarm.png',
            alt: 'fcode Tauri v2 desktop app showing a native /swarm run with planner, critic, and worker status.',
            caption: 'Native /swarm: planner, critic, and worktree workers.',
          },
          {
            src: '/demo/desktop-verticals.png',
            alt: 'fcode desktop app showing a Vertical Pack workbench with declarative release status, details, and checks table panels.',
            caption: 'Vertical Pack v2: topbar badge, sidebar, workbench table, inspector.',
          },
        ],
        links: [
          { label: 'fcode docs', href: fcodeHref('en'), external: false },
          { label: 'GitHub', href: FOOTER_LINKS.github, external: true },
          { label: 'Release notes', href: FOOTER_LINKS.releases, external: true },
        ],
      },
      {
        id: 'fsecurity',
        label: 'fsecurity',
        role: 'Scope-bound security audit vertical',
        status: 'Preview release · v0.1.0',
        accentName: 'Signal Amber',
        accentHex: '#F59E0B',
        title: 'fsecurity / /sec-audit + /hack',
        meta: 'Scope Guard + ledger',
        summary:
          'Fail-closed Scope Guard, redacted evidence ledger, SARIF 2.1.0 exports, and /sec-audit plus /hack modes inside fcode. v0.1.0 Linux preview release ships a tarball with SHA256SUMS.txt; other platforms build from source.',
        steps: [
          {
            command: 'fsecurity scope init --path scope.toml --mode active --loopback',
            output: [
              'wrote scope.toml',
              'next: edit url_prefixes/cidrs for your authorized targets',
            ],
            note: 'Strict allowlist: nothing is in scope until you add it.',
          },
          {
            command:
              'fsecurity scope check --scope scope.toml http://127.0.0.1:8080/ --probe active --json',
            output: ['"allowed": true', '"target": "local-lab"', '"resolved": ["127.0.0.1"]'],
            note: 'Loopback requires both an explicit flag and a matching CIDR or URL prefix.',
          },
          {
            command:
              'fsecurity scope check --scope scope.toml https://example.com/ --probe active --json',
            output: [
              '"allowed": false',
              '"code": "prefix_not_allowed"',
              'URL `https://example.com/` is outside the allowlisted URL prefixes',
            ],
            note: 'Out-of-scope targets fail closed before any socket opens.',
          },
          {
            command:
              'fsecurity scope check --scope scope.toml http://169.254.169.254/latest/meta-data/ --probe passive --json',
            output: [
              '"allowed": false',
              '"code": "metadata_endpoint"',
              'metadata endpoint `169.254.169.254` is always blocked',
            ],
            note: 'Cloud metadata endpoints are blocked even in passive mode.',
          },
          {
            command: 'fsecurity findings list --json',
            output: ['"count": 0', '"ledger": ".fsecurity/ledger.sqlite"', '"ok": true'],
            note: 'Dedup keys, proof hashes, and redaction live in SQLite plus append-only evidence.jsonl.',
          },
        ],
        shotsLabel: '',
        shots: [],
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.fsecurity, external: true },
          { label: 'Release v0.1.0', href: `${FOOTER_LINKS.fsecurity}/releases/tag/v0.1.0`, external: true },
        ],
      },
      {
        id: 'fmath',
        label: 'fmath',
        role: 'Proof-carrying exact math vertical',
        status: 'Preview release · v0.1.0',
        accentName: 'Proof Cobalt',
        accentHex: '#3B82F6',
        title: 'fmath / /math + /prove',
        meta: 'Exact engine + proof ledger',
        summary:
          'Exact rationals, rational-function equivalence, deterministic counterexamples, and a Lean 4 sorry-rejecting QED gate. /math and /prove modes inside fcode. v0.1.0 Linux preview release ships fmath, fmath-mcp, the plugin bundle, and SHA256SUMS.txt; other platforms build from source.',
        steps: [
          {
            command: 'fmath eval "(x + 1/6) / 2" --var x=1/3 --json',
            output: ['"canonical": "1/4"', '"numerator": "1"', '"denominator": "4"'],
            note: 'Exact rational arithmetic in lowest terms: 1/4, not 0.25.',
          },
          {
            command: 'fmath check-equiv "(x + 1)^2" "x^2 + 2*x + 1" --json',
            output: [
              '"equivalent": true',
              '"status": "equivalent"',
              '"method": "rational_function_normalization"',
            ],
            note: 'Identity proven by cross-multiplying the rational functions.',
          },
          {
            command: 'fmath check-equiv "(x + 1)^2" "x^2 + 2*x + 2" --json',
            output: [
              '"equivalent": false',
              '"status": "not_equivalent"',
              '"counterexample": {"x": "-3", "lhs": "4", "rhs": "5"}',
            ],
            note: 'A false identity is refuted with a concrete counterexample, never hand-waved.',
          },
          {
            command: 'fmath panel status_ledger',
            output: [
              '"label": "QED formal", "value": "0"',
              '"label": "Lean backend", "value": "unavailable"',
              '"label": "Z3 backend", "value": "unavailable"',
            ],
            note: 'Backends are detected honestly; QED formal is only set after the fail-closed Lean 4 gate passes.',
          },
        ],
        shotsLabel: '',
        shots: [],
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.fmath, external: true },
          { label: 'Release v0.1.0', href: `${FOOTER_LINKS.fmath}/releases/tag/v0.1.0`, external: true },
        ],
      },
      {
        id: 'freverse',
        label: 'freverse',
        role: 'Static-first reverse engineering vertical',
        status: 'Preview release · v0.1.0',
        accentName: 'Acid Lime',
        accentHex: '#84CC16',
        title: 'freverse / /reverse + /decompile',
        meta: 'static-only + evidence ledger',
        summary:
          'Pure-Rust ELF, PE, and Mach-O inspection with goblin 0.10.7, sections and entropy, bounded imports and strings, a SQLite evidence ledger, 10 schema-locked MCP tools, and /reverse plus /decompile modes. v0.1.0 Linux x86_64 preview tarball with SHA256SUMS.txt; M0 is static-only and fail-closed.',
        steps: [
          {
            command: 'freverse --version',
            output: ['freverse 0.1.0'],
            note: 'Static Rust binary shipped for Linux x86_64; build from source with Rust 1.90+ elsewhere.',
          },
          {
            command: 'freverse inspect ~/.local/bin/freverse --json',
            output: [
              '"sha256": "53d839caeb498fd0b29eb3ce75a6ab7f2a255be13944dafd6aa94e18d67b2ecb"',
              '"format": "elf64"',
              '"kind": "pie"',
              '"arch": "x86_64"',
            ],
            note: 'Parses bytes only and records the target, functions, and notes in .freverse/ledger.sqlite.',
          },
          {
            command: 'freverse doctor --json',
            output: [
              '"static_only": true',
              '"enabled": false',
              '"status": "disabled"',
              'M0 is static-only: artifacts are parsed as bytes and never executed; debugger attach, emulation and dynamic tracing are disabled and fail closed.',
            ],
            note: 'External tools are probed honestly; dynamic execution is disabled and fails closed.',
          },
        ],
        shotsLabel: '',
        shots: [],
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.freverse, external: true },
          { label: 'Release v0.1.0', href: `${FOOTER_LINKS.freverse}/releases/tag/v0.1.0`, external: true },
        ],
      },
    ],
  },
  surfaces: {
    kicker: 'REAL SURFACES',
    title: 'One daemon. Four surfaces. Real captures.',
    lead: 'Four surfaces of the same fcode daemon, captured from real builds. Hover or focus a card to preview. The TUI capture comes from the v1.0.7-rc.2 prerelease.',
    hint: '',
    cards: [
      {
        id: 'desktop',
        name: 'Desktop',
        role: 'Tauri v2 desktop app',
        meta: 'macOS / Linux / Windows',
        accentName: 'Signal Red',
        accentHex: '#E5484D',
        summary: 'Sessions, checks matrix, per-session notes, MCP presets, and automations in one native window.',
        kind: 'frames',
        frames: [
          {
            src: '/demo/card/desktop-sessions.webp',
            label: 'Sessions + checks matrix',
            alt: 'fcode Tauri v2 desktop app in dark theme showing a session workspace and checks matrix.',
          },
          {
            src: '/demo/card/desktop-notes.webp',
            label: 'Per-session notes',
            alt: 'fcode desktop inspector showing the Notes pane with saved per-session notes.',
          },
          {
            src: '/demo/card/desktop-mcp.webp',
            label: 'MCP tools + presets',
            alt: 'fcode desktop MCP page listing connected tools, native presets, and stdio servers.',
          },
          {
            src: '/demo/card/desktop-automations.webp',
            label: 'Automations',
            alt: 'fcode desktop Automations page with active routines and starter plans.',
          },
        ],
        linkLabel: 'Open fcode docs',
      },
      {
        id: 'terminal',
        name: 'Terminal',
        role: 'Ratatui TUI',
        meta: 'CLI + TUI',
        accentName: 'Signal Red',
        accentHex: '#E5484D',
        summary: 'A full-screen Ratatui client over the same daemon loop, streamed over HTTP and SSE.',
        kind: 'video',
        frames: [
          {
            src: '/demo/card/tui-welcome.webp',
            label: 'Welcome capture',
            alt: 'fcode Ratatui terminal UI welcome screen with a session prompt.',
          },
        ],
        video: {
          webm: '/demo/tui-welcome.webm',
          mp4: '/demo/tui-welcome.mp4',
          still: '/demo/card/tui-welcome.webp',
          label: 'fcode Ratatui TUI welcome capture (v1.0.7-rc.2)',
          alt: 'Recorded fcode Ratatui terminal UI welcome screen from v1.0.7-rc.2.',
        },
        linkLabel: 'Open fcode docs',
      },
      {
        id: 'swarm',
        name: 'Swarm',
        role: 'Built-in /swarm',
        meta: 'planner · critic',
        accentName: 'Signal Red',
        accentHex: '#E5484D',
        summary: 'Mission Control shows the orchestrator, planner, critic, worktree workers, messages, and file locks.',
        kind: 'frames',
        frames: [
          {
            src: '/demo/card/swarm-mission.webp',
            label: 'Mission Control',
            alt: 'fcode desktop showing a native /swarm run with planner, critic, and worker status in Mission Control.',
          },
          {
            src: '/demo/card/swarm-agents.webp',
            label: 'Agents + file locks close-up',
            alt: 'Close-up of the fcode Mission Control panel showing agents, active workers, and file locks.',
          },
        ],
        linkLabel: 'Open fcode docs',
      },
      {
        id: 'verticals',
        name: 'Verticals',
        role: 'Vertical Pack v2 panels',
        meta: 'fsecurity · fmath',
        accentName: 'Signal Amber',
        accentHex: '#F59E0B',
        summary: 'Host-rendered declarative panels: topbar status ledger, sidebar, workbench table, and inspector.',
        kind: 'frames',
        frames: [
          {
            src: '/demo/card/verticals-pack.webp',
            label: 'Vertical Pack v2 workbench',
            alt: 'fcode desktop showing a Vertical Pack workbench with declarative release status, details, and checks panels.',
          },
          {
            src: '/demo/card/verticals-status.webp',
            label: 'Release Status close-up',
            alt: 'Close-up of the fcode Release Status status ledger panel with tests, review threads, and workspace locks.',
          },
        ],
        linkLabel: 'Open fcode docs',
      },
    ],
  },
  ecosystem: {
    kicker: 'ECOSYSTEM',
    label: 'Infrastructure and compatible standards',
    micro: 'Built on open standards and native Rust. Connects to 330+ model providers.',
    coreTitle: 'Core & standards',
    infraTitle: 'Infrastructure & code signing',
    providersTitle: 'Supported providers',
    providersNote: 'Selectable via /connect; no provider is enabled by default.',
    signpathNote:
      'SignPath Foundation approved fcode for free open source code signing. Test signing is verified; production Authenticode activates once the HSM release certificate is issued.',
    core: [
      { id: 'rust', name: 'Rust' },
      { id: 'sqlite', name: 'SQLite' },
      { id: 'tauri', name: 'Tauri' },
      { id: 'ratatui', name: 'Ratatui' },
      { id: 'mcp', name: 'MCP' },
      { id: 'acp', name: 'ACP' },
      { id: 'lean4', name: 'Lean 4' },
      { id: 'z3', name: 'Z3' },
      { id: 'opentelemetry', name: 'OpenTelemetry' },
    ],
    infra: [
      { id: 'github', name: 'GitHub' },
      { id: 'actions', name: 'GitHub Actions' },
      { id: 'cloudflare', name: 'Cloudflare' },
      { id: 'signpath', name: 'SignPath Foundation' },
    ],
    providers: [
      { id: 'openai', name: 'OpenAI' },
      { id: 'anthropic', name: 'Anthropic' },
      { id: 'gemini', name: 'Google Gemini / Vertex AI' },
      { id: 'ollama', name: 'Ollama' },
    ],
  },
  facts: {
    kicker: '06 / AT A GLANCE',
    title: 'The stack in one verifiable table.',
    lead: 'A direct definition and the real boundary of every product, with links to the source files and release checksums that back it.',
    definition:
      'ftooling is a Rust software organization that builds local-first tools for autonomous coding agents. Its shipped product is fcode {{version}}, a native Rust coding agent under AGPL-3.0-or-later with CLI, Ratatui TUI, Tauri v2 desktop, MCP, ACP, and built-in /swarm behind one event-sourced SQLite daemon. fsecurity, fmath, and freverse publish v0.1.0 Linux preview releases with SHA256SUMS.txt; vertical-template is a v0.1.0 source template.',
    columns: ['Product', 'Status', 'Interfaces / standards', 'Boundary'],
    rows: [
      {
        product: 'fcode',
        status: 'Shipped · {{version}}',
        interfaces: 'CLI, Ratatui TUI, Tauri v2 desktop, MCP, ACP, /swarm',
        boundary: 'Linux, macOS, Windows installers; AGPL-3.0-or-later; no Python, Node, or Electron runtime',
      },
      {
        product: 'fsecurity',
        status: 'Preview release · v0.1.0',
        interfaces: 'CLI, 10 MCP tools, 4 panels, /sec-audit, /hack, /bounty',
        boundary: 'Linux x86_64 tarball + SHA256SUMS.txt; build from source elsewhere',
      },
      {
        product: 'fmath',
        status: 'Preview release · v0.1.0',
        interfaces: 'CLI, 11 MCP tools, 4 panels, /math, /prove',
        boundary: 'Linux fmath + fmath-mcp + plugin bundle; Lean 4, Z3, and SymPy optional',
      },
      {
        product: 'freverse',
        status: 'Preview release · v0.1.0',
        interfaces: 'CLI, 10 MCP tools, 4 panels, /reverse, /decompile',
        boundary: 'Linux x86_64 tarball; M0 is static-only and fail-closed',
      },
      {
        product: 'vertical-template',
        status: 'Source release · v0.1.0',
        interfaces: 'Vertical Pack v2 template, rmcp 3.14 stdio server, 5 panels',
        boundary: 'Source only, no binary assets; Rust 1.90+',
      },
    ],
    sourcesLabel: 'Verify every row',
    sourceLabels: {
      docs: 'fcode docs',
      benchmarks: 'Benchmarks',
      security: 'Security',
      llms: 'llms-full.txt',
    },
  },
  substrate: {
    kicker: '01 / ARCHITECTURE',
    title: 'One native core under every product.',
    lead: 'Every ftooling product is built around one local Rust core: event-sourced journal, explicit approvals, artifacts that stay on your machine. fcode proves it today; fsecurity, fmath, vertical-template, and freverse extend it.',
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
        body: 'Static Rust binaries. No Python, Node, or Electron wrappers. fcode --version starts in about 1.3 ms; idle daemon sits near 15.1 MiB.',
      },
      {
        num: '06',
        title: 'Fail-closed verticals',
        body: 'Vertical Pack v2 hosts bounded declarative panels, capability subsets, and workspace-forwarded MCP bridges. Domain tools refuse out-of-scope actions.',
      },
    ],
    footnote: 'Shipped fcode engine properties. Details live in the fcode docs and benchmark report.',
    standards: 'Open standards',
    benchmarks: 'Benchmarks',
  },
  verticals: {
    kicker: '02 / PRODUCTS',
    title: 'Four hard verticals. One grammar.',
    lead: 'fcode ships cross-platform release binaries. fsecurity, fmath, and freverse publish v0.1.0 preview releases with checksums; vertical-template publishes a v0.1.0 source release. Every card states its real boundary.',
    accentLabel: 'Accent',
    licenseLabel: 'License',
    statusShipped: 'Shipped',
    highlightsLabel: 'v1.0.7 highlights',
    capabilitiesLabel: 'Capabilities',
    boundaryLabel: 'Boundary',
    releasesLabel: 'Release notes',
    fcode: {
      role: 'Native Rust coding agent',
      blurb:
        'One event-sourced daemon behind CLI, Ratatui TUI, Tauri v2 desktop, MCP, ACP, and built-in /swarm. 330+ providers, LINE#HASH edits, EN/TR interfaces.',
      docs: 'fcode docs',
      github: 'GitHub',
      release: 'Release notes',
      platforms: 'Linux / macOS / Windows',
      highlights: [
        'OS shell sandboxing: Linux Landlock, macOS Seatbelt SBPL, and Windows AppContainer inside a kill-on-close Job Object.',
        'Multi-repo diagnostics and active-turn queueing: canonical active-repo selection and FIFO enqueueing on HTTP 409 SessionBusy.',
        'Native black-box evals: zero-Python crates/fcode-eval runs 5 scenarios against real binaries with CTRF output.',
        'Hardened installers and checksums: install.sh and install.ps1 parse bare and ./ SHA256SUMS.txt formats with fail-closed checks.',
        'SignPath Foundation test-signing verified. Production Authenticode activates once the HSM release certificate is issued; verify SHA256SUMS.txt today.',
      ],
    },
    cards: [
      {
        slug: 'fsecurity',
        role: 'Scope-bound security audit vertical',
        version: 'v0.1.0',
        status: 'Preview release',
        accentName: 'Signal Amber',
        accentHex: '#F59E0B',
        blurb:
          'Fail-closed Scope Guard, redacted evidence ledger, deterministic Markdown / SARIF 2.1.0 / HackerOne exports, and /sec-audit, /hack, /bounty modes for fcode.',
        capabilities: [
          'Strict scope.toml allow and deny lists with DNS-pinned SSRF checks',
          'Metadata and link-local always blocked; loopback needs explicit flags',
          'SQLite + append-only evidence.jsonl ledger with proof hashes',
          '10 schema-locked MCP tools and 4 declarative panels',
        ],
        boundary:
          'v0.1.0 GitHub release ships a Linux x86_64 tarball with SHA256SUMS.txt. Build from source on macOS, Windows, or other architectures. Reports are drafts for human review and are never submitted automatically.',
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.fsecurity, external: true },
          { label: 'Release v0.1.0', href: `${FOOTER_LINKS.fsecurity}/releases/tag/v0.1.0`, external: true },
          { label: 'Scope Guard docs', href: `${FOOTER_LINKS.fsecurity}/blob/main/docs/SCOPE_GUARD.md`, external: true },
        ],
      },
      {
        slug: 'fmath',
        role: 'Proof-carrying exact math vertical',
        version: 'v0.1.0',
        status: 'Preview release',
        accentName: 'Proof Cobalt',
        accentHex: '#3B82F6',
        blurb:
          'Exact rational arithmetic, rational-function equivalence with counterexamples, optional Lean 4 and Z3 gates, and a SQLite proof ledger with strict status invariants.',
        capabilities: [
          'Exact integers, rationals, expressions, matrices, and statistics',
          'Lean 4 QED gate rejects sorry, admit, and unapproved axioms',
          'Z3 SMT-LIB2 runner with bounded timeout, memory, and model extraction',
          '11 schema-locked MCP tools and 4 declarative panels',
        ],
        boundary:
          'v0.1.0 GitHub release ships Linux fmath and fmath-mcp binaries, the plugin bundle, and SHA256SUMS.txt. Build from source on other platforms. Lean, Z3, and SymPy are optional and detected honestly when missing.',
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.fmath, external: true },
          { label: 'Release v0.1.0', href: `${FOOTER_LINKS.fmath}/releases/tag/v0.1.0`, external: true },
          { label: 'Formal soundness', href: `${FOOTER_LINKS.fmath}/blob/main/docs/FORMAL_SOUNDNESS.md`, external: true },
        ],
      },
      {
        slug: 'vertical-template',
        role: 'Reusable Vertical Pack v2 template',
        version: 'v0.1.0',
        status: 'Source release',
        accentName: 'Steel Slate',
        accentHex: '#64748B',
        blurb:
          'Starting point for new fcode verticals: Vertical Pack v2 manifest, shared panel JSON wire contract, rmcp 3.14 stdio server, and a Python hydration script.',
        capabilities: [
          'Validated manifest with modes, commands, MCP bridge, and 5 panels',
          'SHA-256 schema-lock tests and panel contract enforcement',
          'Hydration script with Python and Rust scaffold tests',
          'Steel Slate defaults with WCAG AA contrast checks',
        ],
        boundary:
          'v0.1.0 source release with no binary assets. Use it to scaffold a new vertical pack with Rust 1.90+; it is a template, not an end-user tool.',
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.verticalTemplate, external: true },
          { label: 'Release v0.1.0', href: `${FOOTER_LINKS.verticalTemplate}/releases/tag/v0.1.0`, external: true },
          { label: 'Vertical Pack v2', href: `${FOOTER_LINKS.verticalTemplate}/blob/main/docs/VERTICAL_PACK_V2.md`, external: true },
        ],
      },
      {
        slug: 'freverse',
        role: 'Static-first reverse engineering vertical',
        version: 'v0.1.0',
        status: 'Preview release',
        accentName: 'Acid Lime',
        accentHex: '#84CC16',
        blurb:
          'Pure-Rust binary inspection with goblin 0.10.7: ELF, PE, and Mach-O parsing, Shannon entropy, bounded imports and strings, honest mitigation evidence, and a SQLite evidence ledger for notes and hypotheses.',
        capabilities: [
          'ELF32/64, PE32/PE32+, and Mach-O 32/64 static parsing with section entropy and packing suspicion',
          'Bounded imports, exports, symbols, and ASCII/UTF-16LE strings with explicit limits',
          'SQLite ledger for targets, notes, and hypotheses; deterministic Markdown and JSON reports',
          '10 schema-locked MCP tools, /reverse plus /decompile modes, and 4 declarative panels',
        ],
        boundary:
          'v0.1.0 GitHub release ships a Linux x86_64 tarball with freverse, freverse-mcp, the plugin pack, and SHA256SUMS.txt. Build from source with Rust 1.90+ on macOS, Windows, or other architectures. M0 is static-only: artifacts are parsed as bytes and never executed, debugged, or emulated; dynamic requests fail closed.',
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.freverse, external: true },
          { label: 'Release v0.1.0', href: `${FOOTER_LINKS.freverse}/releases/tag/v0.1.0`, external: true },
          { label: 'Architecture', href: `${FOOTER_LINKS.freverse}/blob/main/docs/ARCHITECTURE.md`, external: true },
        ],
      },
    ],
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
        body: 'fcode ships cross-platform installers and checksums. fsecurity, fmath, and freverse ship v0.1.0 Linux preview artifacts with SHA256SUMS.txt; freverse stays static-only and fail-closed in M0. vertical-template stays a source template.',
      },
      {
        num: '04',
        title: 'Own the whole stack.',
        body: 'Rust from daemon to Tauri desktop and vertical tools. No Python, Node, or Electron wrapper in the runtime dependency tree.',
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
    p1: 'Hover or tap the wordmark to reveal its playful reading. Commands, packages, and CLI output always use fcode / ftooling.',
    p2: 'fcode, fsecurity, fmath, vertical-template, and freverse stay plain in binaries, repos, URLs, installers, and search results. The playful spelling never ships in a command.',
    familyTitle: 'Six marks, one silhouette.',
    familyNote: 'Each product keeps the notched f silhouette plus one signature: rounded bar (fcode), audit wedge (fsecurity), proof slash (fmath), stacked template bars (vertical-template), reverse chevron (freverse).',
    repoLink: 'ftooling/brand',
    tokensLink: 'Tokens and guidelines',
    webSystemLink: 'Web system contract',
    tiles: {
      ftooling: { role: 'Parent org. Obsidian Dark and Bone Light, Signal Red', status: 'Organization' },
      fcode: { role: 'Surgical diffs, speed, compiler heat', status: 'Shipped' },
      fsecurity: { role: 'Fail-closed scope, evidence ledger', status: 'Preview' },
      fmath: { role: 'Exact rationals, Lean 4 QED gate', status: 'Preview' },
      'vertical-template': { role: 'Reusable Vertical Pack v2 scaffold', status: 'Template' },
      freverse: { role: 'Static-first reverse engineering, evidence ledger', status: 'Preview' },
    },
  },
  faq: {
    kicker: '07 / FAQ',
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
        q: 'Are fsecurity, fmath, freverse, and vertical-template available to install?',
        a: 'They publish v0.1.0 GitHub releases. fsecurity ships a Linux x86_64 tarball; fmath ships Linux fmath and fmath-mcp binaries plus the plugin bundle; freverse ships a Linux x86_64 tarball with freverse, freverse-mcp, and the plugin pack, static-only and fail-closed. All three include SHA256SUMS.txt and build from source with Rust 1.90+ on other platforms. vertical-template is a v0.1.0 source release with no binary assets.',
      },
      {
        q: 'How do I verify an fcode release?',
        a: 'Download archives or installers from the GitHub release page and verify SHA256SUMS.txt. Install scripts verify the checksum file before touching your PATH. SignPath Foundation approved fcode and GitHub Actions test-signing is verified; production Authenticode signing activates once the HSM release certificate is issued, so v1.0.7 artifacts are verified with SHA-256 checksums.',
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
    blog: 'Engineering blog',
    brandRepo: 'ftooling/brand',
    githubOrg: 'GitHub org',
    security: 'Security: security@ftooling.dev',
    contact: 'Contact: hello@ftooling.dev',
    fcodeLive: 'fcode release',
    fsecurityStatus: 'fsecurity · v0.1.0 preview',
    fmathStatus: 'fmath · v0.1.0 preview',
    templateStatus: 'vertical-template · v0.1.0 source release',
    freverseStatus: 'freverse · v0.1.0 preview',
    license: 'AGPL-3.0-or-later',
    copyright: 'Copyright (C) 2026 Furkan Köykıran',
    privacyNote: '100% tracker-free local binaries. Docs site uses privacy-configured analytics.',
  },
}

export const tr: PortalCopy = {
  meta: {
    title: 'ftooling · yerel Rust ajan araçları',
    description:
      'ftooling, otonom ajanların zorlu teknik alanlarda planlayıp düzenlemesi, doğrulaması ve kanıtla teslim etmesi için yerel Rust araçları geliştirir: fcode, fsecurity, fmath, freverse ve vertical-template.',
    ogLocale: 'tr_TR',
    ogImageAlt:
      'ftooling kartı: Zorlu alanlar için otonom ajan araçları. Tek yerel Rust çekirdeği; fcode yayında, fsecurity, fmath ve freverse v0.1.0 önizleme sürümleri yayınlıyor, vertical-template v0.1.0 kaynak şablonu.',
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
    showcaseLabel: 'Gerçek ürün vitrini',
    showcaseTabsLabel: 'Ürün yüzeyi seç',
    showcaseCopy: 'Kopyala',
    showcaseCopied: 'Kopyalandı',
    showcaseCopyAria: 'Vitrin komutunu kopyala',
    showcaseReplay: 'Tekrar oynat',
    showcaseReplaying: 'Oynatılıyor',
    showcaseReplayAria: 'Komut dizisini yeniden oynat',
    showcaseStepLabel: 'Adım',
    showcaseCommandLabel: 'Komut',
    showcaseShotsLabel: 'Gerçek ürün kayıtları',
    showcaseSourceNote: 'Komutlar ve seçilen çıktı satırları gerçek araç çalıştırmalarından ve depo dosyalarından alındı.',
    surfacePreviewAria: '{{name}} yüzeyini önizle',
    surfaceHint: 'Önizlemek için üzerine gelin ya da odaklanın',
    surfaceFrameLabel: 'Kare',
  },
  nav: {
    verticals: 'Ürünler',
    substrate: 'Mimari',
    principles: 'İlkeler',
    blog: 'Blog',
    brand: 'Marka',
    faq: 'SSS',
    docs: 'fcode dokümanları',
    github: 'GitHub',
  },
  hero: {
    kicker: 'FTOOLING / YEREL RUST AJAN ARAÇLARI',
    titleLead: 'Zorlu mühendislik işleri için',
    titleTail: 'yerel ajan araçları.',
    lead: 'Ajanların planladığı, düzenlediği, doğruladığı ve kanıtla teslim ettiği yerel Rust araçları. Python çalışma zamanı yok, Electron yok, habersiz telemetri yok.',
    primary: 'fcode’u keşfet',
    secondary: 'Mimariyi gör',
    releaseLabel: 'Kararlı sürüm',
    releaseNotes: 'Sürüm notları',
    publishedPrefix: 'Yayın tarihi',
    prereleaseLabel: 'Ön sürüm',
    prereleaseTag: 'v1.0.7-rc.3',
    prereleaseHref: 'https://github.com/ftooling/fcode/releases/tag/v1.0.7-rc.3',
    installLabel: 'Kurulum komutunu seç',
    osUnix: 'macOS / Linux',
    osWindows: 'Windows',
  },
  showcase: {
    kicker: 'KOMUT GEZGİNİ',
    title: 'Komutları çalıştır. Çıktıyı oku.',
    lead: 'Dört ürün yüzeyi, tek daemon dili. Sekmeler arasında geçin, komutu kopyalayın ya da doğrulanmış diziyi tekrar oynatın.',
    tabs: [
      {
        id: 'fcode',
        label: 'fcode',
        role: 'Yerel Rust kodlama ajanı',
        status: 'Kararlı sürüm · {{version}}',
        accentName: 'Signal Red',
        accentHex: '#E5484D',
        title: 'fcode / cli + günlük',
        meta: 'CLI / TUI / Masaüstü',
        summary:
          'CLI, Ratatui TUI ve Tauri v2 masaüstü uygulamasının arkasında tek olay kaynaklı daemon. v1.0.7; işletim sistemi sandbox yalıtımı, çoklu depo tanılaması, aktif tur kuyruğu, yerel kara kutu eval paketi ve sertleştirilmiş kurulum betiklerini ekler.',
        steps: [
          {
            command: 'fcode --version',
            output: ['fcode {{version}}'],
            note: 'Linux, macOS ve Windows için yayınlanan statik Rust ikilisi.',
          },
          {
            command: 'fcode doctor',
            output: ['doctor: OK'],
            note: 'Veri dizini, daemon, kimlik bilgileri ve kardeş ikilileri denetler.',
          },
          {
            command:
              'fcode swarm "Add a small health-check endpoint and verify it with the test suite."',
            output: [
              'journal: RunStarted, PlanProposed, CriticReviewed, RunCompleted',
              'workers: isolated git worktrees, critic veto before spawn',
            ],
            note: 'Yerleşik /swarm; planlayıcı ve eleştirmeni istem hilesi değil gerçek motor oturumları olarak çalıştırır.',
          },
        ],
        shotsLabel: 'Gerçek fcode kayıtları',
        shots: [
          {
            src: '/demo/desktop-dark.png',
            alt: 'fcode Tauri v2 masaüstü uygulamasının koyu temada oturum çalışma alanı ve diff inceleme panelleri.',
            caption: 'Tauri v2 masaüstü: oturumlar, diff inceleme, günlük oynatımı.',
          },
          {
            src: '/demo/desktop-swarm.png',
            alt: 'fcode Tauri v2 masaüstü uygulamasında planlayıcı, eleştirmen ve çalışan durumlarını gösteren yerel /swarm koşusu.',
            caption: 'Yerleşik /swarm: planlayıcı, eleştirmen ve worktree çalışanları.',
          },
          {
            src: '/demo/desktop-verticals.png',
            alt: 'fcode masaüstü uygulamasında bildirimsel sürüm durumu, ayrıntı ve denetim tablosu panelleriyle bir Vertical Pack çalışma tezgahı.',
            caption: 'Vertical Pack v2: üst çubuk rozeti, kenar çubuğu, çalışma tezgahı tablosu, denetçi.',
          },
        ],
        links: [
          { label: 'fcode dokümanları', href: fcodeHref('tr'), external: false },
          { label: 'GitHub', href: FOOTER_LINKS.github, external: true },
          { label: 'Sürüm notları', href: FOOTER_LINKS.releases, external: true },
        ],
      },
      {
        id: 'fsecurity',
        label: 'fsecurity',
        role: 'Kapsam sınırlı güvenlik denetimi dikeyi',
        status: 'Önizleme sürümü · v0.1.0',
        accentName: 'Signal Amber',
        accentHex: '#F59E0B',
        title: 'fsecurity / /sec-audit + /hack',
        meta: 'Scope Guard + kanıt defteri',
        summary:
          'Güvenli varsayılan (fail-closed) Scope Guard, gizlenmiş kanıt defteri, SARIF 2.1.0 çıktısı ve fcode içinde /sec-audit ile /hack kipleri. v0.1.0 Linux önizleme sürümü SHA256SUMS.txt ile arşiv yayınlar; diğer platformlar kaynaktan derlenir.',
        steps: [
          {
            command: 'fsecurity scope init --path scope.toml --mode active --loopback',
            output: [
              'wrote scope.toml',
              'next: edit url_prefixes/cidrs for your authorized targets',
            ],
            note: 'Sıkı izin listesi: hedef ekleyene kadar hiçbir şey kapsamda değildir.',
          },
          {
            command:
              'fsecurity scope check --scope scope.toml http://127.0.0.1:8080/ --probe active --json',
            output: ['"allowed": true', '"target": "local-lab"', '"resolved": ["127.0.0.1"]'],
            note: 'Loopback için açık bayrak ve eşleşen CIDR ya da URL öneki gerekir.',
          },
          {
            command:
              'fsecurity scope check --scope scope.toml https://example.com/ --probe active --json',
            output: [
              '"allowed": false',
              '"code": "prefix_not_allowed"',
              'URL `https://example.com/` is outside the allowlisted URL prefixes',
            ],
            note: 'Kapsam dışı hedefler daha soket açılmadan reddedilir.',
          },
          {
            command:
              'fsecurity scope check --scope scope.toml http://169.254.169.254/latest/meta-data/ --probe passive --json',
            output: [
              '"allowed": false',
              '"code": "metadata_endpoint"',
              'metadata endpoint `169.254.169.254` is always blocked',
            ],
            note: 'Bulut metadata uç noktaları pasif modda bile engellenir.',
          },
          {
            command: 'fsecurity findings list --json',
            output: ['"count": 0', '"ledger": ".fsecurity/ledger.sqlite"', '"ok": true'],
            note: 'Tekilleştirme anahtarları, kanıt özetleri ve gizleme SQLite ile yalnızca ekleme yapılan evidence.jsonl dosyasındadır.',
          },
        ],
        shotsLabel: '',
        shots: [],
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.fsecurity, external: true },
          { label: 'v0.1.0 sürümü', href: `${FOOTER_LINKS.fsecurity}/releases/tag/v0.1.0`, external: true },
        ],
      },
      {
        id: 'fmath',
        label: 'fmath',
        role: 'Doğrulama kanıtı üreten matematik aracı',
        status: 'Önizleme sürümü · v0.1.0',
        accentName: 'Proof Cobalt',
        accentHex: '#3B82F6',
        title: 'fmath / /math + /prove',
        meta: 'Kesin motor + kanıt defteri',
        summary:
          'Kesin rasyoneller, rasyonel fonksiyon denkliği, deterministik karşı örnekler ve sorry reddeden Lean 4 QED kapısı. fcode içinde /math ve /prove kipleri. v0.1.0 Linux önizleme sürümü fmath, fmath-mcp, eklenti paketi ve SHA256SUMS.txt yayınlar; diğer platformlar kaynaktan derlenir.',
        steps: [
          {
            command: 'fmath eval "(x + 1/6) / 2" --var x=1/3 --json',
            output: ['"canonical": "1/4"', '"numerator": "1"', '"denominator": "4"'],
            note: 'En sade biçimde kesin rasyonel aritmetik: 0.25 değil 1/4.',
          },
          {
            command: 'fmath check-equiv "(x + 1)^2" "x^2 + 2*x + 1" --json',
            output: [
              '"equivalent": true',
              '"status": "equivalent"',
              '"method": "rational_function_normalization"',
            ],
            note: 'Özdeşlik, rasyonel fonksiyonlar çapraz çarpılarak kanıtlanır.',
          },
          {
            command: 'fmath check-equiv "(x + 1)^2" "x^2 + 2*x + 2" --json',
            output: [
              '"equivalent": false',
              '"status": "not_equivalent"',
              '"counterexample": {"x": "-3", "lhs": "4", "rhs": "5"}',
            ],
            note: 'Yanlış özdeşlik somut karşı örnekle çürütülür, elle geçiştirilmez.',
          },
          {
            command: 'fmath panel status_ledger',
            output: [
              '"label": "QED formal", "value": "0"',
              '"label": "Lean backend", "value": "unavailable"',
              '"label": "Z3 backend", "value": "unavailable"',
            ],
            note: 'Arka uçlar dürüstçe algılanır; QED formal yalnızca fail-closed Lean 4 kapısı geçince yazılır.',
          },
        ],
        shotsLabel: '',
        shots: [],
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.fmath, external: true },
          { label: 'v0.1.0 sürümü', href: `${FOOTER_LINKS.fmath}/releases/tag/v0.1.0`, external: true },
        ],
      },
      {
        id: 'freverse',
        label: 'freverse',
        role: 'Statik öncelikli tersine mühendislik dikeyi',
        status: 'Önizleme sürümü · v0.1.0',
        accentName: 'Acid Lime',
        accentHex: '#84CC16',
        title: 'freverse / /reverse + /decompile',
        meta: 'yalnızca statik + kanıt defteri',
        summary:
          'goblin 0.10.7 ile saf Rust ELF, PE ve Mach-O incelemesi; bölümler ve entropi, sınırlı import ve string çıkarımı, SQLite kanıt defteri, 10 şema kilitli MCP aracı ve /reverse ile /decompile kipleri. v0.1.0 Linux x86_64 önizleme arşivi ve SHA256SUMS.txt; M0 yalnızca statiktir ve kapalı kalır.',
        steps: [
          {
            command: 'freverse --version',
            output: ['freverse 0.1.0'],
            note: 'Linux x86_64 için yayınlanan statik Rust ikilisi; diğer platformlarda Rust 1.90+ ile kaynaktan derlenir.',
          },
          {
            command: 'freverse inspect ~/.local/bin/freverse --json',
            output: [
              '"sha256": "53d839caeb498fd0b29eb3ce75a6ab7f2a255be13944dafd6aa94e18d67b2ecb"',
              '"format": "elf64"',
              '"kind": "pie"',
              '"arch": "x86_64"',
            ],
            note: 'Yalnızca baytları ayrıştırır; hedefi, fonksiyonları ve notları .freverse/ledger.sqlite içine kaydeder.',
          },
          {
            command: 'freverse doctor --json',
            output: [
              '"static_only": true',
              '"enabled": false',
              '"status": "disabled"',
              'M0 is static-only: artifacts are parsed as bytes and never executed; debugger attach, emulation and dynamic tracing are disabled and fail closed.',
            ],
            note: 'Harici araçlar dürüstçe yoklanır; dinamik çalıştırma kapalıdır ve istekleri reddeder.',
          },
        ],
        shotsLabel: '',
        shots: [],
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.freverse, external: true },
          { label: 'v0.1.0 sürümü', href: `${FOOTER_LINKS.freverse}/releases/tag/v0.1.0`, external: true },
        ],
      },
    ],
  },
  surfaces: {
    kicker: 'GERÇEK YÜZEYLER',
    title: 'Tek daemon. Dört yüzey. Gerçek kayıtlar.',
    lead: 'Aynı fcode daemon’ının dört yüzeyi, gerçek derlemelerden alınmıştır. Canlı kayıtları görmek için kartın üzerine gelin. TUI kaydı v1.0.7-rc.2 ön sürümündendir.',
    hint: '',
    cards: [
      {
        id: 'desktop',
        name: 'Desktop',
        role: 'Tauri v2 masaüstü uygulaması',
        meta: 'macOS / Linux / Windows',
        accentName: 'Signal Red',
        accentHex: '#E5484D',
        summary: 'Oturumlar, denetim matrisi, oturum başına notlar, MCP ön ayarları ve otomasyonlar tek yerel pencerede.',
        kind: 'frames',
        frames: [
          {
            src: '/demo/card/desktop-sessions.webp',
            label: 'Oturumlar + denetim matrisi',
            alt: 'fcode Tauri v2 masaüstü uygulaması koyu temada bir oturum çalışma alanı ve denetim matrisi gösteriyor.',
          },
          {
            src: '/demo/card/desktop-notes.webp',
            label: 'Oturum başına notlar',
            alt: 'fcode masaüstü denetçisi kaydedilmiş oturum notlarıyla Notes panelini gösteriyor.',
          },
          {
            src: '/demo/card/desktop-mcp.webp',
            label: 'MCP araçları + ön ayarlar',
            alt: 'fcode masaüstü MCP sayfası bağlı araçları, yerel ön ayarları ve stdio sunucularını listeliyor.',
          },
          {
            src: '/demo/card/desktop-automations.webp',
            label: 'Otomasyonlar',
            alt: 'fcode masaüstü Automations sayfası etkin rutinleri ve başlangıç planlarını gösteriyor.',
          },
        ],
        linkLabel: 'fcode dokümanları',
      },
      {
        id: 'terminal',
        name: 'Terminal',
        role: 'Ratatui TUI',
        meta: 'CLI + TUI',
        accentName: 'Signal Red',
        accentHex: '#E5484D',
        summary: 'Aynı daemon döngüsü üzerinde tam ekran Ratatui istemcisi; HTTP ve SSE ile bağlanır.',
        kind: 'video',
        frames: [
          {
            src: '/demo/card/tui-welcome.webp',
            label: 'Karşılama kaydı',
            alt: 'fcode Ratatui terminal arayüzü karşılama ekranı ve oturum istemi.',
          },
        ],
        video: {
          webm: '/demo/tui-welcome.webm',
          mp4: '/demo/tui-welcome.mp4',
          still: '/demo/card/tui-welcome.webp',
          label: 'Ratatui TUI (v1.0.7-rc.2)',
          alt: 'fcode Ratatui terminal arayüzü karşılama ekranının v1.0.7-rc.2 kaydı.',
        },
        linkLabel: 'fcode dokümanları',
      },
      {
        id: 'swarm',
        name: 'Swarm',
        role: 'Yerleşik /swarm',
        meta: 'planner · critic',
        accentName: 'Signal Red',
        accentHex: '#E5484D',
        summary: 'Kontrol Paneli orkestratörü, planlayıcıyı, eleştirmeni, worktree çalışanlarını, mesajları ve dosya kilitlerini gösterir.',
        kind: 'frames',
        frames: [
          {
            src: '/demo/card/swarm-mission.webp',
            label: 'Kontrol Paneli',
            alt: 'fcode masaüstü Kontrol Paneli içinde planlayıcı, eleştirmen ve çalışan durumlarıyla yerel /swarm koşusunu gösteriyor.',
          },
          {
            src: '/demo/card/swarm-agents.webp',
            label: 'Ajanlar + dosya kilitleri yakın plan',
            alt: 'fcode Kontrol Paneli panelinin ajanları, etkin çalışanları ve dosya kilitlerini gösteren yakın plan.',
          },
        ],
        linkLabel: 'fcode dokümanları',
      },
      {
        id: 'verticals',
        name: 'Verticals',
        role: 'Vertical Pack v2 panelleri',
        meta: 'fsecurity · fmath',
        accentName: 'Signal Amber',
        accentHex: '#F59E0B',
        summary: 'Yerel paneller: üst durum çubuğu, oturum listesi, çalışma alanı ve denetçi.',
        kind: 'frames',
        frames: [
          {
            src: '/demo/card/verticals-pack.webp',
            label: 'Vertical Pack v2 çalışma tezgahı',
            alt: 'fcode masaüstü bildirimsel sürüm durumu, ayrıntı ve denetim panelleriyle bir Vertical Pack çalışma tezgahı gösteriyor.',
          },
          {
            src: '/demo/card/verticals-status.webp',
            label: 'Sürüm durumu yakın plan',
            alt: 'fcode Release Status durum defteri panelinin testler, inceleme dizileri ve çalışma alanı kilitleriyle yakın planı.',
          },
        ],
        linkLabel: 'fcode dokümanları',
      },
    ],
  },
  ecosystem: {
    kicker: 'EKOSİSTEM',
    label: 'Altyapı ve uyumlu standartlar',
    micro: 'Açık standartlar ve yerel Rust üzerine kurulu. 330+ model sağlayıcısına bağlanır.',
    coreTitle: 'Çekirdek ve standartlar',
    infraTitle: 'Altyapı ve kod imzalama',
    providersTitle: 'Desteklenen sağlayıcılar',
    providersNote: '/connect ile seçilir; hiçbir sağlayıcı varsayılan olarak açık değildir.',
    signpathNote:
      'SignPath Foundation, fcode’u ücretsiz açık kaynak kod imzalama için onayladı. Test imzalama doğrulandı; üretim Authenticode imzalama HSM sürüm sertifikası çıkınca etkinleşir.',
    core: [
      { id: 'rust', name: 'Rust' },
      { id: 'sqlite', name: 'SQLite' },
      { id: 'tauri', name: 'Tauri' },
      { id: 'ratatui', name: 'Ratatui' },
      { id: 'mcp', name: 'MCP' },
      { id: 'acp', name: 'ACP' },
      { id: 'lean4', name: 'Lean 4' },
      { id: 'z3', name: 'Z3' },
      { id: 'opentelemetry', name: 'OpenTelemetry' },
    ],
    infra: [
      { id: 'github', name: 'GitHub' },
      { id: 'actions', name: 'GitHub Actions' },
      { id: 'cloudflare', name: 'Cloudflare' },
      { id: 'signpath', name: 'SignPath Foundation' },
    ],
    providers: [
      { id: 'openai', name: 'OpenAI' },
      { id: 'anthropic', name: 'Anthropic' },
      { id: 'gemini', name: 'Google Gemini / Vertex AI' },
      { id: 'ollama', name: 'Ollama' },
    ],
  },
  facts: {
    kicker: '06 / TEK BAKIŞTA',
    title: 'Ürün ailesi tek doğrulanabilir tabloda.',
    lead: 'Doğrudan bir tanım ve her ürünün gerçek sınırı; arkasındaki kaynak dosyalara ve sürüm sağlama toplamlarına bağlantılarla.',
    definition:
      'ftooling, otonom kodlama ajanları için yerel öncelikli araçlar geliştiren bir Rust yazılım kuruluşudur. Yayımlanan ürünü, AGPL-3.0-or-later lisanslı yerel Rust kodlama ajanı fcode {{version}}; CLI, Ratatui TUI, Tauri v2 masaüstü, MCP, ACP ve yerleşik /swarm tek bir olay kaynaklı SQLite daemon’u üzerinde çalışır. fsecurity, fmath ve freverse SHA256SUMS.txt ile v0.1.0 Linux önizleme sürümleri yayınlar; vertical-template v0.1.0 kaynak şablonudur.',
    columns: ['Ürün', 'Durum', 'Arayüzler / standartlar', 'Sınır'],
    rows: [
      {
        product: 'fcode',
        status: 'Kararlı sürüm · {{version}}',
        interfaces: 'CLI, Ratatui TUI, Tauri v2 masaüstü, MCP, ACP, /swarm',
        boundary: 'Linux, macOS, Windows kurulum dosyaları; AGPL-3.0-or-later; Python, Node ya da Electron çalışma zamanı yok',
      },
      {
        product: 'fsecurity',
        status: 'Önizleme sürümü · v0.1.0',
        interfaces: 'CLI, 10 MCP aracı, 4 panel, /sec-audit, /hack, /bounty',
        boundary: 'Linux x86_64 arşivi + SHA256SUMS.txt; diğer platformlarda kaynaktan derleme',
      },
      {
        product: 'fmath',
        status: 'Önizleme sürümü · v0.1.0',
        interfaces: 'CLI, 11 MCP aracı, 4 panel, /math, /prove',
        boundary: 'Linux fmath + fmath-mcp + eklenti paketi; Lean 4, Z3 ve SymPy isteğe bağlı',
      },
      {
        product: 'freverse',
        status: 'Önizleme sürümü · v0.1.0',
        interfaces: 'CLI, 10 MCP aracı, 4 panel, /reverse, /decompile',
        boundary: 'Linux x86_64 arşivi; M0 yalnızca statik ve kapalı kalır',
      },
      {
        product: 'vertical-template',
        status: 'Kaynak sürümü · v0.1.0',
        interfaces: 'Vertical Pack v2 şablonu, rmcp 3.14 stdio sunucusu, 5 panel',
        boundary: 'Yalnızca kaynak, ikili dosya yok; Rust 1.90+',
      },
    ],
    sourcesLabel: 'Her satırı doğrula',
    sourceLabels: {
      docs: 'fcode dokümanları',
      benchmarks: 'Benchmark sonuçları',
      security: 'Güvenlik',
      llms: 'llms-full.txt',
    },
  },
  substrate: {
    kicker: '01 / MİMARİ',
    title: 'Her ürünün altında tek yerel motor.',
    lead: 'Her ftooling ürünü tek bir yerel Rust çekirdeği için tasarlandı: olay kaynaklı günlük, açık onaylar ve makinede kalan çıktılar. fcode bunu bugün kanıtlıyor; fsecurity, fmath, vertical-template ve freverse bunu genişletiyor.',
    items: [
      {
        num: '01',
        title: 'Olay tabanlı günlük',
        body: 'Tüm olayların yazıldığı tek append-only SQLite WAL günlüğünü daemon yönetir. CLI, TUI, masaüstü, MCP ve ACP istemcileri aynı geçmişi oynatır, ayrı durum tutmaz.',
      },
      {
        num: '02',
        title: 'Hash doğrulamalı düzenleme',
        body: 'Yazımlar satır ve hash’i LINE#HASH ile doğrular; kayma olursa yazmaz. Her değişiklikten önce kontrol noktası alınır; her adım izlenebilir.',
      },
      {
        num: '03',
        title: 'Yerleşik /swarm',
        body: 'Orkestratör, planlayıcı, bağımsız model ailesiyle kod inceleme ve worktree çalışanları gerçek motor oturumları olarak çalışır; mantıksal dosya kilitleri ve eleştirmen vetosu devrededir.',
      },
      {
        num: '04',
        title: 'Varsayılan olarak yerel',
        body: 'Anahtarlar, oturumlar ve depo verileri makinede kalır. Telemetri isteğe bağlıdır, yerelde temizlenir ve DO_NOT_TRACK=1 ayarına uyar.',
      },
      {
        num: '05',
        title: 'Hafif ve hızlı çalışma zamanı',
        body: 'Statik Rust ikilileri; Python, Node ya da Electron sarmalayıcısı yok. fcode --version yaklaşık 1.3 ms’de açılır, boştaki daemon yaklaşık 15.1 MiB kalır.',
      },
      {
        num: '06',
        title: 'Güvenli varsayılan (fail-closed) dikeyler',
        body: 'Vertical Pack v2 sınırlı bildirimsel panelleri, yetenek alt kümelerini ve çalışma alanı (cwd) bağlamlı MCP köprülerini barındırır. Alan araçları kapsam dışı işlemi reddeder.',
      },
    ],
    footnote: 'Bunlar fcode motorunun yayındaki özellikleri. Ayrıntılar fcode dokümanlarında ve benchmark raporunda.',
    standards: 'Açık standartlar',
    benchmarks: 'Benchmark sonuçları',
  },
  verticals: {
    kicker: '02 / ÜRÜNLER',
    title: 'Dört uzmanlık alanı. Tek mimari.',
    lead: 'fcode platformlar arası sürüm ikilileriyle yayında. fsecurity, fmath ve freverse sağlama toplamlı v0.1.0 önizleme sürümleri yayınlar; vertical-template v0.1.0 kaynak sürümü yayınlar. Her kart gerçek sınırını yazar.',
    accentLabel: 'Vurgu',
    licenseLabel: 'Lisans',
    statusShipped: 'Yayında',
    highlightsLabel: 'v1.0.7 öne çıkanlar',
    capabilitiesLabel: 'Yetenekler',
    boundaryLabel: 'Sınır',
    releasesLabel: 'Sürüm notları',
    fcode: {
      role: 'Yerel Rust kodlama ajanı',
      blurb:
        'Tek olay kaynaklı daemon; CLI, Ratatui TUI, Tauri v2 masaüstü, MCP, ACP ve yerleşik /swarm. 330+ sağlayıcı, LINE#HASH düzenlemeleri, EN/TR arayüz.',
      docs: 'fcode dokümanları',
      github: 'GitHub',
      release: 'Sürüm notları',
      platforms: 'Linux / macOS / Windows',
      highlights: [
        'İşletim sistemi shell sandbox: Linux Landlock, macOS Seatbelt SBPL ve Windows AppContainer (kill-on-close Job Object).',
        'Çoklu depo tanılaması ve aktif tur kuyruğu: kanonik depo seçimi ve HTTP 409 SessionBusy durumunda FIFO kuyruklama.',
        'Yerel kara kutu eval paketi: Python gerektirmeyen crates/fcode-eval gerçek ikililerle 5 senaryoyu CTRF çıktısıyla çalıştırır.',
        'Sertleştirilmiş kurulum betikleri: install.sh ve install.ps1 hem yalın hem ./ önekli SHA256SUMS.txt satırlarını fail-closed doğrular.',
        'SignPath Foundation test imzalama doğrulandı. Üretim Authenticode imzalama HSM sürüm sertifikası çıkınca açılır; bugün SHA256SUMS.txt ile doğrula.',
      ],
    },
    cards: [
      {
        slug: 'fsecurity',
        role: 'Kapsam sınırlı güvenlik denetimi dikeyi',
        version: 'v0.1.0',
        status: 'Önizleme sürümü',
        accentName: 'Signal Amber',
        accentHex: '#F59E0B',
        blurb:
          'Güvenli varsayılan (fail-closed) Scope Guard, gizlenmiş kanıt defteri, deterministik Markdown / SARIF 2.1.0 / HackerOne çıktısı ve fcode için /sec-audit, /hack, /bounty kipleri.',
        capabilities: [
          'Sıkı scope.toml izin ve ret listeleri, DNS sabitli SSRF kontrolleri',
          'Metadata ve link-local her zaman engelli; loopback açık bayrak ister',
          'SQLite ve append-only evidence.jsonl defteri, kanıt özetleri',
          '10 şema kilitli MCP aracı ve 4 bildirimsel panel',
        ],
        boundary:
          'v0.1.0 GitHub sürümü SHA256SUMS.txt ile Linux x86_64 arşivi yayınlar. macOS, Windows ya da diğer mimarilerde kaynaktan derlenir. Raporlar insan incelemesi için taslaktır, otomatik gönderilmez.',
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.fsecurity, external: true },
          { label: 'v0.1.0 sürümü', href: `${FOOTER_LINKS.fsecurity}/releases/tag/v0.1.0`, external: true },
          { label: 'Scope Guard dokümanı', href: `${FOOTER_LINKS.fsecurity}/blob/main/docs/SCOPE_GUARD.md`, external: true },
        ],
      },
      {
        slug: 'fmath',
        role: 'Doğrulama kanıtı üreten matematik aracı',
        version: 'v0.1.0',
        status: 'Önizleme sürümü',
        accentName: 'Proof Cobalt',
        accentHex: '#3B82F6',
        blurb:
          'Kesin rasyonel aritmetik, karşı örnekli rasyonel fonksiyon denkliği, isteğe bağlı Lean 4 ve Z3 kapıları ve sıkı durum kuralları olan SQLite kanıt defteri.',
        capabilities: [
          'Kesin tam sayılar, rasyoneller, ifadeler, matrisler ve istatistik',
          'Lean 4 QED kapısı sorry, admit ve onaysız aksiyomları reddeder',
          'Z3 SMT-LIB2 koşucusu; sınırlı süre, bellek ve model çıkarımı',
          '11 şema kilitli MCP aracı ve 4 bildirimsel panel',
        ],
        boundary:
          'v0.1.0 GitHub sürümü Linux fmath ve fmath-mcp ikililerini, eklenti paketini ve SHA256SUMS.txt dosyasını yayınlar. Diğer platformlarda kaynaktan derlenir. Lean, Z3 ve SymPy isteğe bağlıdır ve eksikse dürüstçe bildirilir.',
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.fmath, external: true },
          { label: 'v0.1.0 sürümü', href: `${FOOTER_LINKS.fmath}/releases/tag/v0.1.0`, external: true },
          { label: 'Biçimsel sağlamlık', href: `${FOOTER_LINKS.fmath}/blob/main/docs/FORMAL_SOUNDNESS.md`, external: true },
        ],
      },
      {
        slug: 'vertical-template',
        role: 'Yeniden kullanılabilir Vertical Pack v2 şablonu',
        version: 'v0.1.0',
        status: 'Kaynak sürümü',
        accentName: 'Steel Slate',
        accentHex: '#64748B',
        blurb:
          'Yeni fcode dikeyleri için başlangıç: Vertical Pack v2 manifesti, ortak panel JSON sözleşmesi, rmcp 3.14 stdio sunucusu ve Python kurulum betiği.',
        capabilities: [
          'Kipler, komutlar, MCP köprüsü ve 5 panelli doğrulanan manifest',
          'SHA-256 şema kilidi testleri ve panel sözleşmesi denetimi',
          'Python ve Rust şablon testleriyle kurulum betiği',
          'WCAG AA kontrast kontrollü Steel Slate varsayılanları',
        ],
        boundary:
          'v0.1.0 kaynak sürümü; ikili dosya içermez. Rust 1.90+ ile yeni dikey paketi başlatmak için kullanılır; son kullanıcı aracı değildir.',
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.verticalTemplate, external: true },
          { label: 'v0.1.0 sürümü', href: `${FOOTER_LINKS.verticalTemplate}/releases/tag/v0.1.0`, external: true },
          { label: 'Vertical Pack v2', href: `${FOOTER_LINKS.verticalTemplate}/blob/main/docs/VERTICAL_PACK_V2.md`, external: true },
        ],
      },
      {
        slug: 'freverse',
        role: 'Statik öncelikli tersine mühendislik dikeyi',
        version: 'v0.1.0',
        status: 'Önizleme sürümü',
        accentName: 'Acid Lime',
        accentHex: '#84CC16',
        blurb:
          'goblin 0.10.7 ile saf Rust ikili incelemesi: ELF, PE ve Mach-O ayrıştırma, Shannon entropisi, sınırlı import ve string çıkarımı, dürüst mitigation kanıtı ve notlar ile hipotezler için SQLite kanıt defteri.',
        capabilities: [
          'ELF32/64, PE32/PE32+ ve Mach-O 32/64 statik ayrıştırma; bölüm entropisi ve pack tespiti',
          'Sınırlı import, export, sembol ve ASCII/UTF-16LE string çıkarımı, açık limitlerle',
          'Hedefler, notlar ve hipotezler için SQLite defter; deterministik Markdown ve JSON raporları',
          '10 şema kilitli MCP aracı, /reverse ile /decompile kipleri ve 4 bildirimsel panel',
        ],
        boundary:
          'v0.1.0 GitHub sürümü freverse, freverse-mcp, eklenti paketi ve SHA256SUMS.txt içeren Linux x86_64 arşivi yayınlar. macOS, Windows ya da diğer mimarilerde Rust 1.90+ ile kaynaktan derlenir. M0 yalnızca statiktir: çıktılar bayt olarak ayrıştırılır, asla çalıştırılmaz, hata ayıklanmaz ya da öykünülmez; dinamik istekler reddedilir.',
        links: [
          { label: 'GitHub', href: FOOTER_LINKS.freverse, external: true },
          { label: 'v0.1.0 sürümü', href: `${FOOTER_LINKS.freverse}/releases/tag/v0.1.0`, external: true },
          { label: 'Mimari', href: `${FOOTER_LINKS.freverse}/blob/main/docs/ARCHITECTURE.md`, external: true },
        ],
      },
    ],
  },
  principles: {
    kicker: '03 / ÇALIŞMA İLKELERİ',
    title: 'Hafif ve hızlı kalmak temel ilkedir.',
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
        body: 'fcode platformlar arası kurulum dosyaları ve sağlama toplamlarıyla yayında. fsecurity, fmath ve freverse SHA256SUMS.txt ile v0.1.0 Linux önizleme dosyaları yayınlar; freverse M0 içinde yalnızca statik ve kapalı kalır. vertical-template kaynak şablonu olarak kalır.',
      },
      {
        num: '04',
        title: 'Tüm katmanlar Rust',
        body: 'Daemon’dan Tauri masaüstüne ve dikey araçlara kadar her şey Rust. Çalışma zamanı bağımlılık ağacında Python, Node ya da Electron sarmalayıcısı yok.',
      },
    ],
    quote: 'Dashboard izlemek yerine diff okuyan mühendisler için.',
    quoteLabel: 'Çalışma notu',
  },
  evidence: {
    kicker: '04 / KANIT',
    title: 'Kararlı sürüm: fcode.',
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
    p1: 'Logo üzerine gelindiğinde markanın esprili açılımı görünür; komutlarda, paketlerde ve CLI çıktılarında yalnızca fcode / ftooling kullanılır.',
    p2: 'fcode, fsecurity, fmath, vertical-template ve freverse ikililerde, depolarda, URL’lerde, kurulumlarda ve arama sonuçlarında hep sade kalır.',
    familyTitle: 'Altı işaret, tek siluet.',
    familyNote: 'Her ürün çentikli f siluetini korur ve tek bir geometrik imza ekler: fcode için yuvarlak çubuk, fsecurity için denetim üçgeni, fmath için eğik çizgi, vertical-template için katmanlı çubuklar, freverse için ters chevron.',
    repoLink: 'ftooling/brand',
    tokensLink: 'Token’lar ve kılavuz',
    webSystemLink: 'Web sistemi sözleşmesi',
    tiles: {
      ftooling: { role: 'Çatı kuruluş. Obsidian Dark ve Bone Light, Signal Red', status: 'Çatı kuruluş' },
      fcode: { role: 'Cerrahi diff’ler, hız, hızlı derleme', status: 'Yayında' },
      fsecurity: { role: 'Güvenli varsayılan kapsam, kanıt defteri', status: 'Önizleme' },
      fmath: { role: 'Kesin rasyoneller, Lean 4 QED kapısı', status: 'Önizleme' },
      'vertical-template': { role: 'Vertical Pack v2 şablonu', status: 'Şablon' },
      freverse: { role: 'Statik tersine mühendislik, kanıt defteri', status: 'Önizleme' },
    },
  },
  faq: {
    kicker: '07 / SSS',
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
        q: 'fsecurity, fmath, freverse ve vertical-template kurulabilir mi?',
        a: 'v0.1.0 GitHub sürümlerini yayınlarlar. fsecurity Linux x86_64 arşivi; fmath Linux fmath ve fmath-mcp ikilileriyle eklenti paketini yayınlar; freverse freverse, freverse-mcp ve eklenti paketini içeren Linux x86_64 arşivini yalnızca statik ve fail-closed sınırla yayınlar. Üçünde de SHA256SUMS.txt vardır ve diğer platformlarda Rust 1.90+ ile kaynaktan derlenir. vertical-template ikili dosya içermeyen v0.1.0 kaynak sürümüdür.',
      },
      {
        q: 'Bir fcode sürümünü nasıl doğrularım?',
        a: 'Arşivleri ya da kurulum dosyalarını GitHub sürüm sayfasından indir ve SHA256SUMS.txt dosyasını doğrula. Kurulum betikleri PATH’e dokunmadan önce sağlama toplamını kontrol eder. SignPath Foundation fcode’u onayladı ve GitHub Actions test imzalaması doğrulandı; üretim Authenticode imzalama HSM sürüm sertifikası çıkınca açılır, bu yüzden v1.0.7 dosyaları SHA-256 sağlama toplamıyla doğrulanır.',
      },
    ],
  },
  footer: {
    tagline: 'ftooling: yerel Rust ile geliştirilen otonom mühendislik araçları.',
    productsTitle: 'Ürünler',
    orgTitle: 'Kuruluş',
    statusTitle: 'Durum',
    docs: 'fcode dokümanları',
    github: 'GitHub’da fcode',
    releases: 'Sürümler',
    benchmarks: 'Benchmark sonuçları',
    blog: 'Mühendislik blogu',
    brandRepo: 'ftooling/brand',
    githubOrg: 'GitHub organizasyonu',
    security: 'Güvenlik: security@ftooling.dev',
    contact: 'İletişim: hello@ftooling.dev',
    fcodeLive: 'fcode sürümü',
    fsecurityStatus: 'fsecurity · v0.1.0 önizleme',
    fmathStatus: 'fmath · v0.1.0 önizleme',
    templateStatus: 'vertical-template · v0.1.0 kaynak sürümü',
    freverseStatus: 'freverse · v0.1.0 önizleme',
    license: 'AGPL-3.0-or-later',
    copyright: 'Copyright (C) 2026 Furkan Köykıran',
    privacyNote: 'Yerel ikililer %100 izleyicisizdir. Dokümantasyon sitesi gizlilik odaklı analitik kullanır.',
  },
}

export const COPY: Record<Locale, PortalCopy> = { en, tr }
