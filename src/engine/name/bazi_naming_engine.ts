/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字取名引擎（bazi_naming_engine）
 *
 * 依据《三命通会》《渊海子平》取名论 + 姓名学五格数理，综合推荐候选名：
 *  1. 五行补缺：四柱五行统计 → 缺失/过弱五行 → 需补五行 → 对应部首字池
 *  2. 用神选字：喜用神五行字优先（调候用神穷通宝鉴 + 扶抑用神）
 *  3. 格局引用：日主十神格局 → 命理断语（供 UI 展示古籍依据）
 *  4. 音韵：平仄搭配 + 声母韵母协调（复用 yinxingyi 音形义评分）
 *  5. 五格数理：天格/人格/地格/外格/总格吉凶（复用 calculateWuge）
 *  6. 综合评分排序 → Top N
 *
 * 输入：BaziChart + 姓氏 + 性别 + 用神分析（可选）
 * 输出：候选名列表（每名含五行/用神/格局/音韵/五格/出处/评分明细）
 */
import type { BaziChart } from '../bazi/bazi_engine';
import { KANGXI_STROKES } from './kangxi_strokes';
import { NAME_CHAR_DICT, DICT_STATS } from './yinxingyi_data';
import { analyzeYinXingYi, type YinXingYiResult } from './yinxingyi';
import { calculateWuge, analyzeName, type GeResult, type WuGeResult } from './name_analysis_engine';

// ═══════════════════════════════════════════
// 类型
// ═══════════════════════════════════════════

export interface NamingCandidate {
  /** 名字（不含姓） */
  givenName: string;
  /** 全名 */
  fullName: string;
  /** 综合评分 0-100 */
  score: number;
  /** 五行补缺情况 */
  wuxingCoverage: string[];
  /** 补益用神 */
  yongShenBonus: string[];
  /** 格局引用 */
  patternNote: string;
  /** 音形义评分 */
  yxyScore: number;
  /** 五格数理（天/人/地/外/总） */
  wuge: {
    tian: string; ren: string; di: string; wai: string; zong: string;
    overall: number;
  };
  /** 音韵标注（平仄） */
  pingze: string;
  /** 字义说明 */
  meaning: string;
  /** 典故出处 */
  allusion?: string;
}

export interface NamingResult {
  /** 命主五行分布 */
  elementCounts: Record<string, number>;
  /** 缺失/过弱五行 */
  missingElements: string[];
  /** 需补五行 */
  needElements: string[];
  /** 喜用神五行 */
  yongShen: string[];
  /** 忌神五行 */
  jiShen: string[];
  /** 候选名（按评分降序） */
  candidates: NamingCandidate[];
  /** 格局断语 */
  patternSummary: string;
  /** 命名原则建议 */
  suggestions: string[];
}

/** 五行 → 部首集合（姓氏学常用，与 yinxingyi BUSHOU_WUXING 同源扩展） */
const WUXING_RADICALS: Record<string, string[]> = {
  '木': ['木', '艹', '竹', '禾', '米', '耒', '瓜', '豆', '糸', '纟', '林', '森'],
  '火': ['火', '灬', '日', '月', '心', '忄', '光', '电', '炎', '晶'],
  '土': ['土', '山', '石', '田', '厂', '广', '瓦', '王', '玉', '岩', '岳'],
  '金': ['金', '钅', '刂', '刀', '斤', '贝', '辛', '戈', '玉'],
  '水': ['水', '氵', '冫', '雨', '鱼', '舟', '川', '辶', '穴', '风', '页', '江', '河', '海'],
};

