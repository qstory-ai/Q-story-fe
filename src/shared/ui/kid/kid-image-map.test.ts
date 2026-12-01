// @ts-nocheck
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { KID_IMAGE_MAP } from './kid-image-map';

const kidDirectory = join(process.cwd(), 'public', 'kid');

test('표에 적힌 WebP 파일이 모두 public/kid/img에 있다', () => {
  for (const [name, target] of Object.entries(KID_IMAGE_MAP)) {
    assert.ok(existsSync(join(kidDirectory, target)), `${name} → ${target} 파일이 없다`);
  }
});

test('public/kid/img에는 표가 가리키지 않는 파일이 없다', () => {
  const used = new Set(Object.values(KID_IMAGE_MAP));
  for (const file of readdirSync(join(kidDirectory, 'img'))) {
    assert.ok(used.has(`img/${file}`), `img/${file}는 아무도 쓰지 않는다`);
  }
});
