import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4848 —— 第五批 `@unwired`（纯查询器 / 表查询 / 统计，56 → 47）
 *
 * 9 个共同点：**主链用的是同一个表，但走了更适合的入口**（或根本不需要再查一次）。
 *
 * | 函数 | 为什么不接线 |
 * |---|---|
 * | `getNayinDetailedImage` / `getAllNayinDetailedImages` | 主链用 `getNayin(柱)` 取纳音名；详象无展示位 |
 * | `formatTaiGongSummary` | 太公奇门摘要由面板/导出各自拼装，不走这条 format |
 * | `getXingHaiShishenImpact` | 刑害在 `analyzeXingHai` 主链内已消费；按十神再查一次无读者 |
 * | `isSanheMember` | 主链用 `isSanhe(a,b,c)` 判整局；单支归属查询无读者 |
 * | `getSolarTermJu` | **丢掉了阳遁/阴遁标记**（主链直接查两张表并同时拿标记） |
 * | `getQiyaoXingge` | 主链用 `mingduXingge(命度主)`；按任意星名查无读者 |
 * | `getVerifiedStats` | 覆盖率由 audit 脚本与台账统计，引擎侧无读者 |
 * | `canonicalToRawId` | 映射在取条文时已内联完成；反向单独查询无读者 |
 */

const TMP_EVID = path.join(os.tmpdir(), `b4848_unused_${process.pid}.json`);
function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

const TARGETS: Array<[string, string]> = [
  ['src/engine/bazi/bazi_nayin.ts', 'getNayinDetailedImage'],
  ['src/engine/bazi/bazi_nayin.ts', 'getAllNayinDetailedImages'],
  ['src/engine/bazi/bazi_taigong.ts', 'formatTaiGongSummary'],
  ['src/engine/bazi/bazi_xinghai.ts', 'getXingHaiShishenImpact'],
  ['src/engine/bazi/event_rule_common.ts', 'isSanheMember'],
  ['src/engine/qimen/qimen_params.ts', 'getSolarTermJu'],
  ['src/engine/qizheng/qizheng_xingge.ts', 'getQiyaoXingge'],
  ['src/engine/shaozi/shaozi_clauses_verified.ts', 'getVerifiedStats'],
  ['src/engine/shaozi/shaozi_real_id_map.ts', 'canonicalToRawId'],
];

describe('B4848 第五批 @unwired（纯查询器/统计）', () => {
  it('① 9 个都标了 `@unwired（B4848）`（用下标比较，不用正则）', () => {
    for (const [file, fn] of TARGETS) {
      const src = fs.readFileSync(file, 'utf8');
      const markIdx = src.lastIndexOf('@unwired 已知未接线（B4848）');
      const exportIdx = src.indexOf(`export function ${fn}`);
      expect(markIdx, `${fn} 缺 @unwired（B4848）`).toBeGreaterThan(-1);
      expect(exportIdx, `${fn} 缺 export`).toBeGreaterThan(-1);
      expect(exportIdx - markIdx, `${fn} 标记不在 docblock 里`).toBeLessThan(900);
    }
  });

  it('② 反证：`getSolarTermJu` 确实丢掉了阳遁/阴遁标记（所以主链不用它）', () => {
    const src = fs.readFileSync('src/engine/qimen/qimen_params.ts', 'utf8');
    const idx = src.indexOf('export function getSolarTermJu');
    const body = src.slice(idx, idx + 200);
    expect(body).toContain('YANG_DUN_JU');
    expect(body).toContain('YIN_DUN_JU');
    expect(body).toContain('?? null');
    // 返回值类型里不该有 dun 标记
    expect(body).not.toContain('dun');
  });

  it('③ 反证：主链确实有更强的等价入口（不是"查得到但没人要"）', () => {
    const qz = fs.readFileSync('src/engine/qizheng/qizheng_xingge.ts', 'utf8');
    expect(qz).toContain('export function mingduXingge');
    // 三合：主链按「三支是否同属一局」遍历 SANHE 表（不是 isSanhe(a,b,c) —— 那条不存在）
    const scoring = fs.readFileSync('src/engine/bazi/bazi_scoring.ts', 'utf8');
    expect(scoring).toContain('SAN_HE');
    const yh = fs.readFileSync('src/engine/bazi/event_rule_common.ts', 'utf8');
    expect(yh).toContain('const SANHE');
  });

  it('④ 棘轮：真零引用 ≤ 47，unwired-known ≥ 44，总数 ≤ 96', () => {
    const j = runUnused();
    expect(j.unused).toBeLessThanOrEqual(47);
    expect(j.unwiredKnown).toBeGreaterThanOrEqual(44);
    expect(j.unused + j.unwiredKnown).toBeLessThanOrEqual(96);
  });

  it('⑤ 基线三处一致（不写死数字）', () => {
    const audit = fs.readFileSync('scripts/audit_unused_exports.mjs', 'utf8');
    const m = audit.match(/UNUSED_EXPORT_BASELINE \|\| (\d+)/);
    expect(m).not.toBeNull();
    const base = m![1];
    expect(fs.readFileSync('tests/server/b4016_unused_exports_lock.test.ts', 'utf8')).toContain(`toBeLessThanOrEqual(${base})`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain(`真零引用导出 ≤ ${base}`);
  });
});
