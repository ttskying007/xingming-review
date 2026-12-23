/**
 * B4812 —— 探针的**导航/页签点击**不许 `{force:true}` + `.catch` 一起吞掉。
 *
 * B4811 在 `smoke_prod` 里发现：`click()` 超时被 `.catch` 吞掉后，脚本读到的其实是**上一个界面**，
 * 于是"没点到"被当成"通过"（假绿）。同样写法在 5 个探针里（导航）+ 2 个探针（阳宅兜底）
 * + 2 个探针（面板内页签）都存在。
 *
 * 处置：导航统一走 `lib/probe_nav.mjs` 的 `gotoTab()`（点击 + 断言 `.nav-item-active` 真的切过去）；
 * 页签点击改为「可操作性点击 → 失败退 dispatchEvent」**两条都不吞**。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { findSwallowedNavClicks, usesGotoTab } from '../../scripts/lib/probe_nav_rules.mjs';
import { gotoTab } from '../../scripts/lib/probe_nav.mjs';

const ROOT = path.resolve(__dirname, '../..');
const loadProbes = () => {
  const dir = path.join(ROOT, 'scripts');
  return fs.readdirSync(dir)
    .filter((f) => /^probe_.*\.mjs$/.test(f))
    .map((f) => ({ file: f, src: fs.readFileSync(path.join(dir, f), 'utf8') }));
};

describe('B4812 探针点击不许被吞', () => {
  it('① 真仓库：导航点击被吞的处数 = 0（110 个探针）', () => {
    const probes = loadProbes();
    expect(probes.length).toBeGreaterThan(100);
    const bad = findSwallowedNavClicks(probes);
    expect(bad.map((b) => `${b.file}:${b.line}`)).toEqual([]);
  });

  it('② 反证：塞回旧写法 ⇒ 必须被抓（否则"0 处"只说明正则没命中）', () => {
    const bad = [
      { file: 'probe_x.mjs', src: "await nav.click({ force: true }).catch(() => {});" },
      { file: 'probe_y.mjs', src: "if (a) { await navYang.click({ force: true }).catch(() => {}); }" },
      { file: 'probe_z.mjs', src: "await tab.click({ force: true }).catch(() => {});" },
    ];
    expect(findSwallowedNavClicks(bad).map((b) => b.file)).toEqual(['probe_x.mjs', 'probe_y.mjs', 'probe_z.mjs']);
    // 反证 2：正常点击（无 force/catch）不算违规
    expect(findSwallowedNavClicks([{ file: 'probe_ok.mjs', src: 'await nav.click({ timeout: 5000 });' }])).toEqual([]);
    // 反证 3：非导航变量（计算按钮）不在本判据范围（另有 B4812b 的口径）
    expect(findSwallowedNavClicks([{ file: 'probe_btn.mjs', src: 'await run.click({ force: true }).catch(() => {});' }])).toEqual([]);
  });

  it('③ 修过的 5 个探针必须用 gotoTab()（防回退）', () => {
    const probes = loadProbes();
    for (const f of [
      'probe_b4483_life_dimensions.mjs',
      'probe_b4484_ziwei_jiazhao_ui.mjs',
      'probe_b4504_family_ui.mjs',
      'probe_b4601_zeri_unresolved_ui.mjs',
      'probe_b4620_qizheng_xianlun_ui.mjs',
    ]) {
      const src = probes.find((p) => p.file === f)?.src ?? '';
      expect(usesGotoTab(src), `${f} 必须用 gotoTab()`).toBe(true);
      expect(src).toContain('navRes.ok');
    }
  });

  it('④ gotoTab 语义：找不到 / 全部隐藏 ⇒ ok:false 且 found 可见', async () => {
    const page = {
      locator: () => ({ filter: () => ({ count: async () => 0 }) }),
    };
    const r = await gotoTab(page as any, '不存在的面板', { settleMs: 0 });
    expect(r.ok).toBe(false);
    expect(r.found).toBe(0);
    expect(r.reason).toContain('未找到');
  });

  it('⑤ gotoTab 反证：候选存在但有一个可见 ⇒ 点击后断言激活项（模拟切换成功/失败两条路）', async () => {
    const clicks: string[] = [];
    let active = '';
    const makeEl = (text: string) => ({
      isVisible: async () => true,
      click: async () => { clicks.push('actionability'); active = text; },
      dispatchEvent: async () => { clicks.push('dispatch'); active = text; },
    });
    const page = {
      locator: () => ({ filter: () => ({ count: async () => 1, nth: () => makeEl('紫微') }) }),
      waitForTimeout: async () => {},
      evaluate: async () => active,
    };
    const ok = await gotoTab(page as any, '紫微', { settleMs: 0 });
    expect(ok.ok).toBe(true);
    expect(ok.clickMode).toBe('actionability');
    expect(clicks).toEqual(['actionability']);

    // 反证：点击成功但界面没切过去 ⇒ ok:false（这就是 B4811 的假绿场景）
    const stuck = {
      locator: () => ({ filter: () => ({ count: async () => 1, nth: () => ({ isVisible: async () => true, click: async () => {}, dispatchEvent: async () => {} }) }) }),
      waitForTimeout: async () => {},
      evaluate: async () => '总览',
    };
    const bad = await gotoTab(stuck as any, '紫微', { settleMs: 0 });
    expect(bad.ok).toBe(false);
    expect(bad.reason).toContain('未切换');
  });

  it('⑥b B4813 接线：闸门已进 preflight 代码卫生，且能自己红（--gate 真跑）', async () => {
    const hygiene = fs.readFileSync(path.join(ROOT, 'scripts/preflight_code_hygiene.mjs'), 'utf8');
    expect(hygiene).toContain("script: 'scripts/audit_probe_nav_click.mjs'");
    expect(hygiene).toContain("name: '探针点击（导航不许被吞）'");
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync(process.execPath, ['scripts/audit_probe_nav_click.mjs', '--gate', '--json'], {
      cwd: ROOT, encoding: 'utf8',
    });
    const j = JSON.parse(out);
    expect(j.violations).toEqual([]);
    expect(j.scanned).toBeGreaterThan(100);
  });

  it('⑥ 真机证据：b4504 的家庭成员探针 navOk 且真算出结果（B4812b 修复前是 fitCount 0）', () => {
    const f = path.join(ROOT, 'docs/evidence/_tmp_b4504_family_ui.json');
    if (!fs.existsSync(f)) return; // 证据缺失 ⇒ skip
    const ev = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(ev.navOk).toBe(true);
    expect(ev.nav?.activeNav ?? '').toContain('择日');
    expect(ev.runEvidence?.summaryCount ?? 0).toBeGreaterThan(0);
    expect(String(ev.fitText ?? '')).toContain('候选日');
  });
});
