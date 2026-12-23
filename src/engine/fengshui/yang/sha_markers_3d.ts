/**
 * 3D煞位标注系统 v1.0
 *
 * 在Three.js 3D场景中标注所有风水吉凶位：
 * 1. 八宅吉凶位（生气/延年/天医/伏位/五鬼/六煞/祸害/绝命）
 * 2. 九星飞泊方位（已有，本模块补充文字密度优化）
 * 3. 紫白飞星流年叠加（动态年份）
 * 4. 流年煞（五黄/二黑/三煞/太岁）红色警告
 * 5. 坐向煞（曜煞/正曜/零曜）方位标注
 *
 * 集成到 DigitalTwinEngine 的 'sha' 图层
 */

import * as THREE from 'three';
import { analyzeLiunianShenshaByYear } from './liunian_shensha';
import { getGanZhiForYear, calcYearFlyingStar } from './liunian_data';
import { MOUNTAIN_DEGREES } from '../constants';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface ShaMarker3D {
  /** 方位名称（如：正北、东北…） */
  direction: string;
  /** 3D位置（场景坐标） */
  position: { x: number; y: number; z: number };
  /** 标注类型（liunian_ji=流年吉星） */
  category: 'bazhai' | 'jiuxing' | 'zibai' | 'liunian_sha' | 'liunian_ji' | 'zuoxiang_sha';
  /** 吉凶等级: 1=大吉 ~ 4=中吉 ~ 5=中凶 ~ 8=大凶 */
  level: number;
  /** 标注文字 */
  label: string;
  /** 副标题说明 */
  sublabel?: string;
  /** 颜色 */
  color: number;
  /** 是否为警告（红色闪烁） */
  isWarning: boolean;
}

// ═══════════════════════════════════════
// 八宅吉凶位数据
// ═══════════════════════════════════════

/** 八宅游年变卦序 */
const BAZHAI_SEQUENCE: Record<string, { name: string; level: number; color: number }> = {
  '生气': { name: '生气', level: 1, color: 0x00FF00 },
  '延年': { name: '延年', level: 2, color: 0x00CC00 },
  '天医': { name: '天医', level: 3, color: 0x66FF66 },
  '伏位': { name: '伏位', level: 4, color: 0xCCFFCC },
  '五鬼': { name: '五鬼', level: 7, color: 0xFF0000 },
  '六煞': { name: '六煞', level: 6, color: 0xFF6600 },
  '祸害': { name: '祸害', level: 5, color: 0xFFAA00 },
  '绝命': { name: '绝命', level: 8, color: 0x990000 },
};

/** 坐山→各方位的八宅吉凶 */
const BAZHAI_MAP: Record<string, string[]> = {
  // 东四命宅：坎、离、震、巽
  '子': ['伏位', '五鬼', '天医', '六煞', '延年', '祸害', '生气', '绝命'], // 坎宅
  '午': ['五鬼', '伏位', '六煞', '天医', '祸害', '延年', '绝命', '生气'], // 离宅
  '卯': ['天医', '六煞', '伏位', '五鬼', '生气', '绝命', '延年', '祸害'], // 震宅
  '巽': ['六煞', '天医', '五鬼', '伏位', '绝命', '生气', '祸害', '延年'], // 巽宅
  // 西四命宅：乾、坤、艮、兑
  '乾': ['延年', '祸害', '生气', '绝命', '伏位', '五鬼', '天医', '六煞'], // 乾宅
  '坤': ['祸害', '延年', '绝命', '生气', '五鬼', '伏位', '六煞', '天医'], // 坤宅
  '艮': ['生气', '绝命', '延年', '祸害', '天医', '六煞', '伏位', '五鬼'], // 艮宅
  '酉': ['绝命', '生气', '祸害', '延年', '六煞', '天医', '五鬼', '伏位'], // 兑宅
};

/** 八方位顺序（北开始顺时针） */
const EIGHT_DIRS = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'];

/** 八方位角度 */
const DIR_ANGLES: Record<string, number> = {
  '正北': 0, '东北': 45, '正东': 90, '东南': 135,
  '正南': 180, '西南': 225, '正西': 270, '西北': 315,
};

// ═══════════════════════════════════════
// 流年煞计算
// ═══════════════════════════════════════

