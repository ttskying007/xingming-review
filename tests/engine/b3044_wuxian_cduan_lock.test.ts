/**
 * B3044 巫咸撮要第三切片锁（C 段「平生显迹用神败衰」段 L369965+）
 * ① 触发：魁罡冲克（日柱魁罡×辰戌冲）/阳火墓绝（丙日戌亥）/阴火生养（丁日酉戌）/
 *    时临鬼地（时支藏官煞+干无印食伤）/壬趋艮位（壬日寅时+亥月贫论分支）；
 * ② verbatim 语证锚（OCR 变体：尅=克/絶=绝/隂=阴）；
 * ③ 诚实登记面：用神败衰×禄马权重/时柱句群（另批）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessWuXianCuoyao } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';

const ROOT = resolve(__dirname, '../..');
const TONGHUI = readFileSync(resolve(ROOT, 'docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
const MODULE = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_wuxian_cuoyao.ts'), 'utf-8');

const P = (gan: string, zhi: string) => ({ gan, zhi });

describe('b3044 巫咸撮要第三切片', () => {
  it('①魁罡冲克：庚戌日+辰戌并见', () => {
    const r = assessWuXianCuoyao([P('甲', '辰'), P('丙', '子'), P('庚', '戌'), P('壬', '戌')], '庚');
    const hit = r.find((h) => h.grid === '魁罡冲克');
    expect(hit).toBeTruthy();
    expect(hit!.quote).toBe('魁罡相逢冲尅多遭刑狱');
    // 魁罡日无辰戌冲→不触发
    const no = assessWuXianCuoyao([P('甲', '申'), P('丙', '子'), P('庚', '戌'), P('壬', '午')], '庚');
    expect(no.find((h) => h.grid === '魁罡冲克')).toBeUndefined();
  });

  it('②阳火墓绝：丙日+戌（墓）/亥（绝）', () => {
    const r = assessWuXianCuoyao([P('甲', '戌'), P('乙', '亥'), P('丙', '子'), P('庚', '寅')], '丙');
    const hit = r.find((h) => h.grid === '阳火墓绝');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('墓');
    expect(hit!.verdict).toContain('绝');
    expect(hit!.quote).toBe('阳火死于墓絶性凶顽多为酷吏');
  });

  it('③阴火生养：丁日+酉（长生）/戌（养）', () => {
    const r = assessWuXianCuoyao([P('庚', '戌'), P('丁', '亥'), P('丁', '酉'), P('庚', '子')], '丁');
    const hit = r.find((h) => h.grid === '阴火生养');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('长养');
    expect(hit!.quote).toBe('隂火生于长养人丰厚当为富豪');
  });

  it('④时临鬼地：甲日+丑时（藏辛官）+干无水火（无印食伤）→触发；癸=印透→不触发', () => {
    const hit = assessWuXianCuoyao([P('戊', '辰'), P('己', '巳'), P('甲', '辰'), P('辛', '丑')], '甲')
      .find((h) => h.grid === '时临鬼地');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('无制多贫');
    const no = assessWuXianCuoyao([P('戊', '辰'), P('己', '巳'), P('甲', '辰'), P('癸', '丑')], '甲')
      .find((h) => h.grid === '时临鬼地');
    expect(no).toBeUndefined();
  });

  it('⑤壬趋艮位：壬日寅时→发资财；亥月→贫论分支', () => {
    const fa = assessWuXianCuoyao([P('庚', '子'), P('戊', '子'), P('壬', '申'), P('壬', '寅')], '壬')
      .find((h) => h.grid === '壬趋艮位');
    expect(fa).toBeTruthy();
    expect(fa!.verdict).toContain('发资财');
    const pin = assessWuXianCuoyao([P('辛', '丑'), P('己', '亥'), P('壬', '申'), P('壬', '寅')], '壬')
      .find((h) => h.grid === '壬趋艮位');
    expect(pin!.verdict).toContain('当以贫论');
  });

  it('⑥verbatim 语证锚+诚实登记注记', () => {
    expect(TONGHUI.includes('魁罡相逢冲尅多遭刑狱建禄无财刑制定为奴婢阳火死于墓絶性凶顽多为酷吏隂火生于长养人丰厚当为富豪')).toBe(true);
    expect(TONGHUI.includes('时临鬼地无制多贫运至财官无刑必发')).toBe(true);
    expect(TONGHUI.includes('壬趋艮位遇之则发资财')).toBe(true);
    expect(TONGHUI.includes('六壬趋艮逢亥月当以贫论')).toBe(true);
    expect(MODULE).toContain('用神败衰×禄马权重组');
    expect(MODULE).toContain('B3044');
  });
});
