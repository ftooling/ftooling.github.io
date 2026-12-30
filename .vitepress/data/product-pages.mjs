// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Shared metadata for the four vertical pack product pages (EN and TR).
// Facts are verified against the product repositories and their v0.1.0 releases.

export const PRODUCT_SLUGS = ['fsecurity', 'fmath', 'freverse', 'vertical-template']

export const PRODUCT_PAGES = {
  fsecurity: {
    repo: 'https://github.com/ftooling/fsecurity',
    releaseUrl: 'https://github.com/ftooling/fsecurity/releases/tag/v0.1.0',
    downloadUrl: 'https://github.com/ftooling/fsecurity/releases/tag/v0.1.0',
    checksumsUrl:
      'https://github.com/ftooling/fsecurity/releases/download/v0.1.0/SHA256SUMS.txt',
    trackMcpUrl: 'https://trackmcp.com/tool/ftooling--fsecurity',
    operatingSystem: ['Linux'],
    en: {
      metaTitle: 'fsecurity, scoped security audits for fcode | ftooling',
      metaDescription:
        'fsecurity is an fcode add-on for scoped security audits. It checks targets against scope.toml and keeps findings in a redacted local ledger.',
      ogImageAlt:
        'fsecurity card: scoped security audit add-on for fcode, v0.1.0 Linux preview release.',
      kicker: 'FCODE ADD-ON',
      tagline: 'Scoped security audits for fcode that reject any target outside scope.toml.',
      releaseCta: 'Release v0.1.0',
      repoCta: 'GitHub repository',
      facts: [
        { label: 'Release', value: 'v0.1.0 Linux preview' },
        { label: 'MCP', value: '10 schema-locked tools' },
        { label: 'License', value: 'AGPL-3.0-or-later' },
      ],
    },
    tr: {
      metaTitle: 'fsecurity, fcode güvenlik denetimi eklentisi | ftooling',
      metaDescription:
        'fsecurity, fcode için kapsam sınırlı güvenlik denetimi eklentisi. Hedefleri scope.toml listesine göre denetler ve bulguları maskeli yerel kayıtta tutar.',
      ogImageAlt:
        'fsecurity kartı: fcode için kapsam sınırlı güvenlik denetimi eklentisi, v0.1.0 Linux önizleme sürümü.',
      kicker: 'FCODE EKLENTİSİ',
      tagline: 'fcode için kapsam sınırlı güvenlik denetimi; scope.toml dışındaki her hedefi reddeder.',
      releaseCta: 'v0.1.0 sürümü',
      repoCta: 'GitHub deposu',
      facts: [
        { label: 'Sürüm', value: 'v0.1.0 Linux önizleme' },
        { label: 'MCP', value: '10 şema kilitli araç' },
        { label: 'Lisans', value: 'AGPL-3.0-or-later' },
      ],
    },
  },
  fmath: {
    repo: 'https://github.com/ftooling/fmath',
    releaseUrl: 'https://github.com/ftooling/fmath/releases/tag/v0.1.0',
    downloadUrl: 'https://github.com/ftooling/fmath/releases/tag/v0.1.0',
    checksumsUrl: 'https://github.com/ftooling/fmath/releases/download/v0.1.0/SHA256SUMS.txt',
    trackMcpUrl: 'https://trackmcp.com/tool/ftooling--fmath',
    operatingSystem: ['Linux'],
    en: {
      metaTitle: 'fmath, exact math and Lean 4 proofs for fcode | ftooling',
      metaDescription:
        'fmath is an fcode add-on for exact arithmetic and formal proofs. It returns exact rationals, counterexamples, and Lean 4 or Z3 checks.',
      ogImageAlt:
        'fmath card: exact math and Lean 4 proof add-on for fcode, v0.1.0 Linux preview release.',
      kicker: 'FCODE ADD-ON',
      tagline: 'Exact rational math with counterexamples and a fail-closed Lean 4 proof gate.',
      releaseCta: 'Release v0.1.0',
      repoCta: 'GitHub repository',
      facts: [
        { label: 'Release', value: 'v0.1.0 Linux preview' },
        { label: 'MCP', value: '11 schema-locked tools' },
        { label: 'License', value: 'AGPL-3.0-or-later' },
      ],
    },
    tr: {
      metaTitle: 'fmath, fcode için kesin matematik ve kanıt | ftooling',
      metaDescription:
        'fmath, fcode için kesin aritmetik ve biçimsel kanıt eklentisi. Kesin rasyonel sayılar, karşı örnekler ve Lean 4 ya da Z3 denetimi sunar.',
      ogImageAlt:
        'fmath kartı: fcode için kesin matematik ve Lean 4 kanıt eklentisi, v0.1.0 Linux önizleme sürümü.',
      kicker: 'FCODE EKLENTİSİ',
      tagline: 'Karşı örnekler ve fail-closed Lean 4 kanıt kapısıyla kesin rasyonel matematik.',
      releaseCta: 'v0.1.0 sürümü',
      repoCta: 'GitHub deposu',
      facts: [
        { label: 'Sürüm', value: 'v0.1.0 Linux önizleme' },
        { label: 'MCP', value: '11 şema kilitli araç' },
        { label: 'Lisans', value: 'AGPL-3.0-or-later' },
      ],
    },
  },
  freverse: {
    repo: 'https://github.com/ftooling/freverse',
    releaseUrl: 'https://github.com/ftooling/freverse/releases/tag/v0.1.0',
    downloadUrl: 'https://github.com/ftooling/freverse/releases/tag/v0.1.0',
    checksumsUrl:
      'https://github.com/ftooling/freverse/releases/download/v0.1.0/SHA256SUMS.txt',
    trackMcpUrl: 'https://trackmcp.com/tool/ftooling--freverse',
    operatingSystem: ['Linux'],
    en: {
      metaTitle: 'freverse, static binary analysis for fcode | ftooling',
      metaDescription:
        'freverse is an fcode add-on for static binary analysis. It parses ELF, PE, and Mach-O files as bytes and never executes a target.',
      ogImageAlt:
        'freverse card: static binary analysis add-on for fcode, v0.1.0 Linux preview release.',
      kicker: 'FCODE ADD-ON',
      tagline: 'Static binary analysis for ELF, PE and Mach-O files that never runs the target.',
      releaseCta: 'Release v0.1.0',
      repoCta: 'GitHub repository',
      facts: [
        { label: 'Release', value: 'v0.1.0 Linux preview' },
        { label: 'MCP', value: '10 schema-locked tools' },
        { label: 'License', value: 'AGPL-3.0-or-later' },
      ],
    },
    tr: {
      metaTitle: 'freverse, fcode için statik program inceleme | ftooling',
      metaDescription:
        'freverse, fcode için statik program inceleme eklentisi. ELF, PE ve Mach-O dosyalarını bayt olarak inceler, hedefi hiç çalıştırmaz.',
      ogImageAlt:
        'freverse kartı: fcode için statik program inceleme eklentisi, v0.1.0 Linux önizleme sürümü.',
      kicker: 'FCODE EKLENTİSİ',
      tagline: 'ELF, PE ve Mach-O dosyaları için hedefi hiç çalıştırmayan statik program inceleme.',
      releaseCta: 'v0.1.0 sürümü',
      repoCta: 'GitHub deposu',
      facts: [
        { label: 'Sürüm', value: 'v0.1.0 Linux önizleme' },
        { label: 'MCP', value: '10 şema kilitli araç' },
        { label: 'Lisans', value: 'AGPL-3.0-or-later' },
      ],
    },
  },
  'vertical-template': {
    repo: 'https://github.com/ftooling/vertical-template',
    releaseUrl: 'https://github.com/ftooling/vertical-template/releases/tag/v0.1.0',
    downloadUrl: 'https://github.com/ftooling/vertical-template',
    checksumsUrl: null,
    trackMcpUrl: null,
    operatingSystem: ['Linux', 'macOS', 'Windows'],
    en: {
      metaTitle: 'vertical-template, fcode vertical pack starter | ftooling',
      metaDescription:
        'vertical-template is a reusable Rust starter for fcode vertical packs. It ships identity, panel wire contract, MCP server, and schema locks.',
      ogImageAlt:
        'vertical-template card: reusable Rust starter for fcode vertical packs, v0.1.0 source release.',
      kicker: 'FCODE TEMPLATE',
      tagline: 'A reusable Rust starter for new fcode vertical packs, with no binary release.',
      releaseCta: 'Release v0.1.0',
      repoCta: 'GitHub repository',
      facts: [
        { label: 'Release', value: 'v0.1.0 source' },
        { label: 'MCP', value: '2 schema-locked tools' },
        { label: 'License', value: 'AGPL-3.0-or-later' },
      ],
    },
    tr: {
      metaTitle: 'vertical-template, fcode dikey paket başlangıcı | ftooling',
      metaDescription:
        'vertical-template, fcode dikey paketleri için yeniden kullanılabilir bir Rust başlangıcıdır. Kimlik, panel sözleşmesi, MCP sunucusu ve şema kilidi içerir.',
      ogImageAlt:
        'vertical-template kartı: fcode dikey paketleri için yeniden kullanılabilir Rust başlangıcı, v0.1.0 kaynak sürümü.',
      kicker: 'FCODE ŞABLONU',
      tagline: 'Yeni fcode dikey paketleri için yeniden kullanılabilir Rust başlangıcı; derlenmiş sürüm yok.',
      releaseCta: 'v0.1.0 sürümü',
      repoCta: 'GitHub deposu',
      facts: [
        { label: 'Sürüm', value: 'v0.1.0 kaynak' },
        { label: 'MCP', value: '2 şema kilitli araç' },
        { label: 'Lisans', value: 'AGPL-3.0-or-later' },
      ],
    },
  },
}

export function productPagePath(slug, locale) {
  return locale === 'tr' ? `/tr/${slug}/` : `/${slug}/`
}
