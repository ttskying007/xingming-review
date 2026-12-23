import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeNvmingGusui, nvmingGusuiSummary, type NvmingGusuiResult } from '../../src/engine/ziwei/ziwei_nvming_gusui.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { compileFullReport } from '../../src/engine/processor.ts';

/**
 * B2648 紫微女命骨髓赋判定引擎锁（A 方向·古籍语证实装）
 *
 * 语证：《紫微斗数全书》卷三/卷四【女命骨髓赋第十】全篇
 * （docs/gj/txt/ziwei_quanshu_nvming_ruge.txt，B224 采集）。
 * 引擎只作赋文注记（吉/凶 verdict + 古籍语境 note），不改评分、不作现代价值判断（诚实化）。
 */

const NVMING_TXT = readFileSync('docs/gj/txt/ziwei_quanshu_nvming_ruge.txt', 'utf-8').replace(/\r\n/g, '\n');

/** 女命骨髓赋 22 条核心句（赋文本体，不含篇末「论格」段） */
const CORE_QUOTES = [
  '府相之星女命躔，必当子贵与夫贤',
  '廉贞清白能相守，更有天同理亦然',
  '端正紫微太阳星，早遇贤夫性可凭',
  '太阳寅到午，遇吉终是福',
  '左辅天魁为福寿，左弼天相福相临',
  '禄存厚重多衣食，府相朝垣命必荣',
  '紫府巳亥相互辅，左右扶持福必生',
  '巨门天机为破荡',
  '天梁月曜女命贫',
  '擎羊火星为下贱',
  '文昌文曲福不全',
  '武曲之宿为寡宿',
  '破军一曜性难明',
  '贪狼内狠多淫佚',
  '七杀沉吟福不荣',
  '十干化禄最荣昌，女命逢之大吉昌',
  '更得禄存相凑合，旺夫益子受恩光',
  '火铃羊陀及巨门，天空地劫又相临',
  '贪狼七杀廉贞宿，武曲加临克害侵',
  '三方四正嫌逢杀，更在夫宫祸患深',
  '若是本宫无正曜，必主生离克害真',
];

describe('B2648 女命骨髓赋语证逐句（引擎引文 ⊆ 古籍原文）', () => {
  it('锁1 22 条核心引文逐句在古籍采集文本中出现（防杜撰/讹变）', () => {
    // 古籍文本为逐行竖排意排，去掉换行后做包含检查（句读在原文中连续）
    const flat = NVMING_TXT.replace(/\n/g, '').replace(/，/g, '');
    for (const q of CORE_QUOTES) {
      const qFlat = q.replace(/，/g, '');
      expect(flat.includes(qFlat), `引文缺失：${q}`).toBe(true);
    }
  });

  it('锁2 引擎常量引文与语证文件同步（引擎文件内含全部 22 句）', () => {
    const eng = readFileSync('src/engine/ziwei/ziwei_nvming_gusui.ts', 'utf-8').replace(/\r\n/g, '\n');
    for (const q of CORE_QUOTES) {
      expect(eng.includes(q), `引擎缺句：${q}`).toBe(true);
    }
    // 诚实化标注
    expect(eng).toContain('古籍原文语境');
    expect(eng).toContain('非现代价值判断');
  });
});

/** 最小合成盘工厂：只填引擎读取的字段 */
function makeChart(opts: {
  mingStars?: string[]; sanfang?: Record<string, string[]>;
  fuqiStars?: string[]; lu?: string; mingEmpty?: boolean;
}): ZiweiChart {
  const palaces = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '仆役', '官禄', '田宅', '福德', '父母'].map((name, i) => ({
    index: i, name, dizhi: '子丑寅卯辰巳午未申酉戌亥'[i],
    mainStars: name === '命宫' ? (opts.mingEmpty ? [] : (opts.mingStars ?? [])) : name === '夫妻' ? (opts.fuqiStars ?? (opts.sanfang?.[name] ?? [])) : (opts.sanfang?.[name] ?? []),
    auxStars: [], shaStars: [], miscStars: [], sihua: [], brightness: '',
  }));
  return {
    mingGong: 0, shenGong: 0, wuxingJu: 5, nayin: '', mingGanzhi: '',
    palaces, sihua: { lu: opts.lu ?? '', quan: '', ke: '', ji: '' },
    daxian: [], score: 0, mingzhuStar: '', shenzhuStar: '',
  } as unknown as ZiweiChart;
}

