/**
 * B4008 — 面板冒烟**覆盖度**：SideNav 29 项 vs 冒烟 TABS
 *
 * 由来：`smoke_prod` 是发布门禁的一步，但它只遍历冒烟探针里写死的 TABS。
 * 覆盖度审计（`npm run audit:smoke-coverage`）首次实测：**29 个导航项只覆盖 14 个**，
 * 即 8 个**前台显示中**的面板从未被点过 —— 它们坏掉不会被门禁发现
 * （B3879「没有页面错误 ≠ 页面渲染出来了」同族：**没点过的面板等于没测**）。
 *
 * 处置：补 4 个内容面板（大定 / K线 / 百年批算 / 开业择日）⇒ 18 项；
 * 剩下 4 项（验证 / 导出报告 / 数据管理 / 账户）当时以"依赖报告上下文与权限"排除。
 *
 * **B4811 更正**：那 4 项现在也被覆盖（⇒ 22 项，显示中未覆盖 **0**）——
 * 排除理由只对了一半：探针本来就登录并注入了 localStorage，
 * 真正的障碍是导航选择器拿到了**隐藏的底部导航**，`click()` 超时又被 `.catch` 吞掉，
 * 于是"没切过去"被读成"上一个面板正常"（假绿）。修好后四项都能到达。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPT = 'scripts/audit_smoke_panel_coverage.mjs';
const PROBE = fs.readFileSync('scripts/probe_vite7_panel_smoke.mjs', 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

/**
 * B4811 —— 曾经"刻意不纳入冒烟"的 4 项**已全部纳入**（见文件头更正）。
 * 这里保留常量只为记录历史，断言改为"未覆盖必须为空"。
 */
const FORMERLY_EXCLUDED = ['验证', '导出报告', '数据管理', '账户'];

describe('B4008 冒烟覆盖度', () => {
  it('锁1（行为）：显示中未覆盖的**恰好**是那 4 个刻意排除项', () => {
    fs.mkdirSync('tests/fixtures/_audit_b4008', { recursive: true });
    execFileSync(process.execPath, [SCRIPT], {
      stdio: 'ignore',
      env: { ...process.env, SMOKE_COVERAGE_FILE: 'tests/fixtures/_audit_b4008/coverage.json' },
    });
    const ev = JSON.parse(fs.readFileSync('tests/fixtures/_audit_b4008/coverage.json', 'utf8')) as {
      navTotal: number; smokeTotal: number; uncoveredShown: string[];
    };
    expect(ev.smokeTotal).toBe(22);
    // B4811：**显示中未覆盖 0**（4 项已纳入；白名单保留为空集作为回归护栏）
    expect(ev.uncoveredShown).toEqual([]);
  });

  it('锁2：TABS 里那 4 个补充项 + B4811 的 4 个都在（防回退）', () => {
    for (const t of ['大定', 'K线', '百年批算', '开业择日', '验证', '导出报告', '数据管理', '账户']) {
      expect(PROBE, `TABS 缺 ${t}`).toContain(`'${t}'`);
    }
  });

  it('锁3：外部资源网络噪声降级为 warning（不再把整轮判失败），脚本/接口错误仍算 error', () => {
    expect(PROBE).toContain('/Failed to load resource.*net::ERR_/');
    expect(PROBE).toContain('warnings.push');
    // 反向：普通 console error 仍进 errors
    expect(PROBE).toContain("errors.push('console: ' + t.slice(0, 160));");
  });

  it('锁4：有 npm 入口（B3892 口径）', () => {
    expect(PKG.scripts['audit:smoke-coverage']).toContain('audit_smoke_panel_coverage.mjs');
  });
});
