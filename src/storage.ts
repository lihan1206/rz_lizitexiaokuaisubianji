import type { ParticleConfig, SavedConfig } from './types';

const STORAGE_KEY = 'lizitexiaokuaisubianji:saved-configs';

export function loadSavedConfigs(): SavedConfig[] {
  if (typeof window === 'undefined') {
    return [];
  }
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as SavedConfig[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedConfigs(configs: SavedConfig[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(configs));
}

export function toSavedConfig(config: ParticleConfig): SavedConfig {
  return {
    ...config,
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `saved-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    savedAt: new Date().toISOString(),
  };
}
