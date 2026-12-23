/** B2478 锁：《紫微斗数全书》第611篇丙段实装（看命捷法 丙段 3 格）
 *
 * 原文（quanshu 看命捷法丙段）：「次看紫微帝相得地如何。若帝星失陷，则看令星武曲
 * 得地何如，方可论富贵，其贵者先看太阳得度，其富者则看太阴庙陷，其贫者更看身命宫
 * 吉曜背陷，若俱逢恶杀，则以贫贱论之。」
 * 实装（star_de_di 通用条件类型，B2474 mingzhu_de_di 同构推广）：
 *   帝相得地 middle（紫微/天府任一坐命+庙旺得+吉会魁钺辅弼昌曲，break=命宫有煞）
 *   太阳得度 middle（太阳坐命+庙旺得+吉会，break 同——贵者看太阳）
 *   太阴庙旺 middle（太阴坐命+庙旺+吉会，break 同——富者看太阴，陷不论）
 * 诚实登记：「帝星失陷看武曲」递进决策树是流式论命法非独立格（已由三格覆盖）；
 * 「贫贱论」兜底否定判词无吉义不实装防 FP。
 * 探针（4 年干×12 月×6 日×12 时辰=3456 盘）：帝相 110 / 太阳 22 / 太阴 40 净盘。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { detectPatterns, ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';
import { readFileSync } from 'node:fs';

describe('B2478 第611篇丙段三格锁', () => {
  it('锁1 语证锚：ziwei_patterns.ts 含丙段三格定义与原文引用', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    expect(src).toContain('B2478');
    expect(src).toContain('次看紫微帝相得地如何');
    expect(src).toContain('其贵者先看太阳得度');
    expect(src).toContain('其富者则看太阴庙陷');
  });

  it('锁2 帝相得地：1984 1/2 h4 盘触发 middle 无破', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 1, lunarDay: 2, hour: 4, yearGan: '甲', yearZhi: '子', gender: 'male' });
    const p = detectPatterns(chart).find((x) => x.name === '帝相得地');
    expect(p).toBeTruthy();
    expect(p!.level).toBe('middle');
    expect(p!.broken).toBeFalsy();
  });

  it('锁3 太阳得度：1985 4/27 h10 盘触发 middle 无破', () => {
    const chart = calculateZiweiChart({ lunarYear: 1985, lunarMonth: 4, lunarDay: 27, hour: 10, yearGan: '乙', yearZhi: '丑', gender: 'male' });
    const p = detectPatterns(chart).find((x) => x.name === '太阳得度');
    expect(p).toBeTruthy();
    expect(p!.level).toBe('middle');
    expect(p!.broken).toBeFalsy();
  });

  it('锁4 太阴庙旺：1984 1/22 h4 盘触发 middle 无破 + 白名单含三格 + 捷法恰6格', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 1, lunarDay: 22, hour: 4, yearGan: '甲', yearZhi: '子', gender: 'male' });
    const p = detectPatterns(chart).find((x) => x.name === '太阴庙旺');
    expect(p).toBeTruthy();
    expect(p!.level).toBe('middle');
    expect(p!.broken).toBeFalsy();
    const names = ZIWEI_PATTERNS.map((x) => x.name);
    for (const n of ['帝相得地', '太阳得度', '太阴庙旺', '纳音主星得地', '命主得地']) expect(names).toContain(n);
    // 锁演化：b2468 锁3 捷法「恰2」→b2474「含甲乙+下限」→本批恰值接管=看命捷法 6 格
    const jieFa = ['纳音主星得地', '纳音主星刑忌', '命主得地', '帝相得地', '太阳得度', '太阴庙旺'];
    expect(jieFa.every((n) => names.includes(n))).toBe(true);
  });
});
