import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tianxiongGong, assessShaDieSha } from '../../src/engine/qizheng/qizheng_xianlun_shensha';

/**
 * B3364 — 观星要诀「煞迭煞」限运线
 *
 * 语证 L1140：「如限见原天雄，再犯流天雄，并的刃劫亡等杀是也…刃并天雄劫加地雌限路危则亡…
 *  天雄的劫刃宫中，怕迭流年太岁冲，祸起萧墙生百出。」
 *
 * 口径：天雄=驾前第九位（太岁+8）；原/流天雄同临限宫=双迭；仅流天雄=单煞。
 * 诚：的煞/亡神/地雌无七政表未接，仅劫煞/羊刃（项目已有表）。
 */

const SRC = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_xianlun_shensha.ts'), 'utf8');
const ENG = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_liunian_engine.ts'), 'utf8');

describe('B3364 煞迭煞', () => {
  it('锁1：天雄宫=太岁+8 位（子→申、午→寅）', () => {
    expect(tianxiongGong('子')).toBe('申');
    expect(tianxiongGong('午')).toBe('寅');
    expect(tianxiongGong('x')).toBeNull();
  });

  it('锁2：原/流天雄同临限宫 → 双迭合断（官灾死败转为凶）', () => {
    // 子年天雄申；申年天雄辰… 取同年：子年 + 子年 → 申
    const r = assessShaDieSha({ limitGong: '申', natalYearZhi: '子', liunianYearZhi: '子' });
    expect(r).toHaveLength(1);
    expect(r[0].rule).toBe('煞迭煞');
    expect(r[0].verdict).toContain('煞迭煞');
    expect(r[0].verdict).toContain('官灾死败转为凶');
  });

  it('锁3：仅流天雄到限 → 单煞提示（不作双迭合断）', () => {
    const r = assessShaDieSha({ limitGong: '申', natalYearZhi: '寅', liunianYearZhi: '子' });
    expect(r).toHaveLength(1);
    expect(r[0].verdict).toContain('单煞临限');
    expect(r[0].verdict).not.toContain('煞迭煞，祸起萧墙');
  });

  it('锁4：限宫并见劫煞/羊刃 → 追加「刃并天雄劫加地雌，限路危则亡」', () => {
    const r = assessShaDieSha({ limitGong: '申', natalYearZhi: '子', liunianYearZhi: '子', extraSha: ['劫煞'] });
    expect(r[0].verdict).toContain('刃并天雄劫加地雌');
    expect(r[0].verdict).toContain('限路危则亡');
  });

  it('锁5：均不到限 → 不注；引擎接线在位', () => {
    expect(assessShaDieSha({ limitGong: '子', natalYearZhi: '子', liunianYearZhi: '寅' })).toHaveLength(0);
    expect(SRC).toContain('煞迭煞');
    expect(ENG).toContain('assessShaDieSha({');
    expect(ENG).toContain("['劫煞', '羊刃']");
  });
});
