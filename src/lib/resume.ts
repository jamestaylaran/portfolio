// Resume content for the About page.
//
// Kept in code rather than the database so it stays accurate even when the
// owner dashboard is unavailable, and so the page reads identically on every
// deploy. Update this file when the resume changes.

export type ResumeProject = {
  name: string;
  subtitle: string;
  role?: string;
  link?: string;
  bullets: string[];
  tech: string[];
};

export const RESUME = {
  name: "James Aldrine I. Taylaran",
  headline: "Computer Science Student · Front-End & Full-Stack Developer",
  location: "Taguig City, Metro Manila, Philippines",
  age: 22,
  birthday: "December 20, 2003",
  email: "jamestaylaran03@gmail.com",
  phone: "0909 599 5540",
  github: "https://github.com/jamestaylaran",
  facebook: "https://web.facebook.com/jamesaldrine.taylaran",
  instagram: "https://www.instagram.com/jamestylrn_",
  resumeUrl: "/resume.pdf",

  summary:
    "I'm a Computer Science student at Taguig City University who likes building interfaces that are clear, responsive, and easy to use. My work spans front-end development with HTML, CSS, and JavaScript, and full-stack projects with React, Express, and Supabase. My thesis, SIPAT, applies computer vision and GPS data to detect and map road surface damage. Outside of coursework, I served as Treasurer of BEST-CS.",

  education: {
    degree: "Bachelor of Science in Computer Science",
    school: "Taguig City University",
    place: "Taguig City, Philippines",
    period: "2023 — Present",
  },

  skillGroups: [
    { label: "Programming", items: ["C#", "Java", "JavaScript"] },
    {
      label: "Web development",
      items: ["HTML", "CSS", "JavaScript", "Responsive Web Design"],
    },
    { label: "Database", items: ["MySQL", "Supabase"] },
    { label: "Tools", items: ["Visual Studio", "Git & GitHub", "Microsoft Office"] },
  ],

  projects: [
    {
      name: "SIPAT",
      subtitle: "Spatial Infrastructure and Pavement Assessment Technology",
      role: "Thesis / Capstone Project",
      link: "https://sipat-web.vercel.app/dashboard",
      bullets: [
        "Contributed to a computer vision-based system for detecting and assessing road surface damage.",
        "Worked with object detection, GPS/GNSS data, and road-condition mapping.",
        "Helped develop the system workflows, documentation, and research methodology.",
      ],
      tech: ["Computer Vision", "Object Detection", "GPS/GNSS"],
    },
    {
      name: "CourtReady",
      subtitle: "Court Search and Booking Web Application",
      role: "Academic Web Development Project",
      bullets: [
        "Built a web interface for searching and booking sports courts.",
        "Implemented interactive search, location-based court selection, booking modals, and navigation.",
        "Focused on usability, responsive design, and straightforward user interaction.",
      ],
      tech: ["HTML", "CSS", "JavaScript"],
    },
    {
      name: "Thrift Apparel",
      subtitle: "Full-Stack Thrift E-Commerce Platform",
      role: "Sole Full-Stack Developer",
      link: "https://github.com/jamestaylaran/thrift-apparel",
      bullets: [
        "Migrated a React + Express store from MySQL and self-managed JWT auth to Supabase, consolidating Postgres, auth, storage, and row-level security into one managed backend.",
        "Engineered checkout as a Postgres SECURITY DEFINER stored procedure that validates stock and decrements inventory in a single transaction, preventing overselling under concurrent orders.",
        "Enforced defense-in-depth with RLS and zero browser-facing database policies — every query flows through 26 REST endpoints on an Express API layer, with admin routes behind role-based middleware.",
        "Delivered the full storefront and an admin dashboard for products, inventory, orders, and customers, validated with a headless-Chrome E2E suite and continuous Vercel deploys.",
      ],
      tech: [
        "React",
        "Vite",
        "Express",
        "Supabase",
        "PostgreSQL",
        "Puppeteer",
        "Vercel",
      ],
    },
  ] satisfies ResumeProject[],

  leadership: [
    { organization: "BEST-CS", position: "Treasurer" },
  ],

  interests: [
    "Software Development",
    "Web Development",
    "Database Management",
    "IT Support",
  ],
};
