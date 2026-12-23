/**
 * B1953 锁：六神篇第 2 批（三命通会·六神篇 16 条引语/@392253~394140，实装 12 判据 ⑮~㉚）
 * 语证：贵人头上戴财官门克驷马/生旺宫中藏亡刼勇夺三军/为跨马以亡身因得禄而避位/印解两贤之厄财勾六国之争/
 * 众煞混行一仁可化一煞倡乱独力可擒/印居煞地化之以德煞居印地齐之以刑/兄弟破财财得用煞官欺主主须从/
 * 一马在廐人不敢逐一马在野人共逐之/父母一离一合须知印绶临财/夫妻随娶随伤葢为比肩伏马/
 * 子位子填孤嗟伯道妻宫妻守贤齐孟光/入库伤官阴生阳死幇身羊刃喜合嫌冲/权刃复行权刃刀药亡身财官再遇财官贪汚罢职/
 * 禄到长生原有印清任加官马行帝旺旧无伤宦途进爵/财旺身衰逢生即死/刃强财薄见煞生官
 * 实装：src/engine/bazi/bazi_liushen_pian.ts ⑮贵人头上戴财官 ⑯生旺宫中藏亡劫 ⑰为跨马以亡身 ⑱印解两贤之厄
 * ⑲众煞混行一仁可化 ⑳一煞倡乱独力可擒 ㉑印居煞地化之以德 ㉒兄弟破财财得用 ㉓一马在廐人不敢逐
 * ㉔夫妻随娶随伤 ㉕子位子填孤嗟伯道 ㉖妻宫妻守贤齐孟光 ㉗入库伤官阴生阳死 ㉘权刃复行权刃刀药亡身
 * ㉙禄到长生原有印清 ㉚财旺身衰逢生即死（16 判据；父母一离一合/刃强财薄两篇并入 verdict 诚实不单独实装）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLiuShenPian } from '../../src/engine/bazi/bazi_liushen_pian.ts';

const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8')
  .split(String.fromCharCode(13)).join('').split(String.fromCharCode(10)).join('').split(' ').join('');

type P = { gan: string; zhi: string };

const CASES: Array<[string, P[], string, string, string]> = [
  ['gui-ren', [{ gan: '戊', zhi: '未' }, { gan: '辛', zhi: '酉' }, { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }], '甲', '酉', '贵人头上戴财官'],
  ['wang-jie', [{ gan: '壬', zhi: '亥' }, { gan: '癸', zhi: '卯' }, { gan: '甲', zhi: '申' }, { gan: '丙', zhi: '寅' }], '甲', '卯', '生旺宫中藏亡劫'],
  ['kua-ma', [{ gan: '甲', zhi: '卯' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '申' }, { gan: '乙', zhi: '丑' }], '甲', '亥', '为跨马以亡身'],
  ['liang-xian', [{ gan: '庚', zhi: '申' }, { gan: '庚', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }], '甲', '辰', '印解两贤之厄'],
  ['zhong-sha', [{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '辰' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '申' }], '甲', '辰', '众煞混行一仁可化'],
  ['yi-sha', [{ gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }], '甲', '午', '一煞倡乱独力可擒'],
  ['yin-sha-di', [{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }], '甲', '申', '印居煞地化之以德'],
  ['xiong-di', [{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '戌' }], '甲', '亥', '兄弟破财财得用'],
  ['yi-ma', [{ gan: '戊', zhi: '辰' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '未' }], '甲', '未', '一马在廐人不敢逐'],
  ['fu-qi', [{ gan: '庚', zhi: '寅' }, { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '戌' }, { gan: '戊', zhi: '辰' }], '甲', '子', '夫妻随娶随伤'],
  ['zi-wei', [{ gan: '戊', zhi: '辰' }, { gan: '辛', zhi: '未' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '午' }], '甲', '未', '子位子填孤嗟伯道'],
  ['qi-gong', [{ gan: '辛', zhi: '未' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '辛', zhi: '未' }], '甲', '酉', '妻宫妻守贤齐孟光'],
  ['ru-ku', [{ gan: '丁', zhi: '卯' }, { gan: '丁', zhi: '未' }, { gan: '甲', zhi: '戌' }, { gan: '丁', zhi: '卯' }], '甲', '卯', '入库伤官阴生阳死'],
  ['quan-ren', [{ gan: '庚', zhi: '午' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '午' }], '甲', '卯', '权刃复行权刃刀药亡身'],
  ['lu-sheng', [{ gan: '辛', zhi: '未' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '未' }], '甲', '酉', '禄到长生原有印清'],
  ['cai-bo', [{ gan: '戊', zhi: '辰' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '午' }, { gan: '乙', zhi: '丑' }], '甲', '未', '财旺身衰逢生即死'],
];

describe('B1953 六神篇第 2 批锁', () => {
  it('0.1 语料锚点（16 条引语逐字在 flat 语料，含原字刼/廐/葢/汚）', () => {
    expect(flat).toContain('贵人头上戴财官门克驷马');
    expect(flat).toContain('生旺宫中藏亡刼勇夺三军');
    expect(flat).toContain('为跨马以亡身因得禄而避位');
    expect(flat).toContain('印解两贤之厄财勾六国之争');
    expect(flat).toContain('众煞混行一仁可化一煞倡乱独力可擒');
    expect(flat).toContain('印居煞地化之以德煞居印地齐之以刑');
    expect(flat).toContain('兄弟破财财得用煞官欺主主须从');
    expect(flat).toContain('一马在廐人不敢逐一马在野人共逐之');
    expect(flat).toContain('父母一离一合须知印绶临财');
    expect(flat).toContain('夫妻随娶随伤葢为比肩伏马');
    expect(flat).toContain('子位子填孤嗟伯道妻宫妻守贤齐孟光');
    expect(flat).toContain('入库伤官阴生阳死幇身羊刃喜合嫌冲');
    expect(flat).toContain('权刃复行权刃刀药亡身财官再遇财官贪汚罢职');
    expect(flat).toContain('禄到长生原有印清任加官马行帝旺旧无伤宦途进爵');
    expect(flat).toContain('财旺身衰逢生即死');
    expect(flat).toContain('刃强财薄见煞生官');
  });

  it('0.2 16 用例各中期望主 rank', () => {
    for (const [name, p, dg, mz, exp] of CASES) {
      const r = assessLiuShenPian(p, dg, mz);
      expect(r.hits.map((h) => h.rank), name).toContain(exp);
    }
  });

  it('0.3 两贤/众煞边界：透2全柱4=两贤不抢众煞；透2全柱5=众煞', () => {
    const lx = assessLiuShenPian(CASES[3][1], '甲', '辰');
    expect(lx.hits.map((h) => h.rank)).toContain('印解两贤之厄');
    expect(lx.hits.map((h) => h.rank)).not.toContain('众煞混行一仁可化');
    const zs = assessLiuShenPian(CASES[4][1], '甲', '辰');
    expect(zs.hits.map((h) => h.rank)).toContain('众煞混行一仁可化');
  });

  it('0.4 ⑬豁免扩偏印：印透（正/偏）不入从财从煞未成', () => {
    const r = assessLiuShenPian(CASES[3][1], '甲', '辰');
    expect(r.hits.map((h) => h.rank)).not.toContain('运到旺乡身反弱');
  });

  it('0.5 summary 含 30 rank 与新条', () => {
    const r = assessLiuShenPian(CASES[0][1], '甲', '酉');
    expect(r.summary).toContain('贵人头上戴财官');
    expect(r.summary).toContain('财旺身衰逢生即死');
    expect(r.summary).toContain('定性注记不评总分');
  });

  it('0.6 台账 B1952（五百零七）/B1953（五百零八）条目', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1952（五百零七');
    expect(ledger).toContain('B1953（五百零八');
  });
});