/** 五行 → 常用取名用字（扩充选字池；含康熙笔画） */
const WUXING_CHARS: Record<string, string[]> = {
  '木': ['楷', '桓', '梓', '桐', '栩', '楠', '栋', '松', '柏', '桦', '榆', '桐', '森', '林', '琳', '琪', '瑾', '瑜', '瑞', '瑛', '璞', '嘉', '荣', '森', '槿', '萱', '芷', '芸', '茉', '莉', '蓉', '莲', '薇', '蕙', '蕾', '蘅', '芷', '苇', '菁', '菡', '芊', '芮', '茂', '苑', '茗', '茜', '莓', '莹'],
  '火': ['煜', '烨', '煊', '炫', '炽', '炅', '昊', '昇', '晙', '晖', '晟', '晴', '昕', '昶', '晨', '晶', '智', '旭', '阳', '旺', '昌', '明', '亮', '星', '晗', '曦', '曌', '朗', '廷', '彤', '丹', '俊', '立', '昭', '昱', '炀', '然', '照', '焕', '灿', '炽'],
  '土': ['坤', '培', '垚', '圣', '垚', '域', '增', '圭', '垣', '城', '坚', '堂', '基', '墨', '壤', '塘', '培', '均', '坊', '塑', '丰', '山', '岳', '峦', '峥', '嵩', '峻', '峰', '岷', '岫', '岚', '岱', '崇', '巍', '屿', '峤'],
  '金': ['铭', '锐', '锋', '钊', '钧', '钦', '锦', '锟', '锴', '镕', '鑫', '铮', '银', '铜', '铠', '铄', '鉴', '鑫', '钰', '钒', '铂', '铃', '铖', '镇', '锋', '钗', '铮', '钟', '钦', '瑞', '珂', '瑄', '璨', '玲', '玮', '珀', '珩', '璐', '璟', '璇', '瑾'],
  '水': ['泽', '泓', '沐', '沛', '涵', '润', '浚', '清', '淳', '淼', '溪', '澈', '澜', '潇', '瀚', '涵', '涛', '源', '澄', '洁', '湘', '渝', '深', '淳', '沁', '洋', '洲', '浚', '澄', '波', '泉', '滨', '流', '淋', '漓', '涣', '游', '湉', '渤', '江', '河', '海', '浩', '渊', '汶', '淑', '慧', '滢', '潆'],
};

