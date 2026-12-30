import { stripLocalePrefix } from '@/lib/site-config';

export const CHANNEL_BUCKETS = [
  'youtube',
  'instagram',
  'threads',
  'x',
  'bluesky',
  'devto',
  'reddit',
  'google',
  'naver',
  'bing',
  'direct',
  'other',
] as const;

export type ChannelBucket = (typeof CHANNEL_BUCKETS)[number];

export const SECTION_BUCKETS = [
  'home',
  'mac',
  'rtx',
  'laptop',
  'iphone',
  'galaxy',
  'android',
  'shorts',
  'trends',
  'device',
  'model',
  'guides',
  'news',
  'rankings',
  'roi',
  'cloud',
  'other',
] as const;

export type SectionBucket = (typeof SECTION_BUCKETS)[number];

export const CAMPAIGN_BUCKETS = [
  'device_fit_ko',
  'device_fit_en',
  'mac_fit_en',
  'local_ai_devices',
  'bluesky_daily',
  'bluesky_device',
  'youtube_shorts',
  'story_short_ko',
  'story_short_en',
  'social_profile',
] as const;

export type CampaignBucket = (typeof CAMPAIGN_BUCKETS)[number];

export const CLIP_BUCKETS = [
  '4060',
  'mini',
  'oneplus',
  '5090',
  'redmi',
  'air',
  'studio',
  'rtx',
  'laptop',
  'iphone',
  'galaxy',
  'story',
  'profile',
  'channel_profile',
  'news',
  'guide',
] as const;

export type ClipBucket = (typeof CLIP_BUCKETS)[number];

const CAMPAIGN_SET: ReadonlySet<string> = new Set(CAMPAIGN_BUCKETS);
const CLIP_SET: ReadonlySet<string> = new Set(CLIP_BUCKETS);

const UTM_SOURCE_MAP: Record<string, ChannelBucket> = {
  youtube: 'youtube',
  yt: 'youtube',
  instagram: 'instagram',
  ig: 'instagram',
  threads: 'threads',
  x: 'x',
  twitter: 'x',
  bluesky: 'bluesky',
  bsky: 'bluesky',
  devto: 'devto',
  'dev.to': 'devto',
  reddit: 'reddit',
  google: 'google',
  naver: 'naver',
  bing: 'bing',
};

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function classifyReferrerHost(referrer: string, currentHost: string): ChannelBucket {
  if (!referrer) return 'direct';
  let host = '';
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return 'direct';
  }
  if (!host) return 'direct';
  if (currentHost && host === currentHost.toLowerCase()) return 'direct';

  if (hostMatches(host, 'youtube.com') || hostMatches(host, 'youtu.be')) return 'youtube';
  if (hostMatches(host, 'instagram.com')) return 'instagram';
  if (hostMatches(host, 'threads.net') || hostMatches(host, 'threads.com')) return 'threads';
  if (host === 't.co' || hostMatches(host, 'x.com') || hostMatches(host, 'twitter.com')) return 'x';
  if (hostMatches(host, 'bsky.app') || hostMatches(host, 'bsky.social')) return 'bluesky';
  if (hostMatches(host, 'dev.to')) return 'devto';
  if (hostMatches(host, 'reddit.com') || hostMatches(host, 'redd.it')) return 'reddit';
  if (hostMatches(host, 'naver.com')) return 'naver';
  if (hostMatches(host, 'bing.com')) return 'bing';
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'google';

  return 'other';
}

export function classifyChannel(
  utmSource: string | null | undefined,
  referrer: string | null | undefined,
  currentHost: string | null | undefined
): ChannelBucket {
  const normalized = (utmSource || '').trim().toLowerCase();
  if (normalized) {
    return UTM_SOURCE_MAP[normalized] ?? 'other';
  }
  return classifyReferrerHost((referrer || '').trim(), (currentHost || '').trim());
}

export function classifySection(pathname: string): SectionBucket {
  const stripped = stripLocalePrefix(pathname || '/');
  const firstSegment = stripped.replace(/^\/+|\/+$/g, '').split('/')[0]?.toLowerCase() || '';
  if (!firstSegment) return 'home';
  switch (firstSegment) {
    case 'mac':
      return 'mac';
    case 'rtx':
      return 'rtx';
    case 'laptop':
      return 'laptop';
    case 'iphone':
      return 'iphone';
    case 'galaxy':
      return 'galaxy';
    case 'android':
      return 'android';
    case 'shorts':
      return 'shorts';
    case 'trends':
      return 'trends';
    case 'device':
      return 'device';
    case 'model':
      return 'model';
    case 'guides':
      return 'guides';
    case 'news':
      return 'news';
    case 'rankings':
      return 'rankings';
    case 'roi':
      return 'roi';
    case 'cloud-ai':
      return 'cloud';
    default:
      return 'other';
  }
}

export function classifyCampaign(utmCampaign: string | null | undefined): CampaignBucket | null {
  const normalized = (utmCampaign || '').trim().toLowerCase();
  if (!normalized || !CAMPAIGN_SET.has(normalized)) return null;
  return normalized as CampaignBucket;
}

export function classifyClip(utmContent: string | null | undefined): ClipBucket | null {
  const normalized = (utmContent || '').trim().toLowerCase();
  if (!normalized || !CLIP_SET.has(normalized)) return null;
  return normalized as ClipBucket;
}

export interface AttributionInput {
  search: string;
  pathname: string;
  referrer: string;
  currentHost: string;
}

export interface AttributionPlan {
  channel: ChannelBucket;
  section: SectionBucket;
  campaign: CampaignBucket | null;
  clip: ClipBucket | null;
  hasExplicitUtm: boolean;
  dedupeId: string;
  keys: string[];
}

/**
 * Maps browser location + referrer into strictly allowlisted anonymous daily bucket keys.
 * Never includes hardware specs, query values outside fixed allowlists, or personal identifiers.
 */
export function buildAttributionPlan(dateKey: string, input: AttributionInput): AttributionPlan {
  const params = new URLSearchParams(input.search || '');
  const utmSource = params.get('utm_source');
  const utmCampaign = params.get('utm_campaign');
  const utmContent = params.get('utm_content');

  const channel = classifyChannel(utmSource, input.referrer, input.currentHost);
  const section = classifySection(input.pathname);
  const campaign = classifyCampaign(utmCampaign);
  const clip = classifyClip(utmContent);
  const hasExplicitUtm = Boolean(
    (utmSource && utmSource.trim()) ||
      (utmCampaign && utmCampaign.trim()) ||
      (utmContent && utmContent.trim())
  );

  const keys = [`d-${dateKey}-ch-${channel}`, `d-${dateKey}-sec-${section}`];
  if (campaign) keys.push(`d-${dateKey}-camp-${campaign}`);
  if (clip) keys.push(`d-${dateKey}-clip-${clip}`);

  const dedupeId = `${dateKey}:${channel}:${campaign || '-'}:${clip || '-'}`;

  return {
    channel,
    section,
    campaign,
    clip,
    hasExplicitUtm,
    dedupeId,
    keys,
  };
}
