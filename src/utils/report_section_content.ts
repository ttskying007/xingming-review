/**
 * R7 报告章节正文构建器（componentKey → bodyHtml）
 *
 * 把 FullXMSYReport（命理）与阳宅/阴宅分析结果（数据桥快照）按注册表章节
 * 转成 report_html 的 ReportSectionBlock[]。全部纯函数、防御式访问：
 * 任何字段缺失都降级为提示段落，绝不抛断导出流程。
 * 输出 HTML 中的动态文本一律 escapeHtml 转义。
 */

import { joinWithNote } from './trunc_note';
import { escapeHtml } from './escape_html';
import { svgScoreBar, svgRadar, svgPie, svgTimelineBars, svgConfidenceBar, svgLifecycleCurve, svgBaziElements, svgBagua, svgZiweiChart, svgQizhengWheel, svgDayunBars, svgTurningPoints, svgCrossMatrix } from './report_charts';
import type { ReportSectionBlock, ReportImageBlock } from './report_html';
import { getSectionsByCategory, type ReportSectionDef } from '../components/report/v2/section_registry';
import type { FullXMSYReport } from '../engine/types';
import { describeTransitOverlay, liuYaoRows, twelveGodRows, describeBorrowStar } from '../components/panels/ziwei/transit_overlay.ts';   // B4512
import { buildYangCoreSummary } from '../components/panels/yang/yang_core_summary.ts';   // B4536
import { takeWithNote, EXPORT_FULL_CAP } from './trunc_note';   // B5596：导出默认全量
import { formatLuckStartMethod } from './luck_start_label';   // B5335
import { formatPatternLevel, formatClauseDomain, formatDateTimeZh } from './display_labels';   // B5336/B5338/B5387
import { classifyPitfall, summarizeBendijiang, formatOverrideKey, YIN_CORRECTION_LABELS, formatWaterType, formatRoadType, classifyShaDetected } from './yin_content_labels';   // B5386/B5387/B5394/B5409
import { formatDiagnosisStatus, formatGateReason, formatSiyuAlgorithm, formatMansionSystem } from './display_labels';   // B5595b：覆盖章的码按字段翻
import { formatEventType } from '../constants/eventLabels';   // B5595b
import { FS_KEY_LABEL, FS_VALUE_LABEL, fsKeyLabel } from './fengshui_key_labels'; // B5622：键名单一真源（导出+面板共用）
import { formatScoreDelta, formatAdjustments } from './score_delta'; // B5628/B5629：加减分口径单一真源（面板 + 导出同一函数）

// ── B3006：事件应期/交叉验证重段惰性代理（实现见 report_mingli_event_sections.ts） ──
// 本模块被阳宅/风水/导出等多面板静态引；aggregator（四系引擎全家）与
// cross_system_integration（tieban/shaozi+条文桶）只服务这两个重段，
// 动态加载后由本代理持有，静态闭包不再携带 ~5.9MB 引擎链。
export const __mlEventSections = {
  cache: { events: null as null | typeof import('./report_mingli_event_sections'), cross: null as null | typeof import('./report_mingli_event_sections') },
  /** B5282：同一个 import 只发一次（导出面板挂载预热 + 首次导出等待共用） */
  promise: null as Promise<void> | null,
  warmup(): void {
    void this.warmupAsync();
  },
  /**
   * B5282 —— **可等待的预热**。
   * 现场：`ExportPanel` 挂载时 fire-and-forget 预热；用户若在聚合模块 import 完成前点「导出」，
   * `events` / `crossValidation` 两章会写「正在加载聚合模块，请重新点击导出」——而导出是**一次性动作**，
   * 用户不会知道要再点一次（crossValidation 还是**默认勾选**）。
   * ⇒ 导出构建前 `await warmupAsync()`，用一次等待换掉一个占位章。
   */
  warmupAsync(): Promise<void> {
    if (this.cache.events && this.cache.cross) return Promise.resolve();
    if (!this.promise) {
      this.promise = import('./report_mingli_event_sections')
        .then((m) => { this.cache.events = m; this.cache.cross = m; })
        .catch(() => { this.promise = null; /* 加载失败：保持未就绪，导出时提示重新点击 */ });
    }
    return this.promise;
  },
};

/**
 * B5283 —— **只有选到「重段」时才值得等聚合模块**。
 *
 * 背景：`ExportPanel` 为修 B5282 的占位章改成无条件 `await warmupAsync()`；
 * 但聚合模块 import 实测 **8.4s**（events 本体再 6.8s），而它只服务 `events` / `crossValidation` 两章。
 * 用户若不勾这两章（或只导阳宅/阴宅），这 8s 就是纯等待。
 * ⇒ 把「是否需要等」做成纯函数，ExportPanel 按所选章节决定。
 */
export function needsAggregatorWarmup(
  sections: ReadonlyArray<{ componentKey?: string }>,
): boolean {
  return sections.some((s) => s.componentKey === 'events' || s.componentKey === 'crossValidation');
}

// ────────────────────────── 通用渲染小件 ──────────────────────────

const esc = escapeHtml;

function para(text: string): string {
  return `<p>${esc(text)}</p>`;
}

function missing(what: string): string {
  return `<p style="color:#8a7a5c;">（${esc(what)}数据未生成：请先在对应面板完成分析后再导出。）</p>`;
}

/**
 * B5595c —— **说明文字里的内部表名也要中文化**：引擎的 `coverageNote` 会写
 * 「…冲库口径两读（CLASH_MAP 单源可用…）」「羊刃单源 GAN_MAP.yangren」——
 * 这些是给工程师看的注释，不该原样上纸（B5367 的坏 token 总闸抓到了）。
 */
const INTERNAL_CODE_TEXT: Array<[RegExp, string]> = [
  [/GAN_CLASH_MAP/g, '天干冲合表'],
  [/CLASH_MAP/g, '冲合映射表'],
  [/GAN_MAP/g, '天干映射表'],
];
function humanizeInternalCodes(text: string): string {
  let out = text;
  for (const [re, zh] of INTERNAL_CODE_TEXT) out = out.replace(re, zh);
  return out;
}

function kvTable(rows: Array<[string, string | number | undefined | null]>): string {
  const tr = rows
    .filter(([, v]) => v !== undefined && v !== null && String(v) !== '')
    .map(([k, v]) => `<tr><td style="padding:4px 10px;border:1px solid var(--r-rule);color:var(--r-accent);white-space:nowrap;">${esc(k)}</td><td style="padding:4px 10px;border:1px solid var(--r-rule);">${esc(String(v))}</td></tr>`)
    .join('');
  return tr ? `<table style="border-collapse:collapse;margin:8px 0;">${tr}</table>` : '';
}

function dataTable(headers: string[], rows: Array<Array<string | number>>): string {
  if (rows.length === 0) return '';
  const th = headers.map((h) => `<th style="padding:4px 8px;border:1px solid var(--r-rule);background:rgba(0,0,0,0.04);">${esc(h)}</th>`).join('');
  const trs = rows
    .map((r) => `<tr>${r.map((c) => `<td style="padding:4px 8px;border:1px solid var(--r-rule);">${esc(String(c))}</td>`).join('')}</tr>`)
    .join('');
  return `<table style="border-collapse:collapse;width:100%;margin:8px 0;font-size:9.5pt;">
<thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
}

function ul(items: string[]): string {
  if (items.length === 0) return '';
  return `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
}

/** 防御式取值：obj 未知结构时按路径取字段 */
function pick(obj: unknown, ...path: Array<string | number>): unknown {
  let cur: unknown = obj;
  for (const key of path) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string | number, unknown>)[key];
  }
  return cur;
}

function pickStr(obj: unknown, ...path: Array<string | number>): string {
  const v = pick(obj, ...path);
  return v === undefined || v === null ? '' : String(v);
}

function pickArr(obj: unknown, ...path: Array<string | number>): unknown[] {
  const v = pick(obj, ...path);
  return Array.isArray(v) ? v : [];
}

// ────────────────────────── 命理章节生成器 ──────────────────────────

/** 五行 → 环图配色（与面板五行色系一致） */

const WX_COLOR: Record<string, string> = { 木: '#4ade80', 火: '#f87171', 土: '#fbbf24', 金: '#e5e7eb', 水: '#38bdf8' };

/** 吉凶等级 → 雷达/柱图分值（good/mid/bad） */
const LEVEL_SCORE: Record<string, number> = { good: 85, mid: 58, bad: 30 };
/** 流年吉凶 → 时间柱值（正吉负凶，居中轴） */
const FLOW_SCORE: Record<string, number> = { 吉: 2, 小吉: 1, 平: 0, 小凶: -1, 凶: -2 };

/**
 * 大定神数全字段章节（core 四宫盘 + 五行环图 / 九域雷达 / 用忌神 / 四宫拱照 /
 * 大运四段柱图 / 流年前 20 表+柱图 / 全周期流年 / 混天六亲）。
 * 取数口径平移 DadingPanel 五 Tab，纯防御式读取 unknown。
 */
function dadingFullSection(dd: unknown): string {
  const parts: string[] = [];

  // ① 元会运世四宫盘 + 五行分布环图 + 八卦方位图
  const guas = pickArr(dd, 'core', 'guas');
  if (guas.length) {
    const grows = guas.map((g) => [
      `${pickStr(g, 'pos')}宫·${pickStr(g, 'digitName')}位`,
      pickStr(g, 'gua') || '〇',
      pickStr(g, 'season'),
      pickStr(g, 'manage'),
    ]);
    parts.push('<h4>元会运世四宫</h4>' + dataTable(['宫位', '卦象', '时令', '主事'], grows));
    // 八卦方位图
    const bagua = svgBagua(guas.map((g) => ({ pos: pickStr(g, 'pos'), gua: pickStr(g, 'gua') || '〇', season: pickStr(g, 'season') })));
    if (bagua) parts.push(bagua);
  }
  // 四宫五行分布（取 nine.seatAna 的宫五行 gwx）
  const seatAna = pickArr(dd, 'nine', 'seatAna');
  if (seatAna.length) {
    const wxCount: Record<string, number> = {};
    for (const s of seatAna) {
      const wx = pickStr(s, 'gwx');
      if (wx) wxCount[wx] = (wxCount[wx] ?? 0) + 1;
    }
    const pie = svgPie(Object.entries(wxCount).map(([name, value]) => ({ name, value, color: WX_COLOR[name] })));
    if (pie) parts.push('<h4>四宫五行分布</h4>' + pie);
  }

  // ② 格局断诀命中
  const duan = pickArr(dd, 'duanjue');
  if (duan.length) {
    parts.push('<h4>格局断诀命中（' + duan.length + '）</h4>' + ul(duan.map((x) => {
      const name = pickStr(x, 'name');
      const text = pickStr(x, 'text') || pickStr(x, 'clause');
      return name ? `${name}：${text}` : text;
    }).filter(Boolean)));
  }

  // ③ 九域详批 + 雷达图
  const domains = pickArr(dd, 'nine', 'domains');
  if (domains.length) {
    const dims = domains.map((dm) => ({ name: pickStr(dm, 'name'), score: LEVEL_SCORE[pickStr(dm, 'level')] ?? 50 }));
    const radar = svgRadar(dims);
    const drows = domains.map((dm) => {
      const lvl = pickStr(dm, 'level');
      return [pickStr(dm, 'name'), lvl === 'good' ? '吉' : lvl === 'bad' ? '凶' : '平', pickArr(dm, 'lines').map((x) => String(x)).slice(0, 2).join('；')];
    });
    parts.push('<h4>九域详批</h4>' + (radar ? radar : '') + dataTable(['域', '吉凶', '要点'], drows));
  }

  // ④ 用神 / 忌神
  const yong = pickArr(dd, 'yongji', 'yong').map((x) => String(x));
  const ji = pickArr(dd, 'yongji', 'ji').map((x) => String(x));
  const xie = pickArr(dd, 'yongji', 'xie').map((x) => String(x));
  const hao = pickArr(dd, 'yongji', 'hao').map((x) => String(x));
  if (yong.length || ji.length) {
    parts.push('<h4>用神 / 忌神</h4>' + kvTable([
      ['用神（生扶身宫）', yong.join('、')],
      ['忌神（克身宫）', ji.join('、')],
      ['泄神（身宫所生）', xie.join('、')],
      ['耗神（身宫所克）', hao.join('、')],
    ]));
  }

  // ④ 四宫拱照
  const archLines = pickArr(dd, 'arch', 'lines').map((x) => String(x));
  if (archLines.length) parts.push('<h4>四宫拱照</h4>' + ul(archLines.slice(0, 12)));   // trunc-ok: 四宫拱照固定 4 宫×3 句；上限 12 只为防御异常数据

  // ⑤ 大运四段 + 柱图
  const luck = pickArr(dd, 'luck');
  if (luck.length) {
    const bars = svgTimelineBars(luck.map((st) => {
      const range = pickArr(st, 'range');
      return { label: `${range[0] ?? ''}岁`, value: LEVEL_SCORE[pickStr(st, 'level')] ? (FLOW_SCORE['吉'] * (LEVEL_SCORE[pickStr(st, 'level')] - 50)) / 35 : 0 };
    }));
    const lrows = luck.map((st) => {
      const range = pickArr(st, 'range');
      return [`${pickStr(st, 'seat')}宫 ${range[0] ?? ''}-${range[1] ?? ''}岁`, pickStr(st, 'gua') || '空', pickStr(st, 'verdict'), (pickStr(st, 'detail')).slice(0, 80)];
    });
    parts.push('<h4>大运四段</h4>' + (bars ? bars : '') + dataTable(['宫/年限', '卦', '论断', '详批'], lrows));
  }

  // ⑦ 流年全量（R5-3: 不再截断前20，全部呈现）
  const flow = pickArr(dd, 'flow');
  if (flow.length) {
    const allFlow = flow; // 全量
    const fbars = svgTimelineBars(allFlow.slice(0, 60).map((fy) => ({ label: `${pickStr(fy, 'age')}`, value: FLOW_SCORE[pickStr(fy, 'level')] ?? 0 })));
    const frows = allFlow.map((fy) => [
      `${pickStr(fy, 'age')}岁`, pickStr(fy, 'gz'), pickStr(fy, 'gua') || '空', pickStr(fy, 'level'),
      pickArr(fy, 'tips').map((x) => String(x)).slice(0, 1).join('') ,
    ]);
    parts.push('<h4>流年逐岁全量（' + allFlow.length + '年）</h4>' + (fbars ? fbars : '') + dataTable(['岁', '干支', '卦', '吉凶', '要点'], frows));
  }

  // ⑦ 全周期流年神煞（前 24 行）
  const fullRows = pickArr(dd, 'fullLife', 'rows');
  if (fullRows.length) {
    /** B4573：流年神煞只列前 24 行，截断必须写出总数 */
    const __fr = takeWithNote(fullRows, EXPORT_FULL_CAP);
    const rows = __fr.list.map((r) => [
      `${pickStr(r, 'age')}/${pickStr(r, 'year')}`, pickStr(r, 'taiSui'), pickStr(r, 'liuNianShu'),
      pickArr(r, 'xiangYing').map((x) => String(x)).join('；') || '—', pickStr(r, 'verdict'),
    ]);
    parts.push(`<h4>全周期流年神煞（先天元数 ${esc(pickStr(dd, 'fullLife', 'yuanShu', 'total'))}）${__fr.note}</h4>` + dataTable(['岁/年', '太岁', '流年数', '相应', '断语'], rows));
  }

  // ⑧ 混天图 + 六亲用神
  const note = pickStr(dd, 'huntian', 'note');
  if (note) parts.push('<h4>混天图身卦</h4>' + para(note));
  const readings = pickArr(dd, 'kinship', 'readings');
  if (readings.length) {
    const krows = readings.map((rd) => [
      pickStr(rd, 'relation'), pickStr(rd, 'label'),
      pickStr(rd, 'strength') === 'strong' ? '缘厚' : pickStr(rd, 'strength') === 'weak' ? '缘平' : '缘薄',
      pickStr(rd, 'yaoGz') || '—', pickArr(rd, 'lines').map((x) => String(x)).slice(0, 1).join(''),
    ]);
    parts.push('<h4>混天图六亲用神</h4>' + para(pickStr(dd, 'kinship', 'summary')) + dataTable(['六亲', '所主', '缘分', '用神爻', '断语'], krows));
  }

  return parts.join('');
}

export interface MingliCtx {
  report: FullXMSYReport | null;
  userName?: string;
  birthInfo?: string;
}


type MingliBuilder = (ctx: MingliCtx) => string;

