import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { ZERI_CASES, findExtraRegistrations } from '../../scripts/lib/zeri_degenerate_rules.mjs';

/**
 * B4873 —— **择日域**也从没被"跨样本恒定"检查过
 * （`audit:degenerate` 只覆盖 `/api/calculate`，`audit:layout-degenerate` 覆盖门店/居家）。
 *
 * 本批新增 `npm run audit:zeri-degenerate`：5 组（坐山 × 事由 × 年份 × 月份）
 * → `comprehensiveSelection` → `flattenScalars` → 比"跨样本恒定"。
 *
 * **实测负结论**：34 个标量键，**恒定 0 / 零方差 0** —— 候选/流派/冲突/总分全部随输入变。
 *
 * 顺带修**白名单腐化**：首版 `KNOWN_STRUCTURAL` 我凭印象写了 3 条**不存在的键**
 * （`candidates[0].available` 等），而 `auditKnownReasons` 只查"理由够不够长"
 * ⇒ 现在判据抽到 `scripts/lib/zeri_degenerate_rules.mjs`（纯函数），
 * 自带**"多余登记"检查**，且**测试不需要 spawn 脚本**（避免证据隔离闸门的窗口误判）。
 */

const SCRIPT = 'scripts/audit_zeri_degenerate.mjs';
const TMP = path.join(os.tmpdir(), `b4873_${process.pid}.json`);

describe('B4873 择日跨样本恒定审计', () => {
  it('① 脚本可跑，且 5 组输入扫到 ≥30 个标量键（覆盖面够才有意义）', () => {
    const out = execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', SCRIPT, '--json'], {
      encoding: 'utf8', timeout: 240_000,
      env: { ...process.env, ZERI_DEGEN_EVIDENCE: TMP },
    });
    const d = JSON.parse(out.slice(out.indexOf('{')));
    expect(d.cases).toBe(5);
    expect(d.keysSeen).toBeGreaterThanOrEqual(30);
    expect(d.unknownConstants).toEqual([]);
    expect(d.extraRegistrations).toEqual([]);
  });

  it('② **负结论要能复核**：候选项确实随坐山/事由变（不是"恒 0 因为判据瞎了"）', async () => {
    const { comprehensiveSelection } = await import('../../src/engine/date_selection/index');
    const mk = (sitting: string, eventType: string, year: number) => comprehensiveSelection({
      ownerBazi: { year: '庚午', month: '辛巳', day: '丙子', hour: '癸巳' },
      sitting, facing: '午', eventType,
      yearRange: [year, year], monthRange: [1, 12], favorableElements: ['水'],
    } as never);
    const a = mk('子', '开业', 2026);
    const b = mk('酉', '入宅', 2025);
    expect(a.candidates[0].date).not.toBe(b.candidates[0].date);
    expect(a.overallScore).not.toBe(b.overallScore);
    expect(a.conflicts.length).not.toBe(b.conflicts.length);
  });

  it('③ **纯函数：多余登记检查**（白名单腐化，B3860 的机器化）', () => {
    const seen = new Set(['a', 'b']);
    // 正常：登记的键都在本次扫到的集合里
    expect(findExtraRegistrations({ a: '理由一', b: '理由二' }, seen)).toEqual([]);
    // 腐化：登记了不存在的键
    expect(findExtraRegistrations({ a: '理由一', 'never.exists': '理由二' }, seen)).toEqual(['never.exists']);
    // 也接受数组形式的 seenKeys
    expect(findExtraRegistrations({ zzz: '理由' }, ['a', 'b'])).toEqual(['zzz']);
    // 空输入不抛
    expect(findExtraRegistrations({}, seen)).toEqual([]);
  });

  it('③b **反证**：首版那三条凭印象写的键，确实不在本域出现过', () => {
    const seen = new Set(['candidates[0].date', 'candidates[0].lunarDate']);   // 抽样
    const fake = findExtraRegistrations(
      { 'candidates[0].available': 'x', 'methodResults[0].available': 'y' },
      seen,
    );
    expect(fake).toEqual(['candidates[0].available', 'methodResults[0].available']);
  });

  it('③c **反证（真跑脚本）**：副本里塞一条假键 ⇒ `audit:zeri-degenerate` exit 1', () => {
    /**
     * `audit_gate_evidence` 只认"注入坏样例 ⇒ 期望 exit 1"这类**真反证**
     * （静态断言"源码里有 process.exit(1)"不算）。这里改**脚本副本**再真跑，
     * 证据落点仍指 tmp（避免改写 tracking 证据）。
     */
    const src = fs.readFileSync(SCRIPT, 'utf8');
    const patched = src.replace(
      'const KNOWN_STRUCTURAL = {',
      `const KNOWN_STRUCTURAL = {${String.fromCharCode(10)}  'this.key.never.exists': '反证用假键（故意登记不存在的键）',`,
    );
    expect(patched, '替换点没命中').not.toBe(src);
    const tmp = path.join(os.tmpdir(), `b4873_fake_${process.pid}.mjs`);
    fs.writeFileSync(tmp, patched);
    let code = 0;
    try {
      execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', tmp, '--gate'], {
        encoding: 'utf8', timeout: 300_000,
        env: { ...process.env, ZERI_DEGEN_EVIDENCE: TMP },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    fs.unlinkSync(tmp);
    /**
     * B4875 —— 断言形状要贴 `audit_gate_evidence` 的判据：
     * 它认的是 `expect(<变量>).toBe(1)`（**带 message 的第二参不算**，`not.toBe(0)` 也不算）。
     */
    expect(code).toBe(1);
  });

  it('④ 5 组输入互不相同（否则"跨样本"名不副实）', () => {
    expect(ZERI_CASES).toHaveLength(5);
    const sigs = new Set(ZERI_CASES.map((c) => `${c.sitting}|${c.event}|${c.year}|${c.months.join('-')}`));
    expect(sigs.size).toBe(5);
  });

  it('⑤ 已登记 npm 入口', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:zeri-degenerate']).toContain('tsx scripts/audit_zeri_degenerate.mjs');
  });
});
