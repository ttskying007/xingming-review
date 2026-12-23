/**
 * B4408 —— 四象**方位正确性**（识别准确性核心）：青龙在左、白虎在右、玄武在后
 *
 * 用户指令：阴宅寻龙点穴各元素识别准确性。四象是穴场"砂"的地基判据（青龙/白虎/朱雀/玄武各占一维），
 * 一旦左右搞反，`龙强虎弱，吉` 这类结论会整体反向。原来的锁（b1405）只验 `direction` 回填接线，
 * **没有验"峰在东侧时到底该算青龙还是白虎"**。
 *
 * 合成地形（决定性，不含网络）：
 *   · 只在东侧（east > 250m）起一道 60m 山脊；
 *   · 朝南（facing 180）⇒ 左手=东 ⇒ **青龙 60 / 白虎 0**；
 *   · 朝北（facing 0）  ⇒ 左手=西 ⇒ **青龙 0 / 白虎 60**（同一块地，换个朝向结论必须翻转）；
 *   · 山脊挪到 700m 外 ⇒ 400m 搜索半径够不到 ⇒ **三者全 0**（判据没在瞎找）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeFourSymbols } from '../../src/engine/fengshui/yin/four_symbols.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const LAT = 30, LNG = 120, N = 160, RES = 30;
const cos = Math.cos((LAT * Math.PI) / 180);
const bbox: [number, number, number, number] = [
  LNG - (N / 2) * RES / (111320 * cos), LAT - (N / 2) * RES / 110540,
  LNG + (N / 2) * RES / (111320 * cos), LAT + (N / 2) * RES / 110540,
];
/** 平地 100m，`eastM` 满足条件处抬到 160m（起一道南北向山脊） */
const ridgeAt = (pred: (eastM: number) => boolean): DEMGrid => {
  const data = new Float32Array(N * N);
  for (let r = 0; r < N; r += 1) {
    for (let c = 0; c < N; c += 1) {
      const eastM = (c - N / 2) * RES;
      data[r * N + c] = pred(eastM) ? 160 : 100;
    }
  }
  return { width: N, height: N, data, bbox, resolution: RES };
};
const h = (fs: any, k: string) => Math.round(fs[k]?.height ?? 0);

describe('B4408 四象方位正确性', () => {
  it('① 朝南（180）：东山脊 ⇒ 青龙有峰、白虎无峰', () => {
    const fs = analyzeFourSymbols(ridgeAt((e) => e > 250), [LAT, LNG], 180);
    expect(h(fs, 'qinglong')).toBeGreaterThan(50);      // 左手=东
    expect(h(fs, 'baihu')).toBe(0);                     // 右手=西，无峰
  });

  it('② 朝北（0）：同一块地 ⇒ 结论必须翻转（青龙=西、白虎=东）', () => {
    const fs = analyzeFourSymbols(ridgeAt((e) => e > 250), [LAT, LNG], 0);
    expect(h(fs, 'qinglong')).toBe(0);
    expect(h(fs, 'baihu')).toBeGreaterThan(50);
  });

  it('③ 反证：山脊挪到 400m 搜索半径之外 ⇒ 青龙/白虎/玄武都不许报峰', () => {
    const fs = analyzeFourSymbols(ridgeAt((e) => e > 700), [LAT, LNG], 180);
    expect(h(fs, 'qinglong')).toBe(0);
    expect(h(fs, 'baihu')).toBe(0);
    expect(h(fs, 'xuanwu')).toBe(0);
  });

  it('④ 玄武方位：朝南时背后（北）起脊 ⇒ 玄武有峰、朱雀无峰', () => {
    // 北侧 = row 变小 / lat 变大 ⇒ 用 lat 判，不用 eastM
    const data = new Float32Array(N * N);
    for (let r = 0; r < N; r += 1) {
      const northM = (N / 2 - r) * RES;                  // 北为正
      for (let c = 0; c < N; c += 1) data[r * N + c] = northM > 250 ? 160 : 100;
    }
    const fs = analyzeFourSymbols({ width: N, height: N, data, bbox, resolution: RES }, [LAT, LNG], 180);
    expect(h(fs, 'xuanwu')).toBeGreaterThan(50);          // 背后有靠
    expect(h(fs, 'zhuque')).toBe(0);                      // 前方无峰（平地）
  });
});
