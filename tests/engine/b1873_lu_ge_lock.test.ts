// B1873 锁：论十干禄细目（拱禄/禄头财鬼/进退真禄/真禄/生成禄/库禄）
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessLuXiangLu } from '../../src/engine/bazi/bazi_lu_ge2';

type P = { gan: string; zhi: string };
const p = (gan: string, zhi: string): P => ({ gan, zhi });

describe('B1873 论十干禄细目（语料 L74600 起）', () => {
  it('1.1 虚拱禄：甲人不见寅、丑卯两傍拱之', () => {
    const r = assessLuXiangLu([p('甲', '戌'), p('丁', '丑'), p('戊', '辰'), p('乙', '卯')], '甲');
    expect(r?.grid).toBe('拱禄（虚拱）');
    expect(r?.verdict).toContain('拱实不若拱虚');
  });

  it('1.2 实拱禄：见寅且丑卯两傍', () => {
    const r = assessLuXiangLu([p('甲', '戌'), p('丁', '丑'), p('丙', '寅'), p('乙', '卯')], '甲');
    expect(r?.grid).toBe('拱禄（实拱）');
  });

  it('1.3 无拱条件→不中', () => {
    const r = assessLuXiangLu([p('甲', '戌'), p('丁', '丑'), p('戊', '辰'), p('庚', '午')], '甲');
    // 有丑无卯无寅——非拱
    expect(r).toBeNull();
  });

  it('2.1 禄头财（絪缛煞）：甲人见戊寅（语料命例）', () => {
    const r = assessLuXiangLu([p('甲', '子'), p('丙', '子'), p('戊', '辰'), p('戊', '寅')], '甲');
    expect(r?.grid).toBe('禄头财（絪缛煞）');
    expect(r?.verdict).toContain('富有声望');
  });

  it('2.2 禄头鬼（赤口煞）：乙人见辛卯（语料命例式）', () => {
    const r = assessLuXiangLu([p('乙', '丑'), p('丁', '亥'), p('壬', '午'), p('辛', '卯')], '乙');
    expect(r?.grid).toBe('禄头鬼（赤口煞）');
    expect(r?.verdict).toContain('口舌刑责');
  });

  it('3.1 进退真禄：戊辰日见丁巳（语料组①）', () => {
    const r = assessLuXiangLu([p('甲', '子'), p('丙', '寅'), p('戊', '辰'), p('丁', '巳')], '甲');
    expect(r?.grid).toBe('进退真禄');
    expect(r?.verdict).toContain('怕重见');
  });

  it('4.1 真禄：甲人见丙寅（五虎遁禄位干）', () => {
    // 丙寅非戊（禄头财）非庚（鬼），遁干丙=真禄优先级在禄头之后
    const r = assessLuXiangLu([p('甲', '子'), p('丙', '子'), p('戊', '辰'), p('丙', '寅')], '甲');
    expect(r?.grid).toBe('真禄');
  });

  it('5.1 生成禄：甲人得甲寅', () => {
    const r = assessLuXiangLu([p('甲', '子'), p('丙', '子'), p('戊', '辰'), p('甲', '寅')], '甲');
    expect(r?.grid).toBe('生成禄');
  });

  it('6.1 库禄：甲乙亥多（≥2）得未', () => {
    const r = assessLuXiangLu([p('甲', '戌'), p('乙', '亥'), p('乙', '亥'), p('乙', '未')], '甲');
    expect(r?.grid).toBe('库禄');
    expect(r?.verdict).toContain('禄厚丰足');
  });

  it('6.2 库禄前提不足（仅一亥）→不中（不臆造放宽）', () => {
    const r = assessLuXiangLu([p('甲', '戌'), p('乙', '亥'), p('甲', '申'), p('辛', '未')], '甲');
    expect(r).toBeNull();
  });

  it('7.1 语料锚点在场', () => {
    const corpus = readFileSync(join(process.cwd(), 'docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
    expect(corpus).toContain('有禄头财为絪缛煞甲人见戊寅');
    expect(corpus).toContain('拱实不若拱虚主大富贵');
  });

  it('7.2 接线在场（comprehensive_report 年干轴）', () => {
    const rep = readFileSync(join(process.cwd(), 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain('assessLuXiangLu');
    expect(rep).toContain('论十干禄');
  });
});
