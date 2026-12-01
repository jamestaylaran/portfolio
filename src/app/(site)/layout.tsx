import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/data";
import { isDatabaseConfigured } from "@/lib/db";
import DatabaseNotice from "@/components/DatabaseNotice";
import LiveBackground from "@/components/LiveBackground";
import SiteNav from "@/components/SiteNav";
import { RESUME } from "@/lib/resume";
import type { ReactNode } from "react";

// Render at request time so edits from the dashboard appear immediately and the
// build never needs database access.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "James Aldrine Taylaran — Computer Science Student",
  description:
    "Portfolio of James Aldrine Taylaran, a computer science student seeking a software engineering internship — achievements, leadership, and experience.",
};

function SocialLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: ReactNode;
}) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      {...(external
        ? { target: "_blank", rel: "noopener noreferrer" }
        : {})}
      aria-label={label}
      className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-medium text-muted transition hover:border-accent hover:text-white"
    >
      {children}
    </a>
  );
}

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
        <div className="mx-auto max-w-5xl px-6 py-10">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-white">
                {profile.name}
              </p>
              <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted">
                {RESUME.headline}
              </p>

              <dl className="mt-5 space-y-2 text-sm">
                <div className="flex items-baseline gap-3">
                  <dt className="w-12 shrink-0 text-[11px] uppercase tracking-[0.18em] text-muted">
                    Email
                  </dt>
                  <dd>
                    <a
                      href={`mailto:${RESUME.email}`}
                      className="break-all transition hover:text-white"
                    >
                      {RESUME.email}
                    </a>
                  </dd>
                </div>
                <div className="flex items-baseline gap-3">
                  <dt className="w-12 shrink-0 text-[11px] uppercase tracking-[0.18em] text-muted">
                    Phone
                  </dt>
                  <dd>
                    <a
                      href={`tel:${RESUME.phone.replace(/\s/g, "")}`}
                      className="transition hover:text-white"
                    >
                      {RESUME.phone}
                    </a>
                  </dd>
                </div>
              </dl>
            </div>

            <div className="sm:text-right">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted">
                Connect
              </p>
              <div className="mt-3 flex flex-wrap gap-2 sm:justify-end">
                <SocialLink href={RESUME.facebook} label="Facebook">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.2c0-.9.3-1.5 1.6-1.5H17V5.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4V11H8v3h2.6v8h2.9Z" />
                  </svg>
                  Facebook
                </SocialLink>

                <SocialLink href={RESUME.instagram} label="Instagram">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
                  </svg>
                  Instagram
                </SocialLink>

                <SocialLink href={`mailto:${RESUME.email}`} label="Gmail">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3.5 6.5 8.5 6 8.5-6" />
                  </svg>
                  Gmail
                </SocialLink>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-border pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {year} {profile.name}. All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              <a
                href={RESUME.github}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground"
              >
                GitHub
              </a>
              <Link href="/admin" className="hover:text-foreground">
                Owner
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
