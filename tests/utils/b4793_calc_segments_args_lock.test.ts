/**
 * B4793 —— `audit:calc-segments --births` 会把 **ISO 日期静默降级成 3 个默认生辰**。
 *
 * 现场：`--births 1984-12-10T12:00:00` → `Number(...) = NaN || 3` ⇒ 输出"3 个生辰"，
 * **看起来完全正常**（与 B3947「未知参数被 filter 吞掉」同族：我用错了被伪装成"没有数据"）。
 *
 * 处置：
 *  - `--births` 只接受 **1–12 的整数**，否则 **exit 2 + 用法**；
 *  - 新增**可重复** `--birth "<ISO>"`（配 `--gender 男|女`）指定具体生辰；
 *  - 任何取值型参数缺值也 exit 2（不许静默）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const SCRIPT = 'scripts/audit_calc_segments.mjs';
const run = (args: string[]) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', timeout: 180_000 });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: String(e.stdout ?? '') + String(e.stderr ?? '') };
  }
};

describe('B4793 calc-segments 参数校验', () => {
  it('① 传 ISO 到 `--births` ⇒ exit 2 并指向 `--birth`（此前静默降级成 3 个）', () => {
    const r = run(['--births', '1984-12-10T12:00:00']);
    expect(r.code).toBe(2);
    expect(r.out).toContain('必须是 1–12 的整数');
    expect(r.out).toContain('--birth');
  });

  it('② 边界：0 / 13 / 非数字 一律 exit 2', () => {
    for (const v of ['0', '13', 'abc', '1.5']) expect(run(['--births', v]).code).toBe(2);
  });

  it('③ 取值型参数缺值 / 未知参数 ⇒ exit 2（不许静默）', () => {
    expect(run(['--births']).code).toBe(2);
    expect(run(['--birth']).code).toBe(2);
    expect(run(['--bogus']).code).toBe(2);
  });

  it('④ 源码：`CUSTOM_BIRTHS` 可重复 + 循环上限用 RUNS（否则自定义 1 条也跑 3 次）', () => {
    const s = fs.readFileSync(SCRIPT, 'utf8');
    expect(s).toContain("const CUSTOM_BIRTHS = allOf('--birth').map((iso) => [iso, opt('--gender', '男')]);");
    expect(s).toContain('const RUNS = CUSTOM_BIRTHS.length > 0 ? CUSTOM_BIRTHS.length : WANT;');
    expect(s).toContain('CUSTOM_BIRTHS[i % CUSTOM_BIRTHS.length]');
    // 反证：不许再出现旧的静默兜底
    expect(s).not.toContain('Number(opt(\'--births\', \'3\')) || 3');
  });
});
