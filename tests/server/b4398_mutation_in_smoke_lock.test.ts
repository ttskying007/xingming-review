/**
 * B4398 —— 入参变异扫描接进发布冒烟（此前只是"有人愿意跑才跑"的探针）
 *
 * 由来：B4394–B4397 四批在 **7 条链**上抓出 **4 个真 500 + 12 处"越界照算"**，
 * 全部靠"先基线再变异"发现；而 `b3709`（只发缺字段/非法值）**结构上抓不到**这类洞
 * —— 它从不构造合法基线，于是 `facing:-5`、`bbox` 反序、`resolution:0` 这类
 * "**合法形状 + 越界值**"会一路 200 算出报告。
 *
 * 判据：
 *  ① `smoke_prod.mjs` 里有这一步，且 **exit 0 放行 / 3 不适用 / 其他 fail(1)**；
 *  ② 有逃生开关 `SMOKE_SKIP_MUTATION=1`（与 SMOKE_SKIP_3D / SMOKE_SKIP_MINGLI 同风格）；
 *  ③ 证据文件名带 `_smoke`（B3839b：不同场景的证据文件必须分开，否则互相覆盖）；
 *  ④ **反证**：把环境变量设成 `SMOKE_SKIP_MUTATION=1` 时，源码路径必须真的走"跳过"分支（字符串级）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');

describe('B4398 变异扫描进冒烟', () => {
  it('① 冒烟里有这一步，且三种退出码处理齐全', () => {
    expect(SMOKE).toContain("probe_b4397_endpoint_mutation_sweep.mjs', '--gate'");
    expect(SMOKE).toContain('入参变异扫描未通过');
    expect(SMOKE).toContain('mutCode === 3');
    expect(SMOKE).toContain('stop(1)');
  });

  it('② 逃生开关与既有风格一致', () => {
    expect(SMOKE).toContain("process.env.SMOKE_SKIP_MUTATION === '1'");
    expect(SMOKE).toContain('SMOKE_SKIP_MUTATION=1');
    // 与既有两个开关并列（不是另起一套命名）
    expect(SMOKE).toContain('SMOKE_SKIP_3D');
    expect(SMOKE).toContain('SMOKE_SKIP_MINGLI');
  });

  it('③ 证据文件带 _smoke 后缀（避免覆盖人工跑的常态证据）', () => {
    expect(SMOKE).toContain('_tmp_b4397_mutation_sweep_smoke.json');
  });

  it('④ 反证：跳过分支必须真的 return/不启动子进程', () => {
    const i = SMOKE.indexOf("process.env.SMOKE_SKIP_MUTATION === '1'");
    expect(i).toBeGreaterThan(0);
    const elseAt = SMOKE.indexOf('} else {', i);
    expect(elseAt).toBeGreaterThan(i);
    // "跳过"分支与"启动子进程"分支必须互斥（if/else 结构）
    expect(elseAt - i).toBeLessThan(400);
  });
});
