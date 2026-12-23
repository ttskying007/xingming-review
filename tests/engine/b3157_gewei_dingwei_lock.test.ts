/**
 * B3157 — 卷二格局定位段矩阵首批锁（天机 5 支+武曲 6 支）
 *
 * 模块：src/engine/ziwei/ziwei_geju_dingwei.ts（新建 assessGeweiDingwei）
 *       + ziwei_runner.ts 接线（ziweiGeweiDingweiNotes）。
 * 语证：《紫微斗数全书》卷二诸星分论天机/武曲篇篇末「X宫Y地，……A生人财官格」定式矩阵。
 * 判据：主星居宫+同度星+命主年干∈干组 → 注记照录原文（纯注记不改评分）。
 */
import { describe, expect, it } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { assessGeweiDingwei, GEWEI_DINGWEI_TABLE_SIZE } from '../../src/engine/ziwei/ziwei_geju_dingwei.ts';
import { readFileSync } from 'fs';

const mk = (gan: string, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: 1984, lunarMonth: m, lunarDay: d, hour: h, yearGan: gan, yearZhi: '子', gender: 'male' });

describe('B3157 格局定位段矩阵首批', () => {
  it('锁1：源码结构锚（新文件+runner 接线+表规模）', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_geju_dingwei.ts', 'utf-8');
    expect(src).toContain('export function assessGeweiDingwei');
    expect(src).toContain('子午宫入庙，丁己癸甲庚壬生人财官格'); // 天机语证
    expect(src).toContain('丑未宫入庙，与贪狼同度，戊辛生人大贵财官格'); // 武曲贪狼语证
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('assessGeweiDingwei(ziweiChart)');
    expect(GEWEI_DINGWEI_TABLE_SIZE).toBe(201); // B3157 16；B3158 30；B3159 33；B3160 72（12 主星收口）；B3161 昌曲 22（needAux）；B3163 紫微 14+贪狼 14=28（补漏装，needSha）
  });

  it('锁2：真盘扫描——天机居子+丁年生人 → 财官格注记', () => {
    let hit: string | null = null;
    for (const gan of ['丁', '己', '癸', '甲', '庚', '壬'])
      for (let m = 1; m <= 12 && !hit; m++)
        for (let d = 1; d <= 15 && !hit; d++)
          for (let h = 0; h < 12; h++) {
            const c = mk(gan, m, d, h);
            const pal = (c as any).palaces[0];
            if (!pal.mainStars.includes('天机')) continue;
            const notes = assessGeweiDingwei(c);
            const n = notes.find((x) => x.star === '天机' && x.dizhi === '子');
            if (n) {
              expect(n.note).toContain('财官格');
              expect(n.note).toContain('天机篇');
              hit = n.note;
              break;
            }
          }
    expect(hit).not.toBeNull();
  });

  it('锁3：真盘扫描——武曲贪狼同宫丑未+戊年生人 → 大贵财官格（安星律武贪永同宫于丑未）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('戊', m, d, h);
          for (const di of ['丑', '未']) {
            const idx = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].indexOf(di);
            const pal = (c as any).palaces[idx];
            if (!pal.mainStars.includes('武曲') || !pal.mainStars.includes('贪狼')) continue;
            const notes = assessGeweiDingwei(c);
            const n = notes.find((x) => x.star === '武曲' && x.dizhi === di);
            if (n) {
              expect(n.note).toContain('大贵财官格');
              hit = n.note;
              break;
            }
          }
        }
    expect(hit).not.toBeNull();
  });

  it('锁4：门控——非年干组生人不触发（天机子宫甲组外如丙年生人）', () => {
    let tested = false;
    for (let m = 1; m <= 12 && !tested; m++)
      for (let d = 1; d <= 15 && !tested; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('丙', m, d, h);
          const pal = (c as any).palaces[0];
          if (!pal.mainStars.includes('天机')) continue;
          const notes = assessGeweiDingwei(c);
          expect(notes.find((x) => x.star === '天机' && x.dizhi === '子')).toBeUndefined();
          tested = true;
        }
    expect(tested).toBe(true);
  });
});

