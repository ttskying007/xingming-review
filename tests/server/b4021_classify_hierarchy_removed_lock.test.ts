/**
 * B4021 — 删除 `classifyDragonHierarchy`（**无古籍依据的比例切分**，保留会诱导误接）
 *
 * 该函数把水系按**路径长度**排序后按 **20% / 40% / 40%** 切成「干龙 / 支龙 / 沟渠」。
 * 这个比例在任何古籍里都没有依据（《撼龙经》《葬书》讲的是「干龙大干、支龙小支」的**形胜**，
 * 不是「按数量二八开」）—— 一旦接进报告，用户会读到一份“看起来很专业”的分级，
 * 而它其实只是数组切片。按项目红线「不引入无据改动」，**删除**比“标 @unwired 等以后接”更诚实。
 *
 * 同时确认：`buildDragonVeinHierarchy`（干龙/支脉/砂）是对**龙脉**分级，输入不同、口径不同，
 * 不属重复实现（B3928 口径：同名/同域 ≠ 同义）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DV = fs.readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf8');

describe('B4021 无据分级函数已删除', () => {
  it('锁1：classifyDragonHierarchy 不再存在（函数体与导出都无）', () => {
    expect(DV).not.toContain('export function classifyDragonHierarchy');
    expect(DV).not.toContain('classifyDragonHierarchy');
  });

  it('锁2：真正的龙脉分级 buildDragonVeinHierarchy 仍在（删的是另一套口径）', () => {
    expect(DV).toContain('export function buildDragonVeinHierarchy');
  });

  it('锁3：@unwired **零容忍**（不写死数量——数量会随“接线”下降，写死就会在干得对时红）', () => {
    // B4022 把平洋两项也接走后，本文件应无任何未接线标记。
    // 教训（本仓第 5 次）：凡“会随正常工作而下降的数字”，锁里不要写死。
    expect(DV).not.toContain('@unwired');
    // 各批次留下的旧标记文本也不许回来（回来即等于“又变回未接线”）
    expect(DV).not.toContain('平洋龙法·平地微隆');
    expect(DV).not.toContain('平洋龙法·平洋忌避');
    expect(DV).not.toContain('干龙/支龙分级');
  });
});
