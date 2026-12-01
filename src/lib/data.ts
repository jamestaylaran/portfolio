import { ensureSchema } from "./db";
import { isDatabaseConfigured, sql } from "./sql";
import type { Achievement, Activity, Profile, Role } from "./types";

// All reads run at request time against Postgres. ensureSchema() creates the
// tables and seeds placeholder content on first run.
//
// When no database is connected yet, these return inert placeholder values
// instead of throwing, so pages never crash. The layouts show setup
// instructions in that situation.

const PLACEHOLDER_PROFILE: Profile = {
  id: 1,
  name: "",
  headline: "",
  tagline: "",
  bio: "",
  location: "",
  email: "",
  phone: "",
  website: "",
  resume_url: "",
  avatar_text: "",
  accent: "#6366f1",
  social_github: "",
  social_linkedin: "",
  social_twitter: "",
  social_facebook: "",
  skills: "",
};

export async function getProfile(): Promise<Profile> {
  if (!isDatabaseConfigured()) return PLACEHOLDER_PROFILE;
  await ensureSchema();
  const rows = await sql`SELECT * FROM profile WHERE id = 1`;
  return (rows[0] as unknown as Profile) ?? PLACEHOLDER_PROFILE;
}

export async function getAchievements(): Promise<Achievement[]> {
  if (!isDatabaseConfigured()) return [];
  await ensureSchema();
  const rows =
    await sql`SELECT * FROM achievements ORDER BY sort_order ASC, date DESC`;
  return rows as unknown as Achievement[];
}

export async function getRoles(): Promise<Role[]> {
  if (!isDatabaseConfigured()) return [];
  await ensureSchema();
  const rows =
    await sql`SELECT * FROM roles ORDER BY sort_order ASC, start_date DESC`;
  return rows as unknown as Role[];
}

export async function getActivities(): Promise<Activity[]> {
  if (!isDatabaseConfigured()) return [];
  await ensureSchema();
  const rows =
    await sql`SELECT * FROM activities ORDER BY sort_order ASC, date DESC`;
  return rows as unknown as Activity[];
}

// Projects that ship with the site itself, pinned to the front of the gallery.
// They live in code rather than the database so they are always present, even
// on a fresh database, and cannot be deleted from the owner dashboard.
export const FEATURED_PROJECTS: Activity[] = [
  {
    id: -2,
    title: "Sipat — Road Hazard Intelligence",
    description:
      "Our thesis project: a road-hazard intelligence platform that turns ride footage into a live map of road anomalies, severity analytics, and civic hazard awareness. I was the front-end developer, building the dashboard in Next.js and Tailwind CSS.",
    activity_type: "Project",
    date: "2026",
    link: "https://sipat-web.vercel.app/dashboard",
    sort_order: -2,
    created_at: "",
  },
  {
    id: -1,
    title: "This Portfolio",
    description:
      "The site you're on — a dark, motion-forward portfolio with a hanging ID badge, a Postgres-backed owner dashboard, and an editorial project carousel. Built with Next.js, TypeScript, and Tailwind CSS, deployed on Vercel.",
    activity_type: "Project",
    date: "2026",
    link: "https://portfolio-ryota23.vercel.app",
    sort_order: -1,
    created_at: "",
  },
  {
    id: -3,
    title: "Stellar Interceptor",
    description:
      "The arcade mini-game built into my portfolio: a wave-based space shooter with enemy drones and capital ships, themed from real astronomical data — NASA exoplanets, JPL asteroids, and Messier deep-sky objects. Built in React and TypeScript on Next.js with a canvas game loop.",
    activity_type: "Project",
    date: "2026",
    link: "https://portfolio-xi-tawny-v1l24yiaz3.vercel.app/arcade",
    sort_order: -3,
    created_at: "",
  },
];

export async function getSkills(): Promise<string[]> {
  const profile = await getProfile();
  return profile.skills
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
