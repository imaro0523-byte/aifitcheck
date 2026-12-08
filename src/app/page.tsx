import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { LOCALE_META, SITE_NAME, SUPPORTED_LOCALES } from '@/lib/site-config';
import { RootRedirect } from '@/components/RootRedirect';

export default function RootEntryPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-16 text-center">
      <RootRedirect target="en" />
      <div className="mx-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
          {SITE_NAME}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Detecting your region &amp; preferred language locally… Or choose your language below:
        </p>
        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {SUPPORTED_LOCALES.map((loc) => (
            <Link
              key={loc}
              href={`/${loc}/`}
              dir={LOCALE_META[loc].dir}
              className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:text-slate-200 dark:hover:border-blue-400 dark:hover:bg-blue-950/50 dark:hover:text-blue-300"
            >
              <span className="block">{LOCALE_META[loc].nativeLabel}</span>
              <span className="mt-0.5 block text-[10px] font-medium text-slate-400">
                {LOCALE_META[loc].regionHint}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
