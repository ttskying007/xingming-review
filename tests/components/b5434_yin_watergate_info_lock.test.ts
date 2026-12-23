/**
 * B5434 —— 面板读 `details.waterGate`，引擎实际写 `details.waterGateInfo`
 *
 * 真报告 details.waterGate=undefined、waterGateInfo={isLocked:false,...}；
 * 面板两处 `waterGate` 恒 undefined ⇒ waterGateLockAdvisory 拿不到 isLocked，
 * 水口关拦提示恒 unknown（不显示），打印 waterMethodText 也丢关锁。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { waterGateLockAdvisory } from '../../src/engine/fengshui/yin/water_gate_crosscheck.ts';

describe('B5434 水口关锁字段', () => {
  it('① 面板读 waterGateInfo（带 waterGate 兜底）', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    const hits = src.match(/waterGateInfo \?\? \(mainResult\?\.details as any\)\?\.waterGate/g) ?? [];
    expect(hits.length).toBe(2);
  });

  it('② isLocked=false 时不再 unknown（会显示「未见关拦」）', () => {
    const unknown = waterGateLockAdvisory({ sandKinds: [], isLocked: undefined });
    const notLocked = waterGateLockAdvisory({ sandKinds: [], isLocked: false });
    expect(unknown.level).toBe('unknown');
    expect(notLocked.level).not.toBe('unknown');
  });
});
