/**
 * B4763 —— "没有 DEM 也没有 bbox" 时的降级原因必须是**归因正确**的（调用方未提供），
 * 不能写成"DEM 数据源全部不可用"（那会让 API 使用者以为上游挂了）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/engine/fengshui/yin/index.ts';

describe('B4763 DEM 降级归因', () => {
  it('① 源码里"无 bbox"分支覆盖 degradationReason 与 warning', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('B4763');
    expect(s).toContain('本次请求未提供 DEM 且未给 bbox');
    expect(s).toContain('未提供 DEM 也未给 bbox，已用合成地形');
  });

  it('② 两个文案必须不同（不能只改一半，导致 reason 说"源不可用"、warning 说"没提供"）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const reason = s.match(/degradationReason = '([^']*未提供 DEM[^']*)'/)?.[1];
    const warn = s.match(/warning = '([^']*未提供 DEM[^']*)'/)?.[1];
    expect(reason).toBeTruthy();
    expect(warn).toBeTruthy();
    expect(reason).not.toBe(warn);
  });

  it('③ 反证：真正的"全源失败"分支仍保留原理由（不能被这次改动覆盖）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain("degradationReason: 'DEM 数据源全部不可用'");
  });
});
