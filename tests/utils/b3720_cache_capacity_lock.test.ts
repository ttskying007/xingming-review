/**
 * B3720 锁：**缓存条目上限要按"每条多大"定**（500 条 × 11.75M 字符 = 撞配额）
 *
 * 实测（`scripts/probe_b3720_cache_quota.mjs`）：
 *   - 一份完整报告缓存条目 **11,750,097 字符**（periodReading 4.4M + lifecycleReport 3.5M 是大头）
 *   - 写入后配额用量 +4.1MB，Chromium 配额 **1,229.7MB**
 *   - 500 条 → 约 **2,068MB**（配额的 1.7 倍）→ 约 300 条就撞配额，而 `set()` 失败是**静默 catch**
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = () => fs.readFileSync(path.join(process.cwd(), 'src', 'utils', 'cache_service.ts'), 'utf8');

/** 实测值（探针输出，改这些数字必须先重跑探针） */
const MEASURED_ENTRY_BYTES = 4.1 * 1024 * 1024;   // 单条配额占用
const MEASURED_QUOTA_BYTES = 1229.7 * 1024 * 1024; // 本机 Chromium 配额

describe('B3720 报告缓存容量', () => {
  it('锁1：条目上限 × 单条占用 **不超过配额 25%**', () => {
    const m = /private static readonly MAX_ENTRIES = (\d+);/.exec(SRC());
    expect(m).toBeTruthy();
    const max = Number(m![1]);
    const worst = max * MEASURED_ENTRY_BYTES;
    expect(worst).toBeLessThan(MEASURED_QUOTA_BYTES * 0.25);
  });

  it('锁2：注释里写明"为什么是这个数"（含实测字符数与配额）', () => {
    const s = SRC();
    expect(s).toContain('11,750,097');
    expect(s).toContain('1,229.7MB');
    expect(s).toContain('静默 catch');
  });

  it('锁3：淘汰仍是"最旧 10% 优先"，且失败不阻断写入', () => {
    const s = SRC();
    expect(s).toContain('MAX_ENTRIES * 0.1');
    expect(s).toMatch(/catch \{ \/\* 配额检查失败仍尝试写入 \*\/ \}/);
  });
});
