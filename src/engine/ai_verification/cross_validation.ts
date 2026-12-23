/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 交叉验证规则集 (Cross-Validation Rules) — Enhanced with evidence fields
 *
 * 定义多系统之间的交叉比对规则，每条规则检查一个特定方面：
 *   - 八字 vs 紫微：旺衰等级 / 格局方向 / 用神五行
 *   - 铁板 vs 邵子：六亲条文 / 流年应期
 *   - 皇极 vs 八字：值年卦吉凶 / 方位
 *   - 紫微 vs 八字：大限走势 / 大限主星
 *   - 多系统综合：收敛性 / 严重矛盾检测
 */

import type { FullXMSYReport, KinshipConsistencyResult } from "../types.ts";
import type { CrossCheckResult } from "./verification_engine.ts";

// ============================================================
// 一、规则接口定义
// ============================================================

export interface CrossValidationRule {
  name: string;
  systemA: string;
  systemB: string;
  aspect: string;
  validate: (report: FullXMSYReport) => CrossCheckResult | null;
}

// ============================================================
// 二、辅助映射函数
// ============================================================

/** 十二生肖 */
const ZODIAC_SIGNS = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];

/** 根据公历年份取生肖 */
function getZodiacFromYear(year: number): string {
  // 1900年为鼠年基准
  const idx = ((year - 1900) % 12 + 12) % 12;
  return ZODIAC_SIGNS[idx];
}

/** 五行→方位映射（八方位制，兼容皇极方位） */
const ELEMENT_DIRECTION: Record<string, string[]> = {
  "木": ["正东", "东南"],
  "火": ["正南"],
  "土": ["中央", "东北", "西南"],
  "金": ["正西", "西北"],
  "水": ["正北"],
};

/** 旺衰等级→强弱等级 */
function wangshuaiToStrength(level: string): "strong" | "moderate" | "weak" {
  if (level === "极旺" || level === "偏旺") return "strong";
  if (level === "极弱" || level === "偏弱") return "weak";
  return "moderate";
}

/** 紫微7级亮度→强弱等级 */
function brightnessToStrength(brightness: string): "strong" | "moderate" | "weak" {
  if (brightness === "庙" || brightness === "旺" || brightness === "得") return "strong";
  if (brightness === "利" || brightness === "平") return "moderate";
  if (brightness === "不" || brightness === "陷") return "weak";
  return "moderate";
}

/** 从条文中提取生肖关键词 */
function extractZodiacFromText(text: string): string[] {
  const found: string[] = [];
  for (const sign of ZODIAC_SIGNS) {
    if (text.includes(sign)) {
      found.push(sign);
    }
  }
  return found;
}

/** 邵子六亲条文ID范围映射 */
const SHAOZI_KINSHIP_RANGES: Record<string, [number, number]> = {
  father: [3073, 3328],
  mother: [3329, 3584],
  spouse: [3585, 3840],
  children: [3841, 4096],
  sibling: [4097, 4352],
};

/** 获取邵子六亲条文（按ID范围匹配） */
function getShaoziKinshipClauses(allShaoziClauses: { id: number; clause: string }[], domain: string) {
  const range = SHAOZI_KINSHIP_RANGES[domain];
  return range
    ? allShaoziClauses.filter(c => c.id >= range[0] && c.id <= range[1])
    : [];
}

/** 从条文中提取年龄信息 */
function extractAgeFromText(text: string): number[] {
  const ages: number[] = [];
  // 匹配"XX岁"或"年方XX"
  const patterns = [/(\d+)岁/g, /年方(\d+)/g, /(\d+)年/g];
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const num = parseInt(match[1], 10);
      if (num > 0 && num < 120) {
        ages.push(num);
      }
    }
  }
  return ages;
}

// ============================================================
// 三、八字 vs 紫微 交叉验证规则
// ============================================================

/**
 * 规则1：日主旺衰等级 vs 命宫主星庙旺
 * 身旺（偏旺/极旺）→ 命宫主星应庙旺
 * 身弱（偏弱/极弱）→ 命宫主星应陷落
 */
const ruleBaziZiweiStrength: CrossValidationRule = {
  name: "日主旺衰 vs 命宫主星庙旺",
  systemA: "八字",
  systemB: "紫微",
  aspect: "旺衰等级与主星庙旺一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const bazi = report.baziScoring;
    const ziwei = report.ziweiChart;
    if (!bazi || !ziwei) return null;

    const baziStrength = wangshuaiToStrength(bazi.wangshuaiLevel);
    const mingPalace = ziwei.palaces?.[ziwei.mingGong];
    if (!mingPalace || mingPalace.mainStars.length === 0) {
      return {
        systemA: "八字",
        systemB: "紫微",
        aspect: "旺衰等级与主星庙旺一致性",
        consistent: false,
        confidence: 0.3,
        detail: `八字旺衰等级为「${bazi.wangshuaiLevel}」，但紫微命宫为空宫无主星，无法比对`,
      };
    }

    const ziweiStrength = brightnessToStrength(mingPalace.brightness);
    const consistent = baziStrength === ziweiStrength;
    const detail = `八字日主「${bazi.wangshuaiLevel}」(${baziStrength}) ↔ 紫微命宫主星「${mingPalace.mainStars.join("、")}」庙旺「${mingPalace.brightness}」(${ziweiStrength})`;

    return {
      systemA: "八字",
      systemB: "紫微",
      aspect: "旺衰等级与主星庙旺一致性",
      consistent,
      confidence: consistent ? 0.85 : 0.4,
      detail,
      evidenceA: `八字日主旺衰等级为「${bazi.wangshuaiLevel}」(${baziStrength})`,
      evidenceB: `紫微命宫主星「${mingPalace.mainStars.join("、")}」庙旺「${mingPalace.brightness}」(${ziweiStrength})`,
      reasoning: consistent ? "两系统旺衰等级一致" : "八字旺衰等级与紫微命宫主星庙旺方向不一致，可能因时辰边界或排盘口径差异导致",
    };
  },
};

/**
 * 规则2：八字格局类型 vs 紫微格局方向
 * 八字官杀格 → 紫微应有官禄宫强旺迹象
 * 八字食伤格 → 紫微应有文星/桃花迹象
 */
const ruleBaziZiweiGeju: CrossValidationRule = {
  name: "八字格局 vs 紫微格局方向",
  systemA: "八字",
  systemB: "紫微",
  aspect: "格局类型方向一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const bazi = report.baziScoring;
    const ziwei = report.ziweiChart;
    if (!bazi || !ziwei) return null;

    const gejuName = bazi.geJuName || "";
    const careerPalace = ziwei.palaces?.find((p) => p.name === "官禄");
    const wealthPalace = ziwei.palaces?.find((p) => p.name === "财帛");

    // 官杀格 → 官禄宫应有主星且庙旺
    const isOfficerGeju = gejuName.includes("官") || gejuName.includes("杀");
    const careerStrong = careerPalace && careerPalace.mainStars.length > 0 &&
      (careerPalace.brightness === "庙" || careerPalace.brightness === "旺");

    // 财格 → 财帛宫应有主星且庙旺
    const isWealthGeju = gejuName.includes("财");
    const wealthStrong = wealthPalace && wealthPalace.mainStars.length > 0 &&
      (wealthPalace.brightness === "庙" || wealthPalace.brightness === "旺");

    let consistent = true;
    let detail = `八字格局「${gejuName}」`;

    if (isOfficerGeju && !careerStrong) {
      consistent = false;
      detail += `，但紫微官禄宫${careerPalace?.brightness ?? "空宫"}偏弱`;
    } else if (isWealthGeju && !wealthStrong) {
      consistent = false;
      detail += `，但紫微财帛宫${wealthPalace?.brightness ?? "空宫"}偏弱`;
    } else {
      detail += `，紫微对应宫位状态合理`;
    }

    return {
      systemA: "八字",
      systemB: "紫微",
      aspect: "格局类型方向一致性",
      consistent,
      confidence: consistent ? 0.75 : 0.5,
      detail,
      evidenceA: `八字格局「${gejuName}」`,
      evidenceB: `紫微官禄宫${careerPalace?.brightness ?? "空宫"}，财帛宫${wealthPalace?.brightness ?? "空宫"}`,
      reasoning: consistent ? "格局与紫微对应宫位状态合理" : "八字格局方向与紫微对应宫位强弱不匹配，格局判断口径可能不同",
    };
  },
};

