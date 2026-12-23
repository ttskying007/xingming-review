import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { analyzeFeitianLumaSuYun, isFeitianLumaNatal } from '../../src/engine/bazi/bazi_feitian_suyun';

/**
 * B3350 — 飞天禄马「戊吞防」减分项（补 B3349 登记的最后一处）
 *
 * 语证（《三命通会》飞天禄马·庚子日条）：
 *  「见丁字为官露，丙为煞显，午字填实，戊吞防则减分数，岁运同」
 *  → 戊与丁/丙/午并列，均属原文明列的减分项。
 *
 * 口径：子日（庚子/壬子）岁运干见戊 → 出「戊吞防」注记。
 *  - 壬日戊属七杀，已由「官星显露」面覆盖，不重复计。
 *  - 「戊吞防」三字字义存疑（枭印夺食／戊癸贪合绊子／传抄讹字），因此**不延伸任何衍生判据**，
 *    只按原文明列项出注记；减分幅度原文未给，不改评分。
 */

const SRC = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_feitian_suyun.ts'), 'utf8');
const chart = (y: number, m: number, d: number) => calculateBazi(
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} 10:00`, 116.4, 39.9, 'Asia/Shanghai', '男', false,
) as never;

// 庚子日·子月（1990-12-01 庚午 丁亥 庚子 辛巳 不合条件；用 1990-12-12 辛亥日不行）
// 直接用 1990-12-01 盘：庚子日+亥月 → 结构成立
const GENGZI = chart(1990, 12, 1);

describe('B3350 飞天禄马·戊吞防', () => {
  it('锁1：语料锚——「戊吞防则减分数，岁运同」在库', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt'), 'utf8');
    expect(corpus).toContain('戊吞防则减分数');
    expect(corpus).toContain('丙为煞显');
    expect(corpus).toContain('午字填实');
  });

  it('锁2：庚子日岁运干见戊 → 命中「戊吞防」注记', () => {
    const r = analyzeFeitianLumaSuYun(GENGZI, '戊子', 'liunian');
    expect(r).toHaveLength(1);
    expect(r[0].kinds).toContain('戊吞防');
    expect(r[0].text).toContain('戊吞防');
    expect(r[0].quote).toContain('戊吞防');
  });

  it('锁3：壬子日见戊 → 走「官星显露」（七杀），不重复计戊吞防', () => {
    // 1991-12-08 辛未 庚子 壬子 乙巳
    const RENZI = chart(1991, 12, 8);
    const r = analyzeFeitianLumaSuYun(RENZI, '戊子', 'liunian');
    expect(r[0].kinds).not.toContain('戊吞防');
    expect(r[0].kinds).toContain('官星显露');
  });

  it('锁4：非戊干不触发；亥日不见戊面（原文仅系子日条）', () => {
    expect(analyzeFeitianLumaSuYun(GENGZI, '壬子', 'liunian')).toEqual([]);
    // 辛亥日（1990-12-12 庚午/戊子/辛亥/癸巳）见戊：戊为辛之正印，不属亥日条列减分项
    const XINHAI = chart(1990, 12, 12);
    expect(isFeitianLumaNatal(XINHAI)).toBe(true);
    const rh = analyzeFeitianLumaSuYun(XINHAI, '戊子', 'liunian');
    expect(rh.every((n) => !n.kinds.includes('戊吞防'))).toBe(true);
  });

  it('锁5：源码诚实注记在位（三说并存 + 不延伸判据）', () => {
    expect(SRC).toContain('戊吞防');
    expect(SRC).toContain('枭印夺食');
    expect(SRC).toContain('不延伸判据');
  });
});
