/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 批4 回归测试：R9 导出系统重建。
 * 分三层：
 *  - 命理导出：buildSectionBlocks 输出 5 个新章节（皇极/铁板/邵子/大定/关键年份）
 *    与 crossValidation 全系统 21 对矩阵（svgCrossMatrix）。
 *  - 风水导出：buildFengshuiSectionBlocks 阳宅/阴宅全章节 + 静态可视化图解章节
 *    （罗盘/九宫/户型/明堂/龙脉 SVG），地图截图挂 env/satellite。
 *  - 自包含性：buildSelfContainedHtml → isSelfContained 无外链。
 */

import { describe, it, expect, vi, beforeAll } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { calculateTiebanWithKinship } from '../../src/engine/tieban/tieban_engine';
import { calculateShaozi } from '../../src/engine/shaozi/shaozi_engine';
import { calculateHuangji } from '../../src/engine/huangji/huangji_engine';
import { runDading } from '../../src/engine/runners/dading_runner';
import { calculateLifecycle } from '../../src/engine/lifecycle_engine';
import { solarToLunar } from '../../src/engine/date_selection_engine';
import type { FullXMSYReport } from '../../src/engine/types';
import {
  buildSectionBlocks,
  buildFengshuiSectionBlocks,
} from '../../src/utils/report_section_content';
import { buildSelfContainedHtml, isSelfContained } from '../../src/utils/report_html';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry';

vi.setConfig({ testTimeout: 180000 });

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

