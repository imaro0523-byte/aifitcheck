import Link from 'next/link';
import { ArrowUpRight, Cpu, Laptop, Monitor, Smartphone } from 'lucide-react';
import type { DeviceSpec, Locale } from '@/types/schema';
import { compareCopy, families, familyOf } from '@/lib/compare';

const icons = { mac:Monitor, rtx:Cpu, laptop:Laptop, iphone:Smartphone, galaxy:Smartphone };

export function CompareLinks({ lang, device }: { lang: Locale; device?: DeviceSpec }) {
  const copy = compareCopy(lang);
  const family = device && familyOf(device);
  if (device && !family) return null;
  return (
    <nav aria-label={copy.title} className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-blue-950 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-100">
      <strong>{copy.title}</strong>
      <div className="mt-3 flex flex-wrap gap-2">
        {families.filter(f => !family || f === family || (f === 'laptop' && device?.category === 'laptop-gpu')).map(f => {
          const Icon = icons[f];
          return (
            <Link key={f} href={`/${lang}/${f}/${device ? `?device=${device.slug}` : ''}`}
              className="inline-flex grow items-center justify-center gap-2 rounded-xl bg-white px-3 py-3 text-sm font-bold shadow-xs hover:ring-2 hover:ring-blue-400 dark:bg-slate-900">
              <Icon className="size-4 text-blue-500" />{copy.names[f]}<ArrowUpRight className="size-3" />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
