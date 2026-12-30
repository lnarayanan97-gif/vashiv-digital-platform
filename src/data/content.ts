import type { ProjectShowcaseItem, ServiceItem } from '../types.ts';

export const HERO_BACKDROP_PATH = '/src/assets/images/hero_ecosystem_backdrop_1798652682401.jpg';

export const ECOSYSTEM_DOMAINS = [
  {
    number: '01',
    title: 'Android Apps',
    description:
      'Native Kotlin and Jetpack Compose applications engineered for dependable performance, clean navigation, and long-term maintainability.',
  },
  {
    number: '02',
    title: 'Business Applications',
    description:
      'Custom operational tools, internal dashboards, and workflow software designed around actual team processes instead of generic templates.',
  },
  {
    number: '03',
    title: 'Tourism Technology',
    description:
      'Bilingual destination discovery platforms, district travel guides, trip planners, and offline-friendly maps tailored for travellers.',
  },
  {
    number: '04',
    title: 'Personal Finance Solutions',
    description:
      'Structured household budgeting, income tracking, and INR-native expense management tools designed for everyday clarity.',
  },
  {
    number: '05',
    title: 'Career & Education Platforms',
    description:
      'Resume building, interview preparation, assessments, and curated opportunity discovery including regional and Gulf career paths.',
  },
  {
    number: '06',
    title: 'Enterprise Software',
    description:
      'Modular REST API backends, edge data architectures, and scalable web platforms built with strict security boundaries.',
  },
];

export const CAPABILITY_STACK = [
  { name: 'Kotlin', scope: 'Android application logic & coroutines' },
  { name: 'Jetpack Compose', scope: 'Declarative native Android UI' },
  { name: 'Android Development', scope: 'End-to-end architecture, packaging & Play readiness' },
  { name: 'React', scope: 'Component-driven web interfaces & portals' },
  { name: 'TypeScript', scope: 'Typed client & server engineering' },
  { name: 'Node.js', scope: 'REST APIs, authentication & server services' },
  { name: 'Cloudflare Workers', scope: 'Edge API runtime (used where architected, e.g. Vayora)' },
  { name: 'Cloudflare D1', scope: 'Edge SQL relational persistence where applicable' },
  { name: 'Cloudflare R2', scope: 'Object storage for media and release assets' },
  { name: 'SQLite / Room Database', scope: 'Offline-first on-device Android storage' },
  { name: 'REST APIs', scope: 'Structured contract-driven service integration' },
];

export const WHY_VASHIV = [
  {
    number: '01',
    title: 'Independent product development',
    description:
      'We design, engineer, and maintain our own Android applications alongside client engagements, keeping product quality grounded in real release discipline.',
  },
  {
    number: '02',
    title: 'User-focused interfaces',
    description:
      'Every screen prioritizes readable hierarchy, clear contrast, and straightforward task completion without visual clutter.',
  },
  {
    number: '03',
    title: 'Offline-first where it matters',
    description:
      'Travel and local utility products such as Vayora, Explore Tenkasi, and Family Ledger are architected to stay usable even when connectivity is limited.',
  },
  {
    number: '04',
    title: 'Security-conscious engineering',
    description:
      'Server-side verification, strict URL and file checks, SHA-256 release integrity fields, and honest publishing gates protect users and operators.',
  },
  {
    number: '05',
    title: 'Bilingual application experiences',
    description:
      'Support for Tamil and English experiences in regional platforms ensures wider accessibility across local and global audiences.',
  },
  {
    number: '06',
    title: 'Continuous product improvement',
    description:
      'Clear version histories, release notes, and direct support channels keep products transparent from testing through public availability.',
  },
];

