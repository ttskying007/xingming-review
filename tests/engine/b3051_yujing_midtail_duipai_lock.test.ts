/**
 * B3051 玉井奥诀中段+尾段对拍收官锁（纯对拍批次，无 src 改动）
 * 语料区间：通会玉井奥诀全程 382330~402312（B3050 记 19111 字为本段口径，
 * 全程≈20000 字；终点=402312「育吾记」继善篇注者署名起）。
 * 对拍定谳：
 * ①中段句群（闉实火土/流行根源/聪明德秀/偏气鄙俗/独煞虚张/露刃聚敛/财库悭鄙/
 *   坎离交会/魁罡权重/十恶大败/水火之象/金土之源/泉石家风/吞啖势繁/重拜双生/
 *   巫医酒色/拱将拱座/四干天乙/金水文华/翰苑标名/魁罡夹贵/阴阳偏用/学堂逢驿马
 *   等）=B1913-B1933 bazi_xiji_houduan 已全装——通会喜忌篇总论与玉井奥诀同文
 *   互见（喜忌篇即采玉井文句编纂），同象在库收口；
 * ②尾段（禄贵运欲显少壮旺地/运气发源力稳/蜚黄腾踏运开官星/运凌身弱扶用神/
 *   岁运吉罔凶善纵恶）=行运动态方法论，不可机判（涉行运流年统财泛义），
 *   诚实登记不装；
 * ③「金神得势至凶」=金神格域 bazi_jinsheng_3/4 在库；「僧道名望/咸池」=
 *   b2997 僧道十药域已在库。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_xiji_houduan.ts'), 'utf-8');
const jinsheng = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_jinsheng_3.ts'), 'utf-8');

describe('B3051 玉井中尾段对拍定谳（xiji_houduan 同文互见覆盖）', () => {
  it('中段句群锚=B1913-B1933 在库（静态源码锚）', () => {
    for (const anchor of [
      '闉实亦由于火土', '流行俱借于根源', '聪明无非徳秀晦懒总爲休囚',
      '偏气俱强而鄙俗本源失托则漂流', '十恶大败', '水火之象，轻清则文章异术',
      '金土之源', '泉石家风', '吞啖势繁', '重拜双生，己亥带支干同类',
      '翰苑标名定禀乾坤瑞气', '魁罡才逢夹贵风宪提刑', '阴阳偏用贵崇极品之尊',
      '拱将拱座并拱印', '学堂逢驿马山斗文章',
    ]) {
      expect(src).toContain(anchor);
    }
  });

  it('金神格域在库（「金神得势至凶」同象）', () => {
    expect(jinsheng).toContain('金神');
  });

  it('尾段行运方法论句不在库=诚实登记（防误装抽查）', () => {
    expect(src).not.toContain('蜚黄腾踏');
    expect(src).not.toContain('运气发源力穏');
  });
});
