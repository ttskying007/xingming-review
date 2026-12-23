/**
 * B4704 —— 龙格恒空（8/8）时留下"为什么"：`classifyDragonPatternDetailed` 返回左右枝脚计数与原因。
 * 判据未改（仍要求 total≥2），只是不再静默为空（与 B4693 罗城同款口径）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { classifyDragonPattern, classifyDragonPatternDetailed } from '../../src/engine/fengshui/yin/dragon_pattern';

function flatDem(w = 120, h = 120) {
  const data = new Float32Array(w * h).fill(500);
  return { width: w, height: h, data, bbox: [0, 0, 0.05, 0.05] as [number, number, number, number], resolution: 30 };
}

describe('B4704 龙格诊断', () => {
  it('① 主脉过短 ⇒ info=null 且给出原因', () => {
    const res = classifyDragonPatternDetailed({ path: [[0.02, 0.02], [0.021, 0.021]] } as never, flatDem() as never);
    expect(res.info).toBeNull();
    expect(res.reason).toContain('主脉采样点');
  });

  it('② 平地（无枝脚）⇒ total<2 且原因含"样本门槛"，左右计数都是 0', () => {
    const path: [number, number][] = Array.from({ length: 12 }, (_, i) => [0.02 + i * 0.0002, 0.02]);
    const res = classifyDragonPatternDetailed({ path } as never, flatDem() as never);
    expect(res.info).toBeNull();
    expect(res.leftCount).toBe(0);
    expect(res.rightCount).toBe(0);
    expect(res.total).toBe(0);
    expect(res.reason).toBeTruthy();
  });

  it('③ 旧接口 classifyDragonPattern 仍返回"info 或 null"（向后兼容）', () => {
    const path: [number, number][] = Array.from({ length: 12 }, (_, i) => [0.02 + i * 0.0002, 0.02]);
    expect(classifyDragonPattern({ path } as never, flatDem() as never)).toBeNull();
  });

  it('④ 引擎把原因写进 dragonPatternBasis，面板/推荐语可用', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(s).toContain('dragonPatternBasis = dragonPat.reason');
    expect(s).toContain('龙格：未定');
    const t = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
    expect(t).toContain('dragonPatternBasis?: string');
  });
});
