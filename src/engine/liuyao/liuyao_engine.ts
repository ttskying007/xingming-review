/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 六爻纳甲排盘引擎 (Liuyao Najia Engine)
 *
 * 实现铜钱起卦、数字起卦、时间起卦及纳甲装卦全流程。
 * 依赖项目已有干支常量（TIANGAN / BRANCHES / CLASH_MAP）和五行工具。
 */

import { TIANGAN, BRANCHES, CLASH_MAP } from "../constants.ts";
import { solarToLunar } from "../date_selection_engine.ts";
import { FIVE_ELEMENTS } from "../bazi/ganzhi.ts";
import {
  SHENG_MAP,
  KE_MAP,
  elementThatGeneratesMe,
  elementThatOvercomesMe,
} from "../bazi/bazi_wuxing_utils.ts";
import {
  TRIGRAMS,
  CODE_TO_TRIGRAM,
  trigramNameOfCode,
  TRIGRAM_TO_HEXAGRAM,
  HEXAGRAM_INDEX,
  HEXAGRAM_TEXTS,
  NAYIN_GAN,
  NAYIN_ZHI,
  NAYIN_ZHI_UPPER,
  LIU_SHEN_ORDER,
  DAY_GAN_LIUSHEN,
  EIGHT_PALACES,
  type HexagramMeta,
} from "./hexagram_data.ts";

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

export interface Trigram {
  name: string;
  symbol: string;
  element: string;
  nature: string;
}

export interface Hexagram {
  name: string;
  number: number;
  judgment: string;
  xiang: string;
}

export interface YaoLine {
  position: number;            // 0-5 (初爻到上爻)
  yinYang: "yin" | "yang";
  isDong: boolean;
  bianYinYang?: "yin" | "yang";
  diZhi: string;
  liuQin: string;
  liuShen: string;
  isShiYao: boolean;
  isYingYao: boolean;
  isKongWang: boolean;
  isYuePo: boolean;
  isRiChong: boolean;
}

export interface LiuyaoChart {
  method: "coin" | "number" | "time" | "manual";
  question?: string;
  castTime: Date;
  upperTrigram: Trigram;
  lowerTrigram: Trigram;
  hexagram: Hexagram;
  bianHexagram?: Hexagram;
  yaoLines: YaoLine[];
  shiYao: number;
  yingYao: number;
  guaGong: string;
  guaShen: string;
  monthBranch: string;
  dayBranch: string;
  dayGan: string;
  summary: string;
}

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

/** 计算日期的干支 (以公历日期推算) */
export function getDayGanZhi(date: Date, lateZiNextDay = true): { gan: string; zhi: string } {
  const ref = new Date(2000, 0, 7); // 2000-01-07 = 甲子日
  const diffMs = date.getTime() - ref.getTime();
  let days = Math.floor(diffMs / 86400000);
  // B596【口径统一】晚子时（≥23 时）换次日日辰：与全库日辰换日界统一（八字
  // getGanzhiDayIndex hour>=23、阳宅 riri_feixing lateZiNextDay 默认 true 同口径）——
  // 六爻主流实践夜子时属次日日辰（《增删卜易》系）；子正（0 时）换日派为登记分野，
  // 需要者可传 lateZiNextDay=false。
  if (lateZiNextDay && date.getHours() >= 23) {
    days += 1;
  }
  const idx = ((days % 60) + 60) % 60;
  return { gan: TIANGAN[idx % 10], zhi: BRANCHES[idx % 12] };
}