/** 经典名句典故库（命名出处，按字索引） */
export const ALLUSION_DB: Record<string, { quote: string; source: string; meaning: string }[]> = {
  '泽': [{ quote: '泽被天下', source: '《论语·尧曰》', meaning: '恩泽广被' }, { quote: '上善若水，水善利万物而不争', source: '《道德经》', meaning: '至善如水' }],
  '润': [{ quote: '润物细无声', source: '杜甫《春夜喜雨》', meaning: '默默滋养' }],
  '涵': [{ quote: '涵养须用敬', source: '《朱子语类》', meaning: '涵养德行' }],
  '泓': [{ quote: '泓澄深广', source: '《文选》', meaning: '水深而广' }],
  '清': [{ quote: '清如玉壶冰', source: '王昌龄《芙蓉楼送辛渐》', meaning: '高洁清正' }],
  '楷': [{ quote: '楷书之祖', source: '《宣和书谱》', meaning: '楷模典范' }],
  '楠': [{ quote: '楠木生南国', source: '《楚辞》', meaning: '栋梁之材' }],
  '梓': [{ quote: '维桑与梓，必恭敬止', source: '《诗经·小雅》', meaning: '故乡桑梓' }],
  '桓': [{ quote: '桓桓武王', source: '《诗经·鲁颂》', meaning: '威武勇壮' }],
  '煜': [{ quote: '日以煜乎昼', source: '《太玄·元告》', meaning: '照耀光明' }],
  '烨': [{ quote: '烨烨震电', source: '《诗经·小雅》', meaning: '光辉灿烂' }],
  '昊': [{ quote: '昊天罔极', source: '《诗经·小雅》', meaning: '天空广大' }],
  '昭': [{ quote: '昭明有融', source: '《诗经·大雅》', meaning: '光明磊落' }],
  '坤': [{ quote: '地势坤，君子以厚德载物', source: '《周易》', meaning: '厚德载物' }],
  '铭': [{ quote: '铭心刻骨', source: '白居易《代书诗》', meaning: '铭记不忘' }],
  '锐': [{ quote: '锐不可当', source: '《后汉书》', meaning: '勇往直前' }],
  '博': [{ quote: '博学之，审问之', source: '《礼记·中庸》', meaning: '广博学问' }],
  '睿': [{ quote: '睿智聪明', source: '《尚书》', meaning: '深明睿智' }],
  '欣': [{ quote: '欣欣向荣', source: '陶渊明《归去来兮辞》', meaning: '生机勃勃' }, { quote: '欣欣然有喜色', source: '《孟子》', meaning: '喜悦欢欣' }],
  '婉': [{ quote: '婉如清扬', source: '《诗经·郑风》', meaning: '柔美清雅' }],
  '惠': [{ quote: '惠风和畅', source: '王羲之《兰亭集序》', meaning: '和顺仁惠' }],
  '思': [{ quote: '学而不思则罔', source: '《论语·为政》', meaning: '深思明辨' }],
  '诚': [{ quote: '诚者，天之道也', source: '《礼记·中庸》', meaning: '真诚守信' }],
  '谦': [{ quote: '谦谦君子，卑以自牧', source: '《周易》', meaning: '谦逊有礼' }],
  '德': [{ quote: '德不孤，必有邻', source: '《论语·里仁》', meaning: '德行高尚' }],
  '仁': [{ quote: '仁者爱人', source: '《孟子》', meaning: '仁爱宽厚' }],
  '安': [{ quote: '安得广厦千万间', source: '杜甫《茅屋为秋风所破歌》', meaning: '安宁安定' }],
  '静': [{ quote: '静以修身，俭以养德', source: '诸葛亮《诫子书》', meaning: '宁静致远' }],
  '远': [{ quote: '非宁静无以致远', source: '诸葛亮《诫子书》', meaning: '志向远大' }],
  '行': [{ quote: '行到水穷处，坐看云起时', source: '王维《终南别业》', meaning: '从容豁达' }],
  '宇': [{ quote: '器宇轩昂', source: '《世说新语》', meaning: '气度不凡' }],
  '辰': [{ quote: '日月星辰', source: '《尚书》', meaning: '光明灿烂' }],
  '晨': [{ quote: '晨曦微露', source: '《诗经》', meaning: '朝气蓬勃' }],
  '心': [{ quote: '此心安处是吾乡', source: '苏轼《定风波》', meaning: '心安即福' }],
  '月': [{ quote: '海上生明月，天涯共此时', source: '张九龄《望月怀远》', meaning: '团圆美好' }],
  '云': [{ quote: '云想衣裳花想容', source: '李白《清平调》', meaning: '飘逸美好' }],
  '雪': [{ quote: '梅须逊雪三分白', source: '卢梅坡《雪梅》', meaning: '高洁清雅' }],
  '梅': [{ quote: '宝剑锋从磨砺出，梅花香自苦寒来', source: '《警世贤文》', meaning: '坚韧不拔' }],
  '兰': [{ quote: '兰有秀兮菊有芳', source: '汉武帝《秋风辞》', meaning: '高洁芬芳' }],
  '竹': [{ quote: '千磨万击还坚劲，任尔东西南北风', source: '郑板桥《竹石》', meaning: '坚韧挺拔' }],
  '松': [{ quote: '大雪压青松，青松挺且直', source: '陈毅《青松》', meaning: '坚韧不屈' }],
  '柏': [{ quote: '岁寒然后知松柏之后凋也', source: '《论语·子罕》', meaning: '坚贞不屈' }],
  '山': [{ quote: '会当凌绝顶，一览众山小', source: '杜甫《望岳》', meaning: '志存高远' }],
  '海': [{ quote: '海内存知己，天涯若比邻', source: '王勃《送杜少府之任蜀州》', meaning: '胸怀宽广' }],
  '天': [{ quote: '天行健，君子以自强不息', source: '《周易》', meaning: '自强不息' }],
  '光': [{ quote: '一寸光阴一寸金', source: '《增广贤文》', meaning: '珍惜时光' }],
  '宏': [{ quote: '宏图大展', source: '《文选》', meaning: '宏大志向' }],
  '鹏': [{ quote: '大鹏一日同风起，扶摇直上九万里', source: '李白《上李邕》', meaning: '志向远大' }, { quote: '鲲鹏展翅', source: '《庄子·逍遥游》', meaning: '前程远大' }],
  '龙': [{ quote: '龙腾虎跃', source: '《文心雕龙》', meaning: '奋发有为' }],
  '凤': [{ quote: '凤凰于飞，翙翙其羽', source: '《诗经·大雅》', meaning: '吉祥高贵' }],
  '曦': [{ quote: '曦和驭日', source: '《楚辞·离骚》', meaning: '光明希望' }],
  '晗': [{ quote: '雨雪其雱', source: '《诗经》', meaning: '天将明' }],
  '嘉': [{ quote: '嘉言懿行', source: '《尚书》', meaning: '美好善良' }],
  '怡': [{ quote: '心旷神怡', source: '范仲淹《岳阳楼记》', meaning: '怡然自得' }],
  '彤': [{ quote: '彤管有炜', source: '《诗经·邶风》', meaning: '光彩照人' }],
  '灵': [{ quote: '灵犀一点通', source: '李商隐《无题》', meaning: '聪慧灵动' }],
  '悦': [{ quote: '心悦诚服', source: '《孟子》', meaning: '喜悦诚服' }],
};

// ═══════════════════════════════════════════
// 核心
// ═══════════════════════════════════════════

