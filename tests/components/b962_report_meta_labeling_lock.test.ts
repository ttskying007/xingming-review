/**
 * B962 永久测试：报告封面「口径标注」修复（对象插值 → 如实标注）
 *
 * 审计（导出/AI 文本侧口径标注核验）：
 *   - UI 顶栏（`AppHeader`）已显示 `宿表 / 四余 / 版本` ✓；
 *   - 但**报告封面**（`ReportLayout`）原为「版本前缀 + `systemVersion` **对象**」直接插值 ✗ ——
 *     模板插值会把对象渲染成 **「v[object Object]」**（真实渲染缺陷；打印/PDF 导出同样受影响），
 *     且**未标注本次所用口径**，导出件无法追溯。
 *
 * 修复（B962）：改为如实标注 —— `宿表 <mansionSystem> · 四余 <siyuAlgorithm>`
 *   ` · 闰月 <策略中文>`（取自 `report.ziweiChart.leapMonthStrategy`，B960 记录实际生效策略）
 *   ` · 昼夜 <天文地平|传统钟点>`；并全仓扫描确认无其它同类**对象**插值残留。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const NL = /[\r\n]+/;
const isComment = (l: string) => {
  const t = l.trim();
  return t.startsWith('*') || t.startsWith('//') || t.startsWith('/*');
};

describe('B962 报告封面口径标注', () => {
  const s = read('src/components/report/ReportLayout.tsx');
  const codeLines = s.split(NL).filter((l) => !isComment(l));

  it('不再以对象插值渲染 systemVersion（消除 [object Object]）', () => {
    for (const l of codeLines) {
      expect(l.includes('${report.meta.systemVersion}'), `对象插值残留：${l.trim()}`).toBe(false);
    }
  });

  it('如实标注四类口径（宿表 / 四余 / 闰月 / 昼夜）', () => {
    // B5342：口径值先过中文映射（宿表/四余）再插值
    expect(s).toContain('formatMansionSystem(sv.mansionSystem)');
    expect(s).toContain('formatSiyuAlgorithm(sv.siyuAlgorithm)');
    expect(s).toContain('昼夜 ${sv.dayNightPrecision === false');
    // 闰月策略取自紫微盘（B960 记录的实际生效策略）
    expect(s).toContain('report.ziweiChart?.leapMonthStrategy');
    expect(s).toContain('整月归下月');
    expect(s).toContain('15日界');
  });

  it('全仓无同类对象插值反模式残留（仅针对 meta / systemVersion 对象型字段）', () => {
    const offenders: string[] = [];
    const pattern = new RegExp('\\$\\{[a-zA-Z_.?]*(meta|systemVersion)\\}');
    const walk = (dir: string) => {
      for (const e of readdirSync(join(ROOT, dir))) {
        const rel = `${dir}/${e}`;
        if (statSync(join(ROOT, rel)).isDirectory()) walk(rel);
        else if (/\.tsx?$/.test(e)) {
          const src = read(rel);
          if (src.split(NL).some((l) => !isComment(l) && pattern.test(l))) offenders.push(rel);
        }
      }
    };
    walk('src');
    expect(offenders).toEqual([]);
  });
});
