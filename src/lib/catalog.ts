import type { CloudAiCatalog, DeviceSpec, LocalModelSpec } from '@/types/schema';
import rawDevices from '@/data/devices.json';
import rawModels from '@/data/local-models.json';
import rawCloudAi from '@/data/cloud-ai.json';

export const DEVICES: DeviceSpec[] = rawDevices as DeviceSpec[];
export const LOCAL_MODELS: LocalModelSpec[] = rawModels as LocalModelSpec[];
export const CLOUD_AI_CATALOG: CloudAiCatalog = rawCloudAi as CloudAiCatalog;

export function getDeviceBySlug(slug: string): DeviceSpec | undefined {
  return DEVICES.find((d) => d.slug === slug);
}

export function getModelBySlug(slug: string): LocalModelSpec | undefined {
  return LOCAL_MODELS.find((m) => m.slug === slug);
}

export function getPopularDevices(limit = 8): DeviceSpec[] {
  return [...DEVICES]
    .sort((a, b) => a.popularityRank - b.popularityRank)
    .slice(0, limit);
}
