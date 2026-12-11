import type {
  CloudAiCatalog,
  DailyNewsCatalog,
  DailyNewsIssue,
  DeviceSpec,
  GuideArticle,
  HardwareRoiCatalog,
  LocalModelSpec,
  RankingsCatalog,
  TrendsCatalog,
} from '@/types/schema';
import rawDevices from '@/data/devices.json';
import rawModels from '@/data/local-models.json';
import rawCloudAi from '@/data/cloud-ai.json';
import rawGuides from '@/data/guides.json';
import rawRankings from '@/data/rankings.json';
import rawNews from '@/data/news.json';
import rawTrends from '@/data/trends.json';
import rawHardwareRoi from '@/data/hardware-roi.json';

export const DEVICES: DeviceSpec[] = rawDevices as DeviceSpec[];
export const LOCAL_MODELS: LocalModelSpec[] = rawModels as LocalModelSpec[];
export const CLOUD_AI_CATALOG: CloudAiCatalog = rawCloudAi as CloudAiCatalog;
export const GUIDES: GuideArticle[] = rawGuides as GuideArticle[];
export const RANKINGS: RankingsCatalog = rawRankings as RankingsCatalog;
export const DAILY_NEWS: DailyNewsCatalog = rawNews as DailyNewsCatalog;
export const NEWS_ISSUES: DailyNewsIssue[] = DAILY_NEWS.issues;
export const TRENDS_CATALOG: TrendsCatalog = rawTrends as TrendsCatalog;
export const HARDWARE_ROI_CATALOG: HardwareRoiCatalog = rawHardwareRoi as HardwareRoiCatalog;

export function getDeviceBySlug(slug: string): DeviceSpec | undefined {
  return DEVICES.find((d) => d.slug === slug);
}

export function getModelBySlug(slug: string): LocalModelSpec | undefined {
  return LOCAL_MODELS.find((m) => m.slug === slug);
}

export function getGuideBySlug(slug: string): GuideArticle | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

export function getNewsIssueBySlug(slug: string): DailyNewsIssue | undefined {
  return NEWS_ISSUES.find((n) => n.slug === slug);
}

export function getPopularDevices(limit = 8): DeviceSpec[] {
  return [...DEVICES]
    .sort((a, b) => a.popularityRank - b.popularityRank)
    .slice(0, limit);
}
