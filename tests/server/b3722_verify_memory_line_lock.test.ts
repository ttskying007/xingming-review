/**
 * B3722 锁：**自证输出里要能看到内存**（但内存不许当判据）
 *
 * 依据 B3721：报告缓存按"50 条"限流 ≈ 2.6GB（堆上限 61%），而这种问题只有 OOM 才会暴露。
 * 口径与 `configWarnings` / `elevationSource` / `aiLlm` 一致：**只打印，不判失败**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const VERIFY = () => fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify_prod.mjs'), 'utf8');

describe('B3722 自证内存行', () => {
  it('锁1：打印 RSS / 宿主 / 堆（含百分比）', () => {
    const s = VERIFY();
    expect(s).toContain('health?.memory');
    expect(s).toContain('RSS ${memInfo.rssMb}MB');
    expect(s).toContain('totalMemMb');
    expect(s).toContain('heapUsedMb');
  });

  it('锁2：偏高时只提示，**不 record / 不 exit**', () => {
    const s = VERIFY();
    const block = s.slice(s.indexOf('const memInfo = health?.memory'), s.indexOf('// ② 跑的是当前代码'));
    expect(block).toContain('内存占用偏高');
    expect(block).not.toContain('record(');
    expect(block).not.toContain('process.exit');
    expect(block).not.toContain('ok: false');
  });

  it('锁3：阈值 60% 且两侧独立（RSS 或堆任一偏高都提示）', () => {
    const s = VERIFY();
    expect(s).toContain('pct >= 60');
    expect(s).toContain('heapPct >= 60');
  });
});