const mingliBuilders: Record<string, MingliBuilder> = {
  cover: (ctx) =>
    para(`本报告基于星命易学平台多引擎推演体系生成，涵盖八字、紫微斗数、七政四余与三大神数等系统的交叉验证结论。命主：${ctx.userName || '未署名'}。${ctx.birthInfo ? `出生信息：${ctx.birthInfo}。` : ''}`),

  profile: (ctx) => {
    const r = ctx.report;
    if (!r) return missing('命盘');
    return kvTable([
      ['命主', ctx.userName || '未署名'],
      ['出生时间', r.inputData?.birthDateTime],
      ['原始输入时间', r.inputData?.originalBirthDateTime],
      ['经度', r.inputData?.longitude],
      ['纬度', r.inputData?.latitude],
      ['闰月', r.inputData?.isLeapMonth ? '是' : undefined],
      ['报告生成时间', r.meta?.generatedTime],
    ]);
  },

  // 事件应期与多系印证（P1：ml_events 节）——B3006 重链拆除：实现迁
  // report_mingli_event_sections.ts（aggregator 静态链不再进本模块闭包）。
  // 惰性代理：预热后逐字节同原实现；未预热返回提示并自动预热。
  events: (ctx) => {
    const mod = __mlEventSections.cache.events
      ? __mlEventSections.cache.events
      : (__mlEventSections.warmup(), undefined);
    return mod
      ? mod.buildEventsBody(ctx.report)
      : missing('事件应期（正在加载聚合模块，请重新点击导出）');
  },

  customerProfile: (ctx) => {
    const ref = ctx.report?.customerProfileRef;
    /**
     * B5578b —— 缺数据文案要**指对地方**：本字段来自「手机号资料库」（可选），
     * 不是任何分析面板的产出。旧文案走通用 `missing()`（"请先在对应面板完成分析后再导出"），
     * 会让用户在命理面板里找一个不存在的按钮。
     */
    if (!ref) return para('客户资料参考：本次未提供手机号（此章由「手机号资料库」查询填充，属可选内容）。');
    const rows: [string, string][] = [['手机号', ref.phone]];
    if (ref.referenceText) rows.push(['资料内容', ref.referenceText]);
    if (ref.matchedKinship && ref.matchedKinship.length > 0) {
      rows.push(['六亲注入', ref.matchedKinship.join('；')]);
    }
    return !ref.found
      ? para(`客户资料参考：手机号 ${ref.phone} 在本地资料库中未登记（六亲/属相/地址校验不可用）。`)
      : kvTable(rows);
  },

  bazi: (ctx) => {
    const chart = ctx.report?.baziChart;
    if (!chart) return missing('八字排盘');
    const pillars = [
      ['年柱', chart.year], ['月柱', chart.month], ['日柱', chart.day], ['时柱', chart.hour],
    ] as const;
    /**
     * B4512 —— 导出也要有「三元年命」（`astrometricData.bazi.sanyuan`：禄元/命元/身元 + analysis + 综合分）。
     * 与面板 `SanyuanSection` 同口径，`resolved === false` 时写「未判定」而不是给分。
     */
    const sanyuan = (ctx.report?.astrometricData?.bazi as unknown as { sanyuan?: {
      tianganLu?: { element?: string; state?: string; analysis?: string };
      dizhiMing?: { element?: string; state?: string; analysis?: string };
      nayinShen?: { element?: string; state?: string; analysis?: string };
      comparison?: string; overallScore?: number; resolved?: boolean;
    } } | undefined)?.sanyuan;
    const sanyuanBlock = sanyuan
      ? '<h3>三元年命（禄元 / 命元 / 身元）</h3>' + dataTable(
        ['元', '五行', '状态', '说明'],
        ([['禄元（天干）', sanyuan.tianganLu], ['命元（地支）', sanyuan.dizhiMing], ['身元（纳音）', sanyuan.nayinShen]] as const)
          .map(([label, v]) => [label, v?.element ?? '—', v?.state ?? '—', v?.analysis ?? '']),
      ) + (sanyuan.comparison ? para(sanyuan.comparison) : '')
        + `<p>综合：${sanyuan.resolved === false ? '未判定' : `${sanyuan.overallScore ?? '—'} 分`}</p>`
      : '';
    const table = dataTable(
      ['柱位', '干支', '天干五行', '地支五行', '纳音', '十神'],
      pillars.map(([label, p]) => [
        label,
        pickStr(p, 'ganzhi'),
        pickStr(p, 'elementGan'),
        pickStr(p, 'elementZhi'),
        pickStr(p, 'nayin'),
        pickStr(p, 'tenDeityGan'),
      ]),
    );
    /**
     * B5580 —— **半截报告/旧缓存也会被导出**（B4460 半截报告打崩 verify 同族）：
     * 起运与大运用 `字段` 直出时，缺字段会印「undefined 岁，undefined行」。
     * 口径：缺什么就把那一段去掉；整行都没有就写「—」。
     */
    const luckAge = Number.isFinite(Number(chart.luckStartAge)) ? `${chart.luckStartAge} 岁` : '';
    const luckDir = pickStr(chart, 'luckDirection') ? `${chart.luckDirection}行` : '';
    const luckStartText = [luckAge, luckDir].filter(Boolean).join('，') || '—';
    const lucks = (chart.majorLucks ?? [])
      .map((l) => {
        const gz = pickStr(l, 'ganzhi');
        if (!gz) return ''; // 没有干支的运条目不是"一条运"，不印半截
        const age = Number.isFinite(Number(l?.age)) ? `${l.age}岁` : '';
        const year = Number.isFinite(Number(l?.startYear)) ? `（${l.startYear}年）` : '';
        return `${age}${year}起行 ${gz} 运`.trim();
      })
      .filter(Boolean);
    // R5-2: 八字五行力量对比图（从 baziScoring 取五行得分，或从四柱天干地支统计）
    const scoring = ctx.report?.baziScoring;
    let elementsChart = '';
    if (scoring && typeof scoring === 'object') {
      const wxNames = ['木', '火', '土', '金', '水'];
      const elements = wxNames.map(wx => ({
        name: wx,
        value: Number(pick(scoring, 'elementScores', wx) ?? pick(scoring, 'wuxingScores', wx) ?? 0),
      })).filter(e => e.value > 0);
      if (elements.length > 0) elementsChart = svgBaziElements(elements);
    }
    if (!elementsChart) {
      // 降级：从四柱天干地支五行统计
      const WX_GAN: Record<string, string> = { '甲':'木','乙':'木','丙':'火','丁':'火','戊':'土','己':'土','庚':'金','辛':'金','壬':'水','癸':'水' };
      const WX_ZHI: Record<string, string> = { '子':'水','丑':'土','寅':'木','卯':'木','辰':'土','巳':'火','午':'火','未':'土','申':'金','酉':'金','戌':'土','亥':'水' };
      const wxCount: Record<string, number> = { '木':0,'火':0,'土':0,'金':0,'水':0 };
      for (const p of [chart.year, chart.month, chart.day, chart.hour]) {
        const gz = pickStr(p, 'ganzhi');
        if (gz.length >= 2) { wxCount[WX_GAN[gz[0]] || ''] = (wxCount[WX_GAN[gz[0]] || ''] || 0) + 2; wxCount[WX_ZHI[gz[1]] || ''] = (wxCount[WX_ZHI[gz[1]] || ''] || 0) + 1; }
      }
      const elements = Object.entries(wxCount).filter(([,v]) => v > 0).map(([name, value]) => ({ name, value: value * 20 }));
      if (elements.length > 0) elementsChart = svgBaziElements(elements);
    }
    return [
      table,
      elementsChart ? `<h3>\u4E94\u884C\u529B\u91CF\u5BF9\u6BD4</h3>${elementsChart}` : '',
      kvTable([
        ['\u8D77\u8FD0', luckStartText],
        ['起运推算', formatLuckStartMethod(pickStr(chart.luckStartDetails, 'luckStartMethod'))],
      ]),
      lucks.length ? `<h3>\u5927\u8FD0\u6392\u5E03</h3>${ul(lucks)}` : '',
      sanyuanBlock,   // B4512：三元年命（禄元/命元/身元）
    ].join('');
  },

  ziwei: (ctx) => {
    const rpt = ctx.report;
    const z = rpt?.ziweiChart;
    if (!z) return missing('紫微斗数排盘');
    const head = kvTable([
      ['五行局', z.wuxingJu],
      ['命宫纳音', z.nayin],
      ['命宫干支', z.mingGanzhi],
      ['命主星', z.mingzhuStar],
      ['身主星', z.shenzhuStar],
      ['生年四化', `禄-${z.sihua?.lu} 权-${z.sihua?.quan} 科-${z.sihua?.ke} 忌-${z.sihua?.ji}`],
    ]);
    const table = dataTable(
      ['宫位', '地支', '主星', '辅星', '煞星', '四化', '亮度'],
      (z.palaces ?? []).map((p) => [
        p.name, p.dizhi,
        (p.mainStars ?? []).join('、') || '空宫',
        (p.auxStars ?? []).join('、'),
        (p.shaStars ?? []).join('、'),
        (p.sihua ?? []).join('、'),
        p.brightness,
      ]),
    );
    /**
     * B4512 —— **导出/报告模式**也要有面板上那几块（用户反馈"展示不够"不区分屏幕与导出）：
     * 流年/流月叠宫、三组十二神、借星安宫。取值全部复用 `panels/ziwei/transit_overlay.ts` 的纯函数，
     * **不在这里再写一套**（B3858：同一张表复制多份必然不一致）。
     */
    const extra: string[] = [];
    /**
     * B4534 —— **小限**（`ziweiXiaoxian`：100 个虚岁的宫位/主星/煞星/断语）面板只显示"当前一岁"，
     * 导出与 PDF 都没有。这里导出**前 12 岁**（一个完整轮转示范），完整数据仍在报告对象里。
     */
    const xiaoxian = (rpt as unknown as { ziweiXiaoxian?: Record<string, { age?: number; palaceName?: string; mainStars?: string[]; evilStars?: string[] }> })?.ziweiXiaoxian;
    if (xiaoxian) {
      /** B4571：与 PDF 同口径 —— 只列前 12 岁时必须写出总数（100 个虚岁） */
      const sorted = Object.values(xiaoxian).filter((x) => typeof x?.age === 'number').sort((a, b) => (a.age ?? 0) - (b.age ?? 0));
      const { list, note: xiaoxianNote } = takeWithNote(sorted, EXPORT_FULL_CAP);
      if (list.length) {
        extra.push(`<h3>小限（虚岁前 12）${xiaoxianNote}</h3>` + dataTable(
          ['虚岁', '宫位', '主星', '煞星'],
          list.map((x) => [String(x.age ?? '—'), String(x.palaceName ?? '—'), (x.mainStars ?? []).join('、') || '空宫', (x.evilStars ?? []).join('、') || '—']),
        ));
      }
    }

    /**
     * B4531 —— **紫微格局**（`ziweiPatterns`，含 level/broken/breakReason）导出与 PDF 都没有；面板有列表。
     * 格局是"命格判断"的核心论证，导出缺它 = 用户拿到的报告没有"为什么是这个命格"。
     */
    const patterns = (rpt as unknown as { ziweiPatterns?: Array<{ name?: string; level?: string; description?: string; broken?: boolean; breakReason?: string }> })?.ziweiPatterns ?? [];
    if (patterns.length) {
      /** B5329：`level` 是枚举（superior/middle/inferior/special），且旧实现只列 12 条却不写总数 */
      const pl = takeWithNote(patterns, EXPORT_FULL_CAP);
      extra.push(`<h3>紫微格局${pl.note}</h3>` + dataTable(
        ['格局', '等级', '成/破', '取象'],
        pl.list.map((p) => [
          String(p.name ?? '—'),
          formatPatternLevel(p.level),
          p.broken ? `破（${String(p.breakReason ?? '').slice(0, 40)}）` : '成',
          String(p.description ?? '').slice(0, 60),
        ]),
      ));
    }

    /**
     * B4530 —— **大限详批**（`ziweiDayunReports`，12 段，含分数与摘要）此前**导出与 PDF 都没有**。
     * 面板有「大限」页，但用户导出的报告里一段都看不到 —— 与 B4520 同形态。
     * 这里只搬前 6 段（可读性优先，完整 12 段在面板看）。
     */
    const dayuns = (rpt as unknown as { ziweiDayunReports?: Array<{ daxianPalace?: string; daxianBranch?: string; startAge?: number; endAge?: number; score?: number; summary?: string }> })?.ziweiDayunReports ?? [];
    if (dayuns.length) {
      // B4624：与 PDF 同口径 —— 12 个大限全出（原来只 6 段且无"共 N"）
      const __dy = takeWithNote(dayuns, EXPORT_FULL_CAP);
      extra.push(`<h3>大限详批${__dy.note}</h3>` + dataTable(
        ['大限', '宫位', '起止岁', '分数', '摘要'],
        __dy.list.map((d) => [
          `${d.startAge ?? '—'}–${d.endAge ?? '—'}岁`,
          `${d.daxianPalace ?? '—'}${d.daxianBranch ? `（${d.daxianBranch}）` : ''}`,
          `${d.startAge ?? '—'}–${d.endAge ?? '—'}`,
          String(d.score ?? '—'),
          String(d.summary ?? '').slice(0, 80),
        ]),
      ));
    }
    /**
     * B4516 —— 导出也给**综合分构成**（`calculateOverallScoreBreakdown` 的 weightedScores）。
     * 与面板 `ziwei_score_breakdown` 同源函数，避免两套口径（B3858）。
     */
    {
      // B4518c：**读报告**（引擎在 `ziwei_runner` 里算好）——导出侧不得 import `engine-ziwei`
      // （`b3006` 锁：ExportPanel 闭包零四系引擎；之前正是我这一行 import 把它打红的）
      const bd = (z as unknown as { scoreBreakdown?: { totalScore: number; weightedScores: Array<{ name: string; score: number; weight: number; contribution: number }> } }).scoreBreakdown;
      if (bd?.weightedScores?.length) {
        extra.push('<h3>综合分构成</h3>' + dataTable(
          ['宫位', '得分', '权重', '贡献'],
          bd.weightedScores.map((w) => [w.name, Math.round(w.score), `${Math.round(w.weight * 100)}%`, Math.round(w.contribution)]),
        ));
      }
    }
    const transit = (rpt as unknown as { ziweiTransit?: Record<string, unknown> } | undefined)?.ziweiTransit;
    const palacesForLabel = (z.palaces ?? []).map((p, i) => ({ index: i, name: p.name, dizhi: p.dizhi }));
    const ln = describeTransitOverlay(transit?.liunianOverlay as never, palacesForLabel);
    const ly = describeTransitOverlay(transit?.liuyueOverlay as never, palacesForLabel);
    const overlayRow = (label: string, o: ReturnType<typeof describeTransitOverlay>) => {
      if (!o) return null;
      return [
        label,
        o.layers.map((l) => `${l.label}·${l.palaceName}`).join(' → '),
        [...o.chips.main, ...o.chips.aux].join('、') || '空宫',
        [...o.chips.sha, ...o.chips.sihua].join('、'),
        TRANSIT_ASSESSMENT_LABEL[o.assessment ?? ''] ?? String(o.assessment ?? '—'),
      ];
    };
    const overlayRows = [overlayRow('流年', ln), overlayRow('流月', ly)].filter(Boolean) as string[][];
    if (overlayRows.length) extra.push('<h3>流年/流月叠宫（本命 → 大限 → 流年）</h3>' + dataTable(['层级', '三盘落宫', '主辅星', '煞/四化', '吉凶'], overlayRows));

    const liuyao = liuYaoRows(transit?.liunianLiuYao as Record<string, number> | undefined, palacesForLabel);
    if (liuyao.length) extra.push('<h3>流曜落宫（流年）</h3>' + dataTable(['流曜', '落宫'], liuyao.map((r) => [r.label, r.palace])));

    const gods = twelveGodRows(transit, palacesForLabel);
    if (gods.length) {
      extra.push('<h3>流年十二神落宫</h3>' + dataTable(
        ['组', '落宫（神@宫）'],
        gods.map((g) => [g.label, g.rows.map((r) => `${r.god}@${r.palace}`).join('、')]),
      ));
    }

    const borrow = describeBorrowStar((z as unknown as { borrowStarResult?: unknown }).borrowStarResult);
    if (borrow && borrow.emptyPalaceCount > 0) {
      extra.push('<h3>借星安宫（空宫借对宫）</h3>' + dataTable(
        ['空宫', '借自', '借入星曜（折减）'],
        borrow.list.map((b) => [b.palaceName, b.duigongName, b.stars.map((st) => `${st.name}${st.powerRatio != null ? `（${Math.round(st.powerRatio * 100)}%）` : ''}`).join('、') || '—']),
      ));
    }

    return head + table + extra.join('') + (z.palaces ? '<h3>紫微十二宫盘面图</h3>' + svgZiweiChart(z.palaces) : '');
  },

  qizheng: (ctx) => {
    const r = ctx.report;
    if (!r) return missing('七政四余');
    const parts: string[] = [];
    const conj = pickArr(r, 'conjunctions');
    if (conj.length) {
      /** B4573：会合只列前 40 条，截断必须写出总数 */
      const __cj = takeWithNote(conj, EXPORT_FULL_CAP);
      parts.push(`<h3>星曜会合${__cj.note}</h3>` + ul(__cj.list.map((c) => `${pickStr(c, 'star1') || pickStr(c, 'starA')}—${pickStr(c, 'star2') || pickStr(c, 'starB')}：${pickStr(c, 'description') || pickStr(c, 'effect')}`)));
    }
    const powers = r.starPowers;
    if (powers && typeof powers === 'object') {
      /** B4573：星曜力量只列前 30，截断必须写出总数 */
      const __pw2 = takeWithNote(Object.entries(powers), EXPORT_FULL_CAP);
      const rows = __pw2.list.map(([star, p]) => [
        star, pickStr(p, 'power') || pickStr(p, 'score'), pickStr(p, 'status') || pickStr(p, 'level'),
      ]);
      if (rows.length) parts.push(`<h3>星曜力量${__pw2.note}</h3>` + dataTable(['星曜', '力量', '状态'], rows));
    }
    /**
     * B4515 —— 导出也给「恩用仇难」的**逐星依据**（面板同款，纯派生）。
     * 原先导出/面板都只有一排星名，读者无法核对"为什么这颗是难星"。
     */
    const eycn = (r.astrometricData as unknown as { ennYongChouNan?: { tiStar?: string; tiElement?: string; basis?: Array<{ star: string; element: string; role: string; reason: string }> } } | undefined)?.ennYongChouNan;
    if (eycn?.basis?.length) {
      parts.push('<h3>恩用仇难（体用宾主）</h3>'
        + para(`体星：${eycn.tiStar ?? '—'}（五行 ${eycn.tiElement ?? '—'}）`)
        + dataTable(['角色', '星曜', '五行', '依据'], eycn.basis.map((b) => [b.role, b.star, b.element, b.reason])));
    }
    if (r.sensitivity) {
      /**
       * B5330 —— 旧实现把 `sensitivity` 直接 `summarizeUnknown` ⇒ 纸面上是
       * `isMoonNearBoundary false / moonDistanceToBoundary 8.76 / boundaryAnalysis …` 的原始键表。
       */
      const s = r.sensitivity as unknown as {
        isMoonNearBoundary?: boolean; moonDistanceToBoundary?: number;
        affectedPalaces?: string[]; boundaryAnalysis?: string;
        moon?: { palace?: string; mansion?: string; degree_in_mansion?: number; distance_to_next_mansion_boundary?: number; is_near_mansion_boundary?: boolean; confidence_penalty?: number };
      };
      const rows: Array<[string, string]> = [
        ['太阴近宫界', s.isMoonNearBoundary ? '是' : '否'],
        ['距宫界', typeof s.moonDistanceToBoundary === 'number' ? `${s.moonDistanceToBoundary.toFixed(2)}°` : '—'],
        ['受影响宫位', (s.affectedPalaces ?? []).filter(Boolean).join('、') || '无'],
      ];
      const m = s.moon;
      if (m) {
        rows.push(['太阴落宫', [m.palace, m.mansion ? `${m.mansion}宿` : ''].filter(Boolean).join('·') || '—']);
        if (typeof m.degree_in_mansion === 'number') rows.push(['宫内度数', `${m.degree_in_mansion.toFixed(2)}°`]);
        rows.push(['近宿界', m.is_near_mansion_boundary ? '是' : '否']);
        if (typeof m.confidence_penalty === 'number' && m.confidence_penalty !== 0) rows.push(['置信扣减', `${m.confidence_penalty}`]);
      }
      parts.push('<h3>边界敏感性</h3>' + kvTable(rows) + (s.boundaryAnalysis ? para(s.boundaryAnalysis) : ''));
    }
    /**
     * B4632 —— 七政**近 10 年流年**（面板在「流年详批」，导出此前完全没有）。
     * 数据来自引擎 `qizhengRecentYears`（实测 49ms），这里只搬运。
     */
    const ry = (r as unknown as { qizhengRecentYears?: Array<{ year: number; ganZhi: string; xiaoxianBranch?: string; limitPalace: string; score: number; shenshaNames: string[]; shenshaCount: number }> })?.qizhengRecentYears;
    if (Array.isArray(ry) && ry.length) {
      const ryRows = ry.map((y) => [
        String(y.year),
        y.ganZhi,
        y.xiaoxianBranch ? `小限${y.xiaoxianBranch}` : '—',
        y.limitPalace,
        String(y.score),
        (y.shenshaNames.join('、') || '—') + (y.shenshaCount > y.shenshaNames.length ? `（共 ${y.shenshaCount}）` : ''),
      ]);
      parts.push(`<h3>七政流年（近 ${ry.length} 年）</h3>` + dataTable(['年', '干支', '小限', '大限宫', '分', '神煞'], ryRows));
    }

    /**
     * B4586 —— 七政**限运神煞**（报告模式）：22 条判据此前只在面板逐年算，导出两面都没有。
     * 注意：**展开 + 黑名单**（不是挑字段）—— 少一个字段就会"静默不渲染"（B4070）。
     */
    const xl = (r as unknown as { qizhengXianShensha?: { steps: Array<{ startYear: number; endYear: number; ganzhi: string; palace: string; notes: Array<{ rule: string; verdict: string; quote: string }>; total: number }>; stepsWithNotes: number; totalSteps: number; totalNotes: number } })?.qizhengXianShensha;
    if (xl && xl.stepsWithNotes > 0) {
      /** 只列前 8 个有注记的大限 —— 截断必须写出总数（B4571 口径） */
      const __xl = takeWithNote(xl.steps.filter((st) => st.total > 0), EXPORT_FULL_CAP);
      const noteRows = __xl.list.map((st) => [
        `${st.startYear}–${st.endYear}（${st.ganzhi}）`,
        st.palace,
        st.notes.map((n) => n.rule).join('、') + (st.total > st.notes.length ? `（共 ${st.total} 条）` : ''),
        st.notes.map((n) => n.verdict).join('；'),
      ]);
      parts.push(`<h3>限运神煞（${xl.stepsWithNotes}/${xl.totalSteps} 个大限有注 · 共 ${xl.totalNotes} 条）${__xl.note}</h3>`
        + dataTable(['大限', '宫位', '神煞', '判语'], noteRows));
    }

    // 七政四余黄道环图
    const astro = r.astrometricData;
    if (astro && astro.stars) {
      const starEntries = Object.entries(astro.stars).slice(0, 11).map(([, s]) => ({   // trunc-ok: 七政四余共 11 曜（七政+四余），上限等于全集，不会截断
        name: s.name, longitude: s.longitude,
      }));
      if (starEntries.length > 0) {
        parts.push('<h3>七政四余黄道环图</h3>' + svgQizhengWheel(starEntries));
      }
    }
    // R9-1: 七政流年详批表（从 lifecycleReport 提取 qizhengScore/qizhengNotes）
    const lc = r.lifecycleReport;
    if (lc && lc.yearlyAnalyses.length > 0) {
      const qrows = lc.yearlyAnalyses
        .filter((y) => y.qizhengScore !== undefined || y.qizhengNotes)
        .map((y) => [y.age, y.year, y.qizhengScore ?? '—', (y.qizhengNotes || '').slice(0, 60)]);
      if (qrows.length) parts.push('<h3>七政流年详批</h3>' + dataTable(['年龄', '年份', '评分', '解读'], qrows));
    }
    return parts.length ? parts.join('') : missing('七政四余星曜');
  },

  huangji: (ctx) => {
    const hj = ctx.report?.huangjiResult;
    if (!hj) return missing('皇极经世');
    const parts: string[] = [];
    parts.push('<h3>皇极经世 · 值年卦</h3>' + kvTable([
      ['本命卦', pickStr(hj, 'natalGua')],
      ['值年卦', pickStr(hj, 'annualGua')],
      ['变爻位', pickStr(hj, 'bianYao')],
      ['卦气能量', pickStr(hj, 'guaEnergy')],
      ['方位', pickStr(hj, 'direction')],
      ['最终分值', pickStr(hj, 'finalScore')],
    ]));
    const fs = pick(hj, 'finalScore');
    if (typeof fs === 'number') parts.push(svgScoreBar('皇极最终分值', fs));
    // 值年卦气曲线（逐年分值）
    const yearly = pickArr(hj, 'yearlyScores')
      .map((y) => ({ label: String(pick(y, 'year') ?? ''), value: Number(pick(y, 'finalScore') ?? pick(y, 'score') ?? 0) }))
      .filter((y) => y.value > 0);
    if (yearly.length) parts.push('<h3>值年卦气曲线</h3>' + svgDayunBars(yearly));
    // 皇极天书条文命中
    const clauses = pickArr(hj, 'matchedClauses');
    if (clauses.length) {
      /**
       * B5325 —— 旧实现读 `id` / `gua` / `clause`，而 `HuangjiClauseMatch` 的真实字段是
       * `clauseId` / `guaSource` / **`clauseText`**（`clause` 是条文对象）⇒ 导出的表里出现
       * 5 个 `[object Object]`（`String(object)`），前两列恒空。
       */
      const rows = clauses.map((c) => [
        pickStr(c, 'clauseId') || '—',
        pickStr(c, 'guaSource') || '—',
        pickStr(c, 'clauseText') || '—',
        pickStr(c, 'confidence') ? `${Math.round(Number(pick(c, 'confidence')) * 100)}%` : '—',
      ]);
      parts.push('<h3>皇极天书条文命中（' + clauses.length + '）</h3>' + dataTable(['条号', '来源', '条文', '置信度'], rows));
    }
    return parts.join('') || missing('皇极经世');
  },

  tieban: (ctx) => {
    const tb = ctx.report?.tiebanResult;
    if (!tb) return missing('铁板神数');
    const parts: string[] = [];
    parts.push('<h3>铁板神数 · 太玄推演</h3>' + kvTable([
      ['太玄总数', tb.taixuanTotal],
      ['先天卦', tb.xiantianGua],
      ['后天卦', tb.houtianGua],
      ['变爻', tb.bianYao],
      ['综合评分', tb.score],
    ]));
    if (typeof tb.score === 'number') parts.push(svgScoreBar('铁板综合评分', tb.score));
    const rows = (tb.clauses ?? []).map((c) => [c.id, formatClauseDomain(c.domain), c.clause, `${Math.round((c.confidence ?? 0) * 100)}%`]);
    if (rows.length) parts.push('<h3>铁板条文全列（' + rows.length + '）</h3>' + dataTable(['条号', '领域', '条文', '置信度'], rows));
    return parts.join('') || missing('铁板神数');
  },

  shaozi: (ctx) => {
    const sz = ctx.report?.shaoziResult;
    if (!sz) return missing('邵子神数');
    const parts: string[] = [];
    parts.push('<h3>邵子神数 · 条文与数取法</h3>' + kvTable([
      ['先天命卦', pickStr(sz.xiantianMingGua, 'name') || pickStr(sz.xiantianMingGua, 'gua')],
      ['综合评分', sz.score],
    ]));
    if (typeof sz.score === 'number') parts.push(svgScoreBar('邵子综合评分', sz.score));
    const rows = (sz.clauses ?? []).map((c) => [c.id, c.category, c.clause]);
    if (rows.length) parts.push('<h3>邵子条文全列（' + rows.length + '）</h3>' + dataTable(['条号', '类目', '条文'], rows));
    return parts.join('') || missing('邵子神数');
  },

  dading: (ctx) => {
    const dd = ctx.report?.dadingResult;
    if (!dd) return missing('大定数');
    const parts: string[] = [];
    parts.push('<h3>大定数 · 流年全量与重点年</h3>' + dadingFullSection(dd));
    // 重点年：等级吉/凶
    const flow = pickArr(dd, 'flow');
    const keyRows = flow
      .filter((fy) => {
        const lv = pickStr(fy, 'level');
        return lv === '吉' || lv === '凶';
      })
      .map((fy) => [
        `${pickStr(fy, 'age')}岁`, pickStr(fy, 'gz'), pickStr(fy, 'gua') || '空', pickStr(fy, 'level'),
        pickArr(fy, 'tips').map((x) => String(x)).slice(0, 2).join('；'),
      ]);
    if (keyRows.length) parts.push('<h3>重点年份（等级吉/凶）</h3>' + dataTable(['岁', '干支', '卦', '等级', '要点'], keyRows));
    return parts.join('');
  },

  qimen: (ctx) => {
    const q = ctx.report?.qimenChart;
    if (!q) return missing('奇门遁甲');
    const parts: string[] = [];
    const typeLabel: Record<string, string> = { year: '年家', month: '月家', day: '日家', hour: '时家' };
    parts.push('<h3>奇门遁甲 · 出生时刻' + (typeLabel[q.type] ?? q.type) + '盘</h3>' + kvTable([
      ['局数', `${q.juNumber}局（${q.juType}遁）`],
      ['节气', q.solarTerm],
      ['元属', q.yuanType],
      ['四柱', `${q.yearGanZhi} ${q.monthGanZhi} ${q.dayGanZhi} ${q.hourGanZhi}`],
      ['旬首', q.xunShou],
      ['值符', q.zhiFu],
      ['值使', q.zhiShi],
      ['空亡', q.kongWang.join('、')],
      ['马星', q.maXing],
    ]));
    /**
     * B5280 —— **门在 renPan、神在 shenPan**（引擎四盘是四个独立数组，renPan/shenPan 是 tianPan 的副本）。
     * 原实现从 `tianPan[i].door/.god` 取 ⇒ 导出 PDF 的「八门/八神」两列**恒为「—」**；
     * 面板 `QimenPanel` 一直是对的（`ren?.door` / `shen?.god`）。
     * 这里按 `palaceIndex` 对齐（与面板同口径），保留 tianPan 兜底以兼容历史缓存。
     */
    const cells = (q.diPan ?? []).map((c) => {
      const tp = (q.tianPan ?? []).find((t: any) => t.palaceIndex === c.palaceIndex);
      const ren = (q.renPan ?? []).find((r: any) => r.palaceIndex === c.palaceIndex);
      const shen = (q.shenPan ?? []).find((r: any) => r.palaceIndex === c.palaceIndex);
      return [
        c.palace,
        tp?.tianPanStar || '—',
        tp?.tianPanQi || '—',
        c.diPanQi || '—',
        ren?.door || tp?.door || '—',
        shen?.god || tp?.god || '—',
      ];
    });
    if (cells.length) parts.push('<h3>九宫排布（宫/天星/天仪/地仪/门/神）</h3>' + dataTable(['宫', '九星', '天盘仪', '地盘仪', '八门', '八神'], cells));
    return parts.join('');
  },

  liuyao: (ctx) => {
    const ly = ctx.report?.liuyaoChart;
    if (!ly) return missing('六爻纳甲');
    const parts: string[] = [];
    const upper = ly.upperTrigram?.name ?? '';
    const lower = ly.lowerTrigram?.name ?? '';
    const pos = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
    parts.push('<h3>六爻纳甲 · 时间起卦</h3>' + kvTable([
      ['本卦', ly.hexagram?.name ? `${ly.hexagram.name}（上${upper}下${lower}）` : `${upper}${lower}`],
      ['变卦', ly.bianHexagram?.name ?? '—'],
      ['卦宫', ly.guaGong],
      ['卦身', ly.guaShen],
      ['日辰', `${ly.dayGan}${ly.dayBranch}`],
      ['月建', ly.monthBranch],
      ['世爻', pos[ly.shiYao] ?? `第${ly.shiYao + 1}爻`],
      ['应爻', pos[ly.yingYao] ?? `第${ly.yingYao + 1}爻`],
    ]));
    const rows = (ly.yaoLines ?? []).map((y, i) => [
      pos[i] ?? `${i + 1}爻`,
      y.diZhi,
      y.liuQin,
      y.liuShen,
      y.isDong ? (y.bianYinYang ? '⚡动(变' + (y.bianYinYang === 'yang' ? '阳' : '阴') + ')' : '⚡动') : '静',
      y.isShiYao ? '世' : y.isYingYao ? '应' : '',
      [y.isKongWang ? '空亡' : '', y.isYuePo ? '月破' : '', y.isRiChong ? '日冲' : ''].filter(Boolean).join('/') || '—',
    ]);
    if (rows.length) parts.push('<h3>六爻明细（位/地支/六亲/六神/动静/世应/状态）</h3>' + dataTable(['爻位', '地支', '六亲', '六神', '动静', '世应', '状态'], rows));
    if (ly.summary) parts.push('<h3>排盘摘要</h3>' + para(ly.summary));
    return parts.join('');
  },

  keyYears: (ctx) => {
    const r = ctx.report;
    if (!r) return missing('关键年份');
    const lc = r.lifecycleReport;
    const yearly = lc?.yearlyAnalyses ?? [];
    if (!yearly.length) return missing('关键年份');
    const birthYear = r.inputData?.birthDateTime ? new Date(r.inputData.birthDateTime).getFullYear() : undefined;
    const data = yearly.filter((y) => y.age >= 1 && y.age <= 80);
    // 评分曲线（含大运分段底色）
    const curve = svgLifecycleCurve(
      data.map((y) => ({ age: y.age, score: y.overallScore, dayun: y.baziDayun })),
      { currentAge: birthYear !== undefined ? new Date().getFullYear() - birthYear : undefined, birthYear },
    );
    // 转折点标注图（相邻年差 ≥15）
    const turnData = data.map((y, i) => ({
      age: y.age,
      score: y.overallScore,
      delta: i === 0 ? 0 : y.overallScore - (data[i - 1]?.overallScore ?? y.overallScore),
    }));
    const turnChart = svgTurningPoints(turnData);
    // 1-80 岁全量表
    const rows = data.map((y) => {
      const args: string[] = [];
      if (y.tiebanClause) args.push('铁板：' + String(y.tiebanClause).slice(0, 24));
      if (y.shaoziClause) args.push('邵子：' + String(y.shaoziClause).slice(0, 24));
      if (y.dadingLevel) args.push('大定：' + String(y.dadingLevel));
      if (y.qizhengNotes) args.push('七政：' + String(y.qizhengNotes).slice(0, 24));
      return [
        `${y.age}`, birthYear !== undefined ? String(birthYear + y.age) : '—',
        y.overallScore ?? '—', y.baziDayun ?? '—', y.baziLiunian ?? '—',
        (y.summary || '').slice(0, 60), args.join('；') || '—',
      ];
    });
    return [
      curve ? '<h3>关键年份评分曲线（1-80 岁）</h3>' + curve : '',
      turnChart ? '<h3>关键转折年份标注</h3>' + turnChart : '',
      '<h3>关键年份逐岁全量（1-80 岁）</h3>' + dataTable(['年龄', '年份', '综合分', '大运', '流年干支', '关键事件/趋势', '各系统论据'], rows),
    ].join('');
  },

  numerology: (ctx) => {
    const r = ctx.report;
    if (!r) return missing('三大神数');
    const parts: string[] = [];
    const tb = r.tiebanResult;
    if (tb) {
      parts.push('<h3>铁板神数</h3>' + kvTable([
        ['太玄总数', tb.taixuanTotal],
        ['先天卦', tb.xiantianGua],
        ['后天卦', tb.houtianGua],
        ['变爻', tb.bianYao],
        ['综合评分', tb.score],
      ]) + (typeof tb.score === 'number' ? svgScoreBar('铁板综合评分', tb.score) : ''));
      const rows = (tb.clauses ?? []).map((c) => [c.id, formatClauseDomain(c.domain), c.clause, `${Math.round((c.confidence ?? 0) * 100)}%`]);
      if (rows.length) parts.push(dataTable(['条号', '领域', '条文', '置信度'], rows));
    } else parts.push('<h3>铁板神数</h3>' + missing('铁板神数'));
    const sz = r.shaoziResult;
    if (sz) {
      parts.push('<h3>邵子神数</h3>' + kvTable([
        ['先天命卦', pickStr(sz.xiantianMingGua, 'name') || pickStr(sz.xiantianMingGua, 'gua')],
        ['综合评分', sz.score],
      ]) + (typeof sz.score === 'number' ? svgScoreBar('邵子综合评分', sz.score) : ''));
      const rows = (sz.clauses ?? []).map((c) => [c.id, c.category, c.clause]);
      if (rows.length) parts.push(dataTable(['条号', '类目', '条文'], rows));
    } else parts.push('<h3>邵子神数</h3>' + missing('邵子神数'));
    const hj = r.huangjiResult;
    if (hj) {
      parts.push('<h3>皇极天数</h3>' + kvTable([
        ['本命卦', hj.natalGua],
        ['值年卦', hj.annualGua],
        ['变爻位', hj.bianYao],
        ['方位', hj.direction],
        ['最终分值', hj.finalScore],
      ]) + (typeof hj.finalScore === 'number' ? svgScoreBar('皇极最终分值', hj.finalScore) : ''));
    } else parts.push('<h3>皇极天数</h3>' + missing('皇极天数'));
    const dd = r.dadingResult;
    if (dd) {
      parts.push('<h3>大定神数</h3>' + dadingFullSection(dd));
    } else {
      parts.push('<h3>大定神数</h3>' + (r.dadingError ? para(`大定引擎提示：${r.dadingError}`) : missing('大定神数')));
    }
    return parts.join('');
  },

  dayun: (ctx) => {
    const tl = ctx.report?.timeline;
    const lc = ctx.report?.lifecycleReport;
    const r = ctx.report;
    if (!tl || tl.length === 0) return missing('大运流年');
    const parts: string[] = [];

    // R5-1: 生命周期曲线图（取 lifecycleReport 的逐年数据）
    if (lc && lc.yearlyAnalyses.length > 0) {
      const birthYear = r?.inputData?.birthDateTime
        ? new Date(r.inputData.birthDateTime).getFullYear()
        : undefined;
      const currentAge = birthYear ? new Date().getFullYear() - birthYear : undefined;
      const curveData = lc.yearlyAnalyses.map((y: { age: number; overallScore: number; baziDayun?: string }) => ({
        age: y.age, score: y.overallScore, dayun: y.baziDayun,
      }));
      const curve = svgLifecycleCurve(curveData, { currentAge, birthYear });
      if (curve) parts.push('<h3>百年大运流年评分曲线</h3>' + curve);
    }

    // 大运分段表
    const rows = tl.map((t) => [
      `${t.startAge}-${t.endAge}岁`, t.palaceName, t.mansionName,
      joinWithNote(formatRuleTriggers(t.ruleTriggers), 3),   // B4747 截断标注；B5328 内部枚举转中文
      t.description?.slice(0, 120) ?? '',
    ]);
    parts.push(dataTable(['年限', '行度宫', '行度宿', '触发', '断语'], rows));
    parts.push(svgTimelineBars(tl.map((t) => ({ label: `${t.startAge}`, value: Number(pick(t, 'timing_trigger', 'score_delta') ?? (t.ruleTriggers?.length ?? 0)) }))));

    // R5-1: 关键年份分区呈现（过去回顾 + 未来展望）
    if (lc) {
      const birthYear = r?.inputData?.birthDateTime
        ? new Date(r.inputData.birthDateTime).getFullYear()
        : undefined;
      const curYear = new Date().getFullYear();
      const pastPeaks = (lc.peakYears || []).filter((y: { year: number }) => y.year <= curYear).slice(0, 5);   // trunc-ok: 过去高峰 Top5：图表采样，不是年份全集（全量在百年大运章）
      const futurePeaks = (lc.peakYears || []).filter((y: { year: number }) => y.year > curYear).slice(0, 5);   // trunc-ok: 未来高峰 Top5：图表采样，不是年份全集
      const pastTroughs = (lc.troughYears || []).filter((y: { year: number }) => y.year <= curYear).slice(0, 5);   // trunc-ok: 过去低谷 Top5：图表采样
      const futureTroughs = (lc.troughYears || []).filter((y: { year: number }) => y.year > curYear).slice(0, 5);   // trunc-ok: 未来低谷 Top5：图表采样
      const turningPts = (lc.turningPoints || []).slice(0, 8);   // trunc-ok: 转折点 Top8：图表采样

      if (pastPeaks.length || pastTroughs.length) {
        parts.push('<h3>过去关键年份回顾</h3>');
        const pastRows = [
          ...pastPeaks.map((y: { age: number; year: number; baziLiunian: string; overallScore: number; summary?: string }) =>
            [`${y.age}岁/${y.year}`, y.baziLiunian, '高峰', y.overallScore, (y.summary || '').slice(0, 60)]),
          ...pastTroughs.map((y: { age: number; year: number; baziLiunian: string; overallScore: number; summary?: string }) =>
            [`${y.age}岁/${y.year}`, y.baziLiunian, '低谷', y.overallScore, (y.summary || '').slice(0, 60)]),
        ].sort((a, b) => Number(String(a[0]).split('/')[0]) - Number(String(b[0]).split('/')[0]));
        parts.push(dataTable(['年龄/年份', '干支', '类型', '评分', '概要'], pastRows));
      }
      if (futurePeaks.length || futureTroughs.length) {
        parts.push('<h3>未来关键年份展望</h3>');
        const futureRows = [
          ...futurePeaks.map((y: { age: number; year: number; baziLiunian: string; overallScore: number; summary?: string }) =>
            [`${y.age}岁/${y.year}`, y.baziLiunian, '高峰', y.overallScore, (y.summary || '').slice(0, 60)]),
          ...futureTroughs.map((y: { age: number; year: number; baziLiunian: string; overallScore: number; summary?: string }) =>
            [`${y.age}岁/${y.year}`, y.baziLiunian, '低谷', y.overallScore, (y.summary || '').slice(0, 60)]),
        ].sort((a, b) => Number(String(a[0]).split('/')[0]) - Number(String(b[0]).split('/')[0]));
        parts.push(dataTable(['年龄/年份', '干支', '类型', '评分', '概要'], futureRows));
      }
      if (turningPts.length) {
        parts.push('<h3>运势转折年份</h3>');
        const tpRows = turningPts.map((y: { age: number; year: number; baziLiunian: string; overallScore: number; summary?: string }) =>
          [`${y.age}岁/${y.year}`, y.baziLiunian, y.overallScore, (y.summary || '').slice(0, 80)]);
        parts.push(dataTable(['年龄/年份', '干支', '评分', '概要'], tpRows));
      }
    }

    // Task 4.2：格局·大运受化矩阵（Phase 2 geju_dayun_interaction 产出）
    const impacts = pickArr(r, 'comprehensiveBaziReport', 'gejuDayunImpacts');
    if (impacts.length) {
      parts.push('<h3>格局·大运受化矩阵</h3>');
      const imRows = impacts.map((im) => [
        pickStr(im, 'dayunGanZhi'),
        pickStr(im, 'startAge') + '-' + pickStr(im, 'endAge') + '岁',
        pickStr(im, 'gejuAction'),
        pickStr(im, 'gejuActionDesc'),
        pickStr(im, 'xiJiShift'),
        pickStr(im, 'score'),
        pickStr(im, 'level'),
      ]);
      parts.push(dataTable(['大运', '年龄', '受化', '判定', '喜忌变化', '评分', '吉凶'], imRows));
    }

    // Task 4.2：流年逐年详批摘要（Phase 2 generateAnnualReadings 产出，与 runner 同源复用）
    const liunianSegs = pickArr(r, 'baziAnnualReadings').length
      ? pickArr(r, 'baziAnnualReadings')
      : pickArr(r, 'comprehensiveBaziReport', 'annualReadings');
    if (liunianSegs.length) {
      parts.push('<h3>流年逐年详批（十年一运 · 逐年摘要）</h3>');
      for (const seg of liunianSegs) {
        const dg = pickStr(seg, 'dayunGanzhi') || '大运';
        const da = pickStr(seg, 'dayunAge');
        parts.push('<h4>' + dg + '运（' + da + '岁起）</h4>');
        const rows = pickArr(seg, 'annualReadings').map((ar) => {
          const rd = pickStr(ar, 'reading');
          return [
            pickStr(ar, 'year'),
            pickStr(ar, 'ganzhi'),
            pickStr(ar, 'tenGod'),
            pickStr(ar, 'score'),
            pickArr(ar, 'shenshaActive').slice(0, 4).join('、'),
            rd.slice(0, 80) + (rd.length > 80 ? '…' : ''),   // trunc-ok: 长文本摘要裁剪（80 字），非列表截断
          ];
        });
        if (rows.length) parts.push(dataTable(['年份', '干支', '十神', '评分', '神煞', '详批摘要'], rows));
      }
    }

    return parts.join('');
  },

  shensha: (ctx) => {
    const r = ctx.report;
    if (!r) return missing('神煞');
    /**
     * B5281 —— **神煞要从四柱取，不是从 natalEvidence 取**。
     * 现场：旧实现读 `natalEvidence[].label/name/description`，而该层的元素是
     * `{ruleId, computedFacts, domain, …}`（没有这些字段）⇒ 过滤后为空 ⇒ 导出「神煞体系」章
     * 永远写「未生成」，而 `baziChart.*.shensha` 里明明有 40 个神煞名。
     */
    const chart = r.baziChart;
    const pillars: Array<[string, string[]]> = [
      ['年柱', chart?.year?.shensha ?? []],
      ['月柱', chart?.month?.shensha ?? []],
      ['日柱', chart?.day?.shensha ?? []],
      ['时柱', chart?.hour?.shensha ?? []],
    ];
    const rows = pillars.filter(([, list]) => list.length).map(([label, list]) => [label, list.join('、')]);
    const interactions = r.baziScoring?.shenshaInteractions ?? [];
    const score = r.baziScoring?.shenshaScore;
    if (!rows.length && interactions.length === 0) return missing('神煞体系');
    return [
      score !== undefined && score !== null ? para(`神煞评分：${score > 0 ? '+' : ''}${score}`) : '',
      rows.length ? dataTable(['柱位', '神煞'], rows) : '',
      interactions.length ? '<h3>神煞与十神交互</h3>' + ul(interactions) : '',
    ].join('');
  },

  pattern: (ctx) => {
    const r = ctx.report;
    if (!r) return missing('格局');
    const pats = r.activePatterns ?? [];
    let table: string;
    if (pats.length) {
      const th = ['格局', '真伪', '置信度', '分值', '触发环境']
        .map((h) => `<th style="padding:4px 8px;border:1px solid var(--r-rule);background:rgba(0,0,0,0.04);">${esc(h)}</th>`).join('');
      const trs = pats.map((p) => {
        const cells = [
          esc(p.ruleName ?? ''),
          esc(p.isPure ? '真格' : '伪格/破格'),
          svgConfidenceBar(p.confidence ?? 0),
          esc(String(p.scoreDelta ?? '')),
          esc(p.evidence?.slice(0, 100) ?? ''),
        ];
        return `<tr>${cells.map((c) => `<td style="padding:4px 8px;border:1px solid var(--r-rule);">${c}</td>`).join('')}</tr>`;
      }).join('');
      table = `<table style="border-collapse:collapse;width:100%;margin:8px 0;font-size:9.5pt;"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
    } else {
      table = missing('激活格局');
    }
    const summary = r.patternReport ? para(pickStr(r.patternReport, 'summary') || pickStr(r.patternReport, 'conclusion')) : '';
    const parts: string[] = [table, summary];
    // Task 4.2：结构判定（失时得令/强弱旺衰败/拱夹照全/顺逆旺衰）
    const sj = pick(r, 'comprehensiveBaziReport', 'structureJudgment');
    if (sj) {
      parts.push('<h3>结构判定</h3>');
      parts.push(kvTable([
        ['失时得令', pickStr(sj, 'shiShiDeLingLevel') + '：' + pickStr(sj, 'shiShiDeLing')],
        ['强弱旺衰败', pickStr(sj, 'qiangRuoWangShuaiBai')],
        ['拱夹照全', pickStr(sj, 'chaoGongFuJia')],
        ['顺逆旺衰', pickStr(sj, 'shunNiWangShuai')],
      ]));
    }
    return parts.join('');
  },

  kinship: (ctx) => {
    /**
     * B5281 —— 六亲章此前只读 `tiebanResult.kinshipAnalysis`；
     * 铁板未产出（或只跑邵子）时整章写「未生成」，而 `liuqinDeepResult`（八字六亲深化）一直有值。
     * 现在两源都搬：铁板精细化在前，八字六亲深化在后（都缺才 missing）。
     */
    const r = ctx.report;
    const kin = r?.tiebanResult?.kinshipAnalysis;
    const deep = r?.liuqinDeepResult;
    if (!kin && !deep) return missing('六亲精细化分析');
    const parts: string[] = [];
    if (kin) parts.push(kinshipAnalysisSection(kin as unknown as Record<string, unknown>));
    if (deep) {
      const rows: Array<[string, string, string, string, string, string, string]> = [];
      for (const key of ['grandparent', 'parent', 'sibling', 'spouse', 'children'] as const) {
        const d = deep[key];
        if (d) rows.push([d.relative, d.palace, d.tenGod, d.palaceStatus, d.starStatus, String(d.score), d.reading]);
      }
      parts.push('<h3>八字六亲深化</h3>' + para(deep.summary));
      if (rows.length) {
        parts.push(dataTable(['六亲', '宫位', '十神', '宫位状态', '星曜状态', '评分', '详批'], rows));
      }
    }
    return parts.join('');
  },

  domain: (ctx) => {
    const domains = ctx.report?.domainReports;
    if (!domains || Object.keys(domains).length === 0) return missing('分域详批');
    return Object.entries(domains)
      .map(([name, d]) => [
        `<h3>${esc(d.modernTitle || name)}</h3>`,
        kvTable([['评级', d.level], ['得分', d.score === null ? '证据不足（未得分）' : d.score]]),   // B4496
        d.modernInterpretation ? para(d.modernInterpretation) : '',
        (d.classicQuotes ?? []).length ? `<h4>原文引证</h4>${ul(d.classicQuotes.slice(0, 10))}` : '',   // trunc-ok: 原文引证只列前 10 条，完整引证在条文面板
      ].join(''))
      .join('');
  },

  liuyue: (ctx) => {
    const mt = ctx.report?.monthlyTriggers;
    if (!mt || Object.keys(mt).length === 0) return missing('流月细断');
    return Object.entries(mt)
      .map(([year, breakdown]) => {
        const months = pickArr(breakdown, 'months');
        const rows = months.map((m, i) => [
          pickStr(m, 'month') || String(i + 1),
          pickStr(m, 'level') || pickStr(m, 'trend'),
          (pickStr(m, 'summary') || pickStr(m, 'description')).slice(0, 100),
        ]);
        return `<h3>${esc(year)} 年逐月</h3>` + (rows.length ? dataTable(['月份', '吉凶', '要点'], rows) : para('该年无逐月数据。'));
      })
      .join('');
  },

  // 跨系统交叉验证段——B3006 同上（cross_system_integration 链拆除）。
  crossValidation: (ctx) => {
    const mod = __mlEventSections.cache.cross
      ? __mlEventSections.cache.cross
      : (__mlEventSections.warmup(), undefined);
    return mod
      ? mod.buildCrossValidationBody(ctx.report)
      : missing('跨系统交叉验证（正在加载聚合模块，请重新点击导出）');
  },

  /**
   * B5595 —— **覆盖章生成器**（4 章，65 个此前无出口的顶层键）。
   *
   * 口径：`summarizeUnknown` 已是"全量 + 键名中文 + 布尔是/否"（B5596），
   * 这里只负责"哪几个键、按什么顺序、章标题叫什么"。**不做二次截断**。
   */
  diagnosisCoverage: (ctx) => coverageSection(ctx.report, [
    ['diagnosis', '诊断（定盘可信度）'],
    ['reportGates', '输出闸门（原因码 / 用户提示）'],
    ['stability', '命盘稳定性'],
    ['sensitivity', '敏感度（时辰/边界）'],
    ['backtest', '历史事件回测'],
    ['eventInference', '未来事件推演'],
    ['rectificationReport', '定盘建议'],
    ['cannotConclude', '不能断定的事项'],
  ], '诊断·闸门·回测'),

  ziweiDeep: (ctx) => coverageSection(ctx.report, [
    ['ziweiJiazhao', '夹照'],
    ['ziweiZihua', '自化'],
    ['ziweiPalaceFlying', '宫干飞化'],
    ['ziweiFlyingStar', '飞星'],
    ['palaceTransforms', '四化转换'],
    ['multiLevelFlyingStar', '多层飞星'],
    ['ziweiXiantianHoutian', '先天/后天'],
    ['ziweiTransit', '流年叠加'],
    ['ziweiXiaoxian', '小限'],
    ['ziweiGusuiReadings', '孤克煞破'],
    ['ziweiSanqiNotes', '三奇'],
    ['ziweiCareerNotes', '事业'],
    ['ziweiGukeZaboNotes', '孤克杂驳'],
    ['ziweiXiaoshiNotes', '小限细断'],
    ['ziweiBaiziNotes', '百字诀'],
    ['ziweiNanmingJue', '男命诀'],
    ['taiweiReadings', '太微赋'],
    ['numingResult', '女命'],
    ['hourSensitivity', '时辰敏感'],
    ['ziweiRelatives', '六亲（紫微视角）'],
  ], '紫微深化'),

  baziClassics: (ctx) => coverageSection(ctx.report, [
    ['femaleDestinyResult', '女命'],
    ['liuqinShenfengResult', '六亲·神峰'],
    ['shangguanShilunResult', '伤官十论'],
    ['shenruoResult', '身弱'],
    ['jinbuhuanResult', '金不换'],
    ['jiechiResult', '劫持'],
    ['luoyiResult', '落遗'],
    ['bingyuanResult', '病源'],
    ['juan6JibingResult', '卷六·疾病'],
    ['juan6XiongdiResult', '卷六·兄弟'],
    ['daijiResult', '带疾'],
    ['piaodangResult', '飘荡'],
    ['wuyinResult', '五阴'],
    ['nvmingResult', '女命篇'],
    ['yuejianResult', '月鉴'],
    ['sigongResult', '四宫'],
    ['yaquanNvResult', '哑泉·女'],
    ['yaquanNanResult', '哑泉·男'],
    ['jiangmingResult', '将命'],
    ['siyanResult', '四言'],
    ['jinshenResult', '金神'],
    ['siyan2Result', '四言（二）'],
    ['siyan3Result', '四言（三）'],
    ['congshaResult', '从煞'],
    ['wuyanResult', '五言'],
    ['shishangResult', '十上'],
    ['xijiPianResult', '喜忌篇'],
    ['guiluResult', '归禄'],
    ['gufaFumingResult', '古法·赋命'],
    ['gufaFemaleResult', '古法·女命'],
  ], '八字古籍篇汇览'),

  synthesisCoverage: (ctx) => coverageSection(ctx.report, [
    ['domainDetailsMap', '分域明细'],
    ['detailedReading', '详细批算'],
    ['periodReading', '百年运限详批'],
    ['crossSystemReport', '跨系统一致性'],
    ['limitTiyong', '限运体用'],
    ['guolaoPatterns', '果老格局'],
    ['huangjiBaziIntegration', '皇极×八字'],
    ['xingqiResult', '七政四余（完整结果）'],
    ['qimenResult', '奇门（用神/格局完整结果）'],
    ['dayunFullReport', '大运全量详批'],
  ], '综合与运限'),

  conclusion: (ctx) => {
    const r = ctx.report;
    if (!r) return missing('综合结论');
    /**
     * B5636 —— **多套总分必须各自写明口径**（P0：同一张盘出现 84 / 80 / 49 / 100 四个数）。
     *
     * 这四个数**都是真的，但公式完全不同**；以前并列出现且都叫"分"，读者只能理解为自相矛盾：
     *  - 最终评分 = 基础 60 + 各系统修正合计（上下限 0-100，常被顶到 100）
     *  - 多系统综合分 = synthesisScore（八字/紫微/七政… 融合）
     *  - 八字总分 = scoring.score（扶抑+格局+神煞加权后 stretch）
     *  - 雷达轮廓分 = 七维原始分/118（**只表示维度轮廓，不构成总分**）
     */
    const score = kvTable([
      ['基础分（0-100 起评）', r.rawScoreSummary?.baseScore],
      ['修正合计（可为负）', r.rawScoreSummary?.totalDelta],
      ['最终评分（基础+修正，封顶 100）', r.rawScoreSummary?.finalScore],
      ['多系统综合分（八字+紫微+七政…融合）', r.synthesisScore],
    ]) + '<p style="font-size:11px;opacity:.75">口径说明：以上四个分数公式不同，<b>不可互相比较</b>；'
      + '八字单一体系总分见「八字」章的「八字总分」（扶抑/格局/神煞加权），雷达图中心同一个数。</p>';
    const bars = (typeof r.rawScoreSummary?.finalScore === 'number' ? svgScoreBar('命理最终评分', r.rawScoreSummary.finalScore) : '')
      + (typeof r.synthesisScore === 'number' ? svgScoreBar('多系统综合分', r.synthesisScore) : '');
    const judge = r.synthesisJudgement ? synthesisJudgementSection(r.synthesisJudgement) : '';
    const disclaimer = r.meta?.securityDisclaimer ? para(r.meta.securityDisclaimer) : '';
    /**
     * B5580 — 半截报告（`{}`）时四行分数全被 `kvTable` 过滤 ⇒ 返回**空串** ⇒ 导出里是一章没正文的"空壳"。
     * 没有任何可用内容时按缺数据口径写「本次未产出」，而不是留空白。
     */
    return score + bars + judge + disclaimer || missing('综合结论');
  },
};

// ────────────────────────── 风水章节生成器（阳/阴，数据桥快照，防御式） ──────────────────────────

export interface FengshuiCtx {
  /** 数据桥中的阳宅或阴宅分析结果（unknown，防御式读取） */
  data: unknown | null;
}

type FengshuiBuilder = (ctx: FengshuiCtx) => string;

/** 把 unknown 项的标量字段拼成可读串（替代 JSON 直出的降级路径） */
function scalarPairs(node: unknown, max = 4): string {
  if (node === null || node === undefined || typeof node !== 'object') return '';
  const pairs: string[] = [];
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      pairs.push(`${k}：${v}`);
      if (pairs.length >= max) break;
    }
  }
  return pairs.join('，');
}

/** 通用：把 unknown 报告对象的一段子结构渲染为要点列表或键值表 */
/**
 * B5327 —— 铁板 `kinshipAnalysis` 的键与 `relation` 是**英文枚举**
 * （father/mother/spouse/children/sibling），旧实现直接 `<h3>father</h3>` +
 * `summarizeUnknown` 打一张 `relation: father / longevity: …` 的原始表。
 * 现在按真实结构分块渲染：属相合参（ranked/excluded）、性格·事业·健康、
 * 寿元·缘分、条文命中；键名一律中文。
 */
const KIN_RELATION_LABEL: Record<string, string> = {
  father: '父亲', mother: '母亲', spouse: '配偶', children: '子女', sibling: '兄弟姐妹',
};
const KIN_FIELD_LABEL: Record<string, string> = {
  relation: '称谓', personality: '性格', career: '事业', health: '健康',
  longevity: '寿元', affinity: '缘分', zodiac: '属相合参', matchedClauses: '条文命中',
  keFen: '克分', overallScore: '综合评分', notes: '备注',
};

function kinshipAnalysisSection(kin: Record<string, unknown>): string {
  const out: string[] = [];
  const relKeys = ['father', 'mother', 'spouse', 'children', 'sibling'];
  for (const key of relKeys) {
    const v = kin[key];
    if (v === null || v === undefined) continue;
    const label = KIN_RELATION_LABEL[key] ?? key;
    if (typeof v === 'string') { out.push(`<h3>${esc(label)}</h3>` + para(v)); continue; }
    if (typeof v !== 'object') continue;
    const block: string[] = [`<h3>${esc(label)}</h3>`];
    const ranked = pickArr(v, 'zodiac', 'ranked');
    if (ranked.length) {
      const { list, note } = takeWithNote(ranked, EXPORT_FULL_CAP);
      block.push(`<h4>属相合参${note}</h4>` + dataTable(['属相', '置信', '依据'], list.map((z) => {
        const c = Number(pickStr(z, 'confidence'));
        return [pickStr(z, 'zodiac') || '—', Number.isFinite(c) ? `${Math.round(c * 100)}%` : '—', pickStr(z, 'reason') || '—'];
      })));
      const excluded = pickArr(v, 'zodiac', 'excluded').map((x) => String(x)).filter(Boolean);
      if (excluded.length) block.push(para(`不宜：${excluded.join('、')}`));
    }
    for (const key2 of ['personality', 'career', 'health'] as const) {
      const arr = pickArr(v, key2).map((x) => String(x)).filter(Boolean);
      if (arr.length) block.push(`<h4>${KIN_FIELD_LABEL[key2]}</h4>` + ul(arr));
    }
    const kv: Array<[string, string]> = [];
    for (const key2 of ['longevity', 'affinity'] as const) {
      const t = pickStr(v, key2);
      if (t) kv.push([KIN_FIELD_LABEL[key2], t]);
    }
    if (kv.length) block.push(kvTable(kv));
    const clauses = pickArr(v, 'matchedClauses');
    if (clauses.length) {
      const { list, note } = takeWithNote(clauses, EXPORT_FULL_CAP);
      block.push(`<h4>条文命中${note}</h4>` + dataTable(['ID', '卦', '条文'], list.map((c) => [
        pickStr(c, 'id') || '—', pickStr(c, 'hexagram') || '—', pickStr(c, 'clause') || '—',
      ])));
    }
    out.push(block.join(''));
  }
  const meta: Array<[string, string]> = [];
  for (const [k, v] of Object.entries(kin)) {
    if (relKeys.includes(k) || v === null || v === undefined) continue;
    const label = KIN_RELATION_LABEL[k] ?? KIN_FIELD_LABEL[k] ?? k;
    if (typeof v === 'string' || typeof v === 'number') { meta.push([label, String(v)]); continue; }
    if (Array.isArray(v)) { meta.push([label, v.map((x) => String(x)).filter(Boolean).join('；')]); continue; }
    if (typeof v !== 'object') continue;
    // 其它结构化六亲（如中文键「父母」的 summary/evidence）——按同一口径渲染，不 JSON 直出
    const concl = pickStr(v, 'summary') || pickStr(v, 'conclusion') || pickStr(v, 'verdict') || pickStr(v, 'text');
    const evid = pickArr(v, 'evidence').concat(pickArr(v, 'clauses')).concat(pickArr(v, 'lines'))
      .map((e) => typeof e === 'string' ? e : pickStr(e, 'clause') || pickStr(e, 'text') || pickStr(e, 'description'))
      .filter(Boolean);
    if (concl || evid.length) {
      const ev = takeWithNote(evid, EXPORT_FULL_CAP);
      out.push(`<h3>${esc(label)}</h3>` + (concl ? para(concl) : '') + (ev.list.length ? ul(ev.list) + (ev.note ? `<div class="note-line">证据条目${ev.note}</div>` : '') : ''));
    }
  }
  if (meta.length) out.push(kvTable(meta.filter(([, v]) => v)));
  return out.join('');
}

/**
 * B5328 —— `timeline[].ruleTriggers` 是引擎内部标识
 * （`LIMIT_命宫_ACTIVE` / `LIMIT_TRINE_木星`），旧实现直接 join 进导出表，
 * 读者看到的是代码而不是断语。这里映射成中文短语；未知形态也不泄露 `LIMIT_`。
 */
const LIMIT_RELATION_LABEL: Record<string, string> = { CONJUNCTION: '同宫', CLASH: '对冲', TRINE: '三合' };

export function formatRuleTriggers(triggers: string[] | undefined): string[] {
  return (triggers ?? []).map((t) => {
    const active = /^LIMIT_(.+)_ACTIVE$/.exec(t);
    if (active) return `本限行${active[1]}`;
    const hit = /^LIMIT_([A-Z]+)_(.+)$/.exec(t);
    if (hit) return LIMIT_RELATION_LABEL[hit[1]] ? `${LIMIT_RELATION_LABEL[hit[1]]}·${hit[2]}` : `限运·${hit[1]}·${hit[2]}`;
    return t.startsWith('LIMIT_') ? `限运·${t.slice(6).replace(/_/g, '·')}` : t;
  });
}

/** B5332：阴宅地形 / 五评分数键与浮点尾巴 */
const FS_TERRAIN_LABEL: Record<string, string> = { mountain: '山地', hilly: '丘陵', flat: '平原', plain: '平原', water: '水乡' };
const FS_EVAL_LABEL: Record<string, string> = { total: '综合', dragon: '来龙', sand: '砂手', water: '水法', xue: '穴场', facing: '朝向' };
/** 去掉 89.99999999999999 这类浮点尾巴（只处理分数文本） */
function normalizeScoreText(text: string): string {
  return text.replace(/(\d+)\.(\d{3,})(?=\s*分)/g, (_m, a: string, b: string) => `${Math.round(Number(`${a}.${b}`))}`);
}

/** B5331：阴宅条文维度 / 水系形态 / 数据来源的中文映射 */
const FS_DIMENSION_LABEL: Record<string, string> = {
  water: '水法', dragon: '龙脉', sand: '砂法', xue: '穴法', facing: '向法', mingtang: '明堂', overall: '总论',
};
const FS_FLOW_LABEL: Record<string, string> = { '去水': '去水', '来水': '来水', inflow: '来水', outflow: '去水', still: '聚水' };
/**
 * B5390 —— DEM 真实 `metadata.source` 是 `terrarium` / `copernicus-gl30` / `open-meteo`，
 * 旧表只登记 osm/dem/dem_inferred/synthetic/manual ⇒ 纸面直出英文源名。
 */
const FS_SOURCE_LABEL: Record<string, string> = {
  osm: 'OSM', dem: 'DEM 推演', dem_inferred: 'DEM 推演', synthetic: '模拟', manual: '人工',
  terrarium: 'Terrarium 瓦片', 'copernicus-gl30': 'Copernicus GLO-30', copernicus: 'Copernicus GLO-30',
  'open-meteo': 'Open-Meteo', srtm: 'SRTM', alos: 'ALOS',
};

const TRANSIT_ASSESSMENT_LABEL: Record<string, string> = {
  auspicious: '吉', neutral: '平', inauspicious: '凶',
};

function synthesisJudgementSection(j: NonNullable<FullXMSYReport['synthesisJudgement']>): string {
  const rows: Array<[string, string]> = [];
  const put = (label: string, v: unknown) => {
    if (v === null || v === undefined || v === '') return;
    rows.push([label, String(v)]);
  };
  put('所问', j.question);
  put('主体宫位', j.mainHouse);
  put('辅佐宫位', (j.supportingHouses ?? []).join('、'));
  put('身命强弱', j.bodyLifeStrength);
  put('大限互动', j.limitInteraction);
  put('主题', j.subjectPalaceTheme);
  put('冲突化解', j.conflictResolution);
  const extraJudge = (j as unknown as { conclusion?: string; summary?: string });
  put('判语', j.verdict || extraJudge.conclusion || extraJudge.summary);
  put('等级', j.verdictGrade);
  put('置信度', j.confidenceScore === null ? '未给出（无回测样本）' : `${j.confidenceScore}%`);
  put('可断', j.canConclude ? '是' : `否${j.cannotConcludeReason ? `（${j.cannotConcludeReason}）` : ''}`);
  const parts: string[] = [];
  if (rows.length) parts.push(kvTable(rows));
  const chain = (j.evidenceChain ?? []).filter(Boolean);
  if (chain.length) parts.push('<h4>证据链</h4>' + ul(chain));
  if (j.evidenceSummary) parts.push('<h4>证据摘要</h4>' + para(j.evidenceSummary));
  if (j.suggestedAction) parts.push('<h4>建议</h4>' + para(j.suggestedAction));
  return parts.join('');
}

/**
 * B5596 —— **导出不截断**（用户要求"导出 PDF/WORD 要完整，所有内容都要导出"）。
 *
 * 旧实现默认 `maxItems = 20`、嵌套只列 4 个、数组只列 20 条并写"其余见面板"。
 * 但这段代码**只服务导出**（面板有自己的 React 组件）⇒ 在导出里截断 = 用户拿不到全量。
 * 现在默认全量输出；仅对病态超长（>500 条）保留兜底上限并**如实写明**。
 */
function summarizeUnknown(node: unknown, maxItems = EXPORT_FULL_CAP): string {
  if (node === null || node === undefined) return '';
  if (typeof node === 'string') return para(humanizeInternalCodes(node));
  if (Array.isArray(node)) {
    const items = node.slice(0, maxItems).map((i) =>
      typeof i === 'string' ? i : pickStr(i, 'description') || pickStr(i, 'summary') || pickStr(i, 'name') || pickStr(i, 'label') || pickStr(i, 'text') || scalarPairs(i),
    ).filter(Boolean);
    // B5522：截断必须写「共 N 条，列前 M」——否则读者以为只有 M 条
    return ul(items) + (node.length > maxItems ? para(`…共 ${node.length} 条，列前 ${maxItems}`) : '');
  }
  if (typeof node === 'object') {
    const entries = Object.entries(node as Record<string, unknown>);
    const rows: Array<[string, string]> = [];
    for (const [k, v] of entries.slice(0, maxItems)) {
      if (v === null || v === undefined) continue;
      // B5523：阳宅各派 details 的键/布尔此前原样上纸（`degraded：true`）
      if (typeof v === 'string' || typeof v === 'number') {
        rows.push([fsKeyLabel(k), fsValueText(k, v)]);
      }
      else if (typeof v === 'boolean') rows.push([fsKeyLabel(k), v ? '是' : '否']);
      // B5522：嵌套数组此前被整段丢弃 ⇒ 至少写「共 N 项（见面板）」，不让数据静默消失
      else if (Array.isArray(v)) {
        // B5596：数组逐项展开（标量直出 / 对象列其标量），不再只写「共 N 项（见面板）」
        const items = v.slice(0, maxItems).map((it) => {
          if (it === null || it === undefined) return '—';
          if (typeof it !== 'object') return fsValueText(k, it);
          return Object.entries(it as Record<string, unknown>)
            .filter(([, x]) => x !== null && x !== undefined && ['string', 'number', 'boolean'].includes(typeof x))
            .slice(0, maxItems)
            .map(([ik, iv]) => `${fsKeyLabel(ik)}=${fsValueText(ik, iv)}`)
            .join('，') || '（对象）';
        }).join('；');
        rows.push([
          fsKeyLabel(k),
          (v.length === 0 ? '（空）' : items) + (v.length > maxItems ? ` …（共 ${v.length} 项，列前 ${maxItems}）` : ''),
        ]);
      }
      // B5528：嵌套对象同样静默消失 ⇒ 递归一层，列前 4 个标量 + 总数
      else if (v && typeof v === 'object') {
        const inner = Object.entries(v as Record<string, unknown>);
        const pairs = inner
          .filter(([, x]) => x !== null && x !== undefined && ['string', 'number', 'boolean'].includes(typeof x))
          .slice(0, maxItems)
          .map(([ik, iv]) => `${fsKeyLabel(ik)}=${fsValueText(ik, iv)}`);
        if (pairs.length) {
          // B5596：嵌套对象里的标量**全量**列出；少于总项数时写明"其余为嵌套结构"（不是截断）
          rows.push([
            fsKeyLabel(k),
            `嵌套 ${inner.length} 项：${pairs.join('，')}${pairs.length < inner.length ? ` …（共 ${inner.length} 项，另有 ${inner.length - pairs.length} 项为嵌套结构）` : ''}`,
          ]);
        }
      }
    }
    return kvTable(rows) + (entries.length > maxItems ? para(`…共 ${entries.length} 项，列前 ${maxItems}`) : '');
  }
  return '';
}

/**
 * B5595 —— 覆盖章：按 `[键, 中文标题]` 顺序把报告里的键逐个渲染。
 * 缺数据的不伪造（跳过）；全部缺则写「本次未产出」。
 */
/**
 * B5595b —— **覆盖章里的码要按字段翻**（B5367 的"坏 token 总闸"当场抓到 19 个）：
 * `diagnosis.status`（NOT_EVALUABLE）、`reportGates.reasonCodes`（NO_BACKTEST）、
 * `eventInference[].eventType`（PREGNANCY_SIGNAL…）、config 的 `siyuAlgorithm`/`mansionSystem`。
 * 只换这几个**语义明确的字段**，不做猜测式深拷贝（大结构如 periodReading 4MB）。
 */
function localizeCoverageValue(key: string, node: unknown): unknown {
  const obj = node as Record<string, unknown> | null;
  if (!obj || typeof obj !== 'object') return node;
  const out: Record<string, unknown> = Array.isArray(obj) ? {} : { ...obj };
  if (key === 'diagnosis' && typeof out.status === 'string') {
    out.status = formatDiagnosisStatus(out.status);
  }
  if (key === 'reportGates' && Array.isArray(out.reasonCodes)) {
    out.reasonCodes = (out.reasonCodes as unknown[]).map((c) => formatGateReason(String(c))).filter(Boolean);
  }
  if (key === 'eventInference' && Array.isArray(node)) {
    return (node as Array<Record<string, unknown>>).map((e) =>
      e && typeof e === 'object' && typeof e.eventType === 'string' ? { ...e, eventType: formatEventType(e.eventType) } : e);
  }
  // B5595c：任意一层的 `*MansionSystem` / `*siyuAlgorithm`（如 bestMansionSystem）也要翻
  for (const [k, v] of Object.entries(out)) {
    if (typeof v !== 'string') continue;
    if (/MansionSystem$/i.test(k)) out[k] = formatMansionSystem(v);
    else if (/siyuAlgorithm$/i.test(k)) out[k] = formatSiyuAlgorithm(v);
  }
  if (key === 'meta' && obj && typeof obj === 'object') {
    const sv = (obj as { systemVersion?: Record<string, unknown> }).systemVersion;
    if (sv && typeof sv === 'object') {
      out.systemVersion = {
        ...sv,
        ...(typeof sv.siyuAlgorithm === 'string' ? { siyuAlgorithm: formatSiyuAlgorithm(sv.siyuAlgorithm) } : {}),
        ...(typeof sv.mansionSystem === 'string' ? { mansionSystem: formatMansionSystem(sv.mansionSystem) } : {}),
      };
    }
  }
  return out;
}

function coverageSection(report: unknown, entries: Array<[string, string]>, title: string): string {
  const parts: string[] = [];
  for (const [key, label] of entries) {
    const raw = pick(report, key);
    if (raw === undefined || raw === null) continue;
    const node = localizeCoverageValue(key, raw);
    const body = summarizeUnknown(node);
    if (!body) continue;
    parts.push(`<h3>${esc(label)}</h3>${body}`);
  }
  return parts.length ? parts.join('') : missing(title);
}

/**
 * B5319 —— 风水报告的真实数据在 `results[0].details`（顶层只有 input/terrainType/passageEvidence 等）。
 * 旧 `fsSection` 只在顶层取键 ⇒ 阴宅大部分章节落成"以面板为准"的占位句（实测 27–31 字）。
 * 这里按「顶层 → results[0].details → results[0]」三级取值。
 */
function fsPick(data: unknown, key: string): unknown {
  const top = pick(data, key);
  if (top !== undefined && top !== null) return top;
  const inDetails = pick(data, 'results', 0, 'details', key);
  if (inDetails !== undefined && inDetails !== null) return inDetails;
  return pick(data, 'results', 0, key);
}

/** B5332：风水对象字段的中文标签（导出兜底渲染用；未登记的原样保留，便于发现新增字段） */
/** B5525：已知枚举值的中文化（仅用于通用摘要；未知值保留原样） */


/**
 * B5589 —— `assumed-*` 是引擎的"自动代入值"标记（`assumed-1`/`assumed-5`/`assumed-facing`…），
 * 键值对里同样是英文；统一成「推定值（自动代入）」，具体代入的是什么由同章的 `provenance` 说明。
 */
function formatAssumedValue(v: string): string | undefined {
  if (/^assumed-/.test(v)) return '推定值（自动代入）';
  // B5590：引擎的"没有这个值"标记（`absent`/`assumed`/`unknown`）也是英文
  const generic: Record<string, string> = { assumed: '推定', absent: '未提供', unknown: '未知', none: '无' };
  return generic[v];
}

/**
 * B5590 —— **嵌套摘要里的值也要走值映射**。
 *
 * 现场：`FS_KEY_LABEL` 修好后键名中文化了，但嵌套分支仍然 `String(iv)` 直出值：
 * `宅型=east4`、`出生月=assumed-1`、`性别=absent` 又回到纸上。
 * 键映射与值映射必须**成对**用在同一个渲染点。
 */
/**
 * B5606 —— **数字格式与面板对齐**：坐标在面板是 `toFixed(5)`，导出此前直出 `34.623421446804535`（14 位）。
 * 规则：整数原样；非整数**最多 5 位小数**再去尾零（坐标与面板逐位一致，分数/比例不受影响）。
 */
function fmtNum(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (Number.isInteger(v)) return String(v);
  const fixed = v.toFixed(5);
  return fixed.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

/**
 * B5606b —— **条文加减分不能被浮点残差污染**：旧缓存/外部数据里出现过
 * `+3.552713678800501e-15`（应为 0）与 `+1.6999999999999993`（应为 +1.7）。
 * 引擎侧已按 0.1 取整（`passage_rule_engine` L281），导出必须**防御性格式化**。
 */
function formatDelta(v: unknown): string {
  // B5628：与面板共用 `formatScoreDelta`（导出里"0"写出来更明确，面板里则不渲染徽标）
  const n = Number(v);
  if (!Number.isFinite(n)) return '—';
  return formatScoreDelta(n) || '0';
}

function fsValueText(key: string, v: unknown): string {
  if (typeof v === 'boolean') return v ? '是' : '否';
  if (typeof v === 'number') return fmtNum(v);
  if (typeof v === 'string') {
    // B5595c：说明文字里的内部表名（CLASH_MAP / GAN_MAP…）也要中文化
    return FS_VALUE_LABEL[key]?.[v] ?? formatAssumedValue(v) ?? humanizeInternalCodes(v);
  }
  return typeof v === 'number' ? fmtNum(v) : String(v);
}
function fsScalarText(v: unknown): string {
  if (typeof v === 'boolean') return v ? '是' : '否';
  // B5606：数字统一走 fmtNum（坐标 ≤5 位小数，与面板 toFixed(5) 对齐）
  if (typeof v === 'number') return fmtNum(v);
  return String(v);
}
/** 风水兜底：键名中文、布尔是/否；嵌套数组只列前 maxItems */
function fsSummarize(node: unknown, maxItems = EXPORT_FULL_CAP): string {
  if (node === null || node === undefined) return '';
  if (typeof node === 'string') return node.trim() ? para(node) : '';
  if (typeof node === 'number' || typeof node === 'boolean') return para(fsScalarText(node));
  if (Array.isArray(node)) {
    const items = node.slice(0, maxItems).map((i) => {
      if (i === null || i === undefined) return '';
      if (typeof i !== 'object') return fsScalarText(i);
      const pairs: string[] = [];
      for (const [k, v] of Object.entries(i as Record<string, unknown>)) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') pairs.push(`${fsKeyLabel(k)}：${fsScalarText(v)}`);
        if (pairs.length >= maxItems) break;
      }
      return pairs.join('，');
    }).filter(Boolean);
    return items.length ? ul(items) + (node.length > maxItems ? `<div class="note-line">共 ${node.length} 项，列前 ${maxItems}</div>` : '') : '';
  }
  if (typeof node === 'object') {
    const rows: Array<[string, string]> = [];
    for (const [k, v] of Object.entries(node as Record<string, unknown>).slice(0, maxItems)) {
      if (v === null || v === undefined) continue;
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') rows.push([fsKeyLabel(k), fsScalarText(v)]);
    }
    // B5596：对象里的**数组/嵌套对象**不再整段丢（旧实现只收标量）
    for (const [k, v] of Object.entries(node as Record<string, unknown>).slice(0, maxItems)) {
      if (v === null || v === undefined || typeof v !== 'object') continue;
      if (Array.isArray(v)) {
        const items = v.slice(0, maxItems).map((it) => {
          if (it === null || it === undefined) return '';
          if (typeof it !== 'object') return fsScalarText(it);
          return Object.entries(it as Record<string, unknown>)
            .filter(([, x]) => x !== null && x !== undefined && ['string', 'number', 'boolean'].includes(typeof x))
            .slice(0, maxItems)
            .map(([ik, iv]) => `${fsKeyLabel(ik)}：${fsScalarText(iv)}`)
            .join('，');
        }).filter(Boolean);
        if (items.length) rows.push([fsKeyLabel(k), items.join('；') + (v.length > maxItems ? ` …（共 ${v.length} 项，列前 ${maxItems}）` : '')]);
      } else {
        const pr = Object.entries(v as Record<string, unknown>)
          .filter(([, x]) => x !== null && x !== undefined && ['string', 'number', 'boolean'].includes(typeof x))
          .slice(0, maxItems)
          .map(([ik, iv]) => `${fsKeyLabel(ik)}：${fsScalarText(iv)}`);
        if (pr.length) rows.push([fsKeyLabel(k), pr.join('，')]);
      }
    }
    return rows.length ? kvTable(rows) : '';
  }
  return '';
}

function fsSectionContent(keys: string[], label: string): FengshuiBuilder {
  return (ctx) => {
    if (!ctx.data) return missing(label);
    const parts: string[] = [];
    for (const key of keys) {
      const node = fsPick(ctx.data, key);
      if (node === undefined || node === null) continue;
      const html = fsSummarize(node);   // B5332：风水字段名先过中文标签，布尔写是/否
      if (html) parts.push(html);
    }
    return parts.join('');
  };
}

function fsSection(keys: string[], label: string): FengshuiBuilder {
  return (ctx) => fsSectionContent(keys, label)(ctx)
    || para(`${label}：分析结果未结构化存储该段；交互详情见面板（导出件不含实时渲染）。`);
}


/** B5321：取某一派（school key）的 details（阳宅各派明细都在 results[i].details） */
function schoolDetails(data: unknown, school: string): Record<string, any> | null {
  const results = (data as { results?: Array<{ school?: string; details?: Record<string, any> }> } | null | undefined)?.results ?? [];
  return (results.find((r) => r.school === school)?.details ?? null) as Record<string, any> | null;
}

const yangBuilders: Record<string, FengshuiBuilder> = {
  cover: (ctx) => {
    const d = ctx.data as { input?: Record<string, unknown>; overallScore?: number } | null | undefined;
    const input = d?.input ?? {};
    return para('本报告基于阳宅风水多算法体系（八宅·玄空飞星·外环境形煞·气场模拟）生成。')
      + kvTable([
        ['坐向', `${String(input.sitting ?? '—')} / ${String(input.facing ?? '—')}`],
        ['城市', input.city != null ? String(input.city) : undefined],
        ['楼层', input.floor != null ? String(input.floor) : undefined],
        ['建/入住年', input.buildYear != null ? `${input.buildYear} / ${input.moveInYear ?? '—'}` : undefined],
        ['综合分', d?.overallScore],
      ]);
  },
  floorplan: (ctx) => {
    const input = (ctx.data as { input?: Record<string, unknown> } | null | undefined)?.input ?? {};
    return kvTable([
      ['坐', input.sitting != null ? String(input.sitting) : undefined],
      ['向', input.facing != null ? String(input.facing) : undefined],
      ['楼层', input.floor != null ? String(input.floor) : undefined],
    ]) + para('户型识别结果由户型编辑面板产出；导出件不含实时识别图（如需请用「户型图截图」附入）。');
  },
  luopan: (ctx) => {
    const input = (ctx.data as { input?: Record<string, unknown> } | null | undefined)?.input ?? {};
    const body = kvTable([
      ['坐山', input.sitting != null ? String(input.sitting) : undefined],
      ['朝向', input.facing != null ? String(input.facing) : undefined],
      ['城市', input.city != null ? String(input.city) : undefined],
    ]) + fsSectionContent(['sittingFacing', 'facingMountain', 'sittingMountain'], '罗盘立向')(ctx);
    /**
     * B5581 —— 阳宅报告没有 `input`（旧缓存/半截报告）时，`kvTable` 把三行全过滤 +
     * 立向正文为空 ⇒ **整章 0 字**（标题下有纸无字）。缺数据要写清楚，不能留白。
     */
    return body || missing('罗盘立向');
  },
  bazhai: (ctx) => {
    const jf = schoolDetails(ctx.data, 'jiuxingfeipo');
    const dy = schoolDetails(ctx.data, 'dayuanyuan');
    const xk = schoolDetails(ctx.data, 'xuankongdagua');
    const jx = schoolDetails(ctx.data, 'jiangxuankong');
    if (!jf && !dy && !xk && !jx) return fsSection(['bazhai', 'flyingStar', 'jiugong', 'stars'], '八宅九宫飞星')(ctx);
    const kv = kvTable([
      ['元运', dy?.currentPeriod != null ? `${dy.currentPeriod} 运（${dy.yuan ?? ''}）` : undefined],
      ['年飞星', jf?.yearStar != null ? `${jf.yearStar} ${jf.yearStarName ?? ''}` : undefined],
      ['坐/向宫', jf?.sittingPalace != null ? `${jf.sittingPalace} / ${jf.facingPalace ?? '—'}` : undefined],
      ['坐/向星', jf?.sittingStar != null ? `${jf.sittingStar} / ${jf.facingStar ?? '—'}` : undefined],
      ['大卦', xk?.sittingHex?.name ? `${xk.sittingHex.name} / ${xk.facingHex?.name ?? '—'}` : undefined],
      ['蒋氏玄空', jx?.yiGuaChunQing?.detail],
      ['城门', Array.isArray(jx?.chengMen) ? jx.chengMen.join('；') : undefined],
    ]);
    const rows = (jf?.palaceDetails ?? []).map((p: any) => [
      String(p.palace ?? '—'), String(p.star ?? '—'), String(p.starName ?? '—'),
      String(p.element ?? '—'), p.auspicious ? '吉' : '凶',
    ]);
    const grid = rows.length ? dataTable(['宫位', '飞星', '星名', '五行', '吉凶'], rows) : '';
    return kv + grid;
  },
  qifield: (ctx) => fsSectionContent(['qiField', 'qiSummary', 'simulation'], '气场模拟')(ctx)
    || para('气场模拟为面板实时流体计算；本导出件不含实时渲染。请在「住宅/门店布局」面板查看热力图。'),
  windlight: (ctx) => fsSectionContent(['windField', 'lightField', 'energy'], '风光能量场')(ctx)
    || para('风场/光场为面板实时模拟；本导出件不含实时渲染。请在「住宅布局」面板查看风场流线与采光分布。'),
  env: (ctx) => {
    const input = (ctx.data as { input?: Record<string, unknown> } | null | undefined)?.input ?? {};
    return kvTable([
      ['城市', input.city != null ? String(input.city) : undefined],
      ['纬度', input.latitude != null ? String(input.latitude) : undefined],
      ['经度', input.longitude != null ? String(input.longitude) : undefined],
    ]) + (fsSectionContent(['envFeatures', 'environment', 'surroundings'], '外环境标注')(ctx)
      || para('外环境标注需在「门店/住宅布局」面板完成检测；本报告不含实时 OSM 渲染。'));
  },
  sha: (ctx) => {
    const data = ctx.data as { results?: Array<{ school?: string; details?: { fourSymbols?: { scores?: Record<string, unknown> } } }> } | null | undefined;
    const xingfa = (data?.results ?? []).find((r) => r.school === 'xingfa');
    const fs4 = xingfa?.details?.fourSymbols?.scores;
    const four = fs4 && typeof fs4 === 'object'
      ? dataTable(['四兽', '得分'], Object.entries(fs4).map(([k, v]) => [k, String(v)]))
      : '';
    const inner = fsSectionContent(['shaList', 'sha', 'shaDetection'], '煞气检测')(ctx)
      || para('外部形煞检测需在「门店/住宅布局」面板完成；本报告含四兽得分与家人冲煞提示。');
    return four + familyFitHtml(ctx.data) + inner;
  },
  roomDetail: (ctx) => {
    const jf = schoolDetails(ctx.data, 'jiuxingfeipo');
    const rows = (jf?.palaceDetails ?? []).map((p: any) => [
      String(p.palace ?? '—'), String(p.starName ?? p.star ?? '—'), p.auspicious ? '吉' : '凶',
    ]);
    const combos = (jf?.combos ?? []).map((c: any) =>
      `<b style="color:${Number(c.severity) >= 2 ? '#b91c1c' : '#b45309'};">${esc(String(c.combo ?? '组合'))}</b>：${esc(String(c.desc ?? ''))}（${esc(String(c.palace ?? ''))}）`
    );
    const inner = fsSectionContent(['roomAnalysis', 'roomDetails', 'rooms'], '逐房间详批')(ctx);
    if (!rows.length && !combos.length && !inner) {
      return para('逐房间详批需在「住宅/门店布局」面板完成户型识别后生成；本报告不含实时房间划分。');
    }
    return kvTable([['说明', '本段按九宫飞星宫位给出吉凶（房间级需面板户型识别）']])
      + (rows.length ? dataTable(['宫位', '飞星', '吉凶'], rows) : '')
      + (combos.length ? '<h4>飞星组合</h4>' + combos.map((x: string) => `<p>${x}</p>`).join('') : '')
      + inner;
  },
  remedy: (ctx) => {
    const data = ctx.data as { results?: Array<{ schoolName?: string; school?: string; recommendations?: Array<string | { description?: string; summary?: string; text?: string }> }> } | null | undefined;
    const items: string[] = [];
    for (const r of data?.results ?? []) {
      for (const rec of r.recommendations ?? []) {
        const t = typeof rec === 'string' ? rec : (rec?.description || rec?.summary || rec?.text);
        if (t && !items.includes(t)) items.push(t);
      }
    }
    const { list: itemList, note: itemNote } = takeWithNote(items, EXPORT_FULL_CAP);
    const list = itemList.length ? ul(itemList) : '';
    const inner = fsSectionContent(['remedies', 'suggestions', 'adjustments'], '化解建议')(ctx);
    return (list ? para(`各派处置建议（去重）${itemNote}：`) + list : '')
      + (inner || (list ? '' : para('化解建议以各派结论为准（见「流派定向判定」章）。')));
  },
  // B834：流派定向判定段（向法判定/四兽得分，与 SchoolsDetailSection/B812 同源）
  schools: (ctx) => {
    const data = ctx.data as { results?: Array<{ school?: string; schoolName?: string; score?: number; details?: Record<string, unknown> }> } | null | undefined;
    const results = data?.results ?? [];
    if (!results.length) return missing('流派判定');
    const lines: string[] = [];
    for (const r of results) {
      const notes = (r.details as any)?.facingResult?.notes as string | undefined;
      if (r.school === 'yanggong' && notes) {
        lines.push(`<b style="color:#b45309;">${esc(r.schoolName ?? '杨公')} · 向法判定：</b>${esc(String(notes))}`);
      }
      const fs4 = (r.details as any)?.fourSymbols?.scores as Record<string, unknown> | undefined;
      if (r.school === 'xingfa' && fs4 && typeof fs4 === 'object') {
        const items = Object.entries(fs4).map(([k, v]) => `${k} ${v}`).join('、');
        if (items) lines.push(`<b style="color:#b45309;">${esc(r.schoolName ?? '形法')} · 四兽得分：</b>${esc(items)}`);
      }
    }
    /**
     * B5319 —— 阳宅各派 `details` 是引擎真实产出（门/主/灶、游年、四兽…），
     * 但此前只有 yanggong/xingfa 两行特判，其余派系整段不出现。
     * 这里逐派列出「派名·分数 / 关键字段 / 建议」，避免报告只剩两行。
     */
    const schoolBlocks = results.map((r) => {
      const detailHtml = summarizeUnknown(r.details);   // B5596：全量（不再只 12 项）
      const recs = ((r as { recommendations?: Array<{ description?: string; summary?: string; text?: string }> }).recommendations ?? [])
        .map((x) => x?.description || x?.summary || x?.text || '')
        .filter(Boolean);
      return `<h4>${esc(r.schoolName ?? r.school ?? '门派')} · ${r.score != null ? `${r.score} 分` : '未评分'}</h4>`
        + (detailHtml || para('该派无结构化明细（以面板为准）。'))
        + (recs.length ? ul(recs) : '');   // B5596：建议全量
    }).join('');
    const overall = (ctx.data as { overallScore?: number } | null | undefined)?.overallScore;
    /**
     * B5675（用户裁定·五维分离）—— **报告模式/打印**也要输出五项，与面板、PDF 同源。
     * 只读 `schoolDimensions`；强度注明"距中性距离，不是概率"。
     */
    const dims = (ctx.data as { schoolDimensions?: Array<{
      schoolName?: string; school?: string; direction?: string; strength?: number;
      dataCompleteness?: string; sourceLevel?: string; conflictWith?: string[];
    }> }).schoolDimensions;
    const dirText = (d?: string) => d === 'auspicious' ? '吉' : d === 'inauspicious' ? '凶' : d === 'mixed' ? '吉凶并见' : '未判定';
    const dataText = (d?: string) => d === 'complete' ? '完整' : d === 'partial' ? '部分' : '缺';
    const srcText = (d?: string) => d === 'verified_original' ? '原文校验' : d === 'paraphrased' ? '转述' : d === 'inferred' ? '推断' : d === 'modern_composition' ? '现代' : d === 'systematic_extrapolation' ? '外推' : '未知';
    const dimHtml = Array.isArray(dims) && dims.length
      ? '<h4>流派五维（方向/强度/完整度/来源/冲突）</h4>'
        + dataTable(['流派', '方向', '强度', '数据', '来源', '冲突'], dims.map((d) => [
          String(d.schoolName || d.school || ''),
          dirText(d.direction),
          Number.isFinite(d.strength) ? String(d.strength) : '—',
          dataText(d.dataCompleteness),
          srcText(d.sourceLevel),
          (d.conflictWith ?? []).join('、') || '—',
        ]))
        + para('强度 = 距中性 50 的距离（0–100），不是概率；权重 0 的流派不参与综合分。')
      : '';
    return (overall != null ? kvTable([['各派综合分', overall]]) : '')
      + coreSummaryHtml(ctx.data)
      + dimHtml
      + (lines.length ? lines.map(l => `<p>${l}</p>`).join('') : '')
      + schoolBlocks
      + familyFitHtml(ctx.data);   // B4522：阳宅报告模式也写家庭成员冲煞（advisory）
  },
};

/**
 * B4522 —— 家庭成员冲煞（advisory）的统一渲染片段（阴宅/阳宅报告模式共用）。
 * 读报告顶层 `familyFit`（B4505/B4506），**只搬运不重算**，并明写"不改评分"。
 */
/**
 * B4527 —— 报告模式也要写候选穴的**分数构成**（面板 B4517 已有、PDF 早有；报告模式缺 ⇒ 三面不一致）。
 * 读 `results[0].details.bestPoints[i].scoreExplanation`（B4518 已与记录分对账），不重算。
 */
/**
 * B4536 —— 阳宅「宅盘速览」（坐向/宅卦/命卦/河洛卦线）报告模式 + PDF 都要有。
 *
 * 面板 B3856 就有（`buildYangCoreSummary` 纯选择器，值来自已算好的 `details`），
 * 但导出里没有 —— 而这四项恰是用户打开阳宅报告最想先看到的决策级信息。
 */
/**
 * B4555 —— 「外煞与格局」（`shaDetected` / `pitfalls` / `veto`）报告模式与 PDF 都要有。
 *
 * 现场：面板 B933/V4b 早就显示（⛔ 硬否决 + ⚠ 外煞明细 + 格局破败 pitfalls），
 * 但**导出与 PDF 一条都没有** —— 用户把报告导出去，看不到"为什么这个穴只有 40 分"。
 */
function shaPitfallsHtml(data: unknown): string {
  const pts = ((data as { results?: Array<{ details?: { bestPoints?: Array<{ shaDetected?: Array<{ type?: string; name?: string; severity?: string; distance?: number }>; pitfalls?: string[]; veto?: { vetoed?: boolean; reasons?: string[]; details?: Array<{ reason?: string; detail?: string }> } }> } }> })?.results?.[0]?.details?.bestPoints) ?? [];
  const rows: string[][] = [];
  pts.slice(0, 5).forEach((p, i) => {   // trunc-ok: 只展开前 5 个候选穴（与 PDF/面板同口径）
    for (const s of p.shaDetected ?? []) {
      /**
       * B5393 —— `shaDetected` 不全是「外煞」：`type: 'xiangbuhe'` 是「向不合龙」
       * （理气/格局条件），旧表与路反弓/直冲一样标「外煞」。
       */
      const category = classifyShaDetected(s);
      rows.push([`#${i + 1}`, s.name ?? '—', s.severity === 'high' ? '重' : s.severity === 'medium' ? '中' : '轻', typeof s.distance === 'number' ? `${Math.round(s.distance)}m` : '—', category]);
    }
    for (const t of p.pitfalls ?? []) rows.push([`#${i + 1}`, t, '—', '—', classifyPitfall(t)]);
    if (p.veto?.vetoed) {
      for (const v of p.veto.details ?? []) {
        rows.push([`#${i + 1}`, v.reason ?? '硬否决', '重', '—', String(v.detail ?? '').slice(0, 60)]);
      }
      if (!(p.veto.details ?? []).length) rows.push([`#${i + 1}`, (p.veto.reasons ?? []).join('、') || '硬否决', '重', '—', '（无逐项依据）']);
    }
  });
  if (!rows.length) return '';
  // B5596：导出全量（用户要求"所有内容都要导出"）；病态超长才用安全上限并如实标注
  const shown = rows.slice(0, EXPORT_FULL_CAP);
  const note = rows.length > shown.length ? `（共 ${rows.length} 条，列前 ${shown.length}）` : `（共 ${rows.length} 条）`;
  return `<h4 class="section-subtitle">外煞与格局${note}</h4>`
    + dataTable(['穴位', '名称/原因', '严重度', '距离', '类别'], shown);
}

