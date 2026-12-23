/**
 * B4729 —— 罗城"未成"也要有可见图形。
 * 此前 coverage <180°（或没有 outline）时两个分支都不落图形 ⇒ 开关打开是空的，用户以为图层坏了。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';

describe('B4729 罗城未成可见', () => {
  it('① 未成分支要画「穴场小虚线圈 + 标签」，且标签写明判定依据', () => {
    const s = fs.readFileSync(TM, 'utf8');
    const i = s.indexOf('function drawLuoChengLayer');
    const body = s.slice(i, i + 4200);
    expect(body).toContain('B4729');
    expect(body).toContain('罗城未成');
    expect(body).toContain('＜270°');
    expect(body).toContain('radius: 120');
  });

  it('② 两个调用点都传了穴场坐标（否则未成分支画不出来）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    const calls = s.match(/drawLuoChengLayer\(L, getGroup, dragonFeatures, xuePoints\?\.\[0\]\?\.coordinates \?\? null\);/g) ?? [];
    expect(calls.length).toBe(2);
  });

  it('③ 反证：注释里必须说清"虚线只标示穴场，不代表罗城范围"（防误读为罗城范围）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain('不代表罗城范围');
  });
});
