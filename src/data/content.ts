import type { ProjectShowcaseItem, ServiceItem } from '../types.ts';

export const HERO_BACKDROP_PATH = '/src/assets/images/hero_ecosystem_backdrop_1798652682401.jpg';

export const ECOSYSTEM_DOMAINS: Array<{
  number: string;
  title: string;
  description: string;
}> = [
  {
    number: '01',
    title: 'Android Applications',
    description:
      'Independent native Android products engineered with Kotlin, Jetpack Compose, and offline-capable local storage tailored for everyday utility.',
  },
  {
    number: '02',
    title: 'Tourism & Travel Tech',
    description:
      'Bilingual Tamil and English travel platforms featuring district discovery, offline destination guides, trip planning, and INR budgeting.',
  },
  {
    number: '03',
    title: 'Personal Finance Software',
    description:
      'Structured household accounting and expense tracking designed around Indian families, recurring budgets, and savings goals.',
  },
  {
    number: '04',
    title: 'Education & Career Tools',
    description:
      'Practical resume builders, interview preparation workflows, skill assessments, and domestic and Gulf job discovery modules.',
  },
  {
    number: '05',
    title: 'Modern Web Platforms',
    description:
      'Fast, accessible React and TypeScript web applications and progressive web apps backed by clean REST APIs and edge infrastructure.',
  },
  {
    number: '06',
    title: 'Digital Solutions & Automation',
    description:
      'Custom software products, administrative dashboards, workflow automation, and technical SEO foundations for growing businesses.',
  },
];

export const CAPABILITY_STACK: Array<{ name: string; scope: string }> = [
  { name: 'Kotlin & Jetpack Compose', scope: 'Native Android UI and application architecture' },
  { name: 'SQLite & Room Database', scope: 'Structured offline-first local storage on Android' },
  { name: 'React & TypeScript', scope: 'Responsive web apps, admin portals, and PWAs' },
  { name: 'Cloudflare Workers', scope: 'Serverless edge API runtime and asset routing' },
  { name: 'Cloudflare D1 & R2', scope: 'Relational edge database and binary object storage' },
  { name: 'Tailwind CSS', scope: 'Modern design systems and accessible responsive layouts' },
  { name: 'REST APIs & Node.js', scope: 'Backend integration, validation, and release tooling' },
  { name: 'Technical SEO & Web Standards', scope: 'Structured metadata, sitemaps, and performance' },
];

export const WHY_VASHIV: Array<{
  number: string;
  title: string;
  description: string;
}> = [
  {
    number: '01',
    title: 'Honest Release Practices',
    description:
      'Every product displays its real development status. Download links and store listings appear strictly once verified builds are published.',
  },
  {
    number: '02',
    title: 'Integrity-Verified Releases',
    description:
      'Official APK distributions include published SHA-256 checksums, version histories, and package signature validation prior to release.',
  },
  {
    number: '03',
    title: 'Independent Architecture',
    description:
      'Each application chooses the exact storage, offline capability, and backend services required for its users rather than forced templates.',
  },
  {
    number: '04',
    title: 'Bilingual & Regional Focus',
    description:
      'Purpose-built software supporting Tamil and English readers, INR financial workflows, and low-connectivity regional environments.',
  },
  {
    number: '05',
    title: 'Clean, Maintainable Engineering',
    description:
      'Type-safe TypeScript and Kotlin codebases designed for clarity, long-term maintainability, and smooth future updates.',
  },
  {
    number: '06',
    title: 'Direct Developer Accountability',
    description:
      'Built and maintained directly by Lakshmi Narayanan .N under Vashiv Digital with transparent privacy policies and direct support channels.',
  },
];

export const SERVICES_LIST: ServiceItem[] = [
  {
    number: '01',
    slug: 'android-app-development',
    title: 'Android App Development',
    summary:
      'End-to-end native Android applications built with Kotlin and Jetpack Compose, engineered for speed, offline reliability, and clean Play Store delivery.',
    deliverables: [
      'Kotlin & Jetpack Compose UI',
      'Room / SQLite offline storage',
      'Signed APK & AAB packaging',
      'Google Play Store readiness',
    ],
    idealFor: 'Independent products, startups, and businesses launching customer or utility apps on Android.',
  },
  {
    number: '02',
    slug: 'web-application-development',
    title: 'Web & PWA Development',
    summary:
      'Modern, responsive websites, progressive web apps, and interactive portals built with React, TypeScript, Tailwind CSS, and edge-ready APIs.',
    deliverables: [
      'React & TypeScript frontend',
      'Installable PWA support',
      'Admin dashboard integration',
      'Performance & SEO foundations',
    ],
    idealFor: 'Brands needing fast product websites, showcases, or custom internal management portals.',
  },
  {
    number: '03',
    slug: 'custom-software-engineering',
    title: 'Custom Software & APIs',
    summary:
      'Tailored backend APIs, relational data modeling, and Cloudflare Workers / D1 / R2 architectures built for reliability and low operating cost.',
    deliverables: [
      'REST API design & validation',
      'D1 / SQL schema & migrations',
      'R2 file & media storage',
      'Authentication & security review',
    ],
    idealFor: 'Organizations replacing manual spreadsheets with structured, maintainable software systems.',
  },
  {
    number: '04',
    slug: 'ui-ux-product-design',
    title: 'UI/UX & Product Design',
    summary:
      'Clear, distraction-free mobile and web interfaces focused on typography, usability, responsive layouts, and bilingual readability.',
    deliverables: [
      'Information architecture',
      'Component & color systems',
      'Responsive mobile/desktop views',
      'Accessibility & contrast checks',
    ],
    idealFor: 'Teams turning raw product ideas into polished, intuitive digital experiences.',
  },
  {
    number: '05',
    slug: 'seo-and-digital-launch',
    title: 'Technical SEO & Launch Setup',
    summary:
      'Search-ready architecture including Open Graph cards, dynamic sitemaps, structured data, and verified domain deployment configuration.',
    deliverables: [
      'Meta & Open Graph setup',
      'Dynamic sitemap.xml & robots.txt',
      'Schema.org JSON-LD markup',
      'Core Web Vitals tuning',
    ],
    idealFor: 'Businesses preparing a new website or app landing ecosystem for global discovery.',
  },
  {
    number: '06',
    slug: 'maintenance-and-upgrades',
    title: 'Maintenance & Release Management',
    summary:
      'Ongoing updates, dependency upgrades, bug fixes, APK release versioning, and migration support for live web and Android products.',
    deliverables: [
      'Version & changelog updates',
      'Security & dependency audits',
      'Hosting & cloud migrations',
      'Ongoing technical support',
    ],
    idealFor: 'Product owners requiring steady, dependable engineering care after initial launch.',
  },
];

