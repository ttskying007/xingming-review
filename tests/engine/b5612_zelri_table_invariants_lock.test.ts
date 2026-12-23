/**
 * B5612 —— **风水/择日基础表外部锚**（二十四山 / 山→卦 / 山五行 / 黄道十二神 / 建除十二神）
 *
 * 与 B5610/B5611 同族：表错了「单盘仍自洽」（罗盘/择日结论整体偏移、不报错）。
 * 本锁：①纯函数反证（山序倒置/单山改卦/五行改错/黄道改名/建除倒序 都必须抓）；
 * ②真实表 0 违例；③`--json` 出口可解析；④npm 入口 + preflight 第 50 条。
 *
 * 注：建除「平」记为三档中的 `平`（不是黑道）——既有设计，本闸门只判顺序/名称，不判档位。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  checkZeriTables, CLASSIC_24_TRIPLES, CLASSIC_MOUNTAIN_24,
  CLASSIC_HUANGDAO_12, CLASSIC_JIANCHU_12, CLASSIC_MOUNTAIN_WUXING_ANCHORS,
} from '../../scripts/lib/zelri_table_contract.mjs';
import { MOUNTAINS_24 } from '../../src/engine/date_selection/types.ts';
import { JIAN_CHU_12 } from '../../src/engine/date_selection/jianchu.ts';
import { HUANGDAO_12 } from '../../src/engine/date_selection/huangdao.ts';
import { MOUNTAIN_TO_GUA, MOUNTAIN_WUXING } from '../../src/engine/fengshui/constants.ts';

const CLI = 'node_modules/tsx/dist/cli.mjs';
const ENV = { ...process.env, ZERI_TABLE_EVIDENCE: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5612-')), 't.json') };
const real = { mountains24: MOUNTAINS_24, mountainToGua: MOUNTAIN_TO_GUA, mountainWuxing: MOUNTAIN_WUXING, huangdao: HUANGDAO_12, jianchu: JIAN_CHU_12 };

describe('B5612 风水/择日基础表', () => {
  it('① 反证：五类破坏都必须被抓', () => {
    const bad = {
      ...real,
      mountains24: [...MOUNTAINS_24].reverse(),
      mountainToGua: { ...MOUNTAIN_TO_GUA, 子: '离' },
      mountainWuxing: { ...MOUNTAIN_WUXING, 寅: '水' },
      huangdao: HUANGDAO_12.map((h, i) => (i === 0 ? { ...h, name: '祸害' } : h)),
      jianchu: [...JIAN_CHU_12].reverse(),
    };
    const rules = new Set(checkZeriTables(bad).violations.map((v: { rule: string }) => v.rule));
    for (const r of ['mountain24_order', 'mountainToGua_triad', 'mountainWuxing_anchor', 'huangdao_order', 'jianchu_order']) {
      expect(rules.has(r), `未抓到 ${r}`).toBe(true);
    }
  });

  it('② 真实表：24 山顺序 / 8 卦三山 / 24 五行锚 / 12 黄道顺序 + 6 黄道 / 12 建除顺序', () => {
    const r = checkZeriTables(real);
    expect(r.violations).toEqual([]);
    expect(MOUNTAINS_24.join('')).toBe(CLASSIC_MOUNTAIN_24.join(''));
    for (const [gua, tri] of Object.entries(CLASSIC_24_TRIPLES)) {
      for (const m of tri) expect(MOUNTAIN_TO_GUA[m]).toBe(gua);
    }
    for (const [m, w] of Object.entries(CLASSIC_MOUNTAIN_WUXING_ANCHORS)) expect(MOUNTAIN_WUXING[m]).toBe(w);
    expect(HUANGDAO_12.map((h) => h.name)).toEqual([...CLASSIC_HUANGDAO_12]);
    expect(JIAN_CHU_12.map((h) => h.name)).toEqual([...CLASSIC_JIANCHU_12]);
    // 黄道 6 神（吉）
    expect(HUANGDAO_12.filter((h) => h.isYellow).map((h) => h.name))
      .toEqual(['青龙', '明堂', '金匮', '天德', '玉堂', '司命']);
  });

  it('③ --json 出口可解析且 0 违例', () => {
    const stdout = execFileSync(process.execPath, [CLI, 'scripts/audit_zelri_table_invariants.mjs', '--json'], { encoding: 'utf8', env: ENV });
    const j = JSON.parse(stdout.slice(stdout.indexOf('{'))) as { ok: boolean; violationCount: number; mountains: number; huangdao: number; jianchu: number };
    expect(j.ok).toBe(true);
    expect(j.violationCount).toBe(0);
    expect(j.mountains).toBe(24);
    expect(j.huangdao).toBe(12);
    expect(j.jianchu).toBe(12);
  }, 60_000);

  it('④ npm 入口 + preflight 第 50 条', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:zeri-tables']).toBe(`${CLI} scripts/audit_zelri_table_invariants.mjs`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain('scripts/audit_zelri_table_invariants.mjs');
  });
});
