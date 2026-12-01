import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/data";
import { isDatabaseConfigured } from "@/lib/db";
import DatabaseNotice from "@/components/DatabaseNotice";
import LiveBackground from "@/components/LiveBackground";
import SiteNav from "@/components/SiteNav";
import type { ReactNode } from "react";

// Render at request time so edits from the dashboard appear immediately and the
// build never needs database access.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "James Aldrine Taylaran — Computer Science Student",
  description:
    "Portfolio of James Aldrine Taylaran, a computer science student seeking a software engineering internship — achievements, leadership, and experience.",
};

// Seed placeholders ("...", "#") shouldn't render as broken links.
const real = (v: string) => (v && v !== "..." && v !== "#" ? v : "");

export default async function SiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  // No database connected yet: show setup instructions instead of a 500.
  if (!isDatabaseConfigured()) {
    return <DatabaseNotice />;
  }

  const profile = await getProfile();
  const year = new Date().getFullYear();

  return (
    <div className="flex flex-col min-h-screen">
      <LiveBackground />

      <header className="site-header sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur">
        <SiteNav
          avatarText={profile.avatar_text}
          accent={profile.accent}
          name={profile.name}
        />
      </header>

      <main className="relative z-10 flex-1">{children}</main>

      <footer className="relative z-10 border-t border-border">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-6 py-6 text-sm text-muted sm:flex-row">
          <p>
            © {year} {profile.name}. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            {real(profile.social_github) && (
              <a
                href={profile.social_github}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground"
              >
                GitHub
              </a>
            )}
            {real(profile.social_linkedin) && (
              <a
                href={profile.social_linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground"
              >
                LinkedIn
              </a>
            )}
            <Link href="/admin" className="hover:text-foreground">
              Owner
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
