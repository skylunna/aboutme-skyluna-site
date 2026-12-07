import path from 'node:path';
import { readdir, stat } from 'node:fs/promises';
import { loadConfig, isImage, mimeByExtension, syncManifest } from './oss-gallery.mjs';

const [localDir, album] = process.argv.slice(2);
if (!localDir || !album) {
  console.error('用法: npm run gallery:upload -- <本地目录> <相册slug>');
  console.error('示例: npm run gallery:upload -- ./photos/trip wander');
  process.exit(1);
}
if (!/^[a-z0-9][a-z0-9-]*$/.test(album)) {
  console.error('相册 slug 只能包含小写字母、数字和连字符。');
  process.exit(1);
}

const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

// <img> subresource loads ignore Content-Disposition; top-level navigation downloads the original
function dispositionHeader(filename) {
  const fallback = filename.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, "'");
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
const files = (await readdir(localDir, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && isImage(entry.name))
  .map((entry) => entry.name)
  .sort(byName);

if (files.length === 0) {
  console.error(`${localDir} 下没有可上传的图片 (jpg/jpeg/png/webp/avif/gif)。`);
  process.exit(1);
}

const { client, baseUrl, prefix } = loadConfig();
const root = prefix ? `${prefix}/` : '';
console.log(`上传 ${files.length} 张照片到 ${root}${album}/ ...`);

for (const [index, name] of files.entries()) {
  const filePath = path.join(localDir, name);
  const { size } = await stat(filePath);
  process.stdout.write(`  [${index + 1}/${files.length}] ${name} (${Math.round(size / 1024)} KB) ... `);
  await client.put(`${root}${album}/${name}`, filePath, {
    headers: {
      'Content-Type': mimeByExtension[path.extname(name).toLowerCase()] ?? 'application/octet-stream',
      'Content-Disposition': dispositionHeader(name),
    },
  });
  console.log('成功');
}

await syncManifest(client, baseUrl, prefix);
