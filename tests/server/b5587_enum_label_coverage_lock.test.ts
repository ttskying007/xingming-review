/**
 * B5587 —— **「闭合 union ↔ 中文映射」一致性闸门**（把已修过 4 次的形状一次管住）
 *
 * 同一形状反复出现：`export type X = 'a'|'b'|'c'`（3 个）而 `X_LABEL` 只写 2 个，
 * 取值处 `X_LABEL[k] ?? k` ⇒ 缺的那个"看起来能用"，屏幕/纸上印英文码。
 * 已因此修过：紫微格局等级、阴宅覆盖键（B5422/B5582）、铁板 `special`（B5583）、
 * 诊断状态 11→6 与回测诊断 9→0（B5584）、事件类型 21→18（B5586）。
 *
 * 闸门做法：**两侧都从源码解析**（union 成员 + 映射键）后对拍：
 *  - 缺键 ⇒ `--gate` exit 1；
 *  - 幽灵键只提示（可能是历史值）；
 *  - 解析器自带成员数下限：改了写法/改名 ⇒ `parseFailed`（**不许静默成"两边都空 ⇒ 通过"**）。
 *
 * 本锁钉：
 *  ① 7 对真实映射：缺键 0、幽灵键 0、解析失败 0（成员数逐个 > 0，且与下限一致）；
 *  ② 反证（同一解析器）：union 3 / 映射 2 ⇒ 报 `gamma`；类型改名 ⇒ `parseFailed=true`；
 *  ③ 闸门有 npm 入口且进 preflight（"有工具没人跑"= 没工具）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const GATE = 'scripts/audit_enum_label_coverage.mjs';

type Row = {
  id: string; unionName: string; mapName: string;
  members: number; keys: number; parseFailed: boolean;
  missing: string[]; extra: string[]; ok: boolean;
};
type Out = { pairs: number; missingTotal: number; extraTotal: number; parseFailed: string[]; rows: Row[]; ok: boolean };

function run(args: string[]): { code: number; out: string } {
  let code = 0;
  let out = '';
  try {
    out = execFileSync(process.execPath, [GATE, ...args], { encoding: 'utf8' });
  } catch (e) {
    code = (e as { status?: number }).status ?? 1;
    out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
  }
  return { code, out };
}

describe('B5587 枚举映射覆盖闸门', () => {
  it('① 7 对真实映射：缺键 0 / 幽灵键 0 / 解析失败 0', () => {
    // 脚本名必须**字面**出现在 exec 那一行（`audit_json_outlet_coverage` 的 covered 判据按行匹配）
    const out = execFileSync(process.execPath, ['scripts/audit_enum_label_coverage.mjs', '--json'], { encoding: 'utf8' });
    const j = JSON.parse(out.slice(out.indexOf('{'))) as Out;
    expect(j.pairs).toBe(9);
    expect(j.missingTotal).toBe(0);
    expect(j.extraTotal).toBe(0);
    expect(j.parseFailed).toEqual([]);
    expect(j.ok).toBe(true);
    for (const row of j.rows) {
      expect(row.members, `${row.unionName} 解析到 0 个成员`).toBeGreaterThan(0);
      expect(row.keys, `${row.mapName} 解析到 0 个键`).toBeGreaterThan(0);
      expect(row.missing, `${row.unionName} 缺键`).toEqual([]);
      expect(row.extra, `${row.unionName} 幽灵键`).toEqual([]);
    }
    // 抽查：这几对是真实修过缺陷的（成员数不能缩水成"解析失败也不自知"）
    const by = Object.fromEntries(j.rows.map((x) => [x.unionName, x]));
    expect(by.EventType.members).toBe(21);
    expect(by.DiagnosticStatus.members).toBe(11);
    expect(by.EventDiagnosisCode.members).toBe(9);
    expect(by.TiebanDomain.members).toBe(8);
    expect(by.SourceVerification.members).toBe(5);
    expect(by.ShaoziSourceVerification.members).toBe(6);
  });

  it('② 反证（同一解析器）：少一个键必须报出来；类型改名必须 parseFailed', () => {
    const a = run(['--selftest']);
    expect(a.code).toBe(0);
    expect(a.out).toContain('missing=gamma');
    const b = run(['--selftest-pair']);
    expect(b.code).toBe(0);
    expect(b.out).toContain('missing=gamma');
    expect(b.out).toContain('parseFailed=true');
  });

  it('③ npm 入口 + preflight 代码卫生第 46 条', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:enum-labels']).toBe(`node ${GATE}`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain(GATE);
  });
});
