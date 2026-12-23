/**
 * B2559 锁：大运增强维度交互面板渲染出口补齐（⑥缺口×5）
 *
 * ⑥数据完整性缺口（b2557/b2558 方法平移至八字）：
 *   DayunDetail 增强维度 nayinAnalysis（B545 纳音接线）/ fanyinAnalysis（反吟）/
 *   gaotouAnalysis（B1593 盖头说）/ hiddenRelations（暗合暗冲）/ relations（与原局
 *   四柱关系 withYear/Month/Day/Hour）引擎产出、导出报告 DayunSection 全量消费
 *   （B1593 锁 UI 锚在导出侧），但交互主面板 BaziPanel DayunTable 零显示——
 *   用户在交互面板看不到反吟/盖头/暗合等关键批断。
 *
 * 修复：DayunTable detail 块内补增强五条（紧凑同构 DayunSection 形制）。
 *
 * 锁：
 * ①引擎产出存续（DayunDetail 五字段类型不回退）；
 * ②交互面板消费在位（五字段+「与原局」+B2559 锚）；
 * ③导出侧存续（DayunSection 消费不被回退）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2559 大运增强维度 UI 出口锁', () => {
  it('引擎产出存续：DayunDetail 增强维度字段在位', () => {
    const eng = read('src/engine/bazi/bazi_dayun_detail.ts');
    expect(eng).toContain('nayinAnalysis?: string');
    expect(eng).toContain('fanyinAnalysis?: string');
    expect(eng).toContain('gaotouAnalysis?: { verdict');
    expect(eng).toContain('hiddenRelations?: string');
    expect(eng).toContain('withYear: string');
  });

  it('交互面板消费在位：DayunTable 增强五条+B2559 锚', () => {
    const ui = read('src/components/panels/BaziPanel.tsx');
    expect(ui).toContain('detail.nayinAnalysis');
    expect(ui).toContain('detail.fanyinAnalysis');
    expect(ui).toContain('detail.gaotouAnalysis');
    expect(ui).toContain('detail.hiddenRelations');
    expect(ui).toContain('detail.relations.withYear');
    expect(ui).toContain('B2559');
    expect(ui).toContain('纳音五行：');
    expect(ui).toContain('反吟：');
    expect(ui).toContain('盖头说（');
    expect(ui).toContain('暗合暗冲：');
    expect(ui).toContain('与原局：');
  });

  it('导出侧存续：DayunSection 全量消费不回退（B1593 锚）', () => {
    const exp = read('src/components/report/sections/DayunSection.tsx');
    expect(exp).toContain('detail.gaotouAnalysis');
    expect(exp).toContain('detail.nayinAnalysis');
    expect(exp).toContain('detail.fanyinAnalysis');
    expect(exp).toContain('detail.hiddenRelations');
    expect(exp).toContain('detail.keyYears');
  });
});