/** 根据公历月份近似推算月建地支（节气简化版） */
export function getMonthBranch(date: Date): string {
  // 简化：以立春(~2月4日)为寅月起点，每月一节
  const month = date.getMonth(); // 0-based
  const day = date.getDate();
  // 立春大约2月4日，惊蛰3月6日，清明4月5日，立夏5月6日，芒种6月6日，小暑7月7日
  // 立秋8月7日，白露9月8日，寒露10月8日，立冬11月7日，大雪12月7日，小寒1月6日
  const jieqiMonth = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]; // 节气所在月(0-based)
  const jieqiDay = [6, 4, 6, 5, 6, 7, 7, 8, 8, 7, 7, 6];

  let yueIdx = 0; // 寅=0 (地支寅起始)
  for (let i = 0; i < 12; i++) {
    const m = jieqiMonth[i];
    const d = jieqiDay[i];
    if (month > m || (month === m && day >= d)) {
      yueIdx = i;
    }
  }
  // 寅月=地支寅(index 2), 顺推
  return BRANCHES[(yueIdx + 2) % 12];
}

/** 空亡计算：由日干支推算空亡地支 */
function getKongWang(dayGan: string, dayZhi: string): string[] {
  const gIdx = TIANGAN.indexOf(dayGan);
  const zIdx = BRANCHES.indexOf(dayZhi);
  if (gIdx === -1 || zIdx === -1) return [];
  const xunZhiIdx = (zIdx - gIdx + 12) % 12;
  // 空亡 = 旬尾后两位
  return [BRANCHES[(xunZhiIdx + 10) % 12], BRANCHES[(xunZhiIdx + 11) % 12]];
}

/** 构建 Trigram 对象 */
function makeTrigram(name: string): Trigram {
  const info = TRIGRAMS[name];
  return { name: info.name, symbol: info.symbol, element: info.element, nature: info.nature };
}

/** 构建 Hexagram 对象 */
function makeHexagram(hexName: string, idx: number): Hexagram {
  const texts = HEXAGRAM_TEXTS[hexName];
  return {
    name: hexName,
    number: idx,
    judgment: texts?.judgment || "（卦辞待补）",
    xiang: texts?.xiang || "（大象辞待补）",
  };
}

/** 根据六亲规则确定六亲名称（以卦宫五行为"我"） */
function getLiuQin(palaceElement: string, yaoElement: string): string {
  // B3965：任一侧五行未解析 ⇒ 「未定」（旧写法落到尾句「兄弟」：未知五行被当成比和）
  if (!palaceElement || !yaoElement) return "未定";
  if (yaoElement === palaceElement) return "兄弟";               // 同我者
  if (elementThatGeneratesMe(palaceElement) === yaoElement) return "父母"; // 生我者
  if (SHENG_MAP[palaceElement] === yaoElement) return "子孙";   // 我生者
  if (elementThatOvercomesMe(palaceElement) === yaoElement) return "官鬼"; // 克我者
  if (KE_MAP[palaceElement] === yaoElement) return "妻财";      // 我克者
  return "兄弟";
}

// ═══════════════════════════════════════════
// 核心装卦函数
// ═══════════════════════════════════════════

/**
 * 根据上下卦和日月干支进行纳甲装卦
 */
