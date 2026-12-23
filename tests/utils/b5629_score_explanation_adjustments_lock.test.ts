/**
 * B5629 —— **分数构成里的 `+0` / `+1.55e-15`**（B5628 同族，第三处显示入口）
 *
 * 现场：阴宅面板 `scoreExplanation.adjustments` 直接 `{a.points}` 原样打印：
 * - `points: 0` ⇒ 显示 **`+0（某调整）`**（不存在的调整）；
 * - 浮点残差 ⇒ 显示 **`+1.552713678800501e-15（…）`**；
 * 而导出侧 B5596 早已 `.filter((a) => a.points !== 0)` —— **两条路径又分叉**。
 *
 * 本锁：①`formatAdjustments` 过滤 0/残差、保留符号与 0.1 取整；
 * ②空数组 ⇒ 调用方不渲染（不是渲染空 span）；③面板源码：不许再直接打印 `a.points`；
 * ④`weightedBase` / `final` 走 `Math.round`（与导出一致，防 `62.00000000000001`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatAdjustments } from '../../src/utils/score_delta.ts';

describe('B5629 分数构成调整项', () => {
  it('① 过滤 0 与残差，保留符号/取整', () => {
    const out = formatAdjustments([
      { kind: '龙脉', points: 0 },
      { kind: '浮点残差', points: 1.552713678800501e-15 },
      { kind: '砂', points: -3 },
      { kind: '水', points: 2.4499999999999997 },
      { kind: '空', points: undefined },
    ]);
    expect(out).toEqual([
      { kind: '砂', text: '-3', positive: false },
      { kind: '水', text: '+2.4', positive: true },
    ]);
  });

  it('② 全为 0 ⇒ 空数组（调用方整段不渲染）', () => {
    expect(formatAdjustments([{ kind: 'a', points: 0 }, { kind: 'b', points: 1e-16 }])).toEqual([]);
    expect(formatAdjustments(null)).toEqual([]);
    expect(formatAdjustments(undefined)).toEqual([]);
  });

  it('③ 面板源码：不许再直接打印 a.points；改用 formatAdjustments', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('formatAdjustments(p.scoreExplanation.adjustments)');
    expect(src).not.toMatch(/\{a\.points >= 0 \? '\+' : ''\}\{a\.points\}/);
  });

  it('④ weightedBase / final 走 Math.round（防 62.00000000000001）', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('Math.round(p.scoreExplanation.weightedBase)');
    expect(src).toContain('Math.round(p.scoreExplanation.final)');
  });

  it('⑤ 导出侧（report_section_content）也走 formatAdjustments，不许只 filter(points!==0)', () => {
    const src = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    expect(src).toContain('formatAdjustments(e.adjustments)');
    // 反证：残差过滤不能只写 `!== 0`（1.55e-15 会原样出现在导出表格里）
    expect(src).not.toContain(".filter((a) => a.points !== 0)");
    expect(src).not.toContain('${a.points > 0 ?');
  });

  it('⑤b PDF 导出（fengshui_pdf_export）是第四个出口，同样不许 filter(points!==0)', () => {
    const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    expect(src).toContain('formatAdjustments(ex.adjustments)');
    expect(src).not.toContain('.filter((a) => a.points !== 0)');
    expect(src).toContain('= ${Math.round(ex.final)}');
  });

  it('⑥ 陈旧锁：没了单一真源区段后，锁不许再去旧文件里切片（B5622 遗留）', () => {
    // B5622 把 FS_KEY_LABEL 搬到 src/utils/fengshui_key_labels.ts，
    // 但 `b5621` ④ 仍在 report_section_content.ts 里找 `const FS_KEY_LABEL`：
    // indexOf 返回 -1 ⇒ slice(-1, …) === '' ⇒ 六个键的正则全部落空 ⇒ 锁必红。
    const dir = 'tests';
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true })
      .flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
    const offenders = walk(dir)
      .filter((f) => /\.test\.tsx?$/.test(f) && !f.endsWith('b5629_score_explanation_adjustments_lock.test.ts'))
      .filter((f) => {
        // 只认**正向查找**：`src.indexOf('const FS_KEY_LABEL')` 这类切片锚点。
        // 反证断言（`not.toMatch(/const FS_KEY_LABEL/)`）是合法的迁移锁，不在此列。
        return fs.readFileSync(f, 'utf8').split('\n').some((line) =>
          line.includes("indexOf('const FS_KEY_LABEL')") && !line.includes('not.'));
      });
    expect(offenders).toEqual([]);
  });
});
