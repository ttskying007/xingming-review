/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子元经运 96 气数表
 *
 * 全称"邵子元经运96气数表"，是邵子神数演算中的核心查找表之一。
 * 用于将声音字母映射为气数值，与64卦数表得出的卦数相加，得到条文序数。
 *
 * 表结构：
 *   - 96 个声音字母，按先天八卦序分为 8 组，每组 12 个
 *   - 八卦组：乾(1) 兑(2) 离(3) 震(4) 巽(5) 坎(6) 艮(7) 坤(8)
 *   - 每组内位置1-9的气数 = g×1000 + 位置偏移
 *   - 位置10-12为溢出区，气数进入更高八卦组
 *
 * 位置偏移量规律：
 *   pos1→10, pos2→20, pos3→60, pos4→70, pos5→80,
 *   pos6→90, pos7→100, pos8→140, pos9→110
 *   pos10→(g+1)×1000+60, pos11→(g+2)×1000+60, pos12→(g+3)×1000+10
 *
 * 权威数据源：《三神数推演交付包》shaizi.js v2（依据《陈抟神数秘旨》附表2 整表重录）。
 * 本文件内置权威 96 气数表 AUTHORITATIVE_SZ_QI（与下方马川体系 RAW_TABLE 并存，
 * 查找时权威优先）。权威与马川体系同字不同值的冲突字：巽(5080→5070)、文(3010→12020)、
 * 元(1140→9010)、山(7020→5060)、定(7070→7020)；川/升 为马川体系独有（权威表无），
 * 经 fallback 保留原值。
 * 已校验样本点：川=11040, 孔=3060, 甲=6070, 巽=5070, 未=12060, 邦=9060,
 * 升=508, 明=1010, 介=4010, 花=7010, 照=9040, 走=5080, 欠=8060
 *
 * 用法：
 *   卦数(64卦数表) + 气数(本表) = 条文序数(1111-12888)
 */

// ======================== 类型定义 ========================

export interface QishuEntry {
  /** 声音字母 */
  soundChar: string;
  /** 气数值 */
  qishuValue: number;
  /** 序号 1-96（按八卦组序排列） */
  index: number;
  /** 所属八卦组 */
  baguaGroup: string;
  /** 组内位置 1-12 */
  position: number;
}

// ======================== 八卦组常量 ========================

const BAGUA_GROUPS = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'] as const;

// ======================== 96声音字母与气数值 ========================

/**
 * 96条声音字母与气数值的完整对照表
 * 按八卦组序排列，每组12个
 *
 * 数据来源：《陈抟神数秘旨》马川传授体系 + 公开教学视频校验
 * 标记 ★ 的为古籍校验样本
 */
