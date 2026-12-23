/**
 * 缺角缺卦检测引擎（住宅/门店户型 → 后天八卦九宫缺角/凸出判定 + 家人关联 + 严重度分级）
 *
 * 理论依据（通识层，非可评分规则——遵守 README 红线：不臆造 verified_original）：
 * - 阳宅形法通则：户型以方正为吉。先识别"主体矩形"（贪心收缩：仅当裁去边缘后剩余区域
 *   覆盖率 ≥98% 且面积 ≥包围盒 55% 时才收缩——保证 L 形等缺口户型仍按"缺角"解读，
 *   而小面积外凸间识别为"凸出"，古法以适度凸出为吉）。
 * - 主体矩形内某宫实占显著偏低者为"缺角"；主体矩形之外仍有房间外凸者为"凸出"。
 *   主退化为包围盒时，辅以边宫启发式：边宫近满覆盖且两垂直邻宫皆空 → 凸出。
 *   仅识别边宫凸出，斜角凸出不检测（诚实标注局限）。
 * - 后天八卦万物类象：乾父坤母、震长男、巽长女、坎中男、离中女、艮少男、兑少女——
 *   缺角宫位对应家庭成员的健康/运势影响（传统通则，仅提示不扣大分）。
 * - 本引擎只做几何检测与类象映射，不新增古籍原文（诚实化：几何结论 + 传统通则建议明示）。
 *
 * 坐标约定：房间 x/y/width/height 与朝向角 plan.orientation（0=北，顺时针）；
 * 宫位方位 = 基准方位 + orientation 旋转。
 */

import type { FloorPlan } from './floorplan_models';

/** 后天八卦基准方位角（图纸上方为北、orientation=0 时） */
const GUA_BASE_DEGREE: Record<string, number> = {
  乾: 315, 坎: 0, 艮: 45, 震: 90, 巽: 135, 离: 180, 坤: 225, 兑: 270,
};

/** 九宫 3×3 网格 → 宫位卦名（orientation=0，图纸上方=北）：行 0=顶行（北），列 0=左列（西） */
const PALACE_GRID: string[][] = [
  ['乾', '坎', '艮'],
  ['兑', '', '震'],
  ['坤', '离', '巽'],
];

/** 卦 → 家庭成员类象（后天八卦通识） */
export const GUA_FAMILY: Record<string, string> = {
  乾: '父/老男', 坤: '母/老女', 震: '长男', 巽: '长女', 坎: '中男', 离: '中女', 艮: '少男', 兑: '少女',
};

/** 缺角判定阈值：主体矩形内宫位实占面积占比 */
export const MISSING_THRESHOLD = 0.6;   // 低于 60% 判缺角
export const SEVERE_THRESHOLD = 0.35;   // 低于 35% 判严重缺角
/** 凸出判定：主体矩形外实占占宫格面积比例 ≥ 25% 判凸出 */
export const PROTRUDE_THRESHOLD = 0.25;
/** 主体矩形收缩约束：剩余覆盖率 ≥ 98% 且剩余面积 ≥ 包围盒 55% */
const MAIN_COVERAGE = 0.98;
const MAIN_AREA_FLOOR = 0.55;

export interface PalaceCorner {
  /** 卦名（中宫为空串） */
  gua: string;
  /** 旋转后的罗盘方位名 */
  direction: string;
  /** 实占面积占比（缺角=主体矩形内占比；凸出=主体矩形外占比）0-1 */
  coverage: number;
  status: 'normal' | 'missing' | 'severe_missing' | 'protruding' | 'center';
  severity?: 'severe' | 'moderate';
  /** 对应家庭成员（类象） */
  family?: string;
}

export interface MissingCornerReport {
  /** 八宫 + 中宫逐一结果（行优先 3×3） */
  palaces: PalaceCorner[];
  /** 缺角卦列表（严重在前） */
  missingGua: PalaceCorner[];
  /** 凸出卦列表 */
  protrudingGua: PalaceCorner[];
  /** 综合结论（诚实化：几何检测结论 + 传统通则建议，非古籍原文） */
  summary: string;
  recommendations: string[];
  /** 规则来源标注（诚实化红线：几何+通则，非 verified 规则） */
  sourceVerification: 'inferred';
}

const DEGREE_TO_DIRECTION = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

/**
 * B3907：角度非法（NaN/Infinity）⇒ 返回空串（未判定）。
 * 旧写法直接下标 ⇒ `undefined`，而 `undefined` 会被拼进「缺undefined（…宫）」这种文案，
 * 或者在下游被当成"某个方位"继续推理。
 */