describe('B3158 定位段矩阵批二（太阳/天同）', () => {
  const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  it('锁5：太阳午宫壬年生人 → 悔吝（反面干组分叉）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('壬', m, d, h);
          const idx = ZHI.indexOf('午');
          if (!(c as any).palaces[idx].mainStars.includes('太阳')) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '太阳' && x.dizhi === '午');
          if (n) {
            expect(n.note).toContain('悔吝');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
  });

  it('锁6：太阳亥宫任意年干 → 陷面警示（亥宫陷逢杀孤寡贫穷）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('甲', m, d, h);
          const idx = ZHI.indexOf('亥');
          if (!(c as any).palaces[idx].mainStars.includes('太阳')) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '太阳' && x.dizhi === '亥');
          if (n) {
            expect(n.note).toContain('陷面警示');
            expect(n.note).toContain('亥宫陷逢杀孤寡贫穷');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
  });

  it('锁7：天同寅宫天梁同度+乙年生人 → 福厚（安星律同天梁寅申同宫）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('乙', m, d, h);
          const idx = ZHI.indexOf('寅');
          const pal = (c as any).palaces[idx];
          if (!pal.mainStars.includes('天同') || !pal.mainStars.includes('天梁')) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '天同' && x.dizhi === '寅');
          if (n) {
            expect(n.note).toContain('福厚');
            expect(n.note).toContain('与天梁同度');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
  });

  it('锁8：天同辰宫丙年生人 → 利达（辰戌和平利达/不耐久分叉）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('丙', m, d, h);
          const idx = ZHI.indexOf('辰');
          if (!(c as any).palaces[idx].mainStars.includes('天同')) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '天同' && x.dizhi === '辰');
          if (n) {
            expect(n.note).toContain('利达');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
  });
});

