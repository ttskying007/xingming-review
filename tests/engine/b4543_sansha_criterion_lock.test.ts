/**
 * B4543 —— 三煞判据**输入错了**（有原文锚，本批修正）
 *
 * 旧实现 `isSanSha(dayBranch, sitting)`：用坐山查三合表、拿**日支**去比
 * ⇒ 实际问的是"日支是否落在坐山所属三合局的煞方"，与古籍口径不符。
 *
 * 原文（仓内 `classics/zeri_passages.ts` `zr_xj_012`，出自《协纪辨方书·义例·三煞》）：
 * 「申子辰**年**煞在南，寅午戌**年**煞在北，巳酉丑**年**煞在东，亥卯未**年**煞在西。三煞之方忌兴造动土。」
 * ⇒ **年支三合定煞方，坐山落煞方才犯**；与日支无关。
 *
 * 判据：①四组年支 × 煞方三元逐项 true；②非煞方 false；③调用点语义（congchen/sanhe 用 yearBranch）；
 * ④反证：把参数顺序换回旧写法（日支/坐山）时，同一组输入必须给出**相反**结论且不再符合原文。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { isSanSha } from '../../src/engine/date_selection/utils';

const SRC_UTILS = fs.readFileSync('src/engine/date_selection/utils.ts', 'utf8');
const SRC_CONGCHEN = fs.readFileSync('src/engine/date_selection/congchen.ts', 'utf8');
const SRC_SANHE = fs.readFileSync('src/engine/date_selection/sanhe.ts', 'utf8');

describe('B4543 三煞：年支三合定煞方（不是日支）', () => {
  it('① 四组年支：煞方三元全 true', () => {
    const groups: Array<[string, string[]]> = [
      ['申', ['巳', '午', '未']], ['子', ['巳', '午', '未']], ['辰', ['巳', '午', '未']],
      ['寅', ['亥', '子', '丑']], ['午', ['亥', '子', '丑']], ['戌', ['亥', '子', '丑']],
      ['巳', ['寅', '卯', '辰']], ['酉', ['寅', '卯', '辰']], ['丑', ['寅', '卯', '辰']],
      ['亥', ['申', '酉', '戌']], ['卯', ['申', '酉', '戌']], ['未', ['申', '酉', '戌']],
    ];
    for (const [yearBranch, shas] of groups) {
      for (const sitting of shas) {
        expect(isSanSha(sitting, yearBranch), `坐${sitting}山 / ${yearBranch}年 应犯三煞`).toBe(true);
      }
    }
  });

  it('② 非煞方 false（每年 9 个山不犯）', () => {
    const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const hit = ZHI.filter((z) => isSanSha(z, '申'));
    expect(hit).toEqual(['巳', '午', '未']);
    expect(ZHI.filter((z) => !isSanSha(z, '申')).length).toBe(9);
  });

  it('③ 调用点用 yearBranch（不是日支）', () => {
    expect(SRC_CONGCHEN).toContain('isSanSha(ctx.sitting, yearBranch)');
    expect(SRC_SANHE).toContain('isSanSha(ctx.sitting, yearBranch)');
    expect(SRC_CONGCHEN).not.toContain('isSanSha(dayPillar.branch');
    expect(SRC_SANHE).not.toContain('isSanSha(dayPillar.branch');
    // 文案也要改（不许再说"日支…为三煞日"）
    expect(SRC_CONGCHEN).toContain('坐山落本年三煞方');
    expect(SRC_SANHE).toContain('坐山落');
  });

  it('④ 反证：旧写法（坐山查表 / 日支比对）在原文口径下会判错', () => {
    // 旧实现等价于：shaMap[sitting].includes(dayBranch)
    const shaMap: Record<string, string[]> = {
      '申': ['巳', '午', '未'], '子': ['巳', '午', '未'], '辰': ['巳', '午', '未'],
      '寅': ['亥', '子', '丑'], '午': ['亥', '子', '丑'], '戌': ['亥', '子', '丑'],
      '巳': ['寅', '卯', '辰'], '酉': ['寅', '卯', '辰'], '丑': ['寅', '卯', '辰'],
      '亥': ['申', '酉', '戌'], '卯': ['申', '酉', '戌'], '未': ['申', '酉', '戌'],
    };
    const oldWay = (dayBranch: string, sitting: string) => (shaMap[sitting] ?? []).includes(dayBranch);
    // 申年坐巳山：正解「犯」，旧写法看的是"巳山表里有没有日支" ⇒ 与年无关
    expect(isSanSha('巳', '申')).toBe(true);
    // 旧写法对同一对输入需要"日支"，无法表达年支语义 ⇒ 用坐山=巳、日支=申 时会得 false
    expect(oldWay('申', '巳')).toBe(false);
    // 参数是可交换的错法：旧写法下"坐巳/日申"不犯，而正解是"申年坐巳"犯
    expect(isSanSha('巳', '申') !== oldWay('申', '巳')).toBe(true);
  });
});
