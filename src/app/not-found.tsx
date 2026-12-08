import Link from 'next/link';
import { AlertTriangle, Home } from 'lucide-react';
import { LOCALE_META, SITE_NAME, SUPPORTED_LOCALES } from '@/lib/site-config';

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-16 text-center dark:bg-slate-950">
      <div className="mx-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
          404 · {SITE_NAME}
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          Page Not Found / 페이지를 찾을 수 없습니다
        </h1>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Choose your language below to return to AIFitCheck:
        </p>
        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {SUPPORTED_LOCALES.map((loc) => (
            <Link
              key={loc}
              href={`/${loc}/`}
              dir={LOCALE_META[loc].dir}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{LOCALE_META[loc].nativeLabel}</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
