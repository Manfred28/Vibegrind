import { describe, expect, it } from 'vitest';
import { buildEngineTraceCases, runEngineTrace } from '../../../scripts/lib/headlessEngine';
import { installSeededRandom } from '../../../scripts/lib/scenarios';

const restore = installSeededRandom(1);
const cases = buildEngineTraceCases();
restore();

describe('WinghoundEngine headless smoke', () => {
  // The frame loop catches and logs exceptions, so a broken system would otherwise go unnoticed.
  it.each(cases.map((c) => [c.id, c] as const))('%s runs without frame errors', (_id, spec) => {
    const result = runEngineTrace(spec, { seed: 1, frames: 240 });
    expect(result.frameErrors).toEqual([]);
    expect(result.playerFinite).toBe(true);
    expect(result.events.onHudUpdate).toBeGreaterThan(0);
  });

  it('is deterministic for a fixed seed', () => {
    const spec = cases.find((c) => c.id === 'campaign-1-2')!;
    const a = runEngineTrace(spec, { seed: 7, frames: 1500 });
    const b = runEngineTrace(spec, { seed: 7, frames: 1500 });
    expect(b.checkpoints).toEqual(a.checkpoints);
    expect(a.kills).toBeGreaterThan(0);
  });
});
