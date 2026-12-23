// @vitest-environment jsdom
/**
 * B5275 —— 「综合报告」补充体系面板（用户反馈：报告要详细、全面、便于导出观看）
 *
 * 背景：`SummaryReportPanel` 原先只有 八字/紫微/大运/交叉验证/人生维度/关键年份 六块；
 * 七政四余、铁板/邵子/皇极、大定、奇门、六爻、六亲/神煞/格局、完整性口径只能去
 * 「深度数据」原始 JSON 里翻。本批新增 6 个面板 + 目录导航 + 打印前自动展开 + 打印样式。
 *
 * 锁的分工：
 *   ① 运行时：有数据时关键字段真的上屏（不是空壳）；
 *   ② 运行时：缺数据时写「本次未产出」（诚实，不伪造 0/吉）；
 *   ③ 结构：6 个面板已挂进 SummaryReportPanel，且打印前 setAllSections(true)；
 *   ④ 结构：print.css 真的被 import（此前是零引用死资产）。
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import React from 'react';
import { EXTRA_SUMMARY_SECTIONS } from '../../src/components/panels/summary_report_extra_sections.tsx';
import type { FullXMSYReport } from '../../src/engine/types.ts';

function read(p: string): string {
  return readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
}

/** 最小可用报告：只提供本批要展示的字段（其余由可选链自然跳过） */
function buildReport(): FullXMSYReport {
  const r = {
    meta: {
      generatedTime: '2026-11-29T12:00:00.000Z',
      systemVersion: { mansionSystem: '果老', siyuAlgorithm: 'GEOCENTRIC', dayNightPrecision: true },
    },
    astrometricData: {
      mingGongName: '子', mingDuName: '女', shenGongName: '丑', shenDuName: '斗',
      mingDuRuler: '土', shenDuRuler: '木', mingGongRuler: '土',
      isDaytime: true, solarTime: '1990-05-01 12:30',
      stars: {
        sun: { name: '太阳', longitude: 123.456, palaceName: '卯', mansionName: '房', mansionDegree: 3.21, brightness: '明', isRetrograde: false },
      },
      ennYongChouNan: {
        tiStar: '火星', tiElement: '火', enStars: ['木星'], yongStars: ['太阳'],
        xieStars: ['土星'], chouStars: ['金星'], nanStars: ['水星'],
        basis: [{ star: '木星', element: '木', role: '恩', reason: '木生火（生体）' }],
      },
      limitMode: 'DONGWEI_DEGREE',
    },
    qizhengXianShensha: {
      steps: [{ startAge: 10, endAge: 19, ganzhi: '甲子', palace: '命宫', total: 9, notes: [{ rule: '限运逢煞', verdict: '主变动', quote: '经云' }] }],
      stepsWithNotes: 1, totalSteps: 1, totalNotes: 9,
    },
    qizhengRecentYears: [
      { year: 2026, ganZhi: '丙午', xiaoxianBranch: '午', limitPalace: '命宫', score: 72, shenshaNames: ['白虎'], shenshaCount: 1 },
    ],
    tiebanResult: {
      taixuanTotal: 12345, xiantianGua: '乾', houtianGua: '坤', bianYao: 3, xiantianMethod: 'standard',
      kaoKe: { keNumber: 2, method: '六亲反推法', verified: true },
      clauses: [{ id: 1, domain: '父母', clause: '父年长而母年少', confidence: 0.9, keyNumber: 1, source: '铁板' }],
      score: 81,
      baguaJiaze: { baseId: 7184, clauseIds: [1, 2] },
      yearlyClauses: [{}],
      kaoKeDetail: undefined,
    },
    shaoziResult: {
      factSum: 1, tianshuDishu: { tianshu: 11, dishu: 22, total: 33 },
      xiantianMingGua: { upper: '乾', lower: '坤' },
      sanMingShu: { tianmingShu: 101, dimingShu: 202, renmingShu: 303 },
      minuteBase: 1, yuanHuiYunShi: { yuan: 1, hui: 2, yun: 3, shi: 4 }, shaoziBase: 1, score: 77,
      clauses: [{ id: 2, category: '性情', clause: '性刚而好胜', source: '邵子' }],
      houtianMingGua: { upper: '坎', lower: '离', dongYao: 3 },
      kaoKe: { bestHourGan: '壬', bestHourZhi: '子', bestKe: 0, hitCount: 2, currentRank: 1, total: 96 },
      huntianResult: {},
      yearlyClauses: [{}],
    },
    huangjiResult: {
      natalGua: '乾', annualGua: '革', guaSequence: 49, bianYao: 2, direction: '南', score: 66,
      matchedClauses: [{ clauseId: 14001, clauseText: '皇极天书条文', guaSource: '本命乾', confidence: 0.8, contextReading: '', clause: {} }],
      cosmicCycle: { yuan: 1, hui: 7, yun: 192, shi: 10, yunInHui: 12, shiInYun: 10, yearInShi: 14 },
      yearlyScores: [{}, {}, {}],
      natalScore: 70, annualScore: 66, monthScore: 60, dayScore: 58,
    },
    dadingResult: {
      gender: '男',
      core: {
        base: 720, baseName: '错数', total: 1234, digits: [1, 2, 3, 4],
        guas: [{ seat: '元', digit: 1, gua: '乾', season: '春', manage: '根基祖业' }],
        lacks: [],
        items: [{ gz: '甲子', gua: '乾', gong: '乾', nayin: '海中金', n: 12, zheng: 1, up: '乾', down: '乾' }],
      },
      arch: { map: {}, lines: ['「运」宫受「会」宫克制'] },
      fullLife: {
        yuanShu: { total: 1234 }, gender: '男', genderNote: '',
        rows: [{ age: 1, year: 1990, taiSui: '庚午', liuNianShu: 1044, xiangYing: ['太岁还元'], verdict: '吉' }],
      },
      duanjue: [{ name: '雷风惊夏', text: '春冬生者必富必贵' }],
      nine: { domains: [{ name: '祖业', seat: '元', level: 'good', lines: ['祖业可承'] }], shensha: [{ seat: '元', gua: '乾', pillar: '年', char: '甲', part: '干', ji: ['天乙'], xiong: [] }], seatAna: [] },
      yongji: { yong: ['金', '水'], ji: ['火'] },
      luck: [{ seat: '元', range: [1, 20], season: '春', theme: '根基', verdict: '吉', level: 'good', detail: '', gua: '乾', gwx: '金', yong: [], ji: [], archNote: '', ss: [], ssNote: '', domains: [] }],
      flow: [{ age: 1, year: 1990, gz: '庚午', gua: '乾', gong: '元', n: 1, stage: '童限', rel: '', qi: '', qixie: '', yjYear: '', yjWhy: '', shaJi: [], shaXiong: [], level: '吉', tips: [], clause: '流年断语示例', ciText: '', steps: [] }],
      kinship: { gongGua: '乾', gongWx: '金', gender: '男', yaos: [], readings: [{ relation: '父母', label: '父', present: true, strength: 'strong', yaoGz: '甲子', pos: 1, wx: '水', count: 1, lines: ['用神现于初爻'] }], summary: '六亲总述示例' },
      calcSteps: [],
    },
    starPowers: {
      sun: { starName: '太阳', totalPower: 97, brightnessScore: 90, dayNightModifier: 15, seasonalModifier: -8, palaceModifier: 0, breakdown: '亮度(明)=90 | 昼夜=+15' },
    },
    conjunctions: [{ star1: '罗睺', star2: '计都', angle: 180, type: '冲', exactness: 1, effect: 'inauspicious', description: '罗计对冲，蚀轴激荡' }],
    sensitivity: { isMoonNearBoundary: false, moonDistanceToBoundary: 8.76, affectedPalaces: [], boundaryAnalysis: '太阴在宫舍中心，根基厚重' },
    qimenResult: {
      success: true, timing: 1,
      chart: {
        type: 'hour', solarTerm: '立夏', juNumber: 4, juType: 'yang', yuanType: '上元',
        tianPan: [{ palace: '坎一', palaceIndex: 0, diZhi: [], tianPanStar: '天蓬', tianPanQi: '丙' }],
        diPan: [{ palace: '坎一', palaceIndex: 0, diZhi: [], diPanQi: '丁' }],
        renPan: [{ palace: '坎一', palaceIndex: 0, diZhi: [], door: '休门' }],
        shenPan: [{ palace: '坎一', palaceIndex: 0, diZhi: [], god: '值符' }],
        kongWang: ['戌'], maXing: '寅', xunShou: '甲子', zhiFu: '天蓬', zhiShi: '休门',
        yearGanZhi: '庚午', monthGanZhi: '辛巳', dayGanZhi: '甲子', hourGanZhi: '庚午',
      },
      patterns: [{ name: '天遁', type: '吉格', description: '天时俱佳', score: 95 }],
      yongshen: {
        dayGanYongshen: '坎一', hourGanYongshen: '离九', yongshenPalace: 0, yongshenStar: '天英',
        yongshenDoor: '景门', yongshenGod: '九天', isWang: true, analysis: '用神旺相', questionType: '综合', doorFallback: true,
        classicAdjustment: {
          netAdjustment: 5.3,
          evidences: [{
            passageId: 'qm_ybg_012', passageText: '又有三奇游六仪，号为玉女守门扉。', source: '烟波钓叟歌', chapter: '吉格',
            dimension: '格局', scoreDelta: 3.4, confidence: 0.85, reasoning: '玉女守门，宜阴私和合', sourceVerification: 'verified_original',
          }],
        },
      },
    },
    liuyaoChart: {
      method: 'time', castTime: new Date('2026-11-29T04:00:00.000Z'),
      upperTrigram: { name: '乾' }, lowerTrigram: { name: '坤' },
      hexagram: { name: '天地否', number: 12, judgment: '否之匪人', xiang: '天地不交' },
      bianHexagram: { name: '泽天夬', number: 0, judgment: '扬于王庭，孚号有厉', xiang: '泽上于天，夬' },
      yaoLines: [{ position: 0, yinYang: 'yin', isDong: true, bianYinYang: 'yang', diZhi: '未', liuQin: '父母', liuShen: '青龙', isShiYao: true, isYingYao: false, isKongWang: false, isYuePo: false, isRiChong: false }],
      shiYao: 0, yingYao: 3, guaGong: '乾', guaShen: '巳', monthBranch: '亥', dayBranch: '子', dayGan: '甲', summary: '六爻总述示例',
    },
    liuqinDeepResult: {
      grandparent: { relative: '祖父', palace: '年柱', tenGod: '偏财', palaceStatus: '旺', starStatus: '透', dayunImpact: '助', reading: '祖父缘厚', score: 80 },
      parent: { relative: '父母', palace: '月柱', tenGod: '正印', palaceStatus: '平', starStatus: '藏', dayunImpact: '平', reading: '父母缘平', score: 60 },
      sibling: { relative: '兄弟', palace: '月柱', tenGod: '比肩', palaceStatus: '弱', starStatus: '无', dayunImpact: '减', reading: '兄弟缘薄', score: 40 },
      spouse: { relative: '配偶', palace: '日支', tenGod: '正财', palaceStatus: '旺', starStatus: '透', dayunImpact: '助', reading: '配偶助力', score: 75 },
      children: { relative: '子女', palace: '时柱', tenGod: '食神', palaceStatus: '平', starStatus: '藏', dayunImpact: '平', reading: '子女缘可', score: 65 },
      overallScore: 64,
      summary: '六亲综合示例',
    },
    baziChart: {
      year: { shensha: ['天乙贵人'] }, month: { shensha: ['文昌'] }, day: { shensha: ['天乙贵人'] }, hour: { shensha: [] },
    },
    baziScoring: { geJuName: '正官格', geJuScore: 72, wangshuaiLevel: '中和', gejuChengBai: { verdict: '成', baiFactors: [], jiuyingFactors: [], readings: ['官星得地'] } },
    activePatterns: [{ ruleId: 'r1', ruleName: '官印相生', isPure: true, matchedExcerpt: '', confidence: 0.8, scoreDelta: 2, evidence: '月令官星' }],
    guolaoPatterns: [{ pattern: { name: '日月夹命', description: '贵显', category: 'x', conditions: [], source: '果老' }, matched: true, matchedConditions: [], confidence: 0.7, scoreModifier: 1 }],
    moduleSkips: [{ module: '紫微', reason: '农历表越界' }],
    synthesisJudgement: { verdictGrade: 'B', confidenceScore: null, canConclude: false, cannotConcludeReason: '无回测样本', mainHouse: '命宫', supportingHouses: [], bodyLifeStrength: '', limitInteraction: '', subjectPalaceTheme: '', conflictResolution: '', evidenceChain: ['八字与七政同指官星'], question: '', verdict: '待验证' },
  };
  return r as unknown as FullXMSYReport;
}