function coreSummaryHtml(data: unknown): string {
  const d = data as { input?: { sitting?: string; facing?: string; sittingDegree?: number | string | null }; results?: Array<{ school?: string; details?: Record<string, unknown> | null }> } | undefined;
  if (!d?.results) return '';
  const items = buildYangCoreSummary({
    sitting: d.input?.sitting,
    facing: d.input?.facing,
    degree: d.input?.sittingDegree ?? null,
    results: d.results as never,
  });
  if (!items.length) return '';
  return '<h4 class="section-subtitle">宅盘速览</h4>' + dataTable(['项目', '内容'], items.map((i) => [i.label, i.value]));
}

function scoreExplanationHtml(data: unknown): string {
  const pts = ((data as { results?: Array<{ details?: { bestPoints?: Array<{ score?: number; scoreExplanation?: { weightedBase: number; adjustments?: Array<{ kind: string; points: number }>; floor?: { from: number; to: number; reason?: string }; final: number } }> } }> })?.results?.[0]?.details?.bestPoints) ?? [];
  const rows = pts.slice(0, 5).map((p, i) => {   // trunc-ok: 分数构成只列前 5 个候选穴（与 PDF 同口径）
    const e = p.scoreExplanation;
    if (!e) return null;
    // B5629：`points !== 0` 挡不住浮点残差（1.55e-15 会被印成 `+1.552713678800501e-15`）；
    // 与面板共用 `formatAdjustments`（|x|<0.05 丢、其余 0.1 取整带符号）。
    const adj = formatAdjustments(e.adjustments).map((a) => `${a.kind}${a.text}`).join('、');
    const floor = e.floor ? ` → 硬否决降档至 ${e.floor.to}（${e.floor.from}${e.floor.reason ? `；${e.floor.reason}` : ''}）` : '';
    return [`#${i + 1}`, String(Math.round(e.weightedBase)), adj || '—', floor || '—', String(e.final), String(p.score ?? '—')];
  }).filter(Boolean) as string[][];
  if (!rows.length) return '';
  return '<h4 class="section-subtitle">候选穴分数构成</h4>'
    + dataTable(['穴位', '基础加权', '逐项调整', '硬否决降档', '构成终值', '记录分'], rows);
}

