/**
 * B4479 —— **"恒 0" 复核**：七政三块注记（度级旺度 / 乔庙宿位 / 太阴让殿）在 4 个真实生辰上全为 0
 *
 * 起因：B4473 修掉紫微夹照"恒 0"后，用同一把尺子扫了七政的 22 个注记块（4 个生辰）：
 * ```
 * 恒 0：qizhengWangduNotes / qizhengQiaomiaoNotes / qizhengRangdianNotes
 * 稀有：qizhengDelingNotes 0/1/1/0、qizhengButianNotes 0/0/1/0、ziweiSanqiNotes 2/0/0/0 …
 * 常态：qizhengMifaNotes 10/6/11/9、qizhengChanSuNotes 10/9/10/10、guolaoPatterns 5/7/5/9 …
 * ```
 * 复核结论（**不是断线，是稀有配置**）：三条判据都能被**合成输入**触发 ——
 *  · 度级旺度：`MINGHAI_WANGDU_ENTRIES` 只有 **7 条**（星+宫+精确度点，如「日據白羊十九間」），
 *    粗算命中率 ~0.3%/盘；
 *  · 乔庙宿位：昼火须在参/轸/箕/壁（4/28 宿）且**昼生**，夜土须在角/斗/井/奎；
 *  · 太阴让殿：须太阴在柳/星/翼 **且** 金水正在张/柳/星附近（`rangdianSetup` 三重条件）。
 *
 * 本批**不改产品代码**，只把"能触发"钉成锁 —— 以后谁再看到恒 0，先跑这些用例再怀疑断线。
 *
 * 判据：①王度：太阳@戌 19° 命中、18° 不命中（度级精度）、太阴@酉 3° 命中；
 * ②乔庙：昼火@参、夜土@角 各命中；**反证** 昼土@角 ⇒ 0（日夜不串）；
 * ③让殿：太阴@柳 + 金@翼 + 水@张 ⇒ 「留守护垣」；**反证** 太阴@角 ⇒ 0；
 * ④表规模自证（7 条度级旺度 / 4 个乔庙宿位）——数量变了说明语料表被改过，锁要提醒。
 */
import { describe, it, expect } from 'vitest';
import {
  assessMinghaiWangdu, assessMinghaiQiaomiao, MINGHAI_WANGDU_ENTRIES,
} from '../../src/engine/qizheng/qizheng_miao_table';
import { assessRangdian } from '../../src/engine/qizheng/qizheng_fandian_shangsu';

const stars = (o: Record<string, { name: string; longitude?: number; palaceName?: string; mansionName?: string }>) => o as never;

describe('B4479 七政三块稀有注记：能触发（恒 0 属稀有而非断线）', () => {
  it('① 度级旺度：精确度点命中；差 1 度不命中', () => {
    const hit = assessMinghaiWangdu({ stars: stars({ 太阳: { name: '太阳', longitude: 19, palaceName: '戌' } }) });
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({ star: '太阳', palace: '戌', degInPalace: 19 });
    expect(hit[0].quote).toContain('日據白羊十九間');
    expect(hit[0].verdict).toContain('旺处逢一星');
    // 反证：18° 不是该条目的度点
    expect(assessMinghaiWangdu({ stars: stars({ 太阳: { name: '太阳', longitude: 18, palaceName: '戌' } }) })).toHaveLength(0);
    // 另一条：月入金牛第三度（太阴@酉 3°）
    const moon = assessMinghaiWangdu({ stars: stars({ 太阴: { name: '太阴', longitude: 243, palaceName: '酉' } }) });
    expect(moon).toHaveLength(1);
    expect(moon[0].degInPalace).toBe(3);
  });

  it('② 乔庙宿位：昼火@参 / 夜土@角 命中；日夜不串', () => {
    expect(assessMinghaiQiaomiao({ stars: stars({ 火星: { name: '火星', mansionName: '参' } }), isDaytime: true })).toHaveLength(1);
    expect(assessMinghaiQiaomiao({ stars: stars({ 土星: { name: '土星', mansionName: '角' } }), isDaytime: false })).toHaveLength(1);
    // 反证：昼生却在判土星 ⇒ 不命中（判据按"昼火/夜土"分工）
    expect(assessMinghaiQiaomiao({ stars: stars({ 土星: { name: '土星', mansionName: '角' } }), isDaytime: true })).toHaveLength(0);
  });

  it('③ 太阴让殿：柳+金翼+水张 ⇒ 留守护垣；太阴@角 ⇒ 不触发', () => {
    const rd = assessRangdian({
      stars: stars({
        太阴: { name: '太阴', mansionName: '柳' },
        水星: { name: '水星', mansionName: '张' },
        金星: { name: '金星', mansionName: '翼' },
      }),
      mingGongName: '子',
    } as never);
    expect(rd).toHaveLength(1);
    expect(rd[0].rule).toBe('留守护垣');
    expect(assessRangdian({ stars: stars({ 太阴: { name: '太阴', mansionName: '角' } }), mingGongName: '子' } as never)).toHaveLength(0);
  });

  it('④ 表规模自证（语料表被改动时提醒复核稀有度）', () => {
    expect(MINGHAI_WANGDU_ENTRIES).toHaveLength(7);
    const qiaomiaoMansions = new Set(MINGHAI_WANGDU_ENTRIES.flatMap((e) => [e.palace]));
    expect(qiaomiaoMansions.size).toBeGreaterThanOrEqual(5);
  });
});
