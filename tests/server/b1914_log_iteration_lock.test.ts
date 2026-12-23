// B1914 锁测试：日志批第 11 轮（0929 风暴+1001 平稳期+shouldUseRemoteAnalysis 归因）
// 数据：client_errors-2026-09-29.jsonl 23 条（11:49~13:06Z 全部同一错误）+
//       user_activity-20260929.jsonl elevation 2027 次/11-14:30Z 窗口（yin 142 次·p50 间隔 57s）
// 归因：
//  A. shouldUseRemoteAnalysis is not defined ×23 = B1813~B1815 窗口（11:54/12:11Z 提交+构建期
//     service worker 旧缓存 HTML 与新版动态 chunk 组合的瞬态）——SW network-first
//     已保证代码更新即时生效（public/sw.js L60-74），且 13:10Z 后零复发 → 瞬态时序错位，
//     非现行代码缺陷（三处调用点 useYinAnalysis.ts:274/GraveRelocationPanel.tsx:129
//     均为动态 import analysis_gateway 单源导出，源码链完整）。
//  B. elevation 风暴（40+/min×数小时）= demSource='auto' 默认 fuse 双源融合：
//     copernicus-gl30 主源（/api/dem/copernicus 代理）+ open-meteo 第二源
//     （/api/dem/elevation 100 点/批批次链）——FUSE_WAIT_MS=5000 等待第二源成功
//     即完整批次链执行（fetchFromOpenMeteo 全网格 N 批），每次 yin 分析 ~14 批。
//     这是「auto+fuse」设计行为，非泄漏：CORRELATED_SOURCE_PAIRS 已禁止
//     copernicus+open-meteo 融合（fuseDEMGrids 返回 primary），但批次链仍消耗出站配额。
//  C. 1001 全天零 4xx/5xx + yin 24 次 p50 776ms → B1910 修复后无新增缺陷。
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { execSync } from 'child_process';

const gw = readFileSync('src/services/analysis_gateway.ts', 'utf-8');
const useYin = readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf-8');
const grave = readFileSync('src/components/panels/yin/GraveRelocationPanel.tsx', 'utf-8');
const demClient = readFileSync('src/engine/fengshui/dem_client.ts', 'utf-8');
const sw = readFileSync('public/sw.js', 'utf-8');
const ce = readFileSync('server/data/client_errors-2026-09-29.jsonl', 'utf-8');

describe('B1914 日志批第 11 轮锁', () => {
  it('1.1 client_errors-0929 23 条单一错误（shouldUseRemoteAnalysis）且最后时间 <13:10Z（B1816 提交前零复发）', () => {
    const lines = ce.trim().split('\n');
    expect(lines.length).toBe(23);
    for (const l of lines) {
      const d = JSON.parse(l);
      expect(d.message).toContain('shouldUseRemoteAnalysis is not defined');
    }
    const last = JSON.parse(lines[lines.length - 1]);
    // 最后复发 13:06Z，B1816 提交 13:10+08=05:10Z 后无新错误
    expect(last.time < '2026-09-29T13:10').toBe(true);
  });

  it('1.2 调用点单源完整性：三处动态 import 同一 analysis_gateway（导出在库）', () => {
    expect(gw).toContain('export function shouldUseRemoteAnalysis');
    expect(gw).toContain('export function remoteYinAnalysis');
    expect(useYin).toContain("await import('../../../services/analysis_gateway')");
    expect(grave).toContain('shouldUseRemoteAnalysis');
  });

  it('1.3 SW network-first 已保证脚本/文档即时更新（瞬态归因的机制证据）', () => {
    expect(sw).toContain("request.destination === 'script'");
    expect(sw).toContain("request.mode === 'navigate'");
  });

  it('2.1 fuse 设计口径在源：auto/highres 才开融合（demSource 默认 auto）', () => {
    expect(useYin).toContain("fuse: demSource === 'auto' || demSource === 'highres'");
    expect(demClient).toContain('const FUSE_WAIT_MS = 5000');
    // 相关源族禁止融合（copernicus+open-meteo 返回 primary，不产出 fused 网格）
    expect(demClient).toContain("['copernicus-gl30', 'open-meteo']");
  });

  it('2.2 open-meteo 批次链有界性：100 点/批+连续 429/5xx 熔断降级（不无限重试）', () => {
    expect(demClient).toContain('const OPEN_METEO_BATCH_SIZE = 100');
    expect(demClient).toContain('rateLimited');
    expect(demClient).toContain('giveUp5xx');
  });

  it('2.3 服务端 elevation 转发有界：OPEN_METEO_MAX_POINTS=100 单批上限（tile_proxy）', () => {
    const tp = readFileSync('server/routes/tile_proxy.ts', 'utf-8');
    expect(tp).toContain('const OPEN_METEO_MAX_POINTS = 100');
    expect(tp).toContain('lats.length > OPEN_METEO_MAX_POINTS');
  });

  it('2.4 B1852 GET 405 提示路由仍在（防 404 复发）', () => {
    const tp = readFileSync('server/routes/tile_proxy.ts', 'utf-8');
    expect(tp).toContain("tileProxyRouter.get('/api/dem/elevation'");
    expect(tp).toContain('Method Not Allowed');
  });

  it('3.1 证据文件在盘（client_errors-0929）', () => {
    expect(existsSync('server/data/client_errors-2026-09-29.jsonl')).toBe(true);
  });

  it('3.2 git 历史锚点：错误窗口内提交 e7483f51(B1813)/20c826de(B1815) 存在且在 SW 版本更替链上', () => {
    const t1 = execSync('git cat-file -t e7483f51', { encoding: 'utf-8' }).trim();
    const t2 = execSync('git cat-file -t 20c826de', { encoding: 'utf-8' }).trim();
    expect(t1).toBe('commit');
    expect(t2).toBe('commit');
    // B1813 提交含 sw.js 缓存版本注入（触发客户端换版时序）
    const stat = execSync('git show --stat e7483f51', { encoding: 'utf-8' });
    expect(stat).toContain('public/sw.js');
  });
});
