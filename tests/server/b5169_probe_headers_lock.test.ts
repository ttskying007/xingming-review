/**
 * B5169 —— **探针自报身份抽成单一真源**，并把"会真打计算类接口"的脚本全部接上
 *
 * B5168 只覆盖了本会话新建的 5 个脚本；实测仍有 20 个脚本会真打 `/api/calculate|fengshui|analyze|chat`
 * 却没有 `x-probe` ⇒ 它们的请求被记成"真实用户"，污染 `calc` 信标与缓存命中率。
 *
 * 本批：新增 `scripts/lib/probe_headers.mjs`（唯一真源，名字不合约自动加 `probe-` 前缀），
 * 20 个脚本全部接上；锁住"名单里的每个脚本都必须 import 并实际用它"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { probeHeaders } from '../../scripts/lib/probe_headers.mjs';

/** 会真打计算类接口的脚本（2026-11-27 实测名单；新增脚本请加进来） */
const SENDERS = [
  'audit_calc_segments', 'audit_details_read_gaps', 'audit_famous_tomb_scores', 'audit_judgement_trigger_rate',
  'audit_report_payload', 'audit_water_valley_alignment', 'audit_water_vs_imagery', 'audit_yang_details_read_gaps',
  'audit_yin3d_element_accuracy', 'dump_report_keys', 'health_patrol', 'probe_analyze_memory',
  'probe_b3416_strict_circle_api', 'probe_b3568_chat_error_mapping', 'probe_b3642_satellite_idb_cache',
  'probe_b3718_error_detail_ui', 'probe_b3724_client_error_code_ui', 'probe_b4303_yin_two_runs',
  'smoke_prod', 'verify_claims_b3513',
];

describe('B5169 探针自报身份', () => {
  it('① 唯一真源：合约定名原样保留，不合约定名自动加 probe- 前缀', () => {
    expect(probeHeaders('b5169-x')).toEqual({ 'x-probe': '1', 'x-probe-name': 'b5169-x' });
    expect(probeHeaders('probe-foo')['x-probe-name']).toBe('probe-foo');
    expect(probeHeaders('whatever')['x-probe-name']).toBe('probe-whatever');
    expect(probeHeaders(undefined)['x-probe']).toBe('1');
  });

  it('② 名单里的每个脚本都 import 了它，并且**实际调用**（不许只 import）', () => {
    for (const f of SENDERS) {
      const p = `scripts/${f}.mjs`;
      expect(fs.existsSync(p), p + ' 不存在').toBe(true);
      const src = fs.readFileSync(p, 'utf8');
      expect(src, p + ' 没 import probe_headers').toContain("from './lib/probe_headers.mjs'");
      // import 行不含 `probeHeaders(` ⇒ 计数即为**实际调用次数**，≥1 就说明接上了
      const calls = (src.split('probeHeaders(').length - 1);
      expect(calls, p + ' 只 import 没用').toBeGreaterThanOrEqual(1);
    }
  });

  it('③ 反证·服务端的识别规则没变松（只认 x-probe:1 或 probe-/b#### 前缀）', () => {
    const s = fs.readFileSync('server/middleware/activityLog.ts', 'utf8');
    expect(s).toContain("req.headers['x-probe'] === '1'");
    expect(s).toContain('probe[-_]');
  });

  it('④ 真机：巡检自己的请求已被标 PROBE（端到端）', () => {
    const dir = 'server/data';
    const files = fs.readdirSync(dir).filter((x) => /^user_activity-[0-9]{8}\.jsonl$/.test(x)).sort();
    expect(files.length).toBeGreaterThan(0);
    const last = fs.readFileSync(`${dir}/${files[files.length - 1]}`, 'utf8').split(String.fromCharCode(10)).filter(Boolean).slice(-40);
    const anyProbe = last.some((l) => {
      try { return JSON.parse(l).probe === true; } catch { return false; }
    });
    expect(anyProbe, '最近 40 行里没有任何 probe:true —— 探针自报可能没生效').toBe(true);
  });
});
