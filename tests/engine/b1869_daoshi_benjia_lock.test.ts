// B1869 锁：倒食本家（亦贵但损子）+ 重叠带倒食 + 偏印表修复
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assessNianZhuShiShen,
  assessDaoShiBenJia,
} from '../../src/engine/bazi/bazi_shishen_lun';

type P = { gan: string; zhi: string };
const p = (gan: string, zhi: string): P => ({ gan, zhi });

describe('B1869 倒食本家/重叠带（论食神章语料）', () => {
  it('1.1 甲子年壬子时→倒食本家（语料命例①）', () => {
    const r = assessDaoShiBenJia([p('甲', '子'), p('丙', '寅'), p('甲', '戌'), p('壬', '子')]);
    expect(r?.grid).toBe('倒食本家');
    expect(r?.verdict).toContain('亦贵但损子');
    expect(r?.quote).toContain('甲子年见壬子时');
  });

  it('1.2 庚子年戊子时→倒食本家（语料命例②）', () => {
    const r = assessDaoShiBenJia([p('庚', '子'), p('丁', '亥'), p('庚', '辰'), p('戊', '子')]);
    expect(r?.grid).toBe('倒食本家');
    expect(r?.verdict).toContain('戊子');
  });

  it('1.3 时支≠年支→不中倒食本家（非本家位）', () => {
    const r = assessDaoShiBenJia([p('甲', '子'), p('丙', '寅'), p('甲', '戌'), p('壬', '申')]);
    expect(r).toBeNull();
  });

  it('1.4 与年柱食神格不互抢（壬子时=甲之偏印非食神丙）', () => {
    const rNian = assessNianZhuShiShen([p('甲', '子'), p('丙', '寅'), p('甲', '戌'), p('壬', '子')]);
    expect(rNian).toBeNull();
  });

  it('2.1 重叠带倒食：两柱偏印→多被人挠/乏乳缺食', () => {
    const r = assessDaoShiBenJia([p('丙', '寅'), p('甲', '戌'), p('甲', '子'), p('甲', '戌')]);
    // 丙之偏印=甲；甲见 2 位（月+日+时=3 位≥2）
    expect(r?.grid).toBe('重叠带倒食');
    expect(r?.verdict).toContain('多被人挠');
    expect(r?.verdict).toContain('乏乳');
  });

  it('2.2 单柱偏印（犯倒食但非重叠带）→null（日主轴 T1 管辖）', () => {
    const r = assessDaoShiBenJia([p('丙', '寅'), p('甲', '戌'), p('戊', '辰'), p('戊', '午')]);
    expect(r).toBeNull();
  });

  it('3.1 SG_PIAN_YIN 错表修复：丙之偏印=甲（生我同阴阳），壬之偏印=庚', () => {
    // 修复前误表：丙→庚（实为丙之偏财）、壬→辛（实为壬之正印）
    const src = readFileSync(join(process.cwd(), 'src/engine/bazi/bazi_shishen_lun.ts'), 'utf-8');
    expect(src).toMatch(/丙: '甲'/);
    expect(src).toMatch(/壬: '庚'/);
  });

  it('3.2 修复回归：SG_PIAN_YIN 块内不再有旧错值（丙庚/壬辛）', () => {
    const src = readFileSync(join(process.cwd(), 'src/engine/bazi/bazi_shishen_lun.ts'), 'utf-8');
    const blockStart = src.indexOf('const SG_PIAN_YIN');
    const blockEnd = src.indexOf('\n};', blockStart);
    const block = src.slice(blockStart, blockEnd);
    expect(block).not.toContain("丙: '庚'");
    expect(block).not.toContain("壬: '辛'");
  });

  it('4.1 语料锚点在场（食神同窠章倒食本家句）', () => {
    const corpus = readFileSync(join(process.cwd(), 'docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
    expect(corpus).toContain('如倒食本家甲子年见壬子时庚子年见戊子时亦贵但损子');
  });
});