/** 五黄所在方位（按年份洛书入中计算） */
function getWuHuangDirection(year: number): string {
  // 简化计算：五黄的运行轨迹 (2024年在正东)
  const sequence = ['正南', '正北', '西南', '正东', '东南', '中宫', '西北', '正西', '东北'];
  // B3884：年份非法（NaN/Infinity）时 `idx` 是 NaN ⇒ 原来落「中宫」（一条具体结论）。现在返回空串=未判定。
  if (!Number.isFinite(year)) return '';
  const idx = ((year - 2024 + 900) % 9 + 9) % 9;
  return sequence[idx] ?? '';
}

/** 二黑病符方位 */
function getErHeiDirection(year: number): string {
  const sequence = ['正西', '东北', '正南', '正北', '西南', '正东', '东南', '中宫', '西北'];
  if (!Number.isFinite(year)) return ''; // B3884：同上（非法年份不落「中宫」）
  const idx = ((year - 2024 + 900) % 9 + 9) % 9;
  return sequence[idx] ?? '';
}

/** 三煞方位（按年支） */
function getSanShaDirection(year: number): string {
  // B3904：与 B3884 同族 —— 旧写法（`(year-4)%12` 负值 + 末尾 `return '正东'`）会把
  // "算不出来"当成**正东三煞**。现在：非有限数 / 越界一律返回空串（未判定）。
  if (!Number.isFinite(year)) return '';
  const zhiBranch = (((year - 4) % 12) + 12) % 12;
  // 申子辰年煞在南方，寅午戌年煞在北方，亥卯未年煞在西方，巳酉丑年煞在东方
  if ([0, 4, 8].includes(zhiBranch)) return '正南';
  if ([2, 6, 10].includes(zhiBranch)) return '正北';
  if ([3, 7, 11].includes(zhiBranch)) return '正西';
  if ([1, 5, 9].includes(zhiBranch)) return '正东';
  return '';
}

/**
 * B3904：**方位未判定时不许画在正北**。
 * 旧写法 `(DIR_ANGLES[dir] || 0)` 会把空串/未知方位当成角度 0（正北）——
 * 于是一个算不出来的"太岁/三煞/五黄/二黑"，会在**正北方**画出一个红色凶标。
 * 这里统一返回 `null` 表示"未判定"，调用方跳过该标注并登记到 `shaMarkerUnresolvedDirs`。
 */
export const shaMarkerUnresolvedDirs: string[] = [];

function angleOfDir(dir: string): number | null {
  const deg = DIR_ANGLES[dir];
  return Number.isFinite(deg) ? (deg * Math.PI) / 180 : null;
}

/**
 * 太岁方位
 *
 * B3904：与 B3884 同族 —— 旧写法 `(year - 4) % 12` 在 **year < 4** 时为负 ⇒ `dirs[-8]` ⇒ undefined
 * ⇒ `|| '正北'` 落成一条具体方位（"太岁在正北"）。NaN 同理。
 * 现在：非有限数返回空串（未判定）、负年份用正模、表外索引返回空串。
 */
function getTaiSuiDirection(year: number): string {
  if (!Number.isFinite(year)) return '';
  const branch = (((year - 4) % 12) + 12) % 12;
  const dirs = ['正北', '东北', '东北', '正东', '东南', '东南', '正南', '西南', '西南', '正西', '西北', '西北'];
  return dirs[branch] ?? '';
}

// ═══════════════════════════════════════
// 标注生成
// ═══════════════════════════════════════

export interface ShaMarkersConfig {
  sitting: string;          // 坐山
  facing: string;           // 朝向
  year: number;             // 流年
  floorWidth: number;       // 户型宽(px)
  floorHeight: number;      // 户型高(px)
  scale: number;            // 像素→3D单位换算
  enableBazhai?: boolean;   // 显示八宅
  enableLiunianSha?: boolean; // 显示流年煞
  enableZuoxiangSha?: boolean; // 显示坐向煞
  /** 紫白/玄空九星宫位数据（面板已算好的 ZibaiPalace 精简结构） */
  zibaiPalaces?: Array<{
    palaceId: number;
    palaceName: string;
    mountainStar: number;
    facingStar: number;
    yearStar: number;
    combinedScore: number;
    assessment: string;
    isTimely: boolean;
  }>;
}

/**
 * 生成所有煞位3D标注数据
 */
