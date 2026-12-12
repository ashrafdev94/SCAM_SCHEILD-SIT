import Link from "next/link";

import { Brand } from "@/components/brand";

const columns = [
  {
    title: "Product",
    links: [
      { href: "/#features", label: "Message scanner" },
      { href: "/#features", label: "Voice scanner" },
      { href: "/#features", label: "URL scanner" },
      { href: "/how-it-works", label: "How it works" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/#technology", label: "Technology" },
      { href: "/#privacy", label: "Privacy" },
      { href: "/#contact", label: "Contact" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "https://cybercrime.gov.in/", label: "Report cyber fraud (India)" },
      { href: "tel:1930", label: "National helpline 1930" },
      { href: "/login", label: "Sign in" },
      { href: "/register", label: "Create account" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-ink-950/60">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="space-y-4">
          <Brand />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            Intelligence that protects. Security that empowers. Verify messages, calls and links
            before you act.
          </p>
          <p className="text-xs text-muted-foreground/80">
            ScamShield AI provides risk assessments. It cannot guarantee that every scam is detected.
          </p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground/80">
              {column.title}
            </h3>
            <ul className="space-y-2.5">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border/60">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ScamShield AI. Built for safer digital banking.</p>
          <p>
            Report fraud in India:{" "}
            <a href="https://cybercrime.gov.in/" className="text-electric hover:underline" target="_blank" rel="noreferrer">
              cybercrime.gov.in
            </a>{" "}
            · Helpline 1930
          </p>
        </div>
      </div>
    </footer>
  );
}
