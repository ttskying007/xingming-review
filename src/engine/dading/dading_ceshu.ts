/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 策数起卦（皇极玄机总卦）模块 — 陈抟神数秘旨·马川《铁板神数解析》体系
 *
 * 与 dading_engine.ts（大定新编·分宫照策）及 dading_tieban.ts（附14 秘数表）的区别：
 * - 本模块走书例《皇极起数法》链路：四柱查「六十甲子天地立成定数表」→ 阴阳加策
 *   → 年除数 → 三要玄机动卦策数 → 千百加/个十加 → 连山卦序 → 皇极玄机总卦。
 *
 * 算法链（书例验证 8/8）：
 * 1. 四柱查六十甲子天地立成定数表（60组完整，源：大定神数_doc.txt）
 * 2. 阴阳加策：老多+720 少多+360 老少相等+720
 *    （老=老阳子寅辰 + 老阴未酉亥；少=少阳午申戌 + 少阴丑卯巳）
 * 3. 年除数：甲乙-11 丙丁-3 戊己-11 庚辛-4 壬癸-9（克太岁之数）
 * 4. 动卦策数 = 先天八卦数×6+120：乾126 兑132 离138 震144 巽150 坎156 艮162 坤168
 * 5. 总策数 → 千百加（千+百，>9减9）/ 个十加（十+个，>9减9）
 * 6. 连山卦序 1艮2兑3坎4离5震6巽7借巽8坤9乾 → 上卦=千百加、下卦=个十加
 * 7. 皇极玄机总卦 = 上下卦合成六十四卦
 *
 * 附：先天命数（月序+3-时序）、人元数四分支、十二辟卦映射、六亲命数转换、
 *     六亲生肖范围（爻干支太玄数和→范围组）。
 */

// ======================== 常量 ========================

/** 连山卦序：1艮2兑3坎4离5震6巽7借巽8坤9乾（0空缺） */
export const CS_LIANSHAN: Record<number, string | null> = {
  1: "艮", 2: "兑", 3: "坎", 4: "离", 5: "震", 6: "巽", 7: "巽", 8: "坤", 9: "乾", 0: null,
};

/** 先天八卦数（先天卦序） */
const XIAN_TIAN_NUM: Record<string, number> = {
  乾: 1, 兑: 2, 离: 3, 震: 4, 巽: 5, 坎: 6, 艮: 7, 坤: 8,
};

/** 八卦先天策数 = 先天八卦数×6+120（书例「乾卦六为头…6×1+120=126」） */
export const CS_CE_SHU: Record<string, number> = {
  乾: 126, 兑: 132, 离: 138, 震: 144, 巽: 150, 坎: 156, 艮: 162, 坤: 168,
};

/** 六十甲子天地立成定数表（60组完整）——源：大定神数_doc.txt「六十甲子天地立成定数」 */
export const TIANDI_LICHENG: Record<string, number> = (() => {
  // 左半：阴干(癸辛己丁乙) × 阴支(丑卯巳未酉亥)
  const yinGan = ["癸", "辛", "己", "丁", "乙"];
  const yinZhi = ["丑", "卯", "巳", "未", "酉", "亥"];
  const yinNum: number[][] = [
    [183, 105, 49, 61, 190], // 丑少阴
    [249, 120, 116, 56, 228], // 卯少阴
    [91, 136, 91, 83, 98], // 巳少阴
    [293, 217, 171, 187, 177], // 未老阴
    [190, 101, 95, 86, 177], // 酉老阴
    [296, 163, 190, 122, 303], // 亥老阴
  ];
  // 右半：阳干(壬庚戊丙甲) × 阳支(子寅辰午申戌)
  const yangGan = ["壬", "庚", "戊", "丙", "甲"];
  const yangZhi = ["子", "寅", "辰", "午", "申", "戌"];
  const yangNum: number[][] = [
    [105, 83, 62, 35, 112], // 子老阳
    [158, 129, 107, 34, 137], // 寅老阳
    [202, 94, 75, 98, 109], // 辰老阳
    [112, 107, 70, 57, 119], // 午少阳
    [249, 99, 232, 131, 228], // 申少阳
    [249, 266, 235, 135, 248], // 戌少阳
  ];
  const t: Record<string, number> = {};
  yinZhi.forEach((z, ri) => yinGan.forEach((g, ci) => { t[g + z] = yinNum[ri][ci]; }));
  yangZhi.forEach((z, ri) => yangGan.forEach((g, ci) => { t[g + z] = yangNum[ri][ci]; }));
  return t;
})();

