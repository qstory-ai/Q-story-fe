// public/kid 아래 PNG를 WebP로 바꾸고, 같은 그림은 한 파일로 합친다.
//   1) public/kid/**/*.png를 읽어 내용 해시가 같은 것끼리 묶는다(같은 배경이 폴더마다 복사돼 있었다)
//   2) 묶음마다 public/kid/img/<이름>-<해시8>.webp 한 장을 만든다. 이름에 해시가 들어가므로
//      vercel.json에서 /kid/img/*를 1년 immutable로 캐시해도 그림이 바뀌면 주소가 바뀐다
//   3) 원래 경로 → 새 경로 표를 src/shared/ui/kid/kid-image-map.ts에 쓰고 PNG는 지운다
// kidAsset('pre-reading/bg-room.png')처럼 부르는 코드는 그대로 두고 kidAsset이 표를 보고 새 파일을 준다.
// 새 PNG를 public/kid에 넣었으면 이 스크립트를 다시 돌린다(기존 표는 유지하고 새 항목만 더한다).
//
// 사용법: node scripts/optimize-kid-images.mjs [--dry-run]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// sharp는 @capacitor/assets(devDependency)가 함께 설치한다.
import sharp from 'sharp';

const appDirectory = dirname(dirname(fileURLToPath(import.meta.url)));
const kidDirectory = join(appDirectory, 'public', 'kid');
const outDirectory = join(kidDirectory, 'img');
const mapPath = join(appDirectory, 'src', 'shared', 'ui', 'kid', 'kid-image-map.ts');
const dryRun = process.argv.includes('--dry-run');

// 화면에 실제로 그려지는 크기보다 넉넉하게(태블릿 고해상도 기준) 잡은 상한.
// 정사각형 캐릭터 그림은 가장 크게 써도 화면 높이의 절반을 넘지 않는다.
const MAX_WIDE = 1920;
const MAX_SQUARE = 768;
const QUALITY = 82;

function walk(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (path === outDirectory) return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const toKey = (path) => relative(kidDirectory, path).split('\\').join('/');

const existing = {};
if (existsSync(mapPath)) {
  for (const match of readFileSync(mapPath, 'utf8').matchAll(/'([^']+)': '([^']+)'/g)) existing[match[1]] = match[2];
}

const pngs = walk(kidDirectory).filter((path) => path.toLowerCase().endsWith('.png'));
const groups = new Map();
for (const path of pngs) {
  const bytes = readFileSync(path);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
  if (!groups.has(hash)) groups.set(hash, { bytes, paths: [] });
  groups.get(hash).paths.push(path);
}

const map = { ...existing };
let before = 0;
let after = 0;
mkdirSync(outDirectory, { recursive: true });
for (const [hash, { bytes, paths }] of groups) {
  const stem = basename(paths[0], '.png');
  const target = `img/${stem}-${hash}.webp`;
  const image = sharp(bytes);
  const { width, height } = await image.metadata();
  const square = Math.abs(width - height) / Math.max(width, height) < 0.1;
  const limit = square ? MAX_SQUARE : MAX_WIDE;
  const output = await image
    .resize({ width: Math.min(width, limit), withoutEnlargement: true })
    .webp({ quality: QUALITY, alphaQuality: 90, effort: 6 })
    .toBuffer();
  before += bytes.length * paths.length;
  after += output.length;
  console.log(`${Math.round(bytes.length / 1024)}KB ×${paths.length} → ${Math.round(output.length / 1024)}KB  ${target}`);
  for (const path of paths) map[toKey(path)] = target;
  if (!dryRun) {
    writeFileSync(join(kidDirectory, target), output);
    for (const path of paths) unlinkSync(path);
  }
}

const entries = Object.keys(map)
  .sort()
  .map((key) => `  '${key}': '${map[key]}',`)
  .join('\n');
const source = `// scripts/optimize-kid-images.mjs가 만든다. 손으로 고치지 말고 스크립트를 다시 돌린다.
// public/kid의 원래 PNG 경로 → 최적화한 WebP 경로(public/kid 기준).
export const KID_IMAGE_MAP: Readonly<Record<string, string>> = {
${entries}
};
`;
if (!dryRun) writeFileSync(mapPath, source);
console.log(`PNG ${pngs.length}개(${groups.size}종) ${(before / 1048576).toFixed(1)}MB → WebP ${groups.size}개 ${(after / 1048576).toFixed(2)}MB${dryRun ? ' (dry-run)' : ''}`);
