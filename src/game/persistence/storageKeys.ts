/**
 * Single source of truth for all localStorage keys and save schema versions.
 */
export const STORAGE_KEYS = {
  PROGRESS: 'winghound_progress_v1',
  CAMPAIGN: 'winghound_campaign_v3',
  PLAYTEST_LOG: 'winghound_playtest_log_v1',
  DEV_HOVER_INFO: 'winghound_dev_hover_info_v1',
} as const;

export const CAMPAIGN_SAVE_VERSION = 3 as const;
