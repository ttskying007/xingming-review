import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianSuiqianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import { SUIQIAN_STARS } from '../../src/engine/ziwei/ziwei_misc_stars.ts';
import { DIZHI_INDEX } from '../../src/engine/ziwei/ziwei_stars.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B3278 — 紫微岁前凶曜冲合照命扩展锁（B2655 差距②三方会照口径定谳落地）
 *
 * 语证锚（《紫微斗数全书》希夷答玉蟾生死诀段，docs/gj/txt/ziwei_doushu_quanshu.txt L7172）：
 *   「再审流年太岁及流煞交合对冲之情……又遇丧、吊及白虎冲合五凶神，则其年当有性命之危，
 *   宜事紧加防范」——丧门/吊客/白虎三星与命宫成冲（对照）/合（三合）关系为古籍明文凶面，
 *   岁前凶曜引动首次获冲合照面语证（此前仅同宫直断 B2655/B2656）。
 * 红线裁剪：原句「性命之危」属生死终局判——寿元红线不装（B3213 卯运死先例），
 *   verdict 义理改写为厄象措辞「凶年灾厄加重宜紧加防范」，不含「性命/寿/夭」判语。
 * 判据：rel = (mingIdx - starIdx) mod 12；6=冲照、4|8=三合照；0（同宫）归 B2655/B2656 入命
 *   分支，此处排除防双计。
 * 安位：流年支本位起岁建顺行（同 B2655）。
 * 诚实化：纯注记不改评分（B2626/B2655 政策）。
 */

const ZHIS = '子丑寅卯辰巳午未申酉戌亥';

function buildChart(hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(1990, 6, 14));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: '庚', yearZhi: '午', gender: 'female',
  });
}

describe('B3278 岁前凶曜冲合照命扩展', () => {
  it('锁0：安位基准自锁——丧门+2/白虎+8/吊客+10（四飞星诀对照位系）', () => {
    expect(SUIQIAN_STARS.indexOf('丧门')).toBe(2);
    expect(SUIQIAN_STARS.indexOf('吊客')).toBe(10);
    expect(SUIQIAN_STARS.indexOf('白虎')).toBe(8);
  });

  it('锁1：白虎三合照命（1990 亥时盘命宫亥，未年白虎@卯 rel=8）', () => {
    const c = buildChart(7); // 命宫@亥(idx11)
    // 未年(idx7)：白虎=(7+8)%12=3=卯；rel=(11-3)%12=8 → 三合照
    const tags = detectLiunianSuiqianTrigger('未', c);
    const chong = tags.filter(t => t.includes('白虎') && t.includes('三合照'));
    expect(chong.length).toBe(1);
    expect(chong[0]).toContain('凶曜冲合照面');
    expect(chong[0]).toContain('希夷生死诀'); // 语证锚
    expect(chong[0]).not.toContain('性命'); // 红线：生死终局判不装
    expect(chong[0]).not.toContain('寿');
    expect(chong[0]).not.toContain('夭');
    // 同年吊客=(7+10)%12=5=巳 → rel=6 冲照也命中
    const diaoke = tags.filter(t => t.includes('吊客') && t.includes('冲照'));
    expect(diaoke.length).toBe(1);
  });

  it('锁2：丧门冲照命宫（命宫亥，卯年丧门@巳 rel=6）+ 同年白虎入命不双计', () => {
    const c = buildChart(7);
    // 卯年(idx3)：丧门=(3+2)%12=5=巳 → rel=(11-5)%12=6 冲照；白虎=11=亥 rel=0 → 入命族
    const tags = detectLiunianSuiqianTrigger('卯', c);
    const chong = tags.filter(t => t.includes('丧门') && t.includes('冲照'));
    expect(chong.length).toBe(1);
    expect(chong[0]).toContain('破害伤心之厄加重'); // 丧门通行义
    // 入命族同支照常产出（白虎入命）
    expect(tags.filter(t => t.includes('白虎入本命命宫')).length).toBe(1);
  });

  it('锁3：吊客三合照命（命宫亥，酉年吊客@未 rel=4）——吊客冲合面首获语证', () => {
    const c = buildChart(7);
    // 酉年(idx9)：吊客=(9+10)%12=7=未 → rel=4 三合照；白虎=(9+8)%12=5=巳 → rel=6 冲照
    const tags = detectLiunianSuiqianTrigger('酉', c);
    const dk = tags.filter(t => t.includes('吊客') && t.includes('三合照'));
    const bh = tags.filter(t => t.includes('白虎') && t.includes('冲照'));
    expect(dk.length).toBe(1);
    expect(bh.length).toBe(1);
    expect(bh[0]).toContain('血光刑伤之厄加重'); // 白虎通行义
  });

  it('锁4：全 12 支扫——入命族与冲合族零重叠（rel=0 恒归入命分支）', () => {
    const c = buildChart(7); // 命宫亥
    for (const z of ZHIS) {
      const tags = detectLiunianSuiqianTrigger(z, c);
      for (const t of tags) {
        if (t.includes('冲合照面')) {
          expect(t.includes('入本命命宫')).toBe(false); // 冲合族不带入命措辞
        }
      }
    }
    // 寅年（idx2）无任何命中：丧门=辰 rel=7 / 吊客=子 rel=11 / 白虎=戌 rel=1 全无
    expect(detectLiunianSuiqianTrigger('寅', c).length).toBe(0);
  });

  it('锁5：源码锚——B3278 冲合段+语证锚+红线裁剪注记在位', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B3278：凶曜冲合照命扩展');
    expect(src).toContain('吊及白虎冲合五凶神'); // L7172 语证逐字（跨行段接后半）
    expect(src).toContain('寿元红线不装'); // 红线裁剪注记
    expect(src).toContain('const SANGLIAO_BAIHU');
  });

  it('锁6：语料锚——L7172 原文与含性判语隔离', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf-8');
    expect(corpus).toContain('丧、吊及白虎冲合五凶神，则其年当有性命之危，宜事紧加防范');
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    // 引文只进语证锚注记，verdict 措辞层面不含终局判——取模板串所在行验证
    const tagStart = src.indexOf("`流年${star}${relText}本命命宫");
    const tagLine = src.slice(tagStart, src.indexOf('\n', tagStart));
    expect(tagLine).not.toContain('性命');
    expect(tagLine).toContain('灾厄加重宜紧加防范'); // 义理改写措辞在位
  });

  it('锁7：DIZHI_INDEX 对齐——冲合判据以宫序差为基', () => {
    expect(DIZHI_INDEX['亥']).toBe(11);
    expect(DIZHI_INDEX['卯']).toBe(3);
  });
});
