/**
 * B2748 永久锁：通元赋「生克义」流年单列注记（B2706 差距①闭环）
 *
 * 语证（zhangguo_xingzong.txt L1037 生杀向背段前半）：「生杀作吉凶之根。
 * 大凡诸星，生我者则吉，克我者则凶。」
 * 口径：「我」=命度主五行；流年诸星五行相对度主五行——生我=吉、克我=凶，
 * 与 B2706 向背（宫位前后）分列：同段两层语义（五行作用 vs 宫位关系）各自成注。
 * 纯注记不改评分（B2626 政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2748 生克义单列注记', () => {
  const chart = generateAstroChart('1980-03-15 00:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');

  it('锁1：语证锚——生克义原文在场（B2705 落表段）', () => {
    const seg = getTongyuanFu('生杀向背');
    expect(seg?.raw).toContain('生杀作吉凶之根');
    expect(seg?.raw).toContain('生我者则吉');
    expect(seg?.raw).toContain('克我者则凶');
  });

  it('锁2：锚盘 2024-2026 三年至少两年触发 shengke 且 note 含语料锚', () => {
    let hit = 0;
    for (const y of [2024, 2025, 2026]) {
      const r = analyzeQizhengLiunianYear(chart, y);
      const sk = r!.shengke;
      if (!sk) continue;
      hit++;
      expect(sk.note).toContain('生杀作吉凶之根');
      expect(sk.note).toContain('张果星宗·通元赋 L1037');
      expect(sk.mingduRuler).toBe(chart.mingDuRuler);
      expect(sk.mingduElement.length).toBeGreaterThan(0);
      expect(sk.shengWoStars.length + sk.keWoStars.length).toBeGreaterThan(0);
      expect(sk.note.includes('则吉') || sk.note.includes('则凶')).toBe(true);
    }
    expect(hit).toBeGreaterThanOrEqual(2);
  });
});

describe('B2748 生克义结构不变式（源码锚）', () => {
  it('锁3：shengke 与 xiangbei 分列独立字段（类型+返回双挂载）', () => {
    const s = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    expect(s).toContain('shengke?: {');
    expect(s).toContain('shengWoStars: string[]');
    expect(s).toContain('keWoStars: string[]');
    expect(s).toContain('let shengke: QizhengLiunianYear["shengke"] | undefined;');
    expect(s).toMatch(/xiangbei,\s*\n\s*shengke,\s*\n\s*shengwang,/); // B3254 宽化：B2788 后续批次在返回对象插入 yanchichongzhi 等字段（列扩容演进等价）
  });

  it('锁4：生克映射与 B2706 同段注释锚——只产注记不改评分', () => {
    const s = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    expect(s).toContain('B2748 生克义单列');
    expect(s).toContain('生我者（${shengWo.join("、")}，${shengWoEl}）——则吉');
    expect(s).toContain('克我者（${keWo.join("、")}，${keWoEl}）——则凶');
    expect(s).toContain('与向背分列');
  });
});
