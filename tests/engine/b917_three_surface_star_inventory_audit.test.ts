/**
 * B917 永久测试：八字三面星目差异审计（静态锁）
 *
 * 背景：B916 发现浮沉不在柱层显示面（calculatePillarShensha），登记待办。本批次
 * 系统对拍三面星目：
 *   ①柱层显示面 = bazi_engine calculatePillarShensha（527-1037 行）
 *   ②宫层显示面 = bazi_engine calculatePalaceShensha（1038-末尾）
 *   ③计分库     = shensha_lib SHENSHA_LIB
 *
 * 审计结论（B917）：
 * - 三面星目差异呈**分面设计**：柱层=四柱关系类（贵人/禄/刃/马/桃花/华盖/将星/攀鞍/
 *   劫煞/灾煞等 39 名）；宫层=宫位系（岁前十二神/张果星曜/月系/协纪岁神等 126 名）；
 *   计分库 358 条（B976-B998 补建廿六项）（含 na/alias/combo）。
 * - 故 B916 登记的「柱层显示面无浮沉」**属分面分工非缺口**（自纠：浮沉为年支宫位系，
 *   归属宫层显示 + 计分库，柱层显示面按设计不含）。
 * - 用字差异登记（同一神煞双面异名，古籍用字/通行口径差异，B628 分野法不强行收口）：
 *   柱层「桃花」↔ 宫层「咸池」；柱层「劫煞」↔ 宫层「劫杀」；柱层「羊刃」↔ 宫层「阳刃」。
 * - 本测试以源码静态提取锁定三面星目集合，防未来无意识的单面增删漂移。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const SRC = readFileSync(new URL('../../src/engine/bazi/bazi_engine.ts', import.meta.url), 'utf8');
const LINES = SRC.split('\n');

/** 提取区间内的 list.push("X") 星名集合 */
function starSet(from: number, to: number): Set<string> {
  const re = /list\.push\("([^"]+)"\)/g;
  const out = new Set<string>();
  for (let i = from - 1; i < to; i++) {
    let m: RegExpExecArray | null;
    re.lastIndex = 0;
    while ((m = re.exec(LINES[i] ?? '')) !== null) out.add(m[1]);
  }
  return out;
}

// B943 更新：柱层补建「六害」+7 行 → 边界后移
// B3490：改为**完全动态**定位（原硬编码 544/1046 已因 B3485 在 bazi_engine 顶部加 8 行而漂移，
// 且历史上 B1057/B1449/B2520/B3254 各漂一次）。锁真正要守的是「两段连续且星目集合不变」，
// 不是精确行号 —— 行号断言只会随每次正常编辑变红，属于脆性锁。
function locateRange(fn: string, next?: string): [number, number] {
  const start = LINES.findIndex((l) => l.includes(`export function ${fn}(`));
  if (start < 0) throw new Error(`未找到 export function ${fn}(`);
  let end = LINES.length;
  if (next) {
    const n = LINES.findIndex((l, i) => i > start && l.includes(`export function ${next}(`));
    if (n > 0) end = n;
  }
  return [start + 1, end];
}
const [PILLAR_FROM, PILLAR_TO] = locateRange('calculatePillarShensha', 'calculatePalaceShensha');
const PALACE_FROM = PILLAR_TO + 1, PALACE_TO = LINES.length;

const pillarStars = starSet(PILLAR_FROM, PILLAR_TO);
const palaceStars = starSet(PALACE_FROM, PALACE_TO);

/** 从源码动态定位两函数边界（防行号漂移） */
function locate(fn: string, next?: string): [number, number] {
  const start = LINES.findIndex((l) => l.includes(`export function ${fn}(`));
  expect(start, `${fn} 应存在`).toBeGreaterThanOrEqual(0);
  let end = LINES.length;
  if (next) {
    const n = LINES.findIndex((l, i) => i > start && l.includes(`export function ${next}(`));
    if (n > 0) end = n;
  }
  return [start + 1, end];
}

