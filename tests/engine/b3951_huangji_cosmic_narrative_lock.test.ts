/**
 * B3951 — 皇极 `huangji_engine`：卦五行缺表按「土」算出**流年断语与契合度分**
 *
 * `huangji_engine` 里曾有 **13 处** `TRIGRAM_ELEMENT[..] || '土'`：
 *  ①`calcCosmicFitScore`（3 处）⇒ 「本命卦X（土）与世卦Y（土）五行比和，得天时之助」+5
 *  ②`calcBaziGuaInteractionScore`（5 处）⇒ 「年干Z（土）与本命卦（土）比和，先天根基稳固」+3
 *  ③流年叙述（3 处）⇒ 「本命卦X五行属土」「与本命卦五行比和，主顺遂平和」
 *  ④五处 `calcSeasonalModifier(… || '土', …)` ⇒ 按土气加减分
 *
 * 路径与 B3865/B3916/B3923 一致：空串 ⇒ `calcSeasonalModifier` 返回 0；五行未解析 ⇒ 相关段落"不作判定"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/huangji/huangji_engine.ts', 'utf8');
const CODE = SRC.split(String.fromCharCode(10))
  .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'))
  .join(String.fromCharCode(10));

describe('B3951 皇极卦五行', () => {
  it('锁1：代码里不再有 `|| \'土\'`（注释不算）', () => {
    expect(CODE.includes("|| '土'")).toBe(false);
  });

  it('锁2：三处"不作判定"分支都在（契合度 / 四柱交互 / 流年叙述）', () => {
    expect(SRC).toContain('卦象五行未解析，元会运世契合度不作判定');
    expect(SRC).toContain('五行未解析，四柱与值年卦交互不作判定');
    expect(SRC).toContain('本年五行生克不作判定');
    expect(SRC).toContain('五行未解析（不作五行判定）');
  });

  it('锁3：时令修正调用改用空串（`calcSeasonalModifier` 对空串返回 0）', () => {
    // 只查代码行（注释里引用了旧写法，B3922 同坑）
    const seasonal = CODE.split(String.fromCharCode(10)).filter((l) => l.includes('calcSeasonalModifier(TRIGRAM_ELEMENT'));
    expect(seasonal.length).toBeGreaterThanOrEqual(5);
    for (const l of seasonal) expect(l.includes("|| ''"), l).toBe(true);
  });
});
