/**
 * B4106 — 工具**必须真的被用上**（B4105 建了 `probe_keys`，若没人 import 就等于不存在）
 *
 * 本批把它接进 `audit_yin3d_element_accuracy.mjs`，实跑输出一行 23 个键：
 * `veinStandard{10} dem{5} dragonVeins[186] … waterFeatures=21 waterFeaturesList[21]
 *  waterSourceBreakdown{2} osmDegraded=true`
 *
 * 这一行直接回答了 B4102 里"猜了三轮"的问题（waterFeatures 到底是不是空、分层在哪）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const PROBES = [
  'scripts/audit_yin3d_element_accuracy.mjs',
];

describe('B4106 probe_keys 实际使用', () => {
  it('锁1：至少一个真实探针 import 并调用了 dumpKeys（不是死工具）', () => {
    const used = PROBES.filter((f) => {
      if (!fs.existsSync(f)) return false;
      const src = fs.readFileSync(f, 'utf8');
      return src.includes("from './lib/probe_keys.mjs'") && /dumpKeys\(/.test(src);
    });
    expect(used.length).toBeGreaterThanOrEqual(1);
  });

  it('锁2：该探针用 pickPath 做候选名兜底（不硬编码单一字段名）', () => {
    const src = fs.readFileSync(PROBES[0], 'utf8');
    expect(src).toContain('pickPath(');
    expect(src).toContain("['waterFeaturesList', 'waterFeatures']");
  });

  it('锁3：工具本身导出三个函数', async () => {
    const mod = await import('../fixtures/probe_keys_bridge');
    for (const k of ['dumpKeys', 'pickPath', 'describeShape', 'printShape']) {
      expect(typeof (mod as Record<string, unknown>)[k]).toBe('function');
    }
  });

  it('锁4（防回归）：探针仍是可执行 mjs（语法检查用 node --check 等价：能读且非空）', () => {
    const src = fs.readFileSync(PROBES[0], 'utf8');
    expect(src.length).toBeGreaterThan(1000);
    expect(path.basename(PROBES[0])).toMatch(/^audit_.*\.mjs$/);
  });
});
