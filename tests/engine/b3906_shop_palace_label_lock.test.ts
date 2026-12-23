/**
 * B3906 — 门店：宫位名查不到时不许当中宫；五行未解析时不许造化解物
 *
 * ①`shopPalaceName(id): names[id] || '中宫'` —— 非法宫位号会让建议变成
 *   「收银台建议置于**中宫**」：中宫不是能摆收银台的方位，而且这是一条**可执行**的错建议。
 * ②`getRemedyItem`：`WUXING_SHENG[element] || '金'` ⇒ 缺少五行时按"泄用金"给出**铜葫芦/铜钱**等具体化解物。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { shopPalaceName, palaceLabel, shopPalaceFallbacks } from '../../src/engine/fengshui/yang/shop_layout_engine.ts'; // B3936 改名

const SRC = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');

describe('B3906 门店宫位/化解物', () => {
  it('锁1：合法宫位照常（含 5 = 中宫这一格）', () => {
    expect(shopPalaceName(1)).toBe('坎位(北)');
    expect(shopPalaceName(9)).toBe('离位(南)');
    expect(shopPalaceName(5)).toBe('中宫');
    expect(palaceLabel(5)).toBe('中宫');
  });

  it('锁2：非法宫位 ⇒ 空串 + 显示为「未知宫位(id)」，不再冒用中宫', () => {
    shopPalaceFallbacks.length = 0;
    expect(shopPalaceName(99)).toBe('');
    expect(palaceLabel(99)).toBe('未知宫位(99)');
    expect(palaceLabel(0)).not.toBe('中宫');
    expect(shopPalaceFallbacks).toContain('palace:99');
  });

  it('锁3：源码里不见"宫位落中宫"兜底，也能看到化解物的五行守卫', () => {
    expect(SRC.includes("return names[id] || '中宫';")).toBe(false);
    expect(SRC).toContain('未知宫位');
    expect(SRC.includes("WUXING_SHENG[element] || '金'")).toBe(false);
    expect(SRC).toContain('化解物待定（五行未解析）');
  });
});
