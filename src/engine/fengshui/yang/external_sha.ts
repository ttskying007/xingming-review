/**
 * 外煞评估引擎 — 门店选址用
 *
 * 评估位置周边的风水外煞因素：
 * - 路冲煞（直路冲射）
 * - 反弓煞（道路弯曲反弓）
 * - 天斩煞（两楼之间窄缝）
 * - 穿心煞（天桥/高架穿过）
 * - 壁刀煞（邻楼墙角正对）
 * - 尖角煞（建筑尖角对射）
 *
 * 同时计算催财位、催人气位
 */

import { collectExtendedShaHits } from './extended_sha_detect';
import { getShaSpec } from './sha_registry';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export type ShaType =
  | 'road_rush' | 'reverse_bow' | 'sky_cut' | 'heart_pierce'
  | 'wall_blade' | 'sharp_corner'
  // R3-2 扩展形煞/相煞
  | 'sickle' | 'spear' | 'cut_foot' | 'fire_shape'
  | 'overpass' | 'chimney' | 'independent_peak'
  | 'peeping_head' | 'corner_gap' | 'lonely_tall'
  // 外煞识别全面补全（白虎/飞刃/蜈蚣/电磁/声/光/味）
  | 'white_tiger' | 'flying_blade' | 'centipede'
  | 'em_sha' | 'noise_sha' | 'light_sha' | 'smell_sha';

export interface ExternalSha {
  type: ShaType;
  name: string;
  direction: number;    // 煞方位角度 (0-360, 0=北)
  distance: number;     // 距离 (米)
  severity: 'high' | 'medium' | 'low';
  score: number;        // 扣分 (-5 ~ -30)
  description: string;
  remedy: string;       // 化解方法
  /** B3281：判定赖信度（源自几何分析；“low”=阈值临界/OSM 粗化几何，结论可能翻转，UI 应提示） */
  confidence?: 'high' | 'medium' | 'low';
  /** B3281：不确定性说明（临界原因，与 confidence 同时出现） */
  uncertaintyNote?: string;
}

/** 3D 可视化专用外煞标记 */
export interface ExternalSha3D extends ExternalSha {
  /** 3D 场景坐标 (x,y,z) */
  position3D: [number, number, number];
  /** 3D 可视化参数 */
  vizConfig?: {
    ringColor?: number;      // 光圈颜色 (默认 red-500/0xef4444)
    ringRadius?: number;     // 光圈半径 (默认根据 severity 映射)
    arrowDirection?: boolean;// 是否显示方向箭头
  };
}

export interface WealthZone {
  direction: number;    // 方位角度
  score: number;        // 0-100 催财指数
  reason: string;
}

export interface TrafficZone {
  direction: number;
  score: number;        // 0-100 人气指数
  reason: string;
}

/** 周边环境检测明细：一条实际观测到的道路/建筑要素 */
export interface EnvFinding {
  category: 'road' | 'building';
  label: string;          // 要素类型中文名（直路/弯道/高架/建筑/烟囱…）
  direction: number;      // 方位角 (0-360, 0=北)
  distance: number;       // 距离 (米)
  width?: number;         // 道路宽 (米)
  height?: number;        // 建筑高 (米)
  /** 命中的煞名（多个顿号分隔）；未命中为 undefined */
  shaHit?: string;
}

export interface ExternalShaResult {
  shaList: ExternalSha[];
  totalShaScore: number;       // 外煞总扣分
  baseScore: number;           // 基础分(100 + 外煞扣分)
  wealthZones: WealthZone[];   // 催财位
  trafficZones: TrafficZone[]; // 催人气位
  bestFacing: number;          // 最佳朝向角度
  overallAssessment: string;
  recommendations: string[];
  /** 输入数据质量：ok=道路/建筑充足；sparse=数据稀疏结论仅供参考；none=无周边数据无法评估 */
  dataQuality: 'ok' | 'sparse' | 'none';
  /** 周边环境检测明细：实际观测的道路/建筑要素及命中煞（UI 展示"检测了什么/多远/哪方位/有无影响"） */
  envFindings: EnvFinding[];
  /** 催人气位数据来源：measured=实测人流方向；theoretical=无人流数据时的理论默认 */
  trafficZonesSource: 'measured' | 'theoretical';
  /** B3281：数据精度/完整性注记汇总（阈值临界、OSM 粗化几何、稀疏覆盖——低精度 GIS 下的结论边界） */
  dataNotes?: string[];
}

export interface ExternalShaResultWith3D {
  result: ExternalShaResult;
  shaMarkers3D: ExternalSha3D[]; // 每个外煞带 position3D+vizConfig
}

export interface LocationContext {
  latitude: number;
  longitude: number;
  /** 周边道路数据 (简化：方向角 + 类型) */
  roads?: { angle: number; type: 'straight' | 'curved'; distance: number; width: number; kind?: 'surface' | 'elevated' | 'water'; confidence?: 'high' | 'medium' | 'low'; uncertaintyNote?: string; /** B3285：铁路（重罚路，沿用同一几何引擎但按铁路语义加等） */ rail?: boolean }[];
  /** 周边建筑 */
  buildings?: { angle: number; distance: number; height: number; hasCorner?: boolean; kind?: 'residential' | 'pole' | 'chimney' | 'overpass' | 'sharp_top' | 'tall'; offset?: boolean; buildingType?: string }[];
  /** 塔/杆类构筑物（保留原始 towerType，供电磁煞等扩展检测判定） */
  towers?: { angle: number; distance: number; towerType: string }[];
  /** 交通流量方向 */
  trafficFlow?: { angle: number; volume: 'high' | 'medium' | 'low'; distance?: number }[];
  /** 门店朝向 */
  facing: number; // 0-360
  /** R2-2: 手工标注外煞（非几何检测的煞型直接作为独立扣分标注） */
  manualShas?: { type: string; direction: number; distance: number }[];
  /**
   * 原始抓取数据统计（过滤/几何确认前）。门店面板等调用方传入后，
   * dataQuality 基于原始统计判定——避免「城市商圈抓取充足但 context 过滤后要素少」误报稀疏；
   * 未传时回退为按 context 层 roads+buildings 判定（兼容既有调用方与测试）。
   */
  dataStats?: {
    /** 抓取半径内原始道路要素数 */
    totalRoads: number;
    /** 抓取半径内原始建筑+POI 要素数 */
    totalBuildings: number;
    /** 抓取半径内绿地/公园要素数（景区识别：有绿地即视为环境数据存在） */
    totalGreenspaces?: number;
    /** 抓取半径（米） */
    radius?: number;
  };
}

