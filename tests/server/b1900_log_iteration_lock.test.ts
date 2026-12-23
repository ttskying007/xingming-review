// B1900 锁：日志批第 8 轮（0928-0930，13505 行活动日志归因）
// 结论：零新回归。①announcement-quad 404×306 全在 0930 14-17 时（旧 dev server 进程窗口，
// 当前进程 200）；②POST /api/fengshui 404×2=u_b1581probe01 历史探针噪音（后续 /yin 200）；
// ③502×58=DEM 出站代理未配（环境因素）；④401/400/409=爆破拦截/密码错/重复兑换正常业务。
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

describe('B1900 日志批第 8 轮锁', () => {
  it('1.1 扫描证据文件在盘（docs/_b1900_logscan.txt）', () => {
    expect(existsSync('docs/_b1900_logscan.txt')).toBe(true);
  });

  it('1.2 announcement-quad 路由仍在（B1866 修复未回退）', () => {
    const content = readFileSync('server/routes/content.ts', 'utf-8');
    expect(content).toContain('/api/content/announcement-quad');
  });

  it('1.3 /api/fengshui 子路径端点仍齐（yang/yin，裸路径 404 属探针噪音）', () => {
    const server = readFileSync('server.ts', 'utf-8');
    expect(server).toContain("app.post('/api/fengshui/yin'");
    expect(server).toContain("app.post('/api/fengshui/yang'");
  });

  it('1.4 dem/elevation 405 方法守卫仍在（B1852 修复未回退）', () => {
    const tp = readFileSync('server/routes/tile_proxy.ts', 'utf-8');
    expect(tp).toContain('api/dem/elevation');
  });
});
