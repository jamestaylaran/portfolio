import type { ReactNode } from "react";

// The Arcade lives outside the (site) group on purpose: the Stellar game page
// renders its own header and footer, so it doesn't use SiteNav or the shared
// portfolio footer.
export default function ArcadeLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-screen flex-col">{children}</div>;
}
