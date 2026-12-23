import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calcGeJu, getXiJiElements } from '../../src/engine/bazi/bazi_scoring.ts';

/**
 * B2767 — 八字格局/用神三矛盾统一判定源锁（用户反馈批·守则8）
 * 反馈②③：同屏「格局类型 正官格」+「从势格成立…用神财」+「忌神木」——
 * 根因：calcGeJu 从格阈值按 level 极弱(score<20) 判，detectBaziPatterns 按 score<32
 * （B1186《千里命稿》书例锚定）→ 20≤score<32 窗口双结论；且 getXiJiElements 无从格分支，
 * 从格喜忌仍走扶抑（身弱喜印比忌财）→ 与从势用神链（顺势取财官食伤）同屏冲突
 * 「用神财木 vs 忌神木」。
 * 修复：calcGeJu 加 wangshuaiScore 参数阈值对齐 32+藏干根检查（对齐
 * hasDayMasterRootInBranches）；getXiJiElements 加从格顺势喜忌分支。
 */

const mk = (gan: string, zhi: string) => ({ gan, zhi, ganzhi: gan + zhi, elementGan: '', elementZhi: '', nayin: '' });
// 庚金日主、地支全无金根、天干无比劫印（甲/癸/壬）、财官食伤透——从格条件盘
const congChart: any = {
  year: mk('甲', '卯'), month: mk('癸', '卯'), day: mk('庚', '卯'), hour: mk('壬', '亥'),
  luckDirection: '顺', luckStartAge: 5, majorLucks: [],
};

describe('B2767 格局/喜忌统一判定源', () => {
  it('锁1：源码锚——wangshuaiScore 参数+阈值32+根检查+喜忌从格分支', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_scoring.ts'), 'utf-8');
    expect(src).toContain("wangshuaiScore?: number");
    expect(src).toContain('wangshuaiScore < 32');
    expect(src).toContain('geJuName.startsWith');
  });

  it('锁2：阈值窗口对齐——score28 偏弱级判从弱格（旧口径正财格双结论）；score45 正财格；有根不判从', () => {
    expect(calcGeJu('庚', congChart, '偏弱', {}, undefined, undefined, 28).name).toBe('从弱格');
    expect(calcGeJu('庚', congChart, '中和', {}, undefined, undefined, 45).name).toBe('正财格');
    // 申月藏庚=日主根 → 不判从
    const rootedChart: any = { ...congChart, month: mk('癸', '申') };
    expect(calcGeJu('庚', rootedChart, '偏弱', {}, undefined, undefined, 28).name).not.toBe('从弱格');
  });

  it('锁3：从格喜忌顺势——从弱格喜财官食伤忌印比（旧口径身弱喜印比忌财=同五行既用又忌）；从强反之', () => {
    const xiJi = getXiJiElements('金', 28, '庚', '卯', {}, '从弱格');
    expect(xiJi.xi).toContain('木'); // 财（我克）
    expect(xiJi.xi).toContain('火'); // 官杀（克我）
    expect(xiJi.xi).toContain('水'); // 食伤（我生）
    expect(xiJi.ji).toContain('金'); // 比劫
    expect(xiJi.ji).toContain('土'); // 印（生我）——不再「用神财木 vs 忌神木」类冲突
    const congQiang = getXiJiElements('金', 85, '庚', '申', {}, '从强格');
    expect(congQiang.xi).toEqual(['金', '土']);
    expect(congQiang.ji).toEqual(['火', '木', '水']);
    // 回归：正格扶抑分支不受影响（身弱仍喜印比）
    const normal = getXiJiElements('金', 30, '庚', '卯', {}, '正财格');
    expect(normal.xi).toEqual(['金', '土']);
  });

  it('锁4：喜忌集合无交集（任意 geJuName 下 xi/ji 恒不重叠）', () => {
    for (const name of ['从弱格', '从势格', '从强格', '正官格', '伤官格', undefined]) {
      const r = getXiJiElements('金', 50, '庚', '酉', {}, name as string | undefined);
      const overlap = r.xi.filter((e) => r.ji.includes(e));
      expect(overlap).toEqual([]);
    }
  });
});
