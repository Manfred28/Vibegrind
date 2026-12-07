import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FIREBASE_PROJECT_ID } from '../game/firebase';
import { formatPlaytestSummaryMarkdown } from '../game/playtestTypes';
import {
  convertTelemetryDocsToPlaytestRecords,
  fetchLiveTelemetryEvents,
  isTelemetryAdminUser,
  signInTelemetryAdmin,
  signOutTelemetryAdmin,
  subscribeTelemetryAuth,
  TELEMETRY_ADMIN_EMAIL,
  TelemetryEventDoc,
} from '../game/telemetry';
import {
  BALANCE_VERSION,
  BUILD_ID,
  compareSemver,
  detectBuildChannel,
  GAME_VERSION,
  MIN_VALID_TELEMETRY_VERSION,
} from '../game/version';
import { triggerTextDownload } from '../hooks/usePlaytestLogger';

interface AdminTelemetryPanelProps {
  telemetryEnabled: boolean;
  onToggleTelemetry: () => void;
  uploadedSessionCount: number;
  lastUploadError?: string | null;
}

export function AdminTelemetryPanel({
  telemetryEnabled,
  onToggleTelemetry,
  uploadedSessionCount,
  lastUploadError = null,
}: AdminTelemetryPanelProps) {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [versionFilter, setVersionFilter] = useState<string>(BALANCE_VERSION);
  const [includeLegacy, setIncludeLegacy] = useState<boolean>(false);
  const [deviceFilter, setDeviceFilter] = useState<'all' | 'desktop' | 'touch'>('all');
  const [events, setEvents] = useState<TelemetryEventDoc[] | null>(null);
  const [disregardedLegacyCount, setDisregardedLegacyCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const channel = useMemo(() => detectBuildChannel(), []);
  const isAdmin = isTelemetryAdminUser(authUser);

  const pullEvents = useCallback(
    async (targetVersion: string, allowLegacy = false) => {
      setErrorMsg(null);
      setLoading(true);
      try {
        const result = await fetchLiveTelemetryEvents({
          balanceVersion: targetVersion,
          minBalanceVersion: allowLegacy ? '0.0.0' : MIN_VALID_TELEMETRY_VERSION,
          maxEvents: 500,
        });
        setEvents(result.events);
        setDisregardedLegacyCount(result.disregardedLegacyCount);
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        if (raw.includes('Quota exceeded')) {
          setErrorMsg('Firestore daily free-tier quota exceeded. Resets tomorrow.');
        } else {
          setErrorMsg(`Could not pull live telemetry: ${raw.slice(0, 180)}`);
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsub = subscribeTelemetryAuth((user) => {
      setAuthUser(user);
      if (!user) {
        setEvents(null);
        setDisregardedLegacyCount(0);
      } else if (isTelemetryAdminUser(user)) {
        void pullEvents(BALANCE_VERSION, false);
      }
    });
    return unsub;
  }, [pullEvents]);

  const handleSignIn = async () => {
    setErrorMsg(null);
    setAuthBusy(true);
    try {
      const user = await signInTelemetryAdmin();
      if (!isTelemetryAdminUser(user)) {
        setErrorMsg(
          `Signed in as ${user.email ?? 'unknown'}, but only ${TELEMETRY_ADMIN_EMAIL} can read telemetry.`
        );
      } else {
        await pullEvents(versionFilter, includeLegacy);
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('unauthorized-domain')) {
        setErrorMsg(
          'Add this domain to Firebase Console → Authentication → Settings → Authorized domains to sign in here.'
        );
      } else if (!raw.includes('popup-closed-by-user')) {
        setErrorMsg(`Google sign-in failed: ${raw.slice(0, 140)}`);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    await signOutTelemetryAdmin();
    setEvents(null);
  };

  const handleFetchEvents = async () => {
    await pullEvents(versionFilter, includeLegacy);
  };

  const filteredEvents = useMemo(() => {
    if (!events) return null;
    if (deviceFilter === 'all') return events;
    return events.filter((e) => (e.deviceClass ?? 'desktop') === deviceFilter);
  }, [deviceFilter, events]);

  const summary = useMemo(() => {
    if (!filteredEvents || !events) return null;
    const desktopTotal = events.filter((e) => (e.deviceClass ?? 'desktop') === 'desktop').length;
    const touchTotal = events.filter((e) => e.deviceClass === 'touch').length;
    const uniqueSessions = new Set(filteredEvents.map((e) => e.sessionId)).size;
    const clears = filteredEvents.filter((e) => e.stage.outcome === 'clear').length;
    const deaths = filteredEvents.filter((e) => e.stage.outcome === 'death').length;
    const clearRate =
      filteredEvents.length > 0 ? Math.round((clears / filteredEvents.length) * 100) : 0;

    const versions = Array.from(
      new Set([BALANCE_VERSION, ...events.map((e) => e.balanceVersion)])
    ).sort((a, b) => compareSemver(b, a));

    const byStage = new Map<
      string,
      { code: string; name: string; runs: number; clears: number; deaths: number }
    >();
    const tierCounts: Record<string, number> = { 'S+': 0, S: 0, A: 0, B: 0, C: 0, D: 0 };
    let darkRuns = 0;
    let darkWpnIlvlSum = 0;
    let darkAvgIlvlSum = 0;
    const bossDriftRatios: number[] = [];

    for (const ev of filteredEvents) {
      const cur = byStage.get(ev.stage.id) ?? {
        code: ev.stage.code,
        name: ev.stage.name,
        runs: 0,
        clears: 0,
        deaths: 0,
      };
      cur.runs += 1;
      if (ev.stage.outcome === 'clear') cur.clears += 1;
      if (ev.stage.outcome === 'death') cur.deaths += 1;
      byStage.set(ev.stage.id, cur);

      if (ev.loadout.tier && ev.loadout.tier in tierCounts) {
        tierCounts[ev.loadout.tier] += 1;
      }
      if (ev.stage.code.startsWith('D-') || ev.stage.areaLevel >= 41) {
        darkRuns += 1;
        darkWpnIlvlSum += ev.loadout.weaponIlvl;
        darkAvgIlvlSum += ev.loadout.avgIlvl;
      }
      const bossEffDps = ev.combat.stats[8];
      const modelStDps = ev.loadout.modelDps;
      const ratio =
        typeof bossEffDps === 'number' && bossEffDps > 0 && modelStDps > 0
          ? bossEffDps / modelStDps
          : ev.combat.stats[5];
      if (typeof ratio === 'number' && Number.isFinite(ratio) && ratio > 0) {
        bossDriftRatios.push(ratio);
      }
    }

    bossDriftRatios.sort((a, b) => a - b);
    const medianDriftRatio =
      bossDriftRatios.length > 0
        ? bossDriftRatios[Math.floor(bossDriftRatios.length / 2)]
        : null;
    const darkAvgWpnIlvl = darkRuns > 0 ? Number((darkWpnIlvlSum / darkRuns).toFixed(1)) : null;
    const darkAvgLoadoutIlvl =
      darkRuns > 0 ? Number((darkAvgIlvlSum / darkRuns).toFixed(1)) : null;
    const darkWpnGap =
      darkAvgWpnIlvl !== null && darkAvgLoadoutIlvl !== null
        ? Number((darkAvgWpnIlvl - darkAvgLoadoutIlvl).toFixed(1))
        : null;

    const stageRows = Array.from(byStage.values()).sort((a, b) =>
      a.code.localeCompare(b.code, undefined, { numeric: true })
    );

    return {
      total: filteredEvents.length,
      desktopTotal,
      touchTotal,
      uniqueSessions,
      clears,
      deaths,
      clearRate,
      versions,
      stageRows,
      tierCounts,
      darkRuns,
      darkAvgWpnIlvl,
      darkAvgLoadoutIlvl,
      darkWpnGap,
      medianDriftRatio,
    };
  }, [events, filteredEvents]);

  const buildLiveMarkdown = () => {
    if (!filteredEvents || filteredEvents.length === 0) return '';
    const records = convertTelemetryDocsToPlaytestRecords(filteredEvents);
    const deviceSuffix = deviceFilter === 'all' ? '' : ` · ${deviceFilter}`;
    const verLabel =
      versionFilter === 'all'
        ? includeLegacy
          ? 'all versions incl. legacy'
          : `bal >= ${MIN_VALID_TELEMETRY_VERSION}`
        : `bal ${versionFilter}`;
    const baseMd = formatPlaytestSummaryMarkdown(records, {
      title: `Winghound Live Telemetry (${verLabel}${deviceSuffix})`,
      status: 'COMPLETED',
      gameVersion: GAME_VERSION,
      balanceVersion:
        versionFilter === 'all'
          ? includeLegacy
            ? 'all-incl-legacy'
            : `>=${MIN_VALID_TELEMETRY_VERSION}`
          : versionFilter,
      buildId: BUILD_ID,
    });
    if (!summary) return baseMd;
    const tierLine = ['S+', 'S', 'A', 'B', 'C', 'D']
      .map((t) => `${t}: ${summary.tierCounts[t] ?? 0}`)
      .join(' · ');
    const darkLine =
      summary.darkRuns > 0 && summary.darkWpnGap !== null
        ? `${summary.darkRuns} runs | Avg Weapon iLvl ${summary.darkAvgWpnIlvl} vs Avg Loadout ${summary.darkAvgLoadoutIlvl} (${summary.darkWpnGap >= 0 ? '+' : ''}${summary.darkWpnGap} gap)`
        : '0 Endless Dark runs in filter';
    const driftLine =
      summary.medianDriftRatio !== null
        ? `${summary.medianDriftRatio.toFixed(2)}× live/model`
        : 'n/a';
    return `${baseMd}\n## Session 9 Telemetry Audit Rollup\n\n- **Tier Mix**: ${tierLine}\n- **Endless Dark Gear Gap**: ${darkLine}\n- **Median Combat/Boss DPS Drift**: ${driftLine}\n`;
  };

  const handleCopyLiveMd = async () => {
    const md = buildLiveMarkdown();
    if (!md) return;
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      handleExportLiveMd();
    }
  };

  const handleExportLiveMd = () => {
    const md = buildLiveMarkdown();
    if (!md) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    triggerTextDownload(
      `winghound-live-telemetry-${versionFilter}-${deviceFilter}-${stamp}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
  };

  const handleExportLiveNdjson = () => {
    if (!filteredEvents || filteredEvents.length === 0) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const ndjson = filteredEvents
      .map((e) => {
        const { createdAt: _ignored, ...clean } = e;
        return JSON.stringify(clean);
      })
      .join('\n');
    triggerTextDownload(
      `winghound-live-telemetry-${versionFilter}-${deviceFilter}-${stamp}.ndjson`,
      ndjson,
      'application/x-ndjson;charset=utf-8'
    );
  };

  return (
    <div className="pt-3 border-t border-[#222B3D] space-y-3">
      {/* Row 1: Anonymous Telemetry Opt-Out + Build Stamp */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2 text-xs text-[#CBD5E1] min-w-0">
          {telemetryEnabled ? (
            <Cloud className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
          ) : (
            <CloudOff className="w-3.5 h-3.5 text-[#64748B] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <strong className={telemetryEnabled ? 'text-emerald-300' : 'text-[#9AA5B8]'}>
                Anonymous Balance Telemetry
              </strong>
              <span className="font-mono-tabular text-[10px] text-[#64748B]">
                v{GAME_VERSION} · bal {BALANCE_VERSION} · {BUILD_ID} ({channel})
              </span>
            </div>
            <p className="text-[#9AA5B8] text-[11px] leading-snug mt-0.5">
              Sends anonymous stage clear/defeat &amp; build balance metrics only (zero personal info).
              {uploadedSessionCount > 0 && (
                <span className="font-mono-tabular text-emerald-300/90 ml-1.5">
                  · {uploadedSessionCount} sent this session
                </span>
              )}
            </p>
            {lastUploadError && (
              <p className="text-[10px] font-mono-tabular text-rose-300 mt-0.5 break-all">
                Last upload error: {lastUploadError}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={telemetryEnabled}
          onClick={onToggleTelemetry}
          className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            telemetryEnabled
              ? 'bg-emerald-500/18 border-emerald-400/70 text-emerald-200'
              : 'bg-[#182030] border-[#32405B] hover:border-emerald-400/50 text-[#9AA5B8]'
          }`}
        >
          {telemetryEnabled ? 'ON · Sharing Runs' : 'OFF · Opted Out'}
        </button>
      </div>

      {/* Row 2: Admin-Only Live Firestore Pull & Export */}
      <div className="rounded-lg bg-[#0D131E] border border-[#222E44] px-3 py-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CBD5E1]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#D4A048] shrink-0" />
            <span className="font-semibold text-[#F4EFE6]">Dev Live Telemetry Export</span>
            <span className="text-[#64748B]">·</span>
            <span className="text-[#9AA5B8]">
              {isAdmin
                ? `Signed in (${authUser?.email})`
                : `Project ${FIREBASE_PROJECT_ID}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin ? (
              <>
                <select
                  aria-label="Filter by balance version"
                  value={versionFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setVersionFilter(next);
                    void pullEvents(next, includeLegacy);
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#161F30] border border-[#32405B] text-[11px] font-mono-tabular text-[#E2E8F0]"
                >
                  <option value={BALANCE_VERSION}>bal {BALANCE_VERSION} (Current)</option>
                  <option value="all">
                    {includeLegacy
                      ? 'All Versions (incl. legacy)'
                      : `All Eligible (>= ${MIN_VALID_TELEMETRY_VERSION})`}
                  </option>
                  {(summary?.versions ?? [])
                    .filter((v) => v !== BALANCE_VERSION)
                    .map((v) => (
                      <option key={v} value={v}>
                        bal {v}
                      </option>
                    ))}
                </select>

                <label className="min-h-[34px] px-2 py-1 rounded-md bg-[#131B2A] border border-[#2C3A52] text-[11px] text-[#CBD5E1] flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={includeLegacy}
                    onChange={(e) => {
                      const nextLegacy = e.target.checked;
                      setIncludeLegacy(nextLegacy);
                      const nextVer = nextLegacy ? 'all' : versionFilter;
                      if (nextLegacy) setVersionFilter('all');
                      void pullEvents(nextVer, nextLegacy);
                    }}
                    className="accent-[#D4A048] cursor-pointer"
                  />
                  <span>Include legacy (&lt;{MIN_VALID_TELEMETRY_VERSION})</span>
                </label>

                <select
                  aria-label="Filter by input device class"
                  value={deviceFilter}
                  onChange={(e) =>
                    setDeviceFilter(e.target.value as 'all' | 'desktop' | 'touch')
                  }
                  className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#161F30] border border-[#32405B] text-[11px] font-mono-tabular text-[#E2E8F0]"
                >
                  <option value="all">All Devices</option>
                  <option value="desktop">Desktop Only</option>
                  <option value="touch">Touch / Mobile Only</option>
                </select>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleFetchEvents}
                  className="min-h-[34px] px-3 py-1 rounded-md bg-[#182438] hover:bg-[#22324D] disabled:opacity-50 border border-sky-400/50 text-[11px] font-semibold text-sky-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  <span>{loading ? 'Pulling...' : 'Pull Live Runs'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#181D29] hover:bg-[#232A3B] border border-[#2C3547] text-[11px] text-[#9AA5B8] hover:text-[#F4EFE6] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignIn}
                className="min-h-[34px] px-3 py-1 rounded-md bg-[#182030] hover:bg-[#222D44] disabled:opacity-50 border border-[#D4A048]/50 text-[11px] font-semibold text-[#F5B041] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3 h-3" />
                <span>{authBusy ? 'Signing in...' : 'Admin Sign-In'}</span>
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="text-[11px] text-rose-300 bg-rose-950/35 border border-rose-500/35 rounded-md px-2.5 py-1.5 break-all">
            {errorMsg}
          </div>
        )}

        {isAdmin && summary && (
          <div className="space-y-2 pt-1 border-t border-[#1D2638]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[#CBD5E1]">
                <span>
                  <strong className="text-[#F4EFE6]">{summary.total}</strong> runs
                </span>
                <span className="text-[#9AA5B8]">
                  ({summary.desktopTotal} desktop · {summary.touchTotal} touch)
                </span>
                <span>
                  <strong className="text-sky-300">{summary.uniqueSessions}</strong> sessions
                </span>
                <span>
                  <strong className="text-emerald-300">{summary.clearRate}%</strong> clear rate ({summary.clears}W / {summary.deaths}L)
                </span>
                {disregardedLegacyCount > 0 && (
                  <span className="text-[#64748B]">
                    · {disregardedLegacyCount} legacy (&lt;{MIN_VALID_TELEMETRY_VERSION}) ignored
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={summary.total === 0}
                  onClick={handleCopyLiveMd}
                  className="px-2.5 py-1 rounded-md bg-[#182438] hover:bg-[#22324D] disabled:opacity-40 border border-[#D4A048]/55 text-[11px] font-semibold text-[#F5B041] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <Check className="w-3 h-3 text-emerald-300" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copied ? 'Copied!' : 'Copy Summary'}</span>
                </button>
                <button
                  type="button"
                  disabled={summary.total === 0}
                  onClick={handleExportLiveMd}
                  className="px-2.5 py-1 rounded-md bg-[#182030] hover:bg-[#222D44] disabled:opacity-40 border border-[#32405B] hover:border-emerald-400 text-[11px] font-semibold text-[#E2E8F0] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3 h-3 text-emerald-300" />
                  <span>Export (.md)</span>
                </button>
                <button
                  type="button"
                  disabled={summary.total === 0}
                  onClick={handleExportLiveNdjson}
                  className="px-2.5 py-1 rounded-md bg-[#182030] hover:bg-[#222D44] disabled:opacity-40 border border-[#32405B] hover:border-sky-400 text-[11px] font-semibold text-[#E2E8F0] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3 h-3 text-sky-300" />
                  <span>NDJSON</span>
                </button>
              </div>
            </div>

            {summary.total > 0 && (
              <div className="rounded bg-[#111927] border border-[#22304A] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[10px] font-mono-tabular text-[#CBD5E1]">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span className="text-[#9AA5B8] uppercase tracking-wider">Tiers</span>
                  {(['S+', 'S', 'A', 'B', 'C', 'D'] as const).map((tier) => (
                    <span key={tier} className="text-[#E2E8F0]">
                      {tier}:{summary.tierCounts[tier] ?? 0}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span>
                    <span className="text-[#9AA5B8]">Dark Wpn Gap: </span>
                    {summary.darkRuns > 0 && summary.darkWpnGap !== null ? (
                      <strong
                        className={
                          summary.darkWpnGap <= -8 ? 'text-amber-300' : 'text-[#F4EFE6]'
                        }
                      >
                        {summary.darkAvgWpnIlvl} vs {summary.darkAvgLoadoutIlvl} (
                        {summary.darkWpnGap >= 0 ? '+' : ''}
                        {summary.darkWpnGap})
                      </strong>
                    ) : (
                      <span className="text-[#64748B]">0 runs</span>
                    )}
                  </span>
                  <span>
                    <span className="text-[#9AA5B8]">Med Drift: </span>
                    <strong className="text-sky-300">
                      {summary.medianDriftRatio !== null
                        ? `${summary.medianDriftRatio.toFixed(2)}×`
                        : 'n/a'}
                    </strong>
                  </span>
                </div>
              </div>
            )}

            {summary.stageRows.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {summary.stageRows.map((row) => {
                  const pct = row.runs > 0 ? Math.round((row.clears / row.runs) * 100) : 0;
                  return (
                    <div
                      key={row.code}
                      className="rounded bg-[#131B2A] border border-[#233049] px-2 py-1 text-[10px] font-mono-tabular flex items-center justify-between gap-1"
                    >
                      <span className="text-[#CBD5E1] truncate">{row.code}</span>
                      <span className={pct < 50 ? 'text-rose-300' : 'text-emerald-300'}>
                        {pct}% ({row.runs})
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