export function generateShaMarkers(config: ShaMarkersConfig): ShaMarker3D[] {
  shaMarkerUnresolvedDirs.length = 0; // B3904：每次生成重置"未判定方位"登记
  const markers: ShaMarker3D[] = [];
  const {
    sitting, year, floorWidth, floorHeight, scale,
    enableBazhai = true, enableLiunianSha = true, enableZuoxiangSha = true,
    zibaiPalaces,
  } = config;
  
  const cx = (floorWidth * scale) / 2;
  const cz = (floorHeight * scale) / 2;
  const radius = Math.min(cx, cz) * 0.8;
  
  // 1. 八宅吉凶位标注
  if (enableBazhai) {
    const bazhaiData = BAZHAI_MAP[sitting];
    if (bazhaiData) {
      for (let i = 0; i < 8; i++) {
        const name = bazhaiData[i];
        const info = BAZHAI_SEQUENCE[name];
        if (!info) continue;
        
        const dir = EIGHT_DIRS[i];
        const angle = (DIR_ANGLES[dir] || 0) * Math.PI / 180;
        const pos = dirToPosition(angle, radius, cx, cz);
        
        markers.push({
          direction: dir,
          position: { x: pos.x, y: 2.0, z: pos.z },
          category: 'bazhai',
          level: info.level,
          label: info.name,
          sublabel: `${dir}方·${info.level <= 4 ? '吉' : '凶'}`,
          color: info.color,
          isWarning: info.level >= 7,
        });
      }
    }
  }
  
  // 2. 流年煞标注
  if (enableLiunianSha) {
    const wuHuangDir = getWuHuangDirection(year);
    const wuHuangAngle = wuHuangDir && wuHuangDir !== '中宫' ? angleOfDir(wuHuangDir) : null;
    if (wuHuangDir && wuHuangDir !== '中宫' && wuHuangAngle === null) shaMarkerUnresolvedDirs.push('五黄廉贞');
    if (wuHuangAngle !== null) {
      const pos = dirToPosition(wuHuangAngle, radius * 0.6, cx, cz);
      markers.push({
        direction: wuHuangDir,
        position: { x: pos.x, y: 2.5, z: pos.z },
        category: 'liunian_sha',
        level: 8,
        label: '五黄廉贞',
        sublabel: `${year}年·大凶煞`,
        color: 0xFF0000,
        isWarning: true,
      });
    }
    
    const erHeiDir = getErHeiDirection(year);
    const erHeiAngle = erHeiDir && erHeiDir !== '中宫' ? angleOfDir(erHeiDir) : null;
    if (erHeiDir && erHeiDir !== '中宫' && erHeiAngle === null) shaMarkerUnresolvedDirs.push('二黑病符');
    if (erHeiAngle !== null) {
      const pos = dirToPosition(erHeiAngle, radius * 0.6, cx, cz);
      markers.push({
        direction: erHeiDir,
        position: { x: pos.x, y: 2.3, z: pos.z },
        category: 'liunian_sha',
        level: 7,
        label: '二黑病符',
        sublabel: `${year}年·病煞`,
        color: 0xCC0000,
        isWarning: true,
      });
    }
    
    const sanShaDir = getSanShaDirection(year);
    const sanShaAngle = angleOfDir(sanShaDir);
    if (sanShaAngle === null) shaMarkerUnresolvedDirs.push('三煞');
    const sanShaPos = dirToPosition(sanShaAngle ?? 0, radius * 0.7, cx, cz);
    if (sanShaAngle !== null) markers.push({
      direction: sanShaDir,
      position: { x: sanShaPos.x, y: 2.4, z: sanShaPos.z },
      category: 'liunian_sha',
      level: 7,
      label: '三煞',
      sublabel: `${year}年·流年三煞`,
      color: 0xFF3300,
      isWarning: true,
    });
    
    const taiSuiDir = getTaiSuiDirection(year);
    const taiSuiAngle = angleOfDir(taiSuiDir);
    if (taiSuiAngle === null) shaMarkerUnresolvedDirs.push('太岁');
    const taiSuiPos = dirToPosition(taiSuiAngle ?? 0, radius * 0.5, cx, cz);
    if (taiSuiAngle !== null) markers.push({
      direction: taiSuiDir,
      position: { x: taiSuiPos.x, y: 2.2, z: taiSuiPos.z },
      category: 'liunian_sha',
      level: 6,
      label: '太岁',
      sublabel: `${year}年·不可犯`,
      color: 0xFF6600,
      isWarning: false,
    });
  }
  
  // 3. 坐向煞（曜煞方位）
  if (enableZuoxiangSha) {
    // 曜煞 = 坐山的三合煞方
    const yaoShaDir = getYaoShaDirection(sitting);
    const yaoShaAngle = yaoShaDir ? angleOfDir(yaoShaDir) : null;
    if (yaoShaDir && yaoShaAngle === null) shaMarkerUnresolvedDirs.push('曜煞');
    if (yaoShaDir && yaoShaAngle !== null) {
      const pos = dirToPosition(yaoShaAngle, radius * 0.9, cx, cz);
      markers.push({
        direction: yaoShaDir,
        position: { x: pos.x, y: 2.6, z: pos.z },
        category: 'zuoxiang_sha',
        level: 7,
        label: '曜煞',
        sublabel: `${sitting}山·曜煞方`,
        color: 0x9900CC,
        isWarning: true,
      });
    }
  }

  // 4. 紫白/玄空九星宫位标注（面板已算好的飞星叠加数据）
  if (zibaiPalaces && zibaiPalaces.length > 0) {
    // 宫位ID→方位名（中宫=5 放房心）
    const palaceDirs: Record<number, string | null> = {
      1: '正北', 2: '西南', 3: '正东', 4: '东南',
      5: null, 6: '西北', 7: '正西', 8: '东北', 9: '正南',
    };
    for (const palace of zibaiPalaces) {
      const dir = palaceDirs[palace.palaceId];
      const auspicious = palace.combinedScore >= 60;
      // 同 R6 颜色规范：吉绿 #22c55e / 凶红 #ef4444 / 中性煞黄 #f59e0b
      const color = auspicious ? 0x22c55e : palace.combinedScore < 40 ? 0xef4444 : 0xf59e0b;
      const pos = dir
        ? dirToPosition((DIR_ANGLES[dir] || 0) * Math.PI / 180, radius * 0.75, cx, cz)
        : { x: cx, z: cz };
      markers.push({
        direction: dir || '中宫',
        position: { x: pos.x, y: 1.4, z: pos.z },
        category: 'zibai',
        level: auspicious ? 2 : palace.combinedScore < 40 ? 7 : 5,
        label: `山${palace.mountainStar}向${palace.facingStar}·年${palace.yearStar}`,
        sublabel: `${palace.palaceName} ${palace.assessment}${palace.isTimely ? '·当旺' : ''}`,
        color,
        isWarning: !auspicious && palace.combinedScore < 40,
      });
    }
  }

  return markers;
}

