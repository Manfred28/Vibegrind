import type { CSSProperties } from 'react';

export interface ForgeSparkPalette {
  coreHex: string;
  sparkHex: string;
  ringRgba: string;
  glowRgba: string;
}

const SPARK_VECTORS: ReadonlyArray<{
  dx: number;
  dy: number;
  rot: number;
  len: number;
  delayMs: number;
}> = [
  { dx: -138, dy: -74, rot: -152, len: 18, delayMs: 0 },
  { dx: -112, dy: -108, rot: -136, len: 14, delayMs: 12 },
  { dx: -76, dy: -128, rot: -120, len: 20, delayMs: 0 },
  { dx: -34, dy: -142, rot: -104, len: 16, delayMs: 18 },
  { dx: 12, dy: -146, rot: -86, len: 19, delayMs: 6 },
  { dx: 56, dy: -134, rot: -68, len: 15, delayMs: 16 },
  { dx: 96, dy: -116, rot: -50, len: 21, delayMs: 0 },
  { dx: 132, dy: -82, rot: -32, len: 17, delayMs: 10 },
  { dx: 152, dy: -36, rot: -14, len: 15, delayMs: 22 },
  { dx: 148, dy: 18, rot: 8, len: 14, delayMs: 14 },
  { dx: 118, dy: 68, rot: 30, len: 13, delayMs: 26 },
  { dx: 64, dy: 84, rot: 54, len: 12, delayMs: 20 },
  { dx: -68, dy: 82, rot: 130, len: 12, delayMs: 18 },
  { dx: -124, dy: 58, rot: 156, len: 14, delayMs: 24 },
  { dx: -152, dy: 10, rot: 176, len: 16, delayMs: 8 },
  { dx: -146, dy: -34, rot: -168, len: 15, delayMs: 14 },
  { dx: -44, dy: -88, rot: -116, len: 11, delayMs: 32 },
  { dx: 48, dy: -84, rot: -60, len: 11, delayMs: 28 },
];

export const SOLAR_FORGE_PALETTE: ForgeSparkPalette = {
  coreHex: '#FFFBEB',
  sparkHex: '#FDE047',
  ringRgba: 'rgba(253, 224, 71, 0.85)',
  glowRgba: 'rgba(245, 176, 65, 0.45)',
};

export function getForgeSparkPalette(orbId: string): ForgeSparkPalette {
  switch (orbId) {
    case 'add_socket':
      return {
        coreHex: '#FFFBEB',
        sparkHex: '#F5C563',
        ringRgba: 'rgba(245, 197, 99, 0.85)',
        glowRgba: 'rgba(212, 160, 72, 0.46)',
      };
    case 'reroll_mod':
      return {
        coreHex: '#F0F9FF',
        sparkHex: '#7DD3FC',
        ringRgba: 'rgba(125, 211, 252, 0.85)',
        glowRgba: 'rgba(56, 189, 248, 0.40)',
      };
    case 'tune_cube_synergy':
      return {
        coreHex: '#F0FDFA',
        sparkHex: '#5EEAD4',
        ringRgba: 'rgba(94, 234, 212, 0.85)',
        glowRgba: 'rgba(20, 184, 166, 0.42)',
      };
    case 'remove_locked_mod':
      return {
        coreHex: '#FFF7ED',
        sparkHex: '#FB923C',
        ringRgba: 'rgba(251, 146, 60, 0.88)',
        glowRgba: 'rgba(234, 88, 12, 0.45)',
      };
    case 'lock_upgrade_mod':
      return {
        coreHex: '#FAF5FF',
        sparkHex: '#D8B4FE',
        ringRgba: 'rgba(216, 180, 254, 0.88)',
        glowRgba: 'rgba(168, 85, 247, 0.42)',
      };
    case 'upgrade_mod':
    default:
      return SOLAR_FORGE_PALETTE;
  }
}

interface ForgeSparkBurstProps {
  strikeId: number;
  palette: ForgeSparkPalette;
}

/**
 * Compositor-only (transform + opacity) anvil hammer impact ring & radial ember
 * sparks triggered on every successful Forge commit or Keystone Relic awakening.
 * Respects prefers-reduced-motion via global CSS rules in src/index.css.
 */
export function ForgeSparkBurst({ strikeId, palette }: ForgeSparkBurstProps) {
  if (strikeId <= 0) return null;

  return (
    <div
      key={strikeId}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
    >
      {/* Incandescent anvil hammer flash */}
      <div
        className="forge-impact-flash absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full"
        style={{
          background: `radial-gradient(circle, ${palette.coreHex} 0%, ${palette.glowRgba} 42%, transparent 72%)`,
        }}
      />

      {/* Expanding tempered shockwave ring */}
      <div
        className="forge-impact-ring absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2"
        style={{
          borderColor: palette.ringRgba,
          boxShadow: `0 0 18px ${palette.glowRgba}`,
        }}
      />

      {/* Directional ember sparks arcing off the brass anvil */}
      {SPARK_VECTORS.map((spark, idx) => {
        const style = {
          '--spark-dx': `${spark.dx}px`,
          '--spark-dy': `${spark.dy}px`,
          '--spark-rot': `${spark.rot}deg`,
          width: `${spark.len}px`,
          background: `linear-gradient(90deg, ${palette.coreHex} 0%, ${palette.sparkHex} 65%, transparent 100%)`,
          boxShadow: `0 0 8px ${palette.glowRgba}`,
          animationDelay: `${spark.delayMs}ms`,
        } as CSSProperties;
        return (
          <span
            key={idx}
            className="forge-spark-streak absolute left-1/2 top-[44%] h-[2.5px] rounded-full"
            style={style}
          />
        );
      })}
    </div>
  );
}
