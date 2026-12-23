/**
 * B3920 — 日干/年干缺失：不许按「甲」算吉时、也不许按甲年判流年变曜吉凶
 *
 * ①门店：`(input.ownerBazi?.day ?? '甲').charAt(0)` ⇒ 没给日干也会调 `recommendHoursForEvent('甲','开业')`，
 *   产出一整套"巳时 78 分/宜开业"的具体建议 —— 而时辰吉凶**逐日干而异**，甲的吉时对乙日未必吉。
 * ②七政流年：`chart.bazi?.year?.gan ?? "甲"` ⇒ 年干缺失时按**甲年四化**判 `huaJi/huaXiong`（流年吉凶）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SHOP = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');
const QZ = fs.readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf8');

describe('B3920 日干/年干缺失', () => {
  it('锁1：门店源码不再有 `?? \'甲\'` 的日干兜底，且 recommendedHours 有"无日干 ⇒ 空"分支', () => {
    expect(SHOP.includes("(input.ownerBazi?.day ?? '甲')")).toBe(false);
    expect(SHOP).toContain('无日干 ⇒ 空（不编吉时）');
  });

  it('锁2：七政流年两处年干兜底消失（空串走「未判定」）', () => {
    expect(QZ.includes('chart.bazi?.year?.gan ?? "甲"')).toBe(false);
    const hits = QZ.match(/chart\.bazi\?\.year\?\.gan \?\? ""/g) ?? [];
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });

  it('锁3：空串语义在上游成立（getBianYaoTable 对空串返回「未判定」）', async () => {
    const { getBianYaoTable } = await import('../../src/engine/qizheng/qizheng_bianyao.ts');
    expect(Object.values(getBianYaoTable('')).every((v) => v === '未判定')).toBe(true);
  });
});
