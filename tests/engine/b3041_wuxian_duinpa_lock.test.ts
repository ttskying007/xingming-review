/**
 * B3041 巫咸撮要余段考证定谳锁（卷十 L367615-372269 收尾盘查）
 * ① 「火防无礼」OCR 定谳=「妨」形讹：同段互文（木败不仁/金衰寡义/水浊失智之人）+
 *    L224473「火主礼自絶则无礼」+卷十二 L419784「火主礼」——「火妨害无礼之軰（人）」句式；
 * ② 神煞组合句 12 锚同象在库定谳（煞化印=B2141 杀印相生/财旺生官=B1841 正财篇）；
 * ③ 下一片候选登记：扶官扶煞/合正合偏（官煞同来治理细法）+暗中藏煞/空中祸害
 *    （藏煞×空亡组合）——B2375 混杂域细法语境。
 * ④ 五行德性句群失地口径未定谳（十二长生绝位 vs 五行计数弱势）——维持登记不装。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');
const TONGHUI = readFileSync(resolve(ROOT, 'docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
const MODULE = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_wuxian_cuoyao.ts'), 'utf-8');
const REPORT = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');

describe('b3041 巫咸撮要余段考证定谳', () => {
  it('①「火防无礼」语证存在+定谳注记在模块头注', () => {
    expect(TONGHUI.includes('火防无礼之軰')).toBe(true);
    expect(TONGHUI.includes('木败不仁而妄作')).toBe(true);
    expect(TONGHUI.includes('水浊失智之人')).toBe(true);
    // 互文语证
    expect(TONGHUI.includes('火主礼自絶则无礼')).toBe(true);
    expect(TONGHUI.includes('火主礼')).toBe(true);
    // 模块头注定谳
    expect(MODULE).toContain('「火防」定谳=「妨」形讹');
    expect(MODULE).toContain('失地口径（十二长生绝位 vs 五行计数弱势）未定谳');
  });

  it('②神煞组合句同象在库（B2141 杀印相生/B1841 财旺生官）', () => {
    expect(REPORT).toContain('B2141 人鉴论批一（杀印相生');
    expect(REPORT).toContain('财旺生官）');
    expect(MODULE).toContain('B2141');
    expect(MODULE).toContain('B1841');
  });

  it('③下一片候选登记（扶官扶煞/合正合偏/暗中藏煞/空中祸害语证在原文）', () => {
    expect(TONGHUI.includes('要知扶官扶煞')).toBe(true);
    expect(TONGHUI.includes('须知合正合偏')).toBe(true);
    expect(TONGHUI.includes('暗中藏煞须明月下用神')).toBe(true);
    expect(TONGHUI.includes('必受空中祸害')).toBe(true);
    expect(MODULE).toContain('扶官扶煞/合正合偏');
    expect(MODULE).toContain('暗中藏煞/空中祸害');
  });
});