/**
 * 规则3：用神五行 vs 紫微喜忌宫位
 * 八字喜木 → 紫微东宫（卯/寅方位）应有吉星
 */
const ruleBaziZiweiElement: CrossValidationRule = {
  name: "用神五行 vs 紫微喜忌宫位",
  systemA: "八字",
  systemB: "紫微",
  aspect: "用神五行与宫位吉凶对应",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const bazi = report.baziScoring;
    const ziwei = report.ziweiChart;
    if (!bazi || !ziwei) return null;
    if (bazi.xiElements.length === 0) {
      return {
        systemA: "八字",
        systemB: "紫微",
        aspect: "用神五行与宫位吉凶对应",
        consistent: true,
        confidence: 0.5,
        detail: "八字为中和局无喜用神，跳过五行宫位对应检查",
      };
    }

    // 五行对应地支宫位
    const elementBranches: Record<string, string[]> = {
      "木": ["寅", "卯"],
      "火": ["巳", "午"],
      "土": ["辰", "戌", "丑", "未"],
      "金": ["申", "酉"],
      "水": ["亥", "子"],
    };
    const branchNames = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

    // 检查喜用神五行对应宫位是否有吉星
    let matchCount = 0;
    let totalCount = 0;
    const details: string[] = [];

    for (const xiElem of bazi.xiElements) {
      const branches = elementBranches[xiElem] || [];
      for (const branch of branches) {
        const idx = branchNames.indexOf(branch);
        if (idx < 0) continue;
        const palace = ziwei.palaces?.[idx];
        if (!palace) continue;
        totalCount++;
        const hasAux = palace.auxStars.length > 0;
        const hasSihua = palace.sihua.some((s) => s.includes("禄") || s.includes("权") || s.includes("科"));
        if (hasAux || hasSihua) {
          matchCount++;
        }
        details.push(`${xiElem}→${branch}宫(${palace.name}): ${hasAux || hasSihua ? "有吉星" : "无吉星"}`);
      }
    }

    if (totalCount === 0) {
      return {
        systemA: "八字",
        systemB: "紫微",
        aspect: "用神五行与宫位吉凶对应",
        consistent: true,
        confidence: 0.6,
        detail: "喜用神五行宫位未找到对应紫微宫位数据",
      };
    }

    const ratio = matchCount / totalCount;
    const consistent = ratio >= 0.4;

    return {
      systemA: "八字",
      systemB: "紫微",
      aspect: "用神五行与宫位吉凶对应",
      consistent,
      confidence: consistent ? 0.7 : 0.45,
      detail: `喜用神「${bazi.xiElements.join("、")}」对应宫位吉星匹配率${matchCount}/${totalCount}：${details.join("；")}`,
    };
  },
};

// ============================================================
// 四、铁板 vs 邵子 交叉验证规则
// ============================================================

/**
 * 规则4：六亲条文对比
 * 检查铁板与邵子关于父母属相/配偶特征等是否一致
 */
const ruleTiebanShaoziKinship: CrossValidationRule = {
  name: "铁板 vs 邵子 六亲条文",
  systemA: "铁板",
  systemB: "邵子",
  aspect: "六亲信息一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const tieban = report.tiebanResult;
    const shaozi = report.shaoziResult;
    if (!tieban || !shaozi) return null;

    // 提取各系统六亲条文
    const kinshipDomains = ["father", "mother", "spouse", "children", "sibling"];
    let totalChecks = 0;
    let matchChecks = 0;
    const details: string[] = [];

    for (const domain of kinshipDomains) {
      const tiebanClauses = tieban.clauses.filter((c) => c.domain === domain);
      const shaoziClauses = getShaoziKinshipClauses(shaozi.clauses, domain);

      if (tiebanClauses.length === 0 || shaoziClauses.length === 0) continue;

      totalChecks++;

      // 提取生肖信息进行比对
      const tiebanZodiacs = new Set<string>();
      for (const c of tiebanClauses) {
        extractZodiacFromText(c.clause).forEach((z) => tiebanZodiacs.add(z));
      }
      const shaoziZodiacs = new Set<string>();
      for (const c of shaoziClauses) {
        extractZodiacFromText(c.clause).forEach((z) => shaoziZodiacs.add(z));
      }

      // 如果双方都提取到了生肖且存在交集 → 一致
      if (tiebanZodiacs.size > 0 && shaoziZodiacs.size > 0) {
        const intersection = [...tiebanZodiacs].filter((z) => shaoziZodiacs.has(z));
        if (intersection.length > 0) {
          matchChecks++;
          details.push(`${domain}: 双方均提及${intersection.join("、")}`);
        } else {
          details.push(`${domain}: 铁板提及${[...tiebanZodiacs].join("、")}，邵子提及${[...shaoziZodiacs].join("、")}，生肖不一致`);
        }
      } else {
        // 无法提取生肖，按条文存在性视为弱一致
        matchChecks += 0.5;
        details.push(`${domain}: 双方均有条文但无法提取生肖比对`);
      }
    }

    if (totalChecks === 0) {
      return {
        systemA: "铁板",
        systemB: "邵子",
        aspect: "六亲信息一致性",
        consistent: true,
        confidence: 0.5,
        detail: "铁板或邵子六亲条文覆盖不足，无法比对",
      };
    }

    const ratio = matchChecks / totalChecks;
    const consistent = ratio >= 0.5;

    return {
      systemA: "铁板",
      systemB: "邵子",
      aspect: "六亲信息一致性",
      consistent,
      confidence: consistent ? 0.75 : 0.4,
      detail: `六亲条文比对${matchChecks}/${totalChecks}项一致：${details.join("；")}`,
    };
  },
};

/**
 * 规则5：流年应期对比
 * 检查铁板与邵子的流年应期是否指向同一年份
 */
const ruleTiebanShaoziTiming: CrossValidationRule = {
  name: "铁板 vs 邵子 流年应期",
  systemA: "铁板",
  systemB: "邵子",
  aspect: "流年应期一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const tieban = report.tiebanResult;
    const shaozi = report.shaoziResult;
    if (!tieban || !shaozi) return null;

    // 提取铁板和邵子条文中的年龄信息
    const tiebanAges = new Set<number>();
    for (const c of tieban.clauses) {
      extractAgeFromText(c.clause).forEach((a) => tiebanAges.add(a));
      if (c.id >= 2000 && c.id < 8000 && extractAgeFromText(c.clause).length > 0) {
        extractAgeFromText(c.clause).forEach((a) => tiebanAges.add(a));
      }
    }

    const shaoziAges = new Set<number>();
    for (const c of shaozi.clauses) {
      if (c.ageRange) {
        for (let a = c.ageRange[0]; a <= c.ageRange[1]; a++) {
          shaoziAges.add(a);
        }
      }
      extractAgeFromText(c.clause).forEach((a) => shaoziAges.add(a));
    }

    if (tiebanAges.size === 0 || shaoziAges.size === 0) {
      return {
        systemA: "铁板",
        systemB: "邵子",
        aspect: "流年应期一致性",
        consistent: true,
        confidence: 0.5,
        detail: "铁板或邵子条文未提取到明确年龄应期信息",
      };
    }

    // 计算年龄交集
    const intersection = [...tiebanAges].filter((a) => shaoziAges.has(a));
    const ratio = intersection.length / Math.min(tiebanAges.size, shaoziAges.size);
    const consistent = ratio >= 0.3;

    return {
      systemA: "铁板",
      systemB: "邵子",
      aspect: "流年应期一致性",
      consistent,
      confidence: consistent ? 0.7 : 0.45,
      detail: `铁板应期${tiebanAges.size}个年龄点，邵子${shaoziAges.size}个，交集${intersection.length}个（匹配率${(ratio * 100).toFixed(0)}%）`,
    };
  },
};

// ============================================================
// 五、皇极 vs 八字大运 交叉验证规则
// ============================================================

/**
 * 规则6：皇极值年卦吉凶分 vs 八字流年喜忌
 * 同一年份皇极分值高 → 八字大运流年也应为喜用神年份
 */
