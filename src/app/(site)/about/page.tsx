import ScrollReveal from "@/components/ScrollReveal";
import { RESUME } from "@/lib/resume";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-20 relative z-10">
      <ScrollReveal className="reveal animate-slide-up">
        <h1 className="text-3xl font-bold tracking-tight section-head reveal-line">
          About me
        </h1>
        <p className="mt-2 text-muted">{RESUME.headline}</p>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          {RESUME.location}
        </p>
      </ScrollReveal>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-3 relative z-10">
        <div className="space-y-10 lg:col-span-2">
          <ScrollReveal className="reveal">
            <h2 className="text-lg font-semibold section-head reveal-line">
              Biography
            </h2>
            <p className="mt-4 leading-relaxed text-muted">
              {RESUME.summary}
            </p>
          </ScrollReveal>

          <ScrollReveal className="reveal">
            <h2 className="text-lg font-semibold section-head reveal-line">
              Education
            </h2>
            <div className="mt-4 rounded-2xl border border-border bg-surface p-5 card-lift">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted">
                {RESUME.education.period}
              </p>
              <h3 className="mt-2 text-base font-semibold text-white">
                {RESUME.education.degree}
              </h3>
              <p className="mt-1 text-sm text-muted">
                {RESUME.education.school} · {RESUME.education.place}
              </p>
            </div>
          </ScrollReveal>

          <ScrollReveal className="reveal">
            <h2 className="text-lg font-semibold section-head reveal-line">
              Projects
            </h2>
            <div className="mt-4 space-y-4">
              {RESUME.projects.map((project) => (
                <article
                  key={project.name}
                  className="rounded-2xl border border-border bg-surface p-5 card-lift"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold text-white">
                      {project.name}
                    </h3>
                    {project.role && (
                      <span className="text-[11px] uppercase tracking-[0.18em] text-muted">
                        {project.role}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted">{project.subtitle}</p>

                  <ul className="mt-4 space-y-2">
                    {project.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="flex gap-2.5 text-sm leading-relaxed text-muted"
                      >
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {project.tech.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-border bg-white/5 px-2 py-0.5 text-[11px] text-muted"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {project.link && (
                    <a
                      href={project.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.14em] text-accent transition hover:text-white"
                    >
                      View project <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </article>
              ))}
            </div>
          </ScrollReveal>
        </div>

        <ScrollReveal className="aside reveal" delay={150}>
          <aside>
            <h2 className="text-lg font-semibold section-head reveal-line">
              Skills
            </h2>
            <div className="mt-4 space-y-5">
              {RESUME.skillGroups.map((group) => (
                <div key={group.label}>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-muted">
                    {group.label}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {group.items.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-border bg-surface px-3 py-1 text-sm text-muted card-lift"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <h2 className="mt-8 text-lg font-semibold section-head reveal-line">
              Details
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-muted">Location</dt>
                <dd>{RESUME.location}</dd>
              </div>
              <div>
                <dt className="text-muted">Age</dt>
                <dd>{RESUME.age} years old</dd>
              </div>
              <div>
                <dt className="text-muted">Birthday</dt>
                <dd>{RESUME.birthday}</dd>
              </div>
              <div>
                <dt className="text-muted">Email</dt>
                <dd>
                  <a
                    href={`mailto:${RESUME.email}`}
                    className="transition hover:text-white"
                  >
                    {RESUME.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-muted">Phone</dt>
                <dd>
                  <a
                    href={`tel:${RESUME.phone.replace(/\s/g, "")}`}
                    className="transition hover:text-white"
                  >
                    {RESUME.phone}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-muted">GitHub</dt>
                <dd>
                  <a
                    href={RESUME.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition hover:text-white"
                  >
                    github.com/jamestaylaran
                  </a>
                </dd>
              </div>
            </dl>

            <div className="mt-5">
              <a
                href={RESUME.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:border-accent hover:text-accent"
              >
                Download résumé <span aria-hidden="true">↗</span>
              </a>
            </div>

            <h2 className="mt-8 text-lg font-semibold section-head reveal-line">
              Leadership
            </h2>
            <div className="mt-4 rounded-2xl border border-border bg-surface p-4">
              {RESUME.leadership.map((role) => (
                <div key={role.organization}>
                  <p className="text-sm font-semibold text-white">
                    {role.position}
                  </p>
                  <p className="text-sm text-muted">{role.organization}</p>
                </div>
              ))}
            </div>

            <h2 className="mt-8 text-lg font-semibold section-head reveal-line">
              Certifications
            </h2>
            <ul className="mt-4 space-y-2">
              {RESUME.certifications.map((cert) => (
                <li
                  key={cert}
                  className="flex gap-2.5 text-sm leading-relaxed text-muted"
                >
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                  <span>{cert}</span>
                </li>
              ))}
            </ul>

            <h2 className="mt-8 text-lg font-semibold section-head reveal-line">
              Career interests
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {RESUME.interests.map((interest) => (
                <span
                  key={interest}
                  className="rounded-full border border-border bg-white/5 px-3 py-1 text-xs text-muted"
                >
                  {interest}
                </span>
              ))}
            </div>
          </aside>
        </ScrollReveal>
      </div>
    </div>
  );
}
