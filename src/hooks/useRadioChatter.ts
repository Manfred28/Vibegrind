import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import {
  computeRadioLineDurationSec,
  RADIO_SPEAKERS,
  RadioLine,
  RadioPriority,
  RadioTransmission,
} from '../game/radioChatter';

export interface ActiveRadioDisplay {
  transmissionId: string;
  priority: RadioPriority;
  line: RadioLine;
  lineIndex: number;
  totalLines: number;
  elapsedSec: number;
  durationSec: number;
}

interface InternalActiveState {
  transmission: RadioTransmission;
  lineIndex: number;
  elapsedSec: number;
  durationSec: number;
}

const PRIORITY_RANK: Record<RadioPriority, number> = {
  story: 3,
  event: 2,
  drop: 1,
};

const MAX_PENDING_QUEUE = 3;

export function useRadioChatter(params: {
  enabled: boolean;
  isTicking: boolean;
}) {
  const { enabled, isTicking } = params;
  const [active, setActive] = useState<InternalActiveState | null>(null);
  const activeRef = useRef<InternalActiveState | null>(null);
  const queueRef = useRef<RadioTransmission[]>([]);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  // Held while an in-combat flight briefing is on screen: chatter waits (paused + hidden) behind it
  // instead of stacking a second block of text on the player.
  const [held, setHeld] = useState(false);

  const setActiveSynced = useCallback((next: InternalActiveState | null) => {
    activeRef.current = next;
    setActive(next);
  }, []);

  const triggerChirpForLine = useCallback((line: RadioLine) => {
    const profile = RADIO_SPEAKERS[line.speaker];
    soundEngine.playRadioChirp(profile.chirpPitchHz, profile.chirpVoice);
  }, []);

  const startTransmission = useCallback(
    (tx: RadioTransmission) => {
      if (!tx.lines.length) return;
      const firstLine = tx.lines[0];
      const next: InternalActiveState = {
        transmission: tx,
        lineIndex: 0,
        elapsedSec: 0,
        durationSec: computeRadioLineDurationSec(firstLine),
      };
      setActiveSynced(next);
      triggerChirpForLine(firstLine);
    },
    [setActiveSynced, triggerChirpForLine]
  );

  const enqueue = useCallback(
    (
      tx: RadioTransmission,
      options?: { skipIfBusy?: boolean; replaceQueuedPrefix?: string }
    ) => {
      if (!enabledRef.current || tx.lines.length === 0) return;

      const current = activeRef.current;
      if (!current) {
        startTransmission(tx);
        return;
      }

      // Low-priority drop quips never interrupt or queue behind active story/event transmissions
      if (tx.priority === 'drop') {
        return;
      }

      // If a story/event arrives while a low-priority drop quip is showing, replace immediately
      if (
        PRIORITY_RANK[tx.priority] > PRIORITY_RANK[current.transmission.priority] &&
        current.transmission.priority === 'drop'
      ) {
        startTransmission(tx);
        return;
      }

      // Optional: skip non-critical combat barks (like boss special callouts) when radio is already busy
      if (options?.skipIfBusy) {
        return;
      }

      // Avoid duplicating identical transmission IDs
      if (
        current.transmission.id === tx.id ||
        queueRef.current.some((q) => q.id === tx.id)
      ) {
        return;
      }

      // Optional: replace older queued entries with the same prefix (e.g., superseded boss phase shifts)
      if (options?.replaceQueuedPrefix) {
        const prefix = options.replaceQueuedPrefix;
        queueRef.current = queueRef.current.filter((q) => !q.id.startsWith(prefix));
      }

      if (queueRef.current.length >= MAX_PENDING_QUEUE) {
        // Drop oldest non-story entry if queue is full
        const dropIdx = queueRef.current.findIndex((q) => q.priority !== 'story');
        if (dropIdx >= 0) {
          queueRef.current.splice(dropIdx, 1);
        } else if (tx.priority !== 'story') {
          return;
        } else {
          queueRef.current.shift();
        }
      }

      queueRef.current.push(tx);
    },
    [startTransmission]
  );

  const interruptAndPlay = useCallback(
    (tx: RadioTransmission) => {
      if (!enabledRef.current || tx.lines.length === 0) return;
      queueRef.current = [];
      startTransmission(tx);
    },
    [startTransmission]
  );

  const advanceOrDismiss = useCallback(() => {
    const current = activeRef.current;
    if (!current) return;

    const nextIdx = current.lineIndex + 1;
    if (nextIdx < current.transmission.lines.length) {
      const nextLine = current.transmission.lines[nextIdx];
      const nextState: InternalActiveState = {
        transmission: current.transmission,
        lineIndex: nextIdx,
        elapsedSec: 0,
        durationSec: computeRadioLineDurationSec(nextLine),
      };
      setActiveSynced(nextState);
      triggerChirpForLine(nextLine);
      return;
    }

    const nextQueued = queueRef.current.shift();
    if (nextQueued) {
      startTransmission(nextQueued);
    } else {
      setActiveSynced(null);
    }
  }, [setActiveSynced, startTransmission, triggerChirpForLine]);

  const clearAll = useCallback(() => {
    queueRef.current = [];
    setActiveSynced(null);
  }, [setActiveSynced]);

  // Immediately clear flight chatter if user disables the setting
  useEffect(() => {
    if (!enabled) {
      clearAll();
    }
  }, [clearAll, enabled]);

  const effectiveHeld = held && !active?.transmission.bypassHold;

  // Pause-aware reading timer (only ticks while actively in flight)
  useEffect(() => {
    if (!enabled || !isTicking || effectiveHeld || !active) return;

    let lastTs = performance.now();
    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.15, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const curr = activeRef.current;
      if (!curr) return;

      const nextElapsed = curr.elapsedSec + dt;
      if (nextElapsed >= curr.durationSec) {
        advanceOrDismiss();
      } else {
        const updated: InternalActiveState = {
          ...curr,
          elapsedSec: nextElapsed,
        };
        activeRef.current = updated;
        setActive(updated);
      }
    }, 50);

    return () => window.clearInterval(intervalId);
  }, [active, advanceOrDismiss, effectiveHeld, enabled, isTicking]);

  const display: ActiveRadioDisplay | null =
    active && !effectiveHeld
      ? {
          transmissionId: active.transmission.id,
          priority: active.transmission.priority,
          line: active.transmission.lines[active.lineIndex],
          lineIndex: active.lineIndex,
          totalLines: active.transmission.lines.length,
          elapsedSec: active.elapsedSec,
          durationSec: active.durationSec,
        }
      : null;

  return {
    activeChatter: display,
    enqueueChatter: enqueue,
    interruptChatter: interruptAndPlay,
    dismissChatter: advanceOrDismiss,
    clearChatter: clearAll,
    setChatterHeld: setHeld,
  };
}
