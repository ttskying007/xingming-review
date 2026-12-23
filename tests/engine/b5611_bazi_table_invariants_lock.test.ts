/**
 * B5611 —— **八字基础表外部锚**（十干长生 / 60 甲子纳音）
 *
 * 与 B5610（紫微两系跨表）同一类：这两张表错了，**单盘仍然自洽**（结论整体偏移，不报错）。
 * 判据只拿"经典锚点 + 结构恒等式"，不拿本仓输出当答案：
 *  - 十干长生：10 干齐全、阳顺阴逆、起点（甲亥/丙寅/戊寅/庚巳/壬申/乙午/丁酉/己酉/辛子/癸卯）；
 *  - 纳音：60 个甲子键、30 个名各 2 次、8 个外部锚（甲子海中金 … 癸亥大海水）。
 *
 * 本锁：①纯函数反证（改起点/改方向/改纳音名 ⇒ 对应 rule）；②真实表 0 违例；
 * ③脚本有 --selftest 且能抓到 ≥3 类；④npm 入口 + preflight 第 49 条。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { checkBaziTables, CLASSIC_CHANGSHENG, NAYIN_ANCHORS, sexagenaryKeys } from '../../scripts/lib/bazi_table_contract.mjs';
import { CHANGSHENG_START } from '../../src/engine/constants.ts';
import { NAYIN_MAP } from '../../src/engine/bazi/ganzhi.ts';

const CLI = 'node_modules/tsx/dist/cli.mjs';
/** B5576：证据落点进临时目录（本闸门会写证据文件）。 */
const ENV = { ...process.env, BAZI_TABLE_EVIDENCE: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5611-')), 't.json') };

describe('B5611 八字基础表', () => {
  it('① 反证：起点/方向/纳音改名都必须被抓', () => {
    const badChang = { ...CHANGSHENG_START, 甲: { startZhi: '子', direction: 1 }, 乙: { startZhi: '午', direction: 1 } };
    const badNayin = { ...NAYIN_MAP, 甲子: '海中火' };
    const rules = new Set(checkBaziTables({ changSheng: badChang, nayin: badNayin }).violations.map((v: { rule: string }) => v.rule));
    expect(rules.has('changSheng_start')).toBe(true);
    expect(rules.has('changSheng_direction')).toBe(true);
    expect(rules.has('nayin_anchor')).toBe(true);
  });

  it('② 真实表：10 干 / 60 甲子 / 30 名各 2 次 / 锚点全中（0 违例）', () => {
    const r = checkBaziTables({ changSheng: CHANGSHENG_START, nayin: NAYIN_MAP });
    expect(r.violations).toEqual([]);
    expect(r.stats.changShengKeys).toBe(10);
    expect(r.stats.nayinKeys).toBe(60);
    expect(r.stats.nayinNames).toBe(30);
    // 60 甲子键集合 = 外部生成的同阴同阳序列
    expect(Object.keys(NAYIN_MAP).sort()).toEqual(sexagenaryKeys().sort());
    // 经典锚点逐条
    for (const [k, v] of Object.entries(NAYIN_ANCHORS)) expect(NAYIN_MAP[k]).toBe(v);
    // 长生起点/方向（外部抄写）
    for (const [gan, exp] of Object.entries(CLASSIC_CHANGSHENG)) {
      expect(CHANGSHENG_START[gan]).toEqual({ startZhi: exp.zhi, direction: exp.dir });
    }
  });

  it('③ 脚本 --selftest 必须抓到 ≥3 类（不是恒真）', () => {
    const out = execFileSync(process.execPath, [CLI, 'scripts/audit_bazi_table_invariants.mjs', '--selftest'], { encoding: 'utf8', env: ENV });
    const rules = (out.match(/(changSheng_start|changSheng_direction|nayin_anchor|nayin_each_name_twice|nayin_name_count)/g) ?? []);
    expect(new Set(rules).size).toBeGreaterThanOrEqual(3);
  }, 60_000);

  it('③b --json 出口：可解析且与真实表一致（供 covered 判据）', () => {
    const stdout = execFileSync(process.execPath, [CLI, 'scripts/audit_bazi_table_invariants.mjs', '--json'], { encoding: 'utf8', env: ENV });
    const j = JSON.parse(stdout.slice(stdout.indexOf('{'))) as { ok: boolean; violationCount: number; nayinKeys: number; changShengKeys: number };
    expect(j.ok).toBe(true);
    expect(j.violationCount).toBe(0);
    expect(j.nayinKeys).toBe(60);
    expect(j.changShengKeys).toBe(10);
  }, 60_000);

  it('④ npm 入口 + preflight 第 49 条', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:bazi-tables']).toBe(`${CLI} scripts/audit_bazi_table_invariants.mjs`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain('scripts/audit_bazi_table_invariants.mjs');
  });
});