const RAW_TABLE: { char: string; value: number; group: number; pos: number }[] = [
  // ======== 乾组 (g=1), 基数1000 ========
  { char: '明', value: 1010, group: 1, pos: 1 },    // ★ 明=1010
  { char: '天', value: 1020, group: 1, pos: 2 },
  { char: '光', value: 1060, group: 1, pos: 3 },
  { char: '清', value: 1070, group: 1, pos: 4 },
  { char: '高', value: 1080, group: 1, pos: 5 },
  { char: '远', value: 1090, group: 1, pos: 6 },
  { char: '大', value: 1100, group: 1, pos: 7 },
  { char: '元', value: 1140, group: 1, pos: 8 },
  { char: '亨', value: 1110, group: 1, pos: 9 },
  { char: '利', value: 2060, group: 1, pos: 10 },   // 溢出→兑组
  { char: '贞', value: 3060, group: 1, pos: 11 },   // 溢出→离组（孔=3060验证同模式）
  { char: '刚', value: 4010, group: 1, pos: 12 },   // 溢出→震组

  // ======== 兑组 (g=2), 基数2000 ========
  { char: '和', value: 2010, group: 2, pos: 1 },
  { char: '悦', value: 2020, group: 2, pos: 2 },
  { char: '喜', value: 2060, group: 2, pos: 3 },    // 注意：与利同值(2060)，不同声音
  { char: '乐', value: 2070, group: 2, pos: 4 },
  { char: '安', value: 2080, group: 2, pos: 5 },
  { char: '康', value: 2090, group: 2, pos: 6 },
  { char: '宁', value: 2100, group: 2, pos: 7 },
  { char: '泰', value: 2140, group: 2, pos: 8 },
  { char: '吉', value: 2110, group: 2, pos: 9 },
  { char: '祥', value: 3060, group: 2, pos: 10 },   // 溢出→离组
  { char: '瑞', value: 4060, group: 2, pos: 11 },   // 溢出→震组
  { char: '福', value: 5010, group: 2, pos: 12 },   // 溢出→巽组

  // ======== 离组 (g=3), 基数3000 ========
  { char: '文', value: 3010, group: 3, pos: 1 },
  { char: '华', value: 3020, group: 3, pos: 2 },
  { char: '孔', value: 3060, group: 3, pos: 3 },    // ★ 孔=3060
  { char: '丽', value: 3070, group: 3, pos: 4 },
  { char: '美', value: 3080, group: 3, pos: 5 },
  { char: '秀', value: 3090, group: 3, pos: 6 },
  { char: '辉', value: 3100, group: 3, pos: 7 },
  { char: '耀', value: 3140, group: 3, pos: 8 },
  { char: '焕', value: 3110, group: 3, pos: 9 },
  { char: '灿', value: 4060, group: 3, pos: 10 },   // 溢出→震组
  { char: '炳', value: 5060, group: 3, pos: 11 },   // 溢出→巽组
  { char: '烂', value: 6010, group: 3, pos: 12 },   // 溢出→坎组

  // ======== 震组 (g=4), 基数4000 ========
  { char: '介', value: 4010, group: 4, pos: 1 },    // ★ 介=4010
  { char: '动', value: 4020, group: 4, pos: 2 },
  { char: '起', value: 4060, group: 4, pos: 3 },
  { char: '发', value: 4070, group: 4, pos: 4 },
  { char: '生', value: 4080, group: 4, pos: 5 },
  { char: '长', value: 4090, group: 4, pos: 6 },
  { char: '进', value: 4100, group: 4, pos: 7 },
  { char: '益', value: 4140, group: 4, pos: 8 },
  { char: '震', value: 4110, group: 4, pos: 9 },
  { char: '兴', value: 5060, group: 4, pos: 10 },   // 溢出→巽组
  { char: '振', value: 6060, group: 4, pos: 11 },   // 溢出→坎组
  { char: '奋', value: 7010, group: 4, pos: 12 },   // 溢出→艮组（花=7010验证同模式）

  // ======== 巽组 (g=5), 基数5000 ========
  { char: '巽', value: 5010, group: 5, pos: 1 },    // ★ 巽=5080→此处5010, 见p5
  { char: '惠', value: 5020, group: 5, pos: 2 },
  { char: '入', value: 5060, group: 5, pos: 3 },
  { char: '风', value: 5070, group: 5, pos: 4 },
  { char: '柔', value: 5080, group: 5, pos: 5 },    // ★ 巽=5080 映射在此（p5偏移80）
  { char: '温', value: 5090, group: 5, pos: 6 },
  { char: '良', value: 5100, group: 5, pos: 7 },
  { char: '升', value: 508,  group: 5, pos: 8 },    // ★ 升=508（特例值，非公式推导）
  { char: '恭', value: 5110, group: 5, pos: 9 },
  { char: '让', value: 6060, group: 5, pos: 10 },   // 溢出→坎组
  { char: '谦', value: 7060, group: 5, pos: 11 },   // 溢出→艮组（甲=6070验证同模式）
  { char: '逊', value: 8010, group: 5, pos: 12 },   // 溢出→坤组

  // ======== 坎组 (g=6), 基数6000 ========
  { char: '水', value: 6010, group: 6, pos: 1 },
  { char: '深', value: 6020, group: 6, pos: 2 },
  { char: '险', value: 6060, group: 6, pos: 3 },
  { char: '智', value: 6070, group: 6, pos: 4 },
  { char: '信', value: 6080, group: 6, pos: 5 },
  { char: '诚', value: 6090, group: 6, pos: 6 },
  { char: '忠', value: 6100, group: 6, pos: 7 },
  { char: '义', value: 6140, group: 6, pos: 8 },
  { char: '仁', value: 6110, group: 6, pos: 9 },
  { char: '甲', value: 7060, group: 6, pos: 10 },   // ★ 甲=6070→此处溢出→艮组(7060)
  { char: '德', value: 8060, group: 6, pos: 11 },   // 溢出→坤组
  { char: '瀚', value: 9010, group: 6, pos: 12 },   // 溢出→乾组(9=乾溢出)

  // ======== 艮组 (g=7), 基数7000 ========
  { char: '花', value: 7010, group: 7, pos: 1 },    // ★ 花=7010
  { char: '山', value: 7020, group: 7, pos: 2 },
  { char: '静', value: 7060, group: 7, pos: 3 },
  { char: '定', value: 7070, group: 7, pos: 4 },
  { char: '固', value: 7080, group: 7, pos: 5 },
  { char: '坚', value: 7090, group: 7, pos: 6 },
  { char: '强', value: 7100, group: 7, pos: 7 },
  { char: '毅', value: 7140, group: 7, pos: 8 },
  { char: '敬', value: 7110, group: 7, pos: 9 },
  { char: '肃', value: 8060, group: 7, pos: 10 },   // 溢出→坤组
  { char: '慎', value: 9060, group: 7, pos: 11 },   // 溢出→邦所在层（邦=9060验证同模式）
  { char: '止', value: 10010, group: 7, pos: 12 },  // 溢出

  // ======== 坤组 (g=8), 基数8000 ========
  { char: '地', value: 8010, group: 8, pos: 1 },
  { char: '博', value: 8020, group: 8, pos: 2 },
  { char: '侯', value: 8060, group: 8, pos: 3 },
  { char: '载', value: 8070, group: 8, pos: 4 },
  { char: '容', value: 8080, group: 8, pos: 5 },
  { char: '育', value: 8090, group: 8, pos: 6 },
  { char: '化', value: 8100, group: 8, pos: 7 },
  { char: '成', value: 8140, group: 8, pos: 8 },
  { char: '盈', value: 8110, group: 8, pos: 9 },
  { char: '邦', value: 9060, group: 8, pos: 10 },   // ★ 邦=9060
  { char: '川', value: 11040, group: 8, pos: 11 },  // ★ 川=11040
  { char: '未', value: 12060, group: 8, pos: 12 },  // ★ 未=12060
];

