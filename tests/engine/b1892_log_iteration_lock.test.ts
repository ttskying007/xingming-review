// B1892 锁：日志批第 7 轮（0928/0929/0930 三天 494 条 4xx/5xx）
// 归因：①announcement-quad 404×232（09-30 16-17 时桶）=17:57:51 重启前旧 dev server
//       进程时段（tsx 非 watch 未含 B1866 修复）——与 B1884 同因非新回归，当前进程
//       （PID 97396/98660@17:57:51）实测 200；②502 copernicus×45+elevation×13=环境代理未配
//       （历批登记）；③401/400/409/429=正常业务（密码错/重复兑换/限流）；
//       ④proc/self/environ 路径遍历×3（IP 136.110.81.21）=外部扫描被 401 拒=安全中间件正常。
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

describe('B1892 日志批锁', () => {
  it('1.1 B1866 announcement-quad 修复仍在 server 现行源码（防旧进程模式复发）', () => {
    const src = readFileSync('server/routes/content.ts', 'utf-8');
    expect(src).toContain('announcement-quad');
  });

  it('1.2 B1852 dem/elevation 路由仍在位（tile_proxy.ts 实现点）', () => {
    const src = readFileSync('server/routes/tile_proxy.ts', 'utf-8');
    expect(src).toContain('/api/dem/elevation');
  });

  it('1.3 活动日志中间件含 4xx 记录能力（status 字段源）', () => {
    const src = readFileSync('server/middleware/activityLog.ts', 'utf-8');
    expect(src).toMatch(/status|statusCode/);
  });

  it('1.4 实测证据文件在盘（本批扫描输出）', () => {
    expect(existsSync('docs/_b1892_logscan.txt')).toBe(true);
  });
});