export const SERVICES_LIST: ServiceItem[] = [
  {
    number: '01',
    slug: 'android-app-development',
    title: 'Android App Development',
    summary:
      'Native Android applications crafted with Kotlin and Jetpack Compose, structured for offline readiness, clean state management, and Google Play release standards.',
    deliverables: ['Architecture & UI planning', 'Native Kotlin / Compose build', 'Room / SQLite offline storage', 'Play Store & APK release packaging'],
    idealFor: 'Founders, regional brands, and businesses launching dedicated Android products.',
  },
  {
    number: '02',
    slug: 'custom-software-development',
    title: 'Custom Software Development',
    summary:
      'Purpose-built software systems, internal tools, and API-backed platforms engineered for reliability, clear permissions, and future maintainability.',
    deliverables: ['Requirements specification', 'Backend API & data modelling', 'Role-aware administration tools', 'Documentation & handover'],
    idealFor: 'Growing teams replacing manual spreadsheets and fragmented tools.',
  },
  {
    number: '03',
    slug: 'website-development',
    title: 'Website Development',
    summary:
      'Fast, responsive, SEO-structured company and product websites built with clean semantic markup and modern frontend architecture.',
    deliverables: ['Responsive design implementation', 'On-page SEO & structured data', 'Performance optimization', 'Mobile-first accessibility'],
    idealFor: 'Technology brands, service companies, and independent product makers.',
  },
  {
    number: '04',
    slug: 'web-application-development',
    title: 'Web Application Development',
    summary:
      'Interactive React and TypeScript web applications with secure server APIs, structured data workflows, and installable PWA capabilities.',
    deliverables: ['React + TypeScript SPA', 'Express / Edge API backend', 'Authenticated admin portals', 'PWA manifest & offline caching'],
    idealFor: 'SaaS concepts, booking platforms, directories, and operational dashboards.',
  },
  {
    number: '05',
    slug: 'ui-ux-design',
    title: 'UI/UX Design',
    summary:
      'Clean product design systems, mobile screen flows, and interactive prototypes focused on clarity, legibility, and native platform ergonomics.',
    deliverables: ['Information architecture', 'Design tokens & typography system', 'Mobile & web screen layouts', 'Usability & contrast review'],
    idealFor: 'Products needing a modern, credible interface before or during engineering.',
  },
  {
    number: '06',
    slug: 'business-automation',
    title: 'Business Automation',
    summary:
      'Practical workflow automation connecting enquiries, notifications, structured records, and repetitive operational steps.',
    deliverables: ['Process audit & workflow mapping', 'API & webhook integrations', 'Automated form routing', 'Status tracking panels'],
    idealFor: 'Teams reducing repetitive administrative tasks.',
  },
  {
    number: '07',
    slug: 'digital-marketing',
    title: 'Digital Marketing',
    summary:
      'Focused digital positioning and launch communication aligned with your actual product strengths and target audiences.',
    deliverables: ['Channel & audience planning', 'Landing page conversion copy', 'Launch asset structure', 'Campaign tracking readiness'],
    idealFor: 'Brands introducing new apps, services, or regional offerings.',
  },
  {
    number: '08',
    slug: 'seo',
    title: 'SEO',
    summary:
      'Technical and content-focused search optimization built on clean semantic HTML, unique route metadata, sitemaps, and Schema.org structured data.',
    deliverables: ['Technical SEO audit', 'Meta & Open Graph architecture', 'Sitemap & robots configuration', 'Structured data markup'],
    idealFor: 'Businesses seeking sustainable global and regional search discoverability.',
  },
  {
    number: '09',
    slug: 'branding-graphic-design',
    title: 'Branding & Graphic Design',
    summary:
      'Cohesive visual identities, Android app icons, product showcase assets, and digital brand guidelines that look consistent across web and mobile.',
    deliverables: ['Logo & app icon direction', 'Color & typography systems', 'Store listing visual direction', 'Digital brand collateral'],
    idealFor: 'New software brands and products preparing for public release.',
  },
  {
    number: '10',
    slug: 'technical-maintenance',
    title: 'Technical Maintenance',
    summary:
      'Ongoing updates, dependency hygiene, compatibility adjustments, bug resolution, and release support for live web and Android products.',
    deliverables: ['Android SDK target updates', 'Bug fixes & stability tuning', 'Security header & input checks', 'Release packaging assistance'],
    idealFor: 'Organizations seeking reliable long-term product stewardship.',
  },
];

