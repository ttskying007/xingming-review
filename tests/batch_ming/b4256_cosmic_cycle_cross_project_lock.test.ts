/**
 * B4256 —— 批命提示词的**元会运世**推导与皇极引擎对拍
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   「元：当前为上元（元数=1）；会：当前为午会（会数=7）；运：当前为**22运**；世：当前为**63世**」
 *   「会数 = 生年数 mod 12；运数 = 会数×30 + 命主年龄÷10；世数 = 运数×12 + 命主年龄 mod 10」
 *   「命主所属会数 = 生年数 mod 12，所属元数 = 会数 mod 12（当前为午会，对应元数=7）」
 *
 * 引擎（`huangji_cycles.ts`）：元会运世由**公历年**定位——
 *   元始 = -67017；元 = floor(偏移/129600)+1；会 = floor(元内余/10800)+1；
 *   运 = (会−1)×30 + floor(会内余/360)+1（1–360）；世 = floor(元内余/30)+1（1–4320）。
 *   实算：2024 → 元1·会7·运**192**·世**2302**；1990 → 元1·会7·运192·世**2301**。
 *
 * ⇒ 提示词的"22运/63世"与引擎相差两个数量级；公式把"公历年"换成"生年 mod 12 / 年龄"，
 * 属**替换了输入**（不是算错）。而皇极总分含 (会+运+世) mod 100 ⇒ AI 的分与 App 必然不同，且不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { locateCosmicPosition } from '../../src/engine/huangji/huangji_cycles.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');

describe('B4256 批命提示词元会运世 ↔ 皇极引擎对拍', () => {
  it('① 行为侧锚点：2024 → 元1/会7/运192/世2302；1990 → 元1/会7/运192/世2301', () => {
    const a = locateCosmicPosition(2024);
    expect([a.yuan, a.hui, a.yun, a.shi]).toEqual([1, 7, 192, 2302]);
    const b = locateCosmicPosition(1990);
    expect([b.yuan, b.hui, b.yun, b.shi]).toEqual([1, 7, 192, 2301]);
  });

  it('② 单位关系自洽：1元=12会=360运=4320世；相隔 30 年世序 +1', () => {
    const y1 = locateCosmicPosition(1994);
    const y2 = locateCosmicPosition(2024);
    expect(y2.shi - y1.shi).toBe(1); // 30 年为一世
    expect(y2.yun).toBe(y1.yun);     // 360 年为一运
  });

  it('③ 文本侧：旧的"22运/63世"与"生年数 mod 12"公式不许复活', () => {
    expect(SRC).not.toContain('当前为22运');
    expect(SRC).not.toContain('当前为63世');
    expect(SRC).not.toContain('会数 = 生年数 mod 12');
    expect(SRC).not.toContain('会数 = 生年数 × 0');
  });

  it('④ 文本侧：正确口径必须在场（公历年定位 + 引擎锚点 + 禁年龄公式）', () => {
    expect(SRC).toContain('元会运世由公历年定位');
    expect(SRC).toContain('运192 · 世2302');
    expect(SRC).toContain('与命主年龄无关');
  });

  it('⑤ 反证：旧公式（生年 mod 12）在同一"当代"条件下给不出会 7 的稳定性 —— 与会按年漂移矛盾', () => {
    // 会 = floor(偏移/10800)+1 在 10800 年内恒定；而 生年 mod 12 会逐年变 ⇒ 两个判据对"会"的定义不同
    const huiFixed = new Set([-1000, 0, 1990, 2024, 5000].map((y) => locateCosmicPosition(y).hui));
    expect([...huiFixed]).toEqual([7]); // 引擎：整个午会区间内恒为 7
    const drift = new Set([1990, 1991, 1992, 2024].map((y) => y % 12));
    expect(drift.size).toBeGreaterThan(1); // 旧公式：逐年变化
  });
});