// ═══════════════════════════════════════
// 煞气名称和描述
// ═══════════════════════════════════════

const SHA_INFO: Record<ShaType, { name: string; baseScore: number; remedy: string }> = {
  // ── 既有 6 种 ──
  road_rush: { name: '路冲煞', baseScore: -25, remedy: '门前设置屏风/花台/石狮化解，或调整大门角度避开直冲' },
  reverse_bow: { name: '反弓煞', baseScore: -20, remedy: '门口放置泰山石敢当，或用绿植遮挡弧形视线' },
  sky_cut: { name: '天斩煞', baseScore: -22, remedy: '悬挂铜钱/八卦镜，或用大型盆栽填补视觉空隙' },
  heart_pierce: { name: '穿心煞', baseScore: -28, remedy: '门口加设遮蓬/高大植栽阻隔煞气，重者建议另选位置' },
  wall_blade: { name: '壁刀煞', baseScore: -18, remedy: '在受煞方位放置圆叶植物或水晶球化解' },
  sharp_corner: { name: '尖角煞', baseScore: -18, remedy: '在对应方位悬挂凸面镜反射，或用屏风遮挡' },
  // ── R3-2 扩展形煞 ──
  sickle: { name: '镰刀煞', baseScore: -20, remedy: '密植高大乔木遮挡，或安放石敢当、山海镇' },
  spear: { name: '枪煞', baseScore: -22, remedy: '门内设玄关遮挡，或于受冲方位悬凸镜、置阔叶植物' },
  cut_foot: { name: '割脚煞', baseScore: -15, remedy: '于近水一侧筑矮墙缓冲，或以绿化带隔断' },
  fire_shape: { name: '火形煞', baseScore: -20, remedy: '受煞方位置水景/鱼缸以水克火，或用蓝黑色调化解' },
  overpass: { name: '天桥高架煞', baseScore: -18, remedy: '临桥面加装隔音+密植高树，室内以厚窗帘缓冲' },
  chimney: { name: '烟囱煞', baseScore: -14, remedy: '受煞方位置阔叶植物净化，窗户加装过滤纱并常闭' },
  // ── R3-2 扩展相煞 ──
  independent_peak: { name: '孤峰煞', baseScore: -12, remedy: '院落栽植成林、增设围合景观补砂，室内布局求稳重' },
  peeping_head: { name: '探头煞', baseScore: -16, remedy: '受探方位悬八卦凸镜，门户加固并增照明' },
  corner_gap: { name: '隔角煞', baseScore: -14, remedy: '受冲角部置圆润景观柔化，或悬山海镇' },
  lonely_tall: { name: '高压逼近煞', baseScore: -16, remedy: '受压方位增强照明与镜面扩展视觉，绿植引气' },
  // ── 外煞识别全面补全 ──
  white_tiger: { name: '白虎煞', baseScore: -14, remedy: '青龙位（左侧）加高柜或绿植抬升，白虎位保持整洁明亮以化解' },
  flying_blade: { name: '飞刃煞', baseScore: -16, remedy: '受刃方位悬挂凸面镜或山海镇，门前绿植缓冲' },
  centipede: { name: '蜈蚣煞', baseScore: -12, remedy: '受冲方位装设厚窗帘或百叶遮蔽，室内置圆形阔叶植物' },
  em_sha: { name: '电磁煞', baseScore: -14, remedy: '办公/卧床远离电磁源一侧，窗台放置大叶植物与水晶簇，必要时加装防辐射帘' },
  noise_sha: { name: '声煞', baseScore: -10, remedy: '临路侧加装隔音玻璃与厚窗帘，店内铺设地毯吸音' },
  light_sha: { name: '光煞', baseScore: -10, remedy: '受光方位加装遮光帘或贴防眩膜，店内置暖色照明平衡' },
  smell_sha: { name: '味煞', baseScore: -10, remedy: '加装新风/空气净化，受味方位常闭并密封门窗缝隙' },
};

// ═══════════════════════════════════════
// 核心计算
// ═══════════════════════════════════════