describe('B5275 综合报告补充体系：运行时真上屏', () => {
  const report = buildReport();
  const get = (key: string) => EXTRA_SUMMARY_SECTIONS.find((s) => s.key === key)!;

  it('① 七政：星曜表 / 限运神煞 / 近十年流年都在', () => {
    render(<>{get('qizheng').render(report)}</>);
    expect(screen.getAllByText('太阳').length).toBeGreaterThan(0);
    expect(screen.getByText(/限运逢煞/)).toBeTruthy();
    // B5285：恩用仇难 / 星曜力量 / 星曜会合 / 太阴边界 也要上屏
    expect(screen.getByText('恩用仇难（体用宾主）')).toBeTruthy();
    expect(screen.getByText(/木生火（生体）/)).toBeTruthy();
    expect(screen.getByText(/星曜力量量化/)).toBeTruthy();
    expect(screen.getByText(/罗计对冲，蚀轴激荡/)).toBeTruthy();
    expect(screen.getByText(/太阴在宫舍中心/)).toBeTruthy();
    // B5278：每步最多带 6 条注记，total 更大时必须写出「共 N 条，列前 M」
    expect(screen.getByText(/共 9 条注记，此处列前 1 条/)).toBeTruthy();
    expect(screen.getByText('丙午')).toBeTruthy();
  });

  it('② 三大神数：铁板/邵子/皇极关键字段都在', () => {
    render(<>{get('numerology').render(report)}</>);
    expect(screen.getByText('12345')).toBeTruthy();
    expect(screen.getByText('33')).toBeTruthy();
    expect(screen.getByText('14001')).toBeTruthy();
    // B5289：考刻法/加则/后天命卦/元会运世/逐年卦气 等元信息
    expect(screen.getByText('六亲反推法')).toBeTruthy();
    expect(screen.getByText('7184')).toBeTruthy();
    expect(screen.getByText(/坎离（动 3 爻）/)).toBeTruthy();
    expect(screen.getByText(/1元 7会 192运 10世/)).toBeTruthy();
    expect(screen.getByText('3 年')).toBeTruthy();
    expect(screen.getByText(/最优 壬子 · 命中 2 条/)).toBeTruthy();
  });

  it('③ 大定：四宫卦 / 九域 / 流年断语 / 混天六亲都在', () => {
    render(<>{get('dading').render(report)}</>);
    expect(screen.getAllByText('乾').length).toBeGreaterThan(0);
    expect(screen.getByText(/祖业可承/)).toBeTruthy();
    expect(screen.getByText(/流年断语示例/)).toBeTruthy();
    expect(screen.getByText(/六亲总述示例/)).toBeTruthy();
    // B5284：四柱取数 / 四宫拱照 / 全周期流年 / 装神煞 也在
    expect(screen.getByText('四柱取数（大定数）')).toBeTruthy();
    expect(screen.getByText(/「运」宫受「会」宫克制/)).toBeTruthy();
    expect(screen.getByText(/全周期流年/)).toBeTruthy();
    expect(screen.getByText(/太岁还元/)).toBeTruthy();
    expect(screen.getByText(/装神煞/)).toBeTruthy();
    expect(screen.getByText('天乙')).toBeTruthy();
  });

  it('④ 奇门·六爻：盘面/格局/用神/六爻表都在（世应/用神宫不许 0 基泄漏）', () => {
    const { container } = render(<>{get('qimen').render(report)}</>);
    expect(screen.getByText(/天遁/)).toBeTruthy();
    expect(screen.getByText(/用神旺相/)).toBeTruthy();
    expect(screen.getByText(/天地否/)).toBeTruthy();
    expect(screen.getByText(/六爻总述示例/)).toBeTruthy();
    // B5277：yongshenPalace 是 0–8 下标 ⇒ 上屏必须是宫名「坎一」，不是「0」
    expect(container.textContent).toMatch(/用神宫\s*坎一/);
    // B5277：shiYao/yingYao 是 0–5 下标 ⇒ 世=第1爻、应=第4爻；不许出现「第 0 爻」
    expect(container.textContent).toMatch(/世爻\s*第 1 爻/);
    expect(container.textContent).toMatch(/应爻\s*第 4 爻/);
    expect(container.textContent).not.toMatch(/第 0 爻/);
    // B5286：古籍条文证据链（引擎有、面板此前没有）
    expect(container.textContent).toMatch(/古籍条文证据（净调整 \+5.3 分）/);
    expect(container.textContent).toMatch(/玉女守门扉/);
    expect(container.textContent).toMatch(/烟波钓叟歌·吉格/);
    // B5287：变卦卦辞/象辞上屏；number=0 不许显示「第 0 卦」；起卦方式/时间可读
    expect(container.textContent).toMatch(/扬于王庭，孚号有厉/);
    expect(container.textContent).toMatch(/泽上于天，夬/);
    expect(container.textContent).not.toMatch(/第 0 卦/);
    expect(container.textContent).toMatch(/时间起卦/);
    expect(container.textContent).not.toMatch(/起卦时间\s*\d{4}-\d{2}-\d{2}T/);
  });

  it('⑤ 六亲·神煞·格局：六亲评分/神煞/格局命中都在', () => {
    render(<>{get('kinship').render(report)}</>);
    expect(screen.getByText(/六亲综合示例/)).toBeTruthy();
    expect(screen.getByText('天乙贵人')).toBeTruthy();
    expect(screen.getByText('官印相生')).toBeTruthy();
  });

  it('⑥ 完整性：口径/模块跳过/置信度未定（不伪造 60%）都在', () => {
    render(<>{get('completeness').render(report)}</>);
    expect(screen.getByText(/果老/)).toBeTruthy();
    expect(screen.getByText(/农历表越界/)).toBeTruthy();
    expect(screen.getByText(/未定（无回测样本）/)).toBeTruthy();
  });

  it('⑦ 体系清单只有一份：抬头与完整性面板同源、不再多出「风水」', () => {
    const panel = read('src/components/panels/SummaryReportPanel.tsx');
    const extra = read('src/components/panels/summary_report_extra_sections.tsx');
    expect(panel).toContain('producedCoreSystems');
    expect(panel).toContain('CORE_SYSTEMS.length');
    expect(panel).not.toContain('/9（');            // 分母不再手写
    expect(extra).toContain('CORE_SYSTEMS.map');
    expect(extra).not.toContain("['风水', Boolean(report.fengshuiResult)]");

    const { container } = render(<>{get('completeness').render({} as FullXMSYReport)}</>);
    const chips = screen.getAllByText(/·本次未产出/);
    expect(chips).toHaveLength(9);
    expect(container.textContent).not.toContain('风水·');
  });

  it('⑧ 缺数据时写「本次未产出」，不伪造吉凶', () => {
    const empty = {} as FullXMSYReport;
    render(<>
      {get('dading').render(empty)}
      {get('qimen').render(empty)}
      {get('numerology').render(empty)}
    </>);
    expect(screen.getAllByText(/未产出/).length).toBeGreaterThanOrEqual(3);
  });
});

