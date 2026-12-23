/**
 * B5091 —— 门店「龙门八大局」卡片：**空值直接拼进句子**（B3907 同族）
 *
 * 现场（2026-11-25，B5087 把 `inferWaterMouth` 的 `'未'` 改成空串之后暴露出来）：
 * | 位置 | 旧写法 | 后果 |
 * |---|---|---|
 * | 水口 | **根本不渲染** | 水口是龙门八局判「匹配/得分」的**决定性输入**，看不到就分不清“坐向不对”还是“水口不对” |
 * | 催财方 | `催财方{wealthDirection}` | 未匹配时 `wealthDirection` 是空串 ⇒ 句尾悬空成「催财方」 |
 *
 * B4430 口径：把文案抽成**纯函数单一真源**（写在 JSX 里的判据没法被真实驱动地测），面板只负责“插在哪”。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { waterMouthLabel, longmenMatchLabel } from '../../src/components/panels/store_longmen_summary.ts';
import { analyzeLongmenJu } from '../../src/engine/fengshui/yang/shop_site_extended.ts';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

describe('B5091 龙门八局卡片文案不许悬空', () => {
  it('锁1：水口头 —— 有值原样、无值写明“哪个输入缺了”', () => {
    expect(waterMouthLabel('申')).toBe('水口 申');
    expect(waterMouthLabel('')).toBe('水口 未判定（朝向不是二十四山之一）');
    expect(waterMouthLabel(null)).toBe('水口 未判定（朝向不是二十四山之一）');
    expect(waterMouthLabel(undefined)).toBe('水口 未判定（朝向不是二十四山之一）');
    expect(waterMouthLabel('   ')).toBe('水口 未判定（朝向不是二十四山之一）');
    // 反证：任何情况下都不许出现空 / undefined / null
    for (const v of ['', '   ', null, undefined]) {
      expect(waterMouthLabel(v as string)).not.toMatch(/水口\s*$|undefined|null/);
    }
  });

  it('锁2：匹配行 —— 未匹配时催财方不许悬空', () => {
    expect(longmenMatchLabel(true, '艮')).toBe('坐向匹配✓ · 催财方艮');
    expect(longmenMatchLabel(false, '艮')).toBe('未匹配 · 催财方艮');
    expect(longmenMatchLabel(false, '')).toBe('未匹配 · 催财方未判定');
    expect(longmenMatchLabel(false, null)).toBe('未匹配 · 催财方未判定');
  });

  it('锁3（行为·引擎侧）：朝向不是二十四山时 `waterMouth` 是空串（不是编出来的地支）', () => {
    const ok: any = analyzeLongmenJu('子', '午', undefined as any);
    expect(ok.waterMouth).toBeTruthy();
    expect(waterMouthLabel(ok.waterMouth)).not.toContain('未判定');
    for (const bad of ['北', '180', '']) {
      const r: any = analyzeLongmenJu('子', bad, undefined as any);
      expect(r.waterMouth, bad).toBe('');
      expect(waterMouthLabel(r.waterMouth)).toContain('未判定');
    }
  });

  it('锁4（接线）：面板用这两条纯函数，且不再有内联的悬空拼接', () => {
    const src = stripComments(fs.readFileSync('src/components/panels/FengshuiStoreLayoutPanel.tsx', 'utf8'));
    expect(src).toContain('waterMouthLabel(design.siteExtended.longmen.waterMouth)');
    expect(src).toContain('longmenMatchLabel(design.siteExtended.longmen.isMatched');
    // 旧的悬空写法必须消失
    expect(src).not.toContain('催财方{design.siteExtended.longmen.wealthDirection}');
  });
});
