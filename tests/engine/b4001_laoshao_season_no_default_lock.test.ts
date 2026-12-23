/**
 * B4001 — other 档收尾：老少兜「少」（**直接影响加策 ±720/360**）、季节兜「平/四季」
 *
 * ```ts
 * return GZ_LAO_SHAO[zhi] ?? "少";                 // 未知支计成「少」⇒ csYinYangJiaCe 取 360 而非 720
 * return seasonMap[monthZhi] || '平';              // 「平」不是季节，下游 season==='春' 全落空却“看起来有值”
 * return "四季";                                    // 辰戌丑未已被上面覆盖 ⇒ 这行永不可达
 * ```
 * 大定数的「阴阳加策」是**策数根骨**（720/360 影响整盘数值），兜错一档即整段偏。
 *
 * 处置：`csLaoShao` 返回 `"老" | "少" | null`，任一支未判定 ⇒ `csYinYangJiaCe` 抛错；
 * 两处季节函数缺表返回空串（不再给「平」「四季」这种“看起来有值”的东西）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { csLaoShao, csYinYangJiaCe } from '../../src/engine/dading/dading_ceshu';
import { getSeason } from '../../src/engine/bazi/event_rule_common';

const CS = fs.readFileSync('src/engine/dading/dading_ceshu.ts', 'utf8');
const ERC = fs.readFileSync('src/engine/bazi/event_rule_common.ts', 'utf8');
const SC = fs.readFileSync('src/engine/star_conjunction.ts', 'utf8');

describe('B4001 老少/季节兜底', () => {
  it('锁1：csLaoShao 三态；未知支 ⇒ null（不再兜「少」）', () => {
    expect(csLaoShao('甲子')).toBe('老');
    expect(csLaoShao('甲午')).toBe('少');
    expect(csLaoShao('甲X')).toBeNull();
    expect(csLaoShao('X')).toBeNull();
    expect(CS).toContain('GZ_LAO_SHAO[zhi] ?? null');
  });

  it('锁2（行为）：任一支未判定 ⇒ 阴阳加策抛错（不静默按 360/720）', () => {
    const ok = csYinYangJiaCe({ year: '甲子', month: '乙丑', day: '丙寅', hour: '丁卯' } as never);
    expect([360, 720]).toContain(ok);
    expect(() => csYinYangJiaCe({ year: '甲子', month: '乙丑', day: '丙寅', hour: '丁X' } as never))
      .toThrow(/老少表内/);
  });

  it('锁3：两处季节函数缺表返回空串（「平」「四季」不得回流）', () => {
    expect(getSeason('X')).toBe('');
    expect(getSeason('寅')).toBe('春');
    expect(getSeason('子')).toBe('冬');
    expect(ERC.includes("|| '平'")).toBe(false);
    expect(SC.includes('return "四季"')).toBe(false);
  });
});