describe('B5275 综合报告接线与导出友好', () => {
  it('六个补充面板已挂进 SummaryReportPanel（含目录锚点 id）', () => {
    const s = read('src/components/panels/SummaryReportPanel.tsx');
    for (const key of ['qizheng', 'numerology', 'dading', 'qimen', 'kinship', 'completeness']) {
      expect(s, `${key} 未接线`).toContain(`renderExtraSection('${key}')`);
      expect(s, `${key} 未进目录`).toContain(`key: "${key}"`);
    }
    expect(EXTRA_SUMMARY_SECTIONS).toHaveLength(6);
  });

  it('打印前自动展开所有折叠区（否则打印/转 PDF 会漏内容）', () => {
    const s = read('src/components/panels/SummaryReportPanel.tsx');
    const at = s.indexOf('const handlePrint = () =>');
    expect(at).toBeGreaterThan(-1);
    const body = s.slice(at, at + 900);
    // B5301：打印要展开正文，但不展开 print:false 的屏显专章（事件应期）
    expect(body).toContain('ALL_SECTION_KEYS.map((k) => [k, true])');
    expect(body).toContain('next.events = prev.events');
    expect(body).toContain('window.print()');
  });

  it('B5279：打印封面页 + 目录页（屏幕隐藏，打印占页，目录与 chip 同源）', () => {
    const s = read('src/components/panels/SummaryReportPanel.tsx');
    expect(s).toContain('report-print-cover');
    expect(s).toContain('report-print-toc');
    expect(s).toContain('cover-meta');
    expect(s).toContain('SUMMARY_TOC.map((t, i)');
    // B5294：每项带一句 hint；打印目录用 .toc-hint，屏幕 chip 用 title
    expect(s).toContain('hint:');
    expect(s).toContain('toc-hint');
    expect(s).toContain('title={t.hint}');
    expect(s).toContain('className="no-print flex items-center justify-between');
    const css = read('src/styles/print.css');
    expect(css).toContain('.report-print-only {');
    expect(css).toMatch(/report-print-cover[\s\S]{0,200}page-break-after:\s*always/);
    expect(css).toMatch(/report-print-toc[\s\S]{0,200}page-break-after:\s*always/);
  });

  it('print.css 真的被 import（此前零引用死资产），且含报告纸面配色', () => {
    const panel = read('src/components/panels/SummaryReportPanel.tsx');
    expect(panel).toContain('styles/print.css');
    const css = read('src/styles/print.css');
    expect(css).toContain('.summary-report');
    expect(css).toContain('page-break-before: always');
    expect(css).toContain('report-print-card');
  });
});
