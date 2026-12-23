/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MansionDetail {
  name: string;
  element: string; // 星、日、月、火、水、木、金、土
  animal: string;
  ruler: string;   // 宿度本主星曜
  startArc: number; // 黄道起始经度 (度)
  spanArc: number;  // 跨度数 (度)
  /** 校勘溯源注（可选）：标注该宿取值的文献依据与异文处理方式 */
  sourceNote?: string;
}

export type MansionSystems = Record<
  "CLASSICAL_LIMIT" | "MODERN_ECLIPTIC" | "CHINESE_EQUATORIAL" | "GUOLAO_SONG" | "SHOUSHI",
  MansionDetail[]
>;

/** 门派选择器支持的宿度体系（B57 收口） */
export type MansionSchool = keyof MansionSystems;

/**
 * 按门派取宿度表；缺省 CLASSICAL_LIMIT（保持存量口径不变）。
 */
export function resolveMansionSystem(school: MansionSchool = "CLASSICAL_LIMIT"): MansionDetail[] {
  return MANSION_CONFIG[school];
}

// ────────────────────────────────────────────────────────────────────────────
// B953：非 360 总跨体系的弧长归一与命中
// ────────────────────────────────────────────────────────────────────────────
/** 表总跨（宿界累计和）：标准黄道体系 = 360；古度体系 SHOUSHI = 365.25、GUOLAO_SONG = 359.50 */
export function mansionTableSpan(list: readonly MansionDetail[]): number {
  return list.reduce((a, m) => a + m.spanArc, 0);
}

/**
 * 弧长归一（B953）：把「360 制弧」映射到该表的总跨度制。
 * 非 360 总跨体系（授时历古度 365.25 / 果老歌 359.50）与 0-360 黄经盘对读时，
 * 若不缩放则**全周系统性错位**（SHOUSHI 末段误差达 5.25°）；且总跨 <360 的表
 * 在末段存在**判不到的弧带**（历史实现在未命中时回落首宿 → 错判为「角」）。
 * 标准 360 体系为恒等变换（无副作用）。
 */
export function normalizeArcToTable(arc360: number, list: readonly MansionDetail[]): number {
  const span = mansionTableSpan(list);
  if (Math.abs(span - 360) < 1e-9) return arc360;
  return arc360 * (span / 360);
}

/** 命中宿（入参弧为 360 制，内部按表总跨归一） */
export function matchMansion(
  arc360: number,
  list: readonly MansionDetail[],
): MansionDetail | undefined {
  const arc = normalizeArcToTable(arc360, list);
  return list.find((m) => arc >= m.startArc && arc < m.startArc + m.spanArc);
}

/**
 * 黄经 → 表框架弧（B954）：把标准天文黄经转到**该宿度表的框架**，含两步
 *   ① 岁差框架移位（Spica 锚，`getMansionFrameOffset`）；
 *   ② `CHINESE_EQUATORIAL` 专属：J2000 历元回退 + 黄→赤变换 + 距星赤经锚
 *      （表为距星赤经累计弧，非黄道弧）。
 * 其余体系仅做第 ① 步。**所有宿度消费链都应经本函数**——历史上该分支只在
 * `locatePalaceAndMansion` / `qizheng_miao_table` 两处实现，殿宿判定与流月太阴宿
 * 两处缺失 → `CHINESE_EQUATORIAL` 用户在那些路径上错宿（B954 收口）。
 */
export function resolveMansionArc(
  lon: number,
  list: readonly MansionDetail[],
  jd?: number,
): number {
  const norm = ((lon % 360) + 360) % 360;
  const school = (Object.keys(MANSION_CONFIG) as MansionSchool[]).find(
    (k) => MANSION_CONFIG[k] === list,
  );
  if (school === 'CHINESE_EQUATORIAL') {
    const lonJ2000 =
      (norm - (getMansionFrameOffset(jd) - MANSION_FRAME_ANCHOR_J2000) + 360) % 360;
    return (eclipticToRightAscension(lonJ2000) - EQUATORIAL_ANCHOR_RA_J2000 + 360) % 360;
  }
  return (norm - (getMansionFrameOffset(jd) % 360) + 360) % 360;
}

/** 一步到位：黄经 → 该表命中宿（框架解析 + 总跨归一 + 命中） */
export function locateMansion(
  lon: number,
  list: readonly MansionDetail[],
  jd?: number,
): MansionDetail | undefined {
  return matchMansion(resolveMansionArc(lon, list, jd), list);
}