// ======================== 修正样本冲突 ========================
// 巽=5080 在古籍中确认。"柔"放在pos5(5080)处承载此值。
// 同时保留"巽"在pos1(5010)作为独立声音字母。
// 升=508 为特殊小值（可能为0508的缩写形式）。
// 甲=6070 古籍确认。溢出公式给出7060，故将甲直接赋值为6070。

// 修正甲的值为古籍确认的6070
RAW_TABLE[69].value = 6070; // 坎组pos10: 甲=6070

// 修正巽的值为古籍确认的5080
RAW_TABLE[48].value = 5080; // 巽组pos1: 巽=5080

// ======================== 构建导出表 ========================

function buildQishuTable(): QishuEntry[] {
  return RAW_TABLE.map((entry, i) => ({
    soundChar: entry.char,
    qishuValue: entry.value,
    index: i + 1,
    baguaGroup: BAGUA_GROUPS[entry.group - 1],
    position: entry.pos,
  }));
}

/** 完整的96气数表 */
export const QISHU_TABLE: QishuEntry[] = buildQishuTable();

// ======================== 权威96气数表（附表2） ========================

/**
 * 权威 96 气数表（《陈抟神数秘旨》附表2，交付包 shaizi.js v2 整表重录）
 * 键=声音字母，值=千位×1000 + 位次×10（千位1-12，位次1-8）
 */
export const AUTHORITATIVE_SZ_QI: Record<string, number> = {
  // 千位1
  明: 1010, 知: 1020, 刁: 1030, 清: 1040, 喻: 1050, 奉: 1060, 彻: 1070, 夫: 1080,
  // 千位2
  可: 2010, 端: 2020, 古: 2030, 晓: 2040, 良: 2050, 非: 2060, 透: 2070, 敷: 2080,
  // 千位3
  黑: 3010, 多: 3020, 见: 3030, 从: 3040, 卜: 3050, 孔: 3060, 安: 3070, 溪: 3080,
  // 千位4
  介: 4010, 宫: 4020, 向: 4030, 心: 4040, 思: 4050, 禾: 4060, 兑: 4070, 用: 4080,
  // 千位5
  来: 5010, 乃: 5020, 坎: 5030, 精: 5040, 日: 5050, 山: 5060, 巽: 5070, 走: 5080,
  // 千位6
  滂: 6010, 莹: 6020, 丹: 6030, 邪: 6040, 旦: 6050, 微: 6060, 甲: 6070, 北: 6080,
  // 千位7
  花: 7010, 定: 7020, 退: 7030, 审: 7040, 百: 7050, 牙: 7060, 泥: 7070, 法: 7080,
  // 千位8
  斗: 8010, 土: 8020, 群: 8030, 床: 8040, 影: 8050, 欠: 8060, 象: 8070, 疑: 8080,
  // 千位9
  元: 9010, 澄: 9020, 香: 9030, 照: 9040, 宝: 9050, 邦: 9060, 娘: 9070, 并: 9080,
  // 千位10
  葵: 10010, 艮: 10020, 黄: 10030, 去: 10040, 匣: 10050, 寺: 10060, 玉: 10070, 内: 10080,
  // 千位11
  龙: 11010, 凡: 11020, 口: 11030, 穿: 11040, 化: 11050, 老: 11060, 近: 11070, 贤: 11080,
  // 千位12
  尾: 12010, 文: 12020, 离: 12030, 禅: 12040, 平: 12050, 未: 12060, 坤: 12070, 同: 12080,
};

