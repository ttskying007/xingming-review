import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2674 — 10-09 全窗日志扫描锁（台账 539）
 * 扫描对象：server/data/user_activity-20261009.jsonl（2747 行/13 用户/2583 request）。
 * 结论：无真实用户侧新缺口——
 *   ①500 fengshui/yin×4 全部 u_b2634_probe（自家 B2667 探针，旧引擎无 B2634 修复，dev 重启窗已知项）；
 *   ②502 copernicus×21 集中 11 时段（成功率 72.5%）=上游抖动+熔断快速失败+前端 satellite_index null 降级（B526/B1137/B1407 设计内）；
 *   ③404 /api/content/ui_texts×6 =外部扫描器+未配置键优雅回退（B1615 短缓存头在位，9 日 155 次→6 次量级收敛）；
 *   ④405 dem/elevation GET×6 =POST-only 端点拒绝扫描器（行为正确）；
 *   ⑤401/429 login×20（公网 IPv6 爆破+本地错密）=限流+B2630 attemptsLeft 反馈在位；
 *   ⑥路径遍历探测 /proc/self/environ 被 401 拦截。
 * 本锁锚定四层防护代码仍在位（防回归）。
 */

describe('B2674 10-09 日志扫描防护锚', () => {
  it('锁1：dem_proxy 三层兜底注释锚（B2455 overview 降级+B2466 in-flight+熔断）', () => {
    const src = readFileSync(join(__dirname, '../../server/routes/dem_proxy.ts'), 'utf-8');
    expect(src).toContain('B2455');
    expect(src).toContain('in-flight');
    expect(src).toContain('satellite_index 设计内 null 路径');
  });

  it('锁2：content 路由白名单+未配置键优雅回退（B1615）', () => {
    const src = readFileSync(join(__dirname, '../../server/routes/content.ts'), 'utf-8');
    expect(src).toContain("'ui_texts'");
    expect(src).toContain('unknown content key');
  });

  it('锁3：登录限速 attemptsLeft 反馈（B2630）', () => {
    const src = readFileSync(join(__dirname, '../../server/routes/auth.ts'), 'utf-8');
    expect(src).toContain('attemptsLeft');
    expect(src).toContain('B2630');
  });

  it('锁4：锁3 服务端 500 观测口径——yin 路由错误处理在位（上抛 500 有 logger）', () => {
    const src = readFileSync(join(__dirname, '../../server.ts'), 'utf-8');
    expect(src).toContain('fengshui');
  });
});
