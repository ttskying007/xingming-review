/**
 * B3900 — 十二流年神煞吉凶：**查不到不许默认判凶**（三态）
 *
 * 旧写法 `TWELVE_LIUNIAN_SHENSHA_JIXIONG[name] || 'xiong'`：一旦表与 `TWELVE_LIUNIAN_SHENSHA_ORDER`
 * 失配（改名、加神煞、拼错），那条神煞会被渲染成**凶**（红色 + 凶向图例），
 * 而它其实是"我们不知道" —— 属于缺数据落成具体结论（B3875/B3888 同族）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { liunianShenshaType } from '../../src/engine/fengshui/yang/liunian_shensha.ts';
import { TWELVE_LIUNIAN_SHENSHA_ORDER, TWELVE_LIUNIAN_SHENSHA_JIXIONG } from '../../src/engine/fengshui/constants.ts';

describe('B3900 流年神煞吉凶三态', () => {
  it('锁1：查不到的名字 ⇒ undetermined（不是 xiong）', () => {
    expect(liunianShenshaType('不存在的神煞')).toBe('undetermined');
    expect(liunianShenshaType('')).toBe('undetermined');
  });

  it('锁2：表内 12 条全部可判定，且吉凶两侧都存在（表没退化成单边）', () => {
    for (const n of TWELVE_LIUNIAN_SHENSHA_ORDER) {
      expect(['ji', 'xiong']).toContain(liunianShenshaType(n));
    }
    const types = TWELVE_LIUNIAN_SHENSHA_ORDER.map(liunianShenshaType);
    expect(types.filter((t) => t === 'ji').length).toBeGreaterThan(0);
    expect(types.filter((t) => t === 'xiong').length).toBeGreaterThan(0);
  });

  it('锁3：源码里不再出现"缺数据给凶"的写法，且收集了未解析名单', () => {
    const src = fs.readFileSync('src/engine/fengshui/yang/liunian_shensha.ts', 'utf8');
    expect(src.includes("TWELVE_LIUNIAN_SHENSHA_JIXIONG[name] || 'xiong'")).toBe(false);
    expect(src).toContain('unresolvedShensha');
    // 结果类型声明三态
    const types = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
    expect(types).toContain("'ji' | 'xiong' | 'undetermined'");
    expect(types).toContain('unresolvedShensha: string[]');
  });

  it('锁4：两个消费端都按三态着色（undetermined 不落凶色）', () => {
    const a = fs.readFileSync('src/components/visualizations/FengshuiLiunianOverlay.tsx', 'utf8');
    const b = fs.readFileSync('src/components/visualizations/YangMapCenterOverlay.tsx', 'utf8');
    // 判据：两处都出现了"三态"注释与中性色（`undetermined` 与凶色分开）
    expect(a).toContain('三态着色');
    expect(b).toContain('三态着色');
    expect(a.includes('#94a3b8')).toBe(true);
    expect(b.includes('#94a3b8')).toBe(true);
  });
});
