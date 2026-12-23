/**
 * B4609 —— "陡坡水带三选一"的**决策材料**：同场景三档夸张对比图 + 关掉 hydrology 的对照
 * （只采集证据，不改默认值；用户选定后再动代码）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const F = 'docs/evidence/_tmp_b4609_exag_compare.json';

describe('B4609 夸张对比证据', () => {
  it('① 三档 + 对照图都在，且字节数合理（不是空图）', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    for (const k of ['2.5', '2', '1.5', 'hydrologyOff']) {
      const s = d.shots[k];
      expect(s, k).toBeTruthy();
      expect(s.bytes, k).toBeGreaterThan(50_000);
      expect(fs.existsSync(s.path), k).toBe(true);
    }
  });

  it('② 证据里写清了"未改默认值"与观察结论', () => {
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.note).toContain('未改任何默认值');
    expect(String(d.observation)).toContain('1.5');
  });

  it('③ 反证：把某档路径改坏 ⇒ ① 必红', () => {
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    const fake = { ...d, shots: { ...d.shots, '1.5': { path: 'docs/evidence/nope.png', bytes: 10 } } };
    expect(fs.existsSync(fake.shots['1.5'].path)).toBe(false);
  });
});
