/**
 * B1019 永久测试：紫微「星→宫」查询族**彻底单一来源**（B1015–B1018 治理收尾）
 *
 * 审计发现：同一「星在何宫」逻辑在紫微域共有 **6 份副本 / 4 个函数名**：
 *   `findStarPalaceIndex`（palace_flying、zihua）· `findStarPalace`（combinations、dayun_enhanced）·
 *   `findStarPalaceInNatalChart`（event_rules）· `findStarPalaceInChart`（flying_star）。
 * 另有「读物三件套」`hasStarInPalace` / `hasStarInMingSanfang` / `palaceHasSha`
 *  在 `ziwei_taiwei_readings` 与 `ziwei_yuchan_readings` 各一份（逐字相同）。
 *
 * 处置：全部归入 `ziwei_chart_query.ts`；`findStarPalaceInNatalChart` 保留为**薄包装**（API 兼容）。
 * 三方四正改用 `ziwei_palace_config.getSanFangSiZheng`（叶模块，无环）——本测试对其**跨模块等价**做核验。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  getPalaceByName, findStarPalaceIndex, findStarPalace,
  hasStarInPalace, hasStarInMingSanfang, palaceHasSha,
} from '../../src/engine/ziwei/ziwei_chart_query.ts';
import { getSanFangSiZheng, SANFANG, DUIGONG } from '../../src/engine/ziwei/ziwei_palace_config.ts';
import { findStarPalaceInNatalChart } from '../../src/engine/ziwei/ziwei_event_rules.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const P12 = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '官禄', '田宅', '福德', '父母'];

function chart(placements: Record<number, { main?: string[]; aux?: string[]; sha?: string[] }>) {
  return {
    mingGong: 0,
    palaces: P12.map((name, i) => {
      const p = placements[i] ?? {};
      return { name, mainStars: p.main ?? [], auxStars: p.aux ?? [], shaStars: p.sha ?? [] };
    }),
  };
}

describe('B1019 星→宫查询族单一来源', () => {
  it('唯一定义：六处副本全部改为引用共享模块', () => {
    for (const f of ['ziwei_palace_flying', 'ziwei_zihua', 'ziwei_combinations', 'ziwei_dayun_enhanced', 'ziwei_flying_star']) {
      const s = read(`src/engine/ziwei/${f}.ts`);
      expect(s, `${f} 不得自带实现`).not.toMatch(/function (findStarPalace|findStarPalaceIndex|findStarPalaceInChart)\b/);
      expect(s, `${f} 应引用共享模块`).toContain("from './ziwei_chart_query.ts'");
    }
    const ev = read('src/engine/ziwei/ziwei_event_rules.ts');
    expect(ev).not.toMatch(/function findStarPalaceInNatalChart[\s\S]{0,300}?for \(let i/); // 已非循环实现
    expect(ev).toContain('return findStarPalaceIndex(chart as never, starName);');
    const q = read('src/engine/ziwei/ziwei_chart_query.ts');
    expect(q).toContain('export const findStarPalace = findStarPalaceIndex;');
  });

  it('等价性：findStarPalace / findStarPalaceInNatalChart ≡ findStarPalaceIndex（三槽位全覆盖）', () => {
    for (let i = 0; i < 12; i++) {
      for (const [slot, key] of [[0, 'main'], [1, 'aux'], [2, 'sha']] as const) {
        const star = `X${slot}`;
        const c = chart({ [i]: { [key]: [star] } as never });
        expect(findStarPalaceIndex(c as never, star), `${star}@${i}`).toBe(i);
        expect(findStarPalace(c as never, star)).toBe(i);
        expect(findStarPalaceInNatalChart(c as never, star)).toBe(i);
      }
    }
    const empty = chart({});
    for (const fn of [findStarPalaceIndex, findStarPalace, findStarPalaceInNatalChart]) {
      expect(fn(empty as never, '无此星')).toBe(-1);
    }
  });

  it('读物三件套：与旧实现等价（含三方四正跨模块核验）', () => {
    const c = chart({ 3: { main: ['紫微'] }, 11: { sha: ['擎羊'] } });
    expect(hasStarInPalace(c as never, '紫微', '子女')).toBe(true);
    expect(hasStarInPalace(c as never, '紫微', '命宫')).toBe(false);
    expect(hasStarInPalace(c as never, '紫微', '不存在的宫')).toBe(false);
    expect(palaceHasSha(c as never, '父母')).toBe(true);
    expect(palaceHasSha(c as never, '命宫')).toBe(false);
    expect(palaceHasSha(c as never, '不存在的宫')).toBe(false);

    // 三方四正：共享实现使用 palace_config.getSanFangSiZheng
    for (let ming = 0; ming < 12; ming++) {
      const idxs = getSanFangSiZheng(ming);
      expect(idxs[0]).toBe(ming);
      expect(new Set(idxs).size).toBeGreaterThanOrEqual(3);
      // 命宫三方四正含该星 → true；否则 false（构造只在某非三方宫放星）
      const inSanfang = idxs[1];
      const cYes = { mingGong: ming, palaces: P12.map((name, i) => ({ name, mainStars: i === inSanfang ? ['某星'] : [], auxStars: [], shaStars: [] })) };
      expect(hasStarInMingSanfang(cYes as never, '某星', ming), `ming=${ming}`).toBe(true);
      const outside = [...Array(12).keys()].find((i) => !idxs.includes(i));
      if (outside !== undefined) {
        const cNo = { mingGong: ming, palaces: P12.map((name, i) => ({ name, mainStars: i === outside ? ['某星'] : [], auxStars: [], shaStars: [] })) };
        expect(hasStarInMingSanfang(cNo as never, '某星', ming), `ming=${ming} 外宫`).toBe(false);
      }
    }
  });

  it('三方四正表本身自洽（SANFANG/DUIGONG 与函数一致）', () => {
    for (let i = 0; i < 12; i++) {
      expect(DUIGONG[i]).toBe((i + 6) % 12);
      expect(SANFANG[i]).toContain((i + 4) % 12);
      expect(SANFANG[i]).toContain((i + 8) % 12);
    }
  });

  it('getPalaceByName 仍可用（B1018 归一未回退）', () => {
    const c = chart({});
    expect(getPalaceByName(c as never, '命宫')?.name).toBe('命宫');
    expect(getPalaceByName(c as never, '无此宫')).toBeUndefined();
  });
});
