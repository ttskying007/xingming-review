/**
 * B4587 —— 紫微小限：面板原先只给"当前一岁"，导出只给前 12 ⇒ 100 岁全表在面板可展开
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { visibleReadings } from '../../src/components/panels/ziwei/reading_list';

const SRC = 'src/components/panels/ZiweiPanel.tsx';

describe('B4587 小限全表', () => {
  it('① 面板：有 ziwei_xiaoxian_all、用 visibleReadings(…, 12)、有展开按钮', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('ziwei_xiaoxian_all');
    expect(src).toContain('visibleReadings(rows, xiaoxianAll, 12)');
    expect(src).toContain('小限全表');
    expect(src).toMatch(/xiaoxianAll \? '收起' : '展开全部'/);
  });

  it('② 行为：100 岁折叠=12，展开=100，note 含总数', () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ age: i + 1 }));
    const c = visibleReadings(rows, false, 12);
    expect(c.list).toHaveLength(12);
    expect(c.note).toBe('共 100 条，已列前 12');
    expect(visibleReadings(rows, true, 12).list).toHaveLength(100);
  });

  it('④ 真实报告：小限共 100 个虚岁（面板原先只有"当前一岁"）', () => {
    const f = 'docs/evidence/_tmp_b4587_xiaoxian.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.xiaoxianAges).toBe(100);
    expect(d.panelExpandCap).toBeLessThan(d.xiaoxianAges);
  });

  it('③ 反证：cap 改成 200 ⇒ note 为空（判据不是恒真）', () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ age: i + 1 }));
    expect(visibleReadings(rows, false, 200).note).toBe('');
  });
});
