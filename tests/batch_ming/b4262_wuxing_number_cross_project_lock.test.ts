/**
 * B4262 —— 批命提示词的**五行配数**把木/火写反了
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   「地支合化取五行对应数（水1、木2、火3、金4、土5）」
 *
 * 引擎（`dading_liunian_tables.ts` 的 `WX_PEI`、`dading_shaozi.ts` 的 `SZ_WX_BEN`、`bazi_yuanhai_lunxiaoer.ts` 的 `WXNUM`）：
 *   **水1、火2、木3、金4、土5** —— 即河图生数「天一生水／地二生火／天三生木／地四生金／天五生土」。
 *
 * ⇒ 提示词把 **木(2)/火(3) 写反**：合化取数时木火互串，PillarSum 与月令得分都会偏，
 * 而"1/2/3/4/5 都用到了"看起来很像对表，极难被抽查发现。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { WX_PEI } from '../../src/engine/dading/dading_liunian_tables.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');

/** 解析提示词里「水N、火N、木N、金N、土N」 */
function promptWx(): Record<string, number> {
  const m = SRC.match(/河图生数：\*\*水(\d)、火(\d)、木(\d)、金(\d)、土(\d)\*\*/);
  if (!m) return {};
  return { 水: Number(m[1]), 火: Number(m[2]), 木: Number(m[3]), 金: Number(m[4]), 土: Number(m[5]) };
}

describe('B4262 批命提示词五行配数 ↔ 引擎河图生数', () => {
  it('① 引擎侧：WX_PEI 为 水1/火2/木3/金4/土5（含两处一致：SZ_WX_BEN）', () => {
    expect(WX_PEI).toEqual({ 水: 1, 火: 2, 木: 3, 金: 4, 土: 5 });
  });

  it('② 提示词解析出 5 项（判据自身有效）', () => {
    expect(Object.keys(promptWx()).length).toBe(5);
  });

  it('③ 逐项对拍：提示词的五行数 == 引擎 WX_PEI', () => {
    const p = promptWx();
    const diffs = Object.keys(WX_PEI).filter((k) => p[k] !== (WX_PEI as Record<string, number>)[k])
      .map((k) => `${k}: 引擎=${(WX_PEI as Record<string, number>)[k]} 提示词=${p[k]}`);
    expect(diffs, `五行配数不一致：${diffs.join('；')}`).toEqual([]);
  });

  it('④ 文本侧：旧的「水1/木2/火3」不许复活', () => {
    expect(SRC).not.toContain('水1/木2/火3');
  });

  it('⑤ 反证：旧表只有木/火两项错，其余三项恰好对（"全都用了 1-5"掩盖了错误）', () => {
    const old: Record<string, number> = { 水: 1, 木: 2, 火: 3, 金: 4, 土: 5 };
    const same = Object.keys(WX_PEI).filter((k) => old[k] === (WX_PEI as Record<string, number>)[k]);
    expect(same.sort()).toEqual(['土', '水', '金'].sort());
    expect(old['木']).not.toBe(WX_PEI['木']);
    expect(old['火']).not.toBe(WX_PEI['火']);
  });
});
