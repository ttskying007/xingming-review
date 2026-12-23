/**
 * 阴宅手动干预合并层（阶段1）
 *
 * applyYinOverrides(report, overrides, {dem}) 纯函数：把手动覆盖记录合并进
 * FengshuiReport，产出 effectiveReport 供面板派生 memo 与三套可视化消费。
 *
 * 设计要点：
 * - 结构共享：只拷贝被覆盖分支，未覆盖分支保持原引用（不深拷贝 DEM 大数组）；
 * - 分级重算：改穴位/朝向 → 重算四象/明堂/乐鬼山/山层（需 dem）＋罗盘/旺衰（无需 dem）；
 *   改来去水 → 重算禄马贵人/三合综合；任何变更 → 重跑 executePassageRules 刷新条文证据，
 *   证据分数修正采用"先扣旧证据增量、再加新证据增量"避免双重加分；
 * - details.manualOverrides 列出被覆盖要素键，供 UI 打"已手动修正"徽标。
 *
 * 引擎与 Worker 对本模块零感知；覆盖记录由 src/stores/yinOverrideStore.ts 持有。
 */

import type { FengshuiReport, FourSymbols, SymbolFeature } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import { degreeToMountain } from './terrain.ts';
import {
  calculateSitting,
  analyzeMingTang,
  findLeShan,
  findGuiShan,
  analyzeMountainLayers,
} from './mountain_method.ts';
import { analyzeFourSymbols } from './four_symbols.ts';
import { analyzeLuopan, analyzeWangXiang } from '../luopan_engine.ts';
import { calculateLuMaGuiRen, evaluateSanheComprehensiveScore } from './water_method.ts';
import { executePassageRules } from '../passage_rule_engine.ts';
// M2-T2.2：五维权重收敛——总评重算统一走 weights.ts weightedTotal
import { weightedTotal } from './weights.ts';
import type { PassageEvidence } from '../passage_rule_engine.ts';

// ═══════════════════════════════════════
// 覆盖记录类型（store 从此处导入，保持 UI→engine 单向依赖）
// ═══════════════════════════════════════

/** 可覆盖要素键：单实例要素用固定名，四象砂体用 sand:方位 复合键 */
export type YinOverrideKey =
  | 'xuePosition'      // 穴位坐标 [lat, lng]
  | 'facing'           // 朝向度数 0-360（sitting 自动对宫联动）
  | 'sitting'          // 坐山度数（表单联动写入，合并时以 facing 为准源）
  | 'dragonVein'       // 主龙路径点 [lat,lng][]
  | 'waterGate'        // 水口坐标 [lat, lng]
  | 'waterEntry'       // 来水方位（二十四山名）
  | 'waterExit'        // 去水方位（二十四山名）
  | 'mingTang'         // 明堂 { center?: [lat,lng]; area?: number; openness?: number }
  | 'tableMountain'    // 案山 [lat, lng]
  | 'facingMountain'   // 朝山 [lat, lng]
  | 'leShan'           // 乐山 [lat, lng]
  | 'guiShan'          // 鬼山 [lat, lng]
  | 'rushouType'       // 入首龙五式（直龙/回龙/飞龙/潜龙/横龙入首）
  | 'gorge'            // 过峡位置 [lat, lng]
  | 'xueStarShape'     // 穴星形体（九星名：贪狼/巨门/廉贞/破军/禄存/武曲/文曲/左辅/右弼）
  | 'waterGateLock'    // 罗城水口关锁 boolean
  // ── M3-T3.3 形家人工标注（spec §7：覆盖 → xingjiaElements 构造/更新 → token 重新注入）──
  | 'wuxing'           // 五星判形（金/木/水/火/土）
  | 'kaizhangType'     // 开帐三档（center 中出/side 偏出/bypass 旁出）
  | 'gorgeType'        // 过峡三档（waist 蜂腰/tight 束气/loose 散漫）
  | 'peakForm'         // 峰态五形（sharp 尖/round 圆/square 方/straight 直/curved 曲）
  | `extSand:${'guanxing' | 'guixing' | 'qinxing' | 'yaoxing'}` // 官鬼禽曜星砂 [lat, lng]
  | `sand:${'qinglong' | 'baihu' | 'zhuque' | 'xuanwu'}`; // 四象砂体 [lat, lng]

