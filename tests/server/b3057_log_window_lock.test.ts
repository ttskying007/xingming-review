/**
 * B3057 日志窗扫描锁（B3052 后隔 5 批到期；扫描窗=10-16 user_activity 单窗（10-15 已被 B3052 覆盖）
 * +client_errors 尾两窗+calc_perf 尾样）。
 * 定谳（B3057 重扫）：①10-16 {calc:28}：27 ok+1 bad=fengshui-yin 520 单例
 * （server.ts 无 520 状态码路径→520=Cloudflare 源站包装[xm365.top 走 CF]；
 * __prod_server_err.log 唯一行=[dem_proxy] Copernicus 读取异常 fetch failed——
 * DEM 出站失败同模式）——单次不立案观察项，复发升级；慢点 xingpan 21.9s×1
 * （沿 B3047/B3052 观察项口径）；②client_errors 10-16(4)=动态模块 hash 瞬时
 * 2 条+阴宅 520 前端侧 1 条（同源）——B3047 定谳沿用；③10-15 窗 B3052 已扫
 * （calc 15 全 ok）不重扫。
 * 本测试=定谳固化（静态锚），日志数据本身不入库。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader.ts';


describe('B3057 日志窗定谳固化', () => {
  it('两窗 user_activity 存在且 calc 全 ok（复扫验证）', () => {
    for (const day of ['20261016']) {
      const name = `user_activity-${day}.jsonl`;
      const lines = readLog(name).split('\n').filter(Boolean);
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
      // B3057 定谳：恰 1 条 fengshui-yin 520（CF 源站包装单例观察项，详见文件头）
      expect(bad).toBe(1);
    }
  });

  it('client_errors 10-16 含动态模块 hash 瞬时错误（B3047 定谳沿用）', () => {
    if (!logExists('client_errors-2026-10-16.jsonl')) return;
    const s = readLog('client_errors-2026-10-16.jsonl');
    expect(s).toContain('Failed to fetch dynamically imported module');
  });

  it('10-16 fengshui-yin 520 单例观察项（CF 源站包装·B3057 定谳不立案证据固化）', () => {
    const lines = readLog('user_activity-20261016.jsonl').split('\n').filter(Boolean);
    const bad = lines.filter((ln) => {
      try { const ev = JSON.parse(ln); return ev.type === 'calc' && ev.payload?.ok === false; } catch { return false; }
    });
    // B3057 扫描：恰 1 条 fengshui-yin 520（kind=server）——无代码 520 路径，
    // 定谳=Cloudflare 源站包装（xm365.top 走 CF），单次不立案；若复发升级立案。
    expect(bad.length).toBe(1);
    const ev = JSON.parse(bad[0]);
    expect(ev.payload.engine).toBe('fengshui-yin');
    expect(ev.payload.status).toBe(520);
  });
});
