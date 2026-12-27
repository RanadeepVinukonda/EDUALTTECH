"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Menu from "@mui/icons-material/Menu";
import Close from "@mui/icons-material/Close";
import ExpandMore from "@mui/icons-material/ExpandMore";
import { cn } from "@/lib/cn";
import { useAuth } from "@/components/app/AuthProvider";
import BrandLogo from "@/components/brand/BrandLogo";
import ResourcesCategoryMenu, { useResourceTopics } from "@/components/layout/ResourcesCategoryMenu";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/courses", label: "Courses" },
  { href: "/resources", label: "Resources" },
  { href: "/about", label: "About" },
];

export default function PublicHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [resourcesMobileOpen, setResourcesMobileOpen] = useState(false);
  const { user } = useAuth();
  const topics = useResourceTopics();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => {
    setResourcesMobileOpen(false);
    setOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-ink-600/60 bg-ink-950/[0.98] text-paper">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2" aria-label="Edu Alt Tech home">
          <BrandLogo onDark withWordmark wordmarkClassName="text-sm sm:text-base" />
        </Link>

        <nav aria-label="Primary" className="ml-auto hidden items-center gap-1 lg:flex">
          {NAV.map((item) =>
            item.href === "/resources" ? (
              <ResourcesCategoryMenu
                key={item.href}
                align="left"
                active={isActive(item.href)}
                triggerClassName={cn(
                  "inline-flex min-h-10 items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300",
                  isActive(item.href)
                    ? "bg-ink-800/90 text-brand-300"
                    : "text-ink-200 hover:bg-ink-800/60 hover:text-paper",
                )}
              />
            ) : (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300",
                  isActive(item.href)
                    ? "bg-ink-800/90 text-brand-300"
                    : "text-ink-200 hover:bg-ink-800/60 hover:text-paper",
                )}
              >
                {item.label}
              </Link>
            ),
          )}
          <span className="mx-1.5 h-5 w-px bg-ink-600/60" aria-hidden />
          {user ? (
            <Link
              href={user.role === "ADMIN" ? "/dashboard/admin" : "/dashboard"}
              className="rounded-lg bg-brand-700 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-brand-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 sm:text-sm"
            >
              Sign In
            </Link>
          )}
        </nav>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-200 transition-colors hover:bg-ink-800/70 hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 lg:hidden"
        >
          {open ? <Close fontSize="small" /> : <Menu fontSize="small" />}
        </button>
      </div>

      <div
        id="mobile-nav"
        hidden={!open}
        className="border-t border-ink-600/50 bg-ink-950 text-paper lg:hidden"
      >
        <nav aria-label="Mobile" className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          <ul className="flex flex-col gap-1">
            {NAV.map((item) =>
              item.href === "/resources" ? (
                <li key={item.href}>
                  <button
                    type="button"
                    onClick={() => setResourcesMobileOpen((value) => !value)}
                    aria-expanded={resourcesMobileOpen}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300",
                      isActive(item.href)
                        ? "bg-ink-800 text-brand-300"
                        : "text-ink-200 hover:bg-ink-800/60 hover:text-paper",
                    )}
                  >
                    {item.label}
                    <ExpandMore
                      fontSize="small"
                      aria-hidden
                      className={cn("transition-transform", resourcesMobileOpen && "rotate-180")}
                    />
                  </button>
                  {resourcesMobileOpen && (
                    <div className="mb-1 ml-3 space-y-0.5 border-l-2 border-brand-500 py-1 pl-3">
                      {topics.length > 0 ? (
                        topics.map((topic) => (
                          <Link
                            key={topic.slug}
                            href={`/resources#${topic.slug}`}
                            onClick={() => setOpen(false)}
                            className="block rounded-md px-3 py-2 text-sm font-medium text-ink-200 transition-colors hover:bg-ink-800/60 hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                          >
                            {topic.name}
                          </Link>
                        ))
                      ) : (
                        <p className="px-3 py-2 text-xs text-ink-300">No tutorials yet.</p>
                      )}
                      <Link
                        href="/resources"
                        onClick={() => setOpen(false)}
                        className="block rounded-md border-t border-ink-600/50 px-3 py-2 text-sm font-semibold text-brand-300 transition-colors hover:bg-ink-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                      >
                        All Tutorials
                      </Link>
                    </div>
                  )}
                </li>
              ) : (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn(
                      "block min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300",
                      isActive(item.href)
                        ? "bg-ink-800 text-brand-300"
                        : "text-ink-200 hover:bg-ink-800/60 hover:text-paper",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
          <div className="mt-3 flex flex-col gap-2 border-t border-ink-600/50 pt-3">
            {user ? (
              <Link
                href={user.role === "ADMIN" ? "/dashboard/admin" : "/dashboard"}
                onClick={() => setOpen(false)}
                className="rounded-lg bg-brand-700 px-3 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand-700 text-sm font-semibold text-white transition-colors hover:bg-brand-800"
              >
                Sign In
              </Link>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