const ruleHuangjiBaziTrend: CrossValidationRule = {
  name: "皇极值年卦 vs 八字流年喜忌",
  systemA: "皇极",
  systemB: "八字",
  aspect: "年度吉凶趋势一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const huangji = report.huangjiResult;
    const bazi = report.baziScoring;
    if (!huangji || !bazi || !bazi.dayunScores || bazi.dayunScores.length === 0) return null;

    // 取皇极逐年分值
    const huangjiByYear = new Map<number, number>();
    for (const ys of huangji.yearlyScores) {
      huangjiByYear.set(ys.year, ys.finalScore);
    }

    // 取八字大运流年分值（展平）
    const baziByAge = new Map<number, number>();
    for (const du of bazi.dayunScores) {
      for (let i = 0; i < du.yearlyScores.length; i++) {
        const age = du.startAge + i;
        baziByAge.set(age, du.yearlyScores[i]);
      }
    }

    // 对齐比较：八字大运按age，皇极按year
    // 出生年份推算
    const birthYear = new Date(report.inputData.birthDateTime).getFullYear();
    let matchCount = 0;
    let totalPairs = 0;
    const details: string[] = [];

    for (const [age, baziScore] of baziByAge) {
      const year = birthYear + age;
      const hScore = huangjiByYear.get(year);
      if (hScore === undefined) continue;

      totalPairs++;
      // 两者都>50（吉）或都<50（凶）→ 趋势一致
      const baziDir = baziScore >= 50 ? "吉" : "凶";
      const hDir = hScore >= 50 ? "吉" : "凶";
      if (baziDir === hDir) {
        matchCount++;
      } else {
        details.push(`${age}岁(${year}年): 皇极${hScore}(${hDir}) vs 八字${baziScore}(${baziDir})`);
      }
    }

    if (totalPairs === 0) {
      return {
        systemA: "皇极",
        systemB: "八字",
        aspect: "年度吉凶趋势一致性",
        consistent: true,
        confidence: 0.5,
        detail: "皇极与八字大运时间区间未重叠，无法比对",
      };
    }

    const ratio = matchCount / totalPairs;
    const consistent = ratio >= 0.6;

    return {
      systemA: "皇极",
      systemB: "八字",
      aspect: "年度吉凶趋势一致性",
      consistent,
      confidence: consistent ? 0.8 : 0.4,
      detail: `趋势一致${matchCount}/${totalPairs}年（${(ratio * 100).toFixed(0)}%）${details.length > 0 ? `；不一致：${details.slice(0, 3).join("，")}` : ""}`,
    };
  },
};

/**
 * 规则7：皇极方位 vs 八字用神方位
 */
const ruleHuangjiBaziDirection: CrossValidationRule = {
  name: "皇极方位 vs 八字用神方位",
  systemA: "皇极",
  systemB: "八字",
  aspect: "方位五行一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const huangji = report.huangjiResult;
    const bazi = report.baziScoring;
    if (!huangji || !bazi || bazi.xiElements.length === 0) return null;

    // 八字喜用神五行 → 方位
    const xiDirections = new Set<string>();
    for (const elem of bazi.xiElements) {
      const dirs = ELEMENT_DIRECTION[elem] || [];
      dirs.forEach((d) => xiDirections.add(d));
    }

    const huangjiDir = huangji.direction;
    const consistent = xiDirections.has(huangjiDir);

    return {
      systemA: "皇极",
      systemB: "八字",
      aspect: "方位五行一致性",
      consistent,
      confidence: consistent ? 0.75 : 0.5,
      detail: `八字喜用神「${bazi.xiElements.join("、")}」对应方位${[...xiDirections].join("/")}，皇极方位「${huangjiDir}」${consistent ? "一致" : "不一致"}`,
    };
  },
};

// ============================================================
// 六、紫微大限 vs 八字大运 交叉验证规则
// ============================================================

/**
 * 规则8：紫微大限 vs 八字大运 评分走势对比
 */
const ruleZiweiBaziDaxian: CrossValidationRule = {
  name: "紫微大限 vs 八字大运 走势对比",
  systemA: "紫微",
  systemB: "八字",
  aspect: "大限/大运评分走势一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const ziwei = report.ziweiChart;
    const bazi = report.baziScoring;
    if (!ziwei || !bazi || !ziwei.daxian || ziwei.daxian.length === 0 || !bazi.dayunScores || bazi.dayunScores.length === 0) return null;

    // 对齐年龄区间比较走势
    let matchCount = 0;
    let totalPairs = 0;
    const details: string[] = [];

    for (const dx of ziwei.daxian) {
      // 找八字大运中年龄重叠的部分
      for (const du of bazi.dayunScores) {
        const overlapStart = Math.max(dx.startAge, du.startAge);
        const overlapEnd = Math.min(dx.endAge, du.endAge);
        if (overlapStart > overlapEnd) continue;

        totalPairs++;
        // 根据大限宫位计算专属评分
        const dxPalaceIdx = dx.palace;
        const dxPalace = ziwei.palaces?.[dxPalaceIdx];
        let ziweiScore = 50;
        if (dxPalace) {
          // 使用大限宫位的亮度（首主星亮度）计算专属评分
          const brightness = dxPalace.brightness;
          if (brightness === '庙') ziweiScore += 15;
          else if (brightness === '旺') ziweiScore += 10;
          else if (brightness === '陷') ziweiScore -= 10;
          // 辅星加成
          ziweiScore += dxPalace.auxStars.length * 3;
          // 煞星扣分
          ziweiScore -= dxPalace.shaStars.length * 5;
          ziweiScore = Math.max(0, Math.min(100, ziweiScore));
        }
        // 八字大运段使用 yearlyScores 平均值
        let baziScore: number;
        if (du.yearlyScores?.length) {
          const overlapYearlyScores = [];
          for (let age = overlapStart; age <= overlapEnd; age++) {
            const idx = age - du.startAge;
            if (idx >= 0 && idx < du.yearlyScores.length) {
              overlapYearlyScores.push(du.yearlyScores[idx]);
            }
          }
          baziScore = overlapYearlyScores.length > 0
            ? overlapYearlyScores.reduce((sum: number, v: number) => sum + v, 0) / overlapYearlyScores.length
            : (du.score ?? 50);
        } else {
          baziScore = du.score ?? 50;
        }

        // 走势方向比较（都偏高或都偏低）
        const zDir = ziweiScore >= 55 ? "吉" : "凶";
        const bDir = baziScore >= 55 ? "吉" : "凶";
        if (zDir === bDir) {
          matchCount++;
        } else {
          details.push(`${overlapStart}-${overlapEnd}岁: 紫微${zDir} vs 八字${bDir}`);
        }
        break; // 每个大限只匹配一个八字大运
      }
    }

    if (totalPairs === 0) {
      return {
        systemA: "紫微",
        systemB: "八字",
        aspect: "大限/大运评分走势一致性",
        consistent: true,
        confidence: 0.5,
        detail: "紫微大限与八字大运年龄区间未对齐",
      };
    }

    const ratio = matchCount / totalPairs;
    const consistent = ratio >= 0.5;

    return {
      systemA: "紫微",
      systemB: "八字",
      aspect: "大限/大运评分走势一致性",
      consistent,
      confidence: consistent ? 0.7 : 0.45,
      detail: `走势一致${matchCount}/${totalPairs}段${details.length > 0 ? `；不一致：${details.slice(0, 3).join("，")}` : ""}`,
    };
  },
};

/**
 * 规则9：大限宫主星 vs 大运干支喜忌
 * 紫微大限宫主星庙旺 → 八字大运干支应为喜用神
 */
