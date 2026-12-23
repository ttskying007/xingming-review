/**
 * B1205 永久锁：混天寿元 htShouMing 黄金对拍——《陈抟神数秘旨》马川版全书 v2 新 recovered 权威算例。
 * 书算例（docs/gj/txt/chentuan_shenzhi_mizhi_v2_马川.pdf提取.txt 壽命口訣節）：
 *   地山谦卦 75-76 岁段 丙申（阳爻，太玄配数 丙7+申7+阳25=39），
 *   大运条文序数 2175、8181（各位数字和 15、18）→ sum=72 能被 36 除尽；
 *   查 36 秘数卦位表 36=睽卦（死）→ 阳爻取奇数岁 → 寿年 75；
 *   (75-10)÷12=5 余 5 → 条文=5×1000+5×10+307=5357「五千三百数逢空，寿至七十五岁终」。
 * 依据链：交付包 HUNTIAN_CALC.htShouMing 移植（B1188 前期）→ 本书算例端到端复现（B1205）。
 */
import { describe, it, expect } from 'vitest';
import { htShouMing } from '../../src/engine/dading/huntianfu';

describe('B1205 混天寿元 htShouMing 书例黄金对拍', () => {
  it('① 书算例：丙申阳爻 75-76 段，大运序数 2175/8181 → 寿年 75、条文 5357', () => {
    const r = htShouMing('丙申', true, 2175, 8181, 75);
    expect(r.g).toBe(7); // 太玄干配数 丙=7
    expect(r.z).toBe(7); // 太玄支配数 申=7
    expect(r.add).toBe(25); // 阳爻加 25
    expect(r.d1).toBe(15); // 2+1+7+5
    expect(r.d2).toBe(18); // 8+1+8+1
    expect(r.sum).toBe(72); // 39+15+18
    expect(r.exact).toBe(true); // 72÷36 除尽=死地
    expect(r.shouYear).toBe(75); // 阳爻取奇数岁
    expect(r.shang).toBe(5);
    expect(r.yuS).toBe(5);
    expect(r.tiaowen).toBe(5357); // 5×1000+5×10+307
  });

  it('② 阴爻取偶数岁：69-70 段阴爻 → 寿年 70、余 0 走 (商-1)×10+12307 分支', () => {
    // 丙7+申7+阴30=44；9991→28；0→0；sum=72 除尽；69-70 段阴爻取 70；(70-10)÷12=5 余 0
    const r = htShouMing('丙申', false, 9991, 0, 69);
    expect(r.exact).toBe(true);
    expect(r.shouYear).toBe(70);
    expect(r.shang).toBe(5);
    expect(r.yuS).toBe(0);
    expect(r.tiaowen).toBe(12347); // (5-1)×10+12307
  });

  it('③ 非 36 除尽 → 非死地（shouYear/tiaowen 为 null）', () => {
    const r = htShouMing('丙申', true, 1000, 1000, 75); // 39+1+1=41 不被 36 除尽
    expect(r.exact).toBe(false);
    expect(r.shouYear).toBeNull();
    expect(r.tiaowen).toBeNull();
  });
});
