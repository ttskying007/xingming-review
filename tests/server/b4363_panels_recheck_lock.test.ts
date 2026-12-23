/**
 * B4363 —— **四面板（实为 5 个）实机复检一条命令**：`npm run probe:panels`
 *
 * 由来（AGENTS §〇.7）：每次发布后要复检 门店 / 阳宅布局 / 阳宅五视图 / 迁坟 / 阴宅 3D，
 * 以前逐个手工跑、结论只活在终端里。现在一条命令串行跑，输出每个探针的**内容级断言行** + 汇总。
 *
 * 关键设计：
 *  - 判据仍在**各探针内部**（`PROBE_ASSERT` 的 required 指标），本命令只负责"跑没跑 / 退出码 / 断言行"；
 *  - 退出码：0 全过；1 有失败；3 表示"不适用"（如实透传，不算失败）；
 *  - 有的探针不打 `PROBE_ASSERT`（`probe_yin3d_layer_stats.mjs` 主要输出 JSON）⇒ 从末行 JSON 摘
 *    `pageErrors / subEmpty / empty / layers`，否则汇总行是空的；
 *  - `--only=<key>` 只跑一个；`PROBE_PANELS_SCRIPT_OVERRIDE` 可把某个探针换成"注定失败"的脚本（反证演练）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SCRIPT = 'scripts/probe_panels_all.mjs';
const SRC = fs.readFileSync(SCRIPT, 'utf8');

const run = (args: string[], env: Record<string, string> = {}) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, ...args], {
      encoding: 'utf8', env: { ...process.env, ...env }, timeout: 60_000,
    });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: String(e.stdout ?? '') + String(e.stderr ?? '') };
  }
};

describe('B4363 面板复检一条命令', () => {
  it('① 清单完整：5 个探针脚本都存在（缺一个就跑不全，必须红）', () => {
    const scripts = [...SRC.matchAll(/script: '([^']+)'/g)].map((m) => m[1]);
    expect(scripts.length).toBeGreaterThanOrEqual(5);
    for (const s of scripts) expect(fs.existsSync(s)).toBe(true);
    // 关键面板都在
    expect(scripts.join(' ')).toContain('probe_store_layout_recheck');
    expect(scripts.join(' ')).toContain('probe_home_layout_recheck');
    expect(scripts.join(' ')).toContain('probe_home_layout_views');
    expect(scripts.join(' ')).toContain('probe_grave_relocation_recheck');
    expect(scripts.join(' ')).toContain('probe_yin3d_layer_stats');
  });

  it('② 参数校验：未知 flag / 未知 --only 值 ⇒ exit 2（B3947：不许静默忽略）', () => {
    expect(run(['--min']).code).toBe(2);
    const bad = run(['--only=nope']);
    expect(bad.code).toBe(2);
    expect(bad.out).toContain('不认识');
  });

  it('③ **反证**：把"门店"探针换成一个 exit 1 的脚本 ⇒ 整体 exit 1（证明它会红）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4363-'));
    try {
      const fake = path.join(dir, 'fail.mjs');
      fs.writeFileSync(fake, 'console.log("PROBE_ASSERT fail [drill] 故意失败");\nprocess.exit(1);\n', 'utf8');
      const r = run(['--only=store'], { PROBE_PANELS_SCRIPT_OVERRIDE: JSON.stringify({ store: fake }) });
      expect(r.code).toBe(1);
      expect(r.out).toContain('故意失败');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 120000);

  it('④ JSON 兜底解析：探针只输出 JSON 时也能给出断言行（否则汇总为空，读者以为没跑）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4363b-'));
    try {
      const fake = path.join(dir, 'json-only.mjs');
      fs.writeFileSync(fake, 'console.log(JSON.stringify({ pageErrors: 0, subEmpty: [], empty: [], layers: 23 }));\nprocess.exit(0);\n', 'utf8');
      const r = run(['--only=yin3d', '--json'], { PROBE_PANELS_SCRIPT_OVERRIDE: JSON.stringify({ yin3d: fake }) });
      expect(r.code).toBe(0);
      const j = JSON.parse(r.out);
      expect(j.results[0].assertLine).toContain('pageErrors=0');
      expect(j.results[0].assertLine).toContain('layers=23');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 120000);

  it('⑤ npm 入口存在（可复跑：AGENTS 要求"来源可复跑"）', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['probe:panels']).toBe('node scripts/probe_panels_all.mjs');
  });

  /**
   * ⑥ B5073 —— **汇总行的命名必须跟得上内容**。
   * 现场：脚本从 B4363 的 **4 个**探针长到 **7 个**（门店/住宅户型/阳宅布局/五视图/迁坟/阴宅3D/阴宅2D），
   * 而汇总行仍写「四面板复检：7/7 通过」—— 读者会以为少跑了 3 个（B5060「命名与内容不符」同族）。
   */
  it('⑥ 汇总行不再写死「四面板」，且 header 记录了它现在有几个', () => {
    expect(SRC).not.toContain('四面板复检：');
    expect(SRC).toContain('面板复检：${results.length');
    // 探针数量以实际为准（至少 7 个：门店 / 住宅户型 / 阳宅布局 / 五视图 / 迁坟 / 阴宅3D / 阴宅2D）
    const scripts = [...SRC.matchAll(/script: '([^']+)'/g)].map((m) => m[1]);
    expect(scripts.length).toBeGreaterThanOrEqual(7);
    for (const key of ['probe_store_layout_recheck', 'probe_b4901_home_layout_panel', 'probe_home_layout_recheck',
      'probe_home_layout_views', 'probe_grave_relocation_recheck', 'probe_yin3d_layer_stats', 'probe_b4642_yin2d_elements']) {
      expect(scripts.join(' '), key).toContain(key);
    }
  });
});
