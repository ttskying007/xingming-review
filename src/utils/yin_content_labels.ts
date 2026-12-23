/**
 * B5386 — 阴宅两条打印链共用的显示判据。
 *
 * 背景：`report_section_content`（导出面板/报告模式）与 `fengshui_pdf_export`
 * （风水快速打印）各自实现过一套 `pitfalls`/`bendijiang` 文案，B5384/B5385
 * 只修了前者，后者仍把「未判定」写「均未犯」、把环抱 +2 写「格局破败」。
 * 把语义判据收敛到这里，两个出口共用，避免同一缺陷第三次复发。
 */

export type BendijiangCheck = {
  name?: string;
  item?: string;
  violated?: boolean;
  evidence?: string;
  passage?: { text?: string };
};

export type BendijiangData = {
  sanwei?: {
    checks?: BendijiangCheck[];
    jinshen?: { detected?: boolean; evidence?: string };
  };
  gorgePredictions?: Array<{ prediction?: string; evidence?: string }>;
};

export type BendijiangState = 'violated' | 'unknown' | 'passed';

const UNKNOWN_RE = /数据不足|未判|无法判定|未能判定|未评估/;

export function classifyBendijiangCheck(c: BendijiangCheck): BendijiangState {
  if (c.violated) return 'violated';
  return UNKNOWN_RE.test(String(c.evidence ?? '')) ? 'unknown' : 'passed';
}

const STATE_LABEL: Record<BendijiangState, string> = {
  violated: '已犯',
  unknown: '未判定',
  passed: '未犯',
};

export type BendijiangSummary = {
  hasAny: boolean;
  total: number;
  violated: number;
  unknown: number;
  passed: number;
  summary: string;
  rows: Array<{ name: string; state: BendijiangState; stateLabel: string; evidence: string; passage: string }>;
  jinshen: string | null;
  predictions: string[];
};

/** 三畏忌逐条状态 + 汇总；`violated:false` 只有 evidence 明确未判时才写「未判定」。 */
export function summarizeBendijiang(bd: BendijiangData | undefined | null): BendijiangSummary {
  const checks = Array.isArray(bd?.sanwei?.checks) ? bd!.sanwei!.checks! : [];
  const preds = Array.isArray(bd?.gorgePredictions) ? bd!.gorgePredictions! : [];
  const rows = checks.map((c) => {
    const state = classifyBendijiangCheck(c);
    return {
      name: String(c.name || c.item || '—'),
      state,
      stateLabel: STATE_LABEL[state],
      evidence: String(c.evidence ?? ''),
      passage: String(c.passage?.text ?? ''),
    };
  });
  const violated = rows.filter((r) => r.state === 'violated').length;
  const unknown = rows.filter((r) => r.state === 'unknown').length;
  const passed = rows.length - violated - unknown;
  const summary = `三畏忌：核对 ${rows.length} 项，未犯 ${passed} 项`
    + (violated ? `，已犯 ${violated} 项` : '')
    + (unknown ? `，资料不足未判定 ${unknown} 项` : '')
    + (rows.length > 0 && violated === 0 && unknown === 0 ? '（均未犯）' : '');
  const js = bd?.sanwei?.jinshen;
  const jinshen = js?.detected
    ? `下砂进神（吉证）：${String(js.evidence ?? '')}`
    : js?.evidence
      ? `进神：未检测到——${String(js.evidence)}`
      : checks.length
        ? '进神：本次未产出判据。'
        : null;
  const predictions = preds.map((g) => `过峡结穴预测：${String(g.prediction ?? '')}——${String(g.evidence ?? '')}`);
  if (!preds.length && (checks.length || js)) predictions.push('过峡结穴预测：本次未产出（无满足条件项）。');
  return {
    hasAny: checks.length > 0 || !!js || preds.length > 0,
    total: rows.length,
    violated,
    unknown,
    passed,
    summary,
    rows,
    jinshen,
    predictions,
  };
}

/** `pitfalls` 是吉象/形煞/格局混合文本，不能一律「格局破败」。 */
export function classifyPitfall(text: string): string {
  if (/向不合龙|不合龙/.test(text)) return '格局瑕疵';
  if (/环抱|\+\s*\d/.test(text) && !/反弓|直冲|割脚|破败|⚠/.test(text)) return '吉象提示';
  return '格局提示';
}

/** 阴宅手动覆盖要素键 → 中文名（面板徽标/导出「手动干预记录」共用）。 */
import type { YinOverrideKey } from '../engine/fengshui/yin/manual_merge';

/**
 * B5582 —— **覆盖键 → 中文名的穷尽性交给编译器**。
 *
 * 此前是 `Record<string, string>`：新增一个 `YinOverrideKey`（如 M3 的 wuxing/kaizhangType）
 * 不会让任何人报错，`formatOverrideKey` 只在**运行时**回退原键 ⇒ 2D 地图 tooltip 与导出纸上
 * 出现英文（B5422 就是这样被发现的，当时只补了 4 个键，没有防下一次）。
 * `satisfies Record<YinOverrideKey, string>`：少一个键 ⇒ `tsc` 直接红。
 */
