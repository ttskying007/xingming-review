/** B5483 —— dompurify <=3.4.18 有 SAFE_FOR_TEMPLATES bypass advisory；override 不得回落 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('B5483 dompurify 版本锁', () => {
  it('① package.json override ≥3.5.1', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.overrides?.dompurify).toMatch(/^\^?3\.(5|6|7|8|9)\./);
  });
  it('② 实际安装版本 ≥3.5.1（jspdf/cesium 共用）', () => {
    const pj = JSON.parse(fs.readFileSync(path.join('node_modules', 'dompurify', 'package.json'), 'utf8'));
    const [maj, min, pat] = String(pj.version).split('.').map(Number);
    expect(maj > 3 || (maj === 3 && (min > 5 || (min === 5 && pat >= 1)))).toBe(true);
  });
});
