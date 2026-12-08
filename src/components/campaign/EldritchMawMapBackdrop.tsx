import { useState } from 'react';
import { getDarkBandVisual, type EndlessDarkBandVisual } from './descentMapLayout';

interface EldritchMawStratumBackdropProps {
  stratum: 1 | 2 | 3 | 4 | 5;
  hasRow2: boolean;
}

function CosmicBandPanel({
  visual,
  isTopHalf,
  isBottomHalf,
}: {
  visual: EndlessDarkBandVisual;
  isTopHalf: boolean;
  isBottomHalf: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const { band, strokeHex, lureCoreHex, lureHaloHex } = visual;
  const gradId = `cosmic-band-lure-${band}`;

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Deep cosmic fallback base (Zero-Broken-Image Policy) */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to bottom, ${visual.topSeamHex} 0%, ${visual.bottomSeamHex} 100%)`,
        }}
      />

      {/* Bespoke rock-free outer-space Angler-Cat illustration */}
      {!imgFailed && (
        <img
          src={visual.imageUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover"
          style={{
            objectPosition: visual.imagePosition,
            transform: `scale(${visual.imageScale})`,
            opacity: visual.imageOpacity,
            filter: visual.imageFilter,
          }}
        />
      )}

      {/* Calibrated cosmic depth wash & calm waypoint readability scrim */}
      <div
        className="absolute inset-0"
        style={{ background: visual.bandWash }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            band >= 7
              ? 'radial-gradient(ellipse at 54% 50%, rgba(2, 3, 8, 0.34) 0%, rgba(2, 2, 7, 0.14) 56%, rgba(1, 1, 5, 0.54) 100%)'
              : 'radial-gradient(ellipse at 54% 50%, rgba(4, 7, 16, 0.22) 0%, rgba(3, 5, 13, 0.08) 58%, rgba(2, 4, 10, 0.40) 100%)',
        }}
      />

      {/* Seamless vertical seam feathers between every 5-stage band */}
      <div
        className={`absolute inset-x-0 top-0 ${isTopHalf ? 'h-11' : 'h-12'}`}
        style={{
          background: `linear-gradient(to bottom, ${visual.topSeamHex} 0%, transparent 100%)`,
        }}
      />
      <div
        className={`absolute inset-x-0 bottom-0 ${isBottomHalf ? 'h-11' : 'h-12'}`}
        style={{
          background: `linear-gradient(to top, ${visual.bottomSeamHex} 0%, transparent 100%)`,
        }}
      />

      {/* Restrained cosmic-space astrolabe & angler-cat filament overlay (evolves every 5 stages!) */}
      <svg
        viewBox="0 0 1000 220"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={lureCoreHex} stopOpacity="0.56" />
            <stop offset="40%" stopColor={lureHaloHex} stopOpacity="0.20" />
            <stop offset="100%" stopColor={lureHaloHex} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle celestial chart meridian lines */}
        <g stroke={strokeHex} strokeOpacity="0.055" strokeWidth="1">
          <line x1="0" y1="110" x2="1000" y2="110" strokeDasharray="3 16" />
          <line x1="500" y1="0" x2="500" y2="220" strokeDasharray="2 16" />
        </g>

        {/* Drifting pinpoint starlight / cosmic spores */}
        <g fill={lureCoreHex}>
          <circle cx="146" cy="48" r="1.15" opacity="0.28" />
          <circle cx="312" cy="144" r="0.95" opacity="0.22" />
          <circle cx="654" cy="56" r="1.25" opacity="0.26" />
          <circle cx="842" cy="156" r="1.05" opacity="0.24" />
          <circle cx="486" cy="182" r="0.9" opacity="0.20" />
          <circle cx="758" cy="192" r="1.1" opacity="0.22" />
        </g>

        {/* Band 1 (D1–5): Open outer space + faint antique-brass astrolabe arc */}
        {band === 1 && (
          <g fill="none" stroke="#DFC088" strokeOpacity="0.16" strokeWidth="1.0">
            <ellipse cx="500" cy="48" rx="340" ry="126" strokeDasharray="8 12" />
            <ellipse cx="500" cy="48" rx="220" ry="82" />
          </g>
        )}

        {/* Band 2 (D6–10): First distant celestial star-lure glimmer & whisper whisker tips */}
        {band === 2 && (
          <g>
            <circle cx="500" cy="166" r="30" fill={`url(#${gradId})`} />
            <g fill="none" stroke={strokeHex} strokeLinecap="round">
              <path d="M 16 178 Q 92 158 172 170" strokeOpacity="0.18" strokeWidth="1.0" />
              <path d="M 984 178 Q 908 158 828 170" strokeOpacity="0.18" strokeWidth="1.0" />
            </g>
          </g>
        )}

        {/* Band 3 (D11–15): Sweeping star-beaded cosmic cat whiskers awaken */}
        {band === 3 && (
          <g>
            <g fill="none" stroke={strokeHex} strokeLinecap="round">
              <path d="M 14 94 Q 118 68 232 88" strokeOpacity="0.24" strokeWidth="1.15" />
              <path d="M 8 152 Q 112 132 216 146" strokeOpacity="0.18" strokeWidth="0.95" />
              <path d="M 986 94 Q 882 68 768 88" strokeOpacity="0.24" strokeWidth="1.15" />
              <path d="M 992 152 Q 888 132 784 146" strokeOpacity="0.18" strokeWidth="0.95" />
            </g>
            <g fill={lureCoreHex} fillOpacity="0.50">
              <circle cx="122" cy="79" r="1.6" />
              <circle cx="178" cy="83" r="1.2" />
              <circle cx="878" cy="79" r="1.6" />
              <circle cx="822" cy="83" r="1.2" />
            </g>
          </g>
        )}

        {/* Band 4 (D16–20): Moon-lavender angler lure bloom & deeper twilight whiskers */}
        {band === 4 && (
          <g>
            <circle cx="566" cy="118" r="36" fill={`url(#${gradId})`} />
            <g fill="none" stroke={strokeHex} strokeLinecap="round">
              <path d="M 10 82 Q 118 62 238 86" strokeOpacity="0.26" strokeWidth="1.15" />
              <path d="M 14 146 Q 118 134 224 152" strokeOpacity="0.22" strokeWidth="1.0" />
              <path d="M 990 82 Q 882 62 762 86" strokeOpacity="0.26" strokeWidth="1.15" />
              <path d="M 986 146 Q 882 134 776 152" strokeOpacity="0.22" strokeWidth="1.0" />
            </g>
          </g>
        )}

        {/* Band 5 (D21–25): Ghost-teal dorsal lure bloom & four-eyed cosmic brow */}
        {band === 5 && (
          <g>
            <circle cx="696" cy="136" r="38" fill={`url(#${gradId})`} />
            <g fill="none" stroke={strokeHex} strokeLinecap="round">
              <path d="M 12 126 Q 124 98 242 122" strokeOpacity="0.26" strokeWidth="1.15" />
              <path d="M 988 126 Q 876 98 758 122" strokeOpacity="0.26" strokeWidth="1.15" />
            </g>
            <g fill={lureCoreHex} fillOpacity="0.54">
              <circle cx="128" cy="112" r="1.65" />
              <circle cx="872" cy="112" r="1.65" />
            </g>
          </g>
        )}

        {/* Band 6 (D26–30): Star-beaded whisker arcs framing the upper cosmic fang vault */}
        {band === 6 && (
          <g>
            <g fill="none" stroke={strokeHex} strokeLinecap="round">
              <path d="M 8 68 Q 116 56 226 84" strokeOpacity="0.28" strokeWidth="1.2" />
              <path d="M 16 146 Q 124 138 220 164" strokeOpacity="0.22" strokeWidth="1.0" />
              <path d="M 992 68 Q 884 56 774 84" strokeOpacity="0.28" strokeWidth="1.2" />
              <path d="M 984 146 Q 876 138 780 164" strokeOpacity="0.22" strokeWidth="1.0" />
            </g>
            <g fill={lureCoreHex} fillOpacity="0.52">
              <circle cx="118" cy="64" r="1.6" />
              <circle cx="882" cy="64" r="1.6" />
            </g>
          </g>
        )}

        {/* Band 7 (D31–35): Broken brass astrolabe arcs & amethyst outer-space whiskers */}
        {band === 7 && (
          <g>
            <g fill="none" stroke={strokeHex} strokeLinecap="round">
              <path d="M 12 96 Q 120 74 236 92" strokeOpacity="0.26" strokeWidth="1.15" />
              <path d="M 10 160 Q 116 144 224 156" strokeOpacity="0.20" strokeWidth="1.0" />
              <path d="M 988 96 Q 880 74 764 92" strokeOpacity="0.26" strokeWidth="1.15" />
              <path d="M 990 160 Q 884 144 776 156" strokeOpacity="0.20" strokeWidth="1.0" />
            </g>
            <ellipse
              cx="500"
              cy="126"
              rx="255"
              ry="84"
              fill="none"
              stroke="#DFC088"
              strokeOpacity="0.12"
              strokeWidth="0.95"
              strokeDasharray="10 14"
            />
          </g>
        )}

        {/* Band 8 (D36–40): Gravitational Event Horizon ring preview & deeper flank whiskers */}
        {band === 8 && (
          <g>
            <g fill="none" stroke={strokeHex} strokeLinecap="round">
              <ellipse cx="500" cy="134" rx="232" ry="74" strokeOpacity="0.14" strokeWidth="1.0" />
              <ellipse
                cx="500"
                cy="134"
                rx="146"
                ry="48"
                strokeOpacity="0.18"
                strokeWidth="1.0"
                strokeDasharray="8 12"
              />
              <path d="M 14 78 Q 114 92 214 84" strokeOpacity="0.26" strokeWidth="1.15" />
              <path d="M 986 78 Q 886 92 786 84" strokeOpacity="0.26" strokeWidth="1.15" />
            </g>
          </g>
        )}

        {/* Band 9 (D41–45): Gilded Event Horizon angler lure & sweeping golden whiskers */}
        {band === 9 && (
          <g>
            <circle cx="372" cy="76" r="38" fill={`url(#${gradId})`} />
            <g fill="none" stroke={strokeHex} strokeLinecap="round">
              <path d="M 12 86 Q 124 68 242 94" strokeOpacity="0.30" strokeWidth="1.2" />
              <path d="M 8 158 Q 118 142 232 152" strokeOpacity="0.24" strokeWidth="1.05" />
              <path d="M 988 86 Q 876 68 758 94" strokeOpacity="0.30" strokeWidth="1.2" />
              <path d="M 992 158 Q 882 142 768 152" strokeOpacity="0.24" strokeWidth="1.05" />
            </g>
            <g fill={lureCoreHex} fillOpacity="0.58">
              <circle cx="132" cy="78" r="1.7" />
              <circle cx="868" cy="78" r="1.7" />
            </g>
          </g>
        )}

        {/* Band 10 (D46–50): Event Horizon Crown astrolabe rings & golden whiskers */}
        {band === 10 && (
          <g>
            <g fill="none" stroke={strokeHex} strokeLinecap="round">
              <ellipse cx="500" cy="108" rx="224" ry="74" strokeOpacity="0.16" strokeWidth="1.0" />
              <ellipse
                cx="500"
                cy="108"
                rx="148"
                ry="48"
                strokeOpacity="0.22"
                strokeWidth="1.05"
                strokeDasharray="10 10"
              />
              <ellipse cx="500" cy="108" rx="82" ry="28" strokeOpacity="0.26" strokeWidth="1.05" />
              <path d="M 16 68 Q 124 56 232 76" strokeOpacity="0.28" strokeWidth="1.15" />
              <path d="M 24 148 Q 124 128 220 124" strokeOpacity="0.22" strokeWidth="1.0" />
              <path d="M 984 68 Q 876 56 768 76" strokeOpacity="0.28" strokeWidth="1.15" />
              <path d="M 976 148 Q 876 128 780 124" strokeOpacity="0.22" strokeWidth="1.0" />
            </g>
            <g fill={lureCoreHex} fillOpacity="0.60">
              <circle cx="122" cy="64" r="1.65" />
              <circle cx="878" cy="64" r="1.65" />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

/**
 * Iterative Cosmic-Space Angler-Cat artwork for The Endless Dark section of the Descent Map.
 *
 * Evolves every 5 stages (matching each newly unfolded 5-stage row on the map: Bands 1–10
 * across Depths 1–50), progressing cleanly from open starlight & brass astrolabes through
 * shadowy whiskers, moon-lures, four-eyed deep-space angler brows, and finally the full
 * tarnished-gold Event Horizon Angler-Cat Maw—with zero cavern rocks or wall clutter.
 */
export function EldritchMawStratumBackdrop({
  stratum,
  hasRow2,
}: EldritchMawStratumBackdropProps) {
  const row1Band = (stratum * 2 - 1) as 1 | 3 | 5 | 7 | 9;
  const row2Band = (stratum * 2) as 2 | 4 | 6 | 8 | 10;
  const band1Visual = getDarkBandVisual(row1Band);
  const band2Visual = getDarkBandVisual(row2Band);

  if (!hasRow2) {
    return (
      <div
        className="pointer-events-none select-none absolute inset-0 w-full h-full overflow-hidden"
        aria-hidden="true"
      >
        <CosmicBandPanel visual={band1Visual} isTopHalf={true} isBottomHalf={true} />
      </div>
    );
  }

  return (
    <div
      className="pointer-events-none select-none absolute inset-0 w-full h-full overflow-hidden flex flex-col"
      aria-hidden="true"
    >
      <div className="relative w-full h-1/2">
        <CosmicBandPanel visual={band1Visual} isTopHalf={true} isBottomHalf={false} />
      </div>
      <div className="relative w-full h-1/2">
        <CosmicBandPanel visual={band2Visual} isTopHalf={false} isBottomHalf={true} />
      </div>
    </div>
  );
}
