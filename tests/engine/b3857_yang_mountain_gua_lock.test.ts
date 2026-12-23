/**
 * B3857 — 阳宅「坐山 → 八卦」映射表 + 非法山名的静默兜底
 *
 * 两个问题：
 * ①`MOUNTAIN_TO_GUA` 是 24 山 → 八卦的唯一真源，**必须有全表断言**（错一山，宅卦/游星/体用全错，
 *   而 B3856 的「宅盘速览」现在直接把它显示给用户）；
 * ②原来 `MOUNTAIN_TO_GUA[sitting] || '坎'`：非法山名（"北"/"180"/空串）会**悄悄按坎宅算**，
 *   报告照出、分照打、没有任何痕迹（与 B3753「降级必须可见」同类）。
 */
import { describe, it, expect } from 'vitest';
import { MOUNTAIN_TO_GUA, baguaPlugin } from '../../src/engine/fengshui/yang/bagua';
import type { YangHouseInput } from '../../src/engine/fengshui/yang/types';

/** 标准三山一组（后天八卦二十四山） */
const EXPECTED: Record<string, string> = {
  壬: '坎', 子: '坎', 癸: '坎',
  丑: '艮', 艮: '艮', 寅: '艮',
  甲: '震', 卯: '震', 乙: '震',
  辰: '巽', 巽: '巽', 巳: '巽',
  丙: '离', 午: '离', 丁: '离',
  未: '坤', 坤: '坤', 申: '坤',
  庚: '兑', 酉: '兑', 辛: '兑',
  戌: '乾', 乾: '乾', 亥: '乾',
};

const input = (sitting: string, facing: string) =>
  ({ sitting, facing, moveInYear: 2024, birthYear: 1990, gender: '男' } as unknown as YangHouseInput);

describe('B3857 阳宅坐山→八卦', () => {
  it('锁1：24 山全表映射正确（一山一组，不多不少）', () => {
    expect(Object.keys(MOUNTAIN_TO_GUA).sort()).toEqual(Object.keys(EXPECTED).sort());
    for (const [shan, gua] of Object.entries(EXPECTED)) {
      expect(`${shan}→${MOUNTAIN_TO_GUA[shan]}`).toBe(`${shan}→${gua}`);
    }
  });

  it('锁2：合法山名不产生"未解析"标记', () => {
    const r = baguaPlugin.analyze(input('子', '午'));
    const d = r.details as Record<string, unknown>;
    expect(d.sittingGua).toBe('坎');
    expect(d.facingGua).toBe('离');
    expect(d.unresolvedSitting).toBe(false);
    expect(d.unresolvedFacing).toBe(false);
    expect((r.recommendations ?? []).some((n) => n.includes('未能解析'))).toBe(false);
  });

  it('锁3（事故回归）：非法山名仍兜底，但**必须留痕**（notes + details 标记）', () => {
    const r = baguaPlugin.analyze(input('北', '南'));
    const d = r.details as Record<string, unknown>;
    expect(d.sittingGua).toBe('坎'); // 兜底行为不变
    expect(d.unresolvedSitting).toBe(true);
    expect(d.unresolvedFacing).toBe(true);
    const warn = (r.recommendations ?? []).find((n) => n.includes('未能解析'));
    expect(warn).toBeTruthy();
    expect(warn).toContain('北');
    expect(warn).toContain('南');
  });

  it('锁4：只错一侧时只标一侧（不误伤另一边）', () => {
    const r = baguaPlugin.analyze(input('子', '南'));
    const d = r.details as Record<string, unknown>;
    expect(d.unresolvedSitting).toBe(false);
    expect(d.unresolvedFacing).toBe(true);
    expect((r.recommendations ?? []).find((n) => n.includes('未能解析'))).not.toContain('→ 兜底坎');
  });
});
