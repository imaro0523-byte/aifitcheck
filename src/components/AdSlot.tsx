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
 * CLS = 0.00 Google AdSense manual unit container.
 * - While awaiting site approval or using Auto Ads only (symbolic placeholder slotIds
 *   such as "home-top-banner" instead of real numeric AdSense unit IDs): renders null
 *   so AdSense reviewers never see empty placeholder boxes or invalid slot errors.
 * - Once real numeric AdSense slot IDs are configured: reserves strict minimum heights
 *   (100px horizontal / 250px rectangle) and loads AdSense cleanly.
 */
export function AdSlot({
  slotId,
  variant = 'horizontal',
  className = '',
}: AdSlotProps) {
  const isNumericAdSlot = /^\d{6,}$/.test(slotId);

  useEffect(() => {
    if (!ADSENSE_CLIENT_ID || !isNumericAdSlot) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ignore AdSense push errors when blocked by extensions
    }
  }, [slotId, isNumericAdSlot]);

  if (!ADSENSE_CLIENT_ID || !isNumericAdSlot) {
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