/** 评估外煞 */
export function assessExternalSha(context: LocationContext): ExternalShaResultWith3D {
  // Task0.2：缺省坐标 (0,0) 防御——静默空结果会让 UI 误判为“无数据”，
  // 应显式引导用户先设置真实坐标（选择城市/输入经纬度）
  if (context.latitude === 0 && context.longitude === 0) {
    return {
      result: {
        shaList: [],
        totalShaScore: 0,
        baseScore: 100,
        wealthZones: [],
        trafficZones: [],
        bestFacing: context.facing,
        overallAssessment: '坐标未设置，无法评估外部环境',
        recommendations: ['需设置真实坐标（选择城市或输入经纬度）后再评估外部环境'],
        dataQuality: 'none',
        envFindings: [],
        trafficZonesSource: 'theoretical',
      },
      shaMarkers3D: [],
    };
  }
  const shaList: ExternalSha[] = [];
  // B3281：数据精度/完整性注记（阈值临界/粗化几何——低精度 GIS 下的结论边界）
  const dataNotes: string[] = [];
  const shaMarkers3D: ExternalSha3D[] = [];
  const { facing, trafficFlow = [] } = context;
  // 防御：过滤无效距离要素（NaN/Infinity/<=0 为数据异常：distance=0 意味着要素与店铺坐标重合，
  // 几何煞检测会全部误判为最近距离高严重度；负距离使 distFactor>1 产生超限扣分；NaN 污染展示）
  const roads = (context.roads ?? []).filter(r => Number.isFinite(r.distance) && r.distance > 0);
  const buildings = (context.buildings ?? []).filter(b => Number.isFinite(b.distance) && b.distance > 0);

  // ─── 检测路冲煞 ───
  for (const road of roads) {
    if (road.type === 'straight') {
      // 直路且正对门面（角度差 < 25°，距离 < 150m —— 放宽以提升检出率）
      const angleDiff = Math.abs(normalizeAngle(road.angle - facing));
      if (angleDiff < 25 && road.distance < 150) {
        const severity = road.distance < 30 ? 'high' : road.distance < 80 ? 'medium' : 'low';
        const distFactor = 1 - (road.distance / 150);
        // B3285：铁路作重罚路——同一几何判据下加等（声/振/割断强于公路）
        const railBoost = road.rail ? 1.25 : 1;
        const existingShaObject = {
          type: 'road_rush',
          name: road.rail ? '铁路冲煞' : '路冲煞',
          direction: road.angle,
          distance: road.distance,
          severity,
          score: Math.max(-30, Math.round(SHA_INFO.road_rush.baseScore * distFactor * railBoost)),
          description: road.rail
            ? `正前方${road.distance}m 处有铁路直冲（轨道${road.width}m 带），主声振与割断（铁路作重罚路，现代标准）`
            : `正前方${road.distance}m 处有直路冲射，宽${road.width}m`,
          remedy: SHA_INFO.road_rush.remedy,
          ...(road.confidence ? { confidence: road.confidence } : {}),
          ...(road.uncertaintyNote ? { uncertaintyNote: road.uncertaintyNote } : {}),
        } as ExternalSha;
              
        // 添加到传统列表
        shaList.push(existingShaObject);
        // B3281：非高赖信度时汇总注记（供 UI 标注结论边界）
        if (road.confidence && road.confidence !== 'high' && road.uncertaintyNote) {
          dataNotes.push(`路冲煞（约${road.distance}m）：${road.uncertaintyNote}`);
        }
              
        // 构建 3D 可视化标记（假设门店中心为原点，朝向北）
        const facingRad = (context.facing * Math.PI) / 180;
        const x = Math.sin(facingRad) * road.distance;
        const z = -Math.cos(facingRad) * road.distance;
              
        shaMarkers3D.push({
          ...existingShaObject,
          position3D: [x, 0, z],
          vizConfig: {
            ringColor: 0xef4444, // 红色
            ringRadius: road.distance < 30 ? 1.5 : road.distance < 60 ? 1.2 : 1.0,
            arrowDirection: true,
          },
        });
      }
    }

    // 检测反弓煞
    if (road.type === 'curved') {
      const angleDiff = Math.abs(normalizeAngle(road.angle - facing));
      if (angleDiff < 55 && road.distance < 110) {
        const railBoost2 = road.rail ? 1.25 : 1;
        const existingShaObject = {
          type: 'reverse_bow',
          name: road.rail ? '铁路反弓煞' : '反弓煞',
          direction: road.angle,
          distance: road.distance,
          severity: road.distance < 30 ? 'high' : 'medium',
          score: Math.max(-30, Math.round(SHA_INFO.reverse_bow.baseScore * (1 - road.distance / 110) * railBoost2)),
          description: road.rail
            ? `${road.distance}m 处铁路弯道反弓面对门面（铁路作重罚路，现代标准）`
            : `${road.distance}m 处弯道反弓面对门面`,
          remedy: SHA_INFO.reverse_bow.remedy,
          ...(road.confidence ? { confidence: road.confidence } : {}),
          ...(road.uncertaintyNote ? { uncertaintyNote: road.uncertaintyNote } : {}),
        } as ExternalSha;
              
        shaList.push(existingShaObject);
        if (road.confidence && road.confidence !== 'high' && road.uncertaintyNote) {
          dataNotes.push(`反弓煞（约${road.distance}m）：${road.uncertaintyNote}`);
        }
              
        const facingRad = (context.facing * Math.PI) / 180;
        const x = Math.sin(facingRad) * road.distance;
        const z = -Math.cos(facingRad) * road.distance;
              
        shaMarkers3D.push({
          ...existingShaObject,
          position3D: [x, 0, z],
          vizConfig: {
            ringColor: road.distance < 30 ? 0xef4444 : 0xf97316, // 红/橙
            ringRadius: road.distance < 30 ? 1.5 : 1.2,
            arrowDirection: false,
          },
        });
      }
    }
  }

  // ─── 检测建筑相关煞 ───
  for (let i = 0; i < buildings.length; i++) {
    const bld = buildings[i];

    // 天斩煞：两栋建筑之间的窄缝对准
    for (let j = i + 1; j < buildings.length; j++) {
      const bld2 = buildings[j];
      const gap = Math.abs(normalizeAngle(bld.angle - bld2.angle));
      if (gap < 14 && bld.distance < 65 && bld2.distance < 65) {
        const avgDist = (bld.distance + bld2.distance) / 2;
        const existingSkyCut = {
          type: 'sky_cut',
          name: '天斩煞',
          direction: (bld.angle + bld2.angle) / 2,
          distance: avgDist,
          severity: avgDist < 25 ? 'high' : 'medium',
          score: Math.round(SHA_INFO.sky_cut.baseScore * (1 - avgDist / 65)),
          description: `两栋高楼间窄缝 (约${gap}°) 正对，距${avgDist.toFixed(0)}m`,
          remedy: SHA_INFO.sky_cut.remedy,
        } as ExternalSha;
                
        shaList.push(existingSkyCut);
                
        const facingRad = (context.facing * Math.PI) / 180;
        const x = Math.sin(facingRad) * avgDist;
        const z = -Math.cos(facingRad) * avgDist;
                
        shaMarkers3D.push({
          ...existingSkyCut,
          position3D: [x, 0, z],
          vizConfig: {
            ringColor: 0xf97316, // 橙色
            ringRadius: avgDist < 25 ? 1.5 : 1.2,
            arrowDirection: false,
          },
        });
      }
    }

    // 壁刀煞 / 尖角煞
    if (bld.hasCorner) {
      const angleDiff = Math.abs(normalizeAngle(bld.angle - facing));
      if (angleDiff < 40 && bld.distance < 55) {
        const existingCornerSha = {
          type: 'sharp_corner',
          name: '尖角煞',
          direction: bld.angle,
          distance: bld.distance,
          severity: bld.distance < 20 ? 'high' : 'medium',
          score: Math.round(SHA_INFO.sharp_corner.baseScore * (1 - bld.distance / 55)),
          description: `${bld.distance}m 处建筑尖角正对门面`,
          remedy: SHA_INFO.sharp_corner.remedy,
        } as ExternalSha;
              
        shaList.push(existingCornerSha);
              
        const facingRad = (context.facing * Math.PI) / 180;
        const x = Math.sin(facingRad) * bld.distance;
        const z = -Math.cos(facingRad) * bld.distance;
              
        shaMarkers3D.push({
          ...existingCornerSha,
          position3D: [x, 0, z],
          vizConfig: {
            ringColor: 0xef4444,
            ringRadius: bld.distance < 20 ? 1.5 : 1.2,
            arrowDirection: true,
          },
        });
      }
    }
  }

  // ─── R3-2: 扩展形煞/相煞几何检测 ───
  // 基于 sha_registry 中 detect='geo' 的煞型，补充 roads/buildings 几何检测

  // 道路相关扩展煞
  for (const road of roads) {
    const facingRad = (facing * Math.PI) / 180;
    const rx = Math.sin(facingRad) * road.distance;
    const rz = -Math.cos(facingRad) * road.distance;

    // 割脚煞：水流/道路紧贴宅基脚下（distance < 8m）
    if (road.distance < 8) {
      const info = SHA_INFO.cut_foot;
      const distFactor = Math.max(0.5, 1 - road.distance / 10);
      const sha: ExternalSha = {
        type: 'cut_foot', name: info.name, direction: road.angle, distance: road.distance,
        severity: 'medium', score: Math.round(info.baseScore * distFactor),
        description: `紧贴宅基${road.distance}m 处${road.kind === 'water' ? '水流' : '道路'}切过`,
        remedy: info.remedy,
      };
      shaList.push(sha);
      shaMarkers3D.push({ ...sha, position3D: [rx, 0, rz], vizConfig: { ringColor: 0xf97316, ringRadius: 1.2, arrowDirection: false } });
    }

    // 镰刀煞：弯曲高架桥/天桥形如镰刀
    if (road.type === 'curved' && road.kind === 'elevated' && road.distance < 80) {
      const angleDiff = Math.abs(normalizeAngle(road.angle - facing));
      if (angleDiff < 60) {
        const info = SHA_INFO.sickle;
        const distFactor = Math.max(0.3, 1 - road.distance / 80);
        const sha: ExternalSha = {
          type: 'sickle', name: info.name, direction: road.angle, distance: road.distance,
          severity: road.distance < 30 ? 'high' : 'medium',
          score: Math.round(info.baseScore * distFactor),
          description: `${road.distance}m 处弯曲高架形如镰刀横切`,
          remedy: info.remedy,
        };
        shaList.push(sha);
        shaMarkers3D.push({ ...sha, position3D: [rx, 0, rz], vizConfig: { ringColor: road.distance < 30 ? 0xef4444 : 0xf97316, ringRadius: road.distance < 30 ? 1.5 : 1.2, arrowDirection: true } });
      }
    }

    // 穿心煞：高架/天桥正对宅身中轴
    if (road.kind === 'elevated' && road.distance < 50) {
      const angleDiff = Math.abs(normalizeAngle(road.angle - facing));
      if (angleDiff < 20) {
        const info = SHA_INFO.heart_pierce;
        const distFactor = Math.max(0.3, 1 - road.distance / 50);
        const sha: ExternalSha = {
          type: 'heart_pierce', name: info.name, direction: road.angle, distance: road.distance,
          severity: road.distance < 20 ? 'high' : 'medium',
          score: Math.round(info.baseScore * distFactor),
          description: `${road.distance}m 处高架/天桥正对中轴穿心`,
          remedy: info.remedy,
        };
        shaList.push(sha);
        shaMarkers3D.push({ ...sha, position3D: [rx, 0, rz], vizConfig: { ringColor: road.distance < 20 ? 0xef4444 : 0xf97316, ringRadius: road.distance < 20 ? 1.5 : 1.2, arrowDirection: true } });
      }
    }
  }

  // 建筑相关扩展煞
  for (const bld of buildings) {
    const angleDiff = Math.abs(normalizeAngle(bld.angle - facing));
    const facingRad = (facing * Math.PI) / 180;
    const bx = Math.sin(facingRad) * bld.distance;
    const bz = -Math.cos(facingRad) * bld.distance;

    // 壁刀煞：邻楼侧墙正切（非尖角，距离近）
    if (!bld.hasCorner && bld.distance < 40 && angleDiff < 35) {
      const info = SHA_INFO.wall_blade;
      const distFactor = Math.max(0.3, 1 - bld.distance / 40);
      const sha: ExternalSha = {
        type: 'wall_blade', name: info.name, direction: bld.angle, distance: bld.distance,
        severity: bld.distance < 15 ? 'high' : 'medium',
        score: Math.round(info.baseScore * distFactor),
        description: `${bld.distance}m 处邻楼侧墙如刀刃正切`,
        remedy: info.remedy,
      };
      shaList.push(sha);
      shaMarkers3D.push({ ...sha, position3D: [bx, 0, bz], vizConfig: { ringColor: 0xf97316, ringRadius: bld.distance < 15 ? 1.5 : 1.2, arrowDirection: false } });
    }

    // 枪煞：电线杆/旗杆等直立长物
    // 枪煞：电线杆/旗杆/铁塔等直立长物（R8-3n4c 放宽：30→80m，塔类实测多在 30-80m）
    if (bld.kind === 'pole' && bld.distance < 80 && angleDiff < 35) {
      const info = SHA_INFO.spear;
      const distFactor = Math.max(0.3, 1 - bld.distance / 80);
      const sha: ExternalSha = {
        type: 'spear', name: info.name, direction: bld.angle, distance: bld.distance,
        severity: bld.distance < 10 ? 'high' : 'medium',
        score: Math.round(info.baseScore * distFactor),
        description: `${bld.distance}m 处杆柱如枪直指大门`,
        remedy: info.remedy,
      };
      shaList.push(sha);
      shaMarkers3D.push({ ...sha, position3D: [bx, 0, bz], vizConfig: { ringColor: bld.distance < 10 ? 0xef4444 : 0xf97316, ringRadius: bld.distance < 10 ? 1.5 : 1.2, arrowDirection: true } });
    }

    // 火形煞：尖顶建筑/变电塔
    // 火形煞：尖顶建筑/变电塔（50→80m，35→40°）
    if (bld.kind === 'sharp_top' && bld.distance < 80 && angleDiff < 40) {
      const info = SHA_INFO.fire_shape;
      const distFactor = Math.max(0.3, 1 - bld.distance / 80);
      const sha: ExternalSha = {
        type: 'fire_shape', name: info.name, direction: bld.angle, distance: bld.distance,
        severity: bld.distance < 20 ? 'high' : 'medium',
        score: Math.round(info.baseScore * distFactor),
        description: `${bld.distance}m 处火形尖顶建筑正对`,
        remedy: info.remedy,
      };
      shaList.push(sha);
      shaMarkers3D.push({ ...sha, position3D: [bx, 0, bz], vizConfig: { ringColor: bld.distance < 20 ? 0xef4444 : 0xf97316, ringRadius: bld.distance < 20 ? 1.5 : 1.2, arrowDirection: true } });
    }

    // 天桥高架煞
    if (bld.kind === 'overpass' && bld.distance < 45 && angleDiff < 40) {
      const info = SHA_INFO.overpass;
      const distFactor = Math.max(0.3, 1 - bld.distance / 45);
      const sha: ExternalSha = {
        type: 'overpass', name: info.name, direction: bld.angle, distance: bld.distance,
        severity: 'medium', score: Math.round(info.baseScore * distFactor),
        description: `${bld.distance}m 处天桥高架压迫`,
        remedy: info.remedy,
      };
      shaList.push(sha);
      shaMarkers3D.push({ ...sha, position3D: [bx, 0, bz], vizConfig: { ringColor: 0xf97316, ringRadius: 1.2, arrowDirection: false } });
    }

    // 烟囱煞
    // 烟囱煞（60→100m，30→40°：烟囱/钟楼实际高度下影响半径更大）
    if (bld.kind === 'chimney' && bld.distance < 100 && angleDiff < 40) {
      const info = SHA_INFO.chimney;
      const distFactor = Math.max(0.3, 1 - bld.distance / 100);
      const sha: ExternalSha = {
        type: 'chimney', name: info.name, direction: bld.angle, distance: bld.distance,
        severity: bld.distance < 20 ? 'high' : 'medium',
        score: Math.round(info.baseScore * distFactor),
        description: `${bld.distance}m 处高耸烟囱正对`,
        remedy: info.remedy,
      };
      shaList.push(sha);
      shaMarkers3D.push({ ...sha, position3D: [bx, 0, bz], vizConfig: { ringColor: 0xf97316, ringRadius: 1.2, arrowDirection: false } });
    }

    // 探头煞：后方/侧方高楼探出
    if (bld.offset && bld.distance < 50 && angleDiff > 60) {
      const info = SHA_INFO.peeping_head;
      const distFactor = Math.max(0.3, 1 - bld.distance / 50);
      const sha: ExternalSha = {
        type: 'peeping_head', name: info.name, direction: bld.angle, distance: bld.distance,
        severity: 'medium', score: Math.round(info.baseScore * distFactor),
        description: `侧后方${bld.distance}m 处高楼探出如窥`,
        remedy: info.remedy,
      };
      shaList.push(sha);
      shaMarkers3D.push({ ...sha, position3D: [bx, 0, bz], vizConfig: { ringColor: 0xf97316, ringRadius: 1.2, arrowDirection: false } });
    }

    // 隔角煞：斜对角邻楼墙角（40°-75°斜角）
    if (bld.hasCorner && bld.distance < 40 && angleDiff >= 40 && angleDiff < 75) {
      const info = SHA_INFO.corner_gap;
      const distFactor = Math.max(0.3, 1 - bld.distance / 40);
      const sha: ExternalSha = {
        type: 'corner_gap', name: info.name, direction: bld.angle, distance: bld.distance,
        severity: 'medium', score: Math.round(info.baseScore * distFactor),
        description: `斜对角${bld.distance}m 处邻楼墙角隔街相冲`,
        remedy: info.remedy,
      };
      shaList.push(sha);
      shaMarkers3D.push({ ...sha, position3D: [bx, 0, bz], vizConfig: { ringColor: 0xf97316, ringRadius: 1.2, arrowDirection: false } });
    }

    // 高压逼近煞：紧邻超高楼
    if ((bld.kind === 'tall' || bld.height > 50) && bld.distance < 15) {
      const info = SHA_INFO.lonely_tall;
      const distFactor = Math.max(0.5, 1 - bld.distance / 15);
      const sha: ExternalSha = {
        type: 'lonely_tall', name: info.name, direction: bld.angle, distance: bld.distance,
        severity: 'high', score: Math.round(info.baseScore * distFactor),
        description: `紧邻${bld.distance}m 超高楼（高${bld.height}m）压迫`,
        remedy: info.remedy,
      };
      shaList.push(sha);
      shaMarkers3D.push({ ...sha, position3D: [bx, 0, bz], vizConfig: { ringColor: 0xef4444, ringRadius: 1.5, arrowDirection: false } });
    }
  }

  // 孤峰煞：有周边道路但无建筑相护（排除 dataQuality='none' 的纯数据缺失场景）
  if (buildings.length === 0 && roads.length > 0) {
    const info = SHA_INFO.independent_peak;
    const sha: ExternalSha = {
      type: 'independent_peak', name: info.name, direction: facing, distance: 0,
      severity: 'low', score: info.baseScore,
      description: '本宅孤高一栋，四周无楼相护',
      remedy: info.remedy,
    };
    shaList.push(sha);
    shaMarkers3D.push({ ...sha, position3D: [0, 0, 0], vizConfig: { ringColor: 0xeab308, ringRadius: 1.0, arrowDirection: false } });
  }

  // ─── R2-2: 处理手工标注外煞 ───
  // 全部煞型（manual + geo）均可作为独立扣分标注添加到 shaList：
  // 手工标注是用户明确确认的实际存在煞（含方向/距离），其优先级高于几何推断——
  // 数据不足（OSM 稀疏/网络失败）时手工标注是唯一证据，不再被 detect==='geo' 过滤丢弃。
  // 若几何检测已命中同型煞，仅口径略重（几何近似 + 人工确认双重证据），可接受。
  // ─── R8-3: 手工标注距离有效性 ───
  // 不同煞型存在「有效影响距离」：超过该距离即使方向/形态符合也不构成实际影响
  // （如 706km 外的割脚煞纯属数据错误）。超限标注拒识不参与扣分，并在
  // recommendations 显式提示「无实际影响」，避免荒谬距离造成误扣分与 3D 飞出场景。
  const MANUAL_MAX_DIST_BY_SHA: Record<string, number> = {
    // 近身形煞：紧贴宅基/贴身而立，有效距离短
    cut_foot: 15, lonely_tall: 15, spear: 30,
    wall_blade: 40, corner_gap: 40, overpass: 45,
    heart_pierce: 50, fire_shape: 50, peeping_head: 50,
    sharp_corner: 55, chimney: 60, sky_cut: 65,
    sickle: 80, reverse_bow: 110, road_rush: 150,
    // 无形环境煞（声光味/电磁/白虎/飞刃）：感知范围放宽
    noise_sha: 200, light_sha: 150, em_sha: 150,
    smell_sha: 100, white_tiger: 100, flying_blade: 100,
    centipede: 50,
    // 无距离概念（环绕四周）：distance=0 表示整体环境，跳过校验
    independent_peak: 0, low_lying: 0,
  };
  const MANUAL_MAX_DIST_FALLBACK = 150;
  const rejectedShaNotes: string[] = [];
  if (context.manualShas && context.manualShas.length > 0) {
    for (const m of context.manualShas) {
      const spec = getShaSpec(m.type);
      if (!spec) continue;
      const maxDist = MANUAL_MAX_DIST_BY_SHA[m.type] ?? MANUAL_MAX_DIST_FALLBACK;
      if (maxDist > 0 && m.distance > maxDist) {
        // 距离超限：超出该煞型有效影响范围，拒绝计入扣分，仅作提示
        rejectedShaNotes.push(`${Math.round(m.distance)}m 外${spec.name}：超出有效影响距离（≤${maxDist}m），判定无实际影响`);
        continue;
      }
      if (!Number.isFinite(m.distance) || m.distance <= 0) {
        rejectedShaNotes.push(`${spec.name}：距离无效（${m.distance}），已忽略不计分`);
        continue;
      }
      const distFactor = Math.max(0.3, 1 - m.distance / 100);
      const sha: ExternalSha = {
        type: spec.type as ShaType,
        name: spec.name,
        direction: m.direction,
        distance: m.distance,
        severity: spec.severity,
        score: Math.round(spec.baseScore * distFactor),
        description: `${m.distance}m 处${spec.name}：${spec.description}`,
        remedy: spec.remedy,
      };
      shaList.push(sha);
      // 3D 标记：距离钳制到场景可视范围（120m），避免超远标记飞出 3D 场景
      const clmpDist = Math.min(m.distance, 120);
      const facingRad = (context.facing * Math.PI) / 180;
      const x = Math.sin(facingRad) * clmpDist;
      const z = -Math.cos(facingRad) * clmpDist;
      shaMarkers3D.push({
        ...sha,
        position3D: [x, 0, z],
        vizConfig: {
          ringColor: spec.severity === 'high' ? 0xef4444 : spec.severity === 'medium' ? 0xf97316 : 0xeab308,
          ringRadius: spec.severity === 'high' ? 1.5 : 1.2,
          arrowDirection: true,
        },
      });
    }
  }

  // ─── 外煞识别全面补全（白虎/飞刃/蜈蚣/电磁/声/光/味）───
  // 纯函数聚合检测 → 与基础煞同方位冲突时去重（保留罚分最高者，被压制者仅记提示）
  try {
    const extHits = collectExtendedShaHits({
      buildings: buildings.map(b => ({
        angle: b.angle, distance: b.distance, height: b.height,
        hasCorner: b.hasCorner, kind: b.kind, buildingType: b.buildingType,
      })),
      towers: context.towers,
      trafficFlow: context.trafficFlow,
      facing,
    });
    const sevFactor = (sev: 'high' | 'medium' | 'low') => (sev === 'high' ? 1 : sev === 'medium' ? 0.7 : 0.4);
    for (const h of extHits) {
      const info = SHA_INFO[h.type];
      const score = Math.round(info.baseScore * sevFactor(h.severity));
      const clash = shaList.find(s2 => Math.abs(normalizeAngle(s2.direction - h.direction)) < 10);
      if (clash && Math.abs(clash.score) >= Math.abs(score)) {
        rejectedShaNotes.push(`${info.name}（${h.description}）：与已判定的${clash.name}同方位，去重不重复扣分`);
        continue;
      }
      const sha: ExternalSha = {
        type: h.type, name: info.name, direction: h.direction, distance: h.distance,
        severity: h.severity === 'high' ? 'high' : 'medium',
        score, description: h.description, remedy: info.remedy,
      };
      shaList.push(sha);
      const fx = Math.sin((h.direction * Math.PI) / 180) * Math.min(h.distance, 120);
      const fz = -Math.cos((h.direction * Math.PI) / 180) * Math.min(h.distance, 120);
      shaMarkers3D.push({
        ...sha, position3D: [fx, 0, fz],
        vizConfig: { ringColor: h.severity === 'high' ? 0xef4444 : 0xf97316, ringRadius: 1.3, arrowDirection: true },
      });
    }
  } catch { /* 扩展检测异常不阻断主链 */ }

  // ─── 周边环境检测明细 ───
  // 把实际观测到的道路/建筑要素全部列出（含方位/距离/命中煞），
  // 供 UI 展示"检测了什么、多远、哪个方位、有无影响"，避免无煞即满分且无据可查
  const envFindings: EnvFinding[] = [];
  // 煞型→明细归类（评审 Round1 FIX-5：新煞型补入使明细行 shaHit 能显示煞名）
  // 建筑类含白虎/飞刃/蜈蚣/光/味（来源 buildings）与电磁（来源 towers，已并入 buildings 映射）；
  // 噪声来源 trafficFlow（车流），按道路方位匹配归入道路类
  const ROAD_SHA_TYPES = ['road_rush', 'reverse_bow', 'cut_foot', 'sickle', 'heart_pierce', 'noise_sha'];
  const BLD_SHA_TYPES = ['sky_cut', 'wall_blade', 'sharp_corner', 'spear', 'fire_shape',
    'overpass', 'chimney', 'peeping_head', 'corner_gap', 'lonely_tall',
    'white_tiger', 'flying_blade', 'centipede', 'light_sha', 'smell_sha', 'em_sha'];
  for (const road of roads) {
    const hit = shaList.filter(s =>
      ROAD_SHA_TYPES.includes(s.type) && Math.abs(normalizeAngle(s.direction - road.angle)) < 15)
      .map(s => s.name).join('、');
    envFindings.push({
      category: 'road',
      label: road.kind === 'elevated'
        ? (road.type === 'curved' ? '弯曲高架' : '高架/天桥')
        : road.kind === 'water' ? '水流' : road.type === 'curved' ? '弯道' : '直路',
      direction: road.angle,
      distance: road.distance,
      width: road.width,
      shaHit: hit || undefined,
    });
  }
  for (const bld of buildings) {
    const hit = shaList.filter(s =>
      BLD_SHA_TYPES.includes(s.type) && Math.abs(normalizeAngle(s.direction - bld.angle)) < 15)
      .map(s => s.name).join('、');
    envFindings.push({
      category: 'building',
      label: bld.kind === 'pole' ? '杆柱' :
        bld.kind === 'chimney' ? '烟囱' :
        bld.kind === 'overpass' ? '天桥/高架' :
        bld.kind === 'sharp_top' ? '尖顶建筑' :
        bld.kind === 'tall' ? '高楼' : bld.hasCorner ? '尖角建筑' : '建筑',
      direction: bld.angle,
      distance: bld.distance,
      height: bld.height,
      shaHit: hit || undefined,
    });
  }

  // ─── 计算催财位 ───
  const wealthZones: WealthZone[] = [];
  // 基于五行/八卦理论：生气方、天医方最利催财
  // 简化：以门面朝向为基准，左前45°和右前45°为财位
  wealthZones.push({
    direction: normalizeAngle360(facing - 45),
    score: 85,
    reason: '左前方青龙位，利于聚财纳气',
  });
  wealthZones.push({
    direction: normalizeAngle360(facing + 45),
    score: 75,
    reason: '右前方白虎位，利于守财蓄财',
  });
  // 正对面也是财气来路
  wealthZones.push({
    direction: facing,
    score: 90,
    reason: '正面明堂开阔，财气直入',
  });

  // ─── 计算催人气位 ───
  // trafficZonesSource 标注分数来源：实测人流数据 vs 无数据时的理论默认，避免"恒 80 分"误导
  const trafficZones: TrafficZone[] = [];
  let trafficZonesSource: 'measured' | 'theoretical' = 'theoretical';
  if (trafficFlow.length > 0) {
    trafficZonesSource = 'measured';
    for (const flow of trafficFlow) {
      const score = flow.volume === 'high' ? 90 : flow.volume === 'medium' ? 65 : 40;
      trafficZones.push({
        direction: flow.angle,
        score,
        reason: `${flow.volume === 'high' ? '主干道' : flow.volume === 'medium' ? '次干道' : '支路'}人流方向（实测）`,
      });
    }
  } else {
    // 默认：门面正前方为最佳人气位（理论默认，非实测）
    trafficZones.push({
      direction: facing,
      score: 80,
      reason: '门面正前方（理论默认，未检测到人流数据）',
    });
  }

  // ─── 计算最佳朝向 ───
  // 避开所有煞的方向，选择人气最高的方向
  let bestFacing = facing;
  if (shaList.length > 0) {
    // 尝试偏转避煞
    const shaAngles = shaList.map(s => s.direction);
    for (let offset = 0; offset <= 90; offset += 15) {
      const candidate1 = normalizeAngle360(facing + offset);
      const candidate2 = normalizeAngle360(facing - offset);
      const isClean1 = shaAngles.every(a => Math.abs(normalizeAngle(a - candidate1)) > 20);
      const isClean2 = shaAngles.every(a => Math.abs(normalizeAngle(a - candidate2)) > 20);
      if (isClean1) { bestFacing = candidate1; break; }
      if (isClean2) { bestFacing = candidate2; break; }
    }
  }

  // ─── 数据质量判定 ───
  // OSM 等数据源可能返回空/稀疏，需显式分级供 UI 避免"无数据恒 100 分"误导。
  // 有 dataStats（原始抓取统计）时优先按原始数据判定：城市商圈抓取充足但
  // context 过滤后要素少（如仅路冲/反弓道路入列）不应误判稀疏；绿地充足则视为
  // 景区/公园环境（环境空旷 ≠ 数据缺失）。未传 dataStats 回退旧逻辑。
  const featureCount = roads.length + buildings.length;
  let dataQuality: 'ok' | 'sparse' | 'none';
  if (context.dataStats) {
    const st = context.dataStats;
    const rawCount = st.totalRoads + (st.totalBuildings ?? 0);
    dataQuality = rawCount === 0 && (st.totalGreenspaces ?? 0) === 0
      ? 'none'
      : rawCount >= 3 || (st.totalGreenspaces ?? 0) >= 1 ? 'ok' : 'sparse';
  } else {
    dataQuality = featureCount === 0 ? 'none' : featureCount < 3 ? 'sparse' : 'ok';
  }

  // ─── 汇总 ───
  const totalShaScore = shaList.reduce((sum, s) => sum + s.score, 0);
  const baseScore = Math.max(20, 100 + totalShaScore);

  const recommendations: string[] = [];
  if (shaList.length === 0) {
    recommendations.push('周边环境良好，无明显外煞');
  } else {
    for (const sha of shaList.filter(s => s.severity === 'high')) {
      recommendations.push(`【重要】${sha.name}: ${sha.remedy}`);
    }
    for (const sha of shaList.filter(s => s.severity === 'medium')) {
      recommendations.push(`${sha.name}: ${sha.remedy}`);
    }
  }
  // R8-3: 距离超限被拒识的手工标注提示（让用户明白为何未计入扣分）
  if (rejectedShaNotes.length > 0) {
    recommendations.push(...rejectedShaNotes);
  }
  if (bestFacing !== facing) {
    recommendations.push(`建议门面朝向调整至${bestFacing.toFixed(0)}°以避开外煞`);
  }

  const overallAssessment = baseScore >= 80 ? '选址优良，外部环境和谐' :
    baseScore >= 60 ? '选址尚可，有轻微煞气需化解' :
    baseScore >= 40 ? '选址一般，存在较多外煞，需重点化解' :
    '选址不佳，外煞严重，建议另选位置';

  return { result: {
    shaList,
    totalShaScore,
    baseScore,
    wealthZones,
    trafficZones,
    bestFacing,
    overallAssessment,
    recommendations,
    dataQuality,
    envFindings,
    ...(dataNotes.length > 0 ? { dataNotes: [...new Set(dataNotes)] } : {}),
    trafficZonesSource,
  }, shaMarkers3D };
}

// ═══════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════

/** 归一化角度差到 -180 ~ 180 */
function normalizeAngle(angle: number): number {
  while (angle > 180) angle -= 360;
  while (angle < -180) angle += 360;
  return angle;
}

/** 归一化角度到 0-360 */
function normalizeAngle360(angle: number): number {
  while (angle < 0) angle += 360;
  while (angle >= 360) angle -= 360;
  return angle;
}
