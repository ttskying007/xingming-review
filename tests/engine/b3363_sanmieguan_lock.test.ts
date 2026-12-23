import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { judgeSanGuan, assessSanMieGuan } from '../../src/engine/qizheng/qizheng_xianlun_shensha';

/**
 * B3363 — 观星要诀「三灭关」限运线
 *
 * 语证 L1143：「三关者，初关中关末关是也…如有杀刃在初关者，其人必死于本月节之后也，
 *  如有杀刃在末关者，必死于本月节之前也，如有杀刃在中关者，必死于本月节之日也。」
 *
 * 口径：三关=限段前/中/后三等分（无度级入参的年龄近似）；杀刃=限宫内难星（八杀宫主）/仇星。
 * 诚：度级分关未用、七政煞表未取、必死原文仅作注记。
 */

const SRC = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_xianlun_shensha.ts'), 'utf8');
const ENG = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_liunian_engine.ts'), 'utf8');

describe('B3363 三灭关', () => {
  it('锁1：三等分关位（10 年段：24→34，26 初 ~ 30 中 ~ 33 末）', () => {
    expect(judgeSanGuan(24, 24, 34)).toBe('初关');
    expect(judgeSanGuan(26, 24, 34)).toBe('初关');
    expect(judgeSanGuan(28, 24, 34)).toBe('中关');
    expect(judgeSanGuan(30, 24, 34)).toBe('中关'); // 0.6
    expect(judgeSanGuan(31, 24, 34)).toBe('末关'); // 0.7
    expect(judgeSanGuan(33, 24, 34)).toBe('末关');
    expect(judgeSanGuan(23, 24, 34)).toBeNull();
    expect(judgeSanGuan(35, 24, 34)).toBeNull();
    expect(judgeSanGuan(24, 24, 24)).toBeNull();
  });

  it('锁2：初关见杀刃 → 应期「本月节之后」', () => {
    const r = assessSanMieGuan({ guan: '初关', limitGong: '子', shaStars: ['火星'] });
    expect(r).toHaveLength(1);
    expect(r[0].rule).toBe('三灭关');
    expect(r[0].verdict).toContain('本月节之后');
    expect(r[0].quote).toContain('杀刃在初关');
  });

  it('锁3：中关→当日；末关→节前', () => {
    expect(assessSanMieGuan({ guan: '中关', limitGong: '午', shaStars: ['土星'] })[0].verdict).toContain('本月节之日');
    expect(assessSanMieGuan({ guan: '末关', limitGong: '午', shaStars: ['土星'] })[0].verdict).toContain('本月节之前');
  });

  it('锁4：无限宫杀刃 → 不注', () => {
    expect(assessSanMieGuan({ guan: '初关', limitGong: '子', shaStars: [] })).toHaveLength(0);
  });

  it('锁5：引擎接线（judgeSanGuan + 难/仇星入限宫判定）', () => {
    expect(ENG).toContain('assessSanMieGuan({');
    expect(ENG).toContain('judgeSanGuan(year - birthYear + 1, period.startAge, period.endAge)');
    expect(ENG).toContain('chart.stars[n].derivedHouse === period.palaceName');
  });
});
