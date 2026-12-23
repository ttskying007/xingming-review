import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { generateAnnualReadings } from '../../src/engine/bazi/bazi_annual_reading';
import { analyzeFeitianLumaSuYun, isFeitianLumaNatal } from '../../src/engine/bazi/bazi_feitian_suyun';

/**
 * B3349 — 飞天禄马「岁运见官/填实/羁绊减分」实装（补 B3342 登记的最后一项）
 *
 * 语证（《三命通会》飞天禄马段）：
 *  「见丁字为官露，丙为煞显，午字填实，戊吞防则减分数，**岁运同**」
 *  「见丙戊巳为官星显露，减分数，岁运同」「忌官星显露，禄难飞冲，合神羁绊，不能飞冲」
 *
 * 口径：仅对**本命结构为飞天禄马（四日+亥/子月）**者出注记；原文未给减分幅度 → 只注记不改评分。
 * 诚实边界：四墓/吞防（戊吞）未实装；大运与流年分别判定后并列。
 */

function chart(y: number, m: number, d: number, hour = 10) {
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} ${String(hour).padStart(2, '0')}:00`;
  return calculateBazi(iso, 116.4, 39.9, 'Asia/Shanghai', '男', false) as never;
}

// 真盘：1991-12-08 10:00 → 辛未 庚子 壬子 乙巳（壬子日·子月·未合住·无填实/羁绊/财官）
const REAL = chart(1991, 12, 8);

describe('B3349 飞天禄马岁运层', () => {
  it('锁1：本命判定——真盘为飞天禄马；普通盘为否', () => {
    expect(isFeitianLumaNatal(REAL)).toBe(true);
    expect(isFeitianLumaNatal(chart(1990, 6, 15))).toBe(false);
  });

  it('锁2：流年官杀显露 → 注记「禄难飞冲，福力减分」', () => {
    // 壬日官=戊/己（土克水为官杀）
    const r = analyzeFeitianLumaSuYun(REAL, '戊寅', 'liunian');
    expect(r).toHaveLength(1);
    expect(r[0].kinds).toContain('官星显露');
    expect(r[0].text).toContain('禄难飞冲');
    expect(r[0].text).toContain('岁运同');
    expect(r[0].quote).toContain('官露');
  });

  it('锁3：填实（子日见午）与羁绊（子日见丑）分别命中', () => {
    const fill = analyzeFeitianLumaSuYun(REAL, '庚午', 'dayun');
    expect(fill[0].kinds).toContain('填实');
    expect(fill[0].text).toContain('填实');

    const bind = analyzeFeitianLumaSuYun(REAL, '辛丑', 'liunian');
    expect(bind[0].kinds).toContain('羁绊');
    expect(bind[0].text).toContain('贪合');
  });

  it('锁4：官杀+填实同柱并列两条 kinds（古法减分数可叠加）', () => {
    // 己午：己=正官、午=填实
    const r = analyzeFeitianLumaSuYun(REAL, '己午', 'liunian');
    expect(r[0].kinds).toEqual(['官星显露', '填实']);
  });

  it('锁5：非飞天禄马盘一律不注（防满盘误报）', () => {
    expect(analyzeFeitianLumaSuYun(chart(1990, 6, 15), '丙午', 'liunian')).toEqual([]);
  });

  it('锁6：流年批断接线——真实大运十年内至少一年出现「【飞天禄马岁运】」', () => {
    const results = generateAnnualReadings(REAL);
    const hit = results.flatMap((r) => r.annualReadings).filter((a) => a.reading.includes('【飞天禄马岁运】'));
    expect(hit.length).toBeGreaterThan(0);
    expect(hit[0].reading).toContain('减分');
  });
});
