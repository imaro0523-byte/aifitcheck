'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Globe, Menu, ShieldCheck, X } from 'lucide-react';
import type { Locale } from '@/types/schema';
import {
  LOCALE_META,
  SITE_NAME,
  stripLocalePrefix,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { saveUserPreferredLocale } from '@/lib/geo-locale';
import { ThemeToggle } from '@/components/ThemeToggle';

export interface HeaderNavLabels {
  compare: string;
  home: string;
  rankings: string;
  roi: string;
  trends: string;
  news: string;
  cloudAi: string;
  guides: string;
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
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const mobileSwipeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (
        langDropdownRef.current &&
        !langDropdownRef.current.contains(e.target as Node)
      ) {
        setLangMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const restPath = stripLocalePrefix(pathname);
  const buildLocaleHref = (target: Locale) =>
    `/${target}${restPath === '/' ? '/' : restPath}`;

  const navItems = [
    { href: `/${locale}/`, label: labels.home },
    { href: `/${locale}/mac/`, label: labels.compare },
    { href: `/${locale}/rankings/`, label: labels.rankings },
    { href: `/${locale}/roi/`, label: labels.roi },
    { href: `/${locale}/trends/`, label: labels.trends },
    { href: `/${locale}/news/`, label: labels.news },
    { href: `/${locale}/cloud-ai/`, label: labels.cloudAi },
    { href: `/${locale}/guides/`, label: labels.guides },
  ];

  const mobileNavItems = [
    ...navItems,
    { href: `/${locale}/about/`, label: labels.about },
  ];

  const isActive = (href: string) => {
    const normalizedPath = pathname.endsWith('/') ? pathname : `${pathname}/`;
    if (href === `/${locale}/`) return normalizedPath === href;
    if (href === `/${locale}/mac/`) return /^\/(mac|rtx|laptop|iphone|galaxy|android|shorts)\//.test(restPath);
    return normalizedPath.startsWith(href);
  };

  useEffect(() => {
    const container = mobileSwipeRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>('[data-active="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href={`/${locale}/`}
          className="flex shrink-0 items-center gap-2 font-bold tracking-tight text-slate-900 dark:text-white"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg">{SITE_NAME}</span>
        </Link>

        <nav aria-label="Primary" className="hidden min-w-0 items-center gap-0.5 overflow-x-auto lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-lg px-1.5 py-2 text-[13px] font-semibold transition ${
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
          {/* 15-Locale Compact Dropdown Switcher */}
          <div ref={langDropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((prev) => !prev)}
              aria-expanded={langMenuOpen}
              aria-haspopup="menu"
              data-testid="lang-switcher-btn"
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span className="uppercase">{locale}</span>
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                · {LOCALE_META[locale].nativeLabel}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            </button>

            {langMenuOpen && (
              <div
                role="menu"
                data-testid="lang-switcher-menu"
                className="absolute end-0 mt-2 max-h-[75vh] w-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="grid grid-cols-2 gap-1">
                  {SUPPORTED_LOCALES.map((loc) => (
                    <Link
                      key={loc}
                      href={buildLocaleHref(loc)}
                      role="menuitem"
                      dir={LOCALE_META[loc].dir}
                      onClick={() => {
                        saveUserPreferredLocale(loc);
                        setLangMenuOpen(false);
                      }}
                      className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
                        loc === locale
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{LOCALE_META[loc].nativeLabel}</span>
                      <span
                        className={`ms-1 text-[10px] uppercase ${
                          loc === locale ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        {loc}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <ThemeToggle darkLabel={labels.darkMode} lightLabel={labels.lightMode} />

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? labels.closeMenu : labels.openMenu}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Horizontal Swipeable Navigation Strip */}
      <div className="relative border-t border-slate-200/70 bg-white/95 lg:hidden dark:border-slate-800/80 dark:bg-slate-950/95">
        <nav
          ref={mobileSwipeRef}
          aria-label="Mobile Quick Navigation"
          className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-3 py-2 scroll-smooth touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-active={active ? 'true' : 'false'}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <span className="w-4 shrink-0" aria-hidden="true" />
        </nav>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 end-0 w-7 bg-gradient-to-l from-white via-white/75 to-transparent dark:from-slate-950 dark:via-slate-950/75"
        />
      </div>

      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-slate-800 dark:bg-slate-950">
          <nav className="flex flex-col gap-1">
            {mobileNavItems.map((item) => (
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
          <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-slate-200 pt-3 dark:border-slate-800">
            {SUPPORTED_LOCALES.map((loc) => (
              <Link
                key={loc}
                href={buildLocaleHref(loc)}
                dir={LOCALE_META[loc].dir}
                onClick={() => {
                  saveUserPreferredLocale(loc);
                  setMenuOpen(false);
                }}
                className={`rounded-md px-2.5 py-1.5 text-center text-xs font-semibold ${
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
