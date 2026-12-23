/**
 * 服务端模式判定与静态缓存测试（评审建议：isDev 判定是线上事故根因回归防护）
 */

import { describe, it, expect } from 'vitest';
import { isDevMode, isHashedAsset, shouldForceProductionForPublicHttps } from '../../server/server_mode_utils';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

describe('isDevMode 判定', () => {
  it('production + tsx server.ts → false（原 OR 逻辑 bug 回归用例）', () => {
    expect(isDevMode('D:\\proj\\server.ts', 'production')).toBe(false);
  });

  it('production + dist/server.cjs → false（生产静态托管）', () => {
    expect(isDevMode('dist/server.cjs', 'production')).toBe(false);
  });

  it('无 NODE_ENV + tsx server.ts → true（本地开发）', () => {
    expect(isDevMode('D:\\proj\\server.ts', undefined)).toBe(true);
    expect(isDevMode('server.ts', 'development')).toBe(true);
  });

  it('无 NODE_ENV + dist/server.cjs → false（裸 node dist 也走生产托管）', () => {
    expect(isDevMode('dist/server.cjs', undefined)).toBe(false);
  });

  it('无 argv → false', () => {
    expect(isDevMode(undefined, undefined)).toBe(false);
  });
});

describe('isHashedAsset 静态资源 hash 判定', () => {
  it('/assets/* hash 文件 → true（正斜杠）', () => {
    expect(isHashedAsset('/assets/index-C8qaix63.js')).toBe(true);
    expect(isHashedAsset('/assets/FengshuiHomeLayoutPanel-4OVI0-1X.js')).toBe(true);
  });

  it('/assets/* 反斜杠（Windows）→ true（评审 S3）', () => {
    expect(isHashedAsset('D:\\proj\\dist\\assets\\index-C8qaix63.js')).toBe(true);
    expect(isHashedAsset('D:\\proj\\dist\\assets\\TerrainMap-CIGW-MKW.css')).toBe(true);
  });

  it('非 hash 资源（index.html/sw.js/manifest）→ false', () => {
    expect(isHashedAsset('/index.html')).toBe(false);
    expect(isHashedAsset('/sw.js')).toBe(false);
    expect(isHashedAsset('/manifest.json')).toBe(false);
  });

  it('/assets/ 目录内任意文件 → true（assets 目录下均为 hash 命名产物）', () => {
    expect(isHashedAsset('/assets/logo.png')).toBe(true);
    expect(isHashedAsset('/assets/')).toBe(true); // assets 目录本身也视为 hash 资源
  });
});
