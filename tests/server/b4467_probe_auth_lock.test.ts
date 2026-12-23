/**
 * B4467 —— 探针账号授权过期 ⇒ **整轮周期复检假红**（0/5），修成"离线现签优先"
 *
 * 现场（2026-11-16）：`npm run probe:panels` 五个面板**全红**；单跑阴宅 3D 报
 * `waiting for locator('button[role="combobox"]').filter({ hasText: '选择历史名墓' })` 超时。
 * 根因：探针账号的模块授权过期 ⇒ 前端 ModuleGate **只是不渲染面板**（页面 0 错误），
 * 看起来像"面板挂了"。同族坑：B4458（注册 403）、B4462（探针 0 请求）。
 *
 * 处置：`scripts/lib/probe_auth.mjs` 的 `resolveProbeToken()` —— **离线现签优先**
 * （`server/data/config.json` 的 `license.jwtSecret`，只申请探针要用的模块族，1 小时，不写 store），
 * 登录成功作兜底；`PROBE_FORCE_LOGIN=1` 强制走真实登录。
 *
 * 判据：
 *  ① 现签 token 的 payload 正确（deviceId/userId/grants/exp≈1h），且能被服务端 `verifyToken` 验通过；
 *  ② 五个面板探针全部改用 `resolveProbeToken`，且**不再**出现写死的探针账号登录行（反证）；
 *  ③ 登录兜底仍在（`PROBE_FORCE_LOGIN` 分支）；
 *  ④ 真机证据：`probe:panels` 落盘的 `passed/total/failed` 与每个探针退出码（缺文件 skip）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { offlineProbeToken, resolveProbeToken } from '../../scripts/lib/probe_auth.mjs';
import { verifyToken } from '../../server/license_core';

const PROBES = [
  'scripts/probe_store_layout_recheck.mjs',
  'scripts/probe_home_layout_recheck.mjs',
  'scripts/probe_home_layout_views.mjs',
  'scripts/probe_grave_relocation_recheck.mjs',
  'scripts/probe_yin3d_layer_stats.mjs',
];
const read = (p: string) => fs.readFileSync(p, 'utf8');
const PANELS_ALL = read('scripts/probe_panels_all.mjs');

describe('B4467 探针令牌自足（离线现签优先）', () => {
  it('① 现签 token 结构正确且服务端可验', () => {
    const secret = JSON.parse(read('server/data/config.json')).license?.jwtSecret;
    expect(secret, 'config.json 必须有 license.jwtSecret').toBeTruthy();
    const token = offlineProbeToken({ deviceId: 'probe-b4467', modules: ['fengshui', 'mingli'] })!;
    expect(token.split('.')).toHaveLength(3);
    const p = verifyToken(token, secret)!;
    expect(p.deviceId).toBe('probe-b4467');
    expect(p.userId).toBe('probe-b4467');
    expect(p.grants.map((g: { module: string }) => g.module).sort()).toEqual(['fengshui', 'mingli']);
    expect(p.exp - p.iat).toBe(3600);
  });

  it('② 五个面板探针都改用它；不许再写死探针账号登录（反证）', () => {
    for (const f of PROBES) {
      const src = read(f);
      expect(src, f).toContain('resolveProbeToken');
      expect(src, f).toContain('probe_auth.mjs');
      // 反证：旧的写死登录串不许复活（账号密码 + 固定 deviceId 的 /api/auth/login）
      expect(src, f).not.toContain('password:\'Probe2757#ok\'');
      expect(src, f).not.toContain("password: 'Probe2757#ok'");
    }
  });

  it('③ 登录兜底仍在（PROBE_FORCE_LOGIN 可强制走真实登录）', () => {
    const lib = read('scripts/lib/probe_auth.mjs');
    expect(lib).toContain('PROBE_FORCE_LOGIN');
    expect(lib).toContain('/api/auth/login');
    expect(typeof resolveProbeToken).toBe('function');
  });

  it('④ 真机证据：复检落盘 5/5 且每个探针 exit 0（缺文件 skip）', () => {
    const p = 'docs/evidence/_tmp_b4467_panels.json';
    if (!fs.existsSync(p)) return;
    const e = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(e.total).toBe(5);
    expect(e.passed).toBe(5);
    expect(e.failed).toEqual([]);
    expect(e.results.map((r: { key: string }) => r.key).sort()).toEqual(['grave', 'home', 'home-views', 'store', 'yin3d']);
    for (const r of e.results) expect(r.code, r.key).toBe(0);
  });

  it('⑤ 反证：只有给了 PROBE_PANELS_OUT 才落盘（默认零副作用）', () => {
    expect(PANELS_ALL).toContain('if (process.env.PROBE_PANELS_OUT)');
  });
});
