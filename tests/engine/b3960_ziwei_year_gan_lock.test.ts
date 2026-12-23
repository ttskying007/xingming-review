/**
 * B3960 — 紫微四化：年干缺失就按「甲」算（甲廉破武阳），且 `getSihuaFromGan` 也兜甲
 *
 * 五处 `chart.yearGanzhi?.[0] || chart.mingGanzhi[0] || "甲"`（flying_star ×1 / palace_flying ×1 / zihua ×1，
 * 另有若干派生子层）+ `getSihuaFromGan` 的 `table[gan] || table["甲"]`：
 * 年干一旦缺失，整套本命四化会按**甲年**（廉贞化禄/破军化权/武曲化科/太阳化忌）生成，
 * 而报告上写的是"本命（年干…）"—— 看不出这是默认值。
 *
 * 处置：链尾改空串；`getSihuaFromGan` 未知年干 ⇒ 四项空串；`sourceLabel` 明示"年干未解析，四化未判定"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getSihuaFromGan } from '../../src/engine/ziwei/ziwei_flying_star.ts';

const FS = fs.readFileSync('src/engine/ziwei/ziwei_flying_star.ts', 'utf8');
const PF = fs.readFileSync('src/engine/ziwei/ziwei_palace_flying.ts', 'utf8');
const ZH = fs.readFileSync('src/engine/ziwei/ziwei_zihua.ts', 'utf8');
const XX = fs.readFileSync('src/engine/ziwei/ziwei_xiaoxian.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3960 紫微年干兜底', () => {
  it('锁1：三文件代码里不再有 `|| "甲"`', () => {
    for (const [name, src] of [['flying_star', FS], ['palace_flying', PF], ['zihua', ZH], ['xiaoxian', XX]] as const) {
      expect(code(src).includes('|| "甲"'), name).toBe(false);
    }
  });

  it('锁2：未知年干 ⇒ 四化四项空串（不再回落到甲年表）', () => {
    expect(getSihuaFromGan('')).toEqual({ lu: '', quan: '', ke: '', ji: '' });
    expect(getSihuaFromGan('X')).toEqual({ lu: '', quan: '', ke: '', ji: '' });
    // 合法年干仍是真表（功能没被关掉）
    const jia = getSihuaFromGan('甲');
    expect(jia.lu.length).toBeGreaterThan(0);
    expect(jia).not.toEqual({ lu: '', quan: '', ke: '', ji: '' });
  });

  it('锁3：sourceLabel 明示未解析', () => {
    expect(FS).toContain('本命（年干未解析，四化未判定）');
  });
});
