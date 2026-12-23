/**
 * B4575 —— 紫微长断语列表的"展开全部"（纯函数 + 面板接线）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { visibleReadings } from '../../src/components/panels/ziwei/reading_list';

describe('B4575 visibleReadings', () => {
  it('① 未超上限：全量、无按钮、无说明', () => {
    const r = visibleReadings([1, 2, 3], false, 8);
    expect(r.list).toEqual([1, 2, 3]);
    expect(r.canExpand).toBe(false);
    expect(r.note).toBe('');
  });

  it('② 折叠态：只给前 cap，说明含总数与前数', () => {
    const items = Array.from({ length: 179 }, (_, i) => i);
    const r = visibleReadings(items, false, 8);
    expect(r.list).toHaveLength(8);
    expect(r.canExpand).toBe(true);
    expect(r.note).toBe('共 179 条，已列前 8');
  });

  it('③ 展开态：给全量，说明写明"已展开全部"', () => {
    const items = Array.from({ length: 179 }, (_, i) => i);
    const r = visibleReadings(items, true, 8);
    expect(r.list).toHaveLength(179);
    expect(r.canExpand).toBe(true);
    expect(r.note).toBe('已展开全部 179 条');
  });

  it('④ 空/undefined 不抛错', () => {
    expect(visibleReadings(undefined, false).list).toEqual([]);
    expect(visibleReadings(null, true).note).toBe('');
  });

  it('⑤ 面板接线：骨髓赋用 visibleReadings + 展开按钮（不再是裸 slice(0,8)）', () => {
    const src = fs.readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf8');
    expect(src).toContain('visibleReadings');
    // 从**区块标题**处切（注释里也有"骨髓赋"字样，不能用 indexOf('骨髓赋')）
    const i = src.indexOf('>骨髓赋</div>');
    const seg = src.slice(i, i + 2200);
    expect(seg).toContain('visibleReadings');
    expect(seg).toContain('展开全部');
    expect(seg).not.toContain('ziweiGusuiReadings.slice(0, 8)');
  });

  it('⑥ 反证：把 cap 改成 500 ⇒ ② 的 note 会是空串（说明判据不是恒真）', () => {
    const items = Array.from({ length: 179 }, (_, i) => i);
    expect(visibleReadings(items, false, 500).note).toBe('');
  });
});
