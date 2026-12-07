import type { MetadataRoute } from 'next';
import { SITE_URL, SUPPORTED_LOCALES } from '@/lib/site-config';
import { DEVICES, LOCAL_MODELS } from '@/lib/catalog';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of SUPPORTED_LOCALES) {
    // Primary locale home
    entries.push({
      url: `${SITE_URL}/${locale}/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: locale === 'en' ? 1.0 : 0.9,
    });

    // Dedicated Cloud AI Guide
    entries.push({
      url: `${SITE_URL}/${locale}/cloud-ai/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    });

    // 4 Mandatory AdSense Trust Pages
    for (const slug of ['about', 'privacy', 'disclaimer', 'contact']) {
      entries.push({
        url: `${SITE_URL}/${locale}/${slug}/`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.5,
      });
    }

    // Programmatic SEO: Device pages
    for (const device of DEVICES) {
      entries.push({
        url: `${SITE_URL}/${locale}/device/${device.slug}/`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.75,
      });
    }

    // Programmatic SEO: Model pages
    for (const model of LOCAL_MODELS) {
      entries.push({
        url: `${SITE_URL}/${locale}/model/${model.slug}/`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  }

  return entries;
}
