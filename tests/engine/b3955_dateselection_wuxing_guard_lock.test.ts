/**
 * B3955 — 择日三法：日支/日主/日时五行缺表按「土」，直接进 ±分
 *
 * 同族（B3954 之后的继续）：
 *  · `zhengwuxing`：`ZHI_WUXING[dayBranch] ?? '土'` ⇒ 补龙/通根等判定按土；
 *  · `luming`：`GAN_WUXING[dayStem] ?? '土'` ⇒ 「得月令比助 +10」与财官查表按土；
 *  · `event_hours`：`GAN_WUXING[dayStem/hourGan] ?? '土'` ⇒ 时干生扶 **+15** / 比和 **+10**。
 *
 * 处置：一律空串；`event_hours` 未解析时 `rel='unknown'` 并写明"生克不加分"；
 * 另外两处靠"空串使比较自然不成立"（与 luming 的 `monthQi` 守卫同口径）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const Z = fs.readFileSync('src/engine/date_selection/zhengwuxing.ts', 'utf8');
const L = fs.readFileSync('src/engine/date_selection/luming.ts', 'utf8');
const E = fs.readFileSync('src/engine/date_selection/event_hours.ts', 'utf8');

const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3955 择日五行守卫', () => {
  it('锁1：三文件代码里不再有 `?? \'土\'`', () => {
    for (const [name, src] of [['zhengwuxing', Z], ['luming', L], ['event_hours', E]] as const) {
      expect(code(src).includes("?? '土'"), name).toBe(false);
    }
  });

  it('锁2：event_hours 未解析时不判生克（unknown 分支 + 明确文案）', () => {
    expect(E).toContain("const rel = ganWxResolved ? wuxingRelation(hourGanWx, dayGanWx) : 'unknown';");
    expect(E).toContain('日干/时干五行未解析，生克不加分');
  });

  it('锁3：zhengwuxing / luming 取值为空串（使比较自然不成立）', () => {
    expect(Z).toContain("const dayBranchWuxing = ZHI_WUXING[dayPillar.branch] ?? '';");
    expect(L).toContain("const dayWuxing = GAN_WUXING[dayPillar.stem] ?? '';");
  });
});
