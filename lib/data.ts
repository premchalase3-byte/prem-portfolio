export const PROJECTS = [
  /* ── Featured (sticky-deck scrub) ────────────────────────────────── */
  {
    id: "digiadis",
    title: "DIGIADIS",
    subtitle: "Digital Signage Platform",
    description:
      "A multi-platform digital signage product at Saktiware Technology, spanning a Next.js web dashboard, Kotlin Multiplatform mobile applications with Jetpack Compose, Android TV players using Media3/ExoPlayer, and Raspberry Pi endpoints running Python. The backend uses PostgreSQL with Drizzle ORM, Redis for caching, MinIO for media storage, and Docker on DigitalOcean for deployment.",
    proofPoints: [
      "Contributed to web, mobile, Android TV and Raspberry Pi applications",
      "Worked across frontend and backend within the product team",
      "Part of a production digital signage ecosystem serving commercial clients",
    ],
    tech: "Next.js, React, PostgreSQL, Drizzle ORM, Redis, MinIO, Docker, DigitalOcean, Kotlin Multiplatform, Jetpack Compose, Media3/ExoPlayer, Raspberry Pi, Python",
    tags: ["Professional", "Full Stack", "Digital Signage"],
    github: "",
    links: [] as { label: string; href: string; demo?: boolean }[],
    images: [] as string[],
    imageAlts: [] as string[],
    metric: "Web · Mobile · Android TV · Raspberry Pi",
    note: "Professional work at Saktiware Technology",
  },
  {
    id: "pencil-sketches",
    title: "PREM'S Pencil Sketches",
    subtitle: "Art Portfolio & Business Platform",
    description:
      "A full-stack Next.js platform for showcasing hand-drawn artwork and managing customer orders. Built with MongoDB Atlas and Mongoose for data persistence, TypeScript throughout, Zod for validation and authentication for the admin interface. Includes an admin dashboard for artwork and order management alongside a public-facing portfolio gallery.",
    proofPoints: [
      "Full-stack Next.js application with MongoDB Atlas and Mongoose",
      "Admin dashboard for artwork and order management",
      "TypeScript codebase with Zod validation and authentication",
    ],
    tech: "Next.js, React, TypeScript, MongoDB Atlas, Mongoose, Zod, Tailwind CSS",
    tags: ["Full Stack", "Next.js", "MongoDB"],
    github: "",
    links: [] as { label: string; href: string; demo?: boolean }[],
    images: [] as string[],
    imageAlts: [] as string[],
    metric: "Next.js · MongoDB Atlas · TypeScript",
  },
  {
    id: "webforge",
    title: "WebForge",
    subtitle: "AI Website Builder",
    description:
      "An AI-powered website builder using Next.js, Convex for backend state, Groq for AI inference, Clerk for authentication and Sandpack for in-browser code previews. Users describe a site and the builder generates components and layouts with Tailwind CSS styling.",
    proofPoints: [
      "AI-driven component and layout generation via Groq",
      "In-browser code preview and editing with Sandpack",
      "Clerk authentication with Convex backend state",
    ],
    tech: "Next.js, React, Convex, Tailwind CSS, Groq, Clerk, Sandpack",
    tags: ["AI", "Next.js", "Convex"],
    github: "",
    links: [] as { label: string; href: string; demo?: boolean }[],
    images: [] as string[],
    imageAlts: [] as string[],
    metric: "Next.js · Convex · Groq · Sandpack",
  },
  /* ── Secondary (expandable rows) ─────────────────────────────────── */
  {
    id: "rankpilot",
    title: "RankPilot",
    subtitle: "Technical SEO Auditing Platform",
    description:
      "A technical SEO auditing platform built on Supabase with PostgreSQL. Features a web crawler that fetches pages and performs HTML analysis for SEO issues, authenticated user accounts, and an audit-history view to compare results over time.",
    proofPoints: [
      "Web crawler with HTML analysis for technical SEO issues",
      "Supabase authentication and PostgreSQL data storage",
      "Audit history for comparing results over time",
    ],
    tech: "Next.js, React, Supabase, PostgreSQL, Tailwind CSS",
    tags: ["SEO", "Supabase", "Full Stack"],
    github: "",
    links: [] as { label: string; href: string; demo?: boolean }[],
    images: [] as string[],
    imageAlts: [] as string[],
    metric: "Supabase · PostgreSQL · SEO Auditing",
  },
  {
    id: "ultimate-note",
    title: "The Ultimate Note",
    subtitle: "Cross-Platform Productivity App",
    description:
      "An inherited cross-platform productivity application combining task management, planning, notes, journaling and AI-assisted functionality. Built with Kotlin Multiplatform and Compose Multiplatform for Android, with SwiftUI hosting for iOS. Uses Firebase for auth, Firestore, storage and crashlytics, with Groq and Gemini for AI features. My involvement covered repository onboarding, development environment setup, JDK 17 and Gradle configuration, Android SDK setup, Firebase and AI integration investigation, and historical Android debug-build validation.",
    proofPoints: [
      "Repository onboarding and development environment configuration",
      "JDK 17, Gradle, Android SDK and Firebase setup",
      "AI integration investigation (Groq, Gemini) and debug-build validation",
    ],
    tech: "Kotlin, Kotlin Multiplatform, Compose Multiplatform, Jetpack Compose, SwiftUI, Firebase, Cloud Firestore, Groq, Gemini, Ktor, Koin, Gradle",
    tags: ["Mobile", "Kotlin", "Firebase"],
    github: "",
    links: [] as { label: string; href: string; demo?: boolean }[],
    images: [] as string[],
    imageAlts: [] as string[],
    metric: "Kotlin Multiplatform · Firebase · AI",
    note: "Also known as Connecting Dots",
  },
  {
    id: "coinflow",
    title: "CoinFlow",
    subtitle: "Personal Finance Tracker",
    description:
      "A MERN-stack personal finance tracker for managing income, expenses and budgets with visual breakdowns. Displays spending trends through charts and provides rule-based financial insights. Built with a clean, mobile-first interface focused on daily usability.",
    proofPoints: [
      "MERN-stack architecture (MongoDB, Express, React, Node.js)",
      "Spending-trend charts and rule-based financial insights",
      "Mobile-first design for daily usability",
    ],
    tech: "React, Node.js, Express.js, MongoDB, Tailwind CSS",
    tags: ["Finance", "Full Stack", "MERN"],
    github: "",
    links: [] as { label: string; href: string; demo?: boolean }[],
    images: [] as string[],
    imageAlts: [] as string[],
    metric: "React · Express · MongoDB",
  },
] as const;

export const FEATURED_PROJECTS = PROJECTS.slice(0, 3);
export const SECONDARY_PROJECTS = PROJECTS.slice(3);


export const BUILDING = [
  {
    id: "building-rankpilot",
    status: "Building",
    title: "RankPilot — Technical SEO Auditing",
    description:
      "A technical SEO auditing platform using Supabase and PostgreSQL, with a web crawler, HTML analysis and audit-history tracking.",
    tags: ["Supabase", "SEO", "Full Stack"],
    steps: ["PLAN", "BUILD", "TEST", "ITERATE", "SHIP"],
  },
  {
    id: "building-ultimate-note",
    status: "Building",
    title: "The Ultimate Note — Productivity App",
    description:
      "Cross-platform productivity application with task management, planning, notes, journaling and AI-assisted features built on Kotlin Multiplatform.",
    tags: ["Kotlin", "Firebase", "Mobile"],
    steps: ["PLAN", "BUILD", "TEST", "ITERATE", "SHIP"],
  },
] as const;

export type BuildingItem = (typeof BUILDING)[number];