const ruleZiweiBaziDaxianStar: CrossValidationRule = {
  name: "大限主星 vs 大运干支喜忌",
  systemA: "紫微",
  systemB: "八字",
  aspect: "大限主星庙旺与大运喜忌对应",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const ziwei = report.ziweiChart;
    const bazi = report.baziScoring;
    if (!ziwei || !bazi || !ziwei.daxian || ziwei.daxian.length === 0 || !bazi.dayunScores || bazi.dayunScores.length === 0) return null;

    const branchNames = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    let matchCount = 0;
    let totalPairs = 0;
    const details: string[] = [];

    for (const dx of ziwei.daxian) {
      const palace = ziwei.palaces?.[dx.palace];
      if (!palace) continue;

      // 找八字大运中年龄重叠的
      const du = bazi.dayunScores.find((d) => d.startAge <= dx.startAge && d.endAge >= dx.startAge);
      if (!du) continue;

      totalPairs++;
      const starBright = brightnessToStrength(palace.brightness);
      const duScore = du.score;
      const duDir = duScore >= 55 ? "吉" : "凶";

      // 主星庙旺(强) → 大运应为吉；主星陷落(弱) → 大运应为凶
      const expectedDir = starBright === "strong" ? "吉" : starBright === "weak" ? "凶" : "neutral";
      const consistent = expectedDir === "neutral" || expectedDir === duDir;

      if (consistent) {
        matchCount++;
      } else {
        details.push(`${dx.startAge}-${dx.endAge}岁: 紫微${palace.name}「${palace.brightness}」(${starBright}) → 预期${expectedDir}，八字大运${du.ganZhi}(${duDir})`);
      }
    }

    if (totalPairs === 0) {
      return {
        systemA: "紫微",
        systemB: "八字",
        aspect: "大限主星庙旺与大运喜忌对应",
        consistent: true,
        confidence: 0.5,
        detail: "无法对齐大限与大运数据进行比对",
      };
    }

    const ratio = matchCount / totalPairs;
    const consistent = ratio >= 0.5;

    return {
      systemA: "紫微",
      systemB: "八字",
      aspect: "大限主星庙旺与大运喜忌对应",
      consistent,
      confidence: consistent ? 0.7 : 0.45,
      detail: `主星-喜忌匹配${matchCount}/${totalPairs}段${details.length > 0 ? `；不一致：${details.slice(0, 3).join("，")}` : ""}`,
    };
  },
};

// ============================================================
// 七、多系统综合验证规则
// ============================================================

/**
 * 规则10：多系统综合收敛性检查
 * 3+系统评分方向一致 → 高置信
 * 系统间严重矛盾 → 低置信
 */
const ruleMultiSystemConvergence: CrossValidationRule = {
  name: "多系统综合收敛性",
  systemA: "综合",
  systemB: "综合",
  aspect: "多系统评分收敛性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const scores: { system: string; score: number }[] = [];

    if (report.baziScoring) {
      scores.push({ system: "八字", score: report.baziScoring.score });
    }
    if (report.ziweiChart) {
      scores.push({ system: "紫微", score: report.ziweiChart.score });
    }
    if (report.huangjiResult) {
      scores.push({ system: "皇极", score: report.huangjiResult.score });
    }
    if (report.tiebanResult) {
      scores.push({ system: "铁板", score: report.tiebanResult.score });
    }
    if (report.shaoziResult) {
      scores.push({ system: "邵子", score: report.shaoziResult.score });
    }

    if (scores.length < 2) {
      return {
        systemA: "综合",
        systemB: "综合",
        aspect: "多系统评分收敛性",
        consistent: true,
        confidence: 0.3,
        detail: `仅${scores.length}个系统有评分数据，不足以进行收敛性分析`,
      };
    }

    // 计算评分方差与方向一致性
    const scoreValues = scores.map((s) => s.score);
    const avg = scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length;
    const variance = scoreValues.reduce((sum, s) => sum + Math.pow(s - avg, 2), 0) / scoreValues.length;
    const stdDev = Math.sqrt(variance);

    // 方向判定：>55为吉，<45为凶，45-55为平
    const dirs = scoreValues.map((s) => (s >= 55 ? "吉" : s <= 45 ? "凶" : "平"));
    const dirCounts: Record<string, number> = {};
    for (const d of dirs) {
      dirCounts[d] = (dirCounts[d] || 0) + 1;
    }
    const dominantDir = Object.entries(dirCounts).sort((a, b) => b[1] - a[1])[0];

    // 标准差越小 → 收敛性越高
    const consistent = stdDev < 20;
    const confidence = Math.max(0.3, Math.min(0.95, 1 - stdDev / 50));

    const detail = `${scores.length}个系统评分：${scores.map((s) => `${s.system}=${s.score}`).join("、")}；均值${avg.toFixed(1)}，标准差${stdDev.toFixed(1)}；主导方向「${dominantDir[0]}」(${dominantDir[1]}票)`;

    return {
      systemA: "综合",
      systemB: "综合",
      aspect: "多系统评分收敛性",
      consistent,
      confidence,
      detail,
    };
  },
};

/**
 * 规则11：六亲信息与实际出生年交叉验证
 * 铁板/邵子条文中的父母属相 → 推算出生年 → 与实际出生年对比
 */
const ruleKinshipYearCheck: CrossValidationRule = {
  name: "六亲属相与出生年交叉验证",
  systemA: "铁板",
  systemB: "邵子",
  aspect: "六亲属相与出生年份逻辑一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const tieban = report.tiebanResult;
    const shaozi = report.shaoziResult;
    if (!tieban && !shaozi) return null;

    const birthYear = new Date(report.inputData.birthDateTime).getFullYear();
    const subjectZodiac = getZodiacFromYear(birthYear);

    // 从铁板和邵子条文中提取六亲属相
    const allClauses = [
      ...(tieban?.clauses ?? []).map((c) => ({ system: "铁板", domain: c.domain, text: c.clause })),
      ...(shaozi?.clauses ?? []).map((c) => ({ system: "邵子", domain: c.category, text: c.clause })),
    ];

    const fatherZodiacs = new Set<string>();
    const motherZodiacs = new Set<string>();

    for (const c of allClauses) {
      if (c.domain === "father") {
        extractZodiacFromText(c.text).forEach((z) => fatherZodiacs.add(z));
      }
      if (c.domain === "mother") {
        extractZodiacFromText(c.text).forEach((z) => motherZodiacs.add(z));
      }
    }

    // 父母属相应与命主属相不同（极少数情况下父母与子女同生肖，但概率很低）
    // 此规则主要验证条文是否自洽，而非严格排除同生肖
    let issues: string[] = [];
    if (fatherZodiacs.has(subjectZodiac)) {
      issues.push(`父亲条文提及属「${subjectZodiac}」与命主同生肖（需人工复核）`);
    }
    if (motherZodiacs.has(subjectZodiac)) {
      issues.push(`母亲条文提及属「${subjectZodiac}」与命主同生肖（需人工复核）`);
    }

    const consistent = issues.length === 0;
    return {
      systemA: "铁板",
      systemB: "邵子",
      aspect: "六亲属相与出生年份逻辑一致性",
      consistent,
      confidence: consistent ? 0.7 : 0.5,
      detail: `命主${birthYear}年属「${subjectZodiac}」；父属相条文${fatherZodiacs.size > 0 ? [...fatherZodiacs].join("、") : "无明确信息"}，母属相条文${motherZodiacs.size > 0 ? [...motherZodiacs].join("、") : "无明确信息"}${issues.length > 0 ? `；${issues.join("；")}` : ""}`,
    };
  },
};

// ============================================================
// 七-增补、新增交叉验证规则（增强版）
// ============================================================

/** 八字格局→五大类映射 */
function classifyBaziGeju(gejuName: string): "财" | "官" | "印" | "食伤" | "比劫" | "其他" {
  if (gejuName.includes("财")) return "财";
  if (gejuName.includes("官") || gejuName.includes("杀")) return "官";
  if (gejuName.includes("印")) return "印";
  if (gejuName.includes("食") || gejuName.includes("伤")) return "食伤";
  if (gejuName.includes("比") || gejuName.includes("劫") || gejuName.includes("禄") || gejuName.includes("刃")) return "比劫";
  if (gejuName.includes("从") || gejuName.includes("化")) return "其他";
  return "其他";
}

/**
 * 规则12：八字格局五大类 vs 紫微对应宫位吉凶
 * 财格 → 财帛宫吉
 * 官格 → 官禄宫吉（七杀主事业）
 * 印格 → 父母/命宫吉
 * 食伤格 → 子女/福德宫吉
 * 从格 → 命无正曜 → 一致
 */
