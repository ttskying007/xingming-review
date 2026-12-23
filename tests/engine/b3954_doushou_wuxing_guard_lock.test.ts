/**
 * B3954 — 斗首择日：坐山斗首五行/月令查不到就按「土」，四柱六亲 ±8 全按土判
 *
 * 旧写法两处：`DOUSHOU_WUXING[ctx.sitting] ?? '土'`（"我"）与 `YUEJIAN_WUXING[month-1] ?? '土'`（月令）。
 * 后果：未知山/越界月 ⇒ 按土当"我"，元辰 +8 / 武财 +8 / 廉贞 +3 / 贪官 −6 / 破军 −8 **逐柱**判，
 * 并且把某五行注成「旺」，写出「斗首X于月令有气+3」这类**具体断语**。
 *
 * 处置：两处改空串；五行未解析 ⇒ **不逐柱评六亲**（保留天德/月德等不依赖五行的规则）；月令越界 ⇒ 状态表空。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/date_selection/doushou.ts', 'utf8');
const CODE = SRC.split(String.fromCharCode(10))
  .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'))
  .join(String.fromCharCode(10));

describe('B3954 斗首五行守卫', () => {
  it('锁1：代码里不再有 `?? \'土\'`', () => {
    expect(CODE.includes("?? '土'")).toBe(false);
  });

  it('锁2：五行未解析时不进六亲循环（`doushouWuxing ? ganzhi4 : []`）', () => {
    expect(SRC).toContain('for (const gz of doushouWuxing ? ganzhi4 : [])');
    expect(SRC).toContain("const huaqi = HUAQI_WUXING[gz[0]] ?? '';");
    expect(SRC).toContain('if (!huaqi) continue;');
  });

  it('锁3：月份越界时月令状态表为空（不再凭空判"旺"）', () => {
    expect(SRC).toContain('const monthWuxing = YUEJIAN_WUXING[month - 1] ?? \'\';');
  });
});
