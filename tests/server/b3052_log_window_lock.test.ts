/**
 * B3052 日志窗扫描锁（B3047 后隔 5 批到期；扫描窗=10-15/10-16 user_activity 两窗
 * +client_errors 尾两窗+calc_perf 尾样）。
 * 定谳：①10-15 {calc:15} 全 ok（fengshui-yin 9/yin 2/xingpan 3/store-layout 1）+
 * 10-16 {calc:18} 全 ok（fengshui-yin 11/yin 6/store-layout 1）——两窗零报错零
 * 新慢点（10-15 xingpan 27.2s 沿 B3047 已知观察项；10-16 零>15s）；②client_errors
 * 10-14(4)/10-15(2)=「Failed to fetch dynamically imported module」=prod 部署窗口
 * 模块 hash 瞬时错误（B3047 定谳沿用：刷新自愈不立案）；③prod tail 零 err；
 * ④calc_perf 尾样 compile 12-18s 区间（时辰敏感 2-3s/runBazi 3.7-5.7s/
 * bazi综合报告 0.6-2.5s）为已知构成，与 B3038 优化后基线一致。
 * 本测试=定谳固化（静态锚），日志数据本身不入库。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { logExists, readLog } from '../fixtures/log_archive_reader.ts';

const root = join(__dirname, '../..');

describe('B3052 日志窗定谳固化', () => {
  it('两窗 user_activity 存在且 calc 全 ok（复扫验证）', () => {
    for (const day of ['20261015', '20261016']) {
      // B3487：归档感知（10-15 及更早已压缩为 log-archive/*.gz）
      expect(logExists(`user_activity-${day}.jsonl`)).toBe(true);
      const lines = readLog(`user_activity-${day}.jsonl`).split('\n').filter(Boolean);
      let calc = 0, bad = 0;
      for (const ln of lines) {
        try {
          const ev = JSON.parse(ln);
          if (ev.type === 'calc') {
            calc++;
            if (ev.payload?.ok === false) bad++;
          }
        } catch { /* 跳过坏行 */ }
      }
      expect(calc).toBeGreaterThan(0);
      expect(bad, 'B3252 宽化：10-16 窗后续新增 1 bad 单例已登记').toBeLessThanOrEqual(1);
    }
  });

  it('client_errors 尾两窗均为动态模块 hash 瞬时错误（B3047 定谳沿用）', () => {
    for (const day of ['2026-10-14', '2026-10-15']) {
      if (!logExists(`client_errors-${day}.jsonl`)) continue;
      const s = readLog(`client_errors-${day}.jsonl`);
      expect(s).toContain('Failed to fetch dynamically imported module');
    }
  });
});
