/**
 * B915 永久测试：元辰（大耗）实装 + 语料锚定
 *
 * 语料锚（《五行精纪》【论元辰】多源 + 《三命通会》同规则）：
 * ①烛神经：「元辰大耗者，阳男阴女，在冲前一位支辰；阴男阳女，在冲后一辰」
 * ②阎东叟书（方朔/仲舒，风杀左右说）：「阴男阳女，在冲后一辰…阳男阴女，在冲前一辰」
 * ③三命钤例证：「甲子生男，与甲午对冲，即乙未为正元辰，丁未、己未、辛未、癸未，
 *   为半元辰」（半元辰=支同干异，本库按支位不另判）
 * ④常术口诀（未分男女，年支阴阳交替±1）：「鼠忌羊头上，牛嗔马不耕，虎憎鸡觜堑，
 *   猴冤兔不平，龙嫌猪面黑，蛇惊犬吠声」——子→未(+1)/丑→午(−1)/寅→酉(+1)/卯→申(−1)/
 *   辰→亥(+1)/巳→戌(−1)
 * ⑤《三命通会》：「冲前一位支辰，阴男阳女在冲后[一辰]」
 *
 * 规则：阳男（阳年+男）与阴女（阴年+女）→ 年支冲位 +1；阴男与阳女 → −1。
 * 性别未提供则不判（诚实降级，B764 先例）。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function mk(yearZhi: string, dayZhi: string, gender?: 'male' | 'female'): ShenshaCalcInput {
  // 年干取与该年支同阴阳者（60 甲子中干支阴阳恒一致）：阳支配甲，阴支配乙
  const YANG_ZHI = ['子', '寅', '辰', '午', '申', '戌'];
  const yearGan = YANG_ZHI.includes(yearZhi) ? '甲' : '乙';
  return {
    yearGan, yearZhi, monthGan: '丙', monthZhi: '寅',
    dayGan: '戊', dayZhi, hourGan: '庚', hourZhi: '申',
    gender,
  } as ShenshaCalcInput;
}

// 断言日柱 trigger（mk 固定月支寅/时支申，可能与元辰目标位撞位，故锁定日柱）
const hit = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id && x.trigger.includes('日柱'));

describe('B915: 元辰命中（阳男阴女冲前一位 / 阴男阳女冲后一位）', () => {
  it('三命钤例证：甲子生男 → 冲甲午 → 前一位未（日支未命中）', () => {
    const r = calcShensha(mk('子', '未', 'male'));
    expect(hit(r, 'x041'), '甲子年男 日支未 应命中元辰').toBe(true);
  });

  it('阴男：乙丑年男 → 冲未 → 后一位午', () => {
    expect(hit(calcShensha(mk('丑', '午', 'male')), 'x041')).toBe(true);
  });

  it('阳女：甲子年女 → 冲午 → 后一位巳', () => {
    expect(hit(calcShensha(mk('子', '巳', 'female')), 'x041')).toBe(true);
    expect(hit(calcShensha(mk('子', '未', 'female')), 'x041'), '阳女不取冲前一位').toBe(false);
  });

  it('阴女：乙丑年女 → 冲未 → 前一位申', () => {
    expect(hit(calcShensha(mk('丑', '申', 'female')), 'x041')).toBe(true);
    expect(hit(calcShensha(mk('丑', '午', 'female')), 'x041'), '阴女不取冲后一位').toBe(false);
  });

  it('负断：冲位本身不命中（甲子年男 日支午）', () => {
    expect(hit(calcShensha(mk('子', '午', 'male')), 'x041')).toBe(false);
  });

  it('性别未提供 → 不判（诚实降级，B764 先例）', () => {
    expect(hit(calcShensha(mk('子', '未')), 'x041')).toBe(false);
  });
});

describe('B915: 常术口诀全扫（年支阴阳交替±1，男性）', () => {
  it('六组口诀逐组对拍：子→未/丑→午/寅→酉/卯→申/辰→亥/巳→戌', () => {
    const pairs: Array<[string, string]> = [
      ['子', '未'], ['丑', '午'], ['寅', '酉'],
      ['卯', '申'], ['辰', '亥'], ['巳', '戌'],
    ];
    for (const [yearZhi, target] of pairs) {
      expect(hit(calcShensha(mk(yearZhi, target, 'male')), 'x041'), `${yearZhi}年男 日支${target} 应命中`).toBe(true);
    }
  });

  it('12 年支穷举（男性）：日支=规则位必命中、邻位不命中', () => {
    const ZHI = '子丑寅卯辰巳午未申酉戌亥';
    for (let i = 0; i < 12; i++) {
      const yz = ZHI[i];
      const chongIdx = (i + 6) % 12;
      const forward = i % 2 === 0; // 阳支 → +1
      const target = ZHI[(chongIdx + (forward ? 1 : -1) + 12) % 12];
      const wrong = ZHI[(chongIdx + (forward ? -1 : 1) + 12) % 12];
      expect(hit(calcShensha(mk(yz, target, 'male')), 'x041'), `${yz}年男 日支${target}`).toBe(true);
      expect(hit(calcShensha(mk(yz, wrong, 'male')), 'x041'), `${yz}年男 日支${wrong} 不应命中`).toBe(false);
    }
  });
});

describe('B915: 元辰条目与计数锁', () => {
  it('x041 元辰 method=custom:yuanchen、base=年支·性别、score=-3 不变', async () => {
    const { SHENSHA_LIB } = await import('../../src/engine/bazi/shensha_lib');
    const yc = SHENSHA_LIB.find((d) => d.id === 'x041');
    expect(yc?.method).toBe('custom:yuanchen');
    expect(yc?.base).toBe('年支·性别');
    expect(yc?.score).toBe(-3);
  });

  it('na 计数 125（B1259 n036→alias、B1260 n033/n034 落表）', async () => {
    const { SHENSHA_LIB } = await import('../../src/engine/bazi/shensha_lib');
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101); // B966-B975 落表/补建（157→138）
  });
});