function familyFitHtml(data: unknown): string {
  const ff = (data as { familyFit?: {
    level?: string; note?: string;
    hits?: Array<{ label?: string; type?: string; detail?: string }>;
    /** B4617：资料不全、未参与判定的成员（B4579/B4580 新增；导出侧此前没搬） */
    unresolved?: Array<{ label?: string; reason?: string }>;
  } } | undefined)?.familyFit;
  if (!ff) return '';
  const levelText = ff.level === 'avoid' ? '建议另择' : ff.level === 'caution' ? '宜斟酌' : ff.level === 'unjudged' ? '未判定' : '无冲煞';
  const rows = (ff.hits ?? []).map((h) => `<tr><td>${escapeHtml(h.label ?? '—')}</td><td>${escapeHtml(h.type ?? '—')}</td><td>${escapeHtml(h.detail ?? '')}</td></tr>`).join('');
  const unresolved = ff.unresolved ?? [];
  const unresolvedNote = unresolved.length
    ? `<p>⚠ 另有 ${unresolved.length} 人资料不全未参与判定：${unresolved.map((u) => `${escapeHtml(u.label ?? '家人')}（${escapeHtml(u.reason ?? '资料不全')}）`).join('；')}</p>`
    : '';
  return `<h4 class="section-subtitle">家庭成员冲煞（仅提示，不改评分）</h4>`
    + `<p>${escapeHtml(levelText)}：${escapeHtml(ff.note ?? '')}</p>`
    + unresolvedNote
    + (rows ? `<table class="data-table"><thead><tr><th>成员</th><th>类型</th><th>说明</th></tr></thead><tbody>${rows}</tbody></table>` : '');
}

