/**
 * 外煞识别引擎
 *
 * 根据环境描述和方位信息，识别阳宅外部形煞并评估风险等级。
 * 支持路冲、尖角煞、反弓煞、桥煞、塔煞、井煞、电杆煞、田角煞、镰刀煞、穿心煞等。
 */

import type { WaishaResult } from '../types';

// ===== 外煞类型定义 =====

export interface WaishaType {
  name: string;           // 煞名
  keywords: string[];     // 识别关键词
  severity: 1 | 2 | 3 | 4 | 5;
  element: string;        // 五行属性
  affectedDirections: 'facing' | 'sitting' | 'all';
  description: string;    // 描述
  huajieMethod: string;   // 化解方法
}

// ===== 环境特征输入 =====

export interface EnvironmentFeature {
  type: string;           // 特征类型（路/建筑/水体/桥/塔等）
  direction: string;      // 所在方位（二十四山）
  distance?: number;      // 距离（米，可选）
  description?: string;   // 补充描述
}

// ===== 预定义外煞类型库 =====

const WAISHA_TYPES: WaishaType[] = [
  {
    name: '路冲',
    keywords: ['直路', '大路', '对冲', '直冲', '马路冲', '道路直冲'],
    severity: 4,
    element: '木',
    affectedDirections: 'facing',
    description: '道路直冲宅前，气流急速，主破财、血光、官非。',
    huajieMethod: '立泰山石敢当于冲路方向，设屏风或玄关遮挡。',
  },
  {
    name: '尖角煞',
    keywords: ['尖角', '屋角', '墙角', '楼角', '三角形', '锐角'],
    severity: 3,
    element: '火',
    affectedDirections: 'all',
    description: '邻近建筑尖角正对宅身，主口舌是非、疾病。',
    huajieMethod: '悬挂八卦凸镜反射煞气，或摆放阔叶植物化煞。',
  },
  {
    name: '反弓煞',
    keywords: ['反弓', '弧形', '弯曲外侧', '弓背', '路弯外侧'],
    severity: 4,
    element: '水',
    affectedDirections: 'facing',
    description: '道路或水流呈弧形且宅位于弯曲外侧，主破财、人丁不旺。',
    huajieMethod: '于反弓方安置泰山石敢当，种植高大树木缓冲气流。',
  },
  {
    name: '桥煞',
    keywords: ['桥', '天桥', '高架', '立交桥', '过街天桥'],
    severity: 3,
    element: '金',
    affectedDirections: 'all',
    description: '桥梁或高架道路临近住宅，主气场不稳、精神紧张。',
    huajieMethod: '面对桥方挂珠帘或屏风，安放铜葫芦收煞。',
  },
  {
    name: '塔煞',
    keywords: ['塔', '铁塔', '电塔', '信号塔', '烟囱'],
    severity: 3,
    element: '火',
    affectedDirections: 'all',
    description: '宅外可见高塔或烟囱，主目疾、心脑血管疾病。',
    huajieMethod: '于塔方向摆放水晶球或鱼缸，以水克火化解。',
  },
  {
    name: '井煞',
    keywords: ['井', '水井', '窨井', '下水道口', '排污口'],
    severity: 2,
    element: '水',
    affectedDirections: 'facing',
    description: '宅前有井或窨井盖，主漏财、暗耗。',
    huajieMethod: '井盖覆盖铜板，或于井旁安放石狮子镇煞。',
  },
  {
    name: '电杆煞',
    keywords: ['电杆', '灯柱', '旗杆', '电线杆', '立柱'],
    severity: 2,
    element: '木',
    affectedDirections: 'facing',
    description: '门前有电线杆或灯柱直立，主口舌、眼疾。',
    huajieMethod: '门前摆放圆叶盆栽遮挡，或挂五帝钱化解。',
  },
  {
    name: '田角煞',
    keywords: ['田角', '墙角', '直角', '梯田角', '地角'],
    severity: 2,
    element: '土',
    affectedDirections: 'all',
    description: '邻近田地或地块直角正对宅身，主暗耗、小口不利。',
    huajieMethod: '于角冲方摆放圆形石器或种植圆形灌木化煞。',
  },
  {
    name: '镰刀煞',
    keywords: ['镰刀', '弧形路', '弯道', '急弯', '镰刀路'],
    severity: 4,
    element: '金',
    affectedDirections: 'facing',
    description: '道路呈弧形如镰刀状切过宅前，主伤灾、破财。',
    huajieMethod: '安置泰山石敢当，并在门前种植绿篱缓冲。',
  },
  {
    name: '穿心煞',
    keywords: ['穿心', '直穿', '对穿', '通透', '前后直通'],
    severity: 5,
    element: '火',
    affectedDirections: 'all',
    description: '宅前后门或窗直线贯通，气流直穿而过，主大破财、伤丁。',
    huajieMethod: '设屏风或玄关隔断气流，使气曲行而入。',
  },
  {
    name: '割脚煞',
    keywords: ['割脚', '贴水', '水近', '水边', '河边'],
    severity: 3,
    element: '水',
    affectedDirections: 'facing',
    description: '宅基紧贴水流或道路边缘，主根基不稳、财运起伏。',
    huajieMethod: '在宅基临水方筑高台或安放镇宅石。',
  },
  {
    name: '探头煞',
    keywords: ['探头', '露脸', '半露', '突出', '凸出物'],
    severity: 2,
    element: '土',
    affectedDirections: 'all',
    description: '邻近建筑有物体突出探头朝向本宅，主小人、盗贼。',
    huajieMethod: '悬挂八卦镜或安放貔貅对着探头方化解。',
  },
  {
    name: '孤峰煞',
    keywords: ['孤峰', '孤高', '独高', '四周低', '孤立'],
    severity: 3,
    element: '风',
    affectedDirections: 'all',
    description: '住宅独高于四周建筑，主孤寡、人缘差、漏财。',
    huajieMethod: '在住宅四方安放镇宅之物，或于屋顶摆放聚气之物。',
  },
  {
    name: '衙前庙后煞',
    keywords: ['衙门', '官府', '法院', '庙', '寺庙', '教堂'],
    severity: 3,
    element: '火',
    affectedDirections: 'all',
    description: '宅近官府衙门前方或寺庙后方，主官非、精神不安。',
    huajieMethod: '安屏风遮挡，或摆放文昌塔化煞为文运。',
  },
  {
    name: '天斩煞',
    keywords: ['天斩', '两楼间', '狭缝', '窄巷', '风道'],
    severity: 4,
    element: '金',
    affectedDirections: 'facing',
    description: '两栋高楼之间狭窄缝隙正对住宅，主血光、破财。',
    huajieMethod: '面对缝隙方安放铜貔貅或石敢当，挂珠帘遮挡。',
  },
];

