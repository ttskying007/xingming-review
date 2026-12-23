/**
 * B1004 永久测试：报告区神煞配色改「计分库单一来源」——**约 93% 神煞渲染为灰色** 缺陷回归锁
 *
 * 由来（显示缺口审计）：`BaziSection.shenshaStyle` 原用**简称**名单 + `Set.has(name)`
 * 精确匹配（如名单里是「天乙」，引擎产出的是「天乙贵人」）⇒ 实测仅 **8/64 吉神**、
 * **10/135 凶煞** 能被命中，**其余约 93% 神煞在报告中一律渲染为灰色**（吉凶配色失效）。
 *
 * 现口径：优先取 `SHENSHA_CATEGORY_BY_NAME`（与面板/图谱/计分同源），
 * 计分库未收录名（如「孤辰」「寡宿」「元辰」等宫层产出名）才用本地名单（精确 + 前缀）兜底。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { shenshaPolarity } from '../../src/components/report/sections/BaziSection.tsx';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1004 报告区神煞配色单一来源', () => {
  it('全部 lib 吉神 → ji（原缺陷：绝大多数落灰）', () => {
    const ji = SHENSHA_LIB.filter((d) => d.category === 'ji');
    expect(ji.length).toBeGreaterThan(60);
    const missed = ji.filter((d) => shenshaPolarity(d.name) !== 'ji').map((d) => d.name);
    expect(missed).toEqual([]);
  });

  it('全部 lib 凶煞 → xiong（原缺陷：绝大多数落灰）', () => {
    const xiong = SHENSHA_LIB.filter((d) => d.category === 'xiong');
    expect(xiong.length).toBeGreaterThan(120);
    const missed = xiong.filter((d) => shenshaPolarity(d.name) !== 'xiong').map((d) => d.name);
    expect(missed).toEqual([]);
  });

  it('原缺陷样本：「天乙贵人」「太极贵人」「福星贵人」由灰色改为吉色', () => {
    // 旧实现名单为「天乙」「太极」「福星」+ 精确匹配 ⇒ 这三者全部落灰
    for (const n of ['天乙贵人', '太极贵人', '福星贵人']) {
      expect(shenshaPolarity(n), n).toBe('ji');
    }
    // 旧实现可命中的少数（如「文昌」「驿马」）仍应为吉
    for (const n of ['文昌', '驿马', '将星']) {
      expect(shenshaPolarity(n), n).toBe('ji');
    }
  });

  it('lib 未收录名由本地名单兜底（孤辰/寡宿/元辰 → xiong）', () => {
    for (const n of ['孤辰', '寡宿', '元辰', '空亡']) {
      expect(shenshaPolarity(n), n).toBe('xiong');
    }
  });

  it('中性类（marriage/children/neutral 与非命理名）→ neutral，不误染吉凶色', () => {
    expect(shenshaPolarity('桃花')).toBe('neutral'); // lib n001 neutral
    expect(shenshaPolarity('三奇')).toBe('neutral'); // neutral + 正分（有意设计）
    expect(shenshaPolarity('某个不存在的星')).toBe('neutral');
  });

  it('源码锁：导入 lib 分类常量 + 精确匹配已替换为极性判定', () => {
    const s = read('src/components/report/sections/BaziSection.tsx');
    expect(s).toContain("import { SHENSHA_CATEGORY_BY_NAME } from '../../../engine/bazi/shensha_lib.ts'");
    expect(s).toContain('export function shenshaPolarity');
    expect(s).toContain('const pol = shenshaPolarity(name);');
    expect(s).not.toContain('if (JI_SHEN.has(name)) return { ...base,');
    expect(s).not.toContain('if (XIONG_SHA.has(name)) return { ...base,');
  });
});
