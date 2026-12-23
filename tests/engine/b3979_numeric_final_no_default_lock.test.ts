/**
 * B3979 — numeric 收尾：十神分兜 5、领域权重兜 1、亮度基准兜 0.48、星权重兜 1、月紫白起星兜 8
 *
 * ```ts
 * strength[dom] += (ts[tg] || 5) / 5 + 1;                       // 十神分缺项 ⇒ 按 5 分算（影响应期强度）
 * .sort((a,b) => (DOMAIN_WEIGHT[b.domain] || 1) * … )            // 领域权重缺项 ⇒ 标准权重（排前面）
 * let natal = BRIGHTNESS_BASE[palace.brightness] ?? 0.48;        // 第三份亮度表：兜「平」
 * const weight = STAR_WEIGHT[sa.name] ?? 1;                      // 星相位权重兜 1（照样加分）
 * const start = startMap[yearBranch] ?? 8;                       // 负年份 (year-4)%12 为负 ⇒ 兜八白
 * ```
 * 前两者影响「应期领域排序」，中间两者影响「强度/合盘分」，最后一处是负年份越界的经典坑（B3904 同族）。
 *
 * 处置：十神分缺项不计；领域权重缺项计 0（排后）；亮度基准缺项仍取中性 0.48 但**登记**
 * （`yearlyStrengthBrightnessSkips`，这是第三份亮度表）；星权重缺项计 0；
 * 月紫白改**正模**取年支并保留显式报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getMonthZiBai } from '../../src/engine/date_selection/zibai';
import { yearlyStrengthBrightnessSkips } from '../../src/engine/ziwei/ziwei_yearly_strength';

const YC = fs.readFileSync('src/engine/bazi/bazi_year_composite.ts', 'utf8');
const YS = fs.readFileSync('src/engine/ziwei/ziwei_yearly_strength.ts', 'utf8');
const HP = fs.readFileSync('src/engine/qizheng/qizheng_hepan.ts', 'utf8');
const ZB = fs.readFileSync('src/engine/date_selection/zibai.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3979 numeric 收尾', () => {
  it('锁1：源码不再有 5/1/0.48/1/8 的兜底写法', () => {
    const y = code(YC);
    expect(y.includes('(ts[tg] || 5)')).toBe(false);
    expect(y.includes('(DOMAIN_WEIGHT[b.domain] || 1)')).toBe(false);
    expect(y.includes('(DOMAIN_WEIGHT[a.domain] || 1)')).toBe(false);
    expect(code(YS).includes('BRIGHTNESS_BASE[palace.brightness] ?? 0.48')).toBe(false);
    expect(code(HP).includes('STAR_WEIGHT[sa.name] ?? 1')).toBe(false);
    expect(code(ZB).includes('startMap[yearBranch] ?? 8')).toBe(false);
  });

  it('锁2（行为）：月紫白 —— 负年份与正常年份取同一套起星（不再落到八白兜底）', () => {
    // 同一丙子周期：1984（甲子）与 1984-60=1924 应同值
    expect(getMonthZiBai(1924, 5)).toBe(getMonthZiBai(1984, 5));
    // 负年份不再崩、也不再落兜底：年份差 60 的倍数应同值
    expect(getMonthZiBai(-56, 3)).toBe(getMonthZiBai(4, 3)); // -56 与 4 差 60
    // 反证：非法月份仍能算出 1-9 的星（函数契约未变）
    const v = getMonthZiBai(1984, 1);
    expect(v).toBeGreaterThanOrEqual(1);
    expect(v).toBeLessThanOrEqual(9);
  });

  it('锁3：第三份亮度表已接登记（正常盘应为空）', () => {
    expect(YS).toContain('yearlyStrengthBrightnessSkips');
    expect(Array.isArray(yearlyStrengthBrightnessSkips)).toBe(true);
    expect(yearlyStrengthBrightnessSkips).toEqual([]);
  });

  it('锁4（表自证）：DOMAIN_WEIGHT 覆盖全部 DOMAIN_DESC 键（排序不再有未知领域）', () => {
    // DOMAIN_WEIGHT 在 geju_dayun_interaction.ts（导出），DOMAIN_DESC 在 bazi_year_composite.ts（本地）
    const GW = fs.readFileSync('src/engine/bazi/geju_dayun_interaction.ts', 'utf8');
    const block = (src: string, anchor: string) => {
      const i = src.indexOf(anchor);
      expect(i, `${anchor} 未找到`).toBeGreaterThan(-1);
      return src.slice(i, src.indexOf('};', i));
    };
    const keys = (s: string) => [...s.matchAll(/([一-龥]{2})\s*:/g)].map((m) => m[1]);
    const w = new Set(keys(block(GW, 'DOMAIN_WEIGHT')));
    const d = new Set(keys(block(YC, 'DOMAIN_DESC')));
    expect(d.size).toBeGreaterThanOrEqual(6);
    for (const k of d) expect(w.has(k), `DOMAIN_WEIGHT 缺 ${k}`).toBe(true);
  });
});
