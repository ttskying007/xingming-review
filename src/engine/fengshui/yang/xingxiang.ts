/**
 * 形象派风水引擎
 *
 * 核心算法：
 * 1. 建筑外形分类（圆形=金/方形=土/尖形=火/长形=木/扁形=水）
 * 2. 周边环境形象匹配（经典形象库）
 * 3. 形象与坐向五行的生克配合吉凶
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { MOUNTAIN_WUXING, WUXING_SHENG, WUXING_KE } from '../constants';

// ===== 建筑形态五行分类 =====

/** 建筑外形关键词 → 五行 */
const SHAPE_WUXING: Record<string, string> = {
  '圆': '金', '弧形': '金', '穹顶': '金', '半圆': '金', '弧': '金',
  '方': '土', '正方': '土', '长方': '土', '四正': '土', '平': '土',
  '尖': '火', '三角': '火', '锥形': '火', '塔': '火', '棱': '火',
  '长': '木', '柱': '木', '高': '木', '直': '木', '条': '木',
  '扁': '水', '低': '水', '阔': '水', '波': '水', '曲': '水',
};

// ===== 经典形象库 =====

interface ClassicImage {
  shape: string;
  element: string;
  auspicious: boolean;
  description: string;
  keywords: string[];
}

const CLASSIC_IMAGES: Record<string, ClassicImage> = {
  '狮子下山': { shape: '尖+圆', element: '火金', auspicious: true, description: '威武之势，宜官贵', keywords: ['狮', '山', '威'] },
  '美女照镜': { shape: '扁+圆', element: '水金', auspicious: true, description: '秀气之象，宜文昌', keywords: ['美女', '镜', '照'] },
  '七星伴月': { shape: '多点围合', element: '金', auspicious: true, description: '群星拱月，大贵之格', keywords: ['七星', '伴月', '围合'] },
  '一箭穿心': { shape: '直冲', element: '煞', auspicious: false, description: '路冲直射，大凶', keywords: ['直冲', '穿心', '一箭'] },
  '猛虎下山': { shape: '尖+长', element: '火木', auspicious: true, description: '威猛之势，宜武贵', keywords: ['虎', '下山', '猛'] },
  '青龙戏水': { shape: '长+曲', element: '木水', auspicious: true, description: '龙得水，主富贵', keywords: ['龙', '水', '戏'] },
  '凤凰展翅': { shape: '尖+阔', element: '火', auspicious: true, description: '展翅高飞，宜文职', keywords: ['凤', '展翅', '飞'] },
  '玉带环腰': { shape: '弧形围合', element: '金', auspicious: true, description: '富贵之象，主财禄', keywords: ['玉带', '环腰', '弧'] },
  '将军坐帐': { shape: '方+高', element: '土木', auspicious: true, description: '稳坐中军，宜权贵', keywords: ['将军', '坐帐', '中'] },
  '笔架山': { shape: '尖+长', element: '火木', auspicious: true, description: '文笔高耸，主科甲', keywords: ['笔', '架', '山'] },
  '天马行空': { shape: '高+弧', element: '火金', auspicious: true, description: '奔腾之势，宜远行', keywords: ['天马', '行空', '奔'] },
  '金钟倒覆': { shape: '圆+方', element: '金土', auspicious: true, description: '钟形端庄，主富贵', keywords: ['钟', '覆', '端庄'] },
  '龟蛇相会': { shape: '圆+长', element: '水', auspicious: true, description: '玄武之象，主长寿', keywords: ['龟', '蛇', '会'] },
  '白虎衔尸': { shape: '尖+直', element: '煞', auspicious: false, description: '白虎凶象，主凶灾', keywords: ['白虎', '衔尸', '凶'] },
  '镰刀割腰': { shape: '弧冲', element: '煞', auspicious: false, description: '弯刀形煞，主伤灾', keywords: ['镰刀', '割', '弯'] },
  '天狗食日': { shape: '缺圆', element: '煞', auspicious: false, description: '残缺之象，主破败', keywords: ['天狗', '食', '缺'] },
  '双狮护门': { shape: '对称圆', element: '金', auspicious: true, description: '守门之象，主权势', keywords: ['双狮', '护门', '守'] },
  '龙凤呈祥': { shape: '对称尖长', element: '火木', auspicious: true, description: '阴阳和合，主婚喜', keywords: ['龙凤', '呈祥', '和'] },
  '案台朝拜': { shape: '前方后高', element: '土木', auspicious: true, description: '朝拜之象，宜官运', keywords: ['案台', '朝拜', '官'] },
  '宝鸭穿莲': { shape: '圆+曲', element: '金水', auspicious: true, description: '灵秀之象，主智慧', keywords: ['鸭', '莲', '穿'] },
  '蜘蛛结网': { shape: '多向辐射', element: '木', auspicious: false, description: '纠缠之象，主是非', keywords: ['蜘蛛', '网', '缠'] },
  '枯树临门的': { shape: '直+枯', element: '煞', auspicious: false, description: '衰败之象，主破财', keywords: ['枯树', '临门', '衰'] },
  '明堂开阔': { shape: '宽平', element: '土', auspicious: true, description: '气场宽广，主发展', keywords: ['明堂', '开阔', '宽'] },
  '暗箭伤人': { shape: '隐直冲', element: '煞', auspicious: false, description: '隐蔽冲煞，主暗害', keywords: ['暗箭', '伤人', '隐'] },
  '回龙顾祖': { shape: '曲回', element: '木', auspicious: true, description: '龙回头，主忠孝', keywords: ['回龙', '顾祖', '回'] },
  '犀牛望月': { shape: '圆+仰', element: '土金', auspicious: true, description: '望月之象，主思念', keywords: ['犀牛', '望月', '望'] },
  '旗杆煞': { shape: '细长直', element: '煞', auspicious: false, description: '细长冲射，主口舌', keywords: ['旗杆', '煞', '冲'] },
  '药叉煞': { shape: '分叉', element: '煞', auspicious: false, description: '分叉之形，主疾病', keywords: ['药叉', '分叉', '病'] },
  '官帽山': { shape: '圆+方顶', element: '金土', auspicious: true, description: '官帽之形，主仕途', keywords: ['官帽', '仕途', '官'] },
  '元宝山': { shape: '中凹两端高', element: '金', auspicious: true, description: '元宝形，主大富', keywords: ['元宝', '富', '凹'] },
};

