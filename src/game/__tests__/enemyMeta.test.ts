import { describe, expect, it } from 'vitest';
import { BOSS_DISPLAY_NAMES, BOSS_KINDS, isBossKind } from '../enemies/enemyMeta';
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import type { EnemyKind } from '../engineState';

describe('enemy metadata registry (R1)', () => {
  it('keeps BOSS_KINDS in sync with handler.isBoss', () => {
    for (const [kind, handler] of Object.entries(ENEMY_ARCHETYPES)) {
      expect({ kind, isBoss: isBossKind(kind as EnemyKind) }).toEqual({ kind, isBoss: handler.isBoss });
    }
  });

  it('gives every boss a display name', () => {
    for (const kind of BOSS_KINDS) {
      expect(BOSS_DISPLAY_NAMES[kind].length).toBeGreaterThan(3);
    }
  });
});