export const PROJECTS_SHOWCASE: ProjectShowcaseItem[] = [
  {
    slug: 'family-ledger',
    title: 'Family Ledger',
    category: 'Personal Finance · Android Product',
    description:
      'Household finance management Android application built around INR currency workflows, member-wise expenses, monthly budgeting, and financial summaries.',
    technologies: ['Kotlin', 'Jetpack Compose', 'Room / SQLite'],
    status: 'In Development',
    appSlug: 'family-ledger',
    iconUrl: '/src/assets/images/icon_family_ledger_1798652680885.jpg',
    highlights: [
      'Income, daily expense, and savings tracking',
      'Member-wise household expense attribution',
      'INR-native formatting and structured reporting',
    ],
  },
  {
    slug: 'vayora',
    title: 'Vayora',
    category: 'Tourism Technology · Bilingual Android Product',
    description:
      'Bilingual Tamil Nadu tourism application structured to cover all 38 districts with offline travel data, interactive maps, smart trip planning, and INR budgeting.',
    technologies: ['Kotlin', 'Jetpack Compose', 'Cloudflare Workers', 'D1', 'R2'],
    status: 'In Development',
    appSlug: 'vayora',
    iconUrl: '/src/assets/images/icon_vayora_1798652705192.jpg',
    highlights: [
      '38-district Tamil Nadu destination architecture',
      'Independent Cloudflare Workers, D1, and R2 backend alignment',
      'Tamil and English experience with offline readiness',
    ],
  },
  {
    slug: 'explore-tenkasi',
    title: 'Explore Tenkasi',
    category: 'Local Discovery · Offline-Friendly Android App',
    description:
      'Regional tourism and local discovery guide for Tenkasi with bilingual Tamil and English screens, local place directories, maps, and itinerary planning.',
    technologies: ['Kotlin', 'Jetpack Compose', 'SQLite / Room'],
    status: 'Testing',
    appSlug: 'explore-tenkasi',
    iconUrl: '/src/assets/images/icon_explore_tenkasi_1798652692553.jpg',
    highlights: [
      'Focused Tenkasi destination and places directory',
      'Designed for low-connectivity hill and nature travel',
      'Bilingual Tamil and English interface',
    ],
  },
  {
    slug: 'skill-bridge',
    title: 'Skill Bridge',
    category: 'Career & Education Platform',
    description:
      'Career readiness platform combining a guided Resume Builder with PDF export, interview preparation, academy content, assessments, and Gulf career discovery.',
    technologies: ['React', 'TypeScript', 'Node.js', 'REST APIs'],
    status: 'In Development',
    appSlug: 'skill-bridge',
    iconUrl: '/src/assets/images/icon_skill_bridge_1798652682181.jpg',
    highlights: [
      'Resume Builder and PDF export workflow',
      'Interview preparation, academy, and assessments',
      'Job opportunities including Gulf career pathways',
    ],
  },
  {
    slug: 'namma-ooru',
    title: 'Namma Ooru',
    category: 'Community & Local Services',
    description:
      'Early-stage bilingual local community and information platform focused on clear neighbourhood access. Completed modules are published transparently as verified.',
    technologies: ['Kotlin', 'Jetpack Compose', 'Android'],
    status: 'Coming Soon',
    appSlug: 'namma-ooru',
    iconUrl: '/src/assets/images/icon_namma_ooru_1798652683544.jpg',
    highlights: [
      'Tamil and English product foundation',
      'Scoped transparently to verified implemented modules',
    ],
  },
  {
    slug: 'vashiv-digital-ecosystem-platform',
    title: 'Vashiv Digital Ecosystem Website',
    category: 'Web Platform & App Distribution Portal',
    description:
      'This production-grade company platform uniting the Android app marketplace, official APK release centre, SHA-256 verification fields, legal documentation, and authenticated admin portal.',
    technologies: ['React', 'TypeScript', 'Express', 'REST APIs', 'PWA'],
    status: 'Internal Product',
    highlights: [
      'Honest dynamic release statuses with zero fabricated links',
      'Installable PWA with offline shell and dynamic sitemap',
      'Protected admin management portal for release publishing',
    ],
  },
];
