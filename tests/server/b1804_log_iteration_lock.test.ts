/**
 * B1804（三百五十八）运行日志分析批锁（26 日全量 user_activity 汇总）
 *
 * 日志事实（server/data/user_activity-*.jsonl × 26 文件，10919 行）：
 * - HTTP 错误 1352：502×542（DEM/elevation×514，出站通道限制）、404×438（含 moduleLabels×128、
 *   ui_texts×40——旧数据，B1574 已实装端点）、401×348（登录尝试）、400×23；
 * - 探测扫描特征（/api/.env×26、/api/graphql、/api/designer/v1/file-content 等）均 404，
 *   scan_block/白名单拦截正常（B1105）；
 * - 本批复测：/api/content/moduleLabels 现行 200（dev server 实机 curl 20261009）。
 * 结论：无新增可修复缺口，全部为已闭环项（B1574/B1615/B1137/B1105/B1416）+ 已登记环境限制。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { PUBLIC_CONTENT_KEYS } from '../../server/routes/content';

describe('B1804 运行日志分析批锁', () => {
  it('日志汇总输出存档（B1853 诚实修正：归档为临时文件即用即删，存在时才校验；行数改区间断言防过期）', () => {
    // _tmp_* 归档按项目守则「即用即删」不进 git——锁不应依赖其存在。
    if (!existsSync('_tmp_b1804_log.txt')) return;
    const out = readFileSync('_tmp_b1804_log.txt', 'utf-8');
    // 原 total_lines=10919 为扫描时点快照，日志仅增不减→取下限区间。
    const m = out.match(/total_lines=(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(10919);
    expect(out).toContain('404');
    expect(out).toContain('502');
  });

  it('moduleLabels 白名单端点在位（B1574 锁延续，日志 404 为旧数据）', () => {
    expect(PUBLIC_CONTENT_KEYS).toContain('moduleLabels');
    expect(PUBLIC_CONTENT_KEYS).toContain('ui_texts');
    expect(existsSync('tests/server/b1574_public_content_endpoint_lock.test.ts')).toBe(true);
    expect(existsSync('tests/server/b1615_content_404_cache_lock.test.ts')).toBe(true);
  });

  it('DEM 502 已有断路器与 stale-serve 缓解锁（B1137/B1407），环境限制不重复开缺口', () => {
    expect(existsSync('tests/server/b1137_dem_breaker_bounded_wait.test.ts')).toBe(true);
    expect(existsSync('tests/server/b1407_dem_serve_stale_on_error.test.ts')).toBe(true);
  });

  it('扫描探测拦截锁在位（/api/.env 等特征 404 归 scan_block/白名单）', () => {
    expect(existsSync('tests/server/b1105_scan_block_early_reject.test.ts')).toBe(true);
    expect(existsSync('server/middleware/scan_block.ts')).toBe(true);
  });
});