export interface YinOverrideRecord {
  key: YinOverrideKey;
  /** 手动值（几何/数值负载，形状随要素而异） */
  value: unknown;
  /** 覆盖时刻的自动分析原值备份（单要素回滚与对比展示） */
  autoValue?: unknown;
  source: 'manual';
  timestamp: number;
}

export type YinOverrideMap = Partial<Record<YinOverrideKey, YinOverrideRecord>>;

export interface YinMergeOptions {
  /** 面板持有的 DEM 网格；缺省时跳过依赖地形的重算（四象/明堂/乐鬼山/山层） */
  dem?: DEMGrid | null;
}

// ═══════════════════════════════════════
// 工具
// ═══════════════════════════════════════

const TWENTY_FOUR = [
  '壬', '子', '癸', '丑', '艮', '寅',
  '甲', '卯', '乙', '辰', '巽', '巳',
  '丙', '午', '丁', '未', '坤', '申',
  '庚', '酉', '辛', '戌', '乾', '亥',
];

/** 24山名 → 中心度数（壬=345°，与 degreeToMountain 互逆；供表单"直接选山"路径） */
export function mountainCenterDegree(mountainName: string): number {
  const idx = TWENTY_FOUR.indexOf(mountainName);
  if (idx < 0) return 180;
  return (idx * 15 + 345) % 360;
}

