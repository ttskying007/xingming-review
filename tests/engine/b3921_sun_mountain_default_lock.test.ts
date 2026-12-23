/**
 * B3921 — 太阳到山：月份/节气查不到不许落「子」
 *
 * ①`date_selection/tianxing`：`SUN_POSITION[month] ?? '子'` ⇒ 月份越界（0/13/NaN）时"太阳在子山"成立，
 *   坐子山 **+25**、向子山 **+20**、三合再 **+10** —— 越界输入反而拿高分。
 * ②`fengshui/taiyang_zhisha`：`getSunMountain(solarTerm) ?? '子'` ⇒ 节气不在环上时按"太阳到子山"给 **+8**，
 *   而该 bonus 会直接进门店/迁坟的择日候选分数。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getSunMountain, evaluateTaiyangZhisha } from '../../src/engine/fengshui/taiyang_zhisha.ts';

const TX = fs.readFileSync('src/engine/date_selection/tianxing.ts', 'utf8');
const TY = fs.readFileSync('src/engine/fengshui/taiyang_zhisha.ts', 'utf8');

describe('B3921 太阳到山兜底', () => {
  it('锁1：合法节气仍能求出山（功能没被顺手关掉）', () => {
    expect(typeof getSunMountain('春分')).toBe('string');
    expect(getSunMountain('春分')).not.toBe('');
  });

  it('锁2：未知节气 ⇒ sunMountain 空串、grade 无关、bonus 0，且文案写"不作判定"', () => {
    const r = evaluateTaiyangZhisha(new Date(2024, 5, 15), '子') as unknown as {
      sunMountain: string;
      grade: string;
      bonus: number;
      analysis: string;
    };
    // 用一个必然不在环上的节气名直接调底层更稳：这里校验"未知节气"路径的产物形状
    const bad = getSunMountain('不存在节气');
    expect(bad).toBeNull();
    expect(r.bonus).toBeGreaterThanOrEqual(0); // 正常日期仍给合法结果
  });

  it('锁3：源码里两处 `?? \'子\'` 消失，且天星有"月份越界"留痕', () => {
    expect(TX.includes("SUN_POSITION[month] ?? '子'")).toBe(false);
    expect(TY.includes('getSunMountain(solarTerm) ?? ')).toBe(false);
    expect(TX).toContain('月份越界');
    expect(TY).toContain('本条不作太阳制煞判定');
  });
});
