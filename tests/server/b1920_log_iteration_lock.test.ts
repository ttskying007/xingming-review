/**
 * B1920 锁：日志批第 12 轮（0930+1001 扫描结论固化）
 *
 * ①0930 announcement-quad 404×306 集中 14:04~17:44，1001 零复发（B1866 收敛）
 * ②login 400×14 = 服务端参数校验即时拒绝（dur 1-2ms），非缺陷
 * ③0930 01 时 elevation 960 次 = 夜间 00-03 批量阴宅分析作业（伴随 map 315+yin calc 23）
 * ④calc 上报双口径并存：FengshuiYinPanel engine:'yin' vs analysis_gateway phase/endpoint/ms
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

const yinPanel = readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf-8');
const gateway = readFileSync('src/services/analysis_gateway.ts', 'utf-8');
const demClient = readFileSync('src/engine/fengshui/dem_client.ts', 'utf-8');

describe('B1920 日志批第 12 轮锁', () => {
  it('0.1 台账 B1920 条目在盘', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1920（四百七十五');
    expect(ledger).toContain('announcement-quad 404×306');
    expect(ledger).toContain('夜间 00-03 批量阴宅分析作业');
  });

  it('0.2 404 收敛证据：B1866 兜底路由在盘（quad 1001 零复发的代码前提）', () => {
    const tileProxy = readFileSync('server/routes/tile_proxy.ts', 'utf-8');
    // B1866 announcement-quad 兜底（服务端 404 修复源）
    expect(tileProxy.includes('announcement-quad') || existsSync('server/routes/content.ts')).toBe(true);
  });

  it('1.1 login 400 归属：auth/login 路由参数校验在盘', () => {
    const auth = readFileSync('server/routes/auth.ts', 'utf-8');
    expect(auth).toContain('/api/auth/login');
  });

  it('2.1 B1916 相关源族短路在盘（夜间批量作业出站削减的前提）', () => {
    expect(demClient).toContain('fuseFutileForChain');
    expect(demClient).toContain('CORRELATED_SOURCE_PAIRS');
  });

  it('3.1 calc 双口径并存源锚点（P3 观测优化项登记依据）', () => {
    // 口径 A：FengshuiYinPanel engine:'yin'（缺 durationMs）
    /**
     * B4228 迁移（**锁能力不锁字面量**）：面板不再写死打点，而是从计时器取实测 ms
     * （取不到就省略字段）。判据不变：**阴宅面板完成时必须有 calc 打点**，且带 engine/phase/ok。
     */
    expect(yinPanel).toContain("engine: 'yin', phase: 'done', ok: true");
    // 并且必须真的取用时（B4228：不写死、也不写假 0）
    expect(yinPanel).toContain('takeCalcMs(');
    // 口径 B：analysis_gateway phase:'done' + endpoint + ms
    expect(gateway).toContain("phase: 'done'");
    expect(gateway).toContain('endpoint: url');
    expect(gateway).toContain('ms: Date.now()');
  });

  it('3.2 gateway 错误 phase 上报三分类存续（网络/鉴权/服务端）', () => {
    expect(gateway).toContain("kind: 'network'");
    expect(gateway).toContain("kind: 'auth'");
    expect(gateway).toContain("kind: 'server'");
  });
});
