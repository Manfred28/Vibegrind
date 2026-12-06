interface EldritchMawStratumBackdropProps {
  stratum: 1 | 2 | 3 | 4 | 5;
  hasRow2: boolean;
}

/**
 * Minimalist dark abyssal artwork for The Endless Dark section of the Descent Map.
 *
 * Bridges directly out of Act 4's fractured bedrock ceiling (Stratum I top seam) into
 * pure minimalist obsidian void, then progressively traces the colossal hand-inked
 * outline of an eldritch leviathan's maw across each 10-level stratum (I → V).
 *
 * Outer contour endpoints align vertically across stratum boundaries so the 5 strata
 * read as one continuous abyssal descent beneath the geological cross-section.
 */
export function EldritchMawStratumBackdrop({
  stratum,
  hasRow2,
}: EldritchMawStratumBackdropProps) {
  const gradPrefix = `maw-s${stratum}`;

  // Subtle desaturated rim palettes matching each stratum's cartographic accent
  const strokeColor =
    stratum === 1
      ? '#94A3D6'
      : stratum === 2
        ? '#A798E8'
        : stratum === 3
          ? '#8AC6C4'
          : stratum === 4
            ? '#C898E4'
            : '#D8B26C';

  const irisColor =
    stratum === 5
      ? '#EBC476'
      : stratum === 4
        ? '#E879F9'
        : stratum === 3
          ? '#5EEAD4'
          : '#C4B5FD';

  return (
    <svg
      viewBox="0 0 1000 440"
      preserveAspectRatio={hasRow2 ? 'none' : 'xMidYMin slice'}
      className="pointer-events-none select-none absolute inset-0 w-full h-full"
      aria-hidden="true"
    >
      <defs>
        {/* Minimalist obsidian depth gradient per stratum (seamless top-to-bottom stitching) */}
        <linearGradient id={`${gradPrefix}-bg`} x1="0" y1="0" x2="0" y2="1">
          {stratum === 1 && (
            <>
              <stop offset="0%" stopColor="#08070E" />
              <stop offset="22%" stopColor="#05060D" />
              <stop offset="100%" stopColor="#04050B" />
            </>
          )}
          {stratum === 2 && (
            <>
              <stop offset="0%" stopColor="#04050B" />
              <stop offset="55%" stopColor="#05050D" />
              <stop offset="100%" stopColor="#03040A" />
            </>
          )}
          {stratum === 3 && (
            <>
              <stop offset="0%" stopColor="#03040A" />
              <stop offset="55%" stopColor="#04060B" />
              <stop offset="100%" stopColor="#030409" />
            </>
          )}
          {stratum === 4 && (
            <>
              <stop offset="0%" stopColor="#030409" />
              <stop offset="55%" stopColor="#05030B" />
              <stop offset="100%" stopColor="#020207" />
            </>
          )}
          {stratum === 5 && (
            <>
              <stop offset="0%" stopColor="#020207" />
              <stop offset="60%" stopColor="#030208" />
              <stop offset="100%" stopColor="#010104" />
            </>
          )}
        </linearGradient>

        {/* Faint radial ambient void depth (very low intensity — minimalist restraint) */}
        <radialGradient id={`${gradPrefix}-glow`} cx="50%" cy={stratum === 5 ? '76%' : '50%'} r="55%">
          <stop offset="0%" stopColor={strokeColor} stopOpacity={stratum === 1 ? '0.03' : stratum === 5 ? '0.075' : '0.048'} />
          <stop offset="65%" stopColor={strokeColor} stopOpacity="0.012" />
          <stop offset="100%" stopColor="#020206" stopOpacity="0" />
        </radialGradient>

        {stratum === 5 && (
          <radialGradient id={`${gradPrefix}-throat`} cx="50%" cy="84%" r="36%">
            <stop offset="0%" stopColor="#000002" stopOpacity="0.96" />
            <stop offset="58%" stopColor="#020206" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#020206" stopOpacity="0" />
          </radialGradient>
        )}
      </defs>

      {/* Base minimalist obsidian canvas */}
      <rect x="0" y="0" width="1000" height="440" fill={`url(#${gradPrefix}-bg)`} />
      <rect x="0" y="0" width="1000" height="440" fill={`url(#${gradPrefix}-glow)`} />

      {/* Whisper-faint minimalist depth hairlines (echoes cartographic drafting without clutter) */}
      <g stroke={strokeColor} strokeOpacity="0.045" strokeWidth="1">
        <line x1="0" y1="220" x2="1000" y2="220" strokeDasharray="3 14" />
        <line x1="500" y1="0" x2="500" y2="440" strokeDasharray="2 18" />
      </g>

      {/* Sparse distant pinpoint void motes */}
      <g fill={strokeColor}>
        <circle cx="192" cy="84" r="1.1" opacity="0.22" />
        <circle cx="348" cy="198" r="0.9" opacity="0.16" />
        <circle cx="642" cy="112" r="1.2" opacity="0.20" />
        <circle cx="814" cy="248" r="1.0" opacity="0.18" />
        <circle cx="468" cy="346" r="0.9" opacity="0.15" />
        <circle cx="718" cy="378" r="1.1" opacity="0.20" />
        <circle cx="238" cy="362" r="0.85" opacity="0.14" />
      </g>

      {/* ===================== STRATUM I (Depths 1–10): MINIMALIST DARK BREACH ===================== */}
      {stratum === 1 && (
        <g>
          {/* Fractured bedrock underside lip transitioning cleanly out of Act 4's cavern floor */}
          <path
            d="M 0 0 L 1000 0 L 1000 22 Q 920 34 855 18 Q 770 30 692 14 Q 605 26 515 11 Q 422 25 334 15 Q 245 31 162 17 Q 76 28 0 19 Z"
            fill="#110B0E"
            opacity="0.72"
          />
          <path
            d="M 0 19 Q 76 28 162 17 Q 245 31 334 15 Q 422 25 515 11 Q 605 26 692 14 Q 770 30 855 18 Q 920 34 1000 22"
            fill="none"
            stroke="#574147"
            strokeOpacity="0.34"
            strokeWidth="1.2"
          />

          {/* Barely-perceptible sweeping outer contour whisper starting at the extreme flanks */}
          <g fill="none" stroke={strokeColor} strokeLinecap="round">
            <path
              d="M 6 190 C 28 275, 42 360, 52 440"
              strokeOpacity="0.15"
              strokeWidth="1.2"
            />
            <path
              d="M 994 190 C 972 275, 958 360, 948 440"
              strokeOpacity="0.15"
              strokeWidth="1.2"
            />
            <path
              d="M 24 275 C 46 335, 60 390, 68 440"
              strokeOpacity="0.07"
              strokeWidth="0.85"
            />
            <path
              d="M 976 275 C 954 335, 940 390, 932 440"
              strokeOpacity="0.07"
              strokeWidth="0.85"
            />
          </g>
        </g>
      )}

      {/* ===================== STRATUM II (Depths 11–20): OUTER MANDIBLES & FIRST GAZE ===================== */}
      {stratum === 2 && (
        <g>
          {/* Sweeping outer cranial/mandible ridges seamlessly extending from Stratum I (x=52 / 948 -> x=78 / 922) */}
          <g fill="none" stroke={strokeColor} strokeLinecap="round">
            <path
              d="M 52 0 C 66 115, 98 228, 78 440"
              strokeOpacity="0.26"
              strokeWidth="1.5"
            />
            <path
              d="M 948 0 C 934 115, 902 228, 922 440"
              strokeOpacity="0.26"
              strokeWidth="1.5"
            />
            {/* Secondary inner contour echo */}
            <path
              d="M 68 0 C 86 125, 118 240, 102 440"
              strokeOpacity="0.12"
              strokeWidth="0.95"
            />
            <path
              d="M 932 0 C 914 125, 882 240, 898 440"
              strokeOpacity="0.12"
              strokeWidth="0.95"
            />
            {/* Subtle brow arch hints curving over the upper flanks */}
            <path
              d="M 74 118 Q 190 74 318 92"
              strokeOpacity="0.13"
              strokeWidth="1.0"
            />
            <path
              d="M 926 118 Q 810 74 682 92"
              strokeOpacity="0.13"
              strokeWidth="1.0"
            />
            {/* Fine lateral abyssal gill-slits */}
            <path d="M 16 145 Q 48 182 32 238" strokeOpacity="0.14" strokeWidth="0.9" />
            <path d="M 12 248 Q 44 286 28 342" strokeOpacity="0.12" strokeWidth="0.9" />
            <path d="M 984 145 Q 952 182 968 238" strokeOpacity="0.14" strokeWidth="0.9" />
            <path d="M 988 248 Q 956 286 972 342" strokeOpacity="0.12" strokeWidth="0.9" />
          </g>

          {/* First pair of ghostly slit-eyes emerging along the dark upper flanks */}
          <g transform="translate(178, 178) rotate(14)">
            <path
              d="M -28 0 Q 0 -13 28 0 Q 0 13 -28 0 Z"
              fill="#020206"
              fillOpacity="0.72"
              stroke={strokeColor}
              strokeOpacity="0.34"
              strokeWidth="1.15"
            />
            <path
              d="M -22 -10 Q 0 -20 22 -10"
              fill="none"
              stroke={strokeColor}
              strokeOpacity="0.16"
              strokeWidth="0.8"
            />
            <path d="M 0 -7 Q 2.4 0 0 7 Q -2.4 0 0 -7 Z" fill={irisColor} fillOpacity="0.42" />
          </g>
          <g transform="translate(822, 178) rotate(-14)">
            <path
              d="M -28 0 Q 0 -13 28 0 Q 0 13 -28 0 Z"
              fill="#020206"
              fillOpacity="0.72"
              stroke={strokeColor}
              strokeOpacity="0.34"
              strokeWidth="1.15"
            />
            <path
              d="M -22 -10 Q 0 -20 22 -10"
              fill="none"
              stroke={strokeColor}
              strokeOpacity="0.16"
              strokeWidth="0.8"
            />
            <path d="M 0 -7 Q 2.4 0 0 7 Q -2.4 0 0 -7 Z" fill={irisColor} fillOpacity="0.42" />
          </g>
        </g>
      )}

      {/* ===================== STRATUM III (Depths 21–30): UPPER MAW ARCH & NEEDLE-FANGS ===================== */}
      {stratum === 3 && (
        <g>
          {/* Outer jaw walls connecting smoothly from Stratum II (x=78 / 922 -> x=104 / 896) */}
          <g fill="none" stroke={strokeColor} strokeLinecap="round">
            <path
              d="M 78 0 C 72 145, 92 285, 104 440"
              strokeOpacity="0.30"
              strokeWidth="1.6"
            />
            <path
              d="M 922 0 C 928 145, 908 285, 896 440"
              strokeOpacity="0.30"
              strokeWidth="1.6"
            />
            {/* Sweeping upper palatine vault arch spanning across top of Stratum III */}
            <path
              d="M 78 52 C 215 10, 368 4, 500 12 C 632 4, 785 10, 922 52"
              strokeOpacity="0.28"
              strokeWidth="1.45"
            />
            <path
              d="M 96 86 C 232 40, 375 30, 500 38 C 625 30, 768 40, 904 86"
              strokeOpacity="0.12"
              strokeWidth="0.95"
            />
          </g>

          {/* Upper curved needle-fang silhouettes descending cleanly from the upper vault */}
          <g
            fill="#020307"
            fillOpacity="0.72"
            stroke={strokeColor}
            strokeOpacity="0.32"
            strokeWidth="1.2"
            strokeLinejoin="round"
          >
            {/* Left upper crescent fangs */}
            <path d="M 118 38 Q 148 92 174 142 Q 134 104 102 48 Z" />
            <path d="M 218 22 Q 240 68 256 108 Q 224 76 198 28 Z" />
            <path d="M 332 14 Q 346 50 356 80 Q 332 56 314 16 Z" />
            <path d="M 442 12 Q 450 38 455 58 Q 438 40 426 12 Z" />
            {/* Right upper crescent fangs */}
            <path d="M 558 12 Q 550 38 545 58 Q 562 40 574 12 Z" />
            <path d="M 668 14 Q 654 50 644 80 Q 668 56 686 16 Z" />
            <path d="M 782 22 Q 760 68 744 108 Q 776 76 802 28 Z" />
            <path d="M 882 38 Q 852 92 826 142 Q 866 104 898 48 Z" />
            {/* Lateral cheek tusks curving gently inward */}
            <path d="M 80 238 Q 132 252 176 282 Q 124 274 86 274 Z" />
            <path d="M 920 238 Q 868 252 824 282 Q 876 274 914 274 Z" />
          </g>

          {/* Subtle recessed pharyngeal contour ribs */}
          <g fill="none" stroke={strokeColor} strokeOpacity="0.10" strokeWidth="0.9">
            <path d="M 122 332 Q 500 282 878 332" strokeDasharray="10 14" />
            <path d="M 112 396 Q 500 350 888 396" />
          </g>
        </g>
      )}

      {/* ===================== STRATUM IV (Depths 31–40): NARROWING GULLET, INNER FANGS & WATCHING EYES ===================== */}
      {stratum === 4 && (
        <g>
          {/* Narrowing gullet walls continuing smoothly from Stratum III (x=104 / 896 -> x=138 / 862) */}
          <g fill="none" stroke={strokeColor} strokeLinecap="round">
            <path
              d="M 104 0 C 110 145, 126 290, 138 440"
              strokeOpacity="0.34"
              strokeWidth="1.7"
            />
            <path
              d="M 896 0 C 890 145, 874 290, 862 440"
              strokeOpacity="0.34"
              strokeWidth="1.7"
            />
            {/* Outer skeletal rib echoes */}
            <path d="M 64 0 C 74 155, 92 295, 102 440" strokeOpacity="0.14" strokeWidth="1.0" />
            <path d="M 936 0 C 926 155, 908 295, 898 440" strokeOpacity="0.14" strokeWidth="1.0" />
            {/* Deep concentric sunken throat-ribs spanning across the dark void */}
            <path d="M 114 96 Q 500 44 886 96" strokeOpacity="0.11" strokeWidth="1.0" />
            <path d="M 122 224 Q 500 176 878 224" strokeOpacity="0.10" strokeWidth="0.95" strokeDasharray="12 12" />
            <path d="M 132 356 Q 500 310 868 356" strokeOpacity="0.12" strokeWidth="1.0" />
          </g>

          {/* Opposing lateral interlocking gullet fangs */}
          <g
            fill="#020206"
            fillOpacity="0.76"
            stroke={strokeColor}
            strokeOpacity="0.34"
            strokeWidth="1.2"
            strokeLinejoin="round"
          >
            {/* Left wall inward fangs */}
            <path d="M 108 64 Q 168 86 210 124 Q 152 112 112 102 Z" />
            <path d="M 118 208 Q 178 222 222 254 Q 162 248 122 244 Z" />
            <path d="M 130 344 Q 186 348 226 372 Q 170 374 134 378 Z" />
            {/* Right wall inward fangs */}
            <path d="M 892 64 Q 832 86 790 124 Q 848 112 888 102 Z" />
            <path d="M 882 208 Q 822 222 778 254 Q 838 248 878 244 Z" />
            <path d="M 870 344 Q 814 348 774 372 Q 830 374 866 378 Z" />
          </g>

          {/* Four peripheral watching slit-eyes awakening along the abyssal flanks */}
          {[
            { x: 56, y: 146, rx: 22, ry: 8.5, rot: 20 },
            { x: 944, y: 146, rx: 22, ry: 8.5, rot: -20 },
            { x: 68, y: 318, rx: 19, ry: 7.5, rot: 14 },
            { x: 932, y: 318, rx: 19, ry: 7.5, rot: -14 },
          ].map((e, i) => (
            <g key={i} transform={`translate(${e.x}, ${e.y}) rotate(${e.rot})`}>
              <path
                d={`M ${-e.rx} 0 Q 0 ${-e.ry * 1.5} ${e.rx} 0 Q 0 ${e.ry * 1.5} ${-e.rx} 0 Z`}
                fill="#020206"
                fillOpacity="0.82"
                stroke={strokeColor}
                strokeOpacity="0.38"
                strokeWidth="1.1"
              />
              <path
                d={`M 0 ${-e.ry * 0.85} Q 2.1 0 0 ${e.ry * 0.85} Q -2.1 0 0 ${-e.ry * 0.85} Z`}
                fill={irisColor}
                fillOpacity="0.52"
              />
            </g>
          ))}
        </g>
      )}

      {/* ===================== STRATUM V (Depths 41–50): FULL ELDRITCH MAW & EVENT HORIZON THROAT ===================== */}
      {stratum === 5 && (
        <g>
          {/* Pitch-black Event Horizon gullet cavity at the base of the Descent Map */}
          <ellipse cx="500" cy="368" rx="340" ry="155" fill={`url(#${gradPrefix}-throat)`} />

          {/* Lower colossal jaw arch seamlessly connecting from Stratum IV (x=138 / 862) and closing across bottom */}
          <g fill="none" stroke={strokeColor} strokeLinecap="round">
            <path
              d="M 138 0 C 152 178, 224 356, 500 416 C 776 356, 848 178, 862 0"
              strokeOpacity="0.40"
              strokeWidth="1.85"
            />
            <path
              d="M 102 0 C 118 205, 198 386, 500 434 C 802 386, 882 205, 898 0"
              strokeOpacity="0.18"
              strokeWidth="1.05"
            />
            {/* Concentric Event Horizon throat rings converging near Depth 50 */}
            <ellipse cx="500" cy="366" rx="225" ry="74" strokeOpacity="0.14" strokeWidth="1.0" />
            <ellipse
              cx="500"
              cy="372"
              rx="145"
              ry="46"
              strokeOpacity="0.20"
              strokeWidth="1.05"
              strokeDasharray="10 10"
            />
            <ellipse cx="500" cy="376" rx="78" ry="24" strokeOpacity="0.24" strokeWidth="1.1" />
          </g>

          {/* Subtle radiating abyssal tendril-ribs spiraling gently into the Event Horizon throat */}
          <g fill="none" stroke={strokeColor} strokeOpacity="0.12" strokeWidth="0.9">
            <path d="M 185 110 Q 320 225 432 356" />
            <path d="M 815 110 Q 680 225 568 356" />
            <path d="M 275 24 Q 382 185 462 346" />
            <path d="M 725 24 Q 618 185 538 346" />
          </g>

          {/* Colossal interlocking lower & corner fangs framing the Event Horizon maw */}
          <g
            fill="#010104"
            fillOpacity="0.86"
            stroke={strokeColor}
            strokeOpacity="0.42"
            strokeWidth="1.3"
            strokeLinejoin="round"
          >
            {/* Left jaw ascending fangs */}
            <path d="M 148 84 Q 204 108 242 146 Q 184 134 152 122 Z" />
            <path d="M 178 228 Q 238 226 286 248 Q 228 258 192 264 Z" />
            <path d="M 248 338 Q 294 298 332 276 Q 304 322 278 358 Z" />
            <path d="M 352 388 Q 378 344 398 318 Q 390 364 382 400 Z" />
            <path d="M 442 410 Q 454 374 462 352 Q 466 386 468 414 Z" />
            {/* Right jaw ascending fangs */}
            <path d="M 558 410 Q 546 374 538 352 Q 534 386 532 414 Z" />
            <path d="M 648 388 Q 622 344 602 318 Q 610 364 618 400 Z" />
            <path d="M 752 338 Q 706 298 668 276 Q 696 322 722 358 Z" />
            <path d="M 822 228 Q 762 226 714 248 Q 772 258 808 264 Z" />
            <path d="M 852 84 Q 796 108 758 146 Q 816 134 848 122 Z" />
          </g>

          {/* Crown of six awakened spectral slit-eyes watching the Event Horizon */}
          {[
            { x: 64, y: 98, rx: 24, ry: 9, rot: 24 },
            { x: 936, y: 98, rx: 24, ry: 9, rot: -24 },
            { x: 86, y: 232, rx: 20, ry: 7.5, rot: 16 },
            { x: 914, y: 232, rx: 20, ry: 7.5, rot: -16 },
            { x: 142, y: 356, rx: 17, ry: 6.5, rot: -18 },
            { x: 858, y: 356, rx: 17, ry: 6.5, rot: 18 },
          ].map((e, i) => (
            <g key={i} transform={`translate(${e.x}, ${e.y}) rotate(${e.rot})`}>
              <path
                d={`M ${-e.rx} 0 Q 0 ${-e.ry * 1.5} ${e.rx} 0 Q 0 ${e.ry * 1.5} ${-e.rx} 0 Z`}
                fill="#010104"
                fillOpacity="0.88"
                stroke={strokeColor}
                strokeOpacity="0.46"
                strokeWidth="1.15"
              />
              <path
                d={`M 0 ${-e.ry * 0.88} Q 2.2 0 0 ${e.ry * 0.88} Q -2.2 0 0 ${-e.ry * 0.88} Z`}
                fill={irisColor}
                fillOpacity="0.68"
              />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
