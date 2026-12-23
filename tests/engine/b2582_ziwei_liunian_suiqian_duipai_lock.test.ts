/**
 * B2582 锁：紫微流年层真值对拍（A 方向·古籍语证实装）
 *
 * 对拍范围（实机探针 5/5 通过 + 古籍原文逐条核对）：
 * ①calcLiunianMingGong 太岁法（B463 锚）：流年命宫=流年支所坐宫。探针 5 例
 *   甲子→子/庚辰→辰/丙午→午/辛亥→亥/乙卯→卯 全过（《紫微斗数全书》：「以流年
 *   太岁所落之宫为流年命宫」）。
 * ②北派十干四化表（SIHUA_TABLE_BEIPAI）逐干对拍《全书》卷二四化诀：
 *   甲廉破武阳/乙机梁紫阴/丙同机昌廉/丁阴同机巨/戊贪阴弼机/己武贪梁曲/
 *   庚阳武阴同/辛巨阳曲昌/壬梁紫府武（B 系列考证科=天府，非左辅）/癸破巨阴贪。
 * ③岁前十二神序列（B232 考证锚）：《全书》通行序 岁建/晦气/丧门/贯索/官符/小耗/
 *   大耗/龙德/白虎/天德/吊客/病符，岁建起流年支顺行。
 * ④将前十二神起点（B1289 修正锚）：申子辰→子/巳酉丑→酉/寅午戌→午/亥卯未→卯，
 *   将星起三合局旺支顺行。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calcLiunianMingGong, calcLiuNianSuiqian, calcLiuNianJiangqian } from '../../src/engine/ziwei/ziwei_transit';
import { SIHUA_TABLE_BEIPAI } from '../../src/engine/ziwei/ziwei_stars';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const chart = { palaces: DIZHI.map((d) => ({ name: 'X', dizhi: d })) } as unknown as ZiweiChart;

describe('B2582 紫微流年真值对拍', () => {
  it('流年命宫太岁法 5 例（《全书》口径）', () => {
    const cases: Array<[string, string, number]> = [
      ['甲', '子', 0], ['庚', '辰', 4], ['丙', '午', 6], ['辛', '亥', 11], ['乙', '卯', 3],
    ];
    for (const [g, z, expectIdx] of cases) {
      const r = calcLiunianMingGong(chart, g, z);
      expect(r.mingGong).toBe(expectIdx);
      expect(r.dizhi).toBe(DIZHI[expectIdx]);
    }
  });

  it('北派十干四化表逐干对拍《全书》诀', () => {
    const expectTable: Record<string, [string, string, string, string]> = {
      '甲': ['廉贞', '破军', '武曲', '太阳'],
      '乙': ['天机', '天梁', '紫微', '太阴'],
      '丙': ['天同', '天机', '文昌', '廉贞'],
      '丁': ['太阴', '天同', '天机', '巨门'],
      '戊': ['贪狼', '太阴', '右弼', '天机'],
      '己': ['武曲', '贪狼', '天梁', '文曲'],
      '庚': ['太阳', '武曲', '太阴', '天同'],
      '辛': ['巨门', '太阳', '文曲', '文昌'],
      '壬': ['天梁', '紫微', '天府', '武曲'],
      '癸': ['破军', '巨门', '太阴', '贪狼'],
    };
    for (const [gan, [lu, quan, ke, ji]] of Object.entries(expectTable)) {
      const t = SIHUA_TABLE_BEIPAI[gan];
      expect([t.lu, t.quan, t.ke, t.ji], `${gan}干四化`).toEqual([lu, quan, ke, ji]);
    }
  });

  it('岁前/将前十二神序列与起点', () => {
    const src = readFileSync(ROOT + 'src/engine/ziwei/ziwei_misc_stars.ts', 'utf-8');
    expect(src).toContain('"岁建", "晦气", "丧门", "贯索", "官符", "小耗"');
    // 岁前：子年岁建在子宫（index 0）
    const sui = calcLiuNianSuiqian('子');
    expect(sui['岁建']).toBe(0);
    expect(sui['病符']).toBe(11);
    // 将前：申子辰局旺支=子（0）起将星
    const jiang = calcLiuNianJiangqian('申');
    expect(jiang['将星']).toBe(0);
    // 巳酉丑局旺支=酉（9）
    expect(calcLiuNianJiangqian('巳')['将星']).toBe(9);
  });
});
