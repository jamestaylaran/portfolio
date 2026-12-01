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
      role: "Frontend Developer · Thesis / Capstone",
      link: "https://github.com/eduardodfran/sipat-ml",
      bullets: [
        "Contributed to a computer vision-based system for detecting and assessing road surface damage.",
        "Worked with object detection, GPS/GNSS data, and road-condition mapping.",
        "Helped develop the system workflows, documentation, and research methodology.",
        "Applied software development and problem-solving concepts to a real-world infrastructure monitoring problem.",
      ],
      tech: ["Computer Vision", "Object Detection", "GPS/GNSS"],
    },
    {
      name: "CourtReady",
      subtitle: "Court Search and Booking Web Application",
      role: "Academic Web Development Project",
      bullets: [
        "Developed a web-based interface for searching and booking sports courts.",
        "Implemented interactive search, location-based court selection, booking modals, and navigation.",
        "Built the application's interface and functionality with HTML, CSS, and JavaScript.",
      ],
      tech: ["HTML", "CSS", "JavaScript"],
    },
    {
      name: "Thrift Apparel",
      subtitle: "Full-Stack Thrift E-Commerce Platform",
      role: "Sole Full-Stack Developer",
      link: "https://github.com/jamestaylaran/thrift-apparel",
      bullets: [
        "Migrated a React + Express e-commerce platform from MySQL and self-managed JWT authentication to Supabase, consolidating PostgreSQL, authentication, file storage, and row-level security into a single managed backend.",
        "Developed a complete platform with shopping features, automated receipt emails, order management, and a comprehensive admin dashboard.",
        "Implemented end-to-end testing and continuous deployment through GitHub and Vercel.",
      ],
      tech: [
        "React",
        "Vite",
        "Express",
        "Supabase",
        "PostgreSQL",
        "Nodemailer",
        "Puppeteer",
        "Vercel",
      ],
    },
  ] satisfies ResumeProject[],

  certifications: [
    "Participation in System Fair (2026)",
    "freeCodeCamp — Responsive Web Design Certification",
  ],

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