export const PROJECTS_SHOWCASE: ProjectShowcaseItem[] = [
  {
    slug: 'family-ledger',
    title: 'Family Ledger',
    category: 'Personal Finance · Android',
    description:
      'Structured household finance management designed for Indian families to organize income, daily spending, member-wise expenses, and savings in INR.',
    technologies: ['Kotlin', 'Jetpack Compose', 'Android', 'SQLite / Room'],
    status: 'In Development',
    appSlug: 'family-ledger',
    iconUrl: '/src/assets/images/icon_family_ledger_1798652680885.jpg',
    highlights: [
      'Income, daily expense, and monthly budget tracking',
      'Family member-wise categorization and INR summaries',
      'Local-first offline architecture with Room / SQLite',
    ],
  },
  {
    slug: 'vayora',
    title: 'Vayora',
    category: 'Tourism & Travel Technology · Android',
    description:
      'Bilingual Tamil Nadu tourism platform covering all 38 districts with offline destination access, interactive maps, trip planning, and INR budgeting.',
    technologies: ['Kotlin', 'Jetpack Compose', 'Cloudflare Workers', 'D1', 'R2'],
    status: 'In Development',
    appSlug: 'vayora',
    iconUrl: '/src/assets/images/icon_vayora_1798652705192.jpg',
    highlights: [
      'Coverage across all 38 Tamil Nadu districts',
      'Bilingual Tamil & English reading experience',
      'Edge-compatible backend powered by Cloudflare D1 & R2',
    ],
  },
  {
    slug: 'explore-tenkasi',
    title: 'Explore Tenkasi',
    category: 'Tourism & Local Discovery · Android',
    description:
      'Offline-friendly bilingual travel guide and place directory tailored for exploring destinations across the Tenkasi region.',
    technologies: ['Kotlin', 'Jetpack Compose', 'Android', 'SQLite / Room'],
    status: 'Testing',
    appSlug: 'explore-tenkasi',
    iconUrl: '/src/assets/images/icon_explore_tenkasi_1798652692553.jpg',
    highlights: [
      'Curated local destinations and structured directories',
      'Practical day-trip planning and map integration',
      'Reliable offline access in low-connectivity areas',
    ],
  },
  {
    slug: 'skill-bridge',
    title: 'Skill Bridge',
    category: 'Education & Career Development · Web & Android',
    description:
      'Career preparation platform combining a guided resume builder with PDF export, interview preparation, assessments, and domestic and Gulf job discovery.',
    technologies: ['React', 'TypeScript', 'Node.js', 'REST APIs', 'Android'],
    status: 'In Development',
    appSlug: 'skill-bridge',
    iconUrl: '/src/assets/images/icon_skill_bridge_1798652682181.jpg',
    highlights: [
      'Guided resume builder with clean PDF export',
      'Interview preparation, academy, and skill assessments',
      'Domestic and dedicated Gulf career opportunity modules',
    ],
  },
  {
    slug: 'namma-ooru',
    title: 'Namma Ooru',
    category: 'Community & Local Services · Android',
    description:
      'Bilingual neighbourhood updates and local service reference platform currently in early planning and active development.',
    technologies: ['Kotlin', 'Jetpack Compose', 'Android'],
    status: 'Coming Soon',
    appSlug: 'namma-ooru',
    iconUrl: '/src/assets/images/icon_namma_ooru_1798652683544.jpg',
    highlights: [
      'Bilingual Tamil and English foundation',
      'Structured local community information architecture',
    ],
  },
  {
    slug: 'vashiv-digital-platform',
    title: 'Vashiv Digital Platform',
    category: 'Company Ecosystem & Release Portal · Web / Edge',
    description:
      'The official website, Android app marketplace, signed APK download centre, and 12-section Admin Dashboard running on Cloudflare Workers, D1, and R2.',
    technologies: ['React', 'TypeScript', 'Tailwind CSS', 'Cloudflare Workers', 'D1', 'R2'],
    status: 'Architecture Ready',
    highlights: [
      'Dynamic catalog sync across /apps, /downloads, and /sitemap.xml',
      'Protected admin portal with PBKDF2/HMAC auth and durable token revocation',
      'Streaming R2 APK upload with SHA-256 verification and signature checks',
    ],
  },
];
