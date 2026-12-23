/** B2511 锁：紫微杂曜/辅星覆盖审计（A 方向）
 *
 * 结论：六吉六煞+禄存天马+红鸾天喜=ziwei_engine 主安星；33 张杂曜表
 * （ziwei_misc_stars）+engine 动态杂曜段（三台八座全书原文动态实现，批次61
 * 修正留痕，旧静态表诚实标注勿用）；presenter+ZiweiChartSVG 消费链完整。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const norm = (p: string) => readFileSync(p, 'utf-8').replace(/\r\n/g, '\n');

describe('B2511 紫微杂曜审计锁', () => {
  it('锁1 六吉六煞+主辅星安星在 engine 不回退', () => {
    const e = norm('src/engine/ziwei/ziwei_engine.ts');
    for (const s of ['文昌', '文曲', '左辅', '右弼', '天魁', '天钺', '擎羊', '陀罗', '火星', '铃星', '地空', '地劫', '禄存', '天马', '红鸾', '天喜']) {
      expect(e.includes(s), `engine 缺 ${s}`).toBe(true);
    }
  });

  it('锁2 杂曜 33 表+三台八座动态修正留痕+前端消费链', () => {
    const m = norm('src/engine/ziwei/ziwei_misc_stars.ts');
    expect((m.match(/_TABLE/g) ?? []).length).toBeGreaterThanOrEqual(33);
    expect(m).toContain('勿再使用');
    const e = norm('src/engine/ziwei/ziwei_engine.ts');
    expect(e).toContain('三台寻左辅');
    expect(norm('src/engine/ziwei/misc_star_presenter.ts')).toContain('export');
    expect(norm('src/components/ziwei/ZiweiChartSVG.tsx')).toContain('miscStars');
  });
});