/**
 * B5010 —— **"数据可信度/降级说明"要进报告模式**（面板与 PDF 早就有，报告模式漏了）。
 *
 * 为什么现在必须补：B5005/B5006 之后这段提示**带着可执行动作**
 * （"缩到跨度 ≤7km（即半径 ≤3km）再算一次穴场"）。只在面板有 ⇒ 用户导出的报告里看不到该怎么补救。
 * 口径与 PDF 一致：causes ≤5、actions ≤3、去掉 markdown 粗体（`**`）。
 */
function veinDegradationHtml(data: unknown): string {
  const vd = ((data as { results?: Array<{ details?: { veinDegradation?: {
    level?: string; causes?: string[]; actions?: string[]; realVeinCount?: number; syntheticOnly?: boolean;
  } } }> })?.results?.[0]?.details?.veinDegradation);
  if (!vd) return '';
  const lv = String(vd.level ?? '');
  if (lv === 'ok') return '';
  const lvText = lv === 'degraded' ? '降级（数据精度不足）' : lv === 'fallback' ? '兜底（仅参考脉）' : '未标注';
  const strip = (x: string) => escapeHtml(String(x ?? '')).replace(/[*]{2}/g, '');
  /**
   * B5597 —— **全量**：`veinDegradation` 的 causes/actions 也是"导出内容"，
   * 与 PDF 链一起改成 `EXPORT_FULL_CAP`（B5030 的 5 条上限只适用于面板/摘要场景）。
   */
  const causes = (vd.causes ?? []).slice(0, EXPORT_FULL_CAP).map((c) => `<li>${strip(c)}</li>`).join('');
  const actionsAll = vd.actions ?? [];
  const actions = actionsAll.slice(0, EXPORT_FULL_CAP).map((a) => `<li>${strip(a)}</li>`).join('');
  const moreNote = actionsAll.length > EXPORT_FULL_CAP
    ? `<p>（处置建议共 ${actionsAll.length} 条，列前 ${EXPORT_FULL_CAP} 条）</p>` : '';
  return '<h4 class="section-subtitle">数据可信度（寻龙精度降级）</h4>'
    + `<p>龙脉数据：<strong>${escapeHtml(lvText)}</strong>；真实龙脉 ${Number(vd.realVeinCount ?? 0)} 条`
    + `${vd.syntheticOnly ? '；仅存合成参考脉（不判定主龙）' : ''}</p>`
    + (causes ? `<ul>${causes}</ul>` : '')
    + (actions ? `<p>处置建议：</p><ul>${actions}</ul>${moreNote}` : '');
}