const ruleBaziGejuCategoryZiweiPalace: CrossValidationRule = {
  name: "八字格局分类 vs 紫微宫位方向",
  systemA: "八字",
  systemB: "紫微",
  aspect: "格局五大类与紫微对应宫位吉凶一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const bazi = report.baziScoring;
    const ziwei = report.ziweiChart;
    if (!bazi || !ziwei) return null;

    const category = classifyBaziGeju(bazi.geJuName || "");
    const palaceMap: Record<string, string> = {
      "财": "财帛",
      "官": "官禄",
      "印": "父母",
      "食伤": "子女",
    };

    let consistent = true;
    let detail = `八字格局「${bazi.geJuName}」分类为「${category}」`;

    if (category === "其他") {
      // 从格 → 命无正曜 → 一致
      const mingPalace = ziwei.palaces?.[ziwei.mingGong];
      if (mingPalace && mingPalace.mainStars.length === 0) {
        detail += `，紫微命宫无正曜 → 从格与空宫一致`;
        consistent = true;
      } else {
        detail += `，从格/化格但紫微命宫有正曜 → 需人工复核`;
        consistent = false;
      }
    } else if (category === "比劫") {
      // 比劫格 → 兄弟宫应有主星庙旺
      const palace = ziwei.palaces?.find((p) => p.name === "兄弟");
      if (palace && palace.mainStars.length > 0 &&
        (palace.brightness === "庙" || palace.brightness === "旺")) {
        detail += `，紫微兄弟宫「${palace.mainStars.join("、")}」${palace.brightness} → 一致`;
        consistent = true;
      } else {
        detail += `，紫微兄弟宫偏弱 → 不一致`;
        consistent = false;
      }
    } else {
      const targetPalace = palaceMap[category];
      const palace = ziwei.palaces?.find((p) => p.name === targetPalace);
      if (!palace) {
        detail += `，紫微${targetPalace}宫数据缺失`;
        consistent = true; // 数据不足不扣分
      } else {
        const hasBright = palace.brightness === "庙" || palace.brightness === "旺" || palace.brightness === "得";
        const hasSihua = palace.sihua.some((s) => s.includes("禄") || s.includes("权") || s.includes("科"));
        if (hasBright || hasSihua) {
          detail += `，紫微${targetPalace}宫「${palace.mainStars.join("、") || "空宫"}」${palace.brightness} → 一致`;
          consistent = true;
        } else {
          detail += `，紫微${targetPalace}宫「${palace.brightness}」偏弱 → 不一致`;
          consistent = false;
        }
      }
    }

    return {
      systemA: "八字",
      systemB: "紫微",
      aspect: "格局五大类与紫微对应宫位吉凶一致性",
      consistent,
      confidence: consistent ? 0.8 : 0.45,
      detail,
    };
  },
};

/**
 * 规则13：八字旺衰等级 vs 紫微命宫亮度（精细2级差异检测）
 * 旺衰等级→数值(极旺=5,偏旺=4,中和=3,偏弱=2,极弱=1)
 * 亮度→数值(庙=5,旺=4,得=3,利=2,平=2,不=1,陷=0)
 * 差异>2级 → 标记为矛盾
 */
const ruleBaziWangshuaiZiweiBrightness2Level: CrossValidationRule = {
  name: "八字旺衰等级 vs 紫微命宫亮度(精细)",
  systemA: "八字",
  systemB: "紫微",
  aspect: "旺衰等级与主星亮度2级差异检测",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const bazi = report.baziScoring;
    const ziwei = report.ziweiChart;
    if (!bazi || !ziwei) return null;

    const mingPalace = ziwei.palaces?.[ziwei.mingGong];
    if (!mingPalace || mingPalace.mainStars.length === 0) {
      return {
        systemA: "八字",
        systemB: "紫微",
        aspect: "旺衰等级与主星亮度2级差异检测",
        consistent: true,
        confidence: 0.3,
        detail: `紫微命宫为空宫无主星，无法进行亮度比对`,
      };
    }

    const baziLevelMap: Record<string, number> = {
      "极旺": 5, "偏旺": 4, "中和": 3, "偏弱": 2, "极弱": 1,
    };
    const brightLevelMap: Record<string, number> = {
      "庙": 5, "旺": 4, "得": 3, "利": 2, "平": 2, "不": 1, "陷": 0,
    };

    const baziVal = baziLevelMap[bazi.wangshuaiLevel] ?? 3;
    const ziweiVal = brightLevelMap[mingPalace.brightness] ?? 2;
    const diff = Math.abs(baziVal - ziweiVal);

    let consistent = true;
    let detail = `八字日主「${bazi.wangshuaiLevel}」(等级${baziVal}) ↔ 紫微命宫「${mingPalace.mainStars.join("、")}」${mingPalace.brightness}(等级${ziweiVal})`;

    if (diff > 2) {
      consistent = false;
      detail += `，差异${diff}级 > 2级 → 矛盾`;
    } else if (diff === 2) {
      detail += `，差异${diff}级 → 边界`;
    } else {
      detail += `，差异${diff}级 → 一致`;
    }

    return {
      systemA: "八字",
      systemB: "紫微",
      aspect: "旺衰等级与主星亮度2级差异检测",
      consistent,
      confidence: consistent ? 0.85 : 0.35,
      detail,
      evidenceA: `八字日主「${bazi.wangshuaiLevel}」(等级${baziVal})`,
      evidenceB: `紫微命宫「${mingPalace.mainStars.join("、")}」${mingPalace.brightness}(等级${ziweiVal})`,
      reasoning: consistent ? `差异${diff}级，在可接受范围内` : `差异${diff}级 > 2级，八字旺衰与紫微主星亮度严重背离，需核查时辰精度或排盘参数`,
    };
  },
};

/**
 * 规则14：皇极卦气分 vs 八字流年评分（阈值判定）
 * 皇极卦气分>70 + 八字流年评分>60 → 一致
 * 皇极卦气分<40 + 八字流年评分<40 → 一致
 * 方向相反 → 标记为矛盾
 */
const ruleHuangjiGuaqiBaziAnnualScore: CrossValidationRule = {
  name: "皇极卦气分 vs 八字流年评分",
  systemA: "皇极",
  systemB: "八字",
  aspect: "卦气分值与流年评分阈值一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const huangji = report.huangjiResult;
    const bazi = report.baziScoring;
    if (!huangji || !bazi || !bazi.dayunScores || bazi.dayunScores.length === 0) return null;

    // 取皇极逐年分值
    const huangjiByYear = new Map<number, number>();
    for (const ys of huangji.yearlyScores) {
      huangjiByYear.set(ys.year, ys.finalScore);
    }

    // 取八字大运流年分值
    const baziByAge = new Map<number, number>();
    for (const du of bazi.dayunScores) {
      for (let i = 0; i < du.yearlyScores.length; i++) {
        const age = du.startAge + i;
        baziByAge.set(age, du.yearlyScores[i]);
      }
    }

    const birthYear = new Date(report.inputData.birthDateTime).getFullYear();
    let agreeCount = 0;
    let contradictCount = 0;
    let totalPairs = 0;
    const contradictions: string[] = [];

    for (const [age, baziScore] of baziByAge) {
      const year = birthYear + age;
      const hScore = huangjiByYear.get(year);
      if (hScore === undefined) continue;

      totalPairs++;

      // 阈值判定
      const hHigh = hScore > 70;
      const hLow = hScore < 40;
      const bHigh = baziScore > 60;
      const bLow = baziScore < 40;

      if ((hHigh && bHigh) || (hLow && bLow)) {
        agreeCount++;
      } else if ((hHigh && bLow) || (hLow && bHigh)) {
        contradictCount++;
        contradictions.push(`${age}岁(${year}年): 皇极${hScore} vs 八字${baziScore}`);
      }
      // 其他情况为中性，不计入一致也不计入矛盾
    }

    if (totalPairs === 0) {
      return {
        systemA: "皇极",
        systemB: "八字",
        aspect: "卦气分值与流年评分阈值一致性",
        consistent: true,
        confidence: 0.5,
        detail: "皇极与八字时间区间未重叠",
      };
    }

    const consistent = agreeCount >= contradictCount;
    const detail = `共${totalPairs}年比对：一致${agreeCount}年，矛盾${contradictCount}年` +
      (contradictions.length > 0 ? `（${contradictions.slice(0, 3).join("；")}）` : "");

    return {
      systemA: "皇极",
      systemB: "八字",
      aspect: "卦气分值与流年评分阈值一致性",
      consistent,
      confidence: consistent ? 0.75 : 0.4,
      detail,
      evidenceA: `皇极卦气分：一致${agreeCount}年，矛盾${contradictCount}年`,
      evidenceB: `八字流年评分：共${totalPairs}年比对`,
      reasoning: consistent ? "两系统年度吉凶趋势基本一致" : `皇极与八字在${contradictCount}个年份吉凶方向相反，皇极以卦气分值判定，八字以流年喜忌判定，两者推演逻辑不同`,
    };
  },
};

/**
 * 规则15：铁板六亲条文 vs 邵子六亲条文（领域关键词重叠检测）
 * 两系统对同一六亲都提到"属X" → 一致
 * 方向相反 → 矛盾
 */
