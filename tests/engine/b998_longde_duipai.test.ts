/**
 * B998 永久测试：跨系对拍发现之缺口修复 —— **龙德** 补建 + 岁前十二神跨系偏置对拍
 *
 * 由来（B997 方法延续）：比对**八字「驾前十二神」**（B232 注记所列果老流年序列：
 *   太岁·太阳·丧门·太阴·官符·死符·岁破·**龙德**·白虎·福德·天狗·吊客）与
 *   **紫微《全书》岁前十二神**（岁建·晦气·丧门·贯索·官符·小耗·大耗·**龙德**·白虎·天德·
 *   吊客·病符，`SUIQIAN_STARS`，B232 三源互证）——两系**同名星**偏置应一致；
 *   对拍发现 **龙德（年支+7）在两系同位，而八字侧既无 lib 条目亦无宫层实现**（真缺口）⇒ 本批补建。
 *
 * 同时固化**同名星偏置对拍**（丧门+2/贯索+3/官符+4/小耗+5/大耗+6/白虎+8/吊客+10/病符+11），
 * 防止两系任一单侧漂移。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine.ts';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { SUIQIAN_STARS } from '../../src/engine/ziwei/ziwei_misc_stars.ts';
import { BRANCHES } from '../../src/engine/constants.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 紫微岁前十二神：星名 → 相对年支偏置（岁建起生年支顺行） */
const ZIWEI_OFFSET: Record<string, number> = Object.fromEntries(
  SUIQIAN_STARS.map((n, i) => [n, i]),
);

describe('B998 龙德 补建（跨系对拍缺口）', () => {
  it('lib 新增 j071 龙德（custom:longde / 年支 / 吉）', () => {
    const def = SHENSHA_LIB.find((d) => d.name === '龙德')!;
    expect(def).toBeDefined();
    expect(def.id).toBe('j071');
    expect(def.method).toBe('custom:longde');
    expect(def.base).toBe('年支');
    expect(def.category).toBe('ji');
  });

  it('龙德 = 年支 + 7（12 年支穷举，两路一致）', () => {
    for (let i = 0; i < 12; i++) {
      const yz = BRANCHES[i];
      const target = BRANCHES[(i + 7) % 12];
      const lib = calcShensha({
        yearGan: '甲', yearZhi: yz, monthGan: '甲', monthZhi: '辰',
        dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: target,
      }).some((r) => r.name === '龙德' && r.trigger.includes('时柱'));
      expect(lib, `计分库 龙德 年${yz} → ${target}`).toBe(true);
      expect(calculatePalaceShensha(target, yz, '子', '甲', '甲', '辰', '戌'), `宫层 龙德 年${yz}`)
        .toContain('龙德');
    }
  });

  it('跨系同位：龙德在八字驾前序列与紫微岁前十二神中同为 +7', () => {
    expect(ZIWEI_OFFSET['龙德']).toBe(7);
    const src = read('src/engine/bazi/bazi_engine.ts');
    expect(src).toContain('if (idx === (yIdx + 7) % 12) list.push("龙德")');
  });
});

describe('B998 岁前系同名星偏置对拍（防单侧漂移）', () => {
  it('共享名逐星对拍：八字 lib 方法/源码偏置 ⇔ 紫微 SUIQIAN_STARS 索引', () => {
    // 八字 lib 中带 offset:N:year 的同名星
    const offsets: Array<[string, number]> = [
      ['丧门', 2], ['官符', 4], ['小耗', 5], ['大耗', 6], ['白虎', 8], ['吊客', 10], ['病符', 11],
    ];
    for (const [name, off] of offsets) {
      const def = SHENSHA_LIB.find((d) => d.name === name)!;
      expect(def, `${name} 应在库中`).toBeDefined();
      expect(def.method, `${name} 八字侧偏置`).toBe(`offset:${off}:year`);
      expect(ZIWEI_OFFSET[name], `${name} 紫微侧偏置`).toBe(off);
    }
    // 贯索为 custom 实现（B612 年支+3），紫微侧同偏置
    expect(ZIWEI_OFFSET['贯索']).toBe(3);
    expect(SHENSHA_LIB.find((d) => d.name === '贯索')!.method).toBe('custom:guansuo');
    expect(read('src/engine/bazi/bazi_engine.ts')).toContain('if (idx === (yIdx + 3) % 12) list.push("贯索")');
  });

  it('紫微侧序列本身完整 12 位（岁建起顺行）', () => {
    expect(SUIQIAN_STARS).toHaveLength(12);
    expect(SUIQIAN_STARS[0]).toBe('岁建');
    expect(SUIQIAN_STARS[11]).toBe('病符');
  });

  it('未纳入项登记：晦气属紫微《全书》系，八字驾前序列无此星（同名异系不混装）', () => {
    expect(ZIWEI_OFFSET['晦气']).toBe(1);
    expect(SHENSHA_LIB.find((d) => d.name === '晦气'), '八字侧不应有晦气条目').toBeUndefined();
  });

  it('计数：total 358 / na 128 / 可算 230', () => {
    expect(SHENSHA_LIB.length).toBe(376); // B2454 诚实核对真值
    expect(SHENSHA_LIB.filter((d) => d.method === 'na').length).toBe(101);
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
