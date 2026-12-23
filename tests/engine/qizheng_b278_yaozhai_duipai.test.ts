/**
 * B278 七政要着诸星对拍测试（唐符/国印/天马/地驿/天嗣/岁殿/岁驾）
 *
 * 语料锚（《星学大成》卷二）：
 * - 唐符禄前八位是国印禄前九位是【二星守照身命为奇】
 * - 天马地驿四组原文例：申子辰马居寅遁甲禄在寅甲以火为天元禄故火为天马甲木为地驿；
 *   寅午戌马居申遁庚禄在申庚以水为天元禄则水为天马庚金为地驿；巳酉丑马居亥遁壬禄在亥
 *   壬以计为天元禄则计为天马壬水为地驿；亥卯未马在巳遁丙戊禄在己丙以木为天元禄戊以土
 *   为天元禄则木土为天马丙火戊土为地驿
 * - 天嗣：甲月乙水丙炁余丁计戊罗己火居庚孛辛木壬金宿癸人见土是天嗣（即变曜中化贵）
 * - 岁殿：丙辰生人从辰上起甲数至午见丙便是岁殿
 * - 岁驾：若是子年生子宫便是驾
 */
import { describe, it, expect } from 'vitest';
import {
  getQizhengYaoZhai, LU_POSITION, MA_GONG,
} from '../../src/engine/qizheng/qizheng_yaozhai';
import { getBianYaoTable } from '../../src/engine/qizheng/qizheng_bianyao';

const item = (t: ReturnType<typeof getQizhengYaoZhai>, label: string) =>
  t.items.filter((x) => x.label === label).map((x) => x.star);

describe('B278 唐符/国印（禄前八/九位）', () => {
  const CASES: Array<[string, string, string, string]> = [
    // [年干, 禄位, 唐符, 国印]
    ['甲', '寅', '戌', '亥'], ['庚', '申', '辰', '巳'], ['癸', '子', '申', '酉'],
    ['壬', '亥', '未', '申'], ['丙', '巳', '丑', '寅'],
  ];
  for (const [gan, lu, tf, gy] of CASES) {
    it(`${gan}年禄${lu}→唐符${tf}/国印${gy}`, () => {
      expect(LU_POSITION[gan]).toBe(lu);
      const t = getQizhengYaoZhai(gan, '子');
      expect(item(t, '唐符')).toEqual([tf]);
      expect(item(t, '国印')).toEqual([gy]);
    });
  }
});

describe('B278 天马/地驿（马宫遁干化禄主，原文四例）', () => {
  it('申子辰年马居寅遁甲：天马火星/地驿木星（原文例）', () => {
    const t = getQizhengYaoZhai('丁', '辰');
    expect(MA_GONG['辰']).toBe('寅');
    expect(item(t, '天马')).toEqual(['火星']);
    expect(item(t, '地驿')).toEqual(['木星']);
  });

  it('寅午戌年马居申遁庚：天马水星/地驿金星（原文例）', () => {
    const t = getQizhengYaoZhai('丙', '午');
    expect(MA_GONG['午']).toBe('申');
    expect(item(t, '天马')).toEqual(['水星']);
    expect(item(t, '地驿')).toEqual(['金星']);
  });

  it('巳酉丑年马居亥遁壬：天马计都/地驿水星（原文例）', () => {
    const t = getQizhengYaoZhai('戊', '酉');
    expect(MA_GONG['酉']).toBe('亥');
    expect(item(t, '天马')).toEqual(['计都']);
    expect(item(t, '地驿')).toEqual(['水星']);
  });

  it('亥卯未年马居巳遁丙戊双干：天马木星+土星/地驿火星+土星（原文例）', () => {
    const t = getQizhengYaoZhai('庚', '未');
    expect(MA_GONG['未']).toBe('巳');
    expect(item(t, '天马').sort()).toEqual(['土星', '木星'].sort());
    expect(item(t, '地驿').sort()).toEqual(['土星', '火星'].sort());
  });
});

describe('B278 天嗣（十干表+变曜化贵同源互证）', () => {
  const TIANSHI: Record<string, string> = {
    '甲': '太阴', '乙': '水星', '丙': '紫气', '丁': '计都', '戊': '罗睺',
    '己': '火星', '庚': '月孛', '辛': '木星', '壬': '金星', '癸': '土星',
  };
  for (const gan of Object.keys(TIANSHI)) {
    it(`${gan}年天嗣=${TIANSHI[gan]}（与变曜化贵一致）`, () => {
      const t = getQizhengYaoZhai(gan, '子');
      expect(item(t, '天嗣')).toEqual([TIANSHI[gan]]);
      // 原文明证「欲推天嗣者即其变曜中化贵者是也」——与变曜表互证
      const bianyaoGui = getBianYaoTable(gan)['贵'];
      expect(TIANSHI[gan]).toBe(bianyaoGui);
    });
  }
});

describe('B278 岁殿/岁驾', () => {
  it('丙辰生人岁殿=午宫（原文例：从辰上起甲数至午见丙）', () => {
    const t = getQizhengYaoZhai('丙', '辰');
    expect(t.suiDianGong).toBe('午');
  });

  it('甲子生人岁殿=子宫（子起甲即甲）', () => {
    const t = getQizhengYaoZhai('甲', '子');
    expect(t.suiDianGong).toBe('子');
  });

  it('岁驾=年支本宫', () => {
    const t1 = getQizhengYaoZhai('甲', '子');
    const t2 = getQizhengYaoZhai('庚', '戌');
    expect(t1.suiJiaGong).toBe('子');
    expect(t2.suiJiaGong).toBe('戌');
  });
});
