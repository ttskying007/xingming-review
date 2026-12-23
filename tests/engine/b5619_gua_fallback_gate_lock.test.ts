/**
 * B5619 —— **「山名→卦名」静默兜底闸门**（B3859/B5615–B5618 同族的防复发）
 *
 * 五批都是同一个坑：不认识的坐向被静默当成「坎」，八星/九宫/游年/纳甲整盘换卦。
 * 本批把剩余 5 个文件（玄空内部/三要/九宫/住宅布局/流年神煞/年山头/金锁/广域）统一到
 * B3860 的 `traceMountainFallback('gua', …)`，并加**静态闸门**：
 *  - 字面兜底（`TBL[x] || '坎'`）必须同行留痕，或上方 3 行内写 `B5619 guarded` 说明；
 *  - 留痕调用点设**下限**（改回字面兜底会少一处 ⇒ 红）；
 *  - 登记项陈旧 ⇒ 红；注释里的示例 ⇒ 不算（B4879 剥注释）。
 *
 * 本锁：①闸门在真实仓库上 0 违例；②反证：未说明的字面兜底/注释行/陈旧登记 都判得出来；
 * ③B3860 留痕模块真的收到 `gua` 类（行为级）；④npm 入口 + preflight 第 53 条。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { scanSource } from '../../scripts/audit_fengshui_gua_fallback.mjs';
import { traceMountainFallback, mountainFallbackTraces } from '../../src/engine/fengshui/yang/mountain_fallback_trace.ts';
import { jiangxuankongPlugin } from '../../src/engine/fengshui/yang/jiangxuankong.ts';
import { jinsuoPlugin } from '../../src/engine/fengshui/yang/jinsuo.ts';
import { nianshantouPlugin } from '../../src/engine/fengshui/yang/nianshantou.ts';

const ENV = { ...process.env, FENGSHUI_GUA_FALLBACK_EVIDENCE: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5619-')), 't.json') };

describe('B5619 山名→卦名兜底', () => {
  it('① 真实仓库 0 违例（--json 可解析）', () => {
    const stdout = execFileSync(process.execPath, ['scripts/audit_fengshui_gua_fallback.mjs', '--json'], { encoding: 'utf8', env: ENV });
    const j = JSON.parse(stdout.slice(stdout.indexOf('{'))) as { ok: boolean; fallbacks: number; guarded: number; traceCalls: number; violationCount: number };
    expect(j.ok).toBe(true);
    expect(j.violationCount).toBe(0);
    expect(j.fallbacks).toBeGreaterThanOrEqual(13);
    expect(j.guarded).toBe(j.fallbacks);   // 每个字面兜底都有说明（或登记）
    expect(j.traceCalls).toBeGreaterThanOrEqual(9);
  }, 60_000);

  it('② 反证：未说明的字面兜底被抓住；注释行与留痕行不算', () => {
    const bad = [
      "const g = MOUNTAIN_TO_GUA[sitting] || '坎';",
      "// const x = MOUNTAIN_TO_GUA[a] || '坎';",
      "const ok = MOUNTAIN_TO_GUA[s] ?? traceMountainFallback('gua', s, '坎');",
    ].join('\n');
    const hits = scanSource(bad);
    expect(hits.length).toBe(1);
    expect(hits[0].guarded).toBe(false);
    expect(hits[0].traced).toBe(false);
  });

  it('③ 行为级：三个插件在缺坐向时确实写入 gua 类留痕（不是只有静态注释）', () => {
    for (const plugin of [jiangxuankongPlugin, jinsuoPlugin, nianshantouPlugin]) {
      mountainFallbackTraces.length = 0;
      plugin.analyze({ sitting: '', facing: '', ownerBirthYear: 1990, gender: 'male' } as never);
      expect(mountainFallbackTraces.some((t) => t.kind === 'gua'), `${plugin.school} 未留 gua 痕`).toBe(true);
    }
    // 合法坐向：不留痕
    mountainFallbackTraces.length = 0;
    jinsuoPlugin.analyze({ sitting: '子', facing: '午', ownerBirthYear: 1990, gender: 'male' } as never);
    expect(mountainFallbackTraces).toEqual([]);
  });

  it('④ 留痕模块只保留最近 50 条（长跑进程不无限增长）', () => {
    mountainFallbackTraces.length = 0;
    for (let i = 0; i < 60; i += 1) traceMountainFallback('gua', `k${i}`, '坎');
    expect(mountainFallbackTraces.length).toBe(50);
    expect(mountainFallbackTraces[0].key).toBe('k10');
  });

  it('⑤ npm 入口 + preflight 第 53 条', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:gua-fallbacks']).toBe('node scripts/audit_fengshui_gua_fallback.mjs');
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain('scripts/audit_fengshui_gua_fallback.mjs');
  });
});
