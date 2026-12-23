/**
 * B1018 永久测试：紫微查询助手单一来源（B1015–B1017 治理延续）
 *
 * 处置（紫微域「待核 6 组」中的 2 组 → 已归一）：
 *   | 函数 | 原重复处 | 处置 |
 *   |---|---|---|
 *   | `getPalaceByName` | `ziwei_engine`（导出）↔ `ziwei_hepan`（私有） | 抽入 `ziwei_chart_query`；引擎**再导出**保 API |
 *   | `findStarPalaceIndex` | `ziwei_palace_flying` ↔ `ziwei_zihua` | 同上（改引用） |
 *
 * 设计：`ziwei_chart_query` **不 import `ziwei_engine`**（避免环），参数用**结构性泛型**
 * （`{ palaces: T[] }`），调用方返回类型仍精确（`T` 推断）。
 *
 * 本测试：① 唯一定义与引用锁；② **等价性证明**（与旧实现逐位一致，含未找到 −1、
 * 宫名不存在 undefined、星在 shaStars 中、缺字段容错）；③ API 兼容（引擎路径仍可导入）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  getPalaceByName as queryGetPalace, findStarPalaceIndex as queryFindIndex,
} from '../../src/engine/ziwei/ziwei_chart_query.ts';
// API 兼容性：引擎路径
import { getPalaceByName as engineGetPalace } from '../../src/engine/ziwei/ziwei_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const P12 = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '官禄', '田宅', '福德', '父母'];

function makeChart(placements: Record<string, { main?: string[]; aux?: string[]; sha?: string[] }>) {
  return {
    palaces: P12.map((name, i) => {
      const key = String(i);
      const p = placements[key] ?? {};
      return { name, mainStars: p.main ?? [], auxStars: p.aux ?? [], shaStars: p.sha ?? [] };
    }),
  };
}

/** 旧实现（引擎/读物原有逻辑）——等价性基准 */
function legacyFindIndex(chart: { palaces: Array<{ mainStars: string[]; auxStars: string[]; shaStars: string[] }> }, starName: string): number {
  for (let i = 0; i < 12; i++) {
    const p = chart.palaces[i];
    if (p.mainStars.includes(starName) || p.auxStars.includes(starName) || p.shaStars.includes(starName)) return i;
  }
  return -1;
}

describe('B1018 紫微查询助手单一来源', () => {
  it('唯一定义：仅 ziwei_chart_query 定义，引擎再导出', () => {
    const files = ['ziwei_engine', 'ziwei_hepan', 'ziwei_palace_flying', 'ziwei_zihua'];
    for (const f of files) {
      const s = read(`src/engine/ziwei/${f}.ts`);
      expect(s, `${f} 不得自带实现`).not.toContain('function getPalaceByName');
      expect(s, `${f} 不得自带实现`).not.toContain('function findStarPalaceIndex');
    }
    const q = read('src/engine/ziwei/ziwei_chart_query.ts');
    expect(q).toContain('export function getPalaceByName');
    expect(q).toContain('export function findStarPalaceIndex');
    // 关键约束：共享模块不得 import 引擎（避免环）
    expect(q).not.toContain("from './ziwei_engine.ts'");
    const eng = read('src/engine/ziwei/ziwei_engine.ts');
    expect(eng).toContain("export { getPalaceByName, findStarPalaceIndex } from './ziwei_chart_query.ts';");
    // 三个消费文件均引用共享模块
    for (const f of ['ziwei_hepan', 'ziwei_palace_flying', 'ziwei_zihua']) {
      expect(read(`src/engine/ziwei/${f}.ts`), `${f} 应引用共享模块`).toContain("from './ziwei_chart_query.ts'");
    }
  });

  it('API 兼容：引擎路径导出的函数与共享实现行为一致', () => {
    const chart = makeChart({ '3': { main: ['紫微'] } });
    expect(engineGetPalace(chart as never, '子女')?.name).toBe('子女');
    expect(engineGetPalace(chart as never, '子女')).toBe(queryGetPalace(chart as never, '子女'));
  });

  it('等价性证明：findStarPalaceIndex ≡ 旧实现（全星 × 全宫 + 未找到 + shaStars）', () => {
    const stars = ['紫微', '天府', '擎羊', '文昌', '禄存'];
    for (let i = 0; i < 12; i++) {
      for (const star of stars) {
        const slot = stars.indexOf(star) % 3; // 0=main 1=aux 2=sha
        const chart = makeChart({
          [String(i)]: slot === 0 ? { main: [star] } : slot === 1 ? { aux: [star] } : { sha: [star] },
        });
        expect(queryFindIndex(chart as never, star), `${star}@${i}`).toBe(legacyFindIndex(chart as never, star));
        expect(queryFindIndex(chart as never, star)).toBe(i);
      }
    }
    // 未找到 → -1
    const empty = makeChart({});
    expect(queryFindIndex(empty as never, '不存在星')).toBe(-1);
    expect(queryFindIndex(empty as never, '不存在星')).toBe(legacyFindIndex(empty as never, '不存在星'));
  });

  it('getPalaceByName：宫名不存在 → undefined；缺字段容错不抛错', () => {
    const chart = makeChart({});
    expect(queryGetPalace(chart as never, '不存在的宫')).toBeUndefined();
    // 缺 mainStars/auxStars/shaStars 的宫位
    const partial = { palaces: [{ name: '命宫' }] };
    expect(queryFindIndex(partial as never, '任意星')).toBe(-1);
    expect(queryGetPalace(partial as never, '命宫')).toEqual({ name: '命宫' });
  });

  it('三方四正/煞星判定所用查询返回值语义不变（索引 0-11 区间）', () => {
    const chart = makeChart({ '11': { sha: ['擎羊'] } });
    const idx = queryFindIndex(chart as never, '擎羊');
    expect(idx).toBe(11);
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(idx).toBeLessThanOrEqual(11);
  });
});