/** 四柱老少判定：老=老阳(子寅辰)+老阴(未酉亥)，少=少阳(午申戌)+少阴(丑卯巳) */
const GZ_LAO_SHAO: Record<string, "老" | "少"> = (() => {
  const m: Record<string, "老" | "少"> = {};
  "子寅辰".split("").forEach(z => { m[z] = "老"; });
  "未酉亥".split("").forEach(z => { m[z] = "老"; });
  "午申戌".split("").forEach(z => { m[z] = "少"; });
  "丑卯巳".split("").forEach(z => { m[z] = "少"; });
  return m;
})();

/** 年除数（克太岁之数）：甲乙-11 丙丁-3 戊己-11 庚辛-4 壬癸-9 */
export const CS_NIAN_CHUSHU: Record<string, number> = {
  甲: 11, 乙: 11, 丙: 3, 丁: 3, 戊: 11, 己: 11, 庚: 4, 辛: 4, 壬: 9, 癸: 9,
};

/** 太玄数：甲己子午9 乙庚丑未8 丙辛寅申7 丁壬卯酉6 戊癸辰戌5 巳亥4 */
export const TAIXUAN_SHU: Record<string, number> = {
  甲: 9, 己: 9, 子: 9, 午: 9,
  乙: 8, 庚: 8, 丑: 8, 未: 8,
  丙: 7, 辛: 7, 寅: 7, 申: 7,
  丁: 6, 壬: 6, 卯: 6, 酉: 6,
  戊: 5, 癸: 5, 辰: 5, 戌: 5,
  巳: 4, 亥: 4,
};

/** 生肖范围组：一四七十→子午卯酉 二五八十一→辰戌丑未 三六九十二→寅申巳亥 */
export const SHENGXIAO_RANGE: Record<number, string[]> = {
  1: ["子", "午", "卯", "酉"],
  4: ["子", "午", "卯", "酉"],
  7: ["子", "午", "卯", "酉"],
  10: ["子", "午", "卯", "酉"],
  2: ["辰", "戌", "丑", "未"],
  5: ["辰", "戌", "丑", "未"],
  8: ["辰", "戌", "丑", "未"],
  11: ["辰", "戌", "丑", "未"],
  3: ["寅", "申", "巳", "亥"],
  6: ["寅", "申", "巳", "亥"],
  9: ["寅", "申", "巳", "亥"],
  12: ["寅", "申", "巳", "亥"],
};

/** 六亲命数转换：相对先天命数的增减 */
export const LIUQIN_DELTA: Record<string, number> = {
  母: -1, 大哥: -1, 夫妻: -2, 二哥: -2, 子女: -3, 三哥: -3,
  四哥: -4, 五哥: -5, 父: 1, 大姐: 1, 二姐: 2, 三姐: 3, 四姐: 4, 五姐: 5,
};

/** 人元数→十二辟卦映射（已知书例 6 样本；其余待《铁板神数精粹》秘数表补全） */
export const RENYUAN_PIGUA: Record<number, string> = {
  270: "姤", // 实例一 天风姤
  423: "泰", // 实例二 地天泰
  532: "观", // 观卦例 风地观
  614: "遁", // 六亲例二 天山遁
  804: "乾", // 乾卦例 乾为天
  882: "临", // 六亲例一 地泽临
};

// ======================== 类型定义 ========================

