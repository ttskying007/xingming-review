/**
 * B3935 — `houTian` ×2 同名不同义：后天命卦 vs 后天数
 *
 * ①`dading_shaozi.houTian`：`(p, sex, tianMingNum, diMingNum, renMingNum, tian, di) => HoutianResult`
 *   —— 邵子河洛**后天命卦**（gua/dong/bian）。
 * ②`dading_yuncheng.houTian`：`(zhongTianValue, gzArr) => TianShuResult`
 *   —— 大定**后天数**（中天数 + 四柱纳音成数之和）。
 *
 * 入参、返回、所属体系全不同 ⇒ 改名 `houTianGua` / `houTianShu`；barrel 保留旧别名 `szHouTian`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SZ = fs.readFileSync('src/engine/dading/dading_shaozi.ts', 'utf8');
const YC = fs.readFileSync('src/engine/dading/dading_yuncheng.ts', 'utf8');
const BARREL = fs.readFileSync('src/engine/dading/index.ts', 'utf8');

describe('B3935 houTian 改名', () => {
  it('锁1：两个新名各自唯一，旧名不再 export', () => {
    expect(/export function houTianGua\(/.test(SZ)).toBe(true);
    expect(/export function houTianShu\(/.test(YC)).toBe(true);
    expect(/export function houTian\(/.test(SZ)).toBe(false);
    expect(/export function houTian\(/.test(YC)).toBe(false);
  });

  it('锁2：barrel 保留旧别名（外部契约不变）', () => {
    expect(BARREL).toContain('houTianGua as szHouTian,');
  });

  it('锁3：实现注释写明两者区别（命卦 / 数）', () => {
    expect(SZ).toContain('后天命卦');
    expect(YC).toContain('后天数');
  });
});