function dirToPosition(angle: number, radius: number, cx: number, cz: number): { x: number; z: number } {
  return {
    x: cx + radius * Math.sin(angle),
    z: cz - radius * Math.cos(angle),
  };
}

function getYaoShaDirection(sitting: string): string | null {
  // 简化版曜煞对应表
  const map: Record<string, string> = {
    '子': '正西', '午': '正东', '卯': '正南', '酉': '正北',
    '乾': '东南', '坤': '西北', '艮': '西南', '巽': '东北',
    '丑': '西南', '未': '东北', '辰': '东南', '戌': '西北',
    '寅': '西南', '申': '东北', '巳': '东南', '亥': '西北',
  };
  return map[sitting] || null;
}

// ═══════════════════════════════════════
// 流年神煞星曜标注（24山精度，环绕户型外圈）
// ═══════════════════════════════════════

/** 文昌位年干表（口诀：甲乙巳午报君知，丙戊申宫丁己鸡，庚猪辛鼠壬逢虎，癸人见卯入云梯） */
const WENCHANG_BY_GAN: Record<string, string> = {
  '甲': '巳', '乙': '午', '丙': '申', '丁': '酉', '戊': '申',
  '己': '酉', '庚': '亥', '辛': '子', '壬': '寅', '癸': '卯',
};

/** 红鸾位年支表（卯上起子逆行） */
const HONGLUAN_BY_ZHI: Record<string, string> = {
  '子': '卯', '丑': '寅', '寅': '丑', '卯': '子', '辰': '亥', '巳': '戌',
  '午': '酉', '未': '申', '申': '未', '酉': '午', '戌': '巳', '亥': '辰',
};