/** 四柱干支（年/月/日/时柱，如 { year:"乙卯", month:"丁亥", day:"乙酉", hour:"丙子" }） */
export interface CsPillars {
  year: string;
  month: string;
  day: string;
  hour: string;
}

/** 皇极玄机总卦过程结果 */
export interface HuangjiZongguaResult {
  /** 四柱定数和 */
  siZhuHe: number;
  /** 阴阳加策 720/360 */
  jiaCe: number;
  /** 年除数 */
  nianChuShu: number;
  /** 动卦策数（上+下） */
  dongGuaCe: number;
  /** 总策数 */
  zongCeShu: number;
  /** 千百加数（>9减9） */
  qianBai: number;
  /** 个十加数（>9减9） */
  geShi: number;
  /** 上卦（千百加→连山卦序） */
  shangGua: string;
  /** 下卦（个十加→连山卦序） */
  xiaGua: string;
  /** 皇极玄机总卦（六十四卦名） */
  zongGua: string;
}

// ======================== 基础函数 ========================

/** 查六十甲子天地立成定数（不在表中返回 0） */
export function csLiChengShu(gz: string): number {
  return TIANDI_LICHENG[gz] ?? 0;
}

/** 干支老少判定（按地支）；B4001：地支缺表 ⇒ **null（未判定）**，不再兜「少」 */
export function csLaoShao(gz: string): "老" | "少" | null {
  const zhi = gz.length >= 2 ? gz[gz.length - 1] : gz;
  return GZ_LAO_SHAO[zhi] ?? null;
}

/** 阴阳加策：老多+720 少多+360 老少相等+720 */
export function csYinYangJiaCe(pillars: CsPillars): number {
  const arr = [pillars.year, pillars.month, pillars.day, pillars.hour];
  let lao = 0;
  for (const gz of arr) {
    const v = csLaoShao(gz);
    // B4001：任一支**未判定** ⇒ 不能算「老少」（旧写法兜「少」会把未知支计成少 ⇒ 加策 360/720 判错）
    if (v === null) throw new Error(`阴阳加策失败：干支「${String(gz)}」的地支不在老少表内`);
    if (v === "老") lao++;
  }
  return lao > 2 ? 720 : lao < 2 ? 360 : 720;
}

/** 年除数（按年干） */
export function csNianChuShu(yearGan: string): number {
  return CS_NIAN_CHUSHU[yearGan] ?? 0;
}

/** 八卦先天策数（不在表中返回 0） */
export function csXianTianCeShu(gua: string): number {
  return CS_CE_SHU[gua] ?? 0;
}

/** 两位数字和 >9 减9（千百加/个十加共用） */
export function csShuZiHe(n: number): number {
  return n > 9 ? n - 9 : n;
}

/** 千百加：千位+百位（>9减9） */
export function csQianBaiJia(total: number): number {
  const qian = Math.floor(total / 1000) % 10;
  const bai = Math.floor(total / 100) % 10;
  return csShuZiHe(qian + bai);
}

/** 个十加：十位+个位（>9减9） */
export function csGeShiJia(total: number): number {
  const shi = Math.floor(total / 10) % 10;
  const ge = total % 10;
  return csShuZiHe(shi + ge);
}

// ======================== 皇极玄机总卦 ========================

/**
 * 皇极玄机总卦
 *
 * 总策数 = 四柱定数和 + 阴阳加策 + 动卦上/下先天策数 - 年除数
 * 上卦 = 千百加（千+百，>9减9）→ 连山卦序；下卦 = 个十加（十+个）→ 连山卦序
 *
 * @param pillars 四柱干支（年/月/日/时柱）
 * @param dongGua 三要玄机动卦上/下卦名（如 ["离","震"]=火雷噬嗑）
 */
