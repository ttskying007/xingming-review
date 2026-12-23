/**
 * B4667 —— 触发率审计判定口径（`scripts/lib/trigger_rate_gate.mjs`）。
 *
 * 由来：2026-11-18 晚上游 Overpass 504 期间 12/12 地块 OSM 降级（无道路/无水系），
 * 脚本仍打印「✓ 无恒真判据」——那是**在没有输入的数据上签字**。
 */
import { describe, it, expect } from 'vitest';
import { triggerRateGate } from '../../scripts/lib/trigger_rate_gate.mjs';
import fs from 'node:fs';

describe('B4667 触发率 gate 口径', () => {
  it('① 降级 > 1/3 ⇒ exit 3（不适用），且消息点明"没有输入"', () => {
    const v = triggerRateGate({ okCount: 12, degradedPlots: 5, rows: [] });
    expect(v.code).toBe(3);
    expect(v.kind).toBe('degraded');
    expect(v.message).toContain('不判定');
    expect(v.message).toContain('没有输入');
  });

  it('② 边界：恰 1/3 降级仍可判定（不误伤）', () => {
    expect(triggerRateGate({ okCount: 12, degradedPlots: 4, rows: [] }).code).toBe(0);
    expect(triggerRateGate({ okCount: 12, degradedPlots: 5, rows: [] }).code).toBe(3);
  });

  it('③ 无成功地块 ⇒ 3；恒真判据 ⇒ 1；正常 ⇒ 0', () => {
    expect(triggerRateGate({ okCount: 0, degradedPlots: 0, rows: [] }).code).toBe(3);
    const bad = triggerRateGate({ okCount: 10, degradedPlots: 0, rows: [{ reason: '明堂不纳气', siteRate: 0.9 }] });
    expect(bad.code).toBe(1);
    expect(bad.suspects).toHaveLength(1);
    expect(triggerRateGate({ okCount: 10, degradedPlots: 0, rows: [{ reason: '路反弓', siteRate: 0.08 }] }).code).toBe(0);
  });

  it('④ 反证：去掉降级判据 ⇒ 12/12 降级会被判成"正常"（脚本签字的风险）', () => {
    const withoutDegrade = (() => {
      const rows: { siteRate: number }[] = [];
      const suspects = rows.filter((r) => r.siteRate > 0.8);
      return suspects.length > 0 ? 1 : 0;
    })();
    expect(withoutDegrade).toBe(0); // 旧口径：12/12 降级 + 0% 触发 ⇒ 仍然绿
  });

  it('⑤ 脚本真的接了这条口径（不是只在 lib 里躺着）', () => {
    const s = fs.readFileSync('scripts/audit_judgement_trigger_rate.mjs', 'utf8');
    expect(s).toContain("from './lib/trigger_rate_gate.mjs'");
    expect(s).toContain('triggerRateGate({ okCount: ok.length, degradedPlots, rows })');
    expect(s).toContain('process.exit(3)');
  });
});
