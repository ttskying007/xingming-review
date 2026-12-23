/**
 * B4070 — 龙脉投影从「白名单」改成「展开 + 黑名单」（投影坑第 5 次后的根治）
 *
 * 现场：`DragonVein` 接口 20+ 字段，`details.dragonVeins` 只逐个列举了 10 个 ——
 * `plainDragon`（平洋龙法）、`plainFallback`、`pathFidelity`、`pathSynthetic`、`gorgeWidthRatio`、
 * `kaizhangAngle`、`segments`、`turnPoints`、`chainLinks`、`strengthGrade` **全都没透出**。
 * 实测：北京（flat）龙脉 `veinType='水龙'`（平洋龙法确实跑了），但 `plainDragon` 恒空。
 *
 * 白名单的天然缺陷：**新增字段默认不可见**，且每加一个都要记得回来加一行（本段已漏 5 次）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B4070 龙脉投影', () => {
  it('锁1：用展开（...rest），不再逐个列举', () => {
    expect(SRC).toContain('const { pathFull: _pathFull, ...rest } = v;');
    expect(SRC).toContain('...rest,');
  });

  it('锁2：只显式排除 pathFull（唯一大字段），并保留 lengthMeters 口径', () => {
    expect(SRC).toContain('pathFull: _pathFull');
    expect(SRC).toContain('_pathFull && _pathFull.length > 2 ? _pathFull : v.path');
  });

  it('锁3（反证）：不许再出现"逐个字段"的老写法', () => {
    expect(SRC).not.toContain('dragonVeins: dragonVeins.map(v => ({\n      path: v.path,');
  });

  it('锁4：留痕（B4070 + 漏掉的字段名举例）', () => {
    expect(SRC).toContain('B4070');
    expect(SRC).toContain('plainDragon');
    expect(SRC).toContain('投影坑第 5 次');
  });
});