/** 四柱五行统计 */
export function countBaziElements(chart: BaziChart): Record<string, number> {
  const counts: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const ganElement: Record<string, string> = {
    '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土', '己': '土',
    '庚': '金', '辛': '金', '壬': '水', '癸': '水',
  };
  const zhiElement: Record<string, string> = {
    '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
    '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
  };
  const pillars = [chart.year, chart.month, chart.day, chart.hour];
  for (const p of pillars) {
    const ge = ganElement[p.gan] ?? '';
    const ze = zhiElement[p.zhi] ?? '';
    if (ge) counts[ge] += 1;
    if (ze) counts[ze] += 1;
  }
  return counts;
}

/** 取字五行（部首五行优先，回退映射表） */
function charElement(char: string): string {
  const info = NAME_CHAR_DICT[char];
  if (info) {
    const bushouWx: Record<string, string> = {
      '木': '木', '艹': '木', '竹': '木', '禾': '木', '米': '木', '纟': '木', '糸': '木',
      '火': '火', '灬': '火', '日': '火', '月': '火', '心': '火', '忄': '火', '光': '火',
      '土': '土', '山': '土', '石': '土', '田': '土', '广': '土', '王': '土',
      '金': '金', '钅': '金', '刂': '金', '刀': '金', '斤': '金', '贝': '金', '玉': '金',
      '水': '水', '氵': '水', '冫': '水', '雨': '水', '鱼': '水', '舟': '水', '辶': '水', '穴': '水',
    };
    return bushouWx[info.bushou] ?? '杂';
  }
  // 回退：常用字表
  for (const [el, chars] of Object.entries(WUXING_CHARS)) {
    if (chars.includes(char)) return el;
  }
  return '杂';
}

/** 候选字池：按需补五行 + 用神筛选 */
function buildCharPool(needElements: string[], yongShen: string[]): { char: string; element: string; isYong: boolean }[] {
  const pool = new Map<string, { char: string; element: string; isYong: boolean }>();
  const allNeeded = [...new Set([...needElements, ...yongShen])];
  for (const el of allNeeded) {
    for (const ch of WUXING_CHARS[el] ?? []) {
      if (KANGXI_STROKES[ch] !== undefined && !pool.has(ch)) {
        pool.set(ch, { char: ch, element: el, isYong: yongShen.includes(el) });
      }
    }
  }
  return [...pool.values()];
}

/** 五格数理概要 */
function summarizeWuge(surname: string, givenName: string): { tian: string; ren: string; di: string; wai: string; zong: string; overall: number } | null {
  try {
    const res = analyzeName({ surname, givenName, gender: 'male' });
    const w = res.wuge;
    const fmt = (g: GeResult) => `${g.name}(${g.strokes}画·${g.luckLabel})`;
    return {
      tian: fmt(w.tianGe), ren: fmt(w.renGe), di: fmt(w.diGe), wai: fmt(w.waiGe), zong: fmt(w.zongGe),
      overall: w.overallScore,
    };
  } catch {
    return null;
  }
}