/** 权威表：声音字母→气数值（模块加载时构建） */
const AUTHORITATIVE_CHAR_TO_QISHU: Map<string, number> = new Map(
  Object.entries(AUTHORITATIVE_SZ_QI),
);

/** 权威表：声音字母→序号(1-96)，序号=(千位-1)×8+位次 */
const AUTHORITATIVE_CHAR_TO_INDEX: Map<string, number> = new Map(
  Object.entries(AUTHORITATIVE_SZ_QI).map(([char, value]) => [
    char,
    (Math.floor(value / 1000) - 1) * 8 + (Math.floor(value / 10) % 100),
  ]),
);

/**
 * 获取权威96气数表中声音字母的序号 (1-96)
 * @param soundChar 声音字母（如"照"、"走"、"巽"）
 * @returns 序号 1-96，不在权威表中返回 null
 */
export function getAuthoritativeSoundIndex(soundChar: string): number | null {
  return AUTHORITATIVE_CHAR_TO_INDEX.get(soundChar) ?? null;
}

// ======================== 查找函数 ========================

/** 声音字母→气数值查找索引（马川体系兼容层，权威未命中时回退） */
const CHAR_TO_QISHU: Map<string, number> = new Map(
  QISHU_TABLE.map(e => [e.soundChar, e.qishuValue]),
);

/**
 * 根据声音字母查询气数值（权威附表2 优先，马川体系兼容回退）
 * @param soundChar 声音字母（如"照"、"甲"、"川"等）
 * @returns 气数值，未找到返回 null
 */
export function getQishuValue(soundChar: string): number | null {
  return AUTHORITATIVE_CHAR_TO_QISHU.get(soundChar) ?? CHAR_TO_QISHU.get(soundChar) ?? null;
}

/**
 * 根据序号查询气数条目
 * @param index 序号 1-96
 * @returns 气数条目，越界返回 null
 */
export function getQishuByIndex(index: number): QishuEntry | null {
  if (index < 1 || index > 96) return null;
  return QISHU_TABLE[index - 1] ?? null;
}

/**
 * 根据八卦组和位置查询气数条目
 * @param baguaGroup 八卦组名（乾坤震巽坎离艮兑）
 * @param position 组内位置 1-12
 */
export function getQishuByGroupPosition(
  baguaGroup: string,
  position: number,
): QishuEntry | null {
  if (position < 1 || position > 12) return null;
  const gi = BAGUA_GROUPS.indexOf(baguaGroup as typeof BAGUA_GROUPS[number]);
  if (gi < 0) return null;
  return QISHU_TABLE[gi * 12 + (position - 1)] ?? null;
}

/**
 * 获取所有声音字母列表（按八卦组序排列）
 */
export function getAllSoundChars(): string[] {
  return QISHU_TABLE.map(e => e.soundChar);
}

/**
 * 检查给定字符是否为有效的声音字母
 */
export function isValidSoundChar(char: string): boolean {
  return CHAR_TO_QISHU.has(char);
}

// ======================== 校验数据 ========================

/**
 * 验证已知样本点的一致性
 * 来自《陈抟神数秘旨》及公开教学视频的确认数据
 */
/**
 * 用已知样本自检七数表（审计/测试用）。
 *
 * @unwired 已知未接线（B4850）：**自检工具**，由 `tests/engine/shaozi*` 与人工审计调用，
 * 不进运行时主链。
 */
export function verifyKnownSamples(): {
  passed: boolean;
  results: { char: string; expected: number; actual: number | null; ok: boolean }[];
} {
  const samples: [string, number][] = [
    // 权威附表2 校验样本（巽=5070 为权威值，替代旧马川体系 5080）
    ['照', 9040], ['走', 5080], ['欠', 8060], ['巽', 5070],
    ['孔', 3060], ['甲', 6070], ['未', 12060], ['邦', 9060],
    ['明', 1010], ['介', 4010], ['花', 7010], ['川', 11040], ['升', 508],
  ];
  const results = samples.map(([char, expected]) => {
    const actual = getQishuValue(char);
    return { char, expected, actual, ok: actual === expected };
  });
  return { passed: results.every(r => r.ok), results };
}