const ruleTiebanShaoziKinshipDomainOverlap: CrossValidationRule = {
  name: "铁板六亲 vs 邵子六亲(领域重叠)",
  systemA: "铁板",
  systemB: "邵子",
  aspect: "六亲条文领域关键词重叠检测",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const tieban = report.tiebanResult;
    const shaozi = report.shaoziResult;
    if (!tieban || !shaozi) return null;

    const domains = ["father", "mother", "spouse", "children", "sibling"];
    const domainLabels: Record<string, string> = {
      father: "父亲", mother: "母亲", spouse: "配偶",
      children: "子女", sibling: "兄弟",
    };
    let totalDomains = 0;
    let agreeDomains = 0;
    const details: string[] = [];

    for (const domain of domains) {
      const tiebanClauses = tieban.clauses.filter((c) => c.domain === domain);
      const shaoziClauses = getShaoziKinshipClauses(shaozi.clauses, domain);
      if (tiebanClauses.length === 0 || shaoziClauses.length === 0) continue;

      totalDomains++;

      // 提取两系统的生肖集合
      const tbZodiacs = new Set<string>();
      for (const c of tiebanClauses) {
        extractZodiacFromText(c.clause).forEach((z) => tbZodiacs.add(z));
      }
      const szZodiacs = new Set<string>();
      for (const c of shaoziClauses) {
        extractZodiacFromText(c.clause).forEach((z) => szZodiacs.add(z));
      }

      if (tbZodiacs.size === 0 && szZodiacs.size === 0) {
        // 双方都无生肖信息 → 弱一致
        agreeDomains += 0.5;
        details.push(`${domainLabels[domain]}: 双方条文中均无生肖信息`);
      } else if (tbZodiacs.size > 0 && szZodiacs.size > 0) {
        const overlap = [...tbZodiacs].filter((z) => szZodiacs.has(z));
        if (overlap.length > 0) {
          agreeDomains++;
          details.push(`${domainLabels[domain]}: 双方均提及${overlap.join("、")} → 一致`);
        } else {
          details.push(`${domainLabels[domain]}: 铁板${[...tbZodiacs].join("、")} vs 邵子${[...szZodiacs].join("、")} → 不一致`);
        }
      } else {
        agreeDomains += 0.5;
        details.push(`${domainLabels[domain]}: 一方有生肖信息另一方无`);
      }
    }

    if (totalDomains === 0) {
      return {
        systemA: "铁板",
        systemB: "邵子",
        aspect: "六亲条文领域关键词重叠检测",
        consistent: true,
        confidence: 0.5,
        detail: "铁板或邵子六亲条文覆盖不足",
      };
    }

    const ratio = agreeDomains / totalDomains;
    const consistent = ratio >= 0.5;

    return {
      systemA: "铁板",
      systemB: "邵子",
      aspect: "六亲条文领域关键词重叠检测",
      consistent,
      confidence: consistent ? 0.75 : 0.4,
      detail: `${totalDomains}个六亲维度比对，一致${agreeDomains.toFixed(1)}个(${(ratio * 100).toFixed(0)}%)：${details.join("；")}`,
    };
  },
};

// ============================================================
// 七-2、综合置信度计算
// ============================================================

/** 交叉验证规则的权重配置 */
const CROSS_VALIDATION_WEIGHTS: Record<string, number> = {
  "八字-紫微": 0.30,     // 两个最成熟的系统
  "八字-皇极": 0.20,
  "紫微-皇极": 0.15,
  "铁板-邵子": 0.15,
  "综合-综合": 0.20,     // 其他组合
};

/** 获取规则对的权重 */
function getRuleWeight(systemA: string, systemB: string): number {
  const key1 = `${systemA}-${systemB}`;
  const key2 = `${systemB}-${systemA}`;
  return CROSS_VALIDATION_WEIGHTS[key1] ?? CROSS_VALIDATION_WEIGHTS[key2] ?? 0.20;
}

/**
 * 综合置信度计算结果
 */
export interface OverallConfidenceResult {
  /** 综合置信度 (0-100) */
  overallConfidence: number;
  /** 各规则对加权明细 */
  weightedDetails: {
    ruleName: string;
    systemA: string;
    systemB: string;
    consistent: boolean;
    weight: number;
    weightedScore: number;
  }[];
  /** 总权重 */
  totalWeight: number;
  /** 加权总分 */
  weightedSum: number;
  /** 评语 */
  summary: string;
}

/**
 * 计算交叉验证的综合置信度
 *
 * 权重分配：
 *   - 八字 vs 紫微：30%
 *   - 八字 vs 皇极：20%
 *   - 紫微 vs 皇极：15%
 *   - 铁板 vs 邵子：15%
 *   - 其他组合：20%
 *
 * 综合置信度 = Σ(每条规则的agreement * weight) / Σ(weight)
 *
 * @param crossCheckResults 所有交叉验证规则的结果
 * @returns OverallConfidenceResult 综合置信度结果
 */
export function calculateOverallConfidence(
  crossCheckResults: CrossCheckResult[],
): OverallConfidenceResult {
  const weightedDetails: OverallConfidenceResult["weightedDetails"] = [];
  let weightedSum = 0;
  let totalWeight = 0;

  for (const result of crossCheckResults) {
    const weight = getRuleWeight(result.systemA, result.systemB);
    // 利用规则自身的 confidence(0-1) 作为连续值，而非二值(0/1)
    const agreement = result.confidence;
    const weightedScore = agreement * weight;

    weightedDetails.push({
      ruleName: result.aspect,
      systemA: result.systemA,
      systemB: result.systemB,
      consistent: result.consistent,
      weight,
      weightedScore,
    });

    weightedSum += weightedScore;
    totalWeight += weight;
  }

  const overallConfidence = totalWeight > 0
    ? Math.round((weightedSum / totalWeight) * 100)
    : 50;

  const consistentCount = crossCheckResults.filter((r) => r.consistent).length;
  const totalCount = crossCheckResults.length;

  let summary: string;
  if (overallConfidence >= 80) {
    summary = `多系统交叉验证高度一致（${consistentCount}/${totalCount}条规则通过），综合置信度${overallConfidence}%，命盘数据可信度高。`;
  } else if (overallConfidence >= 60) {
    summary = `多系统交叉验证基本一致（${consistentCount}/${totalCount}条规则通过），综合置信度${overallConfidence}%，部分系统存在分歧，建议结合实际情况判断。`;
  } else {
    summary = `多系统交叉验证存在较多分歧（仅${consistentCount}/${totalCount}条规则通过），综合置信度${overallConfidence}%，建议核查出生数据或补充更多信息。`;
  }

  return {
    overallConfidence,
    weightedDetails,
    totalWeight,
    weightedSum,
    summary,
  };
}

// ============================================================
// 七点五、七政四余交叉验证规则
// ============================================================

/**
 * 七政规刡12：七政命度主星亮度 vs 紫微命宫主星亮度
 */
const ruleQizhengZiweiMingStar: CrossValidationRule = {
  name: "七政命度vs紫微命宫",
  systemA: "七政四余",
  systemB: "紫微斗数",
  aspect: "命宫主星亮度等级一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const astro = report.astrometricData;
    const ziwei = report.ziweiChart;
    if (!astro || !ziwei) return null;

    // 七政命度主星亮度
    const mingDuRuler = astro.mingDuRuler;
    const mingDuStar = astro.stars?.[mingDuRuler];
    if (!mingDuStar) return null;
    // 七政亮度: 明=strong, 半=moderate, 暗=weak
    const qizhengStrength = mingDuStar.brightness === "明" ? "strong"
      : mingDuStar.brightness === "暗" ? "weak" : "moderate";

    // 紫微命宫主星亮度
    const mingPalace = ziwei.palaces?.[ziwei.mingGong];
    if (!mingPalace || mingPalace.mainStars.length === 0) return null;
    const ziweiStrength = brightnessToStrength(mingPalace.brightness);

    const consistent = qizhengStrength === ziweiStrength;
    const detail = `七政命度主「${mingDuRuler}」亮度「${mingDuStar.brightness}」(${qizhengStrength}) ↔ 紫微命宫「${mingPalace.mainStars.join("、")}」亮度「${mingPalace.brightness}」(${ziweiStrength})`;

    return {
      systemA: "七政四余",
      systemB: "紫微斗数",
      aspect: "命宫主星亮度等级一致性",
      consistent,
      confidence: consistent ? 0.8 : 0.45,
      detail,
    };
  },
};

/**
 * 七政规刡13：七政大限行限 vs 八字大运
 */
