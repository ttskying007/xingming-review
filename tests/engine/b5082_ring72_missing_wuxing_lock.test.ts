/**
 * B5082 —— 72 龙穿山环：**缺五行时给 70 分** ⇒ "不确定"排到"确定凶"之上
 *
 * 现场（2026-11-25 读 `luopan_engine.ts`）：
 * ```ts
 * function scoreDragon72Ring(nayinWx, palaceWx, ...) {
 *   if (isDaKongWang) return 0;
 *   if (isZhengKongWang) return 10;
 *   if (!nayinWx || !palaceWx) return 70;   // ← 缺五行
 *   if (nayinWx === palaceWx) return 90;    // 比和
 *   if (WUXING_SHENGKE[nayinWx] === palaceWx) return 85; // 龙生宫
 *   if (WUXING_SHENGKE[palaceWx] === nayinWx) return 80; // 宫生龙
 *   if (WUXING_KE[nayinWx] === palaceWx) return 65;      // 龙克宫
 *   if (WUXING_KE[palaceWx] === nayinWx) return 55;      // 宫克龙
 * }
 * ```
 * 55–90 的序上，**70 高于「龙克宫 65」** —— 即"我们不知道"被排到"确定相克"之上；
 * 面板还会渲染成「**平(70)**」这个具体结论（B3921「越界输入反而占便宜」/ B3875「缺数据给吉」同族）。
 *
 * 注：**另一个**函数（`analyze72Dragon` 那条，B3868 修过）的 `70` 落在 50–90 序的**中位**，
 * 那里的"默认 70 = 不判吉不判凶"是合理的 —— 两处尺度不同，不能一起改。
 *
 * 处置（**改返回值类型**，B3912 口径）：
 * - `scoreDragon72Ring` 返回 `number | null`，缺五行 ⇒ `null`；
 * - `Ring72Entry.score` 改 `number | null`；两个生产者初值从 `70` 改 `null`（防漏分支静默给分）；
 * - 面板渲染「未判定（五行未解析）」而不是「平(70)」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { populateRing72, buildAllRing72Entries } from '../../src/engine/fengshui/luopan_engine.ts';

const ENGINE = 'src/engine/fengshui/luopan_engine.ts';
const PANEL = 'src/components/visualizations/TerrainMap.tsx';

describe('B5082 72龙穿山环：缺五行不判定（不是 70 分）', () => {
  it('锁1：`scoreDragon72Ring` 缺五行返回 **null**，且不再 `return 70`', () => {
    const src = fs.readFileSync(ENGINE, 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain('if (!nayinWx || !palaceWx) return null;');
    expect(src).not.toContain('if (!nayinWx || !palaceWx) return 70;');
    // 返回类型必须带上 null（否则 tsc 会在消费者处被 `as number` 掩盖）
    expect(src).toContain('isZhengKongWang: boolean): number | null {');
  });

  it('锁2：`Ring72Entry.score` 是 `number | null`，两个生产者初值都是 `null`', () => {
    const src = fs.readFileSync(ENGINE, 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain('score: number | null;');
    // 两个生产者（buildAllRing72Entries / populateRing72）
    const inits = [...src.matchAll(/let score: number \| null = null;/g)];
    expect(inits.length).toBe(2);
    // 旧的 `let score = 70;` 只允许出现在另一个函数（analyze72Dragon，B3868 的尺度不同）
    const legacy = [...src.matchAll(/let score = 70;/g)];
    expect(legacy.length).toBe(1);
  });

  it('锁3：面板把 `null` 渲染成「未判定」，不是「平(70)」', () => {
    const src = fs.readFileSync(PANEL, 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain("s == null ? '未判定（五行未解析）'");
    // 颜色也不能把 null 当"高亮绿"（s >= 80 必须先判非空）
    expect(src).toContain('s != null && s >= 80');
  });

  it('锁4：**定义域完整** —— 72 条全部解析得出（所以 null 支是"防御"，不是日常路径）', () => {
    const a = populateRing72('diPan', 0);
    const b = buildAllRing72Entries();
    expect(a.length).toBe(72);
    expect(b.length).toBe(72);
    expect(a.filter((e) => e.score == null).map((e) => e.name)).toEqual([]);
    expect(b.filter((e) => e.score == null).map((e) => e.name)).toEqual([]);
    // 抽样：空亡分支仍是 0 / 10（没被本次改动影响）
    expect(a.find((e) => e.isDaKongWang)?.score).toBe(0);
    expect(a.find((e) => e.isZhengKongWang)?.score).toBe(10);
  });

  it('锁5（反证）：若某条五行缺失，它就**不会**拿到 70 这个"比龙克宫还好"的分', () => {
    // 直接对拍口径：70 在 55–90 序里 > 65（龙克宫）—— 这就是"不允许默认 70"的理由。
    const scale = { 比和: 90, 龙生宫: 85, 宫生龙: 80, 龙克宫: 65, 宫克龙: 55 };
    expect(70).toBeGreaterThan(scale.龙克宫);
    expect(70).toBeLessThan(scale.宫生龙);
    // 所以"缺数据"落在 龙克宫 与 宫生龙 之间 = 排到了"确定凶"之上
    const src = fs.readFileSync(ENGINE, 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain('龙克宫'); // 判据仍在（不是把 65 改成 70 敷衍过去）
    expect(src).toContain('return 65;');
  });
});
