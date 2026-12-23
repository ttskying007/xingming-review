/**
 * B5606 —— **导出数字精度与面板对齐**（坐标 14 位小数上纸）
 *
 * 现场（阴宅真实报告）：导出里出现
 * `ancestorMountain 34.623421446804535；112.47954695415174` —— 原始浮点（14 位），
 * 而面板同一坐标是 `toFixed(5)`（`34.62342, 112.47955`）。同一份数据在两个出口精度不同。
 *
 * 修法：`fmtNum()` —— 整数原样、非整数最多 5 位小数去尾零；
 * `summarizeUnknown` 与风水 `fsSummarize`（`fsScalarText`）共用同一规则；
 * 判据进导出闸门：正文出现 >5 位小数 ⇒ 红（`findOverPreciseNumbers`）。
 *
 * 本锁：①判据反向自证；②两套真实报告 0 处 >5 位小数；③源码两处都走 fmtNum。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks, buildSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';
import { findOverPreciseNumbers } from '../../scripts/lib/export_text_leaks.mjs';

const load = (p: string) => {
  const r = JSON.parse(fs.readFileSync(p, 'utf8')) as { report?: unknown };
  return r.report ?? r;
};
const YIN = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
const YANG = 'docs/evidence/_tmp_b5524_yang_report.json';

describe('B5606 导出数字精度', () => {
  it('① 判据反向自证：14 位小数必抓；5 位小数/整数不误报', () => {
    expect(findOverPreciseNumbers('<p>34.623421446804535</p>').total).toBe(1);
    expect(findOverPreciseNumbers('<p>34.62342 112.47955 80 61.5</p>').total).toBe(0);
    expect(findOverPreciseNumbers('<p>0.8500000001</p>').total).toBe(1);
  });

  it('② 阴宅真实报告：0 处 >5 位小数，坐标与面板同精度（34.62342 级）', () => {
    const html = buildFengshuiSectionBlocks({ type: 'yin', data: load(YIN) }).map((b) => b.bodyHtml ?? '').join('\n');
    expect(findOverPreciseNumbers(html).numbers).toEqual([]);
    const text = html.replace(/<[^>]*>/g, ' ');
    // 面板是 toFixed(5) ⇒ 至少应出现 5 位小数的坐标（证明不是直接抹掉）
    expect(text).toMatch(/\d+\.\d{5}/);
    expect(text).not.toMatch(/\d+\.\d{6,}/);
  }, 120_000);

  it('③ 阳宅与命理导出同样 0 处浮点尾巴', () => {
    const yang = buildFengshuiSectionBlocks({ type: 'yang', data: load(YANG) }).map((b) => b.bodyHtml ?? '').join('\n');
    expect(findOverPreciseNumbers(yang).numbers).toEqual([]);
    // 命理：用空报告也可证明"渲染器不吃原始浮点"（覆盖章会跳过缺数据）
    const mingli = buildSectionBlocks({ sections: getSectionsByCategory('mingli'), mingli: { report: { stability: { score: 0.123456789 } } as never }, yang: { data: null }, yin: { data: null } })
      .map((b) => b.bodyHtml ?? '').join('\n');
    expect(mingli).toContain('0.12346');
    expect(mingli).not.toContain('0.123456789');
  });

  it('④ 源码：两处共用 fmtNum（summarizeUnknown / fsScalarText）', () => {
    const src = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    expect(src).toContain('function fmtNum(v: number): string');
    expect(src).toContain("if (typeof v === 'number') return fmtNum(v);");
    // fsScalarText 也必须走 fmtNum（风水链）
    const fsScalar = src.slice(src.indexOf('function fsScalarText'), src.indexOf('function fsScalarText') + 260);
    expect(fsScalar).toContain('fmtNum(v)');
    // 闸门有判据
    expect(fs.readFileSync('scripts/audit_export_text_leaks.mjs', 'utf8')).toContain('findOverPreciseNumbers');
  });
});