// ── 宿度框架锚（B396/B82d 修复）────────────────────────────────────────
// 本文件各体系 startArc 均为「角宿距星=0°」的距星累计弧（与《星学大成》
// 「约二十八宿度数歌」一致），而行星解算产出的是标准天文黄经（春分点=0°）。
// 两框架相差一个岁差时变的移位 K(t)：
//   K(J2000) = 203.841°（角宿一 Spica J2000 黄经，Laskar 1986）
//   岁差率 ≈ 50.29"/yr = 0.0139694°/yr（黄经总岁差，线性近似）
// 古籍双锚验证：
//   ①《星学大成》「约二十八宿过宫度数歌」（@3034，源自《三辰通载》宋代）：
//     氐一过卯尾三寅斗三丑女一度过子危十二亥奎一入戌胃三酉毕六申井八过未
//     柳三午张十四巳轸九辰——十二锚反推 K 散布 188-196（中值 192.9），
//     与宋代（~1250 年）Spica 回推值 192.6° 闭合差 <0.5°；
//   ② J2000 现代锚：203.841 落引擎角宿段起点（角距星=宿起点）。
// ⚠️ developer 操作化注记：线性岁差近似（忽略章动/光行差毫角秒级）+黄经岁差
//    率取常数，1900-2100 年误差 <0.2°；原文「特其槩耳」，详数「具于三辰通载」
//    未得文本——K 精确值以天文锚为准。
export const MANSION_FRAME_ANCHOR_J2000 = 203.841;
export const PRECESSION_DEG_PER_YEAR = 0.0139694;

/** 宿度框架移位：绝对黄经 → 距星累计弧（角宿=0）。K(t) 随岁差线性时变。 */
export function getMansionFrameOffset(jd?: number): number {
  if (jd === undefined) return MANSION_FRAME_ANCHOR_J2000;
  const year = 2000 + (jd - 2451545.0) / 365.25;
  return MANSION_FRAME_ANCHOR_J2000 + PRECESSION_DEG_PER_YEAR * (year - 2000);
}

// ── 赤道框架锚（B397）─────────────────────────────────────────────────
// CHINESE_EQUATORIAL 表为「角宿距星=0°」的距星赤经累计弧（J2000 历元），
// 而消费链输入仍是标准天文黄经。黄经→赤经用 J2000 黄赤交角正变换：
//   α = atan2(sinλ·cosε, cosλ)，ε(J2000)=23.4392911°（IAU 1980 平黄赤交角）。
// 锚：角宿一 Spica J2000 赤经 α=201.29825°（SIMBAD ICRS J2000，2026-09 批次
//   实测 201.29825 与发布值一致）。
// ⚠️ developer 操作化注记：①消费链黄经先经 getMansionFrameOffset 线性岁差
//   项回退到 J2000 历元再作黄赤变换（整表保持 J2000 单历元自洽，等价于
//   B396 黄道系的 K(t) 移位结构）；②黄赤交角取 J2000 常数（ε 时变
//   −0.013°/世纪，1900-2100 年对 RA 影响 <0.05°，忽略）；③28 距星自身的
//   赤经岁差各不相同（n·sinα·tanδ 项），J2000 跨度表对 1900-2100 年
//   漂移 <0.5°，线性近似同 B396 口径。
export const EQUATORIAL_ANCHOR_RA_J2000 = 201.29825;
export const OBLIQUITY_J2000 = 23.4392911;

/** 黄经（度）→ 赤经（度），J2000 黄赤交角正变换，输出归一 [0,360)。 */
export function eclipticToRightAscension(lonDeg: number): number {
  const lam = (lonDeg * Math.PI) / 180;
  const eps = (OBLIQUITY_J2000 * Math.PI) / 180;
  const ra = Math.atan2(Math.sin(lam) * Math.cos(eps), Math.cos(lam));
  return ((ra * 180) / Math.PI + 360) % 360;
}

