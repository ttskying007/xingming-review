/** B2488 锁：第657篇「起例歌诀总括」覆盖度审计（A 方向古籍语证）
 *
 * 逐段三态：全篇为排盘流程总括+既有格义重述，无新独立触发格。
 *   ①安星总述（身命/五行局/紫府/劫空伤使/魁钺/马禄/羊陀/四化/红鸾天喜火铃刑）
 *     → 锁1 固化歌诀列举诸星在引擎安星链全在案
 *   ②大限小限/流年斗君 → 限运框架已有（ziwei 四层流年）
 *   ③「大小二限逢忌有灾情」→ 四化引擎化忌判定已有
 *   ④魁钺昌曲功名/紫府日月富贵/杀破狼庙而不陷 → 既有格局库
 *   ⑤「流羊流陀丧吊白虎伤使断生死」→ 死亡红线不实装（B1776/B2482 庚段同口径）
 * 本锁固化安星链完整性（歌诀 15 星全可排）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2488 第657篇起例歌诀覆盖锁', () => {
  it('锁1 歌诀列举诸星在引擎安星链全在案（希夷安星总述→引擎实现闭合）', () => {
    const eng = readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf-8');
    // 歌诀原文星曜清单：劫空伤使天魁钺/天马天禄/前羊后陀/四化/红鸾天喜火铃刑
    for (const star of ['天伤', '天使', '天魁', '天钺', '天马', '禄存', '擎羊', '陀罗', '红鸾', '天喜', '火星', '铃星', '天刑', '地空', '地劫']) {
      expect(Number(eng.split(star).length) - 1, `${star} 应在安星链`).toBeGreaterThan(0);
    }
  });

  it('锁2 斗君（流月起法）在引擎在案 + 四化链路（runner zihua 接线）', () => {
    const eng = readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf-8');
    expect(eng.includes('斗君')).toBe(true);
    // 四化化忌判定在 zihua 引擎层；runner 负责 zihua 接线
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner.includes('zihua')).toBe(true);
  });

  it('锁3 杀破狼恶曜庙陷判定在案（「庙而不陷掌三军」→ 亮度机制）', () => {
    const eng = readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf-8');
    expect(/庙|陷/.test(eng)).toBe(true);
    const pats = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    for (const g of ['七杀', '破军', '贪狼', '廉贞']) {
      expect(pats.includes(g), `格局库含 ${g}`).toBe(true);
    }
  });
});