/** 粗略球面距离（米），供手动砂体/山体定位换算 */
function approxDistanceMeters(a: [number, number], b: [number, number]): number {
  const dLat = (b[0] - a[0]) * 111320;
  const dLng = (b[1] - a[1]) * 111320 * Math.cos((a[0] * Math.PI) / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

type Dict = Record<string, unknown>;

function asDict(v: unknown): Dict | undefined {
  return v && typeof v === 'object' ? (v as Dict) : undefined;
}

// ═══════════════════════════════════════
// 条文上下文重建（近似 yin/index.ts L320-L394 的注入逻辑，基于合并后 details）
// ═══════════════════════════════════════

function buildTerrainFeatureList(details: Dict, scores: Dict | undefined): string[] {
  const list: string[] = [];
  const push = (t: string) => { if (!list.includes(t)) list.push(t); };
  const terrainType = details.terrainType as string | undefined;
  if (terrainType) push(terrainType);

  const fs = asDict(details.fourSymbols) as unknown as FourSymbols | undefined;
  if (fs && fs.qinglong?.score > 40 && fs.baihu?.score > 40 && fs.zhuque?.score > 40 && fs.xuanwu?.score > 40) {
    push('four_symbols_complete');
  }
  const wd = asDict(details.waterDetails);
  if (wd?.entry) push('water_embrace');
  if (wd?.entry && wd?.exit) push('water_wrapping');
  if (wd?.exit) push('water_exit_present');
  const wg = asDict(details.waterGateInfo);
  if (wg?.isLocked) push('water_gate_locked');
  const df = asDict(details.dragonFeatures);
  if (df?.gorge) push('dragon_peeling');

  const veins = (details.dragonVeins as Dict[] | undefined) ?? [];
  const dragonScore = (scores?.dragon as number) ?? 0;
  const sandScore = (scores?.sand as number) ?? 100;
  const xueScore = (scores?.xue as number) ?? 100;
  if (dragonScore >= 70 && veins.some(v => ((v.path as unknown[]) ?? []).length > 30)) push('dragon_undulating');
  if (veins.some(v => v.level === 'main' && ((v.path as unknown[]) ?? []).length > 20)) push('star_peaks_visible');
  if (sandScore < 45) push('wind_exposed');
  if (terrainType === 'flat' && sandScore < 40) push('no_shelter');
  if (((details.waterFeatures as number) ?? 0) >= 2) push('two_waters_embrace');
  if (terrainType === 'flat' && dragonScore >= 60) { push('flat_terrain'); push('high_origin'); }
  if (xueScore < 30) push('barren_hill');
  if (details.tableMountain) push('desk_mountain_present');
  if (details.facingMountain) push('worship_mountain_present');
  const mt = asDict(details.mingTang);
  if (mt && ((mt.area as number) ?? 0) > 0 && ((mt.openness as number) ?? 0) >= 40) push('mingtang_present');
  if (veins.filter(v => v.level === 'branch').length >= 2) {
    push('dragon_escorts_present'); push('main_dragon_with_branches');
  }

  // ── F11 扩展要素 → 条文特征（与 yin/index.ts 注入口径对齐）──
  const RUSHOU_TOKEN: Record<string, string> = {
    '直龙入首': 'direct_entry_head', '回龙入首': 'return_dragon_facing_ancestor',
    '飞龙入首': 'flying_dragon_descent', '潜龙入首': 'hidden_dragon_underground',
  };
  const dc = asDict(details.dragonClassification);
  const rushouType = asDict(dc?.rushou)?.type as string | undefined;
  if (rushouType && RUSHOU_TOKEN[rushouType]) push(RUSHOU_TOKEN[rushouType]);
  const NINE_STAR_TOKEN: Record<string, string> = {
    '贪狼': 'greedy_wolf_peak', '巨门': 'giant_gate_peak', '廉贞': 'fire_star_peak',
    '破军': 'broken_army_shape', '禄存': 'salary_star_body',
  };
  const xueStar = asDict(details.xueStarShape)?.star as string | undefined;
  if (xueStar && NINE_STAR_TOKEN[xueStar]) push(NINE_STAR_TOKEN[xueStar]);
  const extSands = (asDict(details.extendedSands)?.sands as Dict[] | undefined) ?? [];
  const extKinds = new Set(extSands.map(s => s.kind as string));
  if (extKinds.has('guanxing') || extKinds.has('yaoxing')) push('guan_yao_present');
  if (extKinds.has('qinxing')) push('water_gate_star');

  // ── M3-T3.3 形家人工标注 token 注入（覆盖→token→条文重跑闭环）──
  // 从 details.xingjiaElements 的 tokens 数组收集（push 已去重），
  // 峰值/过峡/开帐 token 均在 feature_registry 台账（peak_*/gorge_*/kaizhang_*）。
  const xjElements = (details.xingjiaElements as Dict[] | undefined) ?? [];
  for (const el of xjElements) {
    for (const t of (el.tokens as string[] | undefined) ?? []) push(t);
  }
  return list;
}

// ═══════════════════════════════════════
// M3-T3.3 形家要素 upsert（人工标注覆盖：按固定 id 构造或更新 XingjiaElement）
// ═══════════════════════════════════════

const PEAK_FORM_LABEL: Record<string, string> = {
  sharp: '尖峰', round: '圆峰', square: '方峰', straight: '直峰', curved: '曲峰',
};
const GORGE_TYPE_LABEL: Record<string, string> = {
  waist: '过峡蜂腰', tight: '过峡束气', loose: '过峡散漫',
};
const KAIZHANG_TYPE_LABEL: Record<string, string> = {
  center: '开帐中出', side: '开帐偏出', bypass: '开帐旁出',
};

function upsertXingjiaElement(
  details: Dict,
  spec: {
    id: string;
    type: 'mountain_shape' | 'peak' | 'vein';
    label: string;
    tokens: string[];
    metrics: Dict;
    manualOverride: { key: string; value: string };
  },
): void {
  const xj = [...((details.xingjiaElements as Dict[] | undefined) ?? [])];
  const idx = xj.findIndex(e => e.id === spec.id);
  const entry: Dict = {
    id: spec.id,
    type: spec.type,
    label: spec.label,
    score: 80, // 人工标注贴合度基准（0-100）
    metrics: spec.metrics,
    tokens: spec.tokens,
    evidence: '人工标注覆盖（manual）',
    manualOverride: spec.manualOverride,
  };
  if (idx >= 0) xj[idx] = entry; else xj.push(entry);
  details.xingjiaElements = xj;
}

// ═══════════════════════════════════════
// 主合并函数
// ═══════════════════════════════════════

export function applyYinOverrides(
  report: FengshuiReport | null,
  overrides: YinOverrideMap,
  options?: YinMergeOptions,
): FengshuiReport | null {
  if (!report) return report;
  const keys = Object.keys(overrides) as YinOverrideKey[];
  if (keys.length === 0) return report;
  const mainResult = report.results?.[0];
  if (!mainResult) return report;

  const dem = options?.dem ?? null;
  const details: Dict = { ...(mainResult.details as Dict) };
  const bestPoints = (details.bestPoints as Dict[] | undefined) ?? [];
  const mainPt: Dict = bestPoints[0] ? { ...bestPoints[0] } : {};

  // ── 生效穴位坐标与朝向（覆盖优先，未覆盖用自动值）──
  const xueOv = overrides.xuePosition?.value as [number, number] | undefined;
  const facingOv = overrides.facing?.value as number | undefined;
  const coords: [number, number] = xueOv ?? (mainPt.coordinates as [number, number]) ?? [0, 0];
  const facingDeg: number = facingOv ?? (mainPt.facing as number) ?? (details.facing as number) ?? 180;
  const sittingDeg = calculateSitting(facingDeg);
  const facingName = degreeToMountain(facingDeg);
  const sittingName = degreeToMountain(sittingDeg);

  const positionChanged = xueOv !== undefined;
  const facingChanged = facingOv !== undefined;

  if (positionChanged) mainPt.coordinates = coords;

  // ── 分级重算 A：坐向语义（无需 dem）──
  if (facingChanged || positionChanged) {
    mainPt.facing = Math.round(facingDeg);
    mainPt.sitting = Math.round(sittingDeg);
    mainPt.facingMountainName = facingName;
    mainPt.sittingMountainName = sittingName;
    mainPt.sittingFacing = `坐${sittingName}向${facingName}`;
    mainPt.luopan = analyzeLuopan(facingDeg);
    details.facing = Math.round(facingDeg);
    details.sitting = Math.round(sittingDeg);
    details.facingMountainName = facingName;
    details.sittingMountainName = sittingName;
    details.sittingFacing = `坐${sittingName}向${facingName}`;
    details.wangXiang = analyzeWangXiang(sittingName, facingName);
  }

  // ── 分级重算 B：地形要素（需 dem）──
  if ((facingChanged || positionChanged) && dem) {
    const fourSymbols = analyzeFourSymbols(dem, coords, facingDeg);
    const mingTang = analyzeMingTang(dem, coords, facingDeg, fourSymbols);
    const leShan = findLeShan(dem, coords, Math.round(facingDeg));
    const guiShan = findGuiShan(dem, coords, Math.round(facingDeg));
    const mountainLayers = analyzeMountainLayers(dem, coords, Math.round(facingDeg));
    details.fourSymbols = fourSymbols;
    details.mingTang = mingTang;
    details.leShan = leShan.found ? leShan : undefined;
    details.guiShan = guiShan.found ? guiShan : undefined;
    details.leShanDetail = leShan;
    details.guiShanDetail = guiShan;
    details.mountainLayers = mountainLayers;
    mainPt.fourSymbols = fourSymbols;
    mainPt.mingTang = mingTang;
    mainPt.leShan = leShan.found ? leShan : undefined;
    mainPt.guiShan = guiShan.found ? guiShan : undefined;
    mainPt.mountainLayers = mountainLayers;
  }

  // ── 直接值覆盖：龙脉/水口/明堂/朝案乐鬼/砂体 ──
  if (overrides.dragonVein) {
    const path = overrides.dragonVein.value as [number, number][];
    const veins = [...((details.dragonVeins as Dict[]) ?? [])];
    const mainIdx = veins.findIndex(v => v.level === 'main');
    const manualVein: Dict = {
      ...(mainIdx >= 0 ? veins[mainIdx] : { level: 'main', strength: 70 }),
      path, pathLength: path.length, name: '手动龙脉', synthetic: false, truncated: false,
    };
    if (mainIdx >= 0) veins[mainIdx] = manualVein; else veins.unshift(manualVein);
    details.dragonVeins = veins;
  }

  if (overrides.waterGate) {
    const pos = overrides.waterGate.value as [number, number];
    details.waterGateInfo = {
      ...(asDict(details.waterGateInfo) ?? {}),
      position: pos, manual: true,
      description: '水口（手动指定）',
    };
  }

  const entryOv = overrides.waterEntry?.value as string | undefined;
  const exitOv = overrides.waterExit?.value as string | undefined;
  if (entryOv || exitOv) {
    const wd = asDict(details.waterDetails) ?? {};
    const entry = entryOv ?? (wd.entry as string | undefined);
    const exit = exitOv ?? (wd.exit as string | undefined);
    details.waterDetails = { ...wd, entry, exit };
    // 理气重算：禄马贵人 + 三合综合（以合并后来去水与坐山）
    if (entry) {
      details.luMaGuiRen = calculateLuMaGuiRen(sittingName, facingDeg, [entry]);
    }
    if (entry && exit) {
      details.sanheComprehensive = evaluateSanheComprehensiveScore(
        { direction: entry, distance: 200, flowType: 'river' },
        { direction: exit, distance: 200, flowType: 'river' },
        sittingName,
      );
    }
  }

  if (overrides.mingTang) {
    const v = asDict(overrides.mingTang.value) ?? {};
    details.mingTang = { ...(asDict(details.mingTang) ?? {}), ...v, manual: true };
    mainPt.mingTang = details.mingTang;
  }

  for (const k of ['tableMountain', 'facingMountain', 'leShan', 'guiShan'] as const) {
    const ov = overrides[k];
    if (!ov) continue;
    const pos = ov.value as [number, number];
    details[k] = {
      ...(asDict(details[k]) ?? {}),
      name: ({ tableMountain: '案山', facingMountain: '朝山', leShan: '乐山', guiShan: '鬼山' } as const)[k],
      position: pos,
      direction: degreeToMountain(
        (Math.atan2(pos[1] - coords[1], pos[0] - coords[0]) * 180) / Math.PI,
      ),
      height: (asDict(details[k])?.height as number) ?? 10,
      manual: true,
    };
    mainPt[k] = details[k];
  }

  const sandDirs = ['qinglong', 'baihu', 'zhuque', 'xuanwu'] as const;
  const sandOverridden = sandDirs.some(d => overrides[`sand:${d}`]);
  if (sandOverridden) {
    const fs = { ...(asDict(details.fourSymbols) ?? {}) } as Dict;
    for (const d of sandDirs) {
      const ov = overrides[`sand:${d}`];
      if (!ov) continue;
      const pos = ov.value as [number, number];
      const prev = (asDict(fs[d]) ?? {}) as Partial<SymbolFeature> & Dict;
      fs[d] = {
        height: prev.height ?? 10,
        shape: prev.shape ?? '手动',
        score: prev.score ?? 60,
        ...prev,
        distance: Math.round(approxDistanceMeters(coords, pos)),
        position: pos,
        notes: '手动定位砂体',
        manual: true,
      };
    }
    // 补齐缺失方向：手工建盘/部分录入时未覆盖方向补零占位，保证四象四键齐全
    for (const d of sandDirs) {
      if (!fs[d]) {
        fs[d] = { height: 0, distance: 0, shape: '无', score: 0, notes: '未录入/未识别' };
      }
    }
    details.fourSymbols = fs;
    mainPt.fourSymbols = fs;
  }

  // ── F11 扩展要素：入首龙 / 过峡 / 穴星形体 / 罗城水口锁 / 官鬼禽曜 ──
  if (overrides.rushouType) {
    const t = String(overrides.rushouType.value);
    const dc = asDict(details.dragonClassification) ?? {};
    details.dragonClassification = {
      ...dc,
      rushou: {
        ...(asDict(dc.rushou) ?? {}),
        type: t, evidence: '手动指定入首格式', manual: true,
      },
    };
  }

  if (overrides.gorge) {
    const pos = overrides.gorge.value as [number, number];
    details.dragonFeatures = {
      ...(asDict(details.dragonFeatures) ?? {}),
      gorge: { position: pos, manual: true },
    };
  }

  if (overrides.xueStarShape) {
    details.xueStarShape = { star: String(overrides.xueStarShape.value), manual: true };
  }

  if (overrides.waterGateLock) {
    const locked = Boolean(overrides.waterGateLock.value);
    details.waterGateInfo = {
      ...(asDict(details.waterGateInfo) ?? {}),
      isLocked: locked,
      lockLevel: locked ? 'full' : 'none',
      manual: true,
      description: locked ? '罗城水口关锁（手动判定）' : '水口未锁（手动判定）',
    };
  }

  const extSandKinds = ['guanxing', 'guixing', 'qinxing', 'yaoxing'] as const;
  if (extSandKinds.some(k => overrides[`extSand:${k}`])) {
    const EXT_SAND_NAME = { guanxing: '官星', guixing: '鬼星', qinxing: '禽星', yaoxing: '曜星' } as const;
    const ext = asDict(details.extendedSands) ?? {};
    const sands = [...((ext.sands as Dict[] | undefined) ?? [])];
    for (const k of extSandKinds) {
      const ov = overrides[`extSand:${k}`];
      if (!ov) continue;
      const pos = ov.value as [number, number];
      const entry: Dict = {
        kind: k,
        name: EXT_SAND_NAME[k],
        position: pos,
        elevation: 0,
        relativeHeight: 10,
        distance: Math.round(approxDistanceMeters(coords, pos)),
        direction: degreeToMountain(
          (Math.atan2(pos[1] - coords[1], pos[0] - coords[0]) * 180) / Math.PI,
        ),
        tone: 'auspicious',
        confidence: 1,
        description: `${EXT_SAND_NAME[k]}（手动定位）`,
        termId: `sand_${k}`,
        manual: true,
      };
      const idx = sands.findIndex(s => s.kind === k);
      if (idx >= 0) sands[idx] = entry; else sands.push(entry);
    }
    details.extendedSands = { ...ext, sands };
  }

  // ── M3-T3.3 形家人工标注：四键 → xingjiaElements 构造/更新（spec §6.2）──
  // 覆盖后 token 经 buildTerrainFeatureList 重新注入 → 条文重跑（下方统一执行）；
  // manualOverride 随覆盖记录持久化（YinOverrideMap 已含四键，非仅 details 实时输出）。
  if (overrides.peakForm) {
    const v = String(overrides.peakForm.value);
    upsertXingjiaElement(details, {
      id: 'xingjia_peak',
      type: 'peak',
      label: PEAK_FORM_LABEL[v] ?? `${v}峰`,
      tokens: [`peak_${v}`], // 与 feature_registry peak_* 台账 + xingjia_peak.peakFormToken 一致
      metrics: { peakForm: v, source: 'manual' },
      manualOverride: { key: 'peakForm', value: v },
    });
  }

  if (overrides.gorgeType) {
    const v = String(overrides.gorgeType.value);
    upsertXingjiaElement(details, {
      id: 'xingjia_gorge',
      type: 'vein',
      label: GORGE_TYPE_LABEL[v] ?? `${v}过峡`,
      tokens: [`gorge_${v}`], // 与 feature_registry gorge_* 台账一致
      metrics: { gorgeType: v, source: 'manual' },
      manualOverride: { key: 'gorgeType', value: v },
    });
  }

  if (overrides.kaizhangType) {
    const v = String(overrides.kaizhangType.value);
    upsertXingjiaElement(details, {
      id: 'xingjia_kaizhang',
      type: 'vein',
      label: KAIZHANG_TYPE_LABEL[v] ?? `${v}开帐`,
      tokens: [`kaizhang_${v}`], // 与 feature_registry kaizhang_* 台账一致
      metrics: { kaizhangType: v, source: 'manual' },
      manualOverride: { key: 'kaizhangType', value: v },
    });
  }

  if (overrides.wuxing) {
    const v = String(overrides.wuxing.value);
    upsertXingjiaElement(details, {
      id: 'xingjia_wuxing',
      type: 'mountain_shape',
      label: `${v}星`,
      tokens: [], // 五星无单元素在册 token（条文库用组合 token），仅更新元素与 metrics
      metrics: { wuxing: v, source: 'manual' },
      manualOverride: { key: 'wuxing', value: v },
    });
  }

  // ── 写回 bestPoints（结构共享：仅替换主穴条目）──
  if (bestPoints.length > 0) {
    details.bestPoints = [mainPt, ...bestPoints.slice(1)];
  } else if (positionChanged) {
    details.bestPoints = [mainPt];
  }

  // ── 条文证据刷新：先扣旧证据增量还原基准分，再按新证据加回 ──
  const scores = { ...((mainPt.scores as Dict) ?? { dragon: 50, sand: 50, water: 50, xue: 50, facing: 50 }) } as
    { dragon: number; sand: number; water: number; xue: number; facing: number };
  const oldEvidence: PassageEvidence[] = report.passageEvidence ?? [];
  const base = { ...scores };
  for (const ev of oldEvidence) {
    const dim = ev.dimension as keyof typeof base;
    if (dim in base) base[dim] = Math.max(0, Math.min(100, base[dim] - ev.scoreDelta));
  }
  const newEvidence = executePassageRules({
    type: 'yin',
    scores: base,
    terrainFeatures: buildTerrainFeatureList(details, base as unknown as Dict),
    sittingMountain: sittingName,
    facingDirection: facingName,
  });
  const adjusted = { ...base };
  for (const ev of newEvidence) {
    const dim = ev.dimension as keyof typeof adjusted;
    if (dim in adjusted) adjusted[dim] = Math.max(0, Math.min(100, adjusted[dim] + ev.scoreDelta));
  }
  const rawOverall = weightedTotal(base);
  const recomputed = weightedTotal(adjusted);
  /**
   * B4040h — **人工合并的重算同样不许覆盖硬否决上限**（B4040g 的同类，同一形态第 2 处）。
   *
   * 症状与 B4040g 完全一致：主穴被判「水反弓/明堂不纳气」时 `selectBestXuePoints` 已压到 40，
   * 这里 `weightedTotal` 整体覆盖 ⇒ 又变回 60+。**重算某字段前先问：它原来带的上限还在吗？**
   */
  const vetoed = !!(mainPt.veto as { vetoed?: boolean } | undefined)?.vetoed;
  const newOverall = vetoed ? Math.min(recomputed, 40) : recomputed;
  mainPt.scores = adjusted;
  mainPt.rawWeightedScore = recomputed;
  mainPt.score = newOverall;

  // ── 徽标信息 ──
  details.manualOverrides = keys;

  return {
    ...report,
    results: [
      { ...mainResult, score: newOverall, details },
      ...report.results.slice(1),
    ],
    overallScore: newOverall,
    passageEvidence: newEvidence.length > 0 ? newEvidence : undefined,
    passageScoreAdjustment: newEvidence.length > 0 ? newOverall - rawOverall : undefined,
  };
}

// ═══════════════════════════════════════
// 纯手工建盘：零自动分析时构造 report 骨架，覆盖记录逐项填充
// ═══════════════════════════════════════

export function createManualReportSkeleton(input: {
  location: [number, number];
  bbox?: [number, number, number, number];
}): FengshuiReport {
  return {
    type: 'yin',
    timestamp: new Date().toISOString(),
    input: {
      latitude: input.location[0],
      longitude: input.location[1],
      bbox: input.bbox,
    } as FengshuiReport['input'],
    results: [{
      school: 'luantou',
      schoolName: '峦头派（形势）',
      score: 0,
      details: {
        terrainType: 'unknown',
        // M3-T3.3：形家要素容器与曲率统计（spec §7，供覆盖链/回显消费，M5 编排填充）
        xingjiaElements: [],
        curvatureStats: null,
        dragonVeins: [],
        waterFeatures: 0,
        waterFeaturesList: [],
        candidateCount: 0,
        bestPoints: [{
          coordinates: input.location,
          score: 0,
          scores: { dragon: 50, sand: 50, water: 50, xue: 50, facing: 50 },
          features: {},
          notes: '纯手工建盘',
          facing: 180,
          sitting: 0,
        }],
        facing: 180,
        sitting: 0,
        manualSkeleton: true,
      },
      auspicious: [],
      inauspicious: [],
      recommendations: ['纯手工建盘：请逐项录入龙穴砂水要素'],
    }],
    overallScore: 0,
  };
}
