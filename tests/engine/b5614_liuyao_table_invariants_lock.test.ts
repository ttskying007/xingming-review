/**
 * B5614 —— **六爻基础表外部锚**（八卦爻码 / 八宫 64 卦 / 纳甲 / 六神 / 五行生克）
 *
 * 这些表错了「单盘仍自洽」：排出的是**另一卦**（卦名/纳甲/六神整盘偏移），报告上看不出异常。
 * 本锁：①纯函数反证（改爻码/五行/卦名锚/纳甲/纳支/六神顺序/相生环 全部必须抓）；
 * ②真实表 0 违例（8×8 全表、64 名唯一、64 条经典锚逐条）；
 * ③`trigramNameOfCode` 与 `TRIGRAM_TO_HEXAGRAM` 两条出口与表一致；
 * ④`--json` 出口；⑤npm 入口 + preflight 第 52 条。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  checkLiuyaoTables, CLASSIC_TRIGRAMS, CLASSIC_HEXAGRAM_TRIGRAMS,
  CLASSIC_NAYIN_GAN, CLASSIC_NAYIN_ZHI_LOWER, CLASSIC_NAYIN_ZHI_UPPER,
  CLASSIC_LIUSHEN, CLASSIC_DAY_GAN_LIUSHEN, CLASSIC_SHENG, CLASSIC_KE,
} from '../../scripts/lib/liuyao_table_contract.mjs';
import {
  TRIGRAMS, EIGHT_PALACES, NAYIN_GAN, NAYIN_ZHI, NAYIN_ZHI_UPPER,
  LIU_SHEN_ORDER, DAY_GAN_LIUSHEN, TRIGRAM_TO_HEXAGRAM, trigramNameOfCode, codeTableGaps,
} from '../../src/engine/liuyao/hexagram_data.ts';
import { SHENG_MAP, KE_MAP } from '../../src/engine/bazi/bazi_wuxing_utils.ts';

const CLI = 'node_modules/tsx/dist/cli.mjs';
const ENV = { ...process.env, LIUYAO_TABLE_EVIDENCE: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5614-')), 't.json') };
const live = {
  trigrams: TRIGRAMS, palaces: EIGHT_PALACES,
  nayinGan: NAYIN_GAN, nayinZhiLower: NAYIN_ZHI, nayinZhiUpper: NAYIN_ZHI_UPPER,
  liuShen: LIU_SHEN_ORDER, dayGanLiuShen: DAY_GAN_LIUSHEN,
  sheng: SHENG_MAP, ke: KE_MAP, codeGaps: codeTableGaps,
};

describe('B5614 六爻基础表', () => {
  it('① 反证：7 类破坏都必须被抓（爻码/五行/卦名锚/纳甲/纳支/六神/相生）', () => {
    const bad = {
      ...live,
      trigrams: { ...TRIGRAMS, 乾: { ...TRIGRAMS.乾, code: 0b110, element: '木' } },
      palaces: {
        ...EIGHT_PALACES,
        乾宫: { ...EIGHT_PALACES.乾宫, hexagrams: EIGHT_PALACES.乾宫.hexagrams.map((h, i) => (i === 4 ? ['风地观', '乾', '坤'] : h)) },
      },
      nayinGan: { ...NAYIN_GAN, 震: ['庚', '辛'] },
      nayinZhiLower: { ...NAYIN_ZHI, 坤: ['未', '午', '卯'] },
      liuShen: ['青龙', '朱雀', '腾蛇', '勾陈', '白虎', '玄武'],
      sheng: { ...SHENG_MAP, 金: '火' },
    };
    const rules = new Set(checkLiuyaoTables(bad).violations.map((v: { rule: string }) => v.rule));
    for (const r of ['trigram_code', 'trigram_element', 'hexagram_anchor', 'nayin_gan', 'nayinZhiLower', 'liushen_order', 'sheng_map']) {
      expect(rules.has(r), `未抓到 ${r}`).toBe(true);
    }
  });

  it('② 真实表 0 违例 + 结构计数（8×8 全表 / 64 名唯一 / 64 锚）', () => {
    const r = checkLiuyaoTables(live);
    expect(r.violations).toEqual([]);
    expect(r.stats.trigrams).toBe(8);
    expect(r.stats.palaces).toBe(8);
    expect(r.stats.hexagrams).toBe(64);
    expect(r.stats.uniqueNames).toBe(64);
    expect(r.stats.codeGaps).toEqual([]);
  });

  it('③ 外部锚逐条：8 卦爻码/五行/卦符、64 卦名↔上下卦、纳甲、六神、生克', () => {
    for (const [n, e] of Object.entries(CLASSIC_TRIGRAMS)) {
      expect({ code: TRIGRAMS[n].code, element: TRIGRAMS[n].element, symbol: TRIGRAMS[n].symbol }).toEqual(e);
    }
    for (const [h, [u, l]] of Object.entries(CLASSIC_HEXAGRAM_TRIGRAMS)) {
      expect(TRIGRAM_TO_HEXAGRAM[`${u}-${l}`]).toBe(h);
    }
    for (const g of Object.keys(CLASSIC_NAYIN_GAN)) {
      expect(NAYIN_GAN[g]).toEqual(CLASSIC_NAYIN_GAN[g]);
      expect(NAYIN_ZHI[g]).toEqual(CLASSIC_NAYIN_ZHI_LOWER[g]);
      expect(NAYIN_ZHI_UPPER[g]).toEqual(CLASSIC_NAYIN_ZHI_UPPER[g]);
    }
    expect(LIU_SHEN_ORDER).toEqual([...CLASSIC_LIUSHEN]);
    for (const [g, i] of Object.entries(CLASSIC_DAY_GAN_LIUSHEN)) expect(DAY_GAN_LIUSHEN[g]).toBe(i);
    expect(SHENG_MAP).toEqual({ ...CLASSIC_SHENG });
    expect(KE_MAP).toEqual({ ...CLASSIC_KE });
    // 爻码 → 卦名出口：8 个全解析，越界返回 null（B3950 口径）
    for (const [n, e] of Object.entries(CLASSIC_TRIGRAMS)) expect(trigramNameOfCode(e.code)).toBe(n);
    expect(trigramNameOfCode(8)).toBeNull();
    expect(trigramNameOfCode(Number.NaN)).toBeNull();
  });

  it('④ --json 出口可解析且 0 违例', () => {
    const stdout = execFileSync(process.execPath, [CLI, 'scripts/audit_liuyao_table_invariants.mjs', '--json'], { encoding: 'utf8', env: ENV });
    const j = JSON.parse(stdout.slice(stdout.indexOf('{'))) as { ok: boolean; violationCount: number; hexagrams: number; anchors: number };
    expect(j.ok).toBe(true);
    expect(j.violationCount).toBe(0);
    expect(j.hexagrams).toBe(64);
    expect(j.anchors).toBe(64);
  }, 60_000);

  it('⑤ npm 入口 + preflight 第 52 条', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:liuyao-tables']).toBe(`${CLI} scripts/audit_liuyao_table_invariants.mjs`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain('scripts/audit_liuyao_table_invariants.mjs');
  });
});