export function degreeToDirection(deg: number): string {
  if (!Number.isFinite(deg)) return '';
  const d = ((deg % 360) + 360) % 360;
  return DEGREE_TO_DIRECTION[Math.round(d / 45) % 8] ?? '';
}


/** 通用化解建议（传统通则，明示为非古籍条文的一般建议） */
const GUA_REMEDY: Record<string, string> = {
  乾: '西北属乾金，通则宜以属土（方正如陶瓷/石材）或属金之物补角，忌杂乱堆放',
  坎: '正北属坎水，通则宜以属金（金属饰品/白玉）生水补角，保持明亮',
  艮: '东北属艮土，通则宜以属火（灯饰/红色）生土补角，忌厨房水火相冲',
  震: '正东属震木，通则宜以属水（水景/黑蓝色）生木补角，宜绿植',
  巽: '东南属巽木，通则宜以属水生木或木质家具补角，利文昌可置书桌',
  离: '正南属离火，通则宜以属木（木质/绿色）生火补角，宜明亮忌深色',
  坤: '西南属坤土，通则宜以属火生土或陶瓷方物补角，忌金属克制',
  兑: '正西属兑金，通则宜以属土（黄色/陶瓷）生金补角，忌红色过盛',
};
/**
 * B3907：缺角化解建议。查不到卦 ⇒ `null`（调用方写"建议待考"），不再套用通用"宜方正布局补角"——
 * 后者读起来像"针对这个方位给出的化解法"，实际只是"我们没查到这一宫"。
 */
export function remedyForGua(gua: string): string | null {
  return GUA_REMEDY[gua] ?? null;
}

interface Rect { x: number; y: number; w: number; h: number }

function rectIntersection(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) };
}

interface CoverageSampler {
  covered: boolean[][];
  GRID: number;
  bbox: Rect;
  /** 房间列表（供主体矩形收缩用房间边缘坐标） */
  rooms: Array<{ x: number; y: number; width: number; height: number }>;
  ratioIn: (region: Rect) => number;
}

function makeSampler(plan: FloorPlan, bbox: Rect): CoverageSampler {
  const GRID = 96;
  const rooms = plan.rooms.filter(r => r.width > 0 && r.height > 0);
  const sampleW = bbox.w / GRID;
  const sampleH = bbox.h / GRID;
  const covered: boolean[][] = [];
  for (let gy = 0; gy < GRID; gy++) {
    covered[gy] = [];
    const py = bbox.y + ((gy + 0.5) / GRID) * bbox.h;
    for (let gx = 0; gx < GRID; gx++) {
      const px = bbox.x + ((gx + 0.5) / GRID) * bbox.w;
      let hit = false;
      for (const room of rooms) {
        if (px >= room.x && px <= room.x + room.width && py >= room.y && py <= room.y + room.height) { hit = true; break; }
      }
      covered[gy][gx] = hit;
    }
  }
  const ratioIn = (region: Rect): number => {
    const gx0 = Math.max(0, Math.floor((region.x - bbox.x) / sampleW));
    const gx1 = Math.min(GRID, Math.ceil((region.x + region.w - bbox.x) / sampleW));
    const gy0 = Math.max(0, Math.floor((region.y - bbox.y) / sampleH));
    const gy1 = Math.min(GRID, Math.ceil((region.y + region.h - bbox.y) / sampleH));
    let inside = 0, hit = 0;
    for (let gy = gy0; gy < gy1; gy++) {
      for (let gx = gx0; gx < gx1; gx++) {
        inside++;
        if (covered[gy][gx]) hit++;
      }
    }
    return inside > 0 ? hit / inside : 0;
  };
  return { covered, GRID, bbox, rooms, ratioIn };
}

/**
 * 贪心收缩找主体矩形：每步沿房间边缘坐标向内裁一边，接受条件：
 * ① 被裁条带覆盖率 ≤ 0.5（裁去的是明显更空的边缘区）
 * ② 剩余区域覆盖率 ≥ 0.98
 * ③ 剩余面积 ≥ 包围盒 55%（保证 L 形等大缺口户型仍按“缺角”解读而非收缩）
 */
