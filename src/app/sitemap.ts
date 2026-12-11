import type { MetadataRoute } from 'next';
import { SITE_URL, SUPPORTED_LOCALES } from '@/lib/site-config';
import { DEVICES, GUIDES, LOCAL_MODELS, NEWS_ISSUES } from '@/lib/catalog';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of SUPPORTED_LOCALES) {
    entries.push({
      url: `${SITE_URL}/${locale}/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: locale === 'en' ? 1.0 : 0.9,
    });

    entries.push({
      url: `${SITE_URL}/${locale}/rankings/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    });

    entries.push({
      url: `${SITE_URL}/${locale}/roi/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    });

    entries.push({
      url: `${SITE_URL}/${locale}/trends/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    });

    entries.push({
      url: `${SITE_URL}/${locale}/news/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    });

    for (const issue of NEWS_ISSUES) {
      entries.push({
        url: `${SITE_URL}/${locale}/news/${issue.slug}/`,
        lastModified: new Date(issue.date),
        changeFrequency: 'weekly',
        priority: 0.85,
      });
    }

    entries.push({
      url: `${SITE_URL}/${locale}/cloud-ai/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    });

    entries.push({
      url: `${SITE_URL}/${locale}/guides/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    });

    for (const guide of GUIDES) {
      entries.push({
        url: `${SITE_URL}/${locale}/guides/${guide.slug}/`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.8,
      });
    }

    for (const slug of ['about', 'privacy', 'disclaimer', 'contact']) {
      entries.push({
        url: `${SITE_URL}/${locale}/${slug}/`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.5,
      });
    }

    for (const device of DEVICES) {
      entries.push({
        url: `${SITE_URL}/${locale}/device/${device.slug}/`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.75,
      });
    }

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