/**
 * B5383 —— **候选穴位不是一张键值表**：`fsSection(['bestPoints'])` 只取每点前 4 个标量，
 * 纸上会变成「评分：73，原始加权分：73，卦位：艮，备注：…，facing：315」——
 * 既漏掉坐向/候选总数，又把 `facing` 字段名直出（B5331/B5332 同族，xueScore 章此前漏修）。
 * 这里按穴位字段列表渲染，并写清总数/截断。
 */
function yinXuePointsHtml(data: unknown): string {
  const raw = fsPick(data, 'bestPoints');
  if (!Array.isArray(raw) || raw.length === 0) return '';
  const totalRaw = Number(fsPick(data, 'candidateCount'));
  const total = Number.isFinite(totalRaw) && totalRaw > 0 ? totalRaw : raw.length;
  const rows = raw.slice(0, EXPORT_FULL_CAP).map((p, i) => {   // B5596：全量候选穴
    const score = pickStr(p, 'score');
    // B5391：真报告 2–5 号点没有 rawWeightedScore，但 scoreExplanation.weightedBase 有值
    const weighted = pickStr(p, 'rawWeightedScore') || pickStr(p, 'scoreExplanation', 'weightedBase');
    const facingNum = Number(pick(p, 'facing'));
    return [
      `#${i + 1}`,
      score || '—',
      weighted && weighted !== score ? weighted : '—',
      pickStr(p, 'guaPosition') || '—',
      Number.isFinite(facingNum) ? `${Math.round(facingNum)}°` : '—',
      pickStr(p, 'sittingFacing') || (pickStr(p, 'sitting') && pickStr(p, 'facingMountainName')
        ? `坐${pickStr(p, 'sitting')}向${pickStr(p, 'facingMountainName')}` : '—'),
      pickStr(p, 'notes') || '—',
    ];
  });
  /**
   * B5596 —— 两种"数量不一致"要分开写：
   *  - `raw.length < total`：引擎报的候选总数比"有评分明细的点"多（缺的不是我们截的）⇒ 写"其中 M 个有评分明细"；
   *  - `rows.length < raw.length`：超过安全上限才叫"列前"。
   */
  const more = raw.length < total
    ? `，其中 ${rows.length} 个有评分明细`
    : (rows.length < raw.length ? `，列前 ${rows.length}` : '');
  /**
   * B5407 —— `bestPoints[].fenjinAdvisory`（兼向分金，仅语证不计分）此前只在面板，
   * 导出候选表完全没消费；真报告 #2「巽山兼辰：财退损丁…」在纸上不可见。
   */
  const fen = raw.slice(0, EXPORT_FULL_CAP).map((p, i) => ({ i, p })).filter(({ p }) => pickStr(p, 'fenjinAdvisory', 'tag'));
  const fenHtml = fen.length
    ? `<h4>兼向分金（仅语证，不计分）</h4>` + ul(fen.map(({ i, p }) => {
      const tag = pickStr(p, 'fenjinAdvisory', 'tag');
      const text = pickStr(p, 'fenjinAdvisory', 'text');
      const source = pickStr(p, 'fenjinAdvisory', 'source');
      const pid = pickStr(p, 'fenjinAdvisory', 'passageId');
      const sf = pickStr(p, 'sittingFacing');
      const body = text.startsWith(tag) ? text : `${tag}：${text}`;
      return `#${i + 1}${sf ? `（${sf}）` : ''} ${body}${source || pid ? `（${[source, pid].filter(Boolean).join('·')}）` : ''}`;
    }))
    : '';
  return `<h4>候选穴位（共 ${total} 个${more}）</h4>`
    + dataTable(['序', '评分', '加权(调整后)', '卦位', '朝向', '坐向', '要点'], rows)
    + fenHtml;
}

/**
 * B5392 —— **导出漏掉 `waterExtended` / `extendedSands`**：
 * 面板与快速打印有「五大水局 / 天门地户 / 城墙水 / 砂法」，导出面板的
 * 「龙砂水穴向五评」只有五评总分与评分依据，整块砂水深化内容缺失。
 * 这里只搬运引擎既有字段（tone/verdict/evidence），不新造判据。
 */
function yinWaterSandsHtml(data: unknown): string {
  const w = fsPick(data, 'waterExtended') as {
    waterJu?: { ju?: string; tone?: string; verdict?: string; evidence?: string; confidence?: number; tianxin?: boolean } | null;
    tianmenDihu?: { tianmenOpenness?: number; dihuClosure?: number; tianmenOpen?: boolean; dihuClosed?: boolean; description?: string } | null;
    jiuqu?: { description?: string } | null;
    xiaxuHejin?: { description?: string } | null;
    cityForms?: Array<{ result?: { form?: string; tone?: string; bendCount?: number; avgTurnAngle?: number; description?: string; confidence?: number } }>;
  } | undefined;
  const sands = (fsPick(data, 'extendedSands') as { sands?: Array<{ name?: string; direction?: string; distance?: number; relativeHeight?: number; tone?: string; confidence?: number; description?: string }> } | undefined)?.sands ?? [];
  if (!w && !sands.length) return '';
  const tone = (t?: string) => t === 'auspicious' ? '吉' : t === 'inauspicious' ? '凶' : t === 'warning' ? '提示' : '中';
  const parts: string[] = [];
  if (w?.waterJu?.ju) {
    parts.push('<h4>五大水局</h4>' + kvTable([
      ['水局', w.waterJu.ju],
      ['吉凶', tone(w.waterJu.tone)],
      ['裁断', w.waterJu.verdict ?? '—'],
      ['依据', w.waterJu.evidence ?? '—'],
      ['置信', w.waterJu.confidence != null ? `${Math.round(Number(w.waterJu.confidence) * 100)}%` : '—'],
      ['天心', w.waterJu.tianxin ? '是（面状水体在朝向 ±45° 前扇区）' : '否'],
    ]));
  }
  if (w?.tianmenDihu) {
    parts.push('<h4>天门地户</h4>' + kvTable([
      ['天门开阔度', w.tianmenDihu.tianmenOpenness != null ? `${w.tianmenDihu.tianmenOpenness}` : '—'],
      ['地户关闭度', w.tianmenDihu.dihuClosure != null ? `${w.tianmenDihu.dihuClosure}` : '—'],
      ['判读', w.tianmenDihu.description ?? '—'],
    ]));
  }
  if (w?.jiuqu?.description) parts.push('<h4>九曲水</h4>' + para(w.jiuqu.description));
  if (w?.xiaxuHejin?.description) parts.push('<h4>峡序合襟</h4>' + para(w.xiaxuHejin.description));
  const cities = (w?.cityForms ?? []).filter((c) => c?.result?.form);
  if (cities.length) {
    const rows = cities.slice(0, 10).map((c, i) => [
      `#${i + 1}`, c.result?.form ?? '—', tone(c.result?.tone),
      c.result?.bendCount != null ? String(c.result.bendCount) : '—',
      c.result?.avgTurnAngle != null ? `${Math.round(Number(c.result.avgTurnAngle))}°` : '—',
      c.result?.confidence != null && Number.isFinite(Number(c.result?.confidence)) ? `${Math.round(Number(c.result?.confidence) * 100)}%` : '—',
      c.result?.description ?? '—',
    ]);
    parts.push(`<h4>城墙水形态（共 ${cities.length} 条${cities.length > rows.length ? `，列前 ${rows.length}` : ''}）</h4>`
      + dataTable(['序', '水形', '吉凶', '弯曲数', '平均转角', '置信', '说明'], rows));
  }
  if (sands.length) {
    const shown = sands.slice(0, 10);
    const rows = shown.map((x) => [
      x.name ?? '—', x.direction ?? '—',
      x.distance != null ? `${Math.round(Number(x.distance))}m` : '—',
      x.relativeHeight != null ? `${Number(x.relativeHeight) > 0 ? '+' : ''}${x.relativeHeight}m` : '—',
      tone(x.tone),
      x.confidence != null && Number.isFinite(Number(x.confidence)) ? `${Math.round(Number(x.confidence) * 100)}%` : '—',
      x.description ?? '—',
    ]);
    parts.push(`<h4>砂法（共 ${sands.length} 条${sands.length > shown.length ? `，列前 ${shown.length}` : ''}）</h4>`
      + dataTable(['砂名', '方位', '距穴', '高差', '吉凶', '置信', '依据'], rows));
  }
  return parts.join('');
}

/**
 * B5408 —— **龙法深化只活在面板**：`dragonClassification`（入首/九势/开帐/过峡/剥换/缠护）
 * 与 `dragonAuthenticity`（龙真伪）在面板有卡，导出「五评」章此前只有分数与砂水。
 * 这里只搬运引擎既有字段，confidence 0–1 → 百分比，note 为空则不出空行。
 */