// ===== 二十四山方位索引 =====

const DIRECTION_MAP: Record<string, number> = {
  '壬': 0, '子': 1, '癸': 2,
  '丑': 3, '艮': 4, '寅': 5,
  '甲': 6, '卯': 7, '乙': 8,
  '辰': 9, '巽': 10, '巳': 11,
  '丙': 12, '午': 13, '丁': 14,
  '未': 15, '坤': 16, '申': 17,
  '庚': 18, '酉': 19, '辛': 20,
  '戌': 21, '乾': 22, '亥': 23,
};

/**
 * 获取二十四山索引（0-23），未知返回 -1
 */
function getDirectionIndex(dir: string): number {
  return DIRECTION_MAP[dir] ?? -1;
}

/**
 * 判断两个方位是否对冲（相隔约180度，即索引差约12）
 */
function isOpposite(dir1: string, dir2: string): boolean {
  const i1 = getDirectionIndex(dir1);
  const i2 = getDirectionIndex(dir2);
  if (i1 < 0 || i2 < 0) return false;
  const diff = Math.abs(i1 - i2);
  return diff === 12 || diff === 11 || diff === 13;
}

/**
 * 关键词匹配：检查环境描述或特征描述中是否包含某外煞的关键词
 */
function matchKeywords(
  waishaType: WaishaType,
  envDesc: string,
  features: EnvironmentFeature[],
): boolean {
  const searchText = (envDesc + ' ' + features.map(f => f.type + ' ' + (f.description ?? '')).join(' ')).toLowerCase();
  return waishaType.keywords.some(kw => searchText.includes(kw));
}

/**
 * 确定外煞影响的方位
 */
function determineDirection(
  waishaType: WaishaType,
  facingDirection: string,
  features: EnvironmentFeature[],
  envDesc: string,
): string {
  // 优先从已知特征中获取方位
  for (const feat of features) {
    const featText = (feat.type + ' ' + (feat.description ?? '')).toLowerCase();
    if (waishaType.keywords.some(kw => featText.includes(kw))) {
      return feat.direction;
    }
  }
  // 根据煞的影响方向类型推断
  if (waishaType.affectedDirections === 'facing') return facingDirection;
  if (waishaType.affectedDirections === 'sitting') return '';
  return facingDirection;
}

// ===== 主函数 =====

/**
 * 外煞识别主函数
 *
 * 根据朝向、环境描述和已知外物特征列表，返回匹配的外煞结果。
 *
 * @param facingDirection 朝向（二十四山之一）
 * @param environmentDescription 环境文字描述
 * @param knownFeatures 可选的已知环境特征列表
 * @returns 外煞识别结果
 */
export function identifyWaisha(
  facingDirection: string,
  environmentDescription: string,
  knownFeatures?: EnvironmentFeature[],
): WaishaResult {
  const features = knownFeatures ?? [];
  const identified: WaishaResult['identified'] = [];

  for (const waishaType of WAISHA_TYPES) {
    // 关键词匹配
    if (!matchKeywords(waishaType, environmentDescription, features)) continue;

    const direction = determineDirection(waishaType, facingDirection, features, environmentDescription);

    // 对冲方位加重严重度
    let effectiveSeverity = waishaType.severity;
    if (direction && facingDirection && isOpposite(direction, facingDirection)) {
      effectiveSeverity = Math.min(5, effectiveSeverity + 1) as 1 | 2 | 3 | 4 | 5;
    }

    identified.push({
      name: waishaType.name,
      direction: direction || facingDirection,
      severity: effectiveSeverity,
      description: waishaType.description,
    });
  }

  // 计算总风险值与等级
  const totalRisk = identified.reduce((sum, item) => sum + item.severity, 0);
  let riskLevel: 'low' | 'medium' | 'high';
  if (totalRisk <= 5) {
    riskLevel = 'low';
  } else if (totalRisk <= 12) {
    riskLevel = 'medium';
  } else {
    riskLevel = 'high';
  }

  return { identified, totalRisk, riskLevel };
}

/**
 * 获取所有已定义的外煞类型列表
 */
export function getWaishaTypes(): ReadonlyArray<WaishaType> {
  return WAISHA_TYPES;
}

/**
 * 按煞名查询外煞类型
 */
export function getWaishaByName(name: string): WaishaType | undefined {
  return WAISHA_TYPES.find(w => w.name === name);
}
