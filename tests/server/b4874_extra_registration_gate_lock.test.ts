import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { findExtraRegistrations, KNOWN_STRUCTURAL } from '../../scripts/lib/degenerate_fields.mjs';

/**
 * B4874 —— 「多余登记」检查**下沉到三个审计共用**（原来只有择日有）
 *
 * 由来：B4873 在择日域加了这条检查，一跑就抓到 3 条"我凭印象写的、实际不存在的键"。
 * 说明白名单腐化是**系统性问题**（B3860 → B4814 → B4873 三处），不该只有一个域有闸门。
 *
 * 下沉后 `audit:degenerate`（命理）**一上来就抓到 2 条**：
 * 1. `ziweiDayunReports[0].dayunSummary` —— 字段已改名 `yearlyOverview`，键挂在白名单里；
 * 2. `starPowers.紫气.brightnessScore__moved_to_KNOWN_GAPS` —— **编出来的占位键**
 *    （真实缺口在 `KNOWN_GAPS`，占位不该占用键名）。
 * 两条都改成注释说明（**保留理由、删掉键**）。
 */

const LIB = 'scripts/lib/degenerate_fields.mjs';
const TMP = path.join(os.tmpdir(), `b4874_${process.pid}.json`);

/**
 * B5097 —— 本文件 ⑤ 要顺序跑 **3 个审计脚本**（`--gate` 真跑）；整套跑下来默认 60s 必假红。
 * 超时与断言失败是**两种红**（B4961）：这几条的断言一直是对的，只是被默认 60s 卡住。
 */
vi.setConfig({ testTimeout: 300_000 });

describe('B4874 多余登记检查下沉', () => {
  it('① 判据在 lib 里（三个审计共用一份，不是各写一份）', () => {
    const lib = fs.readFileSync(LIB, 'utf8');
    expect(lib).toContain('export function findExtraRegistrations');
    for (const f of ['scripts/audit_degenerate_fields.mjs', 'scripts/audit_layout_degenerate.mjs', 'scripts/audit_zeri_degenerate.mjs']) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, `${f} 未使用共用判据`).toContain('findExtraRegistrations');
      // 反证：不许再各写一份 inline filter
      expect(src, `${f} 仍有内联实现`).not.toContain('Object.keys(KNOWN_STRUCTURAL).filter');
    }
  });

  it('② **行为**：登记不存在的键 ⇒ 被抓到；登记真实键 ⇒ 放过', () => {
    const seen = new Set(['a', 'b']);
    expect(findExtraRegistrations({ a: 'x' }, seen)).toEqual([]);
    expect(findExtraRegistrations({ a: 'x', ghost: 'y' }, seen)).toEqual(['ghost']);
    expect(findExtraRegistrations(null as never, seen)).toEqual([]);
  });

  it('③ **本批修的两条**：白名单里不该再有它们（改成注释说明）', () => {
    const keys = Object.keys(KNOWN_STRUCTURAL as Record<string, string>);
    expect(keys).not.toContain('ziweiDayunReports[0].dayunSummary');
    expect(keys).not.toContain('starPowers.紫气.brightnessScore__moved_to_KNOWN_GAPS');
    const lib = fs.readFileSync(LIB, 'utf8');
    // 说明要保留（别把"为什么删"也删了）
    expect(lib).toContain('yearlyOverview');
    expect(lib).toContain('占位不该占用键名');
  });

  it('④ **反证**：塞一条假键进真脚本 ⇒ exit 1（闸门不是恒绿）', () => {
    const src = fs.readFileSync('scripts/audit_degenerate_fields.mjs', 'utf8');
    const tmp = path.join(os.tmpdir(), `b4874_fake_${process.pid}.mjs`);
    // 在 KNOWN_STRUCTURAL 的使用处撒一条不存在的键（改 lib 的副本更稳，这里直接改脚本调用）
    const patched = src.replace(
      'const extraRegistrations = findExtraRegistrations(KNOWN_STRUCTURAL, seenKeys);',
      "const extraRegistrations = findExtraRegistrations({ ...KNOWN_STRUCTURAL, 'never.exists.key': '反证用' }, seenKeys);",
    );
    expect(patched).not.toBe(src);
    fs.writeFileSync(tmp, patched);
    let code = 0;
    try {
      execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', tmp, '--births', '4'], {
        encoding: 'utf8', timeout: 300_000,
        env: { ...process.env, DEGENERATE_EVIDENCE: TMP },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    fs.unlinkSync(tmp);
    expect(code, '假键应被判红').not.toBe(0);
  });

  it('⑤ 3 个审计都仍绿（真跑，落点指 tmp）', () => {
    const run = (args: string[], env: Record<string, string> = {}) => {
      try {
        return execFileSync(process.execPath, args, {
          encoding: 'utf8', timeout: 300_000, env: { ...process.env, ...env },
        });
      } catch (e) {
        return `EXIT:${(e as { status?: number }).status ?? 1}`;
      }
    };
    const a = run(['scripts/audit_degenerate_fields.mjs', '--gate']);
    expect(a).toContain('未登记 0');
    const b = run(['node_modules/tsx/dist/cli.mjs', 'scripts/audit_layout_degenerate.mjs', '--gate'], { LAYOUT_DEGEN_EVIDENCE: TMP });
    expect(b).toContain('未登记 0');
    const c = run(['node_modules/tsx/dist/cli.mjs', 'scripts/audit_zeri_degenerate.mjs', '--gate'], { ZERI_DEGEN_EVIDENCE: TMP });
    expect(c).toContain('未登记 0');
  });
});
