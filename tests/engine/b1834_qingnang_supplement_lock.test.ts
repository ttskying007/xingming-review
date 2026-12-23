import { describe, it, expect } from 'vitest';
import { qingnangAoyuSupplement } from '../../src/engine/fengshui/passages/qingnang_aoyu_supp_b1834';
import { qingnangAoyuSupplement2 } from '../../src/engine/fengshui/passages/qingnang_aoyu_supp2_b1834';
import { allFengshuiPassages } from '../../src/engine/fengshui/passages/index';
import { runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

/** B1834 青囊奥语补录锁（殆知阁语料 QNA_026~038，13 条） */

const supp = [...qingnangAoyuSupplement, ...qingnangAoyuSupplement2];

describe('B1834 青囊奥语补录', () => {
  it('1.1 补录 13 条（QNA_026~038 连续无缺号）', () => {
    expect(supp.length).toBe(13);
    const ids = supp.map(p => parseInt(p.id.split('_')[1], 10));
    for (let i = 0; i < 13; i++) expect(ids[i]).toBe(26 + i);
  });

  it('1.2 全部 verified_original + xuankong + 语料源标注', () => {
    for (const p of supp) {
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.school).toBe('xuankong');
      expect(p.sourceUrl).toContain('殆知阁');
      expect(p.text.length).toBeGreaterThanOrEqual(8);
    }
  });

  it('1.3 语料核心句逐条在库（珠宝火坑/一经一纬/天心十道/从外出入/龙歇脉寒）', () => {
    const all = allFengshuiPassages.map(p => p.text).join('|');
    for (const frag of ['二十四山有珠宝', '一经一纬', '要向天心寻十道', '从外出入名为进', '龙歇脉寒', '屈曲流神认来去', '八国城门']) {
      expect(all).toContain(frag);
    }
  });

  it('1.4 新增 8 条可评分规则（dragon×2/sand/water×2/xue/facing×2）', () => {
    const rules = supp.filter(p => p.rule).map(p => p.rule!);
    expect(rules.length).toBe(8);
    const dims = rules.map(r => r.dimension).sort().join(',');
    expect(dims).toBe('dragon,dragon,facing,sand,water,water,xue,xue');
  });

  it('1.5 全库无重复 ID（补录并入后）', () => {
    const ids = new Set<string>();
    for (const p of allFengshuiPassages) {
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
    }
  });

  it('1.6 coverage：青囊奥语 44（B2454 同步：B2179 人子须知 12 条；B2754 审龙总诀 4 条后总量 8075）', () => {
    const r = runCoverageAudit();
    expect(r.total).toBe(8075); // B2454：8059+12 → B2754：+4（RZXZ_031-034）
    const qna = r.bySources.find(s => s.source === '青囊奥语');
    expect(qna).toBeDefined();
    expect(qna!.count).toBe(44);
  });
});
