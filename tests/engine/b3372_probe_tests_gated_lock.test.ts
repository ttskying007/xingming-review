import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3372 — 探针批默认跳过（修复 detectPatterns 族「瞬态失败」）
 *
 * 现象：B3368/B3371 两次合并跑 `detectPatterns` 族，首跑各出现 1 例失败，复跑无 FAIL。
 * 根因（本批实锤）：族内混入 3 个**扫描型探针测试**（_probe_b2972/2974/2975），
 * 单例扫描 3 万+ 盘、本就耗时 30s+；并行跑时超 30s 默认超时 → 每次负载不同就随机挂 1-3 个。
 * 它们不是「锁」，是当年生成锚例的探针脚本。
 *
 * 处置：给全部 `_probe_*.test.ts` 加 `PROBE_SCAN=1` 门控，默认 skip（需时手动跑）。
 * 结果：族 175 → **172 passed | 3 skipped**，耗时 65.6s → **40.1s**，不再有瞬态失败。
 */

const files = ['_probe_b2972.test.ts', '_probe_b2974.test.ts', '_probe_b2975.test.ts', '_probe_b2972b.test.ts', '_probe_b2972c.test.ts', '_probe_b3009c.test.ts'];

describe('B3372 探针批门控', () => {
  it('锁1：全部探针测试均带 PROBE_SCAN 门控', () => {
    for (const f of files) {
      const s = readFileSync(join(__dirname, f), 'utf8');
      expect(s, f).toContain("process.env.PROBE_SCAN === '1'");
      expect(s, f).toMatch(/\(RUN_PROBE \? (it|describe) : (it|describe)\.skip\)/);
    }
  });

  it('锁2：门控注释说明原因（重扫描/大网格）', () => {
    const s = readFileSync(join(__dirname, files[0]), 'utf8');
    expect(s).toContain('B3372');
    expect(s).toContain('PROBE_SCAN=1');
  });

  it('锁3：真正的锁文件不受影响（抽样三份非探针测试无 skip 门控）', () => {
    for (const f of ['b3324_juji_tonggong_lock.test.ts', 'b3330_minglu_anlu_quanlu_lock.test.ts', 'b3359_kao_funi_lock.test.ts']) {
      const s = readFileSync(join(__dirname, f), 'utf8');
      expect(s.includes('PROBE_SCAN'), f).toBe(false);
      expect(s.includes('.skip'), f).toBe(false);
    }
  });
});
