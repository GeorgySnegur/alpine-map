// npm run fetch-basemap
// 1. Downloads the go-pmtiles CLI from its GitHub release (cached in node_modules/.cache).
// 2. Cuts a Land Salzburg extract (zoom 0-14) from the latest Protomaps daily
//    build into public/tiles/salzburg-<build date>.pmtiles. Gitignored here; the
//    portfolio repo stores it with Git LFS.
// 3. Downloads glyphs (Noto Sans) and sprites (light/dark) into public/basemap/,
//    which are committed: they are small and rarely change.
// 4. Writes src/generated/basemap.json, which tells the app the file name.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { arch, platform } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const CACHE = join(ROOT, 'node_modules', '.cache', 'alpine-map');
const TILES_DIR = join(ROOT, 'public', 'tiles');
const ASSETS_DIR = join(ROOT, 'public', 'basemap');
const CONFIG = join(ROOT, 'src', 'generated', 'basemap.json');

const PMTILES_VERSION = '1.31.2';
// Land Salzburg (lon 12.07-13.99, lat 46.94-48.04) plus a margin for context.
export const BBOX = '11.9,46.85,14.15,48.15';
const MAX_ZOOM = 14;
const MAX_BYTES = 150 * 1024 * 1024;
const FONTS = ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic'];
const SPRITES = ['light', 'dark'];

async function download(url: string, target: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  await writeFile(target, Buffer.from(await response.arrayBuffer()));
}

async function pmtilesCli(): Promise<string> {
  const bin = join(CACHE, `pmtiles-${PMTILES_VERSION}`);
  if (existsSync(bin)) return bin;
  const os = ({ linux: 'Linux', darwin: 'Darwin' } as Record<string, string>)[
    platform()
  ];
  const cpu = ({ x64: 'x86_64', arm64: 'arm64' } as Record<string, string>)[
    arch()
  ];
  if (!os || !cpu)
    throw new Error(`No pmtiles build for ${platform()}/${arch()}`);
  const ext = os === 'Darwin' ? 'zip' : 'tar.gz';
  const name = `go-pmtiles_${PMTILES_VERSION}_${os}_${cpu}.${ext}`;
  await mkdir(CACHE, { recursive: true });
  const archive = join(CACHE, name);
  console.log(`Downloading ${name}…`);
  await download(
    `https://github.com/protomaps/go-pmtiles/releases/download/v${PMTILES_VERSION}/${name}`,
    archive,
  );
  if (ext === 'zip')
    execFileSync('unzip', ['-o', archive, 'pmtiles', '-d', CACHE]);
  else execFileSync('tar', ['-xzf', archive, '-C', CACHE, 'pmtiles']);
  await rm(archive);
  execFileSync('mv', [join(CACHE, 'pmtiles'), bin]);
  return bin;
}

async function latestBuild(): Promise<string> {
  const response = await fetch(
    'https://build-metadata.protomaps.dev/builds.json',
  );
  const builds = (await response.json()) as { key: string }[];
  const key = builds.at(-1)?.key;
  if (!key) throw new Error('No Protomaps build found');
  return key; // e.g. 20261203.pmtiles
}

async function fetchAssets(): Promise<void> {
  if (existsSync(join(ASSETS_DIR, 'fonts', FONTS[0]!))) {
    console.log('Glyphs and sprites already present.');
    return;
  }
  console.log('Downloading glyphs and sprites…');
  const archive = join(CACHE, 'basemaps-assets.tar.gz');
  await mkdir(CACHE, { recursive: true });
  await download(
    'https://codeload.github.com/protomaps/basemaps-assets/tar.gz/refs/heads/main',
    archive,
  );
  const extracted = join(CACHE, 'basemaps-assets');
  await rm(extracted, { recursive: true, force: true });
  await mkdir(extracted, { recursive: true });
  execFileSync('tar', [
    '-xzf',
    archive,
    '-C',
    extracted,
    '--strip-components=1',
  ]);

  await mkdir(join(ASSETS_DIR, 'fonts'), { recursive: true });
  await mkdir(join(ASSETS_DIR, 'sprites'), { recursive: true });
  for (const font of FONTS) {
    execFileSync('cp', [
      '-r',
      join(extracted, 'fonts', font),
      join(ASSETS_DIR, 'fonts'),
    ]);
  }
  execFileSync('cp', [
    join(extracted, 'fonts', 'OFL.txt'),
    join(ASSETS_DIR, 'fonts'),
  ]);
  for (const file of await readdir(join(extracted, 'sprites', 'v4'))) {
    const base = file.split(/[.@]/)[0] ?? '';
    if (SPRITES.includes(base)) {
      execFileSync('cp', [
        join(extracted, 'sprites', 'v4', file),
        join(ASSETS_DIR, 'sprites'),
      ]);
    }
  }
  await rm(extracted, { recursive: true });
  await rm(archive);
}

async function main(): Promise<void> {
  await fetchAssets();

  const cli = await pmtilesCli();
  const build = await latestBuild();
  const date = `${build.slice(0, 4)}-${build.slice(4, 6)}-${build.slice(6, 8)}`;
  const name = `salzburg-${date}.pmtiles`;
  await mkdir(TILES_DIR, { recursive: true });
  const target = join(TILES_DIR, name);

  if (existsSync(target)) {
    console.log(`${name} already exists.`);
  } else {
    console.log(`Extracting ${name} from Protomaps build ${build}…`);
    execFileSync(
      cli,
      [
        'extract',
        `https://build.protomaps.com/${build}`,
        target,
        `--bbox=${BBOX}`,
        `--maxzoom=${MAX_ZOOM}`,
      ],
      { stdio: 'inherit' },
    );
    // Older extracts go: only one basemap is shipped.
    for (const file of await readdir(TILES_DIR)) {
      if (file.endsWith('.pmtiles') && file !== name)
        await rm(join(TILES_DIR, file));
    }
  }

  const { size } = await stat(target);
  console.log(`${name}: ${(size / 1024 / 1024).toFixed(1)} MB`);
  if (size > MAX_BYTES)
    throw new Error('Basemap is larger than the 150 MB budget');

  await mkdir(join(ROOT, 'src', 'generated'), { recursive: true });
  await writeFile(
    CONFIG,
    `${JSON.stringify({ file: `tiles/${name}`, build: date }, null, 2)}\n`,
  );
  console.log('Wrote src/generated/basemap.json');
}

await main();
