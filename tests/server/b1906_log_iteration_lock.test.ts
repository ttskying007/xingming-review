// B1906 锁：日志批第 9 轮（0928-0930，13548 行活动日志 + client_errors-0929 23 行归因）
// 结论：零新回归。①AQ 404×306=B1866 提交窗前旧进程残留（0930 14:04-17:44，当前实测 200）；
// ②dem 502×58=出站代理未配（环境因素持续）；③dem/elevation GET 404×37=0929 旧进程（B1852 405
// 守卫已在，0930 零复现）；④ui_texts 404×5=B1672 既登记兜底；⑤license/status 404×2=本机
// 匿名 GET 全源无调用方（外部扫描痕迹）；⑥auth 401/400/409/429=正常拦截；⑦shouldUseRemoteAnalysis
// ×23 同毫秒=B1826 提交前 12h 热重载瞬态（git show 逐字节核验导入/导出匹配，0930 零复现）。
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

describe('B1906 日志批第 9 轮锁', () => {
  it('1.1 扫描证据文件在盘（_tmp_b1906_final.txt 摘要已归档台账）', () => {
    expect(existsSync('docs/_b1906_logscan.txt')).toBe(true);
  });

  it('1.2 announcement-quad 与 ui_texts 白名单仍在（B1866/B1574 未回退）', () => {
    const content = readFileSync('server/routes/content.ts', 'utf-8');
    expect(content).toContain('/api/content/announcement-quad');
    expect(content).toContain('ui_texts');
  });

  it('1.3 /api/fengshui 子路径端点仍齐（yang/yin，裸路径 404 属预期）', () => {
    const server = readFileSync('server.ts', 'utf-8');
    expect(server).toContain("app.post('/api/fengshui/yin'");
    expect(server).toContain("app.post('/api/fengshui/yang'");
  });

  it('1.4 dem/elevation 405 方法守卫仍在（B1852 修复未回退）', () => {
    const tp = readFileSync('server/routes/tile_proxy.ts', 'utf-8');
    expect(tp).toContain("tileProxyRouter.get('/api/dem/elevation'");
    expect(tp).toContain("tileProxyRouter.post('/api/dem/elevation'");
  });

  it('1.5 analysis_gateway 导出完整（shouldUseRemoteAnalysis/remoteYinAnalysis 未回退）', () => {
    const gw = readFileSync('src/services/analysis_gateway.ts', 'utf-8');
    expect(gw).toContain('export function shouldUseRemoteAnalysis');
    expect(gw).toContain('export function remoteYinAnalysis');
    const hook = readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf-8');
    expect(hook).toContain("await import('../../../services/analysis_gateway')");
  });
});
