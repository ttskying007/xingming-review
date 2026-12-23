// B1877 锁：紫微职业断诀三条（商贾/术艺/僧道）注记引擎
// 语料：全书四等诀后职业章（锚点「论人有无商贾之命」）。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessCareerOracle } from '../../src/engine/ziwei/ziwei_career_oracle';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

function mkChart(y: number, m: number, d: number, h: number, g: string, z: string): ZiweiChart {
  return calculateZiweiChart({
    lunarYear: y, lunarMonth: m, lunarDay: d, hour: h,
    yearGan: g, yearZhi: z, gender: 'male',
  } as any) as ZiweiChart;
}

function palaceIdxByName(chart: ZiweiChart, name: string): number {
  return chart.palaces.findIndex((p) => p.name === name);
}

function addMainStar(chart: ZiweiChart, idx: number, star: string): ZiweiChart {
  const palaces = chart.palaces.map((p, i) =>
    i === idx ? { ...p, mainStars: [...p.mainStars, star] } : p,
  );
  return { ...chart, palaces } as ZiweiChart;
}

/** 清空某星全部原生位置后唯一注入 idx 宫（避免原生星占位干扰） */
function relocateStar(chart: ZiweiChart, idx: number, star: string): ZiweiChart {
  const palaces = chart.palaces.map((p, i) =>
    i === idx
      ? { ...p, mainStars: [...p.mainStars.filter((s) => s !== star), star] }
      : { ...p, mainStars: p.mainStars.filter((s) => s !== star) },
  );
  return { ...chart, palaces } as ZiweiChart;
}

describe('B1877 职业断诀三条', () => {
  it('1.1 商贾线 A：三方贪+月+杀+机/梁聚→经商注记', () => {
    const chart = mkChart(1984, 12, 5, 0, '戊', '子');
    const ming = chart.mingGong;
    const sf = [(ming + 4) % 12, (ming + 8) % 12, (ming + 6) % 12];
    let c = addMainStar(chart, ming, '贪狼');
    c = addMainStar(c, sf[0], '太阴');
    c = addMainStar(c, sf[1], '七杀');
    c = addMainStar(c, sf[2], '天机');
    const notes = assessCareerOracle(c);
    const r = notes.find((n) => n.career === '商贾' && n.verdict.includes('贪月同殺'));
    expect(r).toBeTruthy();
    expect(r!.verdict).toContain('湖海营营');
  });

  it('1.2 商贾线 B：武曲在迁移宫→利市场', () => {
    const chart = mkChart(1984, 12, 5, 0, '戊', '子');
    const qy = palaceIdxByName(chart, '迁移');
    const c = addMainStar(chart, qy, '武曲');
    const notes = assessCareerOracle(c);
    const r = notes.find((n) => n.verdict.includes('武曲在迁移'));
    expect(r).toBeTruthy();
  });

  it('2.1 术艺线 A：武曲在命化忌加杀（辰戌丑未见贪狼前提）→细巧艺术', () => {
    const chart = mkChart(1984, 12, 5, 0, '戊', '子');
    const ming = chart.mingGong;
    // 命宫丑∈辰戌丑未，前提需三方见贪狼——注入
    const sf2 = [(ming + 4) % 12, (ming + 8) % 12, (ming + 6) % 12];
    let c = addMainStar(chart, sf2[0], '贪狼');
    c = addMainStar(c, ming, '武曲');
    const palaces = c.palaces.map((p, i) =>
      i === ming ? { ...p, sihua: [...p.sihua, '化忌'], shaStars: [...p.shaStars, '火星'] } : p,
    );
    c = { ...c, palaces } as ZiweiChart;
    const notes = assessCareerOracle(c);
    const r = notes.find((n) => n.career === '术艺' && n.verdict.includes('细巧艺术'));
    if (['寅', '申', '巳', '亥', '辰', '戌', '丑', '未'].includes(c.palaces[ming].dizhi)) {
      expect(r).toBeTruthy();
    } else {
      expect(r).toBeUndefined();
    }
  });

  it('2.2 术艺线 C：天府居迁移→奇工', () => {
    const chart = mkChart(1984, 12, 5, 0, '戊', '子');
    const qy = palaceIdxByName(chart, '迁移');
    const c = relocateStar(chart, qy, '天府'); // 1984 盘天府原生在 4 宫，须迁位
    const notes = assessCareerOracle(c);
    const r = notes.find((n) => n.verdict.includes('奇工'));
    expect(r).toBeTruthy();
  });

  it('3.1 僧道线：紫微居卯酉+劫空+羊火+化忌+无主星+父母妻子殺→僧道', () => {
    const chart = mkChart(1984, 12, 5, 0, '戊', '子');
    const ming = chart.mingGong;
    // 强制命宫地支为卯酉场景：直接选定紫微所在卯/酉宫并临时改 mingGong
    const mao = chart.palaces.findIndex((p) => p.dizhi === '卯');
    let c = relocateStar(chart, mao, '紫微'); // 卯宫须为紫微独坐（清原生他宫紫微）
    const palaces = c.palaces.map((p, i) => {
      if (i === mao) {
        return {
          ...p,
          sihua: [...p.sihua, '化忌'],
          shaStars: [...p.shaStars, '地劫', '擎羊'],
        };
      }
      if (p.name === '父母' || p.name === '子女') {
        return { ...p, shaStars: [...p.shaStars, '陀罗'] };
      }
      return p;
    });
    c = { ...c, mingGong: mao, palaces } as ZiweiChart;
    const notes = assessCareerOracle(c);
    const r = notes.find((n) => n.career === '僧道');
    expect(r).toBeTruthy();
    expect(r!.quote).toContain('方可断及');
  });

  it('4.1 语料锚点在场', () => {
    const corpus = readFileSync(join(process.cwd(), 'docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf-8');
    expect(corpus).toContain('论人有无商贾之命');
    expect(corpus).toContain('细巧艺术');
    expect(corpus).toContain('方可断及');
  });

  it('4.2 基线盘（三方干净盘）不滥发职业注记', () => {
    const chart = mkChart(1984, 12, 5, 0, '戊', '子');
    const notes = assessCareerOracle(chart);
    expect(notes.length).toBeLessThanOrEqual(2);
  });
});