function zhuangGua(
  upperName: string,
  lowerName: string,
  dayGan: string,
  dayZhi: string,
  monthZhi: string,
): {
  hexMeta: HexagramMeta;
  yaoLines: YaoLine[];
  shiYao: number;
  yingYao: number;
} {
  const key = `${upperName}-${lowerName}`;
  // B3950：查不到 ⇒ 直接抛错，**不再先落一个假卦名"未知卦"**（旧写法会让错误信息变成「未找到卦象: X-未知卦」，
  // 让人以为是"六十四卦表缺这条"，实际是上下卦名本身不对）
  const hexName = TRIGRAM_TO_HEXAGRAM[key];
  if (!hexName) {
    throw new Error(`上下卦组合不在六十四卦表中: ${key}（上=${upperName} 下=${lowerName}）`);
  }
  const hexMeta = HEXAGRAM_INDEX[hexName];

  if (!hexMeta) {
    throw new Error(`六十四卦表缺少卦名: ${hexName}（key=${key}）`);
  }

  const { palace, palaceElement, shiYao, yingYao } = hexMeta;

  // 空亡
  const kongWangBranches = getKongWang(dayGan, dayZhi);

  // 月破（与月建相冲）
  const yuePoBranch = CLASH_MAP[monthZhi] || "";

  // 日冲（与日建相冲）
  const riChongBranch = CLASH_MAP[dayZhi] || "";

  // 六神起始索引
  // B3986：日干缺表 ⇒ 报错（旧写法兜 0：六神从“青龙”起，六爻六神全错位）
  const liushenStart = DAY_GAN_LIUSHEN[dayGan];
  if (liushenStart === undefined) {
    throw new Error(`六神安位失败：日干「${String(dayGan)}」不在十干六神起表内`);
  }

  // 构建六爻（从初爻到上爻，position 0-5）
  const yaoLines: YaoLine[] = [];

  for (let pos = 0; pos < 6; pos++) {
    const isUpper = pos >= 3;
    const trigramName = isUpper ? upperName : lowerName;
    const localPos = isUpper ? pos - 3 : pos;

    // 地支
    const zhiTable = isUpper ? NAYIN_ZHI_UPPER : NAYIN_ZHI;
    const diZhi = zhiTable[trigramName][localPos];

    // 阴阳（由地支决定：子寅辰午申戌=阳，丑卯巳未酉亥=阴）
    const zhiIdx = BRANCHES.indexOf(diZhi);
    const yinYang: "yin" | "yang" = zhiIdx % 2 === 0 ? "yang" : "yin";

    // 六亲
    // B3965：爻五行缺表 ⇒ 空串（getLiuQin 对空串返回「未定」，不落「土/兄弟」）
    const yaoElement = FIVE_ELEMENTS[diZhi as keyof typeof FIVE_ELEMENTS] ?? '';
    const liuQin = getLiuQin(palaceElement, yaoElement);

    // 六神
    const liuShen = LIU_SHEN_ORDER[(liushenStart + pos) % 6];

    // 状态
    const isKongWang = kongWangBranches.includes(diZhi);
    const isYuePo = diZhi === yuePoBranch;
    const isRiChong = diZhi === riChongBranch;

    yaoLines.push({
      position: pos,
      yinYang,
      isDong: false,
      diZhi,
      liuQin,
      liuShen,
      isShiYao: pos === shiYao,
      isYingYao: pos === yingYao,
      isKongWang,
      isYuePo,
      isRiChong,
    });
  }

  return { hexMeta, yaoLines, shiYao, yingYao };
}

// ═══════════════════════════════════════════
// 起卦方法
// ═══════════════════════════════════════════

/**
 * 铜钱起卦：6次掷铜钱结果
 * 每次3枚铜钱，结果用正面数表示 (1/2/3)
 * 3正=老阴(动) / 2正1反=少阳 / 1正2反=少阴 / 3反=老阳(动)
 * @param coinResults 6组掷币结果，每组3枚（1=正面/字，0=反面/花）
 * @param opts 可选参数
 */
