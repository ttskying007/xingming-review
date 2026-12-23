/**
 * B5234 —— **未知 `omit` 键不许"静默忽略"**
 *
 * 现场（B5157 记录的行为）：`?omit=foo` 或 `?omit=periodreadings`（小写笔误）
 * ⇒ `parseOmit` 过滤后为空 ⇒ **照样回全量**，响应只有 `X-Report-Variant: slim`
 * （看着像"已经是精简版"）⇒ 客户端以为裁过了。这正是"静默兜底不许静默"。
 *
 * 新行为：混有未知键 ⇒ 200 + `X-Report-Omit-Ignored`；**一个都不认** ⇒ **400** + 白名单。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B5234 omit 未知键不静默', () => {
  it('① 有三个可判出口：applied / ignored / requested', () => {
    expect(SRC).toContain('function parseOmitDetailed(');
    expect(SRC).toMatch(/applied: requested\.filter/);
    expect(SRC).toMatch(/ignored: requested\.filter\(\(s\) => !OMIT_ALLOWLIST\.has\(s\)\)/);
  });

  it('② 全部不认 ⇒ 400（且有白名单可以照着改）', () => {
    expect(SRC).toContain('function rejectUnknownOmit(');
    expect(SRC).toMatch(/res\.status\(400\)\.json\(\{[\s\S]{0,200}allowed/);
  });

  it('③ 部分不认 ⇒ 200 但回显被忽略的键', () => {
    expect(SRC).toContain("res.set('X-Report-Omit-Ignored', omitDetail.ignored.join(','))");
  });

  it('④ 不传 omit ⇒ 零变化（无 header、无 400、变体名不变）', () => {
    const fn = SRC.slice(SRC.indexOf('function rejectUnknownOmit('), SRC.indexOf('function rejectUnknownOmit(') + 400);
    expect(fn).toContain('if (!requested.length) return null;');
    const nameFn = SRC.slice(SRC.indexOf('function reportVariantName('), SRC.indexOf('function reportVariantName(') + 300);
    expect(nameFn).toContain('omit.length ? `${base}@${omit.join(\',\')}` : base');
  });

  it('⑤ 反证：旧写法（静默过滤后直接使用）不该再出现', () => {
    expect(SRC).not.toMatch(/const omitCalc = parseOmit\(/);
  });
});