function findMainRect(s: CoverageSampler, bbox: Rect): Rect {
  const rooms = s.rooms;
  const xsSet = new Set<number>([bbox.x, bbox.x + bbox.w]);
  const ysSet = new Set<number>([bbox.y, bbox.y + bbox.h]);
  for (const r of rooms) {
    xsSet.add(r.x); xsSet.add(r.x + r.width);
    ysSet.add(r.y); ysSet.add(r.y + r.height);
  }
  const xs = [...xsSet].sort((a, b) => a - b);
  const ys = [...ysSet].sort((a, b) => a - b);
  const areaFloor = MAIN_AREA_FLOOR * bbox.w * bbox.h;
  let main: Rect = { ...bbox };
  for (let iter = 0; iter < 24; iter++) {
    let accepted = false;
    const EPS = 1e-6;
    const tryTrim = (cand: Rect, strip: Rect): boolean => {
      if (cand.w <= 0 || cand.h <= 0 || cand.w * cand.h < areaFloor) return false;
      if (s.ratioIn(strip) > 0.5) return false;          // 条带不空，不裁
      return s.ratioIn(cand) >= MAIN_COVERAGE;
    };
    // 裁右：候选 = 最大的房间边 x 使 main.x < x < 右缘
    for (let i = xs.length - 1; i >= 0; i--) {
      const x = xs[i];
      if (x > main.x + EPS && x < main.x + main.w - EPS) {
        if (tryTrim({ x: main.x, y: main.y, w: x - main.x, h: main.h }, { x, y: main.y, w: main.x + main.w - x, h: main.h })) {
          main = { x: main.x, y: main.y, w: x - main.x, h: main.h };
          accepted = true;
        }
        break;
      }
    }
    if (!accepted) {
      // 裁左
      for (const x of xs) {
        if (x > main.x + EPS && x < main.x + main.w - EPS) {
          if (tryTrim({ x, y: main.y, w: main.x + main.w - x, h: main.h }, { x: main.x, y: main.y, w: x - main.x, h: main.h })) {
            main = { x, y: main.y, w: main.x + main.w - x, h: main.h };
            accepted = true;
          }
          break;
        }
      }
    }
    if (!accepted) {
      // 裁顶
      for (const y of ys) {
        if (y > main.y + EPS && y < main.y + main.h - EPS) {
          if (tryTrim({ x: main.x, y, w: main.w, h: main.y + main.h - y }, { x: main.x, y: main.y, w: main.w, h: y - main.y })) {
            main = { x: main.x, y, w: main.w, h: main.y + main.h - y };
            accepted = true;
          }
          break;
        }
      }
    }
    if (!accepted) {
      // 裁底
      for (let i = ys.length - 1; i >= 0; i--) {
        const y = ys[i];
        if (y > main.y + EPS && y < main.y + main.h - EPS) {
          if (tryTrim({ x: main.x, y: main.y, w: main.w, h: y - main.y }, { x: main.x, y, w: main.w, h: main.y + main.h - y })) {
            main = { x: main.x, y: main.y, w: main.w, h: y - main.y };
            accepted = true;
          }
          break;
        }
      }
    }
    if (!accepted) break;
  }
  return main;
}

/**
 * 缺角缺卦检测主入口。
 * 主体矩形内逐宫实占 → 缺角；主体矩形外实占 → 凸出；主退化（=包围盒）时启用边宫凸出启发式。
 */
