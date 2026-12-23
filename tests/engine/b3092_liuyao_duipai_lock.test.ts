/**
 * B3092 六爻域对拍锁（A 线，卜筮正宗·黄金策总断千金赋+通元妙论域）
 * 覆盖（B3084/B3086/B3089/B3091 对拍口径）：
 *   - 千金赋 44 句（ly_qjf_001-044）全收 liuyao_passages；通元妙论 6 篇（无鬼无气/绝处逢生/合处逢冲/
 *     随官入墓/逢冲暗动/助鬼伤身）+启蒙节要 6 篇+增删卜易要义+卜筮部汇考 10 条=24 条 ly_ 桶共 74 条。
 *   - 机判特征面：extractLiuyaoFeatures（世空/世应俱空/月破/旬空/暗动/独发/乱动/X动六亲六神）+
 *     LIUYAO_RULES 触发注记 + liuyao_wangshuai 旺衰曲线（月建 50%+日辰 35%，辟旺相休囚死例）+
 *     应期三法（逢值/逢冲/逢合，增删卜易应期章）。
 *   - 登记不装：反吟/伏吟/三合局=语料桶未收该章（千金赋总断+通元妙论域外，增删卜易专章未录）——非引擎缺口；
 *     千金赋句群为断语训诂体，其机判义已由特征触发面承载，逐句重复实装不装（B2844 教训）。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const root = join(__dirname, '../..');
const passages = readFileSync(join(root, 'src/engine/classics/liuyao_passages.ts'), 'utf-8');
const classicLink = readFileSync(join(root, 'src/engine/liuyao/liuyao_classic_link.ts'), 'utf-8');
const wangshuai = readFileSync(join(root, 'src/engine/liuyao/liuyao_wangshuai.ts'), 'utf-8');

describe('B3092 六爻域对拍（条文桶+特征触发双面固化）', () => {
  it('千金赋 44 句全收（ly_qjf 序列抽锚）+名句锚', () => {
    for (const id of ['ly_qjf_001', 'ly_qjf_011', 'ly_qjf_022', 'ly_qjf_033', 'ly_qjf_044']) {
      expect(passages).toContain(id);
    }
    expect(passages).toContain('动静阴阳，反复迁变');
    expect(passages).toContain('日辰为六爻之主宰');
    expect(passages).toContain('动逢冲而事散，绝逢生而事成');
    expect(passages).toContain('是故吉凶神杀之多端，何如生克制化之一理');
  });

  it('通元妙论 6 篇+启蒙节要歌诀在桶', () => {
    expect(passages).toContain('无鬼无气');
    expect(passages).toContain('绝处逢生');
    expect(passages).toContain('合处逢冲');
    expect(passages).toContain('随官入墓');
    expect(passages).toContain('逢冲暗动');
    expect(passages).toContain('助鬼伤身');
    expect(passages).toContain('甲乙起青龙');
    expect(passages).toContain('乾坤来往换');
  });

  it('机判特征面：extractLiuyaoFeatures 特征标签+LIUYAO_RULES 触发注记', () => {
    expect(classicLink).toContain('世空');
    expect(classicLink).toContain('世应俱空');
    expect(classicLink).toContain('暗动');
    expect(classicLink).toContain('独发');
    expect(classicLink).toContain('乱动');
    expect(passages).toContain('LIUYAO_RULES');
    expect(passages).toContain("'独发'");
  });

  it('旺衰曲线+应期三法（增删卜易例）在引擎', () => {
    expect(wangshuai).toContain('辟旺相休囚死例');
    expect(wangshuai).toContain('增删卜易·应期章');
    expect(wangshuai).toContain('旺相休囚死');
  });

  it('登记不装固化：反吟/伏吟不在语料桶（域外章节，非引擎缺口）', () => {
    expect(passages).not.toContain('反吟');
    expect(passages).not.toContain('伏吟');
  });
});
