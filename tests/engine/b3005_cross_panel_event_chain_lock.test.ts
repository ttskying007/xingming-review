/**
 * B3005 跨面板事件链轻量化锁（性能 goal 六批）
 *
 * 背景：三份共享代码把四系引擎全家（ziwei 774KB+tieban 246KB+huangji 180KB+
 * shaozi-clauses-data 1488KB+tieban-clauses-data 1401KB+clause-events 653KB+
 * cross-system 闭包）静态绑进多个面板首开闭包：
 *   ① EventTimeline（K线时间轴）→ cross_system/event_fusion 仅取
 *      EVENT_TYPE_LABELS+eventRiskLevel（BaziPanel/OverviewPanel/DadingPanel/
 *      NumerologyPanel 静态引）；
 *   ② report_event_aggregator（事件聚合）被 BaziPanel（baziEventWindowsFromChart）、
 *      OverviewPanel（useLifecycleEventWindows hook）、AIChatPanel
 *      （flattenEngineEventWindows）静态引；
 *   ③ ziwei_yearly_strength 的 resolveLiunianGanZhi（B487 立春界判定，仅依赖
 *      astro_ephemeris+constants）被 BaziPanel 静态引 → 拉 engine-ziwei 774KB；
 *   ④ graph_style（零依赖纯函数）被 B2985 归入 fengshui-light，连带 three-vendor
 *      572KB 拖进 BaziPanel（floorplan worker 链同 chunk）。
 *
 * 修复（五刀）：
 *   ① event_fusion 独立组 'event-fusion'（出边仅 ephemeris-light）；
 *   ② BaziPanel 事件段抽 BaziEventTimelineSection，动态 import aggregator；
 *   ③ useLifecycleEventWindows hook 内 aggregator 改动态 import；
 *   ④ AIChatPanel 圆桌启动时动态 import aggregator；
 *   ⑤ resolveLiunianGanZhi 迁 ziwei_liunian_ganzhi.ts（归 ephemeris-light 历法层）、
 *      graph_style 归 app-core。
 *
 * 锁定：源码归位 + vite 规则防回退 + dist chunk 断链 + 语义黄金值。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveLiunianGanZhi } from '../../src/engine/ziwei/ziwei_liunian_ganzhi.ts';
import { EVENT_TYPE_LABELS, eventRiskLevel } from '../../src/engine/cross_system/event_fusion.ts';

const root = resolve(__dirname, '../..');
const dist = resolve(root, 'dist');
const read = (p: string) => readFileSync(p, 'utf-8');

describe('B3005 跨面板事件链轻量化锁', () => {
  it('语义黄金值：resolveLiunianGanZhi 立春界判定（B487 口径保持）', () => {
    // 整年聚合：公历年干支，adjusted=false
    const whole = resolveLiunianGanZhi(2024);
    expect(whole.ganZhi).toBe('甲辰');
    expect(whole.adjusted).toBe(false);
    // 立春前（1 月）→ 回退一年：2024-01 → 2023 癸卯
    const before = resolveLiunianGanZhi(2024, 1, 15);
    expect(before.ganZhi).toBe('癸卯');
    expect(before.adjusted).toBe(true);
    // 立春后（3 月）→ 本年
    const after = resolveLiunianGanZhi(2024, 3, 15);
    expect(after.ganZhi).toBe('甲辰');
    expect(after.adjusted).toBe(false);
    // 跨年窗 refYear：2024 年的农历腊月窗（≈2025-01）判次年
    const cross = resolveLiunianGanZhi(2024, 1, 10, 2025);
    expect(cross.adjusted).toBe(true);
    expect(cross.ganZhi).toBe('甲辰'); // judgeYear=2025 立春前→2024 甲辰
  });

  it('语义黄金值：EVENT_TYPE_LABELS + eventRiskLevel（event_fusion 保持）', () => {
    expect(Object.keys(EVENT_TYPE_LABELS).length).toBeGreaterThan(0);
    expect(eventRiskLevel(0.9)).toBe('high'); // |0.9-0.5|=0.4 ≥ 0.25
    expect(eventRiskLevel(0.6)).toBe('medium'); // 0.1 ∈ [0.05,0.25)
    expect(eventRiskLevel(0.5)).toBe('low'); // 0 < 0.05
  });

  it('源码归位①：resolveLiunianGanZhi 实现迁 ziwei_liunian_ganzhi.ts，ziwei_yearly_strength 仅 re-export', () => {
    const moved = read(resolve(root, 'src/engine/ziwei/ziwei_liunian_ganzhi.ts'));
    expect(moved).toContain('export function resolveLiunianGanZhi(');
    expect(moved).toContain("from '../astro_ephemeris.ts'");
    // 新文件零 ziwei 引擎内部依赖（排除自引）
    expect(moved).not.toMatch(/from\s+'\.[^']*ziwei_(engine|stars|qiangxian|flying_star)/);
    const orig = read(resolve(root, 'src/engine/ziwei/ziwei_yearly_strength.ts'));
    expect(orig).toContain("import { resolveLiunianGanZhi } from './ziwei_liunian_ganzhi.ts'");
    expect(orig).toContain('export { resolveLiunianGanZhi };');
    // 原文件不再有函数体
    expect(orig).not.toContain('export function resolveLiunianGanZhi(');
  });

  it('源码归位②：BaziPanel 事件段异步化（BaziEventTimelineSection + 动态 import）', () => {
    const src = read(resolve(root, 'src/components/panels/BaziPanel.tsx'));
    expect(src).toContain('function BaziEventTimelineSection');
    expect(src).toContain('import("../../engine/cross_system/report_event_aggregator.ts")');
    // 不得再静态引 aggregator
    expect(src).not.toMatch(/^import\s+\{[^}]*baziEventWindowsFromChart[^}]*\}\s+from/m);
    // resolveLiunianGanZhi 改引轻文件
    expect(src).toContain('from "../../engine/ziwei/ziwei_liunian_ganzhi.ts"');
  });

  it('源码归位③：useLifecycleEventWindows 动态 import aggregator', () => {
    const src = read(resolve(root, 'src/hooks/useLifecycleEventWindows.ts'));
    expect(src).toContain("import('../engine/cross_system/report_event_aggregator.ts')");
    expect(src).not.toMatch(/^import\s+\{\s*collectReportEventWindows/m);
  });

  it('源码归位④：AIChatPanel 圆桌启动动态 import aggregator', () => {
    const src = read(resolve(root, 'src/components/panels/AIChatPanel.tsx'));
    expect(src).toContain("await import('../../engine/cross_system/report_event_aggregator.ts')");
    expect(src).not.toMatch(/^import\s+\{[^}]*flattenEngineEventWindows[^}]*\}\s+from/m);
  });

  it('vite 规则防回退：event-fusion / ziwei_liunian_ganzhi→ephemeris-light / graph_style→app-core', () => {
    const cfg = read(resolve(root, 'vite.config.ts'));
    expect(cfg).toContain("if (id.includes('cross_system/event_fusion')) return 'event-fusion'");
    expect(cfg).toContain("if (id.includes('ziwei_liunian_ganzhi')) return 'ephemeris-light'");
    expect(cfg).toContain("if (id.includes('engine/graph_style')) return 'app-core'");
    // 不许回退 graph_style → fengshui-light
    expect(cfg).not.toContain("if (id.includes('engine/graph_style')) return 'fengshui-light'");
  });

  it('dist 断链①：EventTimeline 闭包零四系引擎与条文桶（event-fusion 承载 LABELS）', () => {
    if (!existsSync(dist)) return;
    const dir = resolve(dist, 'assets');
    if (!existsSync(dir)) return;
    const files = readdirSync(dir).filter(f => f.endsWith('.js'));
    // B4013b：`files.find` 会取到保留策略留下的**旧 chunk**（同名 3 份）⇒ 假红。
    // 改为按 mtime 取最新一份（与 tests/fixtures/dist_assets.ts 同口径）。
    const findChunk = (prefix: string) => files
      .filter(f => f.startsWith(prefix + '-') && f.endsWith('.js'))
      .map(f => ({ f, t: statSync(resolve(dir, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0]?.f ?? prefix + '-MISSING.js';
    const et = findChunk('EventTimeline');
    expect(et).toBeTruthy();
    const kb = (f: string) => statSync(resolve(dir, f)).size / 1024;
    // EventTimeline chunk 本体 <100KB（若 event_fusion 被静态吸回引擎链则爆）
    expect(kb(et!)).toBeLessThan(100);
    const importsOf = (f: string) => {
      const head = readFileSync(resolve(dir, f), 'utf-8').slice(0, 6000);
      return [...new Set([...head.matchAll(/from"\.\/([\w.-]+\.js)"/g)].map(m => m[1]))].filter(x => files.includes(x));
    };
    // 闭包全集（限深 4 层足够覆盖直接组）
    const seen = new Set<string>();
    const stack = [et!];
    while (stack.length) {
      const f = stack.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      for (const d of importsOf(f)) if (!seen.has(d)) stack.push(d);
    }
    const banned = ['engine-ziwei', 'engine-tieban', 'engine-shaozi', 'engine-huangji', 'tieban-clauses-data', 'shaozi-clauses-data', 'engine-clause-events', 'engine-bazi'];
    for (const b of banned) {
      expect([...seen].some(f => f.startsWith(b))).toBe(false);
    }
    // event-fusion chunk 存在且小
    const ef = findChunk('event-fusion');
    expect(ef).toBeTruthy();
    expect(kb(ef!)).toBeLessThan(30);
  });

  it('dist 断链②：AIChatPanel 闭包零四系引擎与条文桶（aggregator 已动态化）', () => {
    if (!existsSync(dist)) return;
    const dir = resolve(dist, 'assets');
    if (!existsSync(dir)) return;
    const files = readdirSync(dir).filter(f => f.endsWith('.js'));
    const chat = files.find(f => f.startsWith('AIChatPanel-'));
    expect(chat).toBeTruthy();
    const head = readFileSync(resolve(dir, chat!), 'utf-8').slice(0, 6000);
    const direct = [...new Set([...head.matchAll(/from"\.\/([\w.-]+\.js)"/g)].map(m => m[1]))].filter(x => files.includes(x));
    // 直接出边禁引擎大件（aggregator/cross-system 动态化后不再出现在静态 import）
    const banned = ['engine-cross-system', 'engine-ziwei', 'engine-bazi', 'engine-clause-events', 'tieban-clauses-data', 'shaozi-clauses-data'];
    for (const b of banned) {
      expect(direct.some(f => f.startsWith(b))).toBe(false);
    }
  });

  it('dist 断链③：BaziPanel 闭包零 ziwei/tieban/shaozi/条文桶（八字主引擎保留）', () => {
    if (!existsSync(dist)) return;
    const dir = resolve(dist, 'assets');
    if (!existsSync(dir)) return;
    const files = readdirSync(dir).filter(f => f.endsWith('.js'));
    const kb = (f: string) => statSync(resolve(dir, f)).size / 1024;
    // B4013b：按 mtime 取**最新** BaziPanel（保留策略会留旧副本；`find` 取目录顺序第一个 ⇒ 可能读到旧图）
    const bp = files
      .filter(f => f.startsWith('BaziPanel-') && f.endsWith('.js'))
      .map(f => ({ f, t: statSync(resolve(dir, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0]?.f;
    expect(bp).toBeTruthy();
    const importsOf = (f: string) => {
      const head = readFileSync(resolve(dir, f), 'utf-8').slice(0, 6000);
      return [...new Set([...head.matchAll(/from"\.\/([\w.-]+\.js)"/g)].map(m => m[1]))].filter(x => files.includes(x));
    };
    const seen = new Set<string>();
    const stack = [bp!];
    while (stack.length) {
      const f = stack.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      for (const d of importsOf(f)) if (!seen.has(d)) stack.push(d);
    }
    const banned = ['engine-ziwei', 'engine-tieban', 'engine-shaozi', 'engine-huangji', 'tieban-clauses-data', 'shaozi-clauses-data', 'engine-clause-events', 'engine-cross-system', 'fengshui-light', 'three-vendor'];
    for (const b of banned) {
      expect([...seen].some(f => f.startsWith(b))).toBe(false);
    }
    // engine-bazi 保留（八字主引擎真功能）
    expect([...seen].some(f => f.startsWith('engine-bazi'))).toBe(true);
  });
});