export function detectMissingCorners(plan: FloorPlan): MissingCornerReport {
  const rooms = plan.rooms.filter(r => r.width > 0 && r.height > 0);
  const recommendations: string[] = [];

  if (rooms.length === 0) {
    return {
      palaces: [], missingGua: [], protrudingGua: [],
      summary: '户型无房间数据，无法检测缺角（请先绘制/导入含房间的户型）',
      recommendations, sourceVerification: 'inferred',
    };
  }

  const minX = Math.min(...rooms.map(r => r.x));
  const minY = Math.min(...rooms.map(r => r.y));
  const maxX = Math.max(...rooms.map(r => r.x + r.width));
  const maxY = Math.max(...rooms.map(r => r.y + r.height));
  const bbox: Rect = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  if (bbox.w <= 0 || bbox.h <= 0) {
    return { palaces: [], missingGua: [], protrudingGua: [], summary: '户型包围盒无效，无法检测缺角', recommendations, sourceVerification: 'inferred' };
  }

  const s = makeSampler(plan, bbox);
  const main = findMainRect(s, bbox);
  const mainDegenerated = Math.abs(main.x - bbox.x) < 1e-6 && Math.abs(main.y - bbox.y) < 1e-6
    && Math.abs(main.w - bbox.w) < 1e-6 && Math.abs(main.h - bbox.h) < 1e-6;

  const cw = bbox.w / 3;
  const ch = bbox.h / 3;
  const orientation = ((plan.orientation % 360) + 360) % 360;

  // 边宫定义（orientation=0 网格坐标）：(row,col) ∈ {0,2}×{1} ∪ {1}×{0,2}
  const isEdgeCell = (row: number, col: number) =>
    (row === 1 && (col === 0 || col === 2)) || (col === 1 && (row === 0 || row === 2));

  const palaces: PalaceCorner[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const gua = PALACE_GRID[row][col];
      const isCenter = gua === '';
      const cell: Rect = { x: bbox.x + col * cw, y: bbox.y + row * ch, w: cw, h: ch };
      const baseDeg = gua ? GUA_BASE_DEGREE[gua] : 0;
      const direction = gua ? degreeToDirection(baseDeg + orientation) : '中宫';

      const cx = cell.x + cell.w / 2;
      const cy = cell.y + cell.h / 2;
      const centerInside = cx >= main.x && cx <= main.x + main.w && cy >= main.y && cy <= main.y + main.h;

      let status: PalaceCorner['status'];
      let severity: 'severe' | 'moderate' | undefined;
      let coverage: number;

      if (isCenter) {
        status = 'center';
        coverage = Math.round(s.ratioIn(rectIntersection(cell, main)) * 100) / 100;
      } else if (mainDegenerated && isEdgeCell(row, col)) {
        // 边宫凸出启发式：本宫近满（≥0.85）且相邻两角宫皆近空（≤0.15）→ 凸出
        const self = s.ratioIn(cell);
        const cornerCells: Array<[number, number]> = row === 1
          ? [[0, col], [2, col]]
          : [[row, 0], [row, 2]];
        let cornerEmpty = 0;
        for (const [r2, c2] of cornerCells) {
          const c2rect: Rect = { x: bbox.x + c2 * cw, y: bbox.y + r2 * ch, w: cw, h: ch };
          if (s.ratioIn(c2rect) <= 0.15) cornerEmpty++;
        }
        coverage = Math.round(self * 100) / 100;
        if (self >= 0.85 && cornerEmpty === cornerCells.length) {
          status = 'protruding';
        } else if (self < SEVERE_THRESHOLD) {
          status = 'severe_missing'; severity = 'severe';
        } else if (self < MISSING_THRESHOLD) {
          status = 'missing'; severity = 'moderate';
        } else {
          status = 'normal';
        }
      } else if (centerInside) {
        const ratio = s.ratioIn(rectIntersection(cell, main));
        coverage = Math.round(ratio * 100) / 100;
        if (ratio < SEVERE_THRESHOLD) { status = 'severe_missing'; severity = 'severe'; }
        else if (ratio < MISSING_THRESHOLD) { status = 'missing'; severity = 'moderate'; }
        else { status = 'normal'; }
      } else {
        const ratio = s.ratioIn(cell);
        coverage = Math.round(ratio * 100) / 100;
        status = ratio >= PROTRUDE_THRESHOLD ? 'protruding' : 'normal';
      }

      palaces.push({ gua, direction, coverage, status, severity, family: gua ? GUA_FAMILY[gua] : undefined });
    }
  }

  const missingGua = palaces
    .filter(p => p.status === 'missing' || p.status === 'severe_missing')
    .sort((a, b) => (a.severity === 'severe' ? -1 : 1) - (b.severity === 'severe' ? -1 : 1) || a.coverage - b.coverage);
  const protrudingGua = palaces.filter(p => p.status === 'protruding');

  for (const m of missingGua) {
    recommendations.push(
      `缺${m.direction}（${m.gua}宫，实占 ${Math.round(m.coverage * 100)}%）${m.family ? `：类象关联「${m.family}」` : ''}。` +
      `${remedyForGua(m.gua) ?? `化解建议待考（${m.gua || '宫位未解析'}）`}。（传统形法通则建议，非古籍条文）`,
    );
  }
  for (const p of protrudingGua) {
    recommendations.push(
      `${p.direction}（${p.gua}宫）凸出（外凸占宫格 ${Math.round(p.coverage * 100)}%）：古法以适度凸出为吉，气场聚于该宫${p.family ? `，利「${p.family}」类象事项` : ''}。（传统形法通则）`,
    );
  }

  const summary = missingGua.length === 0
    ? `户型主体八宫齐整，无明显缺角（判定阈值：主体矩形内实占 <${Math.round(MISSING_THRESHOLD * 100)}%）。` +
      (protrudingGua.length > 0 ? `有 ${protrudingGua.length} 宫外凸。` : '')
    : `检测到 ${missingGua.length} 处缺角：${missingGua.map(m => `${m.direction}(${m.gua})`).join('、')}。` +
      `户型以方正为吉，缺角宫位按后天八卦类象关联对应家庭成员（传统通则，仅供参考）。`;

  return { palaces, missingGua, protrudingGua, summary, recommendations, sourceVerification: 'inferred' };
}
