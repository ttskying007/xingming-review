import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * B4987 —— **`calc` 报表里两行挨着的数字，口径不同**
 *
 * 现场：`--days 3` 输出
 * ```
 * fengshui-yin  n=5  p50 3103ms
 * yin           n=4  p50 9642ms
 * ```
 * 我差点读成"同一个东西两次测/服务端算 9.6 秒"。实则：
 * - `fengshui-yin` ← `analysis_gateway.endpointToEngine(url)` ⇒ **只有 HTTP 往返**；
 * - `yin` ← `useYinAnalysis.runPass()` 的 `markCalcStart('yin')` ⇒ **整条客户端流程**
 *   （DEM 取数 + OSM 三件套预取 + POST；B4223 实测预取可占 99%）。
 *
 * ⇒ 报表必须给每个引擎标口径（与 B4985 的 `sameRun` 同一条纪律）。
 */

const SRC = 'scripts/activity_summary.mjs';

describe('B4987 calc 报表标口径', () => {
  it('① 两个"同名不同义"的引擎都有口径说明', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/'fengshui-yin': 'HTTP 往返'/);
    expect(s).toMatch(/yin: '整条客户端流程/);
  });

  it('② 口径表覆盖"会一起出现"的全部引擎', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    for (const k of ['fengshui-yang', 'store-layout', 'xingpan', 'fengshui-yin-correct']) {
      expect(s.includes(`'${k}'`) || s.includes(`${k}:`), `${k} 没登记口径`).toBe(true);
    }
  });

  it('③ 未登记引擎也带「口径=未登记」（固定 LOG_DIR，不依赖今天日志）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calcscope-'));
    try {
      const d = new Date();
      const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      fs.writeFileSync(path.join(dir, `user_activity-${ymd}.jsonl`),
        JSON.stringify({ type: 'calc', payload: { engine: 'b4987-fixture', ms: 1234 } }) + '\n');
      const out = execFileSync(process.execPath, ['scripts/activity_summary.mjs', '--days', '1'], {
        encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: { ...process.env, LOG_DIR: dir },
      });
      expect(out).toContain('b4987-fixture');
      expect(out).toMatch(/b4987-fixture[^\n]*口径=未登记/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('④ **反证**：`fengshui-yin` 与 `yin` 的口径**不相同**（否则标注无意义）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const a = s.match(/'fengshui-yin': '([^']+)'/)?.[1];
    const b = s.match(/\n\s+yin: '([^']+)'/)?.[1];
    expect(a).toBeTruthy();
    expect(b).toBeTruthy();
    expect(a).not.toBe(b);
  });


  /**
   * **B5192 —— 未登记口径的引擎必须显式标「未登记」，不能直接不标。**
   *
   * 现场：一次探针把 `engine: 'b5177-verify'` 写进日志（自报身份的临时引擎名），
   * 该行没有 SCOPE 条目 ⇒ 报表这一行没有「口径=」⇒ 本文件 ③ 变红（**判据是对的**）。
   */
  it('④ 未登记引擎也要显示「口径=未登记…」（不许空着）', () => {
    const s = fs.readFileSync('scripts/activity_summary.mjs', 'utf8');
    expect(s).toContain('口径=${SCOPE[eng] ??');
    expect(s).toContain('未登记');
  });
});
