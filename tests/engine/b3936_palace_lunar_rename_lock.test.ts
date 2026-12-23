/**
 * B3936 — 两对"同名不同表/不同返回类型"的函数改名（B3924 裁定的最后两项）
 *
 * ①`getPalaceName`：门店九宫名（`shop_layout_engine`）vs 紫白飞星宫名（`yuefeixing`）
 *   ⇒ `shopPalaceName` / `yuefeixingPalaceName`（barrel 保留旧别名 `getPalaceName`）。
 * ②`solarToLunar`：`(y,m,d) => string`（展示标签，`date_selection/utils`）
 *   vs `(date) => LunarDate`（结构体，`date_selection_engine`）⇒ 前者改名 `lunarLabel`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { shopPalaceName } from '../../src/engine/fengshui/yang/shop_layout_engine.ts';
import { yuefeixingPalaceName } from '../../src/engine/fengshui/yang/yuefeixing.ts';
import { lunarLabel } from '../../src/engine/date_selection/utils.ts';

const SHOP = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');
const YF = fs.readFileSync('src/engine/fengshui/yang/yuefeixing.ts', 'utf8');
const UTILS = fs.readFileSync('src/engine/date_selection/utils.ts', 'utf8');
const BARREL = fs.readFileSync('src/engine/fengshui/yang/index.ts', 'utf8');

describe('B3936 宫名/农历标签改名', () => {
  it('锁1：新名唯一，旧名不再在源文件 export', () => {
    expect(/export function shopPalaceName\(/.test(SHOP)).toBe(true);
    expect(/export function yuefeixingPalaceName\(/.test(YF)).toBe(true);
    expect(/export function getPalaceName\(/.test(SHOP)).toBe(false);
    expect(/export function getPalaceName\(/.test(YF)).toBe(false);
    expect(/export function lunarLabel\(/.test(UTILS)).toBe(true);
    expect(/export function solarToLunar\(/.test(UTILS)).toBe(false);
  });

  it('锁2：行为不变（门店宫名 / 紫白宫名 / 农历标签）', () => {
    expect(shopPalaceName(1)).toBe('坎位(北)');
    expect(shopPalaceName(5)).toBe('中宫');
    expect(shopPalaceName(99)).toBe(''); // B3906：不冒用中宫
    expect(typeof yuefeixingPalaceName(1)).toBe('string');
    expect(lunarLabel(2024, 6, 10)).toBe('五月初五');
  });

  it('锁3：barrel 保留旧别名（外部契约不变）', () => {
    expect(BARREL).toContain('yuefeixingPalaceName as getPalaceName');
  });
});