describe('B2648 女命骨髓赋判定语义（合成盘边界）', () => {
  it('锁3 吉判：府相+化禄禄存+命宫正曜齐全触发，verdict=吉且 note 含诚实化标注', () => {
    const chart = makeChart({
      mingStars: ['天府'],
      sanfang: { 官禄: ['天相'], 财帛: ['禄存'], 迁移: ['太阳'] },
      lu: '太阳',
    });
    const r = analyzeNvmingGusui(chart);
    const ji = r.hits.filter((h) => h.verdict === '吉');
    expect(ji.map((h) => h.quote).join()).toContain('府相之星女命躔');
    expect(ji.map((h) => h.quote).join()).toContain('十干化禄最荣昌');
    expect(ji.map((h) => h.quote).join()).toContain('更得禄存相凑合'); // 化禄+禄存双凑
    expect(ji.every((h) => h.note.includes('古籍原文语境'))).toBe(true);
    expect(r.mingEmpty).toBe(false);
  });

  it('锁4 凶判：机巨破荡/武曲寡宿/三方逢杀+夫妻宫煞（祸患深条需双条件）', () => {
    const chart = makeChart({
      mingStars: ['巨门'],
      sanfang: { 官禄: ['天机'], 财帛: ['武曲', '擎羊'], 迁移: [] },
      fuqiStars: ['七杀'],
    });
    const r = analyzeNvmingGusui(chart);
    const xiong = r.hits.filter((h) => h.verdict === '凶');
    const quotes = xiong.map((h) => h.quote).join();
    expect(quotes).toContain('巨门天机为破荡');
    expect(quotes).toContain('武曲之宿为寡宿');
    expect(quotes).toContain('三方四正嫌逢杀，更在夫宫祸患深');
  });

  it('锁5 命宫无正曜→mingEmpty+「必主生离克害真」条触发；无触发时 summary 有兜底文案', () => {
    const empty = analyzeNvmingGusui(makeChart({ mingEmpty: true }));
    expect(empty.mingEmpty).toBe(true);
    expect(empty.hits.map((h) => h.quote).join()).toContain('若是本宫无正曜');
    const none = analyzeNvmingGusui(makeChart({ mingStars: ['天同'] }));
    expect(none.hits.length).toBeGreaterThan(0); // 天同至少触发「更有天同理亦然」
    // 全无命中路径：以无任何星曜的三方盘
    const blank = makeChart({ mingEmpty: true, sanfang: { 官禄: [], 财帛: [], 迁移: [] } });
    blank.palaces[2].mainStars = []; // 夫妻宫清空
    const rb: NvmingGusuiResult = analyzeNvmingGusui(blank);
    // mingEmpty 条必触发（命宫无正曜），因此 summary 非兜底；验证 summary 函数两分支
    expect(nvmingGusuiSummary(rb)).toContain('女命骨髓赋触发');
    const noHitChart = makeChart({ mingStars: [] as string[] });
    noHitChart.palaces[0].mainStars = ['借星']; // 非空但无命中——mingStars 非空视为有正曜
    const rn = analyzeNvmingGusui(noHitChart);
    expect(nvmingGusuiSummary(rn)).toBe('女命骨髓赋：三方四正无本赋触发条目');
  });
});

describe('B2648 端到端实证（compileFullReport 1990-07-14 14:00 上海）', () => {
  it('锁6 实证盘命中：机巨破荡+化禄禄存双吉+群煞条（探针实测 8 条 吉4/凶4）', async () => {
    const report = await compileFullReport('1990-07-14T14:00:00', 121.5, 31.2, { useTrueSolarTime: false });
    const chart = report.ziweiChart;
    expect(chart).toBeTruthy();
    const r = analyzeNvmingGusui(chart);
    const quotes = r.hits.map((h) => h.quote).join();
    // 命宫巨门@子，三方四正太阳（化禄）+禄存+火星+空劫
    expect(quotes).toContain('巨门天机为破荡');
    expect(quotes).toContain('十干化禄最荣昌');
    expect(quotes).toContain('更得禄存相凑合');
    const ji = r.hits.filter((h) => h.verdict === '吉').length;
    const xiong = r.hits.filter((h) => h.verdict === '凶').length;
    expect(`${ji}/${xiong}`).toBe('5/4'); // 探针实测快照（B2657 兼文武格入格后吉+1，原 B2648 快照 4/4）
  }, 120_000);
});

describe('B2648 接线锁（runner+processor 贯通，性别门控）', () => {
  it('锁7 ziwei_runner 仅 mappedGender=female 挂载；processor 透传至 FullXMSYReport', () => {
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(runner).toContain("if (mappedGender === 'female') {");
    expect(runner).toContain('analyzeNvmingGusui(ziweiChart)');
    expect(runner).toContain('ziweiNvmingGusui?:');
    const proc = readFileSync('src/engine/processor.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(proc).toContain('ziweiNvmingGusui, ziweiNanmingJue } = ziweiR'); // B2672 链尾追加
    expect(proc).toContain('ziweiSanqiNotes, ziweiCareerNotes, ziweiGukeZaboNotes, ziweiXiaoshiNotes, ziweiBaiziNotes, ziweiNvmingGusui'); // B2999 孤克杂断字段并入透传链
    const types = readFileSync('src/engine/types.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(types).toContain('ziweiNvmingGusui?: import("./ziwei/ziwei_nvming_gusui.ts").NvmingGusuiResult');
  });

  it('锁8 端到端：女盘 report.ziweiNvmingGusui 存在且 summary 非空；男盘 absent（性别门控）', async () => {
    const repF = await compileFullReport('1990-07-14T14:00:00', 121.5, 31.2, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');
    expect(repF.ziweiNvmingGusui).toBeTruthy();
    expect(repF.ziweiNvmingGusui!.summary).toContain('女命骨髓赋触发');
    const repM = await compileFullReport('1990-07-14T14:00:00', 121.5, 31.2, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    expect(repM.ziweiNvmingGusui).toBeUndefined();
  }, 120_000);
});
