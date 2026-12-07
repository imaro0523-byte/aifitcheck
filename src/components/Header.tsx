'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Globe, Menu, ShieldCheck, X } from 'lucide-react';
import type { Locale } from '@/types/schema';
import { LOCALE_META, SITE_NAME, SUPPORTED_LOCALES } from '@/lib/site-config';
import { ThemeToggle } from '@/components/ThemeToggle';

export interface HeaderNavLabels {
  home: string;
  cloudAi: string;
  about: string;
  privacy: string;
  darkMode: string;
  lightMode: string;
  openMenu: string;
  closeMenu: string;
}

interface HeaderProps {
  locale: Locale;
  labels: HeaderNavLabels;
}

export function Header({ locale, labels }: HeaderProps) {
  const pathname = usePathname() || `/${locale}/`;
  const [menuOpen, setMenuOpen] = useState(false);

  const restPath = pathname.replace(/^\/(en|ko|ja|es)(\/|$)/, '/');
  const buildLocaleHref = (target: Locale) =>
    `/${target}${restPath === '/' ? '/' : restPath}`;

  const navItems = [
    { href: `/${locale}/`, label: labels.home },
    { href: `/${locale}/cloud-ai/`, label: labels.cloudAi },
    { href: `/${locale}/about/`, label: labels.about },
    { href: `/${locale}/privacy/`, label: labels.privacy },
  ];

  const isActive = (href: string) => {
    const normalizedPath = pathname.endsWith('/') ? pathname : `${pathname}/`;
    return normalizedPath === href;
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href={`/${locale}/`}
          className="flex items-center gap-2 font-bold tracking-tight text-slate-900 dark:text-white"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg">{SITE_NAME}</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive(item.href)
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div
            className="hidden items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 sm:flex dark:border-slate-700 dark:bg-slate-900"
            aria-label="Language switcher"
          >
            <Globe className="mx-1.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {SUPPORTED_LOCALES.map((loc) => (
              <Link
                key={loc}
                href={buildLocaleHref(loc)}
                aria-label={LOCALE_META[loc].nativeLabel}
                className={`rounded-md px-2 py-1 text-xs font-semibold uppercase transition ${
                  loc === locale
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {loc}
              </Link>
            ))}
          </div>

          <ThemeToggle darkLabel={labels.darkMode} lightLabel={labels.lightMode} />

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? labels.closeMenu : labels.openMenu}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 md:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden dark:border-slate-800 dark:bg-slate-950">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive(item.href)
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-3 dark:border-slate-800">
            {SUPPORTED_LOCALES.map((loc) => (
              <Link
                key={loc}
                href={buildLocaleHref(loc)}
                onClick={() => setMenuOpen(false)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  loc === locale
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {LOCALE_META[loc].nativeLabel}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
