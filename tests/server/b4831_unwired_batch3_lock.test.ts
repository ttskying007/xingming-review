import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { getBestWealthDirection, getBestHealthDirection } from '../../src/engine/fengshui/yang/bazhai_residential';

/**
 * B4831 —— 第三批 `@unwired`（真零引用 79 → 66，unwired 17 → 30，**总数仍 96**）
 *
 * 本批**不只是标标记**，还修了两个"死兜底"（B3950/B3875 同族）：
 * ```ts
 * export function getBestWealthDirection(result) {
 *   const best = result.positions.filter(p => p.isAuspicious).sort(...)[0];
 *   return best?.direction || '东南';   // ← 无吉位时**编造东南**
 * }
 * export function getBestHealthDirection(result) {
 *   const tianyi = result.positions.find(p => p.starName === '天医');
 *   return tianyi?.direction || '北';   // ← 无天医时**编造正北**
 * }
 * ```
 * 两个函数当前都零引用（所以"编造"还没伤到用户），但一旦接线就会把"不知道"说成"东南/正北"。
 * 按 B3950「死兜底也要有人管」：**先修值，再标 @unwired**。
 */

const TMP_EVID = path.join(os.tmpdir(), `b4831_unused_${process.pid}.json`);
function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

/** 最小 BazhaiResult 夹具：positions 为空 ⇒ 无吉位 / 无天医 */
const emptyResult = { positions: [] } as unknown as Parameters<typeof getBestWealthDirection>[0];

describe('B4831 第三批 @unwired + 两个死兜底修复', () => {
  it('① 13 个都标了 `@unwired（B4831）`', () => {
    const files: Array<[string, string[]]> = [
      ['src/engine/fengshui/shop/dahan_shop_rules.ts',
        ['getYaoShaBySitting', 'getXianHouTianBySitting', 'getDahanRulesByCategory', 'searchDahanRules']],
      ['src/engine/fengshui/yang/bazhai_residential.ts',
        ['getDirectionAssessment', 'getBestWealthDirection', 'getBestHealthDirection']],
      ['src/engine/tieban/tieban_kinship_clauses.ts',
        ['getKinshipZodiacClauseCount', 'searchKinshipByZodiac', 'getKinshipZodiacClauseById']],
      ['src/engine/ziwei/ziwei_sihua_readings.ts',
        ['getSihuaPalaceReading', 'getSihuaReadingsByHua', 'getSihuaReadingsByPalace']],
    ];
    for (const [file, names] of files) {
      const src = fs.readFileSync(file, 'utf8');
      for (const n of names) {
        const re = new RegExp(`\\/\\*\\*[\\s\\S]{0,700}?@unwired[\\s\\S]{0,500}?\\*\\/\\s*export\\s+(?:async\\s+)?function\\s+${n}\\b`);
        expect(re.test(src), `${file} → ${n} 缺 @unwired`).toBe(true);
      }
    }
  });

  it('② **死兜底已修**：无吉位 ⇒ `getBestWealthDirection` 返回 null（不再编造「东南」）', () => {
    expect(getBestWealthDirection(emptyResult)).toBeNull();
    // 反证：该函数体内不许再有 `|| '东南'`
    const src = fs.readFileSync('src/engine/fengshui/yang/bazhai_residential.ts', 'utf8');
    const body = src.slice(src.indexOf('export function getBestWealthDirection'), src.indexOf('export function getBestHealthDirection'));
    expect(body).not.toContain("|| '东南'");
    expect(body).toContain('Direction8 | null');
  });

  it('③ **死兜底已修**：无天医 ⇒ `getBestHealthDirection` 返回 null（不再编造「北」）', () => {
    expect(getBestHealthDirection(emptyResult)).toBeNull();
    const src = fs.readFileSync('src/engine/fengshui/yang/bazhai_residential.ts', 'utf8');
    const body = src.slice(src.indexOf('export function getBestHealthDirection'));
    expect(body.slice(0, 400)).not.toContain("|| '北'");
    expect(body.slice(0, 400)).toContain('Direction8 | null');
  });

  it('④ 反证：有吉位/有天医时仍返回方位（修的是兜底，不是把功能关掉）', () => {
    const ok = {
      positions: [
        { direction: '坎', isAuspicious: false, score: 40, starName: '绝命' },
        { direction: '艮', isAuspicious: true, score: 90, starName: '天医' },
      ],
    } as unknown as Parameters<typeof getBestWealthDirection>[0];
    expect(getBestWealthDirection(ok)).toBe('艮');
    expect(getBestHealthDirection(ok)).toBe('艮');
  });

  it('⑤ 棘轮：真零引用 ≤ 66，unwired-known ≥ 30，总数 ≤ 96', () => {
    const j = runUnused();
    expect(j.unused).toBeLessThanOrEqual(66);
    expect(j.unwiredKnown).toBeGreaterThanOrEqual(28);   // 30 个标记中 2 个被本锁 import ⇒ 落 testOnly
    expect(j.unused + j.unwiredKnown).toBeLessThanOrEqual(96);
  });

  it('⑥ 基线三处一致（不写死数字）', () => {
    const audit = fs.readFileSync('scripts/audit_unused_exports.mjs', 'utf8');
    const m = audit.match(/UNUSED_EXPORT_BASELINE \|\| (\d+)/);
    expect(m).not.toBeNull();
    const base = m![1];
    expect(fs.readFileSync('tests/server/b4016_unused_exports_lock.test.ts', 'utf8')).toContain(`toBeLessThanOrEqual(${base})`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain(`真零引用导出 ≤ ${base}`);
  });
});
