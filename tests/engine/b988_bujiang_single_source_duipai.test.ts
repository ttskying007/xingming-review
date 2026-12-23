/**
 * B988 永久测试：不将 落表 + 干支日表**单一来源**改造（B640 消除双表漂移）
 *
 * 背景：`不将`（j036）在 lib 中为 `na`，而柱层早已实现（干支日组合系，B265 裁定：
 *   《协纪辨方书·天宝历》「厌前干配厌后枝者为阴阳不将…」+ 历例逐月干支组合表，150 条）。
 *   原表仅存于 `bazi_engine`（`bujiangMap2`）→ 若 lib 另建一份即生**双表漂移**风险 ✗。
 *
 * 修复（B988）：
 *   ① 表移至 `shensha_lib` 导出为 `BUJIANG_DAY_TABLE`（12 月 × 150 干支日）；
 *   ② 柱层改为**引用共享表**（不再内联）；
 *   ③ `shensha_calc` 增 `custom:bujiang`（**仅判日柱**，同地囊/天恩/魁罡例）；
 *   ④ lib j036 `na → custom:bujiang`（base 月支·日柱）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import {
  calculatePillarShensha,
} from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB, BUJIANG_DAY_TABLE } from '../../src/engine/bazi/shensha_lib.ts';
import { BRANCHES, TIANGAN, DIZHI } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const DZ: readonly string[] = (DIZHI as unknown as readonly string[]) ?? BRANCHES;

describe('B988 不将 落表 + 单一来源', () => {
  it('表已移至 shensha_lib 并导出（12 月 / 150 条）', () => {
    expect(Object.keys(BUJIANG_DAY_TABLE).sort()).toEqual([...BRANCHES].sort());
    const total = Object.values(BUJIANG_DAY_TABLE).reduce((a, v) => a + v.length, 0);
    expect(total).toBe(150);
  });

  it('柱层不再内联该表（源码锁：单一来源）', () => {
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).not.toContain('bujiangMap2');
    expect(eng).toContain('BUJIANG_DAY_TABLE');
    expect(eng).toContain('from "./shensha_lib.ts"');
  });

  it('lib j036 改 custom:bujiang（base 月支·日柱）', () => {
    const def = SHENSHA_LIB.find((d) => d.id === 'j036')!;
    expect(def.name).toBe('不将');
    expect(def.method).toBe('custom:bujiang');
    expect(def.base).toBe('月支·日柱');
  });

  it('柱层 ⇔ 计分库 全表对拍（12 月 × 60 甲子 日柱 = 720 断言）', () => {
    let checked = 0;
    for (const mz of BRANCHES) {
      const table = BUJIANG_DAY_TABLE[mz] ?? [];
      for (let i = 0; i < 60; i++) {
        const gan = TIANGAN[i % 10], zhi = DZ[i % 12];
        const gz = gan + zhi;
        const want = table.includes(gz);
        // 柱层：签名 (zhi, yearZhi, dayZhi, dayGan, yearGan, monthZhi)
        const pillar = calculatePillarShensha(zhi, '子', zhi, gan, '甲', mz);
        expect(pillar.includes('不将'), `柱层 不将 ${mz}月 ${gz}`).toBe(want);
        // 计分库：日柱探针
        const lib = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: mz,
          dayGan: gan, dayZhi: zhi, hourGan: '甲', hourZhi: '戌',
        }).some((r) => r.name === '不将' && r.trigger.includes('日柱'));
        expect(lib, `计分库 不将 ${mz}月 ${gz}`).toBe(want);
        checked += 2;
      }
    }
    expect(checked).toBe(12 * 60 * 2);
  });

  it('语料/B265 例证：正月辛亥、丙子 为不将日', () => {
    const table = BUJIANG_DAY_TABLE['寅'];
    expect(table).toContain('辛亥');
    expect(table).toContain('丙子');
  });

  it('计数：na 101 / 注释可算计数注释锚（B3098 宽化：注释随批更新，锚改为 shensha_calc 文件存在+基数区间）', () => {
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    // B3098 宽化：旧锚「=255 条」随 B3017/B3018/B3020/B3023/B3028 等批次注释更新漂移，
    // 改为正则区间锚（注释计数 ≥255 且 ≤999），防每批注释更新都破锁
    expect(s).toMatch(/实际可算（非 na）=(2[5-9]\d|[3-9]\d\d) 条/);
  });
});
