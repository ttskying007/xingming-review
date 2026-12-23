/**
 * B4012 — 报告顶层字段的「算了没人看」审计（阴宅/阳宅 details 审计的升级版）
 *
 * 由来：B3813（阴宅 details 56 字段）与 B3843（阳宅 74 字段）已证明这类审计有用。
 * 整份报告有 **111 个顶层键**（B3988 实测 106 → 现 111），其中有的很贵
 * （`periodReading` 8.4MB / `lifecycleReport` 5.2MB）—— 若前端从不读，就是纯浪费或漏显示。
 *
 * **判据经三次校准**（每次都是“一边倒的数字”暴露问题，写进锁里防回退）：
 *   ① 首版只认 `report.key` ⇒ 漏 **可选链** `report?.key` ⇒ 63 个字段误判“无读者”；
 *   ② 补可选链/字符串字面量后漏 **多行解构** `const { a, b,` 换行 `c } = report` ⇒ 剩 5 个；
 *   ③ 补解构后漏 **容器名不止 report**（实测 `chart.guolaoPatterns`）⇒ 剩 2 个；
 *   ④ 写判据时 `\b` 被脚本转义成**退格符**（本仓老坑）⇒ 改用字符串包含。
 *
 * 结论（2026-11-07 实测）：**110/111 有前端读者**，唯一 `reality` 属引擎内部消费（B216 注明供聚合层婚域调制）。
 */
import { describe, it, expect, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

/**
 * B4812d —— **本文件在整片并行下会超 60s**（实测 35s 单跑 → 75.5s 并行 ⇒ 超时假红）。
 * 它 spawn 一个要真算一遍全报告的审计脚本；按仓内约定用**文件级** `vi.setConfig` 放宽
 * （`describe(name, fn, timeout)` 在本版本不生效，B3487）。
 */
vi.setConfig({ testTimeout: 180_000 });

const SCRIPT = 'scripts/audit_report_field_consumption.mjs';
const SRC = fs.readFileSync(SCRIPT, 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B4012 报告字段消费审计', () => {
  it('锁1（行为）：顶层键 ≥ 100，且“无读者”不超过 1 个', () => {
    fs.mkdirSync('tests/fixtures/_audit_b4012', { recursive: true });
    execFileSync(process.execPath, [SCRIPT], {
      stdio: 'ignore',
      env: { ...process.env, REPORT_CONSUMPTION_FILE: 'tests/fixtures/_audit_b4012/consumption.json' },
    });
    const ev = JSON.parse(fs.readFileSync('tests/fixtures/_audit_b4012/consumption.json', 'utf8')) as {
      totalKeys: number; read: number; none: string[];
    };
    expect(ev.totalKeys).toBeGreaterThanOrEqual(100);
    expect(ev.none.length).toBeLessThanOrEqual(1);
    // 唯一的无读者必须是 reality（引擎内部消费，B216；若变成别的字段说明有回归）
    expect(ev.none.every((k) => k === 'reality')).toBe(true);
  });

  it('锁2：判据四种形态都在位（三次校准的产物，删一条就会退回误判）', () => {
    // ① 可选链（模板里是 \??）
    expect(SRC).toContain('CONTAINERS');
    expect(SRC).toContain("'report'");
    expect(SRC).toContain("'chart'");
    // ② 多行解构
    expect(SRC).toContain('destructuredKeys');
    // ③ 字符串字面量
    expect(SRC).toContain("new RegExp(`['\"]${esc}['\"]`)");
    // ④ 不用 \b（退格符陷阱）
    expect(SRC).toContain('const BS = String.fromCharCode(92)');
  });

  it('锁3：有 npm 入口（B3892 口径）', () => {
    expect(PKG.scripts['audit:report-fields']).toContain('audit_report_field_consumption.mjs');
  });
});