const ruleQizhengBaziDaxian: CrossValidationRule = {
  name: "七政大限vs八字大运",
  systemA: "七政四余",
  systemB: "八字",
  aspect: "大限/大运评分方向一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const timeline = report.timeline;
    const bazi = report.baziScoring;
    if (!timeline || timeline.length === 0 || !bazi || !bazi.dayunScores || bazi.dayunScores.length === 0) return null;

    let matchCount = 0;
    let totalPairs = 0;
    const details: string[] = [];

    for (const period of timeline) {
      for (const du of bazi.dayunScores) {
        const overlapStart = Math.max(period.startAge, du.startAge);
        const overlapEnd = Math.min(period.endAge, du.endAge);
        if (overlapStart > overlapEnd) continue;

        totalPairs++;
        // 七政大限方向：根据描述中的吉凶关键词判断
        const qizhengDir = period.description.includes("吉") || period.description.includes("顺") ? "吉" : "凶";
        const baziDir = (du.score ?? 50) >= 55 ? "吉" : "凶";

        if (qizhengDir === baziDir) {
          matchCount++;
        } else {
          details.push(`${overlapStart}-${overlapEnd}岁: 七政${qizhengDir} vs 八字${baziDir}`);
        }
        break;
      }
    }

    if (totalPairs === 0) {
      return {
        systemA: "七政四余",
        systemB: "八字",
        aspect: "大限/大运评分方向一致性",
        consistent: true,
        confidence: 0.5,
        detail: "七政大限与八字大运年龄区间未对齐",
      };
    }

    const ratio = matchCount / totalPairs;
    const consistent = ratio >= 0.5;

    return {
      systemA: "七政四余",
      systemB: "八字",
      aspect: "大限/大运评分方向一致性",
      consistent,
      confidence: consistent ? 0.7 : 0.45,
      detail: `方向一致${matchCount}/${totalPairs}段${details.length > 0 ? `；不一致：${details.slice(0, 3).join("，")}` : ""}`,
    };
  },
};

/**
 * 七政规刡14：七政果老格局 vs 八字格局
 */
const ruleQizhengBaziGeju: CrossValidationRule = {
  name: "七政格局vs八字格局",
  systemA: "七政四余",
  systemB: "八字",
  aspect: "格局方向一致性",
  validate(report: FullXMSYReport): CrossCheckResult | null {
    const guolaoPatterns = report.guolaoPatterns ?? report.astrometricData?.guolaoPatterns;
    const bazi = report.baziScoring;
    if (!bazi) return null;

    const baziGeju = bazi.geJuName || "";
    // 八字格局方向
    const baziDir = baziGeju.includes("贵") || baziGeju.includes("官") ? "贵格"
      : baziGeju.includes("财") || baziGeju.includes("富") ? "富格"
      : baziGeju.includes("杀") || baziGeju.includes("伤") || baziGeju.includes("枭") ? "凶格"
      : "平格";

    // 七政果老格局方向
    let qizhengDir = "平格";
    if (guolaoPatterns && guolaoPatterns.length > 0) {
      const patternNames = guolaoPatterns.map((p: any) => p.name || p.patternName || "").join(" ");
      if (patternNames.includes("贵") || patternNames.includes("官") || patternNames.includes("显")) {
        qizhengDir = "贵格";
      } else if (patternNames.includes("财") || patternNames.includes("富")) {
        qizhengDir = "富格";
      } else if (patternNames.includes("凶") || patternNames.includes("破") || patternNames.includes("孤")) {
        qizhengDir = "凶格";
      }
    }

    const consistent = baziDir === qizhengDir;
    const detail = `八字格局「${baziGeju}」→${baziDir}，七政果老格局${guolaoPatterns && guolaoPatterns.length > 0 ? `${guolaoPatterns.length}条` : "无"}→${qizhengDir}`;

    return {
      systemA: "七政四余",
      systemB: "八字",
      aspect: "格局方向一致性",
      consistent,
      confidence: consistent ? 0.75 : 0.5,
      detail,
    };
  },
};

// ============================================================
// 八、规则集导出
// ============================================================

export const CROSS_VALIDATION_RULES: CrossValidationRule[] = [
  // 八字 vs 紫微
  ruleBaziZiweiStrength,
  ruleBaziZiweiGeju,
  ruleBaziZiweiElement,
  // 新增：八字格局分类 vs 紫微宫位
  ruleBaziGejuCategoryZiweiPalace,
  // 新增：旺衰 vs 亮度精细检测
  ruleBaziWangshuaiZiweiBrightness2Level,
  // 铁板 vs 邵子
  ruleTiebanShaoziKinship,
  ruleTiebanShaoziTiming,
  // 新增：六亲领域重叠检测
  ruleTiebanShaoziKinshipDomainOverlap,
  // 皇极 vs 八字
  ruleHuangjiBaziTrend,
  ruleHuangjiBaziDirection,
  // 新增：卦气分 vs 流年评分阈值
  ruleHuangjiGuaqiBaziAnnualScore,
  // 紫微 vs 八字
  ruleZiweiBaziDaxian,
  ruleZiweiBaziDaxianStar,
  // 多系统综合
  ruleMultiSystemConvergence,
  ruleKinshipYearCheck,
  // 七政四余
  ruleQizhengZiweiMingStar,
  ruleQizhengBaziDaxian,
  ruleQizhengBaziGeju,
];

// ============================================================
// 九、多系统六亲一致性校验 (Kinship Consistency Validation)
// ============================================================

/**
 * 铁板/邵子/八字/紫微 四系统六亲判断一致性校验
 *
 * 铁板神数 vs 邵子神数 核心差异分析：
 *
 * 1. 计算基数不同：
 *    - 铁板用「太玄数」：甲=9,乙=8,…癸=0 (递减, 范围0-9)
 *    - 邵子用「数取法」：戊=1,乙=2,癸=2,…壬=6 (递增, 范围1-10)
 *    两者对同一干支取数完全不同，导致条文ID计算基底差异巨大。
 *
 * 2. 条文ID映射范围不同：
 *    - 铁板六亲：father 1000-1399, mother 1400-1799, spouse 1800-2199, children 2200-2599, sibling 2600-2999
 *    - 邵子六亲：father 3073-3328, mother 3329-3584, spouse 3585-3840, children 3841-4096, sibling 4097-4352
 *    两者ID范围完全不重叠，无法直接按ID对比。
 *
 * 3. 推演侧重点不同：
 *    - 铁板偏「六亲刻应」：条文围绕父母属相、配偶特征、子女数量等具体六亲信息
 *    - 邵子偏「数理象」：条文更抽象，以卦象数理为主，六亲信息隐含在数理中
 *    - 邵子额外包含「事类数」(career/wealth/marriage/health/disaster/lawsuit) 领域
 *
 * 4. 时间敏感度不同：
 *    - 铁板的太玄总数仅依赖四柱干支，对出生分钟不敏感
 *    - 邵子的MinuteBase(刻分基数)对出生时分高度敏感，一刻之差可导致条文完全不同
 *
 * 5. 校正机制不同：
 *    - 铁板用「钥匙数」((条文ID + 六亲数) % 100) 进行有效性校验，∈[0,10]为有效
 *    - 邵子用「元会运世」(皇极经世大周期定位) + 邵子Base(2263 + birthYear%60) 进行时代修正
 *
 * @param report - 完整的XMSY报告
 * @returns KinshipConsistencyResult 六亲一致性校验结果
 */
