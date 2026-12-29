import type { MetadataRoute } from 'next';
import { isTranslated } from '@/lib/translation-coverage';
import { families } from '@/lib/compare';
import type { Locale } from '@/types/schema';
import {
  buildLocaleAlternates,
  SITE_URL,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import {
  CLOUD_AI_CATALOG,
  DAILY_NEWS,
  DEVICES,
  GUIDES,
  HARDWARE_ROI_CATALOG,
  LOCAL_MODELS,
  NEWS_ISSUES,
  RANKINGS,
  TRENDS_CATALOG,
} from '@/lib/catalog';

export const dynamic = 'force-static';

function safeDate(iso?: string, fallbackIso = '2026-12-18'): Date {
  if (!iso) return new Date(fallbackIso);
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? new Date(fallbackIso) : parsed;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const rankingsDate = safeDate(RANKINGS.lastSynced);
  const roiDate = safeDate(HARDWARE_ROI_CATALOG.lastSynced);
  const trendsDate = safeDate(TRENDS_CATALOG.lastSynced);
  const newsDate = safeDate(DAILY_NEWS.lastSynced);
  const cloudDate = safeDate(CLOUD_AI_CATALOG.lastSynced);

  const latestGuideIso = GUIDES.reduce(
    (latest, g) => (g.updatedAt > latest ? g.updatedAt : latest),
    '2026-12-18'
  );
  const guidesDate = safeDate(latestGuideIso);

  const siteLatestDate = new Date(
    Math.max(
      rankingsDate.getTime(),
      roiDate.getTime(),
      trendsDate.getTime(),
      newsDate.getTime(),
      cloudDate.getTime(),
      guidesDate.getTime()
    )
  );

  // Cache alternates maps once per subpath so we don't recompute 15x
  const altCache = new Map<string, Record<string, string>>();
  const getAlts = (subpath: string) => {
    let cached = altCache.get(subpath);
    if (!cached) {
      cached = buildLocaleAlternates(subpath);
      altCache.set(subpath, cached);
    }
    return { languages: cached };
  };

  const entries: MetadataRoute.Sitemap = [];

  for (const locale of SUPPORTED_LOCALES) {
    entries.push({
      url: `${SITE_URL}/${locale}/`,
      lastModified: siteLatestDate,
      changeFrequency: 'weekly',
      priority: locale === 'en' ? 1.0 : 0.9,
      alternates: getAlts('/'),
    });

    for (const family of [...families, 'shorts']) entries.push({
      url: `${SITE_URL}/${locale}/${family}/`,
      lastModified: new Date(Math.max(siteLatestDate.getTime(), Date.parse('2026-12-29'))),
      changeFrequency: 'weekly',
      priority: 0.9,
      alternates: getAlts(`/${family}/`),
    });

    entries.push({
      url: `${SITE_URL}/${locale}/rankings/`,
      lastModified: rankingsDate,
      changeFrequency: 'weekly',
      priority: 0.9,
      alternates: getAlts('/rankings/'),
    });

    entries.push({
      url: `${SITE_URL}/${locale}/roi/`,
      lastModified: roiDate,
      changeFrequency: 'weekly',
      priority: 0.9,
      alternates: getAlts('/roi/'),
    });

    entries.push({
      url: `${SITE_URL}/${locale}/trends/`,
      lastModified: new Date(Math.max(trendsDate.getTime(), newsDate.getTime(), rankingsDate.getTime(), Date.parse('2026-12-29'))),
      changeFrequency: 'daily',
      priority: 0.9,
      alternates: getAlts('/trends/'),
    });

    entries.push({
      url: `${SITE_URL}/${locale}/news/`,
      lastModified: newsDate,
      changeFrequency: 'daily',
      priority: 0.9,
      alternates: getAlts('/news/'),
    });

    for (const issue of NEWS_ISSUES) {
      entries.push({
        url: `${SITE_URL}/${locale}/news/${issue.slug}/`,
        lastModified: safeDate(issue.date),
        changeFrequency: 'weekly',
        priority: 0.85,
        alternates: getAlts(`/news/${issue.slug}/`),
      });
    }

    entries.push({
      url: `${SITE_URL}/${locale}/cloud-ai/`,
      lastModified: cloudDate,
      changeFrequency: 'weekly',
      priority: 0.85,
      alternates: getAlts('/cloud-ai/'),
    });

    entries.push({
      url: `${SITE_URL}/${locale}/guides/`,
      lastModified: guidesDate,
      changeFrequency: 'weekly',
      priority: 0.85,
      alternates: getAlts('/guides/'),
    });

    for (const guide of GUIDES) {
      entries.push({
        url: `${SITE_URL}/${locale}/guides/${guide.slug}/`,
        lastModified: safeDate(guide.updatedAt),
        changeFrequency: 'monthly',
        priority: 0.8,
        alternates: getAlts(`/guides/${guide.slug}/`),
      });
    }

    for (const slug of ['about', 'privacy', 'disclaimer', 'contact']) {
      entries.push({
        url: `${SITE_URL}/${locale}/${slug}/`,
        lastModified: siteLatestDate,
        changeFrequency: 'monthly',
        priority: 0.5,
        alternates: getAlts(`/${slug}/`),
      });
    }

    for (const device of DEVICES) {
      entries.push({
        url: `${SITE_URL}/${locale}/device/${device.slug}/`,
        lastModified: siteLatestDate,
        changeFrequency: 'monthly',
        priority: 0.75,
        alternates: getAlts(`/device/${device.slug}/`),
      });
    }

    for (const model of LOCAL_MODELS) {
      entries.push({
        url: `${SITE_URL}/${locale}/model/${model.slug}/`,
        lastModified: safeDate(model.installGuide.lastVerified, '2026-12-17'),
        changeFrequency: 'weekly',
        priority: 0.8,
        alternates: getAlts(`/model/${model.slug}/`),
      });
    }
  }

  return entries.filter((entry) => {
    const [, locale, subpath] = entry.url.slice(SITE_URL.length).match(/^\/([^/]+)(\/.*)$/) ?? [];
    return isTranslated(locale as Locale, subpath);
  });
}