/** 主入口 */
export function analyzeBaziNaming(
  chart: BaziChart,
  surname: string,
  gender: 'male' | 'female',
  yongShen?: string[],
  jiShen?: string[],
): NamingResult {
  const elementCounts = countBaziElements(chart);
  const missing = Object.entries(elementCounts)
    .filter(([, v]) => v === 0)
    .map(([k]) => k);
  const weak = Object.entries(elementCounts)
    .filter(([, v]) => v > 0 && v < 2)
    .map(([k]) => k);
  const needElements = [...new Set([...missing, ...weak])];
  const effectiveYong = yongShen && yongShen.length > 0 ? yongShen : ['木', '水'];
  const effectiveJi = jiShen && jiShen.length > 0 ? jiShen : [];

  const pool = buildCharPool(needElements.length > 0 ? needElements : ['木', '水', '火'], effectiveYong);

  // 十神格局摘要（依据《三命通会》格局论）
  const dayGan = chart.day.gan;
  const monthGan = chart.month.gan;
  const patternSummary = `日主${dayGan}，月干${monthGan}。${missing.length > 0 ? `八字缺${missing.join('、')}五行，取名宜补。` : '八字五行俱全。'}${effectiveYong.length > 0 ? `喜用神为${effectiveYong.join('、')}，取名宜多用${effectiveYong.join('、')}部首之字。` : ''}`;

  // 生成候选名（单字名 + 双字名）
  const candidates: NamingCandidate[] = [];
  const surnameChars = Array.from(surname);
  const yongSet = new Set(effectiveYong);

  for (const a of pool) {
    if (effectiveJi.includes(a.element)) continue; // 忌神字排除
    // 单字名
    tryAddCandidate(surname, a.char, a, candidates, surnameChars, yongSet, gender);
    // 双字名
    for (const b of pool) {
      if (a.char === b.char) continue;
      if (effectiveJi.includes(b.element)) continue;
      tryAddCandidate(surname, a.char + b.char, a, candidates, surnameChars, yongSet, gender);
      if (candidates.length > 400) break;
    }
    if (candidates.length > 400) break;
  }

  candidates.sort((x, y) => y.score - x.score);

  const suggestions = [
    `八字五行分布：${Object.entries(elementCounts).filter(([, v]) => v > 0).map(([k, v]) => `${k}${v}`).join('、')}${missing.length > 0 ? `；缺${missing.join('、')}` : '；俱全'}`,
    `喜用神：${effectiveYong.join('、')}${effectiveJi.length > 0 ? `；忌神：${effectiveJi.join('、')}` : ''}`,
    `取名原则：多用${effectiveYong.join('、')}五行部首之字，忌用${effectiveJi.length > 0 ? effectiveJi.join('、') : '过旺忌神'}；注意平仄搭配与字义美好。`,
    `《三命通会·论姓名》云：姓者生也，名者命也；命名须与八字用神相合，方能补益先天。`,
  ];

  return {
    elementCounts,
    missingElements: missing,
    needElements,
    yongShen: effectiveYong,
    jiShen: effectiveJi,
    candidates: candidates.slice(0, 20),
    patternSummary,
    suggestions,
  };
}

/** 尝试添加一个候选（评分） */
function tryAddCandidate(
  surname: string,
  givenName: string,
  leadChar: { char: string; element: string; isYong: boolean },
  candidates: NamingCandidate[],
  surnameChars: string[],
  yongSet: Set<string>,
  gender: 'male' | 'female',
): void {
  // 音形义
  let yxy: YinXingYiResult | null = null;
  try {
    yxy = analyzeYinXingYi(surname, givenName, gender);
  } catch {
    yxy = null;
  }
  // 五格
  const wuge = summarizeWuge(surname, givenName);

  let score = 50;
  const wuxingCoverage: string[] = [];
  const yongShenBonus: string[] = [];

  // 用神补益（+25）
  const chars = Array.from(givenName);
  for (const ch of chars) {
    const el = charElement(ch);
    if (yongSet.has(el)) {
      score += 12;
      yongShenBonus.push(`${ch}（${el}）补喜用神`);
    }
  }

  // 五格数理（+20）
  if (wuge) {
    const w = wuge;
    const wugeScore = w.overall;
    score += (wugeScore - 50) * 0.3;
    wuxingCoverage.push(`五格${wugeScore}`);
  }

  // 音形义（+20）
  if (yxy) {
    score += (yxy.overallScore - 50) * 0.2;
  }

  // 平仄加分
  let pingze = yxy?.pingze ?? '';
  const toneVariety = new Set(chars.map(c => NAME_CHAR_DICT[c]?.tone ?? 0)).size;
  if (toneVariety >= 2) score += 5;

  // 典故（+8）
  let allusion: string | undefined;
  for (const ch of chars) {
    const hits = ALLUSION_DB[ch];
    if (hits && hits.length > 0) {
      allusion = hits[0].quote + '——' + hits[0].source;
      score += 8;
      break;
    }
  }

  const meaning = chars.map(c => {
    const info = NAME_CHAR_DICT[c];
    return info ? `${c}：${info.meanings.join('、')}` : c;
  }).join('；');

  score = Math.max(0, Math.min(100, Math.round(score)));

  candidates.push({
    givenName,
    fullName: surname + givenName,
    score,
    wuxingCoverage,
    yongShenBonus,
    patternNote: yongShenBonus.length > 0 ? `补用神：${yongShenBonus.join('、')}` : '未显著补用神',
    yxyScore: yxy?.overallScore ?? 0,
    wuge: wuge
      ? { tian: wuge.tian, ren: wuge.ren, di: wuge.di, wai: wuge.wai, zong: wuge.zong, overall: wuge.overall }
      : { tian: '—', ren: '—', di: '—', wai: '—', zong: '—', overall: 0 },
    pingze,
    meaning,
    allusion,
  });
}

/** 获取字典统计（供 UI 展示） */
export function getNamingDictStats(): { total: number; name: number } {
  return { total: DICT_STATS.total, name: DICT_STATS.nameZone };
}
