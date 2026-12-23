/**
 * B5107 —— 公网 521：**把排除项与处置步骤写进输出**，而不是留给下一个人重做
 *
 * 2026-11-26 实测（连续多轮 `verify:prod` 5/6）：
 * - 本地 `127.0.0.1` / `[::1]` / `localhost` 全 **200**；
 * - 双栈监听正常，cloudflared 到 `[::1]:3000` 有 **ESTABLISHED** 连接，服务 **Running**；
 * - 公网 `GET https://xm365.top/api/health` → **521**，`CF-RAY: …-AMS`（后一次 `…-ORD`）
 *   ⇒ 请求从**境外边缘**进来 ⇒ 本机出网在走代理/TUN；
 * - `Restart-Service Cloudflared` ⇒ **拒绝访问（需管理员）**。
 *
 * ⇒ 521 是**隧道会话侧**。但每次跑到这条红的人都要重新做一遍上面的排除 —— 本批把结论写进输出。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { publicFailureHint, popFromCfRay } from '../../scripts/lib/public_failure_hint.mjs';

describe('B5107 公网 521 处置提示', () => {
  it('① Cloudflare 源站族（520–524）⇒ 给出三条处置步骤，并点明"不是应用返回的"', () => {
    for (const code of [520, 521, 522, 523, 524]) {
      const h = publicFailureHint({ status: code });
      expect(h, `status ${code}`).toContain('Cloudflare「源站不可达」');
      expect(h).toContain('不是应用返回的');
      expect(h).toContain('Restart-Service Cloudflared');
      expect(h).toContain('connector');
      expect(h).toContain('cloudflared tunnel info');
      // B5111：不再让人去查 WARP（那条猜测已被对照实验否掉）
      expect(h).not.toContain('Stop-Service CloudflareWARP');
    }
  });

  it('② 反证·非源站族不误导：404/500 只说"先看响应体"', () => {
    for (const code of [404, 500, 502]) {
      const h = publicFailureHint({ status: code });
      expect(h, `status ${code}`).toContain('不属于');
      expect(h).not.toContain('Restart-Service Cloudflared');
    }
  });

  it('③ 本地已健康时补一行"已排除代码侧"；有 POP 时补一行出网判断', () => {
    const h = publicFailureHint({ status: 521, localHealthy: true, pop: 'AMS' });
    expect(h).toContain('已排除代码侧');
    expect(h).toContain('CF-RAY POP = AMS');
    // B5111：POP 只说明“从哪进”，不许拿它当隧道坏了的证据
    expect(h).toContain('这本身不说明隧道有问题');
    // 反证：不给 localHealthy 时不该出现这句
    expect(publicFailureHint({ status: 521 })).not.toContain('已排除代码侧');
  });

  it('③b（B5111）对照探测两态：通 ⇒ 点明问题在隧道侧；不通 ⇒ 先修出网', () => {
    const ok = publicFailureHint({ status: 521, controlOk: true });
    expect(ok).toContain('出网对 Cloudflare 是通的');
    expect(ok).toContain('隧道/源站一侧');
    const bad = publicFailureHint({ status: 521, controlOk: false });
    expect(bad).toContain('先修出网/代理');
    // 不给对照结果时不乱猜
    const unknown = publicFailureHint({ status: 521 });
    expect(unknown).not.toContain('出网对 Cloudflare 是通的');
    expect(unknown).not.toContain('先修出网/代理');
  });

  it('④ `popFromCfRay`：取三字母 POP；空/异常返回 null', () => {
    expect(popFromCfRay('a6081a512ea14b63-AMS')).toBe('AMS');
    expect(popFromCfRay('  x-ORD ')).toBe('ORD');
    expect(popFromCfRay(null)).toBeNull();
    expect(popFromCfRay(undefined)).toBeNull();
    expect(popFromCfRay('no-suffix')).toBeNull();
  });

  it('⑤ 接线：`verify_prod` 在公网判据失败时**真的打印**它，且把 cf-ray 传进去', () => {
    const src = fs.readFileSync('scripts/verify_prod.mjs', 'utf8');
    expect(src).toContain("from './lib/public_failure_hint.mjs'");
    expect(src).toContain("r.headers.get('cf-ray')");
    // B5111：多了对照探测结果，所以断言前缀而不是整行
    expect(src).toContain('publicFailureHint({ status: lastStatus, localHealthy: true, pop: lastPop, controlOk })');
    expect(src).toContain("fetch('https://www.cloudflare.com/cdn-cgi/trace'");
    // 只在失败时打（成功路径不刷屏）
    expect(src).toMatch(/if \(!ok\) \{[\s\S]{0,900}publicFailureHint/);
  });
});