function yinDragonDeepeningHtml(data: unknown): string {
  const dc = fsPick(data, 'dragonClassification') as {
    rushou?: { type?: string; confidence?: number; evidence?: string; approachMountain?: string; approachBearing?: number } | null;
    nineShi?: { type?: string; confidence?: number; evidence?: string } | null;
    kaizhangSummary?: { note?: string } | null;
    gorgeSummary?: { note?: string } | null;
    bohuanSummary?: { note?: string } | null;
    chanhuSummary?: { note?: string } | null;
  } | undefined;
  const da = fsPick(data, 'dragonAuthenticity') as { verdict?: string; confidence?: number; evidence?: string } | undefined;
  if (!dc && !da) return '';
  /**
   * B5431 —— 历史报告/缓存里 `dragonAuthenticity.evidence` 可能仍是条文调整前的
   * 「最优 57 分」，而当前候选表是 73（B5402 只修了新算）。显示层以当前 bestPoints 为准
   * 重写 evidence 里的「最优 N 分」，避免旧报告导出自相矛盾。
   */
  const topScore = Number(pick(fsPick(data, 'bestPoints'), 0, 'score'));
  const authEvidence = da?.evidence && Number.isFinite(topScore)
    ? da.evidence.replace(/最优\s*\d+(?:\.\d+)?\s*分/, `最优 ${Math.round(topScore)} 分`)
    : da?.evidence;
  const rows: Array<[string, string]> = [];
  const pct = (v: unknown) => {
    if (v == null) return '';
    const n = Number(v);
    return Number.isFinite(n) ? `（${Math.round(n * 100)}%）` : '';
  };
  if (dc?.rushou?.type) {
    const pos = [dc.rushou.approachMountain, dc.rushou.approachBearing != null ? `${Math.round(dc.rushou.approachBearing)}°` : ''].filter(Boolean).join(' ');
    rows.push(['入首', `${dc.rushou.type}${pct(dc.rushou.confidence)}${pos ? ` · ${pos}` : ''}${dc.rushou.evidence ? `；${dc.rushou.evidence}` : ''}`]);
  }
  if (dc?.nineShi?.type) rows.push(['龙势', `${dc.nineShi.type}${pct(dc.nineShi.confidence)}${dc.nineShi.evidence ? `；${dc.nineShi.evidence}` : ''}`]);
  for (const [key, label] of [['kaizhangSummary', '开帐'], ['gorgeSummary', '过峡束气'], ['bohuanSummary', '剥换'], ['chanhuSummary', '缠护']] as const) {
    const note = dc?.[key]?.note;
    if (note) {
      // 引擎 note 常以标签开头（「缠护 0 重…」）；表格已有标签列，避免出现「缠护 缠护」
      const clean = note.startsWith(label) ? note.slice(label.length).replace(/^[：:\s]+/, '') : note;
      rows.push([label, clean || note]);
    }
  }
  if (da?.verdict) rows.push(['龙真伪', `${da.verdict}${pct(da.confidence)}${authEvidence ? `；${authEvidence}` : ''}`]);
  return rows.length ? '<h4>龙法深化</h4>' + kvTable(rows) : '';
}

/**
 * B5424 —— `details.wuxingValidation`（主穴五行/三元龙校验）此前零读者：
 * 结果只藏在 `notes` 的一句话里，结构化字段（relation/scoreAdjustment/出卦）没上纸。
 * 这里输出主穴校验表；点级 `bestPoints[].wuxingValidation` 作为兜底。
 */
function yinWuxingValidationHtml(data: unknown): string {
  const top = fsPick(data, 'wuxingValidation') as Record<string, unknown> | undefined;
  const points = fsPick(data, 'bestPoints');
  const point = Array.isArray(points) ? (points[0] as Record<string, unknown> | undefined) : undefined;
  const v = top ?? (point?.wuxingValidation as Record<string, unknown> | undefined);
  if (!v) return '';
  const s = (k: string) => (v[k] == null ? '' : String(v[k]));
  const adj = Number(v.scoreAdjustment);
  return '<h4>主穴五行校验</h4>' + kvTable([
    ['坐山', s('sittingMountain')],
    ['朝向', s('facingMountain')],
    ['五行关系', s('relation')],
    ['坐山五行', s('sittingWuxing')],
    ['朝向五行', s('facingWuxing')],
    ['三元龙', s('sittingYuan') && s('facingYuan') ? `${s('sittingYuan')} / ${s('facingYuan')}` : ''],
    ['出卦', v.isChuGua === true ? '是' : v.isChuGua === false ? '否' : ''],
    ['评分调整', formatDelta(adj)],
    ['说明', s('notes')],
  ]);
}

const yinBuilders: Record<string, FengshuiBuilder> = {
  /**
   * B5410 —— 阴宅封面此前只有 49 字一句话：没有标题、坐标、半径、时间；
   * 与导出 PDF 的封面信息量不对等。这里补「报告标题 + 位置/半径/立向/生成时间」，
   * 全部来自报告已存字段，缺字段就不出行（不伪造时间）。
   */
  cover: (ctx) => {
    const input = pick(ctx.data, 'input') as { latitude?: number; longitude?: number; radiusKm?: number; searchRadiusKm?: number; facing?: number } | undefined;
    const radiusKm = input?.radiusKm ?? input?.searchRadiusKm;
    const ts = pickStr(ctx.data, 'timestamp');
    return '<h3>阴宅风水分析报告</h3>'
      + para('本报告基于阴宅风水寻龙点穴体系（DEM 地形·龙砂水穴向五评·古籍条文证据链）生成。')
      + kvTable([
        ['纬度', input?.latitude != null ? String(input.latitude) : undefined],
        ['经度', input?.longitude != null ? String(input.longitude) : undefined],
        ['分析半径', radiusKm != null ? `${radiusKm} km` : undefined],
        ['立向', input?.facing != null ? `${input.facing}°` : undefined],
        ['生成时间', ts ? formatDateTimeZh(ts) : undefined],
      ]);
  },
  satellite: (ctx) => {
    // 阴宅报告的区位在 input（lat/lng/radius）；没有 location/bbox 顶层键
    const input = pick(ctx.data, 'input') as { latitude?: number; longitude?: number; radiusKm?: number; searchRadiusKm?: number; facing?: number } | undefined;
    if (!input || typeof input.latitude !== 'number') return fsSection(['location', 'bbox', 'center'], '卫星区位')(ctx);
    /**
     * B5406 —— 面板请求字段是 `searchRadiusKm`（useYinAnalysis L559），
     * 旧导出只读 `radiusKm` ⇒ fresh 报告的「分析半径」整行消失。
     */
    const radiusKm = input.radiusKm ?? input.searchRadiusKm;
    return kvTable([
      ['纬度', input.latitude != null ? String(input.latitude) : undefined],
      ['经度', input.longitude != null ? String(input.longitude) : undefined],
      ['分析半径', radiusKm != null ? `${radiusKm} km` : undefined],
      ['立向', input.facing != null ? `${input.facing}°` : undefined],
    ]) + para('卫星影像与区位见下方截图（若已采集）。');
  },
  dem: (ctx) => {
    if (!ctx.data) return missing('DEM 地形');
    const type = fsPick(ctx.data, 'terrainType');
    const relief = fsPick(ctx.data, 'terrainRelief') as Record<string, unknown> | undefined;
    const dem = fsPick(ctx.data, 'dem') as Record<string, unknown> | undefined;
    const parts: string[] = [];
    if (type != null) parts.push(kvTable([['地形类型', FS_TERRAIN_LABEL[String(type)] ?? String(type)]]));
    if (relief) {
      const n = (k: string, unit = '') => {
        const v = Number(relief[k]);
        return Number.isFinite(v) ? `${Math.round(v * 10) / 10}${unit}` : '—';
      };
      parts.push('<h4>起伏统计</h4>' + dataTable(['最低', '中位', '最高', '稳健起伏', '标准差', '中心标准差', '采样数', '判读'], [[
        n('min', 'm'), n('p50', 'm'), n('max', 'm'), n('robustRelief', 'm'), n('stdDev'), n('centerStdDev'), n('samples'), FS_TERRAIN_LABEL[String(relief.verdict ?? '')] ?? String(relief.verdict ?? '—'),
      ]]));
    }
    if (dem) {
      const meta = (dem.metadata ?? {}) as Record<string, unknown>;
      parts.push('<h4>DEM 参数</h4>' + kvTable([
        ['尺寸', `${dem.width ?? '—'} × ${dem.height ?? '—'}`],
        ['分辨率', dem.resolution != null ? `${dem.resolution}m` : undefined],
        ['有效分辨率', dem.effectiveResolutionM != null ? `${dem.effectiveResolutionM}m` : undefined],
        ['来源', FS_SOURCE_LABEL[String(meta.source ?? '')] ?? (meta.source != null ? String(meta.source) : undefined)],
        ['合成数据', meta.synthetic ? '是（仅供演示）' : '否'],
        ['降级原因', meta.degradationReason != null ? String(meta.degradationReason).split('/api/analyze').join('前端分析入口').split('bbox').join('分析范围').split('DEM').join('高程数据').split('API').join('接口') : undefined],
      ]));
    }
    return parts.join('') || fsSection(['terrainType', 'terrainRelief', 'dem'], 'DEM 地形')(ctx);
  },
  scene3d: (ctx) => {
    if (!ctx.data) return missing('3D 场景');
    const terrainType = fsPick(ctx.data, 'terrainType');
    return para('三维地形快照需在「阴宅风水」面板挂载时采集；本导出件未含实时 3D 渲染。')
      + kvTable([
        ['地形类型', terrainType != null ? (FS_TERRAIN_LABEL[String(terrainType)] ?? String(terrainType)) : undefined],
        ['说明', '地形起伏/龙脉走向以「DEM 地形」「龙砂水穴向五评」「可视化图解」章为准；如需 3D 截图请从面板导出后附入。'],
      ]);
  },
  fiveEval: (ctx) => {
    if (!ctx.data) return missing('龙砂水穴向五评');
    const ss = fsPick(ctx.data, 'scoreSummary') as Record<string, unknown> | undefined;
    const parts: string[] = [];
    if (ss) {
      const rows = (['dragon', 'sand', 'water', 'xue', 'facing', 'total'] as const)
        .filter((k) => typeof ss[k] === 'string' || typeof ss[k] === 'number')
        .map((k) => {
          const label = FS_EVAL_LABEL[k];
          const val = normalizeScoreText(String(ss[k])).replace(new RegExp(`^${label}(?:评分)?`), '');
          return [label, val];
        });
      if (rows.length) parts.push('<h4>五评总分</h4>' + dataTable(['项', '结论'], rows));
      const basis: Array<[string, string]> = [];
      for (const [k, label] of [['curtainSpreadBasis', '明堂展开依据'], ['fortressCoverageDeg', '要塞覆盖角度'], ['gorgeBasis', '峡口依据']] as const) {
        const v = ss[k];
        if (v != null && String(v).trim()) basis.push([label, normalizeScoreText(String(v))]);
      }
      if (basis.length) parts.push('<h4>评分依据</h4>' + kvTable(basis));
    }
    return parts.join('') + yinDragonDeepeningHtml(ctx.data) + yinWaterSandsHtml(ctx.data)
      + fsSection(['dragonFeatures', 'fourSymbols', 'mingTang', 'veinStandard'], '龙砂水穴向五评')(ctx);
  },
  /**
   * B4522 —— 报告模式也要写「家庭成员冲煞」（B4504–B4508 只在面板显示，导出侧没有）。
   * `familyFit` 由引擎产出（advisory，**不参与评分**），这里只搬运并明写"不改评分"。
   */
  xueScore: (ctx) => (yinXuePointsHtml(ctx.data)
    || fsSection(['bestPoints', 'xueCandidates', 'candidates', 'xueScore'], '穴位评分')(ctx))
    + yinWuxingValidationHtml(ctx.data)
    + scoreExplanationHtml(ctx.data) + shaPitfallsHtml(ctx.data) + familyFitHtml(ctx.data)
    + veinDegradationHtml(ctx.data),
  /**
   * B5331 —— `fsSection` 对数组只做 `summarizeUnknown`，阴宅 140 条条文证据被印成
   * `passageId / passageText / source / chapter / dimension …` 的原始键；水系 20 条同理。
   * 两章都改成"按真实结构列表格"，并写清截断总数。
   */
  clauseEvidence: (ctx) => {
    const raw = fsPick(ctx.data, 'passageEvidence');
    if (!Array.isArray(raw) || raw.length === 0) {
      return fsSection(['passageEvidence', 'clauses', 'evidence', 'passages', 'matchedClauses'], '条文证据链')(ctx);
    }
    const ev = takeWithNote(raw, EXPORT_FULL_CAP);
    const rows = ev.list.map((x) => [
      pickStr(x, 'passageId') || '—',
      pickStr(x, 'source') || '—',
      pickStr(x, 'chapter') || '—',
      FS_DIMENSION_LABEL[pickStr(x, 'dimension')] ?? (pickStr(x, 'dimension') || '—'),
      formatDelta(pickStr(x, 'scoreDelta')),
      (() => {
        const raw = Number(pickStr(x, 'confidence'));
        // B5414：0–1 是小数口径，>1 已是百分数口径（历史/外部数据），不能再 ×100
        if (!Number.isFinite(raw)) return '—';
        return `${Math.round(raw > 1 ? raw : raw * 100)}%`;
      })(),
    ]);
    const quotes = takeWithNote(raw, EXPORT_FULL_CAP);
    const quoteList = ul(quotes.list.map((x) => `${pickStr(x, 'passageId')}（${pickStr(x, 'source')}·${pickStr(x, 'chapter')}）：${pickStr(x, 'passageText')}`));
    return `<h4>条文命中（共 ${raw.length} 条${ev.note ? `，列前 20` : ''}）</h4>`
      + dataTable(['条文', '出处', '篇章', '维度', '加减分', '置信'], rows)
      + `<h4>条文原文（共 ${raw.length} 条${quotes.note ? `，列前 10` : ''}）</h4>` + quoteList;
  },
  osm: (ctx) => {
    /**
     * B5389 —— **阴宅 `roads` 字段实际叫 `osmRoads`**：旧实现只 `fsPick('roads')`，
     * 真报告 984 条道路一条都不进「OSM 环境要素」；且 `osmRoads[].type` 是
     * `primary/trunk/tertiary…` 英文枚举，`distance` 是「距分析中心」（无 distanceFromXueM）。
     */
    const roadsRaw = fsPick(ctx.data, 'roads');
    const roads = (Array.isArray(roadsRaw) && roadsRaw.length > 0) ? roadsRaw : fsPick(ctx.data, 'osmRoads');
    const waters = fsPick(ctx.data, 'waterFeaturesList') ?? fsPick(ctx.data, 'waterFeatures');
    const w = Array.isArray(waters) ? waters : [];
    /**
     * B5400 —— `waterFeaturesList` 只有 kind/path，没有 name；名称在 `osmWaterBodies`
     * （如「开元湖」）。按首坐标建索引；未命名水体不写，避免表里出现「未命名水体」。
     */
    const bodies = fsPick(ctx.data, 'osmWaterBodies');
    const nameByFirst = new Map<string, string>();
    if (Array.isArray(bodies)) {
      for (const b of bodies) {
        const c = pick(b, 'coordinates', 0);
        const lat = Number(pick(c, 0)), lng = Number(pick(c, 1));
        const name = pickStr(b, 'name');
        if (Number.isFinite(lat) && Number.isFinite(lng) && name && !/^未命名/.test(name)) {
          nameByFirst.set(`${lat.toFixed(6)},${lng.toFixed(6)}`, name);
        }
      }
    }
    const waterName = (x: unknown): string => {
      const c = pick(x, 'path', 0);
      const lat = Number(pick(c, 0)), lng = Number(pick(c, 1));
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
      return nameByFirst.get(`${lat.toFixed(6)},${lng.toFixed(6)}`) ?? '';
    };
    const rd = Array.isArray(roads) ? roads : [];
    if (!w.length && !rd.length) return fsSection(['waterFeaturesList', 'osmWaterBodies', 'waterFeatures', 'roads'], 'OSM 环境要素')(ctx);
    const dist = (x: unknown) => {
      const a = Number(pick(x, 'distanceFromXueM'));
      if (Number.isFinite(a)) return `${Math.round(a)}m`;
      const b = Number(pick(x, 'distance'));
      // `distance` 是相对分析中心，不是距穴；不能与 distanceFromXueM 共用一个「距穴」列
      return Number.isFinite(b) ? `${Math.round(b)}m（中心）` : '—';
    };
    const waterRows = w.map((x) => {
      const kind = pickStr(x, 'kind') || pickStr(x, 'type');
      const flow = pickStr(x, 'flowType');
      const flowText = flow ? (FS_FLOW_LABEL[flow] ?? flow) : '';
      const kindText = kind ? formatWaterType(kind) : '';
      const wname = waterName(x);
      const detail = [kindText, wname].filter(Boolean).join('·');
      const shape = flowText && detail ? `${flowText}（${detail}）` : (flowText || detail || '—');
      return [
        '水系', pickStr(x, 'direction') || '—', shape,
        dist(x), FS_SOURCE_LABEL[pickStr(x, 'source')] ?? (pickStr(x, 'source') || '—'),
      ];
    });
    const roadRows = rd.map((x) => {
      const type = pickStr(x, 'type');
      const name = pickStr(x, 'name');
      return [
        '道路', pickStr(x, 'direction') || '—',
        `${formatRoadType(type)}${name ? `（${name}）` : ''}`,
        dist(x), FS_SOURCE_LABEL[pickStr(x, 'source')] ?? (pickStr(x, 'source') || 'OSM'),
      ];
    });
    /**
     * B5389 —— 真报告 52 水系 + 984 道路：若按数组顺序截 30，30 行全是水系，
     * 道路仍然「一条都看不见」。两类各保底 15 行（单类存在时独占 30）。
     */
    const wCap = waterRows.length
      ? (roadRows.length ? Math.min(waterRows.length, 15) : Math.min(waterRows.length, 30))
      : 0;
    const rCap = roadRows.length ? Math.min(roadRows.length, 30 - wCap) : 0;
    const shown = [...waterRows.slice(0, wCap), ...roadRows.slice(0, rCap)];
    const truncated = waterRows.length > wCap || roadRows.length > rCap;
    const note = truncated ? `，列前水系 ${wCap} / 道路 ${rCap}` : '';
    return `<h4>水系与道路（共 ${waterRows.length + roadRows.length} 项${note}）</h4>`
      + dataTable(['类别', '方位', '形态', '距穴/中心', '来源'], shown);
  },
  /**
   * B5387 —— `details.manualOverrides` 是**要素键数组**（facing/dragonVein…），
   * 旧实现走 `fsSection` 会把英文键原样印成清单；`details.corrections`（moveXue 等）
   * 更是完全没读，导致「有手动修正」仍写「本次分析无手动干预记录」。
   */
  manualRecord: (ctx) => {
    const keys = fsPick(ctx.data, 'manualOverrides');
    const patches = fsPick(ctx.data, 'corrections');
    const parts: string[] = [];
    /**
     * B5415 —— `manualOverrides` 与 `corrections` 可能同时存在（前者覆盖面要素，
     * 后者是 moveXue/moveNode/reroute 补丁）。B5387 用 early return 只显示前者，
     * 后者在报告里静默消失；这里两段都输出。
     */
    if (Array.isArray(keys) && keys.length > 0) {
      const labels = [...new Set(keys.map((k) => formatOverrideKey(String(k))))];
      parts.push(`<p>本次手动修正 ${labels.length} 项要素：${labels.map((x) => esc(x)).join('、')}。</p>`);
      /**
       * B5423 —— 手动记录只写「要素清单」不够：读者不知道改成了什么。
       * 这里按常见键从 details/最佳穴取**当前值**（不臆造未登记键），有值才出表。
       */
      const d = pick(ctx.data, 'results', 0, 'details') as Record<string, any> | undefined;
      const bp = d?.bestPoints?.[0] as Record<string, any> | undefined;
      const val = (k: string): string => {
        const num = (x: unknown) => (Number.isFinite(Number(x)) ? String(Math.round(Number(x) * 10) / 10) : '');
        switch (k) {
          case 'facing': return d?.facing != null ? `${num(d.facing)}°${d.facingMountainName ? ` ${d.facingMountainName}` : ''}` : '';
          case 'sitting': return d?.sitting != null ? `${num(d.sitting)}°${d.sittingMountainName ? ` ${d.sittingMountainName}` : ''}` : '';
          case 'xuePosition': return Array.isArray(bp?.coordinates) ? bp.coordinates.map((x: unknown) => num(x)).join(', ') : '';
          case 'waterEntry': return d?.waterDetails?.entry ?? '';
          case 'waterExit': return d?.waterDetails?.exit ?? '';
          case 'waterGate': {
            const pos = d?.waterGateInfo?.position;
            return Array.isArray(pos) ? `${pos.map((x: unknown) => num(x)).join(', ')}${d?.waterGateInfo?.isLocked === true ? '（已关锁）' : ''}` : '';
          }
          case 'waterGateLock': return d?.waterGateInfo ? (d.waterGateInfo.isLocked ? '已关锁' : '未关锁') : '';
          case 'mingTang': return d?.mingTang ? `面积 ${num(d.mingTang.area)}㎡ · 开阔度 ${num(d.mingTang.openness)}` : '';
          case 'dragonVein': {
            const veins = Array.isArray(d?.dragonVeins) ? d.dragonVeins : [];
            const main = veins.find((v: any) => v.level === 'main') ?? veins[0];
            return main ? `${Array.isArray(main.path) ? main.path.length : 0} 点${main.lengthMeters != null ? ` · ${num(main.lengthMeters)}m` : ''}` : '';
          }
          case 'rushouType': return d?.dragonClassification?.rushou?.type ?? '';
          case 'wuxing': {
            const els = Array.isArray(d?.xingjiaElements) ? d.xingjiaElements : [];
            const shape = els.find((e: any) => e?.id === 'xj_mountain_shape' || e?.type === 'mountain_shape');
            return shape?.label ?? '';
          }
          case 'tableMountain':
          case 'facingMountain':
          case 'leShan':
          case 'guiShan': {
            const f = k === 'tableMountain' ? bp?.features?.tableMountain : k === 'facingMountain' ? bp?.features?.facingMountain : k === 'leShan' ? bp?.leShanDetail : bp?.guiShanDetail;
            const pos = f?.position ?? f?.coordinates;
            return Array.isArray(pos) ? pos.map((x: unknown) => num(x)).join(', ') : '';
          }
          default: return '';
        }
      };
      const rows = [...new Set(keys.map(String))].map((k) => [formatOverrideKey(k), val(k)] as [string, string]).filter(([, v]) => v);
      if (rows.length) parts.push('<h4>手动修正当前值</h4>' + kvTable(rows));
    }
    if (Array.isArray(patches) && patches.length > 0) {
      const rows = patches.slice(0, 20).map((p, i) => {
        const type = YIN_CORRECTION_LABELS[String(pickStr(p, 'type'))] || pickStr(p, 'type') || '人工校正';
        return [`#${i + 1}`, type, pickStr(p, 'note') || '—', formatDateTimeZh(pickStr(p, 'appliedAt'))];
      });
      parts.push(`<p>本次含 ${patches.length} 条人工校正记录${patches.length > rows.length ? `（列前 ${rows.length} 条）` : ''}。</p>`
        + dataTable(['序', '类型', '说明', '时间'], rows));
    }
    if (parts.length) return parts.join('');
    const nodes = fsPick(ctx.data, 'overrides');
    if (!nodes || (Array.isArray(nodes) && nodes.length === 0)) {
      return para('本次分析无手动干预记录（未覆盖候选穴/朝向/评分）。');
    }
    return fsSection(['overrides'], '手动干预记录')(ctx);
  },
  /**
   * B5385/B5386 —— 三畏忌的「未犯 / 未判定」与进神/过峡产出状态由共享判据给出；
   * 导出面板与风水快速打印必须同源（B5386 把后者也接上）。
   */
  bendijiang: (ctx) => {
    const bd = (ctx.data as any)?.results?.[0]?.details?.bendijiang;
    const s = summarizeBendijiang(bd);
    /**
     * B5412 —— 「没产出」不是「没分析」：旧占位写「请先在对应面板完成分析后再导出」，
     * fresh 报告其实分析了，只是主龙路径不足/无主脉时引擎跳过本地姜。
     */
    if (!bd) return para('本地姜峦头诀：本报告未包含该数据（引擎本次未产出，或旧报告无此字段）。');
    if (!s.hasAny) return para('本地姜峦头诀：本次分析未产出判据（主龙路径不足或无主脉时引擎跳过），不是加载失败。');
    const parts: string[] = [`<p>${esc(s.summary)}</p>`];
    if (s.rows.length) {
      parts.push(dataTable(
        ['核对项', '结果', '依据', '古籍'],
        s.rows.map((r) => [r.name, r.stateLabel, r.evidence || '—', r.passage || '—']),
      ));
    }
    if (s.jinshen) parts.push(`<p>${esc(s.jinshen)}</p>`);
    for (const p of s.predictions) parts.push(`<p>${esc(p)}</p>`);
    return parts.join('');
  },
};

