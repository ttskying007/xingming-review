/**
 * B4260 —— 批命提示词的**天魁/天钺**十干表是"每干 +2 地支"的假序列
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   「甲=丑/未、乙=子/亥、丙=寅/戌、丁=卯/酉、戊=辰/申、己=巳/未、**庚=午/马**、辛=未/巳、壬=申/辰、癸=酉/卯」
 *   —— 除「甲=丑/未」外全错；且「庚=午/马」把**地支**写成了**生肖**。
 *
 * 引擎（`ziwei_stars.ts` 的 `KUIYUE_QUANSHU`，默认全书派，索引 0=子）：
 *   魁：甲1(丑) 乙0(子) 丙11(亥) 丁9(酉) 戊1(丑) 己0(子) 庚1(丑) 辛2(寅) 壬3(卯) 癸3(卯)
 *   钺：甲7(未) 乙8(申) 丙9(酉) 丁11(亥) 戊7(未) 己8(申) 庚7(未) 辛6(午) 壬5(巳) 癸5(巳)
 *   依据《全书》卷二「甲戊庚牛羊，乙己鼠猴乡，六辛逢虎马，壬癸兔蛇藏，丙丁猪鸡位」。
 *
 * ⇒ 提示词给的天魁/天钺**9/10 错**，AI 讲"命带天魁天钺"时宫位几乎全错，且不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { KUIYUE_QUANSHU, getKuiyueTables } from '../../src/engine/ziwei/ziwei_stars.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 解析提示词里 `甲=丑/未、乙=子/申…` 这张表（魁/钺用/分隔） */
function promptKuiYue(): Record<string, [number, number]> {
  const line = SRC.split('\n').find((l) => l.includes('甲=丑/未、戊=丑/未'));
  expect(line, '找不到天魁/天钺行').toBeTruthy();
  const out: Record<string, [number, number]> = {};
  for (const m of (line as string).matchAll(/([甲乙丙丁戊己庚辛壬癸])=([子丑寅卯辰巳午未申酉戌亥])\/([子丑寅卯辰巳午未申酉戌亥])/g)) {
    out[m[1]] = [ZHI.indexOf(m[2]), ZHI.indexOf(m[3])];
  }
  return out;
}

describe('B4260 批命提示词天魁天钺 ↔ 紫微引擎（全书派）对拍', () => {
  it('① 提示词能解析出 10 干（判据自身有效）', () => {
    expect(Object.keys(promptKuiYue()).length).toBe(10);
  });

  it('② 逐干对拍：提示词魁/钺 == 引擎 KUIYUE_QUANSHU', () => {
    const p = promptKuiYue();
    const diffs: string[] = [];
    for (const g of GAN) {
      const want: [number, number] = [KUIYUE_QUANSHU.kui[g], KUIYUE_QUANSHU.yue[g]];
      const got = p[g];
      if (!got || got[0] !== want[0] || got[1] !== want[1]) {
        diffs.push(`${g}: 引擎=${ZHI[want[0]]}/${ZHI[want[1]]} 提示词=${got ? ZHI[got[0]] + '/' + ZHI[got[1]] : '缺失'}`);
      }
    }
    expect(diffs, `天魁天钺不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('③ 行为侧：getKuiyueTables() 默认即全书派（与常量同引用一致）', () => {
    expect(getKuiyueTables().kui).toEqual(KUIYUE_QUANSHU.kui);
    expect(getKuiyueTables().yue).toEqual(KUIYUE_QUANSHU.yue);
    // 口诀锚点：甲戊庚同属牛羊（丑/未）
    for (const g of ['甲', '戊', '庚']) {
      expect(KUIYUE_QUANSHU.kui[g]).toBe(ZHI.indexOf('丑'));
      expect(KUIYUE_QUANSHU.yue[g]).toBe(ZHI.indexOf('未'));
    }
  });

  it('④ 文本侧：两张旧表（含"庚=午/马"混生肖）不许复活', () => {
    expect(SRC).not.toContain('庚=午/马');
    expect(SRC).not.toContain('甲=丑/未、乙=子/亥、丙=寅/戌');
  });

  it('⑤ 反证：旧表 10 干里只有「甲」碰巧正确（9 错 1 巧）', () => {
    const old: Record<string, [number, number]> = {
      甲: [1, 7], 乙: [0, 11], 丙: [2, 10], 丁: [3, 9], 戊: [4, 8],
      己: [5, 7], 庚: [6, 6], 辛: [7, 5], 壬: [8, 4], 癸: [9, 3],
    };
    const same = GAN.filter((g) => old[g][0] === KUIYUE_QUANSHU.kui[g] && old[g][1] === KUIYUE_QUANSHU.yue[g]);
    expect(same).toEqual(['甲']);
  });
});
