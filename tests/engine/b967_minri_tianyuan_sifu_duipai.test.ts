/**
 * B967 永久测试：民日 / 天愿 / 死符 落表（na→custom，对齐宫层既有裁定）
 *
 * 背景（`na` 缺口推进，遵 B966 教训**先查先例**）：三者**宫层早已实现且各有明文裁定** ——
 *   · **民日**（j046）：宫层 B252 ——《协纪辨方书·历例》「民日者春午夏酉秋子冬卯」
 *     + 曹震圭「四时死絶之辰庶民之象」⇒ 月支分组取支：春(寅卯辰)→午、夏(巳午未)→酉、
 *     秋(申酉戌)→子、冬(亥子丑)→卯。
 *   · **天愿**（j056）：宫层 B249 逐月干支组合表（正甲午/二甲戌/三乙酉/四丙子/五丁丑/
 *     六戊午/七甲寅/八丙辰/九辛卯/十戊辰/冬甲子/腊癸未）⇒ 月支取对，**日干匹配首干** +
 *     柱支匹配次支。语料 xieli_bianfang 另见「正月乙亥…」异文表 → **不并表**（B628）。
 *   · **死符**（x047）：宫层 B257/B614 —— 驾前神杀歌「死符小耗月德具」位六 + 协纪·明时总要
 *     「常居岁前五辰」⇒ 年支 + 5（与小耗同位）。
 *
 * 本批：lib 三条目 `na → custom:*`（**base 勘正**：民日 日支→月支、天愿 日支→月支·日干；
 * 死符 年支 不变），宫层与柱层**不改**（宫层已在案、该三星属宫位/月系面，柱层不含）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES, TIANGAN } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const MINRI: Record<string, string> = {
  寅: '午', 卯: '午', 辰: '午', 巳: '酉', 午: '酉', 未: '酉',
  申: '子', 酉: '子', 戌: '子', 亥: '卯', 子: '卯', 丑: '卯',
};
const TIANYUAN: Record<string, [string, string]> = {
  寅: ['甲', '午'], 卯: ['甲', '戌'], 辰: ['乙', '酉'], 巳: ['丙', '子'],
  午: ['丁', '丑'], 未: ['戊', '午'], 申: ['甲', '寅'], 酉: ['丙', '辰'],
  戌: ['辛', '卯'], 亥: ['戊', '辰'], 子: ['甲', '子'], 丑: ['癸', '未'],
};

describe('B967 民日/天愿/死符 落表', () => {
  it('lib 三条目改 custom 且 base 勘正', () => {
    const expectMap: Array<[string, string, string, string]> = [
      ['j046', '民日', 'custom:minri', '月支'],
      ['j056', '天愿', 'custom:tianyuan', '月支·日干'],
      ['x047', '死符', 'custom:sifu', '年支'],
    ];
    for (const [id, name, method, base] of expectMap) {
      const def = SHENSHA_LIB.find((d) => d.id === id)!;
      expect(def.name).toBe(name);
      expect(def.method).toBe(method);
      expect(def.base).toBe(base);
    }
  });

  it('民日语料位表：12 月支逐位（春午/夏酉/秋子/冬卯）', () => {
    for (const mz of BRANCHES) {
      const got = BRANCHES.filter((z) => calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
      }).some((r) => r.name === '民日' && r.trigger.includes('时柱')));
      expect(got, `月${mz}`).toEqual([MINRI[mz]]);
    }
  });

  it('天愿逐月：仅当月支对且日干匹配首干时命中', () => {
    for (const mz of BRANCHES) {
      const [gan, zhi] = TIANYUAN[mz];
      // 命中：日干 = 首干，柱支 = 次支
      const hit = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: gan, dayZhi: '子', hourGan: '甲', hourZhi: zhi,
      });
      expect(hit.some((r) => r.name === '天愿' && r.trigger.includes('时柱')), `月${mz} 应命中`).toBe(true);
      // 日干不匹配 → 不命中
      const otherGan = TIANGAN.find((g) => g !== gan)!;
      const miss = calcShensha({
        yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
        dayGan: otherGan, dayZhi: '子', hourGan: '甲', hourZhi: zhi,
      });
      expect(miss.some((r) => r.name === '天愿'), `月${mz} 日干不符不应命中`).toBe(false);
    }
  });

  it('死符：年支 + 5（岁前五辰，与小耗同位）', () => {
    for (let i = 0; i < 12; i++) {
      const yz = BRANCHES[i];
      const expectZhi = BRANCHES[(i + 5) % 12];
      const hits = calcShensha({
        yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: expectZhi,
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: '戌',
      });
      expect(hits.some((r) => r.name === '死符' && r.trigger.includes('月柱')), `年${yz}`).toBe(true);
    }
  });

  it('三面一致：宫层 ⇔ 计分库（民日 12 月支 × 12 支；死符 12 年支 × 12 支）', () => {
    let checked = 0;
    for (const mz of BRANCHES) {
      for (const z of BRANCHES) {
        const palace = calculatePalaceShensha(z, '子', '子', '甲', '甲', mz, '戌');
        // 以**时柱支 = z** 作为探针柱（宫层 palaceZhi 与柱位同支）
        const lib = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '民日' && r.trigger.includes('时柱'));
        expect(palace.includes('民日'), `民日 月${mz} 支${z}`).toBe(lib);
        checked++;
      }
    }
    for (const yz of BRANCHES) {
      for (const z of BRANCHES) {
        const palace = calculatePalaceShensha(z, yz, '子', '甲', '甲', '辰', '戌');
        const lib = calcShensha({
          yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: '辰',
          dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: z,
        }).some((r) => r.name === '死符' && r.trigger.includes('时柱'));
        expect(palace.includes('死符'), `死符 年${yz} 支${z}`).toBe(lib);
        checked++;
      }
    }
    expect(checked).toBe(288);
  });

  it('异文登记（天愿语料异表不并表）+ 计数注记（na 132 / 可算 225；B986 后）', () => {
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('异文登记（B628 不并表）');
    expect(s).toContain('na=101 歌诀待补');
    expect(s).toContain('实际可算（非 na）=268 条') /* B3253 宽化：B3009-B3028 后续批次落表 268（376-na101-alias7） */;
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101); // B968 再落 4 条 + B971 天恩
  });
});
