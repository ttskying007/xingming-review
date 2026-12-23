/**
 * B1793 六日诗诀·十干日柱坐支贵时表（A 方向实装批）
 * 语证：《三命通会》卷四「六乙日诗曰/六丙日诗曰/六丁日诗曰/六戊日诗曰/六己日诗曰」
 * 判据为库内明文：日柱坐支状态 + 贵时条件 + 断语（断语中性化）。
 * B1795 回读 L113800+ 补全六庚/六辛/六壬/六癸 24 条（全表 53 条）；
 * B2963 回读卷四 L985 六甲日诗曰补全甲干 6 条（53→59 条全十干）：建禄寅/传送申/戌坐禄/辰藏财/午天赦/子沐浴；
 * 诚实登记：乙酉句该版本《三命通会》无诗诀（六乙诗仅卯未亥丑巳五句），不擅补；
 * 「力停/化气金神/天赦（夏生无财官）/从夫化金」等复合条件仅注记不判定。
 */

export interface LiuriShijuEntry {
  dayGan: string;
  dayZhi: string;
  /** 坐支状态断语（中性） */
  verdict: string;
  /** 原文明示贵时（干支柱，如「庚辰」） */
  nobleHours?: string[];
  /** 原文明示加重/减轻条件（仅注记） */
  caution?: string;
}

