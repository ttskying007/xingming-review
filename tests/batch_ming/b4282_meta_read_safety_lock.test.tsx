// @vitest-environment jsdom
/**
 * B4282 —— B4281 只修了 history，**metadata 仍在首屏裸 `JSON.parse`**
 *
 * `App.tsx`：`useState(() => JSON.parse(localStorage.getItem(METADATA) || …DEFAULT))`
 * 坏 JSON ⇒ 首次渲染抛错；结构不全（`pillars` 缺失/`gender` 非法）⇒ 后续 `meta.pillars.map` 崩。
 *
 * 本批：`local_json.ts` 增 `isDestinyMetaLike()`；App 初始 state 改 `readJsonSafe` + 校验，
 * 不合格回退 `DEFAULT_METADATA` 并 warn。并做**全文件普查**：`批命` 内不得再出现 `JSON.parse(localStorage…`。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { readJsonSafe, isDestinyMetaLike } from '../../批命/utils/local_json.ts';

const APP = fs.readFileSync('批命/App.tsx', 'utf8');

describe('B4282 元数据读取安全（全文件普查）', () => {
  beforeEach(() => localStorage.clear());

  it('① isDestinyMetaLike：合法通过；gender/firstLuckYear/pillars 各项非法均拒绝', () => {
    const ok = { gender: 'male', firstLuckYear: 3, pillars: [{ stem: '甲', branch: '子' }], marriageStatus: '', relatives: [] };
    expect(isDestinyMetaLike(ok)).toBe(true);
    expect(isDestinyMetaLike({ ...ok, gender: 'x' })).toBe(false);
    expect(isDestinyMetaLike({ ...ok, firstLuckYear: NaN })).toBe(false);
    expect(isDestinyMetaLike({ ...ok, pillars: [] })).toBe(false);
    expect(isDestinyMetaLike({ ...ok, pillars: [{ stem: '甲' }] })).toBe(false);
    expect(isDestinyMetaLike(null)).toBe(false);
  });

  it('② 全文件普查：批命源码里不得再有 `JSON.parse(localStorage`', () => {
    const files = [
      '批命/App.tsx',
      '批命/components/AnalysisPanel.tsx',
      '批命/components/LifeChart.tsx',
      '批命/components/EventInput.tsx',
      '批命/services/geminiService.ts',
    ].filter((f) => fs.existsSync(f));
    const offenders = files.filter((f) => fs.readFileSync(f, 'utf8').includes('JSON.parse(localStorage'));
    expect(offenders, `仍有裸 parse：${offenders.join(', ')}`).toEqual([]);
  });

  it('③ App 已改：metadata 走 readJsonSafe + 结构校验 + 回退默认', () => {
    expect(APP).toContain('readJsonSafe<unknown>(localStorage, STORAGE_KEYS.METADATA, DEFAULT_METADATA)');
    expect(APP).toContain('if (isDestinyMetaLike(raw)) return raw as DestinyMeta;');
    expect(APP).toContain("console.warn('[metadata] 本地元数据不完整，已回退默认值')");
  });

  it('④ 行为复现：坏 JSON 时读取不抛、且校验为 false（旧写法会抛）', () => {
    localStorage.setItem('lifeKline_metadata', '{"gender":');
    expect(readJsonSafe(localStorage, 'lifeKline_metadata', { a: 1 })).toEqual({ a: 1 });
    expect(isDestinyMetaLike(readJsonSafe(localStorage, 'lifeKline_metadata', null))).toBe(false);
    expect(() => JSON.parse(localStorage.getItem('lifeKline_metadata') as string)).toThrow();
  });

  it('⑤ 反证：结构完整的元数据不会被误回退', () => {
    const good = { gender: 'female', firstLuckYear: 7, pillars: [{ stem: '乙', branch: '丑' }], marriageStatus: '', relatives: [] };
    localStorage.setItem('lifeKline_metadata', JSON.stringify(good));
    const raw = readJsonSafe<unknown>(localStorage, 'lifeKline_metadata', null);
    expect(isDestinyMetaLike(raw)).toBe(true);
  });
});
