/**
 * B4746 —— 导出件里的"综合建议"必须逐条导出（旧 slice(0,8) 实测丢掉 6 条）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { pickExportRecommendations } from '../../src/utils/export_recommendations';

describe('B4746 导出建议逐条', () => {
  it('① 14 条（真实报告实测）全部保留，不截断', () => {
    const recs = Array.from({ length: 14 }, (_, i) => `建议 ${i + 1}`);
    const r = pickExportRecommendations(recs);
    expect(r.items.length).toBe(14);
    expect(r.dropped).toBe(0);
    expect(r.items[13]).toBe('建议 14');
  });

  it('② 超上限时才截断，并报告条数（不静默）', () => {
    const recs = Array.from({ length: 45 }, (_, i) => `r${i}`);
    const r = pickExportRecommendations(recs, 40);
    expect(r.items.length).toBe(40);
    expect(r.dropped).toBe(5);
  });

  it('③ 空值/脏值安全（null、空串、非字符串）', () => {
    expect(pickExportRecommendations(null)).toEqual({ items: [], dropped: 0 });
    const r = pickExportRecommendations(['a', '', null, 3] as unknown[]);
    expect(r.items).toEqual(['a', '3']);
  });

  it('④ 导出源码不再有 slice(0, 8)，且有"另有 N 条"提示', () => {
    const s = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');
    expect(s).toContain('pickExportRecommendations(allRecommendations)');
    // 注释里记录了旧写法，判据只查代码行（去注释后再断言）
    const code = s.split(String.fromCharCode(10)).filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join(String.fromCharCode(10));
    expect(code).not.toContain('.slice(0, 8)');
    expect(s).toContain('未在导出件中展开');
  });
});
