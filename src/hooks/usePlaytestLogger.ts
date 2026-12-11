import { useCallback, useRef, useState } from 'react';
import {
  formatPlaytestSummaryMarkdown,
  PlaytestStageRecord,
} from '../game/playtestTypes';
import {
  getAnonymousSessionId,
  sendStageTelemetry,
} from '../game/telemetry';
import { STORAGE_KEYS } from '../game/persistence/storageKeys';
import {
  BALANCE_VERSION,
  BUILD_ID,
  detectBuildChannel,
  GAME_VERSION,
  isTelemetryVersionEligible,
} from '../game/version';

const STORAGE_KEY = STORAGE_KEYS.PLAYTEST_LOG;
const MAX_RECORDS = 40;

function loadStoredRecords(): PlaytestStageRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const eligible = (parsed as PlaytestStageRecord[]).filter((r) =>
      isTelemetryVersionEligible(r?.balanceVersion)
    );
    if (eligible.length !== parsed.length) {
      saveStoredRecords(eligible);
    }
    return eligible;
  } catch {
    return [];
  }
}

function saveStoredRecords(records: PlaytestStageRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function triggerTextDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function usePlaytestLogger(telemetryEnabled = true) {
  const [records, setRecords] = useState<PlaytestStageRecord[]>(() =>
    loadStoredRecords()
  );
  const [uploadedSessionCount, setUploadedSessionCount] = useState(0);
  const [lastUploadError, setLastUploadError] = useState<string | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const telemetryEnabledRef = useRef(telemetryEnabled);
  telemetryEnabledRef.current = telemetryEnabled;

  const getSessionId = useCallback(() => {
    if (!sessionIdRef.current) {
      sessionIdRef.current = getAnonymousSessionId();
    }
    return sessionIdRef.current;
  }, []);

  const recordStage = useCallback(
    (record: PlaytestStageRecord) => {
      const enriched: PlaytestStageRecord = {
        ...record,
        gameVersion: record.gameVersion ?? GAME_VERSION,
        balanceVersion: record.balanceVersion ?? BALANCE_VERSION,
        buildId: record.buildId ?? BUILD_ID,
        channel: record.channel ?? detectBuildChannel(),
        sessionId: record.sessionId ?? getSessionId(),
      };

      setRecords((prev) => {
        const next = [...prev, enriched].slice(-MAX_RECORDS);
        saveStoredRecords(next);
        return next;
      });

      // Fire-and-forget live telemetry upload (non-blocking, silent offline fallback)
      void sendStageTelemetry(enriched, telemetryEnabledRef.current).then((res) => {
        if (res.sent) {
          setUploadedSessionCount((c) => c + 1);
          setLastUploadError(null);
        } else if (res.reason === 'error' && res.errorMessage) {
          setLastUploadError(res.errorMessage);
        }
      });
    },
    [getSessionId]
  );

  const clearRecords = useCallback(() => {
    setRecords([]);
    saveStoredRecords([]);
  }, []);

  const exportMarkdown = useCallback(() => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const md = formatPlaytestSummaryMarkdown(records, {
      title: 'Winghound Human Playtest Log',
      status: 'COMPLETED',
      gameVersion: GAME_VERSION,
      balanceVersion: BALANCE_VERSION,
      buildId: BUILD_ID,
    });
    triggerTextDownload(
      `winghound-v${GAME_VERSION}-playtest-${stamp}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
  }, [records]);

  const exportJson = useCallback(() => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    triggerTextDownload(
      `winghound-v${GAME_VERSION}-playtest-${stamp}.json`,
      JSON.stringify(
        {
          gameVersion: GAME_VERSION,
          balanceVersion: BALANCE_VERSION,
          buildId: BUILD_ID,
          exportedAt: new Date().toISOString(),
          records,
        },
        null,
        2
      ),
      'application/json;charset=utf-8'
    );
  }, [records]);

  return {
    records,
    recordCount: records.length,
    uploadedSessionCount,
    lastUploadError,
    recordStage,
    clearRecords,
    exportMarkdown,
    exportJson,
  };
}