export function validateKinshipConsistency(report: FullXMSYReport): KinshipConsistencyResult {
  const systemKinship: KinshipConsistencyResult["systemKinship"] = [];
  const dimensionMap: Record<string, { systems: string[]; zodiacs: Set<string>[] }> = {
    father: { systems: [], zodiacs: [] },
    mother: { systems: [], zodiacs: [] },
    spouse: { systems: [], zodiacs: [] },
    children: { systems: [], zodiacs: [] },
    sibling: { systems: [], zodiacs: [] },
  };

  // 1. 铁板六亲提取
  const tieban = report.tiebanResult;
  if (tieban && tieban.clauses.length > 0) {
    const entry: KinshipConsistencyResult["systemKinship"][0] = {
      system: "铁板",
      fatherZodiacs: [], motherZodiacs: [], spouseZodiacs: [],
      childrenInfo: [], siblingInfo: [],
    };
    for (const c of tieban.clauses) {
      const zodiacs = extractZodiacFromText(c.clause);
      if (c.domain === "father") { entry.fatherZodiacs.push(...zodiacs); dimensionMap.father.systems.push("铁板"); dimensionMap.father.zodiacs.push(new Set(zodiacs)); }
      if (c.domain === "mother") { entry.motherZodiacs.push(...zodiacs); dimensionMap.mother.systems.push("铁板"); dimensionMap.mother.zodiacs.push(new Set(zodiacs)); }
      if (c.domain === "spouse") { entry.spouseZodiacs.push(...zodiacs); dimensionMap.spouse.systems.push("铁板"); dimensionMap.spouse.zodiacs.push(new Set(zodiacs)); }
      if (c.domain === "children") { entry.childrenInfo.push(c.clause.substring(0, 30)); dimensionMap.children.systems.push("铁板"); dimensionMap.children.zodiacs.push(new Set(zodiacs)); }
      if (c.domain === "sibling") { entry.siblingInfo.push(c.clause.substring(0, 30)); dimensionMap.sibling.systems.push("铁板"); dimensionMap.sibling.zodiacs.push(new Set(zodiacs)); }
    }
    systemKinship.push(entry);
  }

  // 2. 邵子六亲提取
  const shaozi = report.shaoziResult;
  if (shaozi && shaozi.clauses.length > 0) {
    const entry: KinshipConsistencyResult["systemKinship"][0] = {
      system: "邵子",
      fatherZodiacs: [], motherZodiacs: [], spouseZodiacs: [],
      childrenInfo: [], siblingInfo: [],
    };
    // 邵子六亲条文 category 为 "六亲数"，subcategory 区分父/母/妻等
    for (const c of shaozi.clauses) {
      const zodiacs = extractZodiacFromText(c.clause);
      const sub = c.subcategory ?? "";
      if (sub.includes("父") || c.id >= 3073 && c.id <= 3328) { entry.fatherZodiacs.push(...zodiacs); dimensionMap.father.systems.push("邵子"); dimensionMap.father.zodiacs.push(new Set(zodiacs)); }
      if (sub.includes("母") || c.id >= 3329 && c.id <= 3584) { entry.motherZodiacs.push(...zodiacs); dimensionMap.mother.systems.push("邵子"); dimensionMap.mother.zodiacs.push(new Set(zodiacs)); }
      if (sub.includes("妻") || sub.includes("夫") || c.id >= 3585 && c.id <= 3840) { entry.spouseZodiacs.push(...zodiacs); dimensionMap.spouse.systems.push("邵子"); dimensionMap.spouse.zodiacs.push(new Set(zodiacs)); }
      if (sub.includes("子") || c.id >= 3841 && c.id <= 4096) { entry.childrenInfo.push(c.clause.substring(0, 30)); dimensionMap.children.systems.push("邵子"); dimensionMap.children.zodiacs.push(new Set(zodiacs)); }
      if (sub.includes("兄") || sub.includes("弟") || c.id >= 4097 && c.id <= 4352) { entry.siblingInfo.push(c.clause.substring(0, 30)); dimensionMap.sibling.systems.push("邵子"); dimensionMap.sibling.zodiacs.push(new Set(zodiacs)); }
    }
    systemKinship.push(entry);
  }

  // 3. 八字十神六亲推断
  const bazi = report.baziScoring;
  if (bazi) {
    const entry: KinshipConsistencyResult["systemKinship"][0] = {
      system: "八字",
      fatherZodiacs: [], motherZodiacs: [], spouseZodiacs: [],
      childrenInfo: [], siblingInfo: [],
    };
    // 八字通过十神推断六亲：偏财为父，正印为母，正财/正官为配偶，食神伤官为子女，比肩劫财为兄弟
    // 此处仅记录系统存在性，具体属相需要更深入的十神地支分析
    entry.fatherZodiacs.push("(十神推断:偏财)");
    entry.motherZodiacs.push("(十神推断:正印)");
    if (report.inputData?.birthDateTime) {
      const gender = report.astrometricData?.gender;
      if (gender === "男") {
        entry.spouseZodiacs.push("(十神推断:正财)");
      } else {
        entry.spouseZodiacs.push("(十神推断:正官)");
      }
    }
    entry.childrenInfo.push("(十神推断:食神伤官)");
    entry.siblingInfo.push("(十神推断:比肩劫财)");
    systemKinship.push(entry);
  }

  // 4. 紫微各宫主星推断
  const ziwei = report.ziweiChart;
  if (ziwei) {
    const entry: KinshipConsistencyResult["systemKinship"][0] = {
      system: "紫微",
      fatherZodiacs: [], motherZodiacs: [], spouseZodiacs: [],
      childrenInfo: [], siblingInfo: [],
    };
    // 紫微通过十二宫主星推断六亲：父母宫、夫妻宫、子女宫、兄弟宫
    const palaceNames = ziwei.palaces?.map(p => p.name) ?? [];
    for (const p of ziwei.palaces ?? []) {
      if (p.name === "父母" && p.mainStars.length > 0) {
        entry.fatherZodiacs.push(`(主星:${p.mainStars.join("、")})`);
      }
      if (p.name === "夫妻" && p.mainStars.length > 0) {
        entry.spouseZodiacs.push(`(主星:${p.mainStars.join("、")})`);
      }
      if (p.name === "子女" && p.mainStars.length > 0) {
        entry.childrenInfo.push(`(主星:${p.mainStars.join("、")})`);
      }
      if (p.name === "兄弟" && p.mainStars.length > 0) {
        entry.siblingInfo.push(`(主星:${p.mainStars.join("、")})`);
      }
    }
    void palaceNames;
    systemKinship.push(entry);
  }

  // 5. 计算各维度一致性
  const dimensionResults: KinshipConsistencyResult["dimensionResults"] = [];
  const dimensionLabels: Record<string, string> = {
    father: "父亲", mother: "母亲", spouse: "配偶", children: "子女", sibling: "兄弟",
  };

  let totalConsistency = 0;
  let dimCount = 0;

  for (const [dim, label] of Object.entries(dimensionLabels)) {
    const data = dimensionMap[dim];
    if (!data || data.systems.length < 2) {
      dimensionResults.push({
        dimension: label,
        consistent: true,
        detail: "数据不足，无法比对",
        agreeingSystems: [],
      });
      continue;
    }

    dimCount++;
    // 对有生肖信息的系统进行比对
    const validZodiacSets = data.zodiacs.filter(s => s.size > 0);
    if (validZodiacSets.length < 2) {
      dimensionResults.push({
        dimension: label,
        consistent: true,
        detail: `${data.systems.length}个系统有条文但生肖信息不足以比对`,
        agreeingSystems: data.systems,
      });
      totalConsistency += 0.5;
      continue;
    }

    // 检查是否存在交集
    const firstSet = validZodiacSets[0];
    let hasIntersection = false;
    const agreeing: string[] = [];
    for (let i = 1; i < validZodiacSets.length; i++) {
      for (const z of firstSet) {
        if (validZodiacSets[i].has(z)) {
          hasIntersection = true;
          agreeing.push(data.systems[i]);
        }
      }
    }

    if (hasIntersection) {
      totalConsistency += 1;
      dimensionResults.push({
        dimension: label,
        consistent: true,
        detail: `${data.systems.join("、")} 对${label}生肖判断存在交集`,
        agreeingSystems: [data.systems[0], ...agreeing],
      });
    } else {
      dimensionResults.push({
        dimension: label,
        consistent: false,
        detail: `${data.systems.join("、")} 对${label}生肖判断不一致（铁板偏六亲刻应，邵子偏数理象）`,
        agreeingSystems: [],
      });
    }
  }

  const consistencyScore = dimCount > 0 ? Math.round((totalConsistency / dimCount) * 100) : 50;

  // 6. 生成总结
  const consistentDims = dimensionResults.filter(d => d.consistent).length;
  const summary = `四系统六亲校验: ${systemKinship.length}个系统参与, ${consistentDims}/${dimensionResults.length}个维度一致(得分${consistencyScore})。` +
    `铁板(太玄数, ID 1000-2999)侧重六亲刻应; 邵子(数取法+MinuteBase, ID 3073-4608)侧重数理象; ` +
    `两者计算基数、ID范围、校正机制均不同，条文内容天然不对齐，属正常学术分歧。`;

  return {
    systemKinship,
    consistencyScore,
    dimensionResults,
    summary,
  };
}