// ===== 核心算法 =====

/** 从描述文本中提取形态关键词并判定五行 */
function extractShapeElement(text: string): { shapes: string[]; elements: string[] } {
  const shapes: string[] = [];
  const elements: string[] = [];
  for (const [keyword, element] of Object.entries(SHAPE_WUXING)) {
    if (text.includes(keyword)) {
      shapes.push(keyword);
      if (!elements.includes(element)) elements.push(element);
    }
  }
  return { shapes, elements };
}

/** 匹配经典形象 */
function matchClassicImages(buildingDesc: string, surroundDesc: string): {
  matched: Array<{ name: string; image: ClassicImage }>;
} {
  const combined = buildingDesc + ' ' + surroundDesc;
  const matched: Array<{ name: string; image: ClassicImage }> = [];
  for (const [name, image] of Object.entries(CLASSIC_IMAGES)) {
    // 名称匹配或关键词匹配
    if (combined.includes(name)) {
      matched.push({ name, image });
      continue;
    }
    const hitCount = image.keywords.filter(kw => combined.includes(kw)).length;
    if (hitCount >= 2) {
      matched.push({ name, image });
    }
  }
  return { matched };
}

/** 五行生克关系评估 */
function evaluateWuxingRelation(imageElement: string, sittingElement: string): {
  relation: string;
  score: number;
} {
  if (imageElement === '煞') return { relation: '煞气冲犯', score: -20 };

  // 取形象五行的第一个元素
  const imgEl = imageElement.charAt(0);
  const sitEl = sittingElement;

  if (imgEl === sitEl) return { relation: '比和', score: 10 };
  if (WUXING_SHENG[imgEl] === sitEl) return { relation: '形象生坐山', score: 15 };
  if (WUXING_SHENG[sitEl] === imgEl) return { relation: '坐山生形象', score: 8 };
  if (WUXING_KE[imgEl] === sitEl) return { relation: '形象克坐山', score: -15 };
  if (WUXING_KE[sitEl] === imgEl) return { relation: '坐山克形象', score: -5 };
  return { relation: '无明显关系', score: 0 };
}

