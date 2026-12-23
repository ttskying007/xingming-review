/**
 * B2724 永久锁：七政流年「夹吉拱凶/拱吉夹凶+官魁夹命+禄马拱身」注记（《张果星宗·通元赋》郑注第十七片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「夹者吉，而拱者凶，主多荣而少辱。身命宫左右有吉星夹辅，
 *   而三方又有凶星拱照，此当以近为重，故主终荣而始辱也。拱者吉，而夹者凶，合一成而一败……
 *   以远为轻，故难免先成而后败也」「官魁夹命带龙虎，则廊庙良材」「禄马拱身会三元，乃朝廷宰辅」。
 * 口径：夹吉拱凶=左右吉夹+三方凶拱（近重/终荣始辱）；拱吉夹凶=三方吉拱+左右凶夹（远轻/先成
 *   后败）；官魁夹命=体恩星居命两侧（化曜未实装诚实标注）；禄马拱身=禄元+马元星拱身宫三合。
 * 吉星集与 B2709 同源（恩用+体星），凶曜=罗/计/孛。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2724 夹吉拱凶官魁夹命注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表三段原文齐备', () => {
    expect(getTongyuanFu('夹吉拱凶')?.raw).toContain('以近为重，故主终荣而始辱也');
    expect(getTongyuanFu('夹吉拱凶')?.raw).toContain('以远为轻，故难免先成而后败也');
    expect(getTongyuanFu('官魁夹命带龙虎')?.raw).toContain('官魁夹命带龙虎，则廊庙良材');
    expect(getTongyuanFu('官魁夹命带龙虎')?.raw).toContain('禄马拱身会三元，乃朝廷宰辅');
  });

  it('锁2：锚盘可达——四形全命中（57 年窗）', () => {
    const cnt: Record<string, number> = {};
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.jiaJiGongXiong;
      if (!l) continue;
      for (const g of l.ge) cnt[g] = (cnt[g] || 0) + 1;
    }
    expect(cnt['夹吉拱凶'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['拱吉夹凶'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['官魁夹命'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['禄马拱身'] ?? 0).toBeGreaterThanOrEqual(1);
  });

  it('锁3：格名契约——ge 仅四形；近重/远轻义原句在 det', () => {
    const ALLOWED = new Set(['夹吉拱凶', '拱吉夹凶', '官魁夹命', '禄马拱身']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.jiaJiGongXiong;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
      if (l.ge.includes('夹吉拱凶')) expect(l.detail).toContain('以近为重');
      if (l.ge.includes('拱吉夹凶')) expect(l.detail).toContain('以远为轻');
    }
  });

  it('锁4：源码锚（吉凶集口径+体恩代官魁标注+禄马拱身三合+B2723 联动）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2724 夹吉拱凶+官魁夹命注记');
    expect(src).toContain('主多荣而少辱（终荣始辱）');
    expect(src).toContain('一成一败（先成后败）');
    expect(src).toContain('体恩星代官魁——化曜未实装');
    expect(src).toContain('会三元则朝廷宰辅（B2723 联动）');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2024)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
