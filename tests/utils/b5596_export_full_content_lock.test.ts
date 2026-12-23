/**
 * B5596 —— **导出"完整版"：通用摘要与列表不再截断（用户：所有内容都要导出）**
 *
 * 现场（真跑两套真实报告，剥标签后按 `共 N 条/项/个…列前 M` 抽）：
 * ```
 * 阳宅：各派处置建议 共 105，列前 12 ｜ 嵌套 9 项 … 列前 4 ｜ … 共 11 处
 * 阴宅：候选穴位 共 10 个，列前 5 ｜ 外煞与格局 共 83 条，列前 40 ｜ 条文命中 共 214 条，列前 20
 * ```
 * `report_section_content` **只服务导出**（面板有自己的 React 组件），在这里截断 = 用户拿不到全量。
 *
 * 修法：
 *  - 共享 `EXPORT_FULL_CAP = 500`（`trunc_note.ts`）：正常报告最大枚举量（100 虚岁/214 条条文/83 条外煞）
 *    都远小于它 ⇒ **实际全量**；只有病态超长才写「共 N，列前 500」；
 *  - `takeWithNote(x, N)` 的 N 全部换成 `EXPORT_FULL_CAP`；数组/嵌套对象/建议列表逐项展开；
 *  - 两种"数量不一致"分开写：「其中 M 个有评分明细」（缺的不是我们截的）vs「列前 M」（真截断）；
 *  - 判据进闸门：`共 N … 列前 M`（M<N）⇒ exit 1（`truncatedLists`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { EXPORT_FULL_CAP } from '../../src/utils/trunc_note.ts';

const load = (p: string) => {
  const r = JSON.parse(fs.readFileSync(p, 'utf8')) as { report?: unknown };
  return r.report ?? r;
};
const YANG = 'docs/evidence/_tmp_b5524_yang_report.json';
const YIN = 'docs/evidence/_tmp_b4235_report_with_buildings.json';

const TRUNC = /共\s*(\d+)\s*(?:条|项|个|日)[^<]{0,16}列前\s*(\d+)/g;
function truncated(html: string): Array<[number, number]> {
  return [...html.matchAll(TRUNC)].map((m) => [Number(m[1]), Number(m[2])] as [number, number])
    .filter(([total, shown]) => shown < total);
}

describe('B5596 导出全量', () => {
  it('① 共享上限是"安全阀"不是"截断线"：500，且大于真实最大枚举量', () => {
    expect(EXPORT_FULL_CAP).toBe(500);
    // 真实报告里的最大列表：条文 214 / 建议 105 / 外煞 83 —— 都小于上限
    expect(EXPORT_FULL_CAP).toBeGreaterThan(214);
  });

  it('② 阳宅导出：0 处"共 N 列前 M"（外部机构建议 105 条全部列出）', () => {
    const html = buildFengshuiSectionBlocks({ type: 'yang', data: load(YANG) }).map((b) => b.bodyHtml ?? '').join('\n');
    expect(truncated(html)).toEqual([]);
    // 不截断时提示后缀为空（takeWithNote 未截断 ⇒ note=''），因此看"没有列前"而不是看总数
    expect(html).toContain('各派处置建议（去重）');
    expect(html).not.toContain('列前 12');
    expect(html).not.toContain('（见面板）');
  }, 120_000);

  it('③ 阴宅导出：候选穴/外煞/条文全部列出（0 处截断）', () => {
    const html = buildFengshuiSectionBlocks({ type: 'yin', data: load(YIN) }).map((b) => b.bodyHtml ?? '').join('\n');
    expect(truncated(html)).toEqual([]);
    expect(html).not.toContain('列前 40');
    expect(html).not.toContain('列前 5（');
  }, 120_000);

  it('④ 源码：导出侧不再用小于上限的 N（防回退）', () => {
    const src = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    // takeWithNote 的第二参必须是 EXPORT_FULL_CAP（不许再出现字面量 12/24/40…）
    const bad = [...src.matchAll(/takeWithNote\([^,]+,\s*(\d+)\)/g)].map((m) => m[1]);
    expect(bad, `仍有字面量上限：${bad.join(',')}`).toEqual([]);
    expect(src).toContain('EXPORT_FULL_CAP');
    // 闸门判据存在（截断即红）
    expect(fs.readFileSync('scripts/audit_export_text_leaks.mjs', 'utf8')).toContain('truncatedLists');
  });
});