/** 天喜位年支表（与红鸾对冲） */
const TIANXI_BY_ZHI: Record<string, string> = {
  '子': '酉', '丑': '申', '寅': '未', '卯': '午', '辰': '巳', '巳': '辰',
  '午': '卯', '未': '寅', '申': '丑', '酉': '子', '戌': '亥', '亥': '戌',
};

/** 飞星飞泊路径宫位（中→乾→兑→艮→离→坎→坤→震→巽） */
const FLY_PATH_DIRS = ['中宫', '西北', '正西', '东北', '正南', '正北', '西南', '正东', '东南'];

/** 方位名→角度（支持24山与八方位名，'中宫'返回 null） */
function directionToAngle(name: string): number | null {
  if (MOUNTAIN_DEGREES[name] !== undefined) return MOUNTAIN_DEGREES[name];
  const full = name.length === 1 && '东南西北'.includes(name) ? `正${name}` : name;
  if (DIR_ANGLES[full] !== undefined) return DIR_ANGLES[full];
  return null; // 中宫等无方位角
}

/**
 * 生成流年神煞科技3D标注（凶煞+吉星）
 *
 * 凶煞：太岁/岁破/三煞（劫煞·灾煞·岁煞分标）/五黄/二黑/力士 —— 红橙色系
 * 吉星：太阳/文昌/天喜/红鸾 —— 金/绿/粉色系，category='liunian_ji'
 *
 * 位置输出：24山方位角→环绕户型外圈布点（像素坐标系，x/z=px，y=场景高度提示），
 * 由 House3DScene 用 toScene(x, z, y) 换算到场景。
 */
export function generateLiunianStarMarkers(
  sitting: string,
  facing: string,
  year: number,
  planDims: { width: number; height: number },
): ShaMarker3D[] {
  const markers: ShaMarker3D[] = [];
  const res = analyzeLiunianShenshaByYear(year, sitting, facing);
  const { ganzhi } = getGanZhiForYear(year);
  const gan = ganzhi[0] ?? '';
  const zhi = ganzhi[1] ?? '';

  const cx = planDims.width / 2;
  const cz = planDims.height / 2;
  // 环绕户型外圈：凶煞外环、吉星内环（错开同山重叠）
  const ringBase = Math.max(planDims.width, planDims.height) / 2 * 1.15;
  const shaRadius = ringBase * 1.06;
  const jiRadius = ringBase * 0.94;

  const push = (
    dirName: string, radius: number, y: number,
    category: 'liunian_sha' | 'liunian_ji', level: number,
    label: string, sublabel: string, color: number, isWarning: boolean,
  ) => {
    const deg = directionToAngle(dirName);
    if (deg === null) return; // 中宫不落环
    const pos = dirToPosition(deg * Math.PI / 180, radius, cx, cz);
    markers.push({
      direction: dirName, position: { x: pos.x, y, z: pos.z },
      category, level, label, sublabel, color, isWarning,
    });
  };

  // ── 凶煞（红/橙色系）──
  push(res.taisui.mountain, shaRadius, 2.2, 'liunian_sha', 7,
    '太岁', `${year}${ganzhi}年·岁君 忌动土`, 0xf97316, true);
  push(res.suipo.mountain, shaRadius, 2.2, 'liunian_sha', 7,
    '岁破', `${year}年·冲太岁`, 0xef4444, true);

  // 三煞：劫煞/灾煞/岁煞三山分标（中为灾煞正煞，两侧为夹煞）
  const sanShaNames = ['劫煞', '灾煞', '岁煞'];
  res.sansha.mountains.forEach((m, i) => {
    const isCenter = i === 1;
    const extra = res.zuoSha?.isSha ? '·坐煞' : res.xiangSha?.isSha ? '·向煞' : '';
    push(m, shaRadius, 2.0, 'liunian_sha', isCenter ? 8 : 7,
      sanShaNames[i], `${year}年三煞·${isCenter ? '正煞' : '夹煞'}${extra}`, 0xff3b30, true);
  });

  // 五黄（analyzeLiunianShenshaByYear 飞星正解，'南'→'正南'归一）
  push(res.wuhuang.direction, shaRadius, 2.4, 'liunian_sha', 8,
    '五黄廉贞', `${year}年·大凶煞`, 0xff0000, true);

  // 二黑病符：同飞宫逻辑（入中宫则跳过）
  const centerStar = calcYearFlyingStar(year);
  const erHeiDir = FLY_PATH_DIRS[(2 - centerStar + 9) % 9];
  push(erHeiDir, shaRadius, 2.3, 'liunian_sha', 7,
    '二黑病符', `${year}年·病煞`, 0xcc0000, true);

  push(res.lishi.direction, shaRadius, 1.9, 'liunian_sha', 6,
    '力士', `${year}年·小凶 忌修造`, 0xfb923c, false);

  // ── 吉星（金/绿/粉色系）──
  const taiyang = res.twelveShensha.find(s => s.name === '太阳');
  if (taiyang) {
    push(taiyang.mountain, jiRadius, 1.7, 'liunian_ji', 2,
      '太阳', `${year}年·吉曜 化煞旺方`, 0xfbbf24, false);
  }
  const wenchang = WENCHANG_BY_GAN[gan];
  if (wenchang) {
    push(wenchang, jiRadius, 1.7, 'liunian_ji', 2,
      '文昌', `${gan}年·利学业功名`, 0x22c55e, false);
  }
  const tianxi = TIANXI_BY_ZHI[zhi];
  if (tianxi) {
    push(tianxi, jiRadius, 1.5, 'liunian_ji', 3,
      '天喜', `${zhi}年·主喜庆`, 0xf472b6, false);
  }
  const hongluan = HONGLUAN_BY_ZHI[zhi];
  if (hongluan) {
    push(hongluan, jiRadius, 1.5, 'liunian_ji', 3,
      '红鸾', `${zhi}年·主姻缘`, 0xec4899, false);
  }

  return markers;
}