// ────────────────────────── 统一入口 ──────────────────────────

export interface BuildBlocksInput {
  sections: ReportSectionDef[];
  mingli: MingliCtx;
  yang: FengshuiCtx;
  yin: FengshuiCtx;
  /** 按章节 id 归组的截图（data: URI） */
  imagesBySection?: Record<string, ReportImageBlock[]>;
}

/** 按勾选章节构建 report_html 的章节块（含正文与截图） */
export function buildSectionBlocks(input: BuildBlocksInput): ReportSectionBlock[] {
  return input.sections.map((s) => {
    let bodyHtml = '';
    try {
      if (s.category === 'mingli') {
        bodyHtml = (mingliBuilders[s.componentKey] ?? (() => missing(s.title)))(input.mingli);
      } else if (s.category === 'yang') {
        bodyHtml = (yangBuilders[s.componentKey] ?? (() => missing(s.title)))(input.yang);
      } else {
        bodyHtml = (yinBuilders[s.componentKey] ?? (() => missing(s.title)))(input.yin);
      }
    } catch {
      bodyHtml = missing(s.title);
    }
    return {
      id: s.id,
      title: s.title,
      // B5295：把 registry 的 description 带进目录（没有就不显示，不编）
      description: s.description,
      bodyHtml,
      images: input.imagesBySection?.[s.id] ?? [],
    };
  });
}

// ────────────────────────── 风水全量报告（R9-2：buildFengshuiSectionBlocks） ──────────────────────────

/** 风水导出增强参数（打印场景可选内容） */
export interface FengshuiSectionExtras {
  /** 地图截图 dataURL（composeLeafletMapDataUrl 产出） */
  mapImageDataUrl?: string | null;
  /** 概览仪表盘格局标签（tone: auspicious/inauspicious/warning/neutral） */
  patterns?: { label: string; tone: string }[];
}

export interface FengshuiSectionInput {
  type: 'yang' | 'yin';
  /** 数据桥快照（unknown，防御式读取） */
  data: unknown | null;
  userName?: string;
  /** 按章节 id 归组的截图 */
  imagesBySection?: Record<string, ReportImageBlock[]>;
  extras?: FengshuiSectionExtras;
  /**
   * B5319 —— 只构建这些章节（导出面板按用户勾选传入）。
   * 缺省 = 该类全部章节（"风水快速打印"用它，保持全量）。
   */
  sections?: ReportSectionDef[];
}

/** B5401：24 山名（与罗盘图共用；缺 sittingMountainName 时由度数反推，避免「坐 45」）。 */
const LUOPAN_SHAN = ['子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥','壬'];
function mountainAt(degree: number): string {
  const d = ((degree % 360) + 360) % 360;
  return LUOPAN_SHAN[Math.round(d / 15) % 24];
}

/** 罗盘立向简图：24 山环 + 立向指针（静态 SVG，导出场景无 DOM） */
function svgLuopanSimple(degree: number, facingName: string, sittingName: string): string {
  const size = 240, cx = size / 2, cy = size / 2, R = 100;
  const SHAN = LUOPAN_SHAN;
  let rings = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#8a7a5c" stroke-width="1.2"/>`;
  rings += `<circle cx="${cx}" cy="${cy}" r="${R - 24}" fill="none" stroke="#8a7a5c" stroke-width="0.6"/>`;
  let labels = '';
  SHAN.forEach((s, i) => {
    const a = (i * 15 - 90) * Math.PI / 180; // 子山正北（顶部）
    const lx = cx + (R - 10) * Math.cos(a);
    const ly = cy + (R - 10) * Math.sin(a);
    labels += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" font-size="8" fill="#64748b" text-anchor="middle">${esc(s)}</text>`;
  });
  // 立向指针
  const fa = (degree - 90) * Math.PI / 180;
  const tipX = cx + (R - 32) * Math.cos(fa), tipY = cy + (R - 32) * Math.sin(fa);
  const cap = `向 ${esc(facingName || degree + '°')}${sittingName ? ` · 坐 ${esc(sittingName)}` : ''}`;
  return `<svg viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size}px;font-family:inherit;margin:6px 0;">
${rings}${labels}
<line x1="${cx}" y1="${cy}" x2="${tipX.toFixed(1)}" y2="${tipY.toFixed(1)}" stroke="#dc2626" stroke-width="2"/>
<circle cx="${cx}" cy="${cy}" r="4" fill="#dc2626"/>
<text x="${cx}" y="${cy + 30}" font-size="10" font-weight="bold" fill="#3a3226" text-anchor="middle">${cap}</text>
</svg>`;
}

/** 玄空飞星九宫盘（静态 SVG）：cells 为 9 宫数据（洛书序），缺省格显示 · */
function svgNinePalace(cells: unknown[]): string {
  const cell = 56, w = cell * 3, h = cell * 3;
  let svg = '';
  for (let i = 0; i < 9; i++) {
    const c = cells[i];
    const num = pickStr(c, 'n') || pickStr(c, 'num') || pickStr(c, 'star') || '';
    const row = Math.floor(i / 3), col = i % 3;
    const x = col * cell, y = row * cell;
    svg += `<rect x="${x}" y="${y}" width="${cell - 1}" height="${cell - 1}" fill="rgba(99,102,241,0.08)" stroke="#8a7a5c" stroke-width="0.6"/>`;
    svg += `<text x="${x + cell / 2}" y="${y + cell / 2 + 6}" font-size="22" font-weight="bold" fill="#3a3226" text-anchor="middle">${esc(num || '·')}</text>`;
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w + 20}px;font-family:inherit;margin:6px 0;">${svg}</svg>`;
}

/** 户型结构静态图：walls 为墙线段数组（x1/y1/x2/y2 或 from/to 坐标对） */
function svgFloorPlanStatic(walls: unknown[]): string {
  const segs: { x1: number; y1: number; x2: number; y2: number }[] = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const w of walls) {
    const x1 = Number(pick(w, 'x1') ?? pick(w, 'from', 0));
    const y1 = Number(pick(w, 'y1') ?? pick(w, 'from', 1));
    const x2 = Number(pick(w, 'x2') ?? pick(w, 'to', 0));
    const y2 = Number(pick(w, 'y2') ?? pick(w, 'to', 1));
    if (!isFinite(x1) || !isFinite(y1) || !isFinite(x2) || !isFinite(y2)) continue;
    segs.push({ x1, y1, x2, y2 });
    minX = Math.min(minX, x1, x2); maxX = Math.max(maxX, x1, x2);
    minY = Math.min(minY, y1, y2); maxY = Math.max(maxY, y1, y2);
  }
  if (segs.length === 0) return '';
  const pad = 20, w = 320, h = 260;
  const spanX = Math.max(1, maxX - minX), spanY = Math.max(1, maxY - minY);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY);
  const ox = (w - spanX * scale) / 2 - minX * scale;
  const oy = (h - spanY * scale) / 2 - minY * scale;
  let svg = '';
  for (const s of segs) {
    svg += `<line x1="${(s.x1 * scale + ox).toFixed(1)}" y1="${(s.y1 * scale + oy).toFixed(1)}" x2="${(s.x2 * scale + ox).toFixed(1)}" y2="${(s.y2 * scale + oy).toFixed(1)}" stroke="#3a3226" stroke-width="3" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:6px 0;background:#fbf8f1;">${svg}</svg>`;
}

/** 明堂示意：穴位点 + 前扇形明堂 + 朝案山 + 四象方位（静态 SVG） */
function svgMingTangSketch(mingTang: unknown, four: unknown, fallbackFacing = ''): string {
  const size = 300, cx = 150, cy = 158, R = 104;
  let svg = `<circle cx="${cx}" cy="${cy}" r="6" fill="#dc2626"/><text x="${cx + 10}" y="${cy + 4}" font-size="10" fill="#dc2626">穴位</text>`;
  // 前扇形明堂（朱雀方开阔）
  svg += `<path d="M${cx} ${cy} L${cx - 64} ${cy - 34} A76 76 0 0 1 ${cx + 64} ${cy - 34} Z" fill="rgba(74,222,128,0.15)" stroke="#4ade80" stroke-width="0.8"/>`;
  // 朝案山
  svg += `<path d="M${cx - 72} ${cy - 92} Q${cx} ${cy - 126} ${cx + 72} ${cy - 92}" fill="none" stroke="#8a7a5c" stroke-width="1.5"/>`;
  svg += `<text x="${cx}" y="${cy - 116}" font-size="9" fill="#8a7a5c" text-anchor="middle">朝案山</text>`;
  /**
   * B5397 —— **「四象示意」此前并不读 fourSymbols**：`four` 参数完全未使用，
   * 固定画「玄武/青龙/白虎」，连「朱雀」都没有；真报告的 66/82/30/79 分一个都不上图。
   * 现在按每象 score 着色并写到标签（缺数据时保留方位名）。
   */
  const f = (four && typeof four === 'object' ? four : null) as Record<string, { score?: number; shape?: string }> | null;
  const label = (key: string, name: string): string => {
    const v = f?.[key];
    const score = Number(v?.score);
    return `${name}${Number.isFinite(score) ? ` ${Math.round(score)}分` : ''}`;
  };
  const tone = (key: string): string => {
    const score = Number(f?.[key]?.score);
    if (!Number.isFinite(score)) return '#64748b';
    return score >= 70 ? '#15803d' : score < 50 ? '#b91c1c' : '#64748b';
  };
  /**
   * B5398 —— B5397 把「青龙（左） 66分」写长后，左右两个标签仍用
   * `x = cx ± (R+40)` + `text-anchor=middle`：左标签从 x=10 向两边展开，
   * 文字左半截落到 viewBox 外（右侧同理）。左右改 `start/end` 并贴内边距。
   */
  const dirs: Array<[string, string, number, number, 'middle' | 'start' | 'end']> = [
    ['xuanwu', '玄武（后）', cx, cy + R + 20, 'middle'],
    ['qinglong', '青龙（左）', 8, cy + 4, 'start'],
    ['baihu', '白虎（右）', size - 8, cy + 4, 'end'],
    ['zhuque', '朱雀（前）', cx, cy - 52, 'middle'],
  ];
  for (const [key, name, x, y, anchor] of dirs) {
    svg += `<text x="${x}" y="${y}" font-size="9" fill="${tone(key)}" text-anchor="${anchor}">${esc(label(key, name))}</text>`;
  }
  /** B5403：details.mingTang 没有 facingName；用外层已经解析好的坐向/山名兜底。 */
  /** B5426：mingTang.facing 也可能是度数，不能把 `225` 当山名印成「明堂向：225」。 */
  const rawFacing = pickStr(mingTang, 'facingName') || pickStr(mingTang, 'facing');
  const facingName = !rawFacing
    ? fallbackFacing
    : (/^\s*-?\d+(\.\d+)?\s*$/.test(rawFacing) ? mountainAt(Number(rawFacing)) : rawFacing);
  if (facingName) svg += `<text x="${cx}" y="${cy + 52}" font-size="10" fill="#3a3226" text-anchor="middle">明堂向：${esc(facingName)}</text>`;
  return `<svg viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size}px;font-family:inherit;margin:6px 0;background:#fbf8f1;">${svg}</svg>`;
}

/** 龙脉走势图：多条龙脉路径归一化折线（静态 SVG） */
function svgDragonVeinPaths(veins: unknown[]): string {
  type Pt = [number, number];
  const paths: Pt[][] = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const v of veins) {
    const raw = pickArr(v, 'path');
    const pts: Pt[] = [];
    for (const p of raw) {
      const x = Number(pick(p, 0) ?? pick(p, 'x'));
      const y = Number(pick(p, 1) ?? pick(p, 'y'));
      if (isFinite(x) && isFinite(y)) {
        pts.push([x, y]);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
    if (pts.length >= 2) paths.push(pts);
  }
  if (paths.length === 0) return '';
  const pad = 24, w = 420, h = 260;
  const spanX = Math.max(1, maxX - minX), spanY = Math.max(1, maxY - minY);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY);
  const ox = (w - spanX * scale) / 2 - minX * scale;
  const oy = (h - spanY * scale) / 2 - minY * scale;
  const colors = ['#3a3226', '#b91c1c', '#0f4c81', '#15803d'];
  let svg = '';
  paths.forEach((pts, i) => {
    /**
     * B5396 —— 地图坐标是「纬度↑ = 北」，SVG y 轴向下；直接 `lat*scale+oy`
     * 会把龙脉图上下颠倒（北在南边）。这里用 `h - (...)` 翻转 y。
     */
    const d = pts.map((p, j) => `${j === 0 ? 'M' : 'L'}${(p[0] * scale + ox).toFixed(1)} ${(h - (p[1] * scale + oy)).toFixed(1)}`).join(' ');
    svg += `<path d="${d}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="2" stroke-linecap="round"/>`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:6px 0;background:#fbf8f1;">${svg}</svg>`;
}

/** 风水可视化静态化：从数据桥快照绘制静态 SVG（导出场景 DOM 脱离页面） */
function fengshuiStaticVisuals(type: 'yang' | 'yin', data: unknown): string {
  if (!data) return '';
  const parts: string[] = [];
  // ① 罗盘立向简图（阳/阴共用）
  const facingRaw = fsPick(data, 'facing');
  const degree = Number(
    fsPick(data, 'degree') ?? fsPick(data, 'facingDegree')
    ?? (typeof facingRaw === 'number' ? facingRaw : NaN),
  );
  /**
   * B5401 —— 阴宅 details 的 `sitting` 是**度数**（45），不是山名；
   * 旧实现 `sittingMountainName ?? sitting` 在缺名时会画「坐 45」。
   * 这里只接受非数字字符串；缺名时由度数反推 24 山。
   */
  const nameOf = (v: unknown): string => (typeof v === 'string' && !/^\s*-?\d+(\.\d+)?\s*$/.test(v) ? v : '');
  const facingName = nameOf(fsPick(data, 'facingMountainName')) || nameOf(fsPick(data, 'facingName'))
    || (isFinite(degree) ? mountainAt(degree) : '');
  const sittingName = nameOf(fsPick(data, 'sittingMountainName')) || nameOf(fsPick(data, 'sitting'))
    || (isFinite(degree) ? mountainAt(degree + 180) : '');
  if (isFinite(degree)) {
    parts.push('<h3>罗盘立向示意</h3>' + svgLuopanSimple(degree, facingName, sittingName));
  }
  if (type === 'yang') {
    // ② 玄空飞星九宫盘
    const fsRoot = fsPick(data, 'flyingStar') ?? fsPick(data, 'jiugong');
    const stars = pickArr(fsRoot, 'grid').concat(pickArr(data, 'stars'));
    const jf = schoolDetails(data, 'jiuxingfeipo');
    const ps = jf?.palaceStars as Record<string, number> | undefined;
    const grid = ps && typeof ps === 'object'
      ? Object.keys(ps).sort((a, b) => Number(a) - Number(b)).map((k) => ({ star: String(ps[k]) }))
      : [];
    const cells = stars.length ? stars : grid;
    if (cells.length) parts.push('<h3>玄空飞星九宫盘</h3>' + svgNinePalace(cells));
    // ③ 户型结构静态图
    const walls = pickArr(fsPick(data, 'floorPlan'), 'walls');
    if (walls.length) parts.push('<h3>户型结构静态图</h3>' + svgFloorPlanStatic(walls));
  } else {
    // ④ 明堂与四象示意
    const mingTang = fsPick(data, 'mingTang') ?? fsPick(data, 'mingTangDetail');
    const four = fsPick(data, 'fourSymbols');
    if (mingTang || four) parts.push('<h3>明堂与四象示意</h3>' + svgMingTangSketch(mingTang, four, facingName));
    // ⑤ 龙脉走势图
    const veinsRaw = fsPick(data, 'dragonVeins');
    const veins = (Array.isArray(veinsRaw) ? veinsRaw : []).filter((v) => pickArr(v, 'path').length >= 2);
    if (veins.length) parts.push('<h3>龙脉走势图</h3>' + svgDragonVeinPaths(veins));
  }
  return parts.join('');
}

/**
 * 风水全量报告章节构建（R9-2）：阳宅/阴宅共用，覆盖注册表全部章节 +
 * 静态可视化图解章节 + X.2 概览仪表盘；地图截图自动挂到 env/satellite 章节。
 */
export function buildFengshuiSectionBlocks(input: FengshuiSectionInput): ReportSectionBlock[] {
  const builders = input.type === 'yang' ? yangBuilders : yinBuilders;
  const defs = input.sections ?? getSectionsByCategory(input.type);
  const blocks: ReportSectionBlock[] = [];
  for (const s of defs) {
    let bodyHtml = '';
    try {
      bodyHtml = (builders[s.componentKey] ?? (() => missing(s.title)))({ data: input.data });
    } catch {
      bodyHtml = missing(s.title);
    }
    const images = [...(input.imagesBySection?.[s.id] ?? [])];
    if (input.extras?.mapImageDataUrl && (s.id === 'yang_env' || s.id === 'yin_satellite')) {
      images.unshift({ dataUrl: input.extras.mapImageDataUrl, caption: s.id === 'yang_env' ? '分析地图（外环境标注与形煞）' : '卫星影像与区位' });
    }
    blocks.push({ id: s.id, title: s.title, bodyHtml, images });
  }
  // 静态可视化图解章节
  const visuals = fengshuiStaticVisuals(input.type, input.data);
  if (visuals) {
    blocks.push({
      id: input.type === 'yang' ? 'yang_visuals' : 'yin_visuals',
      title: input.type === 'yang' ? '可视化图解（罗盘·九宫·户型）' : '可视化图解（明堂·龙脉）',
      bodyHtml: visuals,
    });
  }
  // 概览仪表盘（X.2 格局标签）
  const patterns = input.extras?.patterns ?? [];
  if (patterns.length) {
    const chips = patterns
      .map((p) => {
        const c = p.tone === 'auspicious' ? '#16a34a' : p.tone === 'inauspicious' ? '#dc2626' : p.tone === 'warning' ? '#d97706' : '#64748b';
        return `<span style="display:inline-block;margin:2px 4px 2px 0;padding:2px 10px;border:1px solid ${c};border-radius:10px;color:${c};font-size:9pt">${esc(p.label)}</span>`;
      })
      .join('');
    blocks.push({ id: input.type === 'yang' ? 'yang_overview' : 'yin_overview', title: '概览仪表盘', bodyHtml: `<h3>流派格局标签</h3><div>${chips}</div>` });
  }
  return blocks;
}
