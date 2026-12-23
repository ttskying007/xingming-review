/**
 * B3904 — 流年煞标注：算不出方位时不许**画在正北**
 *
 * 旧写法 `(DIR_ANGLES[dir] || 0)`：空串/未知方位 ⇒ 角度 0 = 正北 ⇒ 一个算不出来的
 * 「太岁 / 三煞 / 五黄廉贞 / 二黑病符 / 曜煞」会在**正北方**画出一个红色凶标。
 * 同族的年份问题已由 B3884 修（负年份 `% 9` ⇒ 中宫），但"方位 → 角度"这层还留着同一个兜底。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { generateShaMarkers, shaMarkerUnresolvedDirs } from '../../src/engine/fengshui/yang/sha_markers_3d.ts';

const SRC = fs.readFileSync('src/engine/fengshui/yang/sha_markers_3d.ts', 'utf8');

const BASE = {
  sitting: '子',
  facing: '午',
  year: 2024,
  radius: 10,
  cx: 0,
  cz: 0,
  enableBazhai: true,
  enableLiunianSha: true,
  enableZuoxiangSha: true,
};

describe('B3904 煞标注方位未判定不落正北', () => {
  it('锁1：合法年份 ⇒ 有标注且"未判定"名单为空', () => {
    const markers = generateShaMarkers(BASE as never);
    expect(markers.length).toBeGreaterThan(0);
    expect(shaMarkerUnresolvedDirs).toEqual([]);
  });

  it('锁2：非法年份 ⇒ 流年煞标注被跳过并登记（不是画在正北）', () => {
    const bad = generateShaMarkers({ ...BASE, year: Number.NaN } as never);
    const liunian = bad.filter((m) => m.category === 'liunian_sha');
    expect(liunian).toEqual([]);
    expect(shaMarkerUnresolvedDirs.length).toBeGreaterThan(0);
    expect(shaMarkerUnresolvedDirs).toContain('太岁');
  });

  it('锁3：太岁方位对负年份用正模（不是越界落正北）', () => {
    // year=1 ⇒ (1-4)%12 = -3 ⇒ 正模后 9 ⇒ dirs[9] = '正西'；旧写法 dirs[-3] = undefined ⇒ '正北'
    const markers = generateShaMarkers({ ...BASE, year: 1 } as never);
    const taiSui = markers.find((m) => m.label === '太岁');
    expect(taiSui).toBeTruthy();
    expect(taiSui?.direction).toBe('正西');
  });

  it('锁4：源码里不再有 `DIR_ANGLES[…] || 0` 的角度兜底（除中宫落心那处）', () => {
    expect(SRC.includes('(DIR_ANGLES[wuHuangDir] || 0)')).toBe(false);
    expect(SRC.includes('(DIR_ANGLES[erHeiDir] || 0)')).toBe(false);
    expect(SRC.includes('(DIR_ANGLES[sanShaDir] || 0)')).toBe(false);
    expect(SRC.includes('(DIR_ANGLES[taiSuiDir] || 0)')).toBe(false);
    expect(SRC.includes('(DIR_ANGLES[yaoShaDir] || 0)')).toBe(false);
    expect(SRC).toContain('shaMarkerUnresolvedDirs');
  });
});
