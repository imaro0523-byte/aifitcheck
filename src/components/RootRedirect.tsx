'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from '@/types/schema';

export function RootRedirect({ target = 'en' }: { target?: Locale }) {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/${target}/`);
  }, [router, target]);

  return null;
}
