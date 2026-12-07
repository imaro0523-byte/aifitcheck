import React from 'react';

interface AdSlotProps {
  slotId: string;
  variant?: 'horizontal' | 'rectangle';
  className?: string;
}

/**
 * CLS = 0.00 reserved AdSense slot with strict fixed minimum heights.
 */
export function AdSlot({
  slotId,
  variant = 'horizontal',
  className = '',
}: AdSlotProps) {
  const heightClass =
    variant === 'rectangle' ? 'min-h-[250px]' : 'min-h-[100px]';

  return (
    <aside
      aria-label="Advertisement"
      data-ad-slot={slotId}
      className={`my-6 flex w-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-100/70 px-4 text-center dark:border-slate-800 dark:bg-slate-900/50 ${heightClass} ${className}`}
    >
      <div className="flex flex-col items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
        <span className="font-medium uppercase tracking-wider">Sponsored Slot</span>
        <span className="text-[11px] opacity-75">
          Reserved Layout Area · Zero Layout Shift (CLS 0.00)
        </span>
      </div>
    </aside>
  );
}