/** 形象派综合分析 */
function analyzeXingxiang(input: YangHouseInput): SchoolResult {
  const buildingDesc = input.buildingDescription || '';
  const surroundDesc = input.surroundingDescription || '';
  const sitting = input.sitting || '子';
  const sittingElement = MOUNTAIN_WUXING[sitting] || '水';

  const buildingShape = extractShapeElement(buildingDesc);
  const surroundShape = extractShapeElement(surroundDesc);
  const { matched } = matchClassicImages(buildingDesc, surroundDesc);

  let score = 50;
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  const recommendations: string[] = [];
  const details: Record<string, unknown> = {};

  // 建筑形态五行评估
  if (buildingShape.elements.length > 0) {
    details.buildingShapes = buildingShape.shapes;
    details.buildingElements = buildingShape.elements;
    for (const el of buildingShape.elements) {
      const rel = evaluateWuxingRelation(el, sittingElement);
      score += rel.score;
      if (rel.score > 0) {
        auspicious.push(`建筑形态属${el}，与坐山${sittingElement}形成${rel.relation}`);
      } else if (rel.score < 0) {
        inauspicious.push(`建筑形态属${el}，与坐山${sittingElement}形成${rel.relation}`);
      }
    }
  } else {
    recommendations.push('未提供建筑形态描述，无法进行形象五行分析');
  }

  // 周边环境五行评估
  if (surroundShape.elements.length > 0) {
    details.surroundShapes = surroundShape.shapes;
    details.surroundElements = surroundShape.elements;
    for (const el of surroundShape.elements) {
      const rel = evaluateWuxingRelation(el, sittingElement);
      score += rel.score * 0.5; // 环境影响权重稍低
      if (rel.score > 0) {
        auspicious.push(`周边环境属${el}，${rel.relation}`);
      } else if (rel.score < 0) {
        inauspicious.push(`周边环境属${el}，${rel.relation}`);
      }
    }
  }

  // 经典形象匹配评估
  if (matched.length > 0) {
    details.matchedImages = matched.map(m => ({
      name: m.name,
      element: m.image.element,
      auspicious: m.image.auspicious,
      description: m.image.description,
    }));
    for (const m of matched) {
      if (m.image.auspicious) {
        score += 15;
        auspicious.push(`匹配吉象「${m.name}」：${m.image.description}`);
      } else {
        score -= 15;
        inauspicious.push(`匹配凶象「${m.name}」：${m.image.description}`);
        recommendations.push(`「${m.name}」为凶象，建议通过化煞手段化解`);
      }
    }
  }

  // 综合建议
  if (buildingShape.elements.length > 0 && surroundShape.elements.length > 0) {
    const allElements = [...new Set([...buildingShape.elements, ...surroundShape.elements])];
    if (allElements.length > 2) {
      recommendations.push('建筑与周边环境五行属性较复杂，建议以坐山五行为主进行调和');
    }
  }

  if (matched.length === 0 && buildingDesc && surroundDesc) {
    recommendations.push('未匹配到经典形象，建议以峦头形法为主进行判断');
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    school: 'xingxiang',
    schoolName: '形象派',
    score,
    details: {
      ...details,
      sitting,
      sittingElement,
      matchedCount: matched.length,
    },
    auspicious,
    inauspicious,
    recommendations,
    passages: [
      '葬书·形势篇',
      '撼龙经·形象论',
    ],
    sourceVerification: 'inferred',
  };
}

// ===== 插件导出 =====

export const xingxiangPlugin: FengshuiSchoolPlugin = {
  school: 'xingxiang',
  name: '形象派',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    return analyzeXingxiang(input as YangHouseInput);
  },
};