describe('B3159 定位段矩阵批三（廉贞/天府/太阴）', () => {
  const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  it('锁9：廉贞申宫丙年生人 → 次之（申宫入庙甲庚戊贵格丙次之分叉）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('丙', m, d, h);
          const idx = ZHI.indexOf('申');
          if (!(c as any).palaces[idx].mainStars.includes('廉贞')) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '廉贞' && x.dizhi === '申');
          if (n) {
            expect(n.note).toContain('次之');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
  });

  it('锁10：廉贞巳宫贪狼同度丙年生人 → 有祸（六丙生人有祸）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('丙', m, d, h);
          const idx = ZHI.indexOf('巳');
          const pal = (c as any).palaces[idx];
          if (!pal.mainStars.includes('廉贞') || !pal.mainStars.includes('贪狼')) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '廉贞' && x.dizhi === '巳');
          if (n) {
            expect(n.note).toContain('有祸');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
  });

  it('锁11：天府命宫在辰+甲年生人 → 不贵（安命判据 needMingGong，mock 命宫名）', () => {
    // 真盘 1984 甲子参数空间内「命宫在辰且天府在辰」组合不存在 → mock 命宫名（B2999 先例）
    let hit = 0;
    for (let m = 1; m <= 12; m++)
      for (let d = 1; d <= 15; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('甲', m, d, h) as any;
          const pal = c.palaces[ZHI.indexOf('辰')];
          if (!pal.mainStars.includes('天府')) continue;
          c.palaces[ZHI.indexOf('辰')] = { ...pal, name: '命宫' }; // mock 安命此宫（palace 属性可能不可写，替换对象）
          const all = assessGeweiDingwei(c);
          const n = all.find((x) => x.star === '天府' && x.dizhi === '辰' && x.note.includes('不贵'));
          if (n) {
            expect(n.note).toContain('安命');
            hit++;
          }
          // 门控：非命宫时「不贵」行不触发（辰戌廉贞同度行仍合法存在，不检查）
          c.palaces[ZHI.indexOf('辰')] = { ...pal, name: '疾厄' };
          const gated = assessGeweiDingwei(c).find((x) => x.star === '天府' && x.dizhi === '辰' && x.note.includes('不贵'));
          expect(gated).toBeUndefined();
        }
    expect(hit).toBeGreaterThan(0);
  });

  it('锁12：太阴亥宫丙年生人 → 财官格（戌亥入庙）+乙干外门控', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('丙', m, d, h);
          const idx = ZHI.indexOf('亥');
          if (!(c as any).palaces[idx].mainStars.includes('太阴')) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '太阴' && x.dizhi === '亥');
          if (n) {
            expect(n.note).toContain('财官格');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
    // 门控：庚干不在丙丁组 → 太阴亥无注记
    for (let m = 1; m <= 12; m++)
      for (let d = 1; d <= 15; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('庚', m, d, h);
          const idx = ZHI.indexOf('亥');
          if (!(c as any).palaces[idx].mainStars.includes('太阴')) continue;
          expect(assessGeweiDingwei(c).find((x) => x.star === '太阴' && x.dizhi === '亥')).toBeUndefined();
        }
  });

  it('锁13：巨门子午干分叉——丁年生人福厚/丙年生人主困', () => {
    let thick: string | null = null;
    let kun: string | null = null;
    for (let m = 1; m <= 12 && (!thick || !kun); m++)
      for (let d = 1; d <= 15 && (!thick || !kun); d++)
        for (let h = 0; h < 12; h++) {
          if (!thick) {
            const c = mk('丁', m, d, h);
            const pal = (c as any).palaces.find((p: any) => ['子', '午'].includes(p.dizhi) && p.mainStars.includes('巨门'));
            if (pal) {
              const n = assessGeweiDingwei(c).find((x) => x.star === '巨门' && x.dizhi === pal.dizhi);
              if (n) {
                expect(n.note).toContain('福厚');
                thick = n.note;
              }
            }
          }
          if (!kun) {
            const c = mk('丙', m, d, h);
            const pal = (c as any).palaces.find((p: any) => ['子', '午'].includes(p.dizhi) && p.mainStars.includes('巨门'));
            if (pal) {
              const n = assessGeweiDingwei(c).find((x) => x.star === '巨门' && x.dizhi === pal.dizhi);
              if (n) {
                expect(n.note).toContain('主困');
                kun = n.note;
              }
            }
          }
        }
    expect(thick).not.toBeNull();
    expect(kun).not.toBeNull();
  });

  it('锁14：天相卯酉干分叉——乙年生人吉/甲年生人主困', () => {
    let ji: string | null = null;
    let kun: string | null = null;
    for (let m = 1; m <= 12 && (!ji || !kun); m++)
      for (let d = 1; d <= 15 && (!ji || !kun); d++)
        for (let h = 0; h < 12; h++) {
          if (!ji) {
            const c = mk('乙', m, d, h);
            const pal = (c as any).palaces.find((p: any) => ['卯', '酉'].includes(p.dizhi) && p.mainStars.includes('天相'));
            if (pal) {
              const n = assessGeweiDingwei(c).find((x) => x.star === '天相' && x.dizhi === pal.dizhi);
              if (n) {
                expect(n.note).toContain('吉');
                ji = n.note;
              }
            }
          }
          if (!kun) {
            const c = mk('甲', m, d, h);
            const pal = (c as any).palaces.find((p: any) => ['卯', '酉'].includes(p.dizhi) && p.mainStars.includes('天相'));
            if (pal) {
              const n = assessGeweiDingwei(c).find((x) => x.star === '天相' && x.dizhi === pal.dizhi);
              if (n) {
                expect(n.note).toContain('主困');
                kun = n.note;
              }
            }
          }
        }
    expect(ji).not.toBeNull();
    expect(kun).not.toBeNull();
  });

  it('锁15：七杀巳亥紫微同度——丙年生人财官格（安星律紫杀永同宫巳亥）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('丙', m, d, h);
          const pal = (c as any).palaces.find((p: any) => ['巳', '亥'].includes(p.dizhi) && p.mainStars.includes('七杀') && p.mainStars.includes('紫微'));
          if (!pal) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '七杀' && x.dizhi === pal.dizhi);
          if (n) {
            expect(n.note).toContain('财官格');
            expect(n.note).toContain('与紫微同度');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
  });

  it('锁16：破军卯酉廉贞同度三干分叉——乙利/丙不耐久（安星律廉破永同宫卯酉）', () => {
    let li: string | null = null;
    let buNai: string | null = null;
    for (let m = 1; m <= 12 && (!li || !buNai); m++)
      for (let d = 1; d <= 15 && (!li || !buNai); d++)
        for (let h = 0; h < 12; h++) {
          if (!li) {
            const c = mk('乙', m, d, h);
            const pal = (c as any).palaces.find((p: any) => ['卯', '酉'].includes(p.dizhi) && p.mainStars.includes('破军') && p.mainStars.includes('廉贞'));
            if (pal) {
              const n = assessGeweiDingwei(c).find((x) => x.star === '破军' && x.dizhi === pal.dizhi);
              if (n) {
                expect(n.note).toContain('利');
                li = n.note;
              }
            }
          }
          if (!buNai) {
            const c = mk('丙', m, d, h);
            const pal = (c as any).palaces.find((p: any) => ['卯', '酉'].includes(p.dizhi) && p.mainStars.includes('破军') && p.mainStars.includes('廉贞'));
            if (pal) {
              const n = assessGeweiDingwei(c).find((x) => x.star === '破军' && x.dizhi === pal.dizhi);
              if (n) {
                expect(n.note).toContain('不耐久');
                buNai = n.note;
              }
            }
          }
        }
    expect(li).not.toBeNull();
    expect(buNai).not.toBeNull();
  });

  it('锁17：文昌寅午戌三合局——丁年生人财官格+乙干外门控（auxStars 判据）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 15 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('丁', m, d, h);
          const pal = (c as any).palaces.find((p: any) => ['寅', '午', '戌'].includes(p.dizhi) && (p.auxStars ?? []).includes('文昌'));
          if (!pal) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '文昌' && x.dizhi === pal.dizhi);
          if (n) {
            expect(n.note).toContain('财官格');
            expect(n.note).toContain('寅午戌宫得地');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
    // 门控：壬干不在丁己甲庚组 → 文昌寅午戌无注记
    for (let m = 1; m <= 12; m++)
      for (let d = 1; d <= 15; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('壬', m, d, h);
          const pal = (c as any).palaces.find((p: any) => ['寅', '午', '戌'].includes(p.dizhi) && (p.auxStars ?? []).includes('文昌'));
          if (!pal) continue;
          expect(assessGeweiDingwei(c).find((x) => x.star === '文昌' && x.dizhi === pal.dizhi)).toBeUndefined();
        }
  });

  it('锁18：文曲巳酉丑紫微同宫——辛年生人大富贵格（探针预验 m1d5h5gan丙酉可达）', () => {
    let hit: string | null = null;
    for (let m = 1; m <= 12 && !hit; m++)
      for (let d = 1; d <= 20 && !hit; d++)
        for (let h = 0; h < 12; h++) {
          const c = mk('辛', m, d, h);
          const pal = (c as any).palaces.find((p: any) => ['巳', '酉', '丑'].includes(p.dizhi) && (p.auxStars ?? []).includes('文曲') && p.mainStars.includes('紫微'));
          if (!pal) continue;
          const n = assessGeweiDingwei(c).find((x) => x.star === '文曲' && x.dizhi === pal.dizhi);
          if (n) {
            expect(n.note).toContain('大富贵格');
            expect(n.note).toContain('与紫微同度');
            hit = n.note;
          }
        }
    expect(hit).not.toBeNull();
  });
});
