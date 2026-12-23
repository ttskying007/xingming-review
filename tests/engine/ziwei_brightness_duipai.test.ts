/**
 * B228 紫微十四主星亮度表古籍对拍
 *
 * 权威基准：
 *   - 引擎表源：《紫微斗数全书》卷二「安紫微诸星庙陷表」（维基文库本，批次 58 全文取证修正）
 *   - 互验源：iztro v2.6.1 STARS_INFO.brightness（《全书》口径，14 星×12 宫 168 值）
 *   - 古文明文锚点：《全书》卷二·论命宫诀第六十五（docs/gj/txt/ziwei_quanshu_gongjue_nandou.txt，
 *     B227 批次采集）逐宫庙陷判语：
 *       紫微「午宫入庙」「丑未宫入庙」「辰戌宫得地」「寅申宫旺地」「巳亥宫旺地」
 *       天机「子午宫入庙」「卯酉宫旺地」「寅申宫得地」「辰戌宫利益」「丑未宫陷地」
 *
 * 对拍结论（B228）：168 值与 iztro 0 差异；论命宫诀明文逐条一致。
 * 注：7 级体系（庙旺得利平不陷）中「不」级出自《全书》庙陷表「不得地」；评分权重
 * BRIGHTNESS_SCORES_7 为工程量化（developer_note），非古籍数值。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { BRIGHTNESS_TABLE } from '../../src/engine/ziwei/ziwei_stars';

const CORPUS_DIR = resolve(__dirname, '../../docs/gj/txt');
const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** iztro v2.6.1 lib/data/stars.js STARS_INFO（亮度数组索引 j=0 为寅宫） */
const IZTRO_BRIGHTNESS: Record<string, string[]> = {
  紫微: ['旺', '旺', '得', '旺', '庙', '庙', '旺', '旺', '得', '旺', '平', '庙'],
  天机: ['得', '旺', '利', '平', '庙', '陷', '得', '旺', '利', '平', '庙', '陷'],
  太阳: ['旺', '庙', '旺', '旺', '旺', '得', '得', '平', '不', '陷', '陷', '不'],
  武曲: ['得', '利', '庙', '平', '旺', '庙', '得', '利', '庙', '平', '旺', '庙'],
  天同: ['利', '平', '平', '庙', '陷', '不', '旺', '平', '平', '庙', '旺', '不'],
  廉贞: ['庙', '平', '利', '陷', '平', '利', '庙', '平', '利', '陷', '平', '利'],
  天府: ['庙', '得', '庙', '得', '旺', '庙', '得', '旺', '庙', '得', '庙', '庙'],
  太阴: ['旺', '陷', '陷', '陷', '不', '不', '利', '旺', '旺', '庙', '庙', '庙'],
  贪狼: ['平', '利', '庙', '陷', '旺', '庙', '平', '利', '庙', '陷', '旺', '庙'],
  巨门: ['庙', '庙', '陷', '旺', '旺', '不', '庙', '庙', '陷', '旺', '旺', '不'],
  天相: ['庙', '陷', '得', '得', '庙', '得', '庙', '陷', '得', '得', '庙', '庙'],
  天梁: ['庙', '庙', '庙', '陷', '庙', '旺', '陷', '得', '庙', '陷', '庙', '旺'],
  七杀: ['庙', '旺', '庙', '平', '旺', '庙', '庙', '旺', '庙', '平', '旺', '庙'],
  破军: ['得', '陷', '旺', '平', '庙', '旺', '得', '陷', '旺', '平', '庙', '旺'],
};

describe('B228: 十四主星亮度表对拍', () => {
  it('古籍明文锚点存在（论命宫诀第六十五 逐宫庙陷判语）', () => {
    const txt = readFileSync(resolve(CORPUS_DIR, 'ziwei_quanshu_gongjue_nandou.txt'), 'utf-8');
    // 紫微节
    expect(txt).toContain('午宫入庙喜甲丁己生人财官格');
    expect(txt).toContain('丑未宫入庙与破军同度');
    expect(txt).toContain('辰戌宫得地与天相同度');
    expect(txt).toContain('寅申宫旺地与天府同度');
    expect(txt).toContain('巳亥宫旺地与七杀同度');
    // 天机节
    expect(txt).toContain('子午宫入庙，丁己癸甲庚壬生人财官格');
    expect(txt).toContain('丑未宫陷地');
    expect(txt).toContain('辰戌宫利益与天梁同度');
  });

  it('亮度表 168 值（14星×12宫）与 iztro 《全书》口径 0 差异', () => {
    const diffs: string[] = [];
    for (const [star, izArr] of Object.entries(IZTRO_BRIGHTNESS)) {
      const engineArr = BRIGHTNESS_TABLE[star];
      expect(engineArr, `${star} 应在引擎亮度表中`).toBeTruthy();
      expect(engineArr).toHaveLength(12);
      for (let i = 0; i < 12; i++) {
        const j = (i - 2 + 12) % 12; // 引擎 0=子 ↔ iztro 0=寅
        if (engineArr[i] !== izArr[j]) {
          diffs.push(`${star} ${DIZHI[i]}宫 引擎=${engineArr[i]} iztro=${izArr[j]}`);
        }
      }
    }
    expect(diffs, `亮度表差异：\n${diffs.join('\n')}`).toHaveLength(0);
  });

  it('论命宫诀明文逐条与亮度表一致（紫微/天机抽查）', () => {
    // 紫微：午入庙、丑未入庙、辰戌得地、寅申旺地、巳亥旺地
    expect(BRIGHTNESS_TABLE['紫微'][6]).toBe('庙'); // 午
    expect(BRIGHTNESS_TABLE['紫微'][1]).toBe('庙'); // 丑
    expect(BRIGHTNESS_TABLE['紫微'][7]).toBe('庙'); // 未
    expect(BRIGHTNESS_TABLE['紫微'][4]).toBe('得'); // 辰
    expect(BRIGHTNESS_TABLE['紫微'][10]).toBe('得'); // 戌
    expect(BRIGHTNESS_TABLE['紫微'][2]).toBe('旺'); // 寅
    expect(BRIGHTNESS_TABLE['紫微'][8]).toBe('旺'); // 申
    // 天机：子午入庙、丑未陷地、辰戌利益、寅申得地
    expect(BRIGHTNESS_TABLE['天机'][0]).toBe('庙'); // 子
    expect(BRIGHTNESS_TABLE['天机'][6]).toBe('庙'); // 午
    expect(BRIGHTNESS_TABLE['天机'][1]).toBe('陷'); // 丑
    expect(BRIGHTNESS_TABLE['天机'][7]).toBe('陷'); // 未
    expect(BRIGHTNESS_TABLE['天机'][4]).toBe('利'); // 辰
    expect(BRIGHTNESS_TABLE['天机'][10]).toBe('利'); // 戌
    expect(BRIGHTNESS_TABLE['天机'][2]).toBe('得'); // 寅
  });
});
