import OSS from 'ali-oss';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
export const manifestPath = path.join(root, 'src/data/gallery.manifest.json');

export function loadConfig() {
  try {
    process.loadEnvFile(path.join(root, '.env'));
  } catch {
    // no .env file — fall back to process environment
  }

  const required = ['OSS_ACCESS_KEY_ID', 'OSS_ACCESS_KEY_SECRET', 'OSS_REGION', 'OSS_BUCKET'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(`缺少 OSS 配置: ${missing.join(', ')}`);
    console.error('请参照 .env.example 在项目根目录创建 .env 文件。');
    process.exit(1);
  }

  const { OSS_ACCESS_KEY_ID, OSS_ACCESS_KEY_SECRET, OSS_REGION, OSS_BUCKET } = process.env;
  const baseUrl = (process.env.OSS_PUBLIC_BASE_URL || `https://${OSS_BUCKET}.${OSS_REGION}.aliyuncs.com`).replace(/\/+$/, '');
  const prefix = (process.env.OSS_PREFIX ?? 'gallery').replace(/^\/+|\/+$/g, '');

  const client = new OSS({
    region: OSS_REGION,
    bucket: OSS_BUCKET,
    accessKeyId: OSS_ACCESS_KEY_ID,
    accessKeySecret: OSS_ACCESS_KEY_SECRET,
  });

  return { client, baseUrl, prefix };
}

const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);

export function isImage(filename) {
  return imageExtensions.has(path.extname(filename).toLowerCase());
}

export const mimeByExtension = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
};

const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

export async function listGallery(client, prefix) {
  const albums = {};
  const root = prefix ? `${prefix}/` : '';
  let marker;

  do {
    const res = await client.list({ prefix: root, 'max-keys': 1000, ...(marker ? { marker } : {}) });
    for (const object of res.objects ?? []) {
      const [album, ...rest] = object.name.slice(root.length).split('/');
      const name = rest.join('/');
      if (!album || !name || !isImage(name)) continue;
      (albums[album] ??= []).push(name);
    }
    marker = res.isTruncated ? res.nextMarker : undefined;
  } while (marker);

  const sorted = {};
  for (const album of Object.keys(albums).sort(byName)) {
    sorted[album] = [...new Set(albums[album])].sort(byName);
  }
  return sorted;
}

export async function syncManifest(client, baseUrl, prefix) {
  const albums = await listGallery(client, prefix);
  const manifest = { baseUrl, prefix, albums };
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  const count = Object.values(albums).reduce((sum, list) => sum + list.length, 0);
  console.log(`清单已更新: src/data/gallery.manifest.json (${Object.keys(albums).length} 个相册, ${count} 张照片)`);
}