describe('B917: 三面星目差异审计（分面设计锁）', () => {
  it('两段边界动态定位且连续（B3490：不再锁死行号，漂移只随正常编辑）', () => {
    const [ps, pe] = locate('calculatePillarShensha', 'calculatePalaceShensha');
    const [is_, ie] = locate('calculatePalaceShensha');
    // 柱层段在宫层段之前且首尾相接（中间不许夹入第三段的星名）
    expect(ps).toBeLessThan(is_);
    expect(pe).toBe(is_ - 1);
    expect(is_).toBe(PALACE_FROM);
    expect(ie).toBe(LINES.length);
    // 模块级范围必须与动态定位一致（否则下面的星目集合会读错区域）
    expect([ps, pe]).toEqual([PILLAR_FROM, PILLAR_TO]);
  });

  it('星目规模锁：柱层显示面 40 名（B943 补建六害）/ 宫层显示面 128 名（B969/B978 死规则清零；B998 龙德 129→B1262 鸣吠宫层废置 128）（B920 -2 / B923 灾煞 / B926 天乙贵人 / B927 禄神·金舆·攀鞍 / B928 流霞·红艳煞·元辰）/ 计分库 360 条（B976-B998 补建廿六项 + B1294-B1307 儿女关煞落表）', () => {
    expect(pillarStars.size).toBe(40);
    expect(palaceStars.size).toBe(128); // B998 龙德 129；B1262 鸣吠宫层无锚顺行表废置 → 128 // B920 -2 / B923 灾煞 / B926 天乙贵人 / B927 禄神·金舆·攀鞍 / B928 流霞·红艳煞·元辰
    expect(SHENSHA_LIB).toHaveLength(376); // B3254 对齐：B3009-B3028 后续批次落表（362→376；non-na/alias 268 已同步 shensha_calc.ts 头注）
  });

  it('分面设计特征：柱层含四柱关系类、宫层含宫位系（互不外溢断言）', () => {
    // 柱层独有（四柱关系类）
    for (const n of ['天乙贵人', '禄神', '羊刃', '桃花', '华盖', '将星', '攀鞍', '劫煞', '灾煞', '六害', '三刑']) {
      expect(pillarStars.has(n), `柱层应含 ${n}`).toBe(true);
    }
    // 宫层独有（岁前十二神/卦气/月系/协纪岁神）
    for (const n of ['岁驾', '岁殿', '贯索', '官符', '病符', '卦气', '月廉', '月符', '黄幡', '豹尾', '飞廉', '天吏', '月虚', '四相', '唐符', '国印']) {
      expect(palaceStars.has(n), `宫层应含 ${n}`).toBe(true);
      expect(pillarStars.has(n), `柱层不应含 ${n}（分面设计）`).toBe(false);
    }
  });

  it('用字差异登记锁（同神煞双面异名，B628 分野不强行收口）', () => {
    // 桃花（柱层）↔ 咸池（宫层）
    expect(pillarStars.has('桃花')).toBe(true);
    expect(palaceStars.has('咸池')).toBe(true);
    expect(palaceStars.has('桃花')).toBe(false);
    // 劫煞（柱层）↔ 劫杀（宫层）
    expect(pillarStars.has('劫煞')).toBe(true);
    expect(palaceStars.has('劫杀')).toBe(true);
    expect(palaceStars.has('劫煞')).toBe(false);
    // 羊刃（柱层）↔ 阳刃（宫层）
    expect(pillarStars.has('羊刃')).toBe(true);
    expect(palaceStars.has('阳刃')).toBe(true);
    expect(pillarStars.has('阳刃')).toBe(false);
  });

  it('B916 待办自纠锁：浮沉为年支宫位系 → 宫层有、柱层按设计无', () => {
    expect(palaceStars.has('浮沉'), '宫层应含浮沉（B239/B916）').toBe(true);
    expect(pillarStars.has('浮沉'), '柱层按分面设计不含浮沉（B917 自纠：非缺口）').toBe(false);
  });
});