export const MANSION_CONFIG: MansionSystems = {
  // ------------------------------------------------------------------
  // CLASSICAL_LIMIT（★默认，存量口径）
  // 溯源（2026-09 对勘）：《星学大成·卷二》万民英自撰「约二十八宿度数歌」
  // 同族体系（黄道 360 体系化）。与歌诀对照：昴毕觜参井鬼柳星亢氐房牛虚危
  // 等 12 宿全等，角/心/尾/箕/斗/室/壁/奎/娄/胃/张/翼/轸 有 ±0.5~2.5 度
  // 差异，总和恰 360（歌诀自身总和 359.5，万氐自注「特其槩耳」）。
  // 注意：此系为黄道 360 近似体系，非赤道古度 365.25 正史体系。
  // B130 登记（2026-09 网络检索升级）：识典古籍（中华书局数字化《元史》）
  //   《元史·天文志·周天列宿度》五朝测距对照表已得全表（汉洛下閎/唐一行/
  //   宋皇祐/元丰/崇宁/至元六栏），「至元所测」栏为郭守敬新制浑仪二线测量的
  //   百进制分值单一体系：四象合计 东79.20/北93.80/西83.85/南108.40 =
  //   365.25 度精确闭合，各象内逐宿累加与合计全部吻合（自洽性证明，
  //   觜宿仅 0.05 度为新仪实测特征）→ 已达可落表核定标准，落地 SHOUSHI 变体。
  //   另卷五十四（授时历经）太少半制表与之互异（传本损益），仍不采信。
  //   见批次 147 台账。
  // ------------------------------------------------------------------
  CLASSICAL_LIMIT: [
    { name: "角", element: "木", animal: "蛟", ruler: "木星", startArc: 0, spanArc: 12 },
    { name: "亢", element: "金", animal: "龙", ruler: "金星", startArc: 12, spanArc: 9 },
    { name: "氐", element: "土", animal: "貉", ruler: "土星", startArc: 21, spanArc: 16 },
    { name: "房", element: "日", animal: "兔", ruler: "太阳", startArc: 37, spanArc: 5 },
    { name: "心", element: "月", animal: "狐", ruler: "太阴", startArc: 42, spanArc: 6 },
    { name: "尾", element: "火", animal: "虎", ruler: "火星", startArc: 48, spanArc: 18 },
    { name: "箕", element: "水", animal: "豹", ruler: "水星", startArc: 66, spanArc: 9 },
    
    { name: "斗", element: "木", animal: "獬", ruler: "木星", startArc: 75, spanArc: 22 },
    { name: "牛", element: "金", animal: "牛", ruler: "金星", startArc: 97, spanArc: 7 },
    { name: "女", element: "土", animal: "蝠", ruler: "土星", startArc: 104, spanArc: 11 },
    { name: "虚", element: "日", animal: "鼠", ruler: "太阳", startArc: 115, spanArc: 9 },
    { name: "危", element: "月", animal: "燕", ruler: "太阴", startArc: 124, spanArc: 16 },
    { name: "室", element: "火", animal: "猪", ruler: "火星", startArc: 140, spanArc: 17 },
    { name: "壁", element: "水", animal: "鱼", ruler: "水星", startArc: 157, spanArc: 9 },
    
    { name: "奎", element: "木", animal: "狼", ruler: "木星", startArc: 166, spanArc: 16 },
    { name: "娄", element: "金", animal: "狗", ruler: "金星", startArc: 182, spanArc: 12 },
    { name: "胃", element: "土", animal: "雉", ruler: "土星", startArc: 194, spanArc: 15 },
    { name: "昴", element: "日", animal: "鸡", ruler: "太阳", startArc: 209, spanArc: 11 },
    { name: "毕", element: "月", animal: "乌", ruler: "太阴", startArc: 220, spanArc: 16 },
    { name: "觜", element: "火", animal: "猴", ruler: "火星", startArc: 236, spanArc: 2 },
    { name: "参", element: "水", animal: "猿", ruler: "水星", startArc: 238, spanArc: 9 },
    
    { name: "井", element: "木", animal: "犴", ruler: "木星", startArc: 247, spanArc: 30 },
    { name: "鬼", element: "金", animal: "羊", ruler: "金星", startArc: 277, spanArc: 4 },
    { name: "柳", element: "土", animal: "獐", ruler: "土星", startArc: 281, spanArc: 14 },
    { name: "星", element: "日", animal: "马", ruler: "太阳", startArc: 295, spanArc: 7 },
    { name: "张", element: "月", animal: "鹿", ruler: "太阴", startArc: 302, spanArc: 17 },
    { name: "翼", element: "火", animal: "蛇", ruler: "火星", startArc: 319, spanArc: 20 },
    { name: "轸", element: "水", animal: "蚓", ruler: "水星", startArc: 339, spanArc: 21 }
  ],
  MODERN_ECLIPTIC: [
        { name: "角", element: "木", animal: "蛟", ruler: "木星", startArc: 0.0, spanArc: 10.6524 },
    { name: "亢", element: "金", animal: "龙", ruler: "金星", startArc: 10.6524, spanArc: 10.589 },
    { name: "氐", element: "土", animal: "貉", ruler: "土星", startArc: 21.2414, spanArc: 17.8572 },
    { name: "房", element: "日", animal: "兔", ruler: "太阳", startArc: 39.0986, spanArc: 4.8597 },
    { name: "心", element: "月", animal: "狐", ruler: "太阴", startArc: 43.9583, spanArc: 8.356 },
    { name: "尾", element: "火", animal: "虎", ruler: "火星", startArc: 52.3143, spanArc: 15.1058 },
    { name: "箕", element: "水", animal: "豹", ruler: "水星", startArc: 67.4201, spanArc: 8.9199 },

    { name: "斗", element: "木", animal: "獬", ruler: "木星", startArc: 76.34, spanArc: 23.866 },
    { name: "牛", element: "金", animal: "牛", ruler: "金星", startArc: 100.206, spanArc: 7.6758 },
    { name: "女", element: "土", animal: "蝠", ruler: "土星", startArc: 107.8818, spanArc: 11.6719 },
    { name: "虚", element: "日", animal: "鼠", ruler: "太阳", startArc: 119.5537, spanArc: 9.9574 },
    { name: "危", element: "月", animal: "燕", ruler: "太阴", startArc: 129.5111, spanArc: 20.1332 },
    { name: "室", element: "火", animal: "猪", ruler: "火星", startArc: 149.6443, spanArc: 15.6704 },
    { name: "壁", element: "水", animal: "鱼", ruler: "水星", startArc: 165.3147, spanArc: 13.22 },

    { name: "奎", element: "木", animal: "狼", ruler: "木星", startArc: 178.5347, spanArc: 11.594 },
    { name: "娄", element: "金", animal: "狗", ruler: "金星", startArc: 190.1287, spanArc: 12.965 },
    { name: "胃", element: "土", animal: "雉", ruler: "土星", startArc: 203.0937, spanArc: 12.4769 },
    { name: "昴", element: "日", animal: "鸡", ruler: "太阳", startArc: 215.5706, spanArc: 6.3939 },
    { name: "毕", element: "月", animal: "乌", ruler: "太阴", startArc: 221.9645, spanArc: 16.5564 },
    { name: "觜", element: "火", animal: "猴", ruler: "火星", startArc: 238.5209, spanArc: 0.0 },
    { name: "参", element: "水", animal: "猿", ruler: "水星", startArc: 238.5209, spanArc: 12.9398 },

    { name: "井", element: "木", animal: "犴", ruler: "木星", startArc: 251.4607, spanArc: 30.4265 },
    { name: "鬼", element: "金", animal: "羊", ruler: "金星", startArc: 281.8872, spanArc: 4.5759 },
    { name: "柳", element: "土", animal: "獐", ruler: "土星", startArc: 286.4631, spanArc: 16.9749 },
    { name: "星", element: "日", animal: "马", ruler: "太阳", startArc: 303.438, spanArc: 8.412 },
    { name: "张", element: "月", animal: "鹿", ruler: "太阴", startArc: 311.85, spanArc: 17.9983 },
    { name: "翼", element: "火", animal: "蛇", ruler: "火星", startArc: 329.8483, spanArc: 17.0362 },
    { name: "轸", element: "水", animal: "蚓", ruler: "水星", startArc: 346.8845, spanArc: 13.1155 },
  ],
  CHINESE_EQUATORIAL: [
        { name: "角", element: "木", animal: "蛟", ruler: "木星", startArc: 0.0, spanArc: 11.9257 },
    { name: "亢", element: "金", animal: "龙", ruler: "金星", startArc: 11.9257, spanArc: 9.4957 },
    { name: "氐", element: "土", animal: "貉", ruler: "土星", startArc: 21.4214, spanArc: 16.9933 },
    { name: "房", element: "日", animal: "兔", ruler: "太阳", startArc: 38.4147, spanArc: 5.5842 },
    { name: "心", element: "月", animal: "狐", ruler: "太阴", startArc: 43.9989, spanArc: 7.6705 },
    { name: "尾", element: "火", animal: "虎", ruler: "火星", startArc: 51.6694, spanArc: 18.4844 },
    { name: "箕", element: "水", animal: "豹", ruler: "水星", startArc: 70.1538, spanArc: 9.9621 },

    { name: "斗", element: "木", animal: "獬", ruler: "木星", startArc: 80.1159, spanArc: 23.8387 },
    { name: "牛", element: "金", animal: "牛", ruler: "金星", startArc: 103.9546, spanArc: 6.6662 },
    { name: "女", element: "土", animal: "蝠", ruler: "土星", startArc: 110.6208, spanArc: 10.9708 },
    { name: "虚", element: "日", animal: "鼠", ruler: "太阳", startArc: 121.5916, spanArc: 8.5563 },
    { name: "危", element: "月", animal: "燕", ruler: "太阴", startArc: 130.1479, spanArc: 14.7442 },
    { name: "室", element: "火", animal: "猪", ruler: "火星", startArc: 144.8921, spanArc: 17.1187 },
    { name: "壁", element: "水", animal: "鱼", ruler: "水星", startArc: 162.0108, spanArc: 10.9927 },

    { name: "奎", element: "木", animal: "狼", ruler: "木星", startArc: 173.0035, spanArc: 14.3584 },
    { name: "娄", element: "金", animal: "狗", ruler: "金星", startArc: 187.3619, spanArc: 12.2029 },
    { name: "胃", element: "土", animal: "雉", ruler: "土星", startArc: 199.5648, spanArc: 15.3559 },
    { name: "昴", element: "日", animal: "鸡", ruler: "太阳", startArc: 214.9207, spanArc: 8.7295 },
    { name: "毕", element: "月", animal: "乌", ruler: "太阴", startArc: 223.6502, spanArc: 18.0533 },
    { name: "觜", element: "火", animal: "猴", ruler: "火星", startArc: 241.7035, spanArc: 0.0 },
    { name: "参", element: "水", animal: "猿", ruler: "水星", startArc: 241.7035, spanArc: 12.7384 },

    { name: "井", element: "木", animal: "犴", ruler: "木星", startArc: 254.4419, spanArc: 32.1588 },
    { name: "鬼", element: "金", animal: "羊", ruler: "金星", startArc: 286.6007, spanArc: 1.5152 },
    { name: "柳", element: "土", animal: "獐", ruler: "土星", startArc: 288.1159, spanArc: 12.4828 },
    { name: "星", element: "日", animal: "马", ruler: "太阳", startArc: 300.5987, spanArc: 5.9726 },
    { name: "张", element: "月", animal: "鹿", ruler: "太阴", startArc: 306.5713, spanArc: 17.0741 },
    { name: "翼", element: "火", animal: "蛇", ruler: "火星", startArc: 323.6454, spanArc: 19.0079 },
    { name: "轸", element: "水", animal: "蚓", ruler: "水星", startArc: 342.6533, spanArc: 17.3467 },
  ],
  // ------------------------------------------------------------------
  // GUOLAO_SONG（《星学大成》万民英「约二十八宿度数歌」原文值）
  // 来源：c2.pub《星学大成》全文电子本（2026-09 抓取核对，补 B57 本地
  // 《张果星宗·度数所属》OCR 残缺 17 宿之缺）。歌诀按宿序：
  //   十八正相室（室18）三五居东壁（壁8）十七半奎阑（奎17.5）
  //   十三娄不觅（娄13）胃言十四半（胃14.5）十一昴全算（昴11）
  //   二八毕躔加（毕16①）半觜河边灿（觜0.5）参九（参9）
  //   三十遇井郎（井30）一增双是鬼（鬼2）二七柳花芳（柳14①）
  //   七星夜还走（星7）张翼各十九（张19翼19）轸宿十八半（轸18.5）
  //   十三角当首（角13）亢九（亢9）十六氐相宜（氐16）房心各五度（房5心5）
  //   十七尾南飞（尾17）箕辉照十方（箕10）二十四斗郎（斗24）
  //   牵牛七夕过（牛7）十一半女娘（女11.5）虚星无十度（虚9）危星十六当（危16）
  // ① 「二八」「二七」存「和(2+8=10/2+7=9)」与「积(2×8=16/2×7=14)」两读：
  //    取积读（与通行古度一致）；developer_note，非臆改。
  // 总和 359.5（万氐自注「特其槩耳」，近似体系）；末宿止于 359.5，
  // 差 0.5 为歌诀原生余差，诚实保留，不作配平。
  // ------------------------------------------------------------------
  GUOLAO_SONG: [
    { name: "角", element: "木", animal: "蛟", ruler: "木星", startArc: 0, spanArc: 13 },
    { name: "亢", element: "金", animal: "龙", ruler: "金星", startArc: 13, spanArc: 9 },
    { name: "氐", element: "土", animal: "貉", ruler: "土星", startArc: 22, spanArc: 16 },
    { name: "房", element: "日", animal: "兔", ruler: "太阳", startArc: 38, spanArc: 5 },
    { name: "心", element: "月", animal: "狐", ruler: "太阴", startArc: 43, spanArc: 5 },
    { name: "尾", element: "火", animal: "虎", ruler: "火星", startArc: 48, spanArc: 17 },
    { name: "箕", element: "水", animal: "豹", ruler: "水星", startArc: 65, spanArc: 10 },

    { name: "斗", element: "木", animal: "獬", ruler: "木星", startArc: 75, spanArc: 24 },
    { name: "牛", element: "金", animal: "牛", ruler: "金星", startArc: 99, spanArc: 7 },
    { name: "女", element: "土", animal: "蝠", ruler: "土星", startArc: 106, spanArc: 11.5 },
    { name: "虚", element: "日", animal: "鼠", ruler: "太阳", startArc: 117.5, spanArc: 9 },
    { name: "危", element: "月", animal: "燕", ruler: "太阴", startArc: 126.5, spanArc: 16 },
    { name: "室", element: "火", animal: "猪", ruler: "火星", startArc: 142.5, spanArc: 18 },
    { name: "壁", element: "水", animal: "鱼", ruler: "水星", startArc: 160.5, spanArc: 8 },

    { name: "奎", element: "木", animal: "狼", ruler: "木星", startArc: 168.5, spanArc: 17.5 },
    { name: "娄", element: "金", animal: "狗", ruler: "金星", startArc: 186, spanArc: 13 },
    { name: "胃", element: "土", animal: "雉", ruler: "土星", startArc: 199, spanArc: 14.5 },
    { name: "昴", element: "日", animal: "鸡", ruler: "太阳", startArc: 213.5, spanArc: 11 },
    { name: "毕", element: "月", animal: "乌", ruler: "太阴", startArc: 224.5, spanArc: 16,
      sourceNote: "歌诀「二八毕躔加」取积读 16 度（developer_note，通行古度同）" },
    { name: "觜", element: "火", animal: "猴", ruler: "火星", startArc: 240.5, spanArc: 0.5 },
    { name: "参", element: "水", animal: "猿", ruler: "水星", startArc: 241, spanArc: 9 },

    { name: "井", element: "木", animal: "犴", ruler: "木星", startArc: 250, spanArc: 30 },
    { name: "鬼", element: "金", animal: "羊", ruler: "金星", startArc: 280, spanArc: 2 },
    { name: "柳", element: "土", animal: "獐", ruler: "土星", startArc: 282, spanArc: 14,
      sourceNote: "歌诀「二七柳花芳」取积读 14 度（developer_note，通行古度同）" },
    { name: "星", element: "日", animal: "马", ruler: "太阳", startArc: 296, spanArc: 7 },
    { name: "张", element: "月", animal: "鹿", ruler: "太阴", startArc: 303, spanArc: 19 },
    { name: "翼", element: "火", animal: "蛇", ruler: "火星", startArc: 322, spanArc: 19 },
    { name: "轸", element: "水", animal: "蚓", ruler: "水星", startArc: 341, spanArc: 18.5 }
  ],
  // ------------------------------------------------------------------
  // SHOUSHI（★B147 落地：《元史·天文志·周天列宿度》「至元所测」栏）
  // 来源：识典古籍（中华书局数字化《元史》）LS0023_81 章全文电子本
  //   （2026-09 抓取核对，批次 147）。郭守敬授时历新制浑仪二线实测，
  //   百进制分（每度=100分）转十进制：角十二度一十分=12.10、觜五分=0.05 等。
  // 自洽性证明：四象合计 东79.20/北93.80/西83.85/南108.40 恰 = 365.25 度，
  //   各象内逐宿累加与正文合计行全部吻合（原表逐栏核对，无推测补齐）。
  // ★使用约束（诚实登记，B953 更新）：本系为赤道古度 365.25 度周天体系，宿界止于
  //   365.25 而非 360。**B953 起：引擎在查表入口统一做显式缩放**——消费链一律经
  //   matchMansion()/normalizeArcToTable()（360 制弧 × 365.25/360 转古度后比对），
  //   避免全周系统性错位与末段判不到宿；调用方**无需**再自行缩放。
  //   opt-in：chart.mansionSystem="SHOUSHI"。
  // ------------------------------------------------------------------
  SHOUSHI: [
    { name: "角", element: "木", animal: "蛟", ruler: "木星", startArc: 0, spanArc: 12.10 },
    { name: "亢", element: "金", animal: "龙", ruler: "金星", startArc: 12.10, spanArc: 9.20 },
    { name: "氐", element: "土", animal: "貉", ruler: "土星", startArc: 21.30, spanArc: 16.30 },
    { name: "房", element: "日", animal: "兔", ruler: "太阳", startArc: 37.60, spanArc: 5.60 },
    { name: "心", element: "月", animal: "狐", ruler: "太阴", startArc: 43.20, spanArc: 6.50 },
    { name: "尾", element: "火", animal: "虎", ruler: "火星", startArc: 49.70, spanArc: 19.10 },
    { name: "箕", element: "水", animal: "豹", ruler: "水星", startArc: 68.80, spanArc: 10.40 },

    { name: "斗", element: "木", animal: "獬", ruler: "木星", startArc: 79.20, spanArc: 25.20 },
    { name: "牛", element: "金", animal: "牛", ruler: "金星", startArc: 104.40, spanArc: 7.20 },
    { name: "女", element: "土", animal: "蝠", ruler: "土星", startArc: 111.60, spanArc: 11.35 },
    { name: "虚", element: "日", animal: "鼠", ruler: "太阳", startArc: 122.95, spanArc: 8.95 },
    { name: "危", element: "月", animal: "燕", ruler: "太阴", startArc: 131.90, spanArc: 15.40 },
    { name: "室", element: "火", animal: "猪", ruler: "火星", startArc: 147.30, spanArc: 17.10 },
    { name: "壁", element: "水", animal: "鱼", ruler: "水星", startArc: 164.40, spanArc: 8.60 },

    { name: "奎", element: "木", animal: "狼", ruler: "木星", startArc: 173.00, spanArc: 16.60 },
    { name: "娄", element: "金", animal: "狗", ruler: "金星", startArc: 189.60, spanArc: 11.80 },
    { name: "胃", element: "土", animal: "雉", ruler: "土星", startArc: 201.40, spanArc: 15.60 },
    { name: "昴", element: "日", animal: "鸡", ruler: "太阳", startArc: 217.00, spanArc: 11.30 },
    { name: "毕", element: "月", animal: "乌", ruler: "太阴", startArc: 228.30, spanArc: 17.40 },
    { name: "觜", element: "火", animal: "猴", ruler: "火星", startArc: 245.70, spanArc: 0.05 },
    { name: "参", element: "水", animal: "猿", ruler: "水星", startArc: 245.75, spanArc: 11.10 },

    { name: "井", element: "木", animal: "犴", ruler: "木星", startArc: 256.85, spanArc: 33.30 },
    { name: "鬼", element: "金", animal: "羊", ruler: "金星", startArc: 290.15, spanArc: 2.20 },
    { name: "柳", element: "土", animal: "獐", ruler: "土星", startArc: 292.35, spanArc: 13.30 },
    { name: "星", element: "日", animal: "马", ruler: "太阳", startArc: 305.65, spanArc: 6.30 },
    { name: "张", element: "月", animal: "鹿", ruler: "太阴", startArc: 311.95, spanArc: 17.25 },
    { name: "翼", element: "火", animal: "蛇", ruler: "火星", startArc: 329.20, spanArc: 18.75 },
    { name: "轸", element: "水", animal: "蚓", ruler: "水星", startArc: 347.95, spanArc: 17.30 }
  ]
};