export function castByCoin(
  coinResults: number[][],
  opts?: { question?: string; castTime?: Date; dayGanZhi?: { gan: string; zhi: string }; monthBranch?: string },
): LiuyaoChart {
  const castTime = opts?.castTime || new Date();
  const dayGZ = opts?.dayGanZhi || getDayGanZhi(castTime);
  const monthZhi = opts?.monthBranch || getMonthBranch(castTime);

  // 解析每爻：sum of 3 coins (正面=1, 反面=0)
  // 3正面(3) = 老阴(阴动), 2正面(2) = 少阳, 1正面(1) = 少阴, 0正面(0) = 老阳(阳动)
  const yaoValues: number[] = [];
  for (const coins of coinResults.slice(0, 6)) {
    const sum = coins.reduce((a, b) => a + b, 0);
    yaoValues.push(sum);
  }

  // 映射为阴阳和动爻
  const yinYangMap: Record<number, { yy: "yin" | "yang"; dong: boolean }> = {
    3: { yy: "yin", dong: true },   // 老阴 → 阴动变阳
    2: { yy: "yang", dong: false }, // 少阳 → 静阳
    1: { yy: "yin", dong: false },  // 少阴 → 静阴
    0: { yy: "yang", dong: true },  // 老阳 → 阳动变阴
  };

  const yaoData = yaoValues.map(v => yinYangMap[v] || { yy: "yin" as const, dong: false });

  // 确定上下卦（初爻到三爻=下卦，四爻到六爻=上卦）
  const lowerCode = yaoData[0].yy === "yang" ? 1 : 0;
  const lowerCode2 = (yaoData[1].yy === "yang" ? 1 : 0) << 1;
  const lowerCode3 = (yaoData[2].yy === "yang" ? 1 : 0) << 2;
  const upperCode = yaoData[3].yy === "yang" ? 1 : 0;
  const upperCode2 = (yaoData[4].yy === "yang" ? 1 : 0) << 1;
  const upperCode3 = (yaoData[5].yy === "yang" ? 1 : 0) << 2;

  // B3950：爻码→卦名查不到 ⇒ **显式失败**（旧写法 `|| "坤"` 会把整卦静默换成坤，排出另一卦）
  const lowerTrigramName = trigramNameOfCode(lowerCode | lowerCode2 | lowerCode3);
  const upperTrigramName = trigramNameOfCode(upperCode | upperCode2 | upperCode3);
  if (!lowerTrigramName || !upperTrigramName) {
    throw new Error(`爻码→卦名解析失败（下 ${lowerCode | lowerCode2 | lowerCode3} / 上 ${upperCode | upperCode2 | upperCode3}）：CODE_TO_TRIGRAM 表不完整`);
  }

  // 装卦
  const { hexMeta, yaoLines, shiYao, yingYao } = zhuangGua(
    upperTrigramName, lowerTrigramName, dayGZ.gan, dayGZ.zhi, monthZhi
  );

  // 设置动爻
  for (let i = 0; i < 6; i++) {
    if (yaoData[i].dong) {
      yaoLines[i].isDong = true;
      yaoLines[i].bianYinYang = yaoData[i].yy === "yang" ? "yin" : "yang";
    }
  }

  // 变卦
  const hasDong = yaoData.some(d => d.dong);
  let bianHexagram: Hexagram | undefined;
  if (hasDong) {
    const bianYao = yaoData.map(d =>
      d.dong ? (d.yy === "yang" ? "yin" : "yang") : d.yy
    );
    const bLower = (bianYao[0] === "yang" ? 1 : 0) | ((bianYao[1] === "yang" ? 1 : 0) << 1) | ((bianYao[2] === "yang" ? 1 : 0) << 2);
    const bUpper = (bianYao[3] === "yang" ? 1 : 0) | ((bianYao[4] === "yang" ? 1 : 0) << 1) | ((bianYao[5] === "yang" ? 1 : 0) << 2);
    const bLowerName = trigramNameOfCode(bLower); // B3950：查不到 ⇒ undefined（下面按"无变卦"处理）
    const bUpperName = trigramNameOfCode(bUpper);
    // B3950：上下卦任一解析失败、或组合不在表内 ⇒ **不产出变卦**（旧写法落"未知卦"，
    // 会被当成一个真存在的卦名往下传；现在保持 `bianHexagram` 为 undefined）
    if (bUpperName && bLowerName) {
      const bKey = `${bUpperName}-${bLowerName}`;
      const bName = TRIGRAM_TO_HEXAGRAM[bKey];
      if (bName) bianHexagram = makeHexagram(bName, 0);
    }
  }

  // 卦身（简化：取世爻地支）
  const guaShen = yaoLines[shiYao]?.diZhi || "";

  const hexTexts = HEXAGRAM_TEXTS[hexMeta.name];
  const summary = `${hexMeta.name}（${hexMeta.palace}，${hexMeta.palaceElement}宫）\n` +
    `世爻：第${shiYao + 1}爻 | 应爻：第${yingYao + 1}爻\n` +
    `卦辞：${hexTexts?.judgment || "（待补）"}\n` +
    `大象：${hexTexts?.xiang || "（待补）"}`;

  return {
    method: "coin",
    question: opts?.question,
    castTime,
    upperTrigram: makeTrigram(upperTrigramName),
    lowerTrigram: makeTrigram(lowerTrigramName),
    hexagram: makeHexagram(hexMeta.name, hexMeta.palaceIndex),
    bianHexagram,
    yaoLines,
    shiYao,
    yingYao,
    guaGong: hexMeta.palace,
    guaShen,
    monthBranch: monthZhi,
    dayBranch: dayGZ.zhi,
    dayGan: dayGZ.gan,
    summary,
  };
}