export function huangjiZongGua(pillars: CsPillars, dongGua: [string, string]): HuangjiZongguaResult {
  const siZhuHe = csLiChengShu(pillars.year) + csLiChengShu(pillars.month) + csLiChengShu(pillars.day) + csLiChengShu(pillars.hour);
  const jiaCe = csYinYangJiaCe(pillars);
  const nianChuShu = csNianChuShu(pillars.year[0] ?? "");
  const dongGuaCe = csXianTianCeShu(dongGua[0]) + csXianTianCeShu(dongGua[1]);
  const zongCeShu = siZhuHe + jiaCe + dongGuaCe - nianChuShu;

  const qianBai = csQianBaiJia(zongCeShu);
  const geShi = csGeShiJia(zongCeShu);
  const shangGua = CS_LIANSHAN[qianBai] ?? "";
  const xiaGua = CS_LIANSHAN[geShi] ?? "";
  const zongGua = shangGua && xiaGua ? `${shangGua}${xiaGua}合` : "";

  return { siZhuHe, jiaCe, nianChuShu, dongGuaCe, zongCeShu, qianBai, geShi, shangGua, xiaGua, zongGua };
}

// ======================== 先天命数 ========================

/**
 * 先天命数 = 月序 + 3 - 时序（负则 +12）
 *
 * 书例验证：十二月卯时 12+3-4=11；三月寅时 3+3-3=3；十月巳时 10+3-6=7
 */
export function csXianTianMing(lunarMonthIndex: number, hourZhiIndex: number): number {
  let n = lunarMonthIndex + 3 - hourZhiIndex;
  while (n <= 0) n += 12;
  return n;
}

// ======================== 人元数 ========================

/**
 * 人元数四分支公式（书例 6 样本全验证）
 *
 * A = 天元数 + 地元数；B = 世爻五行数 + 动爻五行数
 * A<7,B>6→常数11；A>6,B<7→31；A<7,B<7→6；A>6,B>6→36
 * C = (天元×5 + 地元×5 + 世 + 动 - 常数) × 30 + 生日
 */
export function csRenYuanShu(tianYuan: number, diYuan: number, shiWx: number, dongWx: number, birthday: number): number {
  const A = tianYuan + diYuan;
  const B = shiWx + dongWx;
  const c = A < 7 ? (B < 7 ? 6 : 11) : (B < 7 ? 31 : 36);
  return (tianYuan * 5 + diYuan * 5 + shiWx + dongWx - c) * 30 + birthday;
}

/** 人元数 → 十二辟卦（已知样本查表，未知返回 null） */
export function csRenYuanPiGua(renYuan: number): string | null {
  return RENYUAN_PIGUA[renYuan] ?? null;
}

// ======================== 六亲 ========================

/**
 * 六亲先天命数 = 本人先天命数 + 关系增量（结果 0 按 12，>12 减 12）
 *
 * 书例验证：例一 本人3 父4 母2 子女12；例二 本人7 父8 母6 子4
 */
export function csLiuQinMingShu(xtm: number, relation: string): number {
  const delta = LIUQIN_DELTA[relation] ?? 0;
  let n = xtm + delta;
  while (n <= 0) n += 12;
  while (n > 12) n -= 12;
  return n;
}

/**
 * 六亲生肖范围：爻干支太玄数和，取个位数（0 按 10）→ 范围组
 *
 * 书例实例二验证：辛卯 7+6=13→3 寅申巳亥；己亥 9+4=13→3；辛巳 7+7=14→4 子午卯酉；己丑 9+8=17→7 子午卯酉
 *
 * @param gz 爻干支（如 "辛卯"）
 * @returns 候选生肖数组（如 ["寅","申","巳","亥"]）；干支含未知字符返回 []
 */
export function csLiuQinShengXiao(gz: string): string[] {
  if (gz.length < 2) return [];
  const g = TAIXUAN_SHU[gz[0]];
  const z = TAIXUAN_SHU[gz[1]];
  if (g === undefined || z === undefined) return [];
  let n = (g + z) % 10;
  if (n === 0) n = 10;
  return SHENGXIAO_RANGE[n] ?? [];
}
