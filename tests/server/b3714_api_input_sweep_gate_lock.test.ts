/**
 * B3714 锁：**入参健壮性扫描是发布门禁的一步**（不是一次性排查）
 *
 * 今晚同一个扫描器换四个维度，连续挖出四批"用户能触发但结果不可信"的错误：
 *   缺字段 → 500（fengshui/qimen）；值非法 → 500 甚至 **200**（`2024-13-45 99:99`）；
 *   坐向非法 → **200 + 42KB 报告**；坐标越界 → **200**。
 * 修完如果不把它变成门禁，"下次换个入口再犯"就是必然。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const sweep = () => fs.readFileSync(path.join(ROOT, 'scripts', 'probe_b3709_post_endpoints_sweep.mjs'), 'utf8');
const smoke = () => fs.readFileSync(path.join(ROOT, 'scripts', 'smoke_prod.mjs'), 'utf8');

describe('B3714 入参健壮性门禁', () => {
  it('锁1：三轮齐全且有明确期望（4xx / 400 / 2xx）', () => {
    const s = sweep();
    expect(s).toContain('ROUND_A');
    expect(s).toContain('ROUND_B');
    expect(s).toContain('ROUND_C');
    expect(s).toContain("expect: '4xx'");
    expect(s).toContain("expect: '400'");
    expect(s).toContain("expect: '2xx'");
    // 四个历史案例必须在扫描集里（防"修完就删用例"）
    for (const frag of ['2024-13-45 99:99', "'abc'", 'latitude: 999', 'sittingDegree: 400']) {
      expect(s).toContain(frag);
    }
  });

  it('锁2：C 轮含"合法边界"（0 度 / 闰日 / 子山午向）——防校验写成一审全拒', () => {
    const s = sweep();
    expect(s).toContain('sittingDegree: 0');
    expect(s).toContain('2000-02-29 00:00');
    expect(s).toContain('子山');
  });

  it('锁3：违规必须 exit 1（有失败路径）', () => {
    const s = sweep();
    expect(s).toContain('process.exit(1)');
    expect(s).toContain('violated');
  });

  it('锁4：**行为锁**——自检模式注入必违规用例，探针必须非 0 退出', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/probe_b3709_post_endpoints_sweep.mjs'], {
        cwd: ROOT,
        stdio: 'pipe',
        timeout: 120_000,
        env: {
          ...process.env,
          PROBE_ROUNDS: 'A',
          PROBE_SELFTEST: '1',
          // B3896：探针证据写 fixtures（不弄脏 tracking 证据）
          PROBE_OUT: path.join(ROOT, 'tests', 'fixtures', '_audit_b3714', 'selftest.json'),
          // 指向本机不存在的端口会全部 ERR（也违规）→ 仍非 0；这里指向 3000 保证只有注入那一条违规
          PROBE_BASE: process.env.PROBE_BASE || 'http://127.0.0.1:3000',
        },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    expect(code).not.toBe(0);
  });

  it('锁5：生产冒烟里真的跑了 A+B 轮（门禁接线）', () => {
    const s = smoke();
    expect(s).toContain('probe_b3709_post_endpoints_sweep.mjs');
    expect(s).toContain("PROBE_ROUNDS: 'A,B'");
    expect(s).toContain('入参健壮性');
  });
});