/**
 * 数字起卦：两个正整数
 * num1 % 8 = 上卦, num2 % 8 = 下卦, (num1+num2) % 6 = 动爻
 */
export function castByNumber(
  num1: number,
  num2: number,
  opts?: { question?: string; castTime?: Date; dayGanZhi?: { gan: string; zhi: string }; monthBranch?: string },
): LiuyaoChart {
  // B3965：先验入参（旧行为：NaN % 8 = NaN ⇒ falsy ⇒ 8 ⇒ 坤卦：非法输入得到一张看起来正常的坤为地）
  for (const [name, v] of [['num1', num1], ['num2', num2]] as const) {
    if (!Number.isFinite(v) || !Number.isInteger(v) || v <= 0) {
      throw new Error(`数字起卦失败：${name} 必须是正整数（收到 ${String(v)}）`);
    }
  }
  const castTime = opts?.castTime || new Date();
  const dayGZ = opts?.dayGanZhi || getDayGanZhi(castTime);
  const monthZhi = opts?.monthBranch || getMonthBranch(castTime);

  // 上卦：num1 % 8 (0→8=坤)
  const upperIdx = num1 % 8 || 8;
  // 下卦：num2 % 8 (0→8=坤)
  const lowerIdx = num2 % 8 || 8;
  // 动爻：(num1+num2) % 6 (0→6)
  const dongPos = (num1 + num2) % 6 || 6;

  // 先天卦数：1乾2兑3离4震5巽6坎7艮8坤
  // B3965：索引越界/非数 ⇒ **显式抛错**（旧写法兜「坤」：NaN 起卦会静静变成坤为地）
  const xiantianMap = ["", "乾", "兑", "离", "震", "巽", "坎", "艮", "坤"];
  const trigramAt = (idx: number, side: string): string => {
    const name = Number.isInteger(idx) ? xiantianMap[idx] : undefined;
    if (!name) throw new Error(`数字起卦失败：${side}索引 ${idx} 不在先天八卦数 1-8 内`);
    return name;
  };
  const upperName = trigramAt(upperIdx, '上卦');
  const lowerName = trigramAt(lowerIdx, '下卦');

  const { hexMeta, yaoLines, shiYao, yingYao } = zhuangGua(
    upperName, lowerName, dayGZ.gan, dayGZ.zhi, monthZhi
  );

  // 设置动爻
  const dongIdx = dongPos - 1;
  if (dongIdx >= 0 && dongIdx < 6) {
    yaoLines[dongIdx].isDong = true;
    yaoLines[dongIdx].bianYinYang = yaoLines[dongIdx].yinYang === "yang" ? "yin" : "yang";
  }

  // 变卦
  let bianHexagram: Hexagram | undefined;
  if (dongIdx >= 0 && dongIdx < 6) {
    const bianYaoYinYang: ("yin" | "yang")[] = yaoLines.map((y, i) =>
      i === dongIdx ? (y.yinYang === "yang" ? "yin" : "yang") : y.yinYang
    );
    const bLower = (bianYaoYinYang[0] === "yang" ? 1 : 0) | ((bianYaoYinYang[1] === "yang" ? 1 : 0) << 1) | ((bianYaoYinYang[2] === "yang" ? 1 : 0) << 2);
    const bUpper = (bianYaoYinYang[3] === "yang" ? 1 : 0) | ((bianYaoYinYang[4] === "yang" ? 1 : 0) << 1) | ((bianYaoYinYang[5] === "yang" ? 1 : 0) << 2);
    const bLowerName = trigramNameOfCode(bLower); // B3950：查不到 ⇒ undefined（下面按"无变卦"处理）
    const bUpperName = trigramNameOfCode(bUpper);
    // B3950：上下卦任一解析失败、或组合不在表内 ⇒ **不产出变卦**（旧写法落"未知卦"，
    // 会被当成一个真存在的卦名往下传；现在保持 `bianHexagram` 为 undefined）
    if (bUpperName && bLowerName) {
      const bKey = `${bUpperName}-${bLowerName}`;
      const bName = TRIGRAM_TO_HEXAGRAM[bKey];
      if (bName) bianHexagram = makeHexagram(bName, 0);
    }
  }

  const guaShen = yaoLines[shiYao]?.diZhi || "";
  const hexTexts = HEXAGRAM_TEXTS[hexMeta.name];
  const summary = `${hexMeta.name}（${hexMeta.palace}，${hexMeta.palaceElement}宫）\n` +
    `世爻：第${shiYao + 1}爻 | 应爻：第${yingYao + 1}爻\n` +
    `动爻：第${dongPos}爻\n` +
    `卦辞：${hexTexts?.judgment || "（待补）"}`;

  return {
    method: "number",
    question: opts?.question,
    castTime,
    upperTrigram: makeTrigram(upperName),
    lowerTrigram: makeTrigram(lowerName),
    hexagram: makeHexagram(hexMeta.name, hexMeta.palaceIndex),
    bianHexagram,
    yaoLines,
    shiYao,
    yingYao,
    guaGong: hexMeta.palace,
    guaShen,
    monthBranch: monthZhi,
    dayBranch: dayGZ.zhi,
    dayGan: dayGZ.gan,
    summary,
  };
}

