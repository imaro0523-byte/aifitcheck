'use client';

import { useEffect } from 'react';
import { ADSENSE_CLIENT_ID } from '@/lib/site-config';

interface AdSlotProps {
  slotId: string;
  variant?: 'horizontal' | 'rectangle';
  className?: string;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * CLS = 0.00 Google AdSense container.
 * - Pre-approval (when NEXT_PUBLIC_ADSENSE_CLIENT_ID is unset): renders null so
 *   AdSense reviewers never see empty placeholder boxes.
 * - Post-approval (when NEXT_PUBLIC_ADSENSE_CLIENT_ID is configured): reserves
 *   strict minimum heights (100px horizontal / 250px rectangle) and loads AdSense.
 */
export function AdSlot({
  slotId,
  variant = 'horizontal',
  className = '',
}: AdSlotProps) {
  useEffect(() => {
    if (!ADSENSE_CLIENT_ID) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ignore AdSense push errors when blocked by extensions
    }
  }, [slotId]);

  if (!ADSENSE_CLIENT_ID) {
    return null;
  }

  const heightClass =
    variant === 'rectangle' ? 'min-h-[250px]' : 'min-h-[100px]';

  return (
    <aside
      aria-label="Advertisement"
      data-ad-slot={slotId}
      className={`my-6 flex w-full items-center justify-center overflow-hidden rounded-xl ${heightClass} ${className}`}
    >
      <ins
        className="adsbygoogle block w-full"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT_ID}
        data-ad-slot={slotId}
        data-ad-format={variant === 'rectangle' ? 'rectangle' : 'horizontal'}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
