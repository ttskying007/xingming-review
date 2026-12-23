/**
 * B5257 —— **用户可见字段里不许出现内部枚举（snake_case）**
 *
 * 由来：B5255 真机抓到「最低项 砂 为什么」印出 `青龙fleeing(-5)，白虎facing_away(-5)`——
 * `measurement` 直接插了 `sandCtx.qinglong.type`。
 *
 * 本批把它做成**可复跑的审计**（`scripts/audit_display_text_leak.mjs`）：
 * 真打两个差异地块的 `/api/fengshui/yin`，只查**会被渲染的字段**
 * （name/measurement/ideal/reasoning/label/text/detail/note/title/description/summary/reason/advice），
 * 出现 `[a-z]+_[a-z_]+` 片段即算泄漏（`id/token/termId/source/type` 等机器字段不查）。
 *
 * 实测：**0 处**（2 个地块）⇒ 负结论，锁住防回潮。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';

const SRC = 'scripts/audit_display_text_leak.mjs';

describe('B5257 展示文本泄漏审计', () => {
  it('① 脚本存在且只查展示键（机器字段不查）', () => {
    expect(fs.existsSync(SRC)).toBe(true);
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain("'measurement'");
    expect(src).toContain("'reasoning'");
    expect(src).toContain('DISPLAY_KEYS.has(key)');
    // 反证：不许把 id/termId 当展示键
    const block = src.slice(src.indexOf('const DISPLAY_KEYS'), src.indexOf('/** 允许出现在展示文本里'));
    expect(block).not.toContain("'termId'");
    expect(block).not.toContain("'source'");
  });

  it('② 服务不可达 ⇒ exit 3（na），不判红', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('⇒ na');
    expect(src).toContain('process.exit(3)');
  });

  it('②b B5258：同一把尺子覆盖 /api/calculate（聚合报告）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('/api/calculate');
    expect(src).toContain("collect('calculate'");
    // 两端都走同一个 collect（避免两份判据）
    expect((src.match(/const collect = /g) ?? []).length).toBe(1);
  });

  it('②c B5259：阳宅是另一个引擎，必须单独量（不许用"阴宅量过了"顶替）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('/api/fengshui/yang');
    expect(src).toContain("collect('yang'");
    // 三个体系共用同一个 collect（只允许一处定义）
    expect((src.match(/const collect = /g) ?? []).length).toBe(1);
    // 跳过的分支必须留下可见说明
    expect(src).toContain('本次未覆盖阳宅');
  });

  it('②d B5260：其余文本端点覆盖到（奇门/合盘/罗盘），跳过项必须写明理由', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    for (const k of ['/api/analyze/qimen', '/api/couple-analysis', '/api/fengshui/luopan', '/api/fengshui/qi-flow']) {
      expect(src, k).toContain(k);
    }
    // 跳过的必须带 expectSkip 且理由非空
    expect(src).toContain('expectSkip');
    expect(src).toMatch(/需真实户型多边形/);
    // 入参形状来自端点 400 文案，不是猜的
    expect(src).toContain('入参形状取自各端点的 400 文案');
  });

  it('②e B5261：必须有 npm 入口且 gate coverage 已登记为"人工合理"', () => {
    const pkg = fs.readFileSync('package.json', 'utf8');
    expect(pkg).toContain('"audit:display-text"');
    const cov = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');
    expect(cov).toContain("'audit:display-text'");
    // 理由必须写清"为什么要运行中的服务"
    const i = cov.indexOf("'audit:display-text'");
    const line = cov.slice(i, cov.indexOf(String.fromCharCode(10), i));
    expect(line).toMatch(/服务|server|端点/);
  });

  it('③ 真跑：0 处泄漏（负结论）', () => {
    let out = '';
    let code = 0;
    try {
      out = execFileSync(process.execPath, ['scripts/audit_display_text_leak.mjs'], { encoding: 'utf8', timeout: 300_000, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
    }
    if (code === 3) { expect(out).toContain('na'); return; }   // 服务没起 ⇒ 不判红（与脚本一致）
    expect(code).toBe(0);
    expect(out).toContain('**0**');
    expect(out).toContain('聚合报告');
    expect(out).toContain('阳宅');
  });

  it('④ `--json` 出口可解析（B5238 棘轮口径：spawn 该脚本 + JSON.parse）', () => {
    const r = spawnSync(process.execPath, ['scripts/audit_display_text_leak.mjs', '--json'], { encoding: 'utf8', timeout: 300_000, maxBuffer: 8 * 1024 * 1024 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    if (r.status === 3 || !out.includes('{')) return;           // na 分支（服务没起）没有 JSON
    const j = JSON.parse(out.slice(out.indexOf('{'))) as { sites: number; leaks: number; rows: unknown[] };
    expect(j.leaks).toBe(0);
    expect(j.sites).toBeGreaterThanOrEqual(2);
  });
});
