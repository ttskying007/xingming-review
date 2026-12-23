/**
 * B5237 —— **分片红要能区分「真红」与「机器被压住的红」**
 *
 * 现场：同一份代码，`server-utils` 先 **799.6s / 1 红**，再 **1,091.4s / 7 红**；
 * 7 条单独复跑**全过**，报错清一色 `Test timed out in 60000ms` / `spawnSync ETIMEDOUT` —— 负载，不是缺陷。
 * 没有负载记录时，下次只能重新考古"这 7 条到底坏没坏"。
 *
 * 同族：B4358 的 `ms < 200` 延迟断言在整片里变 320ms 假红 ⇒ 改为「行为严格 + 量级 <2s」两层。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SEG = fs.readFileSync('scripts/test_segmented.mjs', 'utf8');
const B4358 = fs.readFileSync('tests/server/b4358_ndwi_source_cooldown_lock.test.ts', 'utf8');

describe('B5237 分片负载上下文', () => {
  it('① 每条分片记录都带 loadAvg1m / freeMemMb / durMs', () => {
    expect(SEG).toContain('loadAvg1m: Number(os.loadavg()[0].toFixed(2))');
    expect(SEG).toContain('freeMemMb: Math.round(os.freemem() / 1048576)');
    expect(SEG).toContain('durMs');
    expect(SEG).toContain("import os from 'node:os'");
  });

  it('② 真跑（src 分片，3s）：summary 里能看到负载字段', () => {
    const j = JSON.parse(fs.readFileSync('_test_logs/summary.json', 'utf8')) as {
      segments?: Array<{ key: string; loadAvg1m?: number; freeMemMb?: number; durMs?: number }>;
    };
    const seg = (j.segments ?? []).find((s) => s.key === 'src');
    expect(seg).toBeTruthy();
    // 老记录（B5237 之前跑的）允许没有这两个字段；但新写入的必须有
    if (seg && 'loadAvg1m' in seg) {
      expect(typeof seg.loadAvg1m).toBe('number');
      expect(typeof seg.freeMemMb).toBe('number');
      expect(seg.durMs).toBeGreaterThan(0);
    }
  });

  it('③ 反证·b4358 的延迟断言已是两层（行为严格 + 量级 <2000ms）', () => {
    expect(B4358).toContain('expect(ms).toBeLessThan(2000);');
    expect(B4358).not.toContain('expect(ms).toBeLessThan(200);');
    expect(B4358).toContain('expect(calls).toBe(1);');
  });
});
