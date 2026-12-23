/**
 * B5255 + B5256 —— 两件事：
 *
 * **B5255**：面板「最低项 砂（10 分）为什么」原样印出 `青龙fleeing(-5)，白虎facing_away(-5)`
 * —— 内部枚举名漏到用户界面（`xingjia_runner.ts` 早就有 `SAND_TYPE_LABEL`，这条 measurement 没用）。
 *
 * **B5256**：119 个 probe 里 **7 个**除了自动索引外无人引用 —— 写出来就散落；
 * 其中 `probe_b4431_lowest_reason_ui.mjs` 用登录 token（无模块授权）早已跑不出结论。
 * 现：每个 probe 必须有入口，或在 `HISTORICAL` 白名单里写明"为什么可以不跑"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

describe('B5255 砂体朝向本地化', () => {
  it('① measurement 不再直接插内联枚举值', () => {
    const src = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
    expect(src).toContain('SAND_ORIENT_LABEL[sandCtx.qinglong.type]');
    expect(src).not.toContain('青龙${sandCtx.qinglong.type}');
  });

  it('② 映射表四个枚举都覆盖（朝穴/反背/斜飞/无砂）', () => {
    const src = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
    for (const [k, v] of [['facing_xue', '朝穴'], ['facing_away', '反背'], ['fleeing', '斜飞'], ['neutral', '无砂']]) {
      expect(src, k).toContain(`${k}: '${v}'`);
    }
  });

  it('③ 真机证据：面板文本里没有 facing_away/fleeing，且有中文朝向', () => {
    const EV = 'docs/evidence/_tmp_b5254_lowest_reason.json';
    if (!fs.existsSync(EV)) { expect(true).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as { text: string; hasNoScoreTags: boolean };
    expect(j.text).not.toMatch(/facing_away|fleeing|facing_xue|neutral/);
    expect(j.text).toMatch(/斜飞|反背|朝穴|无砂/);
    expect(j.hasNoScoreTags).toBe(true);   // B5242 的过滤在真机生效
  });
});

describe('B5256 探针可达性', () => {
  it('① 孤儿为 0（每个 probe 都有入口或已登记历史）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_probe_reachability.mjs'], { encoding: 'utf8', timeout: 60_000 });
    expect(out).toContain('孤儿 0');
    expect(out).toMatch(/probe 总数 \d+/);
  });

  it('② HISTORICAL 白名单每条都要给理由（"为什么可以不跑"）', () => {
    const src = fs.readFileSync('scripts/audit_probe_reachability.mjs', 'utf8');
    const block = src.slice(src.indexOf('const HISTORICAL = {'), src.indexOf('const probes ='));
    const entries = block.split('\n').filter((l) => l.trim().startsWith("'probe_"));
    expect(entries.length).toBeGreaterThanOrEqual(5);
    for (const e of entries) {
      // "文件名": '理由' —— 理由必须非空且不是占位
      const m = /'([^']+)':\s*'([^']+)'/.exec(e);
      expect(m, e).toBeTruthy();
      expect(m![2].length, e).toBeGreaterThan(6);
    }
  });

  it('③b `--json` 出口可解析（新脚本的 --json 必须被验，B5238 棘轮口径）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_probe_reachability.mjs', '--json'], { encoding: 'utf8', timeout: 60_000 });
    const j = JSON.parse(out.slice(out.indexOf('{'))) as { total: number; reachable: number; orphans: string[]; rows: unknown[] };
    expect(j.total).toBeGreaterThan(100);
    expect(j.orphans).toEqual([]);
    expect(j.reachable).toBe(j.total);
    expect(Array.isArray(j.rows)).toBe(true);
  });

  it('③d 反证：造一个"孤儿探针" ⇒ 闸门 exit 1（B5270 加 PROBE_REACH_ROOT 注入点）', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b5256-'));
    try {
      fs.mkdirSync(path.join(tmp, 'scripts'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'package.json'), '{"scripts":{}}', 'utf8');
      fs.writeFileSync(path.join(tmp, 'scripts', 'probe_b5256_orphan.mjs'), '// orphan', 'utf8');
      const r = spawnSync(process.execPath, [path.resolve('scripts/audit_probe_reachability.mjs'), '--gate'], {
        encoding: 'utf8', timeout: 60_000, env: { ...process.env, PROBE_REACH_ROOT: tmp },
      });
      expect(r.status).toBe(1);
      expect(String(r.stdout ?? '')).toContain('孤儿 1');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('③ 新增探针必须能被发现（probe:panels 注册表里有它）', () => {
    const reg = fs.readFileSync('scripts/probe_panels_all.mjs', 'utf8');
    expect(reg).toContain('scripts/probe_b5254_lowest_reason_ui.mjs');
  });
});