/**
 * 时间起卦：以年月日时推算
 * 上卦 = (年支数 + 月数 + 日数) % 8
 * 下卦 = (年支数 + 月数 + 日数 + 时辰数) % 8
 * 动爻 = (年支数 + 月数 + 日数 + 时辰数) % 6
 */
export function castByTime(
  date: Date,
  opts?: { question?: string; dayGanZhi?: { gan: string; zhi: string }; monthBranch?: string },
): LiuyaoChart {
  const dayGZ = opts?.dayGanZhi || getDayGanZhi(date);
  const monthZhi = opts?.monthBranch || getMonthBranch(date);

  // B592【真bug修复】梅花易数年月日时起卦须用农历（《梅花易数·年月日时起例》：子年一数、寅月三数
  // 按农历月序、日按农历日数）——原实现误用公历年/月/日数，卦象系统性错位。
  // 农历走 solarToLunar 精确历表（B589/B590/B591 单源）；闰月按 B588 iztro dateLeapAddition
  // 同构口径（闰后15天归下月，项目统一口径，developer_note）。
  const lunar = solarToLunar(date);
  const lunarMonth = lunar.isLeap && lunar.day > 15 ? Math.min(12, lunar.month + 1) : lunar.month;
  const year = lunar.year;
  const month = lunarMonth;
  const day = lunar.day;
  const hour = date.getHours();

  // 年支序号（以子年=1计算，子=1丑=2...）—— B592：年数改农历年（梅花原著口径）
  const yearZhiIdx = ((year - 4) % 12 + 12) % 12 + 1;

  // 时辰（地支序号 1-12）
  // 子时 23-1, 丑时 1-3, 寅时 3-5, ...
  let shiChenIdx: number;
  if (hour >= 23 || hour < 1) shiChenIdx = 1;
  else shiChenIdx = Math.floor((hour + 1) / 2) + 1;
  if (shiChenIdx > 12) shiChenIdx = 12;

  const xiantianMap = ["", "乾", "兑", "离", "震", "巽", "坎", "艮", "坤"];

  const sum1 = yearZhiIdx + month + day;
  const sum2 = sum1 + shiChenIdx;

  const upperIdx = sum1 % 8 || 8;
  const lowerIdx = sum2 % 8 || 8;
  const dongPos = sum2 % 6 || 6;

  // B3965：索引越界/非数 ⇒ 显式抛错（旧写法兜「坤」）
  const trigramAt = (idx: number, side: string): string => {
    const name = Number.isInteger(idx) ? xiantianMap[idx] : undefined;
    if (!name) throw new Error(`时间起卦失败：${side}索引 ${idx} 不在先天八卦数 1-8 内`);
    return name;
  };
  const upperName = trigramAt(upperIdx, '上卦');
  const lowerName = trigramAt(lowerIdx, '下卦');

  const { hexMeta, yaoLines, shiYao, yingYao } = zhuangGua(
    upperName, lowerName, dayGZ.gan, dayGZ.zhi, monthZhi
  );

  // 设置动爻
  const dongIdx = dongPos - 1;
  if (dongIdx >= 0 && dongIdx < 6) {
    yaoLines[dongIdx].isDong = true;
    yaoLines[dongIdx].bianYinYang = yaoLines[dongIdx].yinYang === "yang" ? "yin" : "yang";
  }

  // 变卦
  let bianHexagram: Hexagram | undefined;
  if (dongIdx >= 0 && dongIdx < 6) {
    const bianYaoYinYang: ("yin" | "yang")[] = yaoLines.map((y, i) =>
      i === dongIdx ? (y.yinYang === "yang" ? "yin" : "yang") : y.yinYang
    );
    const bLower = (bianYaoYinYang[0] === "yang" ? 1 : 0) | ((bianYaoYinYang[1] === "yang" ? 1 : 0) << 1) | ((bianYaoYinYang[2] === "yang" ? 1 : 0) << 2);
    const bUpper = (bianYaoYinYang[3] === "yang" ? 1 : 0) | ((bianYaoYinYang[4] === "yang" ? 1 : 0) << 1) | ((bianYaoYinYang[5] === "yang" ? 1 : 0) << 2);
    const bLowerName = trigramNameOfCode(bLower); // B3950：查不到 ⇒ undefined（下面按"无变卦"处理）
    const bUpperName = trigramNameOfCode(bUpper);
    // B3950：上下卦任一解析失败、或组合不在表内 ⇒ **不产出变卦**（旧写法落"未知卦"，
    // 会被当成一个真存在的卦名往下传；现在保持 `bianHexagram` 为 undefined）
    if (bUpperName && bLowerName) {
      const bKey = `${bUpperName}-${bLowerName}`;
      const bName = TRIGRAM_TO_HEXAGRAM[bKey];
      if (bName) bianHexagram = makeHexagram(bName, 0);
    }
  }

  const guaShen = yaoLines[shiYao]?.diZhi || "";
  const hexTexts = HEXAGRAM_TEXTS[hexMeta.name];
  const summary = `${hexMeta.name}（${hexMeta.palace}，${hexMeta.palaceElement}宫）\n` +
    `世爻：第${shiYao + 1}爻 | 应爻：第${yingYao + 1}爻\n` +
    `动爻：第${dongPos}爻\n` +
    `卦辞：${hexTexts?.judgment || "（待补）"}`;

  return {
    method: "time",
    question: opts?.question,
    castTime: date,
    upperTrigram: makeTrigram(upperName),
    lowerTrigram: makeTrigram(lowerName),
    hexagram: makeHexagram(hexMeta.name, hexMeta.palaceIndex),
    bianHexagram,
    yaoLines,
    shiYao,
    yingYao,
    guaGong: hexMeta.palace,
    guaShen,
    monthBranch: monthZhi,
    dayBranch: dayGZ.zhi,
    dayGan: dayGZ.gan,
    summary,
  };
}