// ═══════════════════════════════════════
// 3D渲染辅助
// ═══════════════════════════════════════

/**
 * 将煞位标注渲染到Three.js场景组
 * @param group THREE.Group（sha图层）
 * @param markers 标注数据
 */
export function renderShaMarkersToGroup(group: THREE.Group, markers: ShaMarker3D[]): void {
  // 清除旧标注
  while (group.children.length > 0) group.remove(group.children[0]);
  
  for (const marker of markers) {
    // 标注球体
    const size = marker.isWarning ? 0.2 : 0.12;
    const geo = new THREE.SphereGeometry(size, 12, 12);
    const mat = new THREE.MeshBasicMaterial({
      color: marker.color,
      transparent: true,
      opacity: marker.isWarning ? 0.85 : 0.6,
    });
    const sphere = new THREE.Mesh(geo, mat);
    sphere.position.set(marker.position.x, marker.position.y, marker.position.z);
    sphere.userData = { marker };
    group.add(sphere);
    
    // 警告标注添加外圈脉动环
    if (marker.isWarning) {
      const ringGeo = new THREE.RingGeometry(size * 1.5, size * 2, 16);
      const ringMat = new THREE.MeshBasicMaterial({
        color: marker.color, transparent: true, opacity: 0.3, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(sphere.position);
      ring.lookAt(ring.position.x, ring.position.y + 1, ring.position.z);
      ring.userData = { type: 'warning_ring' };
      group.add(ring);
    }
    
    // 文字标签（Sprite）
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const bgAlpha = marker.isWarning ? 0.85 : 0.7;
      ctx.fillStyle = `rgba(0,0,0,${bgAlpha})`;
      ctx.roundRect(0, 0, 256, 96, 8);
      ctx.fill();
      
      // 边框颜色
      ctx.strokeStyle = `#${marker.color.toString(16).padStart(6, '0')}`;
      ctx.lineWidth = 3;
      ctx.stroke();
      
      // 主文字
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = `#${marker.color.toString(16).padStart(6, '0')}`;
      ctx.textAlign = 'center';
      ctx.fillText(marker.label, 128, 38);
      
      // 副标题
      if (marker.sublabel) {
        ctx.font = '18px sans-serif';
        ctx.fillStyle = '#cccccc';
        ctx.fillText(marker.sublabel, 128, 72);
      }
      
      const texture = new THREE.CanvasTexture(canvas);
      const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(marker.position.x, marker.position.y + 0.4, marker.position.z);
      sprite.scale.set(1.2, 0.45, 1);
      sprite.userData = { type: 'sha_label', level: marker.level };
      group.add(sprite);
    }
  }
}
