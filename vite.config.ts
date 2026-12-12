import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

function resolvePackageVersion(): string {
  try {
    const pkgPath = path.resolve(__dirname, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as {
      version?: string;
    };
    if (pkg.version && /^\d+\.\d+\.\d+/.test(pkg.version)) {
      return pkg.version;
    }
  } catch {
    // Fallback below
  }
  return '1.16.0';
}

function resolveBuildId(buildTimeIso: string): string {
  const envSha = (process.env.VITE_BUILD_ID || process.env.GITHUB_SHA || '').trim();
  if (envSha) {
    return envSha.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 12) || 'ci';
  }
  try {
    const gitSha = execSync('git rev-parse --short HEAD', {
      cwd: __dirname,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    if (gitSha && /^[a-zA-Z0-9_.-]+$/.test(gitSha)) {
      return gitSha.slice(0, 12);
    }
  } catch {
    // No git metadata available in sandbox — fall back to compact UTC stamp
  }
  const stamp = buildTimeIso.replace(/[-:]/g, '').slice(0, 13).replace('T', '-');
  return `b${stamp}`;
}

export default defineConfig(() => {
  const buildTimeIso = new Date().toISOString();
  const appVersion = resolvePackageVersion();
  const buildId = resolveBuildId(buildTimeIso);

  return {
    base: './',
    define: {
      __WINGHOUND_VERSION__: JSON.stringify(appVersion),
      __WINGHOUND_BUILD_ID__: JSON.stringify(buildId),
      __WINGHOUND_BUILD_TIME__: JSON.stringify(buildTimeIso),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
    },
  };
});