export const LIURI_SHIJU: LiuriShijuEntry[] = [
  // 六甲日（B2963 回读卷四 L985——十干首干，B1793/B1795 两轮均漏收）
  { dayGan: '甲', dayZhi: '寅', verdict: '建禄身旺（金绝土死财官两背，以身旺论）', nobleHours: ['辛未'] },
  { dayGan: '甲', dayZhi: '申', verdict: '秋临传送鬼刑伤（申中甲绝庚煞，秋生鬼旺）', caution: '秋生加重（注记不判定）' },
  { dayGan: '甲', dayZhi: '戌', verdict: '坐禄心怀善（辛余气戊土正位，身坐财官）', nobleHours: ['丙寅'], caution: '身被火焚心多怀善（注记不判定）' },
  { dayGan: '甲', dayZhi: '辰', verdict: '藏财性良（戊己入墓身坐财库，水气发生）', nobleHours: ['丙寅'] },
  { dayGan: '甲', dayZhi: '午', verdict: '喜巳财天有赦（巳土建旺丁火伤官，有财无官）', caution: '夏生为天赦（复合条件注记不判定）' },
  { dayGan: '甲', dayZhi: '子', verdict: '沐浴日无妨（子中癸禄旺坐生气印绶）', caution: '冬生为天赦（复合条件注记不判定）' },
  // 六乙日
  { dayGan: '乙', dayZhi: '卯', verdict: '坐禄身旺，财官无气以身旺论', nobleHours: ['庚辰'] },
  { dayGan: '乙', dayZhi: '未', verdict: '身坐财乡（巳土为财，丁火伤官忌透）' },
  { dayGan: '乙', dayZhi: '亥', verdict: '坐下印绶不失木局', nobleHours: ['丙子', '壬午', '甲申'] },
  { dayGan: '乙', dayZhi: '丑', verdict: '身坐财官偏印，从夫化金为福' },
  { dayGan: '乙', dayZhi: '巳', verdict: '身坐正财，化气为福', caution: '男主克妻女主妨夫，见壬水者轻' },
  // 六丙日
  { dayGan: '丙', dayZhi: '寅', verdict: '独食神生旺主有寿', nobleHours: ['己亥', '辛卯', '辛巳'] },
  { dayGan: '丙', dayZhi: '午', verdict: '日刃，喜刑冲破害', caution: '男妨妻女妨夫，见癸水乙木者轻' },
  { dayGan: '丙', dayZhi: '申', verdict: '身坐财官', nobleHours: ['庚寅'], caution: '癸巳金神化气贵（注记不判定）' },
  { dayGan: '丙', dayZhi: '子', verdict: '身坐财官得时昌', nobleHours: ['癸巳', '庚寅'] },
  { dayGan: '丙', dayZhi: '辰', verdict: '身坐官乡，壬癸入墓', nobleHours: ['庚寅'] },
  { dayGan: '丙', dayZhi: '戌', verdict: '傍财乡，夏生财官无气' },
  // 六丁日
  { dayGan: '丁', dayZhi: '酉', verdict: '坐财官，学堂贵', nobleHours: ['壬寅'] },
  { dayGan: '丁', dayZhi: '亥', verdict: '日贵，身坐官乡', nobleHours: ['壬寅'], caution: '己巳金神化气贵（注记不判定）' },
  { dayGan: '丁', dayZhi: '卯', verdict: '财官俱背无气' },
  { dayGan: '丁', dayZhi: '未', verdict: '印绶生身' },
  { dayGan: '丁', dayZhi: '巳', verdict: '身旺相而财官受制', caution: '男妨妻女妨夫，戊者重甲寅者轻' },
  { dayGan: '丁', dayZhi: '丑', verdict: '身坐财官', nobleHours: ['辛亥'] },
  // 六戊日
  { dayGan: '戊', dayZhi: '子', verdict: '自坐财乡', nobleHours: ['乙卯'], caution: '丁巳金神化气贵（注记不判定）' },
  { dayGan: '戊', dayZhi: '午', verdict: '日刃，喜刑冲破害，印绶有辉光' },
  { dayGan: '戊', dayZhi: '申', verdict: '有财无官' },
  { dayGan: '戊', dayZhi: '寅', verdict: '身坐偏官，秀气钟毓' },
  { dayGan: '戊', dayZhi: '辰', verdict: '自坐财官' },
  { dayGan: '戊', dayZhi: '戌', verdict: '魁罡，柱中不见财官为上，忌刑冲' },
  // 六己日
  { dayGan: '己', dayZhi: '酉', verdict: '财禄两相背' },
  { dayGan: '己', dayZhi: '卯', verdict: '身坐偏官', caution: '须巳土司令得地力停（注记不判定）' },
  { dayGan: '己', dayZhi: '巳', verdict: '印却生身', nobleHours: ['丙寅'] },
  { dayGan: '己', dayZhi: '亥', verdict: '身坐财官得高名', nobleHours: ['丙寅'] },
  { dayGan: '己', dayZhi: '未', verdict: '有官无财', nobleHours: ['丙寅'] },
  { dayGan: '己', dayZhi: '丑', verdict: '身坐财乡', nobleHours: ['丙寅'] },
  // 六庚日（B1795 回读 L114050+）
  { dayGan: '庚', dayZhi: '申', verdict: '日德自坐建禄身旺主寿' },
  { dayGan: '庚', dayZhi: '寅', verdict: '身坐偏官偏财，喜身旺化鬼为官' },
  { dayGan: '庚', dayZhi: '辰', verdict: '魁罡身坐财乡，柱中不见财官为上，喜重叠身旺', caution: '忌刑冲，财官旺则入别格' },
  { dayGan: '庚', dayZhi: '戌', verdict: '魁罡身坐七煞，不宜重见丙丁', caution: '五月生发早退早，喜身旺忌刑冲' },
  { dayGan: '庚', dayZhi: '午', verdict: '自坐官印（午中丁己），金虽败何忧' },
  { dayGan: '庚', dayZhi: '子', verdict: '金沉水底不见其形，财官无气，喜通身旺月' },
  // 六辛日
  { dayGan: '辛', dayZhi: '酉', verdict: '建禄最强，财官两背', nobleHours: ['戊子', '丙申'] },
  { dayGan: '辛', dayZhi: '亥', verdict: '身临沐浴，财生官绝' },
  { dayGan: '辛', dayZhi: '未', verdict: '木财丁煞巳倒食克剥伤身，喜身旺化鬼为官', nobleHours: ['丙申'] },
  { dayGan: '辛', dayZhi: '丑', verdict: '有癸为食，无火木财官虽背亦吉' },
  { dayGan: '辛', dayZhi: '卯', verdict: '身坐财官，木旺生火', nobleHours: ['戊子'] },
  { dayGan: '辛', dayZhi: '巳', verdict: '身坐官印，死地有倚（丙戌建禄在巳）', nobleHours: ['戊子'] },
  // 六壬日
  { dayGan: '壬', dayZhi: '寅', verdict: '水火既济，身坐财食生旺', nobleHours: ['壬寅'] },
  { dayGan: '壬', dayZhi: '子', verdict: '日刃飞天禄马，喜刑冲破害' },
  { dayGan: '壬', dayZhi: '申', verdict: '水长生为学堂，主聪明秀丽' },
  { dayGan: '壬', dayZhi: '辰', verdict: '魁罡，柱中不见财官喜重叠压伏', caution: '忌刑冲，无土制御则泛' },
  { dayGan: '壬', dayZhi: '午', verdict: '禄马同乡，身坐财官伶俐有谋断', nobleHours: ['壬寅'] },
  { dayGan: '壬', dayZhi: '戌', verdict: '日德，身坐财官（丙戊），玄武当权' },
  // 六癸日
  { dayGan: '癸', dayZhi: '卯', verdict: '日贵坐长生学堂，食神建旺，财官无气亦吉' },
  { dayGan: '癸', dayZhi: '巳', verdict: '日贵，身坐财官印生旺', nobleHours: ['丁巳'] },
  { dayGan: '癸', dayZhi: '未', verdict: '身坐偏官偏财，喜身旺化鬼为官' },
  { dayGan: '癸', dayZhi: '亥', verdict: '财官俱背，喜亥多冲巳飞来就癸为财官禄马', nobleHours: ['癸亥'] },
  { dayGan: '癸', dayZhi: '酉', verdict: '财官无气，要通身旺月为贵' },
  { dayGan: '癸', dayZhi: '丑', verdict: '羊刃有官无财，喜冲破刃神不为灾咎' },
];

export interface LiuriShijuHit extends LiuriShijuEntry {
  /** 贵时命中 */
  hourHit: boolean;
}

/**
 * 评估日柱坐支诗诀：
 * - 日柱命中表项 → 返回断语（hourHit=false）
 * - 贵时同现 → hourHit=true（高置信标注）
 */
export function assessLiuriShiju(
  dayGan: string,
  dayZhi: string,
  hourPillar?: string,
): LiuriShijuHit | null {
  const entry = LIURI_SHIJU.find((e) => e.dayGan === dayGan && e.dayZhi === dayZhi);
  if (!entry) return null;
  const hourHit = hourPillar ? (entry.nobleHours ?? []).includes(hourPillar) : false;
  return { ...entry, hourHit };
}
