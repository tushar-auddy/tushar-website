// Decodes base64 text covers in queue/ into public/images/ before build,
// so covers pushed as text (GitHub App refuses binary) serve as images.
import fs from 'node:fs';
import path from 'node:path';
const queueDir = path.resolve('queue');
const imagesDir = path.resolve('public/images');
if (fs.existsSync(queueDir)) {
  fs.mkdirSync(imagesDir, { recursive: true });
  for (const entry of fs.readdirSync(queueDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    for (const ext of ['webp', 'png', 'jpg']) {
      const file = path.join(queueDir, entry.name, `cover.${ext}.b64.txt`);
      if (fs.existsSync(file)) {
        const base64 = fs.readFileSync(file, 'utf8').replace(/\s+/g, '');
        fs.writeFileSync(path.join(imagesDir, `${entry.name}.${ext}`), Buffer.from(base64, 'base64'));
        console.log(`Decoded cover: ${entry.name}.${ext}`);
      }
    }
  }
}
