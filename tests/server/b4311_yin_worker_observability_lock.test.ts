/**
 * B4311 —— B4310 的观测面：`yinWorkerStats()` 必须有读者
 *
 * 背景：B4310 把阴宅分析搬进 worker，但统计函数**当时没有任何消费者**（B3813 口径的"没人看的字段"）。
 * 后果：worker 悄悄没生效（dist 缺产物 / 超时率 100% / 每次崩溃回退主线程）时，外部只看到
 * "功能正常、只是有点慢"，**无从分辨**。
 *
 * 本批：`/api/health.yinWorker` + `smoke_prod` 契约字段 + `patrol:health` 三态判据。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { classifyYinWorker } from '../../scripts/lib/ephemeris_cache_rules.mjs';
import fs from 'node:fs';

const SERVER = fs.readFileSync('server.ts', 'utf8');
const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

describe('B4311 阴宅 worker 观测面', () => {
  it('① /api/health 暴露 yinWorker，且读取包了 try（health 不许因此 500）', () => {
    expect(SERVER).toContain('yinWorker: yinWorkerHealth()');
    expect(SERVER).toContain('function yinWorkerHealth()');
    expect(SERVER).toMatch(/function yinWorkerHealth\(\)[\s\S]{0,400}try \{/);
  });

  it('② smoke_prod 的 health 契约包含 yinWorker（缺了巡检就静默失去判据）', () => {
    expect(SMOKE).toContain("'yinWorker',");
  });

  it('③ 巡检判据三态：不稳定 ⇒ WARN；未处理过 ⇒ NA；正常 ⇒ ok', () => {
    const ok = classifyYinWorker({ enabled: true, jobs: 5, ok: 5, failed: 0, timeouts: 0, crashes: 0 });
    expect(ok.level).toBe('ok');
    const idle = classifyYinWorker({ enabled: true, jobs: 0 });
    expect(idle.level).toBe('na');
    expect(idle.code).toBe('yin_worker_idle');
    expect(classifyYinWorker(null).level).toBe('na');
    // 反证：崩溃/超时必须 WARN
    expect(classifyYinWorker({ jobs: 5, ok: 4, failed: 1, crashes: 1 }).level).toBe('warn');
    expect(classifyYinWorker({ jobs: 5, ok: 5, timeouts: 1 }).level).toBe('warn');
    // 反证：回退率 > 50% 也必须 WARN（"等于没搬"）
    expect(classifyYinWorker({ jobs: 10, ok: 4, failed: 6 }).level).toBe('warn');
  });

  it('④ 巡检真的接上了该判据（能力，不锁位置）', () => {
    expect(PATROL).toContain('classifyYinWorker');
    expect(PATROL).toContain('h.yinWorker');
  });

  it('⑤ 端到端：生产 /api/health 的 yinWorker 字段存在且字段齐全', () => {
    let h: any = null;
    try {
      const out = execFileSync(process.execPath, ['-e', `
        fetch('http://127.0.0.1:3000/api/health',{signal:AbortSignal.timeout(6000)})
          .then(r=>r.json()).then(j=>console.log(JSON.stringify(j.yinWorker)))
          .catch(()=>console.log('null'));
      `], { encoding: 'utf8' });
      h = JSON.parse(out.trim() || 'null');
    } catch { h = null; }
    if (!h) return;   // 无生产实例时跳过（不假装绿）
    for (const k of ['enabled', 'jobs', 'ok', 'failed', 'timeouts', 'crashes', 'pending', 'alive']) {
      expect(h, `缺字段 ${k}`).toHaveProperty(k);
    }
  });
});