/**
 * 手动指定上下卦起卦
 */
export function castManual(
  upperName: string,
  lowerName: string,
  dongPosition?: number,
  opts?: { question?: string; castTime?: Date; dayGanZhi?: { gan: string; zhi: string }; monthBranch?: string },
): LiuyaoChart {
  const castTime = opts?.castTime || new Date();
  const dayGZ = opts?.dayGanZhi || getDayGanZhi(castTime);
  const monthZhi = opts?.monthBranch || getMonthBranch(castTime);

  const { hexMeta, yaoLines, shiYao, yingYao } = zhuangGua(
    upperName, lowerName, dayGZ.gan, dayGZ.zhi, monthZhi
  );

  let bianHexagram: Hexagram | undefined;
  if (dongPosition !== undefined && dongPosition >= 0 && dongPosition < 6) {
    yaoLines[dongPosition].isDong = true;
    yaoLines[dongPosition].bianYinYang = yaoLines[dongPosition].yinYang === "yang" ? "yin" : "yang";

    const bianYaoYinYang: ("yin" | "yang")[] = yaoLines.map((y, i) =>
      i === dongPosition ? (y.yinYang === "yang" ? "yin" : "yang") : y.yinYang
    );
    const bLower = (bianYaoYinYang[0] === "yang" ? 1 : 0) | ((bianYaoYinYang[1] === "yang" ? 1 : 0) << 1) | ((bianYaoYinYang[2] === "yang" ? 1 : 0) << 2);
    const bUpper = (bianYaoYinYang[3] === "yang" ? 1 : 0) | ((bianYaoYinYang[4] === "yang" ? 1 : 0) << 1) | ((bianYaoYinYang[5] === "yang" ? 1 : 0) << 2);
    const bLowerName = trigramNameOfCode(bLower); // B3950：查不到 ⇒ undefined（下面按"无变卦"处理）
    const bUpperName = trigramNameOfCode(bUpper);
    // B3950：上下卦任一解析失败、或组合不在表内 ⇒ **不产出变卦**（旧写法落"未知卦"，
    // 会被当成一个真存在的卦名往下传；现在保持 `bianHexagram` 为 undefined）
    if (bUpperName && bLowerName) {
      const bKey = `${bUpperName}-${bLowerName}`;
      const bName = TRIGRAM_TO_HEXAGRAM[bKey];
      if (bName) bianHexagram = makeHexagram(bName, 0);
    }
  }

  const guaShen = yaoLines[shiYao]?.diZhi || "";
  const hexTexts = HEXAGRAM_TEXTS[hexMeta.name];
  const summary = `${hexMeta.name}（${hexMeta.palace}，${hexMeta.palaceElement}宫）\n` +
    `世爻：第${shiYao + 1}爻 | 应爻：第${yingYao + 1}爻\n` +
    `卦辞：${hexTexts?.judgment || "（待补）"}`;

  return {
    method: "manual",
    question: opts?.question,
    castTime,
    upperTrigram: makeTrigram(upperName),
    lowerTrigram: makeTrigram(lowerName),
    hexagram: makeHexagram(hexMeta.name, hexMeta.palaceIndex),
    bianHexagram,
    yaoLines,
    shiYao,
    yingYao,
    guaGong: hexMeta.palace,
    guaShen,
    monthBranch: monthZhi,
    dayBranch: dayGZ.zhi,
    dayGan: dayGZ.gan,
    summary,
  };
}

/** 列出所有八宫数据 */
export function listAllPalaces() {
  return EIGHT_PALACES;
}
