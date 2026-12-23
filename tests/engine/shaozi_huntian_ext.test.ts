import { describe, it, expect } from 'vitest';
import { shaoziHuntian, shaoziLiunianZaiHuo } from '../../src/engine/shaozi/shaozi_huntian';

describe('邵子混天四推扩展（寿元/灾祸）', () => {
  it('财运/职业仍正常（例B 归妹 → 8268/5388 不回退）', () => {
    const r = shaoziHuntian({ upper: '震', lower: '兑', renMingShu: 9544 });
    expect(r.gong).toBe('兑');
    expect(r.cai?.tiaowen).toBe(8268);
    expect(r.zhi?.tiaowen).toBe(5388);
  });

  it('寿元推演：输入世爻干支 → htShouMing 结果（可能不整除→无寿年）', () => {
    const r = shaoziHuntian({
      upper: '震', lower: '兑', renMingShu: 9544,
      shouInput: { shiGz: '己卯', isYang: false, dayun1: 1234, dayun2: 5678, agePairStart: 25 },
    });
    // 结构存在（exact 可能 false，但字段完整）
    expect(r.shouMing).toBeDefined();
    expect(typeof r.shouMing!.sum).toBe('number');
    expect(r.shouMing!.exact).toBeTypeOf('boolean');
    if (r.shouMing!.exact) {
      expect(r.shouMing!.shouYear).toBeTypeOf('number');
      expect(r.shouMing!.tiaowen).toBeTypeOf('number');
    }
  });

  it('寿元整除 → 寿年 + 条文号', () => {
    // 构造整除输入：g+z+25+ds(d1)+ds(d2) 为 36 倍数
    // 甲=9, 子=9 → g+z=18；需 18+25+ds(d1)+ds(d2) ≡ 0 mod 36 → ds(d1)+ds(d2) ≡ -43 ≡ 29 mod 36
    // ds(9999)=36 不行；ds(999)=27, ds(29)=11 → 38→余2；ds(959)=23,ds(699)=24→47→11
    // 找：ds(d1)=27(999), ds(d2)=2(11) → 27+2=29 ✓ → sum=18+25+29=72=36*2 ✓
    const r = shaoziHuntian({
      upper: '震', lower: '兑', renMingShu: 9544,
      shouInput: { shiGz: '甲子', isYang: true, dayun1: 999, dayun2: 11, agePairStart: 25 },
    });
    expect(r.shouMing!.exact).toBe(true);
    expect(r.shouMing!.shouYear).toBe(25); // agePairStart 25 奇数 → odd=25
    expect(r.shouMing!.tiaowen).toBeTypeOf('number');
  });

  it('流年灾祸：36 秘数=死 → 大凶预警', () => {
    // 构造 htLiuNian 产出 yu=36（si=true）：18+999+2+25=1044=36×29 ✓
    const r = shaoziLiunianZaiHuo('甲子', true, 999, 2, 25);
    expect(r.level).toBe('大凶');
    expect(r.isDeath).toBe(true);
    expect(r.note).toContain('灾祸');
  });

  it('流年灾祸：普通流年返回等级', () => {
    const r = shaoziLiunianZaiHuo('乙丑', true, 1234, 5678, 35);
    expect(['大吉', '吉', '平', '凶', '大凶']).toContain(r.level);
    expect(r.isDeath).toBeTypeOf('boolean');
    expect(typeof r.gua).toBe('string');
  });
});
