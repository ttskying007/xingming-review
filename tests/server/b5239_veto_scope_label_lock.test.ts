/**
 * B5239 —— **标题与内容不一致：`audit_judgement_trigger_rate` 量的是 `veto.reasons`，不是"所有判据"**
 *
 * 现场：`reasonStats` 只从 `p.veto?.reasons` 累加 ⇒ **软判据（只扣分不否决）一条都不会出现**。
 * 12 地块跑出来只有「路反弓 / 明堂不纳气」两行，标题却写"判据触发率"
 * ⇒ 读者会把 0 行读成"引擎就只有这两条判据"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/audit_judgement_trigger_rate.mjs', 'utf8');

describe('B5239 硬否决口径标注', () => {
  it('① 标题写明"硬否决（veto）"且声明不含软判据', () => {
    expect(SRC).toContain('硬否决（veto）触发率');
    expect(SRC).toContain('不含软判据扣分');
  });

  it('② 反证·数据来源确实只有 veto（标题这么写是有依据的，不是谦虚）', () => {
    expect(SRC).toContain('p.veto?.reasons ?? []');
    // 除 veto 外，reasonStats 不得再吃别的来源
    /**
     * B5270：切片原来取到 `const det = `，而 B5240 之后中间夹了**软判据汇总**（合法提到 scoreBreakdowns）
     * ⇒ 是**切片太宽**造成的假红。现只取 veto 聚合那一行。
     */
    const i = SRC.indexOf('const reasons = {}');
    const seg = SRC.slice(i, SRC.indexOf(String.fromCharCode(10) + '  /**', i));
    expect(seg).not.toMatch(/score|deduct|penalt/i);
  });

  it('③ 互补检查必须被点名（软判据由 B4047 恒定字段检查兜）', () => {
    expect(SRC).toContain('跨地块恒定字段');
    expect(SRC).toContain('B4047');
  });
});
