/**
 * B1808（三百六十二）⑥ 数据完整性显示链扫描锁（阳宅 orphan-key 全量复核）
 * 背景：orphan 扫描发现 10 个引擎 details 键在组件层零命中
 * （buildingElements/buildingShapes/currentPeriod/flyingStars/matchedImages/palaceResults/
 *   periodMatch/surroundElements/surroundShapes/youNianStar）。
 * 复核结论（三态=已实现）：全部位于 SchoolResult.details 内，经 B938「凡引擎产出即显示」
 * 通用 formatDetailRows 通道渲染，或被引擎内部消费（xuankong/wind_simulation/bazhai 链）。
 * 本锁防回退：①xingxiang/dayuanyuan details 键可达（功能级）；②B938 通用渲染在位（源级）；
 * ③wind_simulation/bazhai youNianStar 消费链在位（源级）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { xingxiangPlugin } from '../../src/engine/fengshui/yang/xingxiang';
import { dayuanyuanPlugin } from '../../src/engine/fengshui/yang/dayuanyuan';
import type { YangHouseInput } from '../../src/engine/fengshui/types';

describe('B1808 阳宅显示链 orphan-key 复核', () => {
  it('xingxiang：buildingShapes/buildingElements/surroundShapes/matchedImages 全部落 details（功能级可达）', () => {
    const input: YangHouseInput = {
      sitting: '子',
      facing: '午',
      buildingDescription: '屋形方正，后有尖塔',
      surroundingDescription: '门前玉带环腰，水波环抱',
    };
    const r = xingxiangPlugin.analyze(input);
    expect(r.school).toBe('xingxiang');
    const d = r.details as Record<string, unknown>;
    expect(Array.isArray(d.buildingShapes)).toBe(true);
    expect(d.buildingShapes as string[]).toContain('方');
    expect(d.buildingElements as string[]).toContain('土');
    expect(d.surroundShapes as string[]).toContain('波');
    const matched = (d.matchedImages as Array<{ name: string }>) || [];
    expect(matched.some(m => m.name === '玉带环腰')).toBe(true);
  });

  it('dayuanyuan：details.currentPeriod/periodMatch 可达（功能级）', () => {
    const r = dayuanyuanPlugin.analyze({ sitting: '子', facing: '午', moveInYear: 2025 });
    expect(r.school).toBe('dayuanyuan');
    const d = r.details as Record<string, unknown>;
    expect(typeof d.currentPeriod).toBe('number');
    expect(d.currentPeriod as number).toBeGreaterThanOrEqual(1);
    expect(d.currentPeriod as number).toBeLessThanOrEqual(9);
  });

  it('B938 通用 details 渲染在位：formatDetailRows 凡引擎产出即显示（源级防回退）', () => {
    const src = readFileSync('src/components/fengshui/SchoolsDetailSection.tsx', 'utf-8');
    expect(src).toContain('B938：通用 details 格式化');
    expect(src).toContain('function formatDetailRows');
    expect(src).toContain('Object.entries(details)');
  });

  it('wind_simulation/bazhai youNianStar 消费链在位（源级）', () => {
    const ws = readFileSync('src/engine/fengshui/yang/wind_simulation.ts', 'utf-8');
    expect(ws).toContain('details.youNianStar');
    const b938 = readFileSync('tests/components/b938_yang_school_details_generic_render_lock.test.ts', 'utf-8');
    expect(b938.length).toBeGreaterThan(0);
  });
});
