// From the repo root, run: node scripts/compress-film-clips.mjs
import { execFile } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { link, lstat, mkdir, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { parseEnv, promisify } from 'node:util';
import { createClient } from '@supabase/supabase-js';

const run = promisify(execFile);
const backupRoot = resolve('film-backup');
const pageSize = 100;

async function* listClips(bucket, prefix = '') {
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await bucket.list(prefix, {
      limit: pageSize,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (error) throw new Error(`Listing ${prefix || 'film-clips'}: ${error.message}`);

    for (const entry of data) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) {
        yield* listClips(bucket, path);
      } else {
        yield { path, size: entry.metadata?.size };
      }
    }
    if (data.length < pageSize) return;
  }
}

async function backupClip(bucket, objectPath, backupPath, remoteSize) {
  try {
    const existing = await lstat(backupPath);
    if (!existing.isFile()) throw new Error('Backup path is not a regular file.');
    return existing.size;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  await mkdir(dirname(backupPath), { recursive: true });
  const downloadDir = await mkdtemp(join(dirname(backupPath), '.film-download-'));
  const incomplete = join(downloadDir, 'clip');
  try {
    const { data, error } = await bucket.download(objectPath).asStream();
    if (error) throw new Error(`Download: ${error.message}`);
    await pipeline(data, createWriteStream(incomplete));

    const { size } = await stat(incomplete);
    if (size !== remoteSize) throw new Error('Download size differs from the listed object size.');
    // Publish a complete backup without overwriting another run's backup.
    await link(incomplete, backupPath);
    return size;
  } finally {
    await rm(downloadDir, { recursive: true, force: true });
  }
}

async function compressClip(bucket, { path, size: oldSize }, outputPath) {
  if (!Number.isSafeInteger(oldSize) || oldSize < 0) {
    throw new Error('Storage did not return a valid object size.');
  }
  const parts = path.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..' || /[\\:\x00]/.test(part))) {
    throw new Error('Object path cannot be used as a local backup path.');
  }
  const backupPath = join(backupRoot, ...parts);
  const objectPath = parts.map(encodeURIComponent).join('/');
  const backupSize = await backupClip(bucket, objectPath, backupPath, oldSize);

  await run('ffmpeg', [
    '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
    '-i', backupPath, '-vf', "scale=-2:'min(720,ih)',fps=30",
    '-c:v', 'libx264', '-crf', '26', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
    '-an', '-movflags', '+faststart', outputPath,
  ]);

  const { size: newSize } = await stat(outputPath);
  const sizes = `${formatMb(oldSize)} -> ${formatMb(newSize)}`;
  if (newSize >= oldSize) {
    console.log(`${path}: ${sizes} (kept original)`);
    return 0;
  }
  if (newSize === 0 || backupSize !== oldSize) {
    throw new Error(`${sizes}; empty output or backup size differs from the current object.`);
  }

  const { error } = await bucket.upload(objectPath, createReadStream(outputPath), {
    upsert: true,
    contentType: 'video/mp4',
    headers: { 'content-length': String(newSize) },
  });
  if (error) throw new Error(`${sizes}; upload: ${error.message}`);

  console.log(`${path}: ${sizes} (uploaded)`);
  return oldSize - newSize;
}

function formatMb(bytes) {
  return `${(bytes / 1_000_000).toFixed(3)} MB`;
}

async function main() {
  try {
    await run('ffmpeg', ['-version']);
  } catch {
    throw new Error('ffmpeg must be installed and available on PATH.');
  }
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = parseEnv(
    await readFile('.env.local', 'utf8'),
  );
  if (!url || !key) {
    throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.');
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const bucket = supabase.storage.from('film-clips');
  const outputDir = await mkdtemp(join(tmpdir(), 'compress-film-clips-'));
  const outputPath = join(outputDir, 'out.mp4');

  let saved = 0;
  try {
    for await (const clip of listClips(bucket)) {
      try {
        saved += await compressClip(bucket, clip, outputPath);
      } catch (error) {
        console.error(`${clip.path}: ${error.stderr?.trim() || error.message}`);
        process.exitCode = 1;
      }
    }
  } finally {
    console.log(`Total saved: ${formatMb(saved)}`);
    await rm(outputDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
