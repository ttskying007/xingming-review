/**
 * B3140 水法迭代——四路黄泉 HNJ_044 后四句对拍补全锁（water_method.ts HUANG_QUAN_MAP）
 * 语证（红囊经 HNJ_044 逐字）：
 *  「四路黄泉断／庚丁坤上是黄泉。坤向庚丁不可言。甲癸向中忧见艮。辛壬水路怕当乾。
 *    乾向若教辛水见。艮逢甲癸宅须迁。巽逢乙丙须当忌。有人犯了定忧前。」
 * B1425 建表时后四向由对称反推（乾→壬子癸/艮→甲卯乙/巽→乙辰巳/坤→丁午丙），
 * 缺语证字面忌水：乾+辛/艮+癸/巽+丙/坤+庚——本轮补全（双山同宫扩展保留）。
 * 诚实登记：红囊经注「此专以去水言」vs 现实现「来凶去吉（消煞）」口径分歧——维持现状另评。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { checkHuangQuan } from '../../src/engine/fengshui/yin/water_method';

describe('b3140 huangquan HNJ_044 duipai lock', () => {
  it('锁1: 后四句语证字面忌水逐向命中（来水凶产）', () => {
    expect(checkHuangQuan('乾', '辛', '来水').isHuangQuan).toBe(true);
    expect(checkHuangQuan('艮', '癸', '来水').isHuangQuan).toBe(true);
    expect(checkHuangQuan('艮', '甲', '来水').isHuangQuan).toBe(true);
    expect(checkHuangQuan('巽', '丙', '来水').isHuangQuan).toBe(true);
    expect(checkHuangQuan('巽', '乙', '来水').isHuangQuan).toBe(true);
    expect(checkHuangQuan('坤', '庚', '来水').isHuangQuan).toBe(true);
    expect(checkHuangQuan('坤', '丁', '来水').isHuangQuan).toBe(true);
  });

  it('锁2: 前四句回归（庚丁坤/甲癸艮/乙丙巽/辛壬乾）+双山扩展', () => {
    expect(checkHuangQuan('庚', '坤', '来水').isHuangQuan).toBe(true);
    expect(checkHuangQuan('庚', '申', '来水').isHuangQuan).toBe(true);
    expect(checkHuangQuan('壬', '乾', '来水').isHuangQuan).toBe(true);
    expect(checkHuangQuan('甲', '寅', '来水').isHuangQuan).toBe(true);
    // 无关水不触发
    expect(checkHuangQuan('乾', '甲', '来水').isHuangQuan).toBe(false);
  });

  it('锁3: 源码锚（语证注记+四补全键逐字）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/water_method.ts'), 'utf-8');
    expect(src).toContain('乾向若教辛水见');
    expect(src).toContain('B3140 对拍补全');
    expect(src).toContain("'乾': ['辛','壬','子','癸']");
    expect(src).toContain("'艮': ['甲','癸','卯','乙']");
    expect(src).toContain("'巽': ['乙','丙','辰','巳']");
    expect(src).toContain("'坤': ['丁','庚','午','丙']");
  });

  it('锁4: 登记锚（专以去水言口径分歧）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/water_method.ts'), 'utf-8');
    expect(src).toContain('此专以去水言');
  });
});
