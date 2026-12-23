/**
 * B272 劫煞家族四煞（天煞/地煞/岁煞/刑煞）补建对拍测试
 *
 * 语料锚：
 * - 《三命通会》@91151 明文起例：「天煞在刼煞前二辰，地煞在刼煞前五辰是辰戌丑未也，
 *   岁煞在刼煞前三辰亦是寅申巳亥也，刑煞在刼煞前七辰与将星同位是子午卯酉也。
 *   以上四煞俱主有权，不尅身不为灾，尅身则为灾重。」
 * - 《星学大成》@12930 配套歌诀双源互证：「天煞难招父命长，缠绵宿疾不离床…天煞加临冠带乡…」
 *   「地煞难招母命长…」「年煞原来最是凶…」「月煞月煞之神半吉凶」（大成年煞歌与通会岁煞
 *   位次对应存疑，注记不采其歌诀入断）。
 * - 三组数学自洽验证（劫煞位 +2/+5/+3/+7）：
 *   申子辰局：劫巳→天未/地戌/岁申(本局长生)/刑子(将星)
 *   寅午戌局：劫亥→天丑/地辰/岁寅(本局长生)/刑午(将星)
 *   巳酉丑局：劫寅→天辰/地未/岁巳(本局长生)/刑酉(将星)
 *   亥卯未局：劫申→天戌/地丑/岁亥(本局长生)/刑卯(将星)
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function input(p: { y: [string, string]; m: [string, string]; d: [string, string]; h: [string, string] }): ShenshaCalcInput {
  return {
    yearGan: p.y[0], yearZhi: p.y[1],
    monthGan: p.m[0], monthZhi: p.m[1],
    dayGan: p.d[0], dayZhi: p.d[1],
    hourGan: p.h[0], hourZhi: p.h[1],
  } as ShenshaCalcInput;
}

const hit = (r: ShenshaResult[], id: string, label?: string): boolean =>
  r.some((x) => x.id === id && (!label || x.trigger.includes(label)));

describe('B272 四煞全组对拍（按局表）', () => {
  // 每局盘面：四煞位支分置四柱（年=刑煞位、月=天煞位、日=岁煞位、时=地煞位），一盘中四煞齐验
  const CASES: Array<{ zhi: string; xing: string; tian: string; sui: string; di: string }> = [
    { zhi: '子', xing: '子', tian: '未', sui: '申', di: '戌' },
    { zhi: '午', xing: '午', tian: '丑', sui: '寅', di: '辰' },
    { zhi: '酉', xing: '酉', tian: '辰', sui: '巳', di: '未' },
    { zhi: '卯', xing: '卯', tian: '戌', sui: '亥', di: '丑' },
  ];

  for (const c of CASES) {
    it(`${c.zhi}局：天${c.tian}/地${c.di}/岁${c.sui}/刑${c.xing} 分置四柱全命中`, () => {
      const r = calcShensha(input({
        y: ['甲', c.xing], m: ['丙', c.tian] as [string, string],
        d: ['戊', c.sui], h: ['壬', c.di] as [string, string],
      }));
      expect(hit(r, 'x096', '月柱'), `天煞应在月柱 ${c.tian}`).toBe(true);
      expect(hit(r, 'x097', '时柱'), `地煞应在时柱 ${c.di}`).toBe(true);
      expect(hit(r, 'x098', '日柱'), `岁煞应在日柱 ${c.sui}`).toBe(true);
      expect(hit(r, 'x099', '年柱'), `刑煞应在年柱 ${c.xing}`).toBe(true);
    });
  }

  it('通会「刑煞与将星同位」自证：子局盘年支子=将星位', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['丙', '未'] as [string, string],
      d: ['戊', '申'], h: ['壬', '戌'] as [string, string],
    }));
    expect(hit(r, 'x099', '年柱')).toBe(true);
  });

  it('负断言：盘支避开天煞位支集{未丑辰戌}时天煞/地煞零命中', () => {
    // 注：四煞 16 位支覆盖全部十二支（天=地=四墓库、岁=四孟、刑=四仲），
    // 任何盘支必中某组某煞——故负断言仅针对天/地煞支集设盘（子寅申巳）。
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '申'], h: ['壬', '巳'] as [string, string],
    }));
    expect(hit(r, 'x096')).toBe(false);
    expect(hit(r, 'x097')).toBe(false);
  });

  it('双查：年支午（天煞位丑不在盘）、日支丑=年组天煞位→日柱命中', () => {
    const r = calcShensha(input({
      y: ['甲', '午'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '丑'], h: ['壬', '戌'] as [string, string],
    }));
    expect(hit(r, 'x096', '日柱')).toBe(true);
  });
});

describe('B272 分值与双源注记', () => {
  it('四煞 score：天/地 -4，岁/刑 -3（权星条件凶，轻于劫煞 -5）', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['丙', '未'] as [string, string],
      d: ['戊', '申'], h: ['壬', '戌'] as [string, string],
    }));
    expect(r.find((x) => x.id === 'x096')!.score).toBe(-4);
    expect(r.find((x) => x.id === 'x097')!.score).toBe(-4);
    expect(r.find((x) => x.id === 'x098')!.score).toBe(-3);
    expect(r.find((x) => x.id === 'x099')!.score).toBe(-3);
  });
});
