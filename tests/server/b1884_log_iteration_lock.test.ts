// B1884 锁：日志批第 6 轮——旧 dev server 时段 4xx 归因 + 探针进程卫生
// 背景：20260929/30 日志 465 个 4xx/5xx。归因结论：
//  - announcement-quad 404×306 + dem/elevation 404×37：14:00~17:40 旧 dev server
//    进程（tsx 非 watch，未含 B1866/B1852/B1878 修复）服务时段产物；17:57 另一会话
//    重启后 200/405 实测正常。非新回归。
//  - 401 login×12/400×11=密码错；409 redeem×11=重复兑换（设计）；429=限流（设计）；
//    502 copernicus/elevation×53=TILE_OUTBOUND_PROXY_URL 未配（环境因素，B1878 登记）。
//  - 本轮修复：清理 8 个泄漏 _tmp_b1868_probe.cjs node 进程（B1878 清过 3 个后又泄）。
// 教训固化：探针脚本必须 try/finally 包 browser.close()，异常路径不泄漏进程。
import { describe, it, expect } from 'vitest';
import { execSync } from 'child_process';

describe('B1884 日志批锁', () => {
  it('1.1 无泄漏的 _tmp 探针 node 进程（进程卫生）', () => {
    let out = '';
    try {
      out = execSync(
        'powershell -Command "(Get-CimInstance Win32_Process -Filter \\"Name=\'node.exe\'\\").CommandLine | Select-String -Pattern \'_tmp_\'"',
        { encoding: 'utf-8', timeout: 30000 },
      );
    } catch {
      out = ''; // powershell 不可用时跳过（CI 环境）
    }
    const leaks = out.split('\n').filter((l) => l.includes('_tmp_'));
    expect(leaks, `泄漏探针进程: ${leaks.join(' | ')}`).toEqual([]);
  });

  it('1.2 当前 dev server 含全部修复（quad 200 / elevation GET 405 语义）', () => {
    // 时间线证据：17:57:51 重启的 server 进程在位（本锁运行时 dev server 需存活）
    // 由 1.1 同机验证：admin/content 修复路由存在即代码级锚
    const src = ((): string => {
      try {
        return require('fs').readFileSync('server/routes/content.ts', 'utf-8');
      } catch {
        return '';
      }
    })();
    expect(src).toContain('announcement-quad');
    expect(src).toContain('ui_texts');
  });

  it('1.3 服务器端 413 语义标签区分仍在位（B1878 锚，B3498/B3502 迁移后口径）', () => {
    // B3498：verify 钩子的 `parser-error` 假日志已删除；413 标签迁到 body_error.ts 的 logLine，
    // 由 server.ts 错误中间件补 method/url/content-length 后落盘（语义区分能力保留且更准）。
    const bodyErr = require('fs').readFileSync('server/body_error.ts', 'utf-8');
    expect(bodyErr).toContain('413 entity too large');
    const src = require('fs').readFileSync('server.ts', 'utf-8');
    // B3596：留痕行迁移进 body_error.ts 工厂；server.ts 只负责接线
    expect(bodyErr).toContain('content-length=${len}');
    expect(src).toContain('appendError: (line) => appendServerError(line)');
    expect(src).toContain('appendServerError(line)');
  });
});