export const YIN_OVERRIDE_LABELS = {
  xuePosition: '穴位', facing: '朝向', sitting: '坐山', dragonVein: '龙脉', waterGate: '水口',
  waterEntry: '来水', waterExit: '去水', mingTang: '明堂', tableMountain: '案山',
  facingMountain: '朝山', leShan: '乐山', guiShan: '鬼山', gorge: '过峡',
  rushouType: '入首龙', xueStarShape: '穴星形体', waterGateLock: '水口关锁',
  wuxing: '五星判形', kaizhangType: '开帐类型', gorgeType: '过峡类型', peakForm: '峰态',
  'sand:qinglong': '青龙砂', 'sand:baihu': '白虎砂', 'sand:zhuque': '朱雀砂', 'sand:xuanwu': '玄武砂',
  'extSand:guanxing': '官星', 'extSand:guixing': '鬼星', 'extSand:qinxing': '禽星', 'extSand:yaoxing': '曜星',
} satisfies Record<YinOverrideKey, string> & Record<string, string>;

export function formatOverrideKey(key: string): string {
  // 字面量对象没有 index signature（为了保住 `satisfies` 的穷尽性检查）⇒ 这里显式按字典读
  return (YIN_OVERRIDE_LABELS as Record<string, string>)[key] ?? key;
}

/** 阴宅校正补丁类型 → 中文名（导出「手动干预记录」用；与 CorrectionPatch.type 对齐）。 */
export const YIN_CORRECTION_LABELS: Record<string, string> = {
  moveXue: '穴位移动', moveNode: '节点移动', rerouteSegment: '龙脉改道',
};

/** OSM 水体 kind → 中文（面板「OSM 地物识别」与导出 OSM 章共用）。 */
export const YIN_WATER_TYPE_LABELS: Record<string, string> = {
  lake: '湖泊', reservoir: '水库', pond: '池塘', river: '河流', stream: '溪流',
  canal: '运河', ditch: '沟渠', wetland: '湿地', bay: '海湾', spring: '泉',
  basin: '水盆', water: '水体',
};

export function formatWaterType(type: string | null | undefined): string {
  const t = String(type ?? '').trim();
  return YIN_WATER_TYPE_LABELS[t] ?? (t || '水体');
}

/** OSM 道路 highway/type → 中文（面板与导出共用）。 */
export const YIN_ROAD_TYPE_LABELS: Record<string, string> = {
  motorway: '高速', trunk: '主干道', primary: '主干路', secondary: '次干路', tertiary: '支路',
  residential: '居住区道路', service: '服务道路', living_street: '生活道路', pedestrian: '步行街',
  footway: '人行道', path: '小径', track: '土路', cycleway: '自行车道', steps: '台阶', other: '其他道路',
};

export function formatRoadType(type: string | null | undefined): string {
  const t = String(type ?? '').trim();
  return YIN_ROAD_TYPE_LABELS[t] ?? (t || '道路');
}

/**
 * B5395 —— 天门地户：`tianmenOpen/dihuClosed` 是布尔判据，
 * `tianmenOpenness/dihuClosure` 只是度数；旧面板无论布尔真假都写
 * 「天门开 / 地户闭」，`dihuClosed=false` 时会把「疏空」说成「闭」。
 */
export function formatTianmenDihu(t: {
  tianmenOpen?: boolean; dihuClosed?: boolean;
  tianmenOpenness?: number; dihuClosure?: number;
} | null | undefined): string {
  if (!t) return '';
  const tm = t.tianmenOpen ? '天门开' : '天门未开';
  const dh = t.dihuClosed ? '地户闭' : '地户未闭';
  const ov = t.tianmenOpenness != null ? String(t.tianmenOpenness) : '—';
  const dv = t.dihuClosure != null ? String(t.dihuClosure) : '—';
  return `${tm} ${ov} · ${dh} ${dv}`;
}

/** B5404：pitfalls 行的图标/颜色（面板不能把「环抱 +2」也画成红色 ✗）。 */
export function formatPitfallDisplay(text: string): { category: string; icon: string; tone: 'good' | 'warn' | 'bad' } {
  const category = classifyPitfall(text);
  if (category === '吉象提示') return { category, icon: '✓', tone: 'good' };
  if (category === '格局瑕疵') return { category, icon: '△', tone: 'warn' };
  return { category, icon: '✗', tone: 'bad' };
}

/** B5409：`shaDetected.type` 不全是外煞（xiangbuhe=向不合龙属格局瑕疵）。 */
export function classifyShaDetected(s: { type?: string; name?: string } | null | undefined): '外煞' | '格局瑕疵' {
  return s?.type === 'xiangbuhe' || /不合龙/.test(String(s?.name ?? '')) ? '格局瑕疵' : '外煞';
}

/**
 * B5427 —— 面板城墙水只列前 3 个形态，超过 3 个时没有「等 N 种」，
 * 读者会以为总共只有 3 种。与项目其他截断口径一致：写总数/列前。
 */
export function formatCityForms(forms: string[], limit = 3): string {
  const list = forms.filter(Boolean);
  const shown = list.slice(0, limit).join('、');
  return list.length > limit ? `${shown} 等 ${list.length} 种` : shown;
}

/**
 * B5497 —— 砂体朝向枚举（`facing_away` 等）不得原样上纸。
 * 与 `point_selection.ts` / `xingjia_runner.ts` 的同义映射保持一致；
 * 未知枚举返回原值（不伪造「无砂」）。
 */
export const YIN_SAND_ORIENT_LABELS: Record<string, string> = {
  facing_xue: '朝穴',
  facing_away: '反背',
  fleeing: '斜飞',
  neutral: '无砂',
};

export function formatSandOrientation(type: string | null | undefined): string {
  if (!type) return '—';
  return YIN_SAND_ORIENT_LABELS[type] ?? type;
}
