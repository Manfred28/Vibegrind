/**
 * Splits a slow audit over all CPU cores.
 *
 * Each worker runs a bundled copy of the script. Bundling matters: `tsx` turns every re-export in
 * `engineState.ts` into a getter call, which takes about 40% of a simulation's time.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Runs `scriptPath` once per core with `--shard i/n` added and merges the JSON arrays the workers
 * print to stdout.
 */
export async function runSharded<T>(scriptPath: string, args: string[]): Promise<T[]> {
  const workers = Math.max(1, Math.min(8, availableParallelism()));
  const dir = mkdtempSync(join(tmpdir(), 'winghound-audit-'));
  const bundle = join(dir, 'worker.mjs');
  try {
    // Loaded here so that workers, which run outside the repo, never need the package.
    const { build } = await import('esbuild');
    await build({
      entryPoints: [scriptPath],
      outfile: bundle,
      bundle: true,
      platform: 'node',
      format: 'esm',
      external: ['esbuild'],
      logLevel: 'error',
    });
    const parts = await Promise.all(
      Array.from({ length: workers }, (_, i) => runWorker<T>(bundle, [...args, '--shard', `${i}/${workers}`]))
    );
    return parts.flat();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function runWorker<T>(bundle: string, args: string[]): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [bundle, ...args], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    let out = '';
    child.stdout.on('data', (chunk) => (out += chunk));
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve(JSON.parse(out) as T[]) : reject(new Error(`audit worker exited with ${code}`))
    );
  });
}