/** 一次排盘获取全部 7 系统引擎结果（与批3 同模式） */
function buildReport(dateStr: string) {
  const d = new Date(dateStr);
  const bazi = calculateBazi(dateStr, BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
  const baziScoring = calculateBaziScoring(bazi);
  const lunar = solarToLunar(d);
  const hourIdx = Math.floor(((d.getHours() + 1) % 24) / 2);
  const ziwei = calculateZiweiChart({
    lunarYear: lunar.year, lunarMonth: lunar.month, lunarDay: lunar.day,
    hour: hourIdx, yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
    gender: 'male' as 'male' | 'female',
  });
  const tieban = calculateTiebanWithKinship(bazi);
  const shaozi = calculateShaozi({
    yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
    monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
    dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
    hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
    birthHour: d.getHours(), birthMinute: d.getMinutes(),
    birthYear: d.getFullYear(),
    lunarMonth: lunar.month, lunarDay: lunar.day,
  });
  const huangji = calculateHuangji(
    { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours() },
    d.getFullYear(),
  );
  const dading = runDading(bazi, d, { gender: '男' }).dadingResult;
  return { bazi, baziScoring, ziwei, tieban, shaozi, huangji, dading };
}

const birthData = {
  year: 1990, month: 6, day: 15, hour: 8, gender: '男',
  birthLongitude: BEIJING_LNG, birthLatitude: BEIJING_LAT, birthTimezone: 8,
};

let report: FullXMSYReport | null = null;

// ═══════════════════════════════════════════
// 命理导出：5 新章节 + 交叉验证矩阵
// ═══════════════════════════════════════════

describe('R9-1 命理导出全系统化', () => {
  beforeAll(() => {
    const engines = buildReport('1990-06-15 08:00:00');
    const lc = calculateLifecycle(birthData, {
      astrometricData: { bazi: engines.bazi } as FullXMSYReport['astrometricData'],
      baziScoring: engines.baziScoring,
      ziweiChart: engines.ziwei,
      huangjiResult: engines.huangji,
      tiebanResult: engines.tieban,
      shaoziResult: engines.shaozi,
      dadingResult: engines.dading,
    } as Partial<FullXMSYReport>, 60);
    report = {
      inputData: {
        birthDateTime: '1990-06-15 08:00:00',
        originalBirthDateTime: '1990-06-15 08:00:00',
        longitude: BEIJING_LNG,
        latitude: BEIJING_LAT,
        isLeapMonth: false,
      },
      meta: { generatedTime: '2025-01-01T00:00:00+08:00' },
      astrometricData: { bazi: engines.bazi } as FullXMSYReport['astrometricData'],
      baziChart: engines.bazi,
      baziScoring: engines.baziScoring,
      ziweiChart: engines.ziwei,
      huangjiResult: engines.huangji,
      tiebanResult: engines.tieban,
      shaoziResult: engines.shaozi,
      dadingResult: engines.dading,
      lifecycleReport: lc,
    } as unknown as FullXMSYReport;
  });

  it('5 个新章节 builder 输出完整（皇极/铁板/邵子/大定/关键年份）', () => {
    expect(report).not.toBeNull();
    const blocks = buildSectionBlocks({
      sections: getSectionsByCategory('mingli').filter((s) =>
        ['ml_huangji', 'ml_tieban', 'ml_shaozi', 'ml_dading', 'ml_keyyears'].includes(s.id),
      ),
      mingli: { report, userName: '测试命主', birthInfo: '1990-06-15 08:00' },
      yang: { data: null },
      yin: { data: null },
    });

    const byId = Object.fromEntries(blocks.map((b) => [b.id, b.bodyHtml]));

    // 皇极：值年卦信息 + 卦气曲线（svgDayunBars）
    expect(byId['ml_huangji']).toContain('皇极经世 · 值年卦');
    expect(byId['ml_huangji']).toContain('值年卦气曲线');
    expect(byId['ml_huangji']).toContain('<svg');

    // 铁板：太玄推演 + 条文全列
    expect(byId['ml_tieban']).toContain('太玄推演');
    expect(byId['ml_tieban']).toContain('铁板条文全列');
    expect(byId['ml_tieban']).toContain('<tr>');

    // 邵子：条文与数取法
    expect(byId['ml_shaozi']).toContain('邵子神数 · 条文与数取法');

    // 大定：四宫九域 + 流年全量
    expect(byId['ml_dading']).toContain('元会运世四宫');
    expect(byId['ml_dading']).toContain('流年逐岁全量');

    // 关键年份：1-80 岁全量曲线 + 转折点 + 全量表
    expect(byId['ml_keyyears']).toContain('关键年份评分曲线（1-80 岁）');
    expect(byId['ml_keyyears']).toContain('<svg');
    // 行数 = 数据行 + 表头 ≥ 55（60 年 lifecycle）
    const rows = (byId['ml_keyyears'].match(/<tr>/g) || []).length;
    expect(rows).toBeGreaterThanOrEqual(55);
  });

  it('crossValidation builder 输出全系统 21 对矩阵（svgCrossMatrix）', async () => {
    // B3006：crossValidation 段实现迁 report_mingli_event_sections（动态加载），先预热
    const { __mlEventSections } = await import('../../src/utils/report_section_content.ts');
    __mlEventSections.warmup();
    await import('../../src/utils/report_mingli_event_sections.ts');
    expect(report).not.toBeNull();
    const blocks = buildSectionBlocks({
      sections: getSectionsByCategory('mingli').filter((s) => s.id === 'ml_cross'),
      mingli: { report, userName: '测试命主' },
      yang: { data: null },
      yin: { data: null },
    });
    expect(blocks).toHaveLength(1);
    const html = blocks[0].bodyHtml;
    expect(html).toContain('全系统交叉验证矩阵');
    expect(html).toContain('<svg'); // svgCrossMatrix
    expect(html).toContain('21'); // 21 对汇总
    expect(html).toContain('系统对');
  });

  it('命理导出 HTML 自包含（isSelfContained 通过，无外链）', () => {
    expect(report).not.toBeNull();
    const blocks = buildSectionBlocks({
      sections: getSectionsByCategory('mingli').filter((s) => s.defaultEnabled),
      mingli: { report, userName: '测试命主', birthInfo: '1990-06-15 08:00' },
      yang: { data: null },
      yin: { data: null },
    });
    const html = buildSelfContainedHtml({
      title: '命盘分析报告',
      subtitle: '命理综合报告',
      category: 'mingli',
      meta: [{ label: '命主', value: '测试命主' }],
      sections: blocks,
      theme: 'ink',
      generatedAt: '2025-01-01T00:00:00+08:00',
      disclaimer: '仅供文化研究参考。',
    });
    expect(isSelfContained(html)).toBe(true);
  });
});

// ═══════════════════════════════════════════
// 风水导出：buildFengshuiSectionBlocks（阳宅/阴宅）
// ═══════════════════════════════════════════

describe('R9-2 风水导出全量章节', () => {
  it('ml_events 事件应期章节：融合表输出 + 概率口径说明（P1）', async () => {
    const { __mlEventSections } = await import('../../src/utils/report_section_content.ts');
    __mlEventSections.warmup();
    await import('../../src/utils/report_mingli_event_sections.ts');
    expect(report).not.toBeNull();
    const blocks = buildSectionBlocks({
      sections: getSectionsByCategory('mingli').filter((s) => s.id === 'ml_events'),
      mingli: { report, userName: '测试命主', birthInfo: '1990-06-15 08:00' },
      yang: { data: null },
      yin: { data: null },
    });
    expect(blocks.length).toBe(1);
    const html = blocks[0].bodyHtml;
    // 有可聚合事件（fixture 含紫微/铁板/邵子/皇极/大定）
    expect(html).toContain('<table');
    expect(html).toContain('事件');
    expect(html).toContain('融合力量');
    expect(html).toContain('非必然断语');
  });

  it('阳宅：注册章节全出 + 可视化图解（罗盘/九宫/户型 SVG）', () => {
    const yangData = {
      degree: 135,
      facing: '巳山亥向',
      sitting: '巳',
      flyingStar: {
        grid: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ n: String(n), star: `${n}` })),
      },
      floorPlan: {
        walls: [
          { x1: 0, y1: 0, x2: 400, y2: 0 },
          { x1: 0, y1: 0, x2: 0, y2: 300 },
          { x1: 400, y1: 0, x2: 400, y2: 300 },
          { x1: 0, y1: 300, x2: 400, y2: 300 },
        ],
      },
    };
    const blocks = buildFengshuiSectionBlocks({
      type: 'yang',
      data: yangData,
      userName: '测试宅主',
      extras: {
        mapImageDataUrl: 'data:image/png;base64,AAAA',
        patterns: [
          { label: '旺财格局', tone: 'auspicious' },
          { label: '路冲煞', tone: 'inauspicious' },
        ],
      },
    });

    const ids = blocks.map((b) => b.id);
    // 注册表 10 章节 + 可视化 + 概览
    for (const s of getSectionsByCategory('yang')) expect(ids).toContain(s.id);
    expect(ids).toContain('yang_visuals');
    expect(ids).toContain('yang_overview');

    const visuals = blocks.find((b) => b.id === 'yang_visuals')!.bodyHtml;
    expect(visuals).toContain('罗盘立向示意');
    expect(visuals).toContain('玄空飞星九宫盘');
    expect(visuals).toContain('户型结构静态图');
    expect((visuals.match(/<svg/g) || []).length).toBeGreaterThanOrEqual(3);

    // 地图截图挂 env 章节
    const env = blocks.find((b) => b.id === 'yang_env')!;
    expect(env.images.length).toBeGreaterThanOrEqual(1);
    expect(env.images[0].dataUrl).toBe('data:image/png;base64,AAAA');

    // 概览仪表盘含格局标签
    const overview = blocks.find((b) => b.id === 'yang_overview')!.bodyHtml;
    expect(overview).toContain('旺财格局');
    expect(overview).toContain('路冲煞');
  });

  it('阴宅：注册章节全出 + 可视化图解（明堂/龙脉 SVG）', () => {
    const yinData = {
      degree: 200,
      facing: '午山子向',
      sitting: '午',
      dragonVeins: [
        { level: 'main', path: [[116.4, 39.9], [116.41, 39.91], [116.42, 39.9]] },
        { level: 'branch', path: [[116.4, 39.9], [116.42, 39.92]] },
      ],
      mingTang: { facingName: '子向' },
      fourSymbols: { qinglong: { score: 70 }, baihu: { score: 60 } },
    };
    const blocks = buildFengshuiSectionBlocks({
      type: 'yin',
      data: yinData,
      extras: { mapImageDataUrl: 'data:image/jpeg;base64,BBBB' },
    });

    const ids = blocks.map((b) => b.id);
    for (const s of getSectionsByCategory('yin')) expect(ids).toContain(s.id);
    expect(ids).toContain('yin_visuals');

    const visuals = blocks.find((b) => b.id === 'yin_visuals')!.bodyHtml;
    expect(visuals).toContain('罗盘立向示意');
    expect(visuals).toContain('明堂与四象示意');
    expect(visuals).toContain('龙脉走势图');
    expect((visuals.match(/<svg/g) || []).length).toBeGreaterThanOrEqual(3);

    // 卫星截图挂 satellite 章节
    const sat = blocks.find((b) => b.id === 'yin_satellite')!;
    expect(sat.images.length).toBeGreaterThanOrEqual(1);
    expect(sat.images[0].dataUrl).toBe('data:image/jpeg;base64,BBBB');
  });

  it('数据为空时仍输出全部注册章节（占位降级），不抛异常', () => {
    const blocks = buildFengshuiSectionBlocks({ type: 'yang', data: null });
    expect(blocks.length).toBe(getSectionsByCategory('yang').length);
    // 无数据 → 无可视化章节，全部为占位正文
    for (const b of blocks) expect(b.bodyHtml.length).toBeGreaterThan(0);
  });

  it('风水报告 HTML 自包含（阳宅含图）', () => {
    const blocks = buildFengshuiSectionBlocks({
      type: 'yang',
      data: {
        degree: 90,
        facing: '子山午向',
        sitting: '子',
        floorPlan: { walls: [{ x1: 0, y1: 0, x2: 300, y2: 0 }] },
      },
    });
    const html = buildSelfContainedHtml({
      title: '阳宅风水分析报告',
      subtitle: '阳宅风水报告',
      category: 'yang',
      meta: [{ label: '宅主', value: '测试' }],
      sections: blocks,
      theme: 'ink',
      generatedAt: '2025-01-01T00:00:00+08:00',
      disclaimer: '仅供文化研究参考。',
    });
    expect(html).toContain('<svg');
    expect(isSelfContained(html)).toBe(true);
  });
});
