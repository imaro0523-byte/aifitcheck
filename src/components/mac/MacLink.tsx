import Link from 'next/link';
import { ArrowUpRight, Laptop } from 'lucide-react';
import type { Locale } from '@/types/schema';
import { macCopy } from '@/lib/mac-copy';

export function MacLink({ lang, slug }: { lang: Locale; slug?: string }) {
  return (
    <Link href={`/${lang}/mac/${slug ? `?mac=${slug}` : ''}`}
      className="flex items-center gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-blue-950 transition hover:border-blue-500 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-100">
      <Laptop className="size-7 shrink-0" />
      <div className="flex-1">
        <strong className="block">{macCopy(lang).title}</strong>
        <span className="text-xs" dir="ltr">Mac mini · Mac Studio · MacBook Air / Pro</span>
      </div>
      <ArrowUpRight className="size-5 shrink-0" />
    </Link>
  );
}
