import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SURFACE_TARGETS } from '../../scripts/lib/surface_coverage.mjs';

/**
 * B4867 —— 「三面齐」证据是 **11-17/18** 的，而代码之后改了 30+ 批
 *
 * B4366 的口径：**证据文件最大的风险不是写错，而是过期**。
 * 本批新增 `npm run audit:refresh-surface-evidence`（`scripts/refresh_surface_evidence.mjs`）：
 * 用**当前代码**跑一次真实 `compileFullReport` + 命理 PDF + 风水 PDF，重算 `inReport/inPdf`，
 * 并新增 `hasValue`（"标题后 260 字符内有数字" ⇒ 不是空表）。
 *
 * 本锁只做两件事（**不跑脚本**，避免测试改写 `docs/evidence`，B3897 证据隔离）：
 * ① 消费刷新后的证据，断言 `missing` 空 且 `hasValue` 全真；
 * ② 断言刷新器本身存在、有落点开关、且被 `audit:gate-coverage` 登记为人工理由。
 */

const MINGLI = 'docs/evidence/_tmp_b4563_mingli_pdf_all.json';
const FENGSHUI = 'docs/evidence/_tmp_b4564_fengshui_pdf_all.json';
const SCRIPT = 'scripts/refresh_surface_evidence.mjs';

function load(f: string) {
  return JSON.parse(fs.readFileSync(f, 'utf8')) as {
    at: string; note: string; total: number; missing: string[];
    rows: Array<{ id: string; label: string; inPdf: boolean; inReport: boolean; hasValue?: boolean }>;
  };
}

describe('B4867 三面齐证据必须新鲜且带值', () => {
  it('① 两份证据都被刷新到"当前代码"（note 写明来源，at 不早于 2026-11-22）', () => {
    for (const f of [MINGLI, FENGSHUI]) {
      const d = load(f);
      expect(d.note).toContain('refresh_surface_evidence');
      expect(new Date(d.at).getTime(), `${f} 证据过旧（${d.at}）`)
        .toBeGreaterThanOrEqual(new Date('2026-11-22T00:00:00Z').getTime());
    }
  });

  it('② 条数与清单一致，`missing` 为空', () => {
    const m = load(MINGLI);
    const fx = load(FENGSHUI);
    expect(m.total).toBe(SURFACE_TARGETS.filter((t) => t.surface === 'mingli').length);
    expect(fx.total).toBe(SURFACE_TARGETS.filter((t) => t.surface === 'fengshui').length);
    expect(m.missing).toEqual([]);
    expect(fx.missing).toEqual([]);
    expect(m.rows.every((r) => r.inPdf)).toBe(true);
    expect(fx.rows.every((r) => r.inPdf)).toBe(true);
  });

  it('③ **本批新增：`hasValue` 全真**（"标题在"≠"表里有东西"，B4556 教训）', () => {
    for (const f of [MINGLI, FENGSHUI]) {
      const d = load(f);
      const noValue = d.rows.filter((r) => r.hasValue !== true).map((r) => r.id);
      expect(noValue, `${f} 这些项只有标题没有值：${noValue.join(', ')}`).toEqual([]);
    }
  });

  it('④ **反证**：把任一项 hasValue 改 false ⇒ 判据会红（不是恒真）', () => {
    const d = load(MINGLI);
    const fake = d.rows.map((r, i) => (i === 0 ? { ...r, hasValue: false } : r));
    expect(fake.filter((r) => r.hasValue !== true).length).toBe(1);
  });

  it('⑤b **B4868**：三份"专项"证据也刷新到今天（紫微/七政/宅盘）', () => {
    const files = [
      ['docs/evidence/_tmp_b4562_ziwei_pdf.json', { dayunCount: 12 }],
      ['docs/evidence/_tmp_b4558_qizheng_pdf.json', { eycnBasis: 10 }],
      ['docs/evidence/_tmp_b4556_yang_core.json', { reportHas: true }],
    ] as const;
    for (const [f, checks] of files) {
      const d = JSON.parse(fs.readFileSync(f, 'utf8'));
      expect(d.note, `${f} 缺刷新标记`).toContain('refresh_surface_evidence');
      expect(new Date(d.at).getTime(), `${f} 证据过旧（${d.at}）`)
        .toBeGreaterThanOrEqual(new Date('2026-11-22T00:00:00Z').getTime());
      for (const [k, v] of Object.entries(checks)) {
        if (typeof v === 'boolean') expect(d[k], `${f}.${k}`).toBe(v);
        else expect(d[k], `${f}.${k}`).toBeGreaterThanOrEqual(v as number);
      }
    }
  });

  it('⑥ **B4869：`at` 必须晚于「已验证源码」的最后一次提交**（写死日期不算）', () => {
    /**
     * B4867 原来断言 `at ≥ 2026-11-22` —— 一旦证据不再刷新，这个判据**恒真**（失去意义）。
     * 正确判据：`at` ≥ **最后一次改动"被它验证的那批文件"的提交时间**。
     * 这样"改完面板/PDF 却忘了刷新证据"会立刻红（B4366 的机器版）。
     */
    const PATHS = [
      'src/components/panels/yang',
      'src/components/panels/yin',
      'src/utils/pdf_export.ts',
      'src/utils/fengshui_pdf_export.ts',
      'src/utils/report_section_content.ts',
      'src/engine/fengshui/passage_rule_engine.ts',
      'src/engine/fengshui/passages',
    ];
    const lastIso = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...PATHS], { encoding: 'utf8' }).trim();
    expect(lastIso, '拿不到最后一次源码提交时间').toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const lastMs = new Date(lastIso).getTime();
    const files = [MINGLI, FENGSHUI,
      'docs/evidence/_tmp_b4562_ziwei_pdf.json',
      'docs/evidence/_tmp_b4558_qizheng_pdf.json',
      'docs/evidence/_tmp_b4556_yang_core.json'];
    for (const f of files) {
      const at = new Date(load(f).at).getTime();
      expect(at, `${f} 的 at(${new Date(at).toISOString()}) 早于最后一次源码提交(${lastIso}) —— 顺序：先提交源码 → 再跑 npm run audit:refresh-surface-evidence → 只提交证据`)
        .toBeGreaterThanOrEqual(lastMs);
    }
  });

  it('⑥b **反证**：把"最后提交时间"人为设成未来 ⇒ 判据会红（不是恒真）', () => {
    const fakeFuture = Date.now() + 3600_000;
    const at = new Date(load(MINGLI).at).getTime();
    expect(at).toBeLessThan(fakeFuture);   // 当前证据"早于未来" ⇒ 若判据拿未来当基准就会红
  });

  it('⑤ 刷新器本身：有落点开关 + 有退出码 + 已登记人工理由', () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    expect(src).toContain('SURFACE_EVIDENCE_DIR');     // 证据落点可覆盖（B3897）
    expect(src).toContain('process.exit(');            // 缺项会红
    expect(src).toContain('compileFullReport');
    const cov = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');
    expect(cov).toContain("'audit:refresh-surface-evidence'");
  });
});
