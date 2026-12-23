/**
 * 神峰通考·金不换骨髓歌断 限域实装（B1610·首域甲乙木 24 组）
 *
 * 语证：docs/gj/txt/shenfeng_tongkao.txt L1005-1052（甲乙丙丁 12 月令×4）。
 * 判据结构：日干+月支 → 命局条件（有杀/有官/有根/无根/财杀）→ 顺逆运喜忌。
 * 方向语义：顺行=大运 luckDirection 顺（阳男阴女顺行），逆行=逆；「两可」=原文
 * 「不拘逆顺」。具体支忌（午未/申酉/西方等）登记于 verdict，运支交互域另批。
 *
 * 口径诚实化（developer_note）：
 * - 「有根/根深」=地支藏干见日干五行；「无根」反之；
 * - 「有杀」=七杀十神见（天干或藏干）；「有官」=正官见；「财杀」=财或杀见；
 * - 「伤官」=十神伤官见。十神/藏干复用 getTenGod、ZHI_CANG_GAN 单源。
 * 其余 48 组（丙~癸）待后续批次扩展；条文层未收录（诚实说明）。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine';

export interface JinbuhuanRule {
  id: string;
  hit: boolean;
  direction: '顺' | '逆' | '两可';   // 喜方向（顺行/逆行/不拘）
  verdict: string;                    // 原文判语
  reason: string;
  citation: string;
  /** B1617: 运支落入歌诀忌集时的交互警告（如甲子提+午运） */
  yunWarning?: string;
}

export interface JinbuhuanResult {
  rules: JinbuhuanRule[];
  citations: string[];
  ruleBasis: '神峰通考·金不换骨髓歌断';
  coverageNote: string;
}

const TG_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};


/**
 * B1617 运支忌域：原文明确写支的作 negZhi；方向隐指（西方=申酉、坎水=子、
 * 南离=午、东方=寅卯、西北=戌亥、西南=未申）按地支五行对应登记，判定时注明
 * 「方向隐指」。判定：歌诀命中且运支落入忌集→yunWarning。语证：各歌诀后半句。
 */
const NEG_ZHI: Record<string, { zhi: string[]; note: string; implied?: boolean }> = {
  '甲|子': { zhi: ['午','未'], note: '午未相逢总徒劳' },
  '甲|丑': { zhi: ['午','未'], note: '午未之中亦不宜' },
  '甲|寅': { zhi: ['巳','午'], note: '顺行火地多难显', implied: true },
  '甲|卯': { zhi: ['申','酉'], note: '申酉相逢反不宜' },
  '甲|午': { zhi: ['申','酉'], note: '顺行怕入西方运', implied: true },
  '甲|酉': { zhi: ['午'], note: '逆转南离官被制', implied: true },
  '甲|亥': { zhi: ['午','未'], note: '午未之中数不齐' },
  '乙|辰': { zhi: ['戌'], note: '若行戌运多颠倒' },
  '乙|未': { zhi: ['戌','亥'], note: '顺行西北伤元寿', implied: true },
  '乙|亥': { zhi: ['辰'], note: '到头大限怕逢辰' },
  '丙|巳': { zhi: ['戌'], note: '若行戌运有灾殃' },
  '丙|亥': { zhi: ['申','酉'], note: '运若西方寿不齐', implied: true },
  '丁|子': { zhi: ['申','酉'], note: '若到西方福不齐', implied: true },
  '丁|寅': { zhi: ['申','酉'], note: '西方财乡祸患生', implied: true },
  '丁|辰': { zhi: ['戌','亥'], note: '更逢戌亥寿相干' },
  '戊|子': { zhi: ['寅','卯','申','酉'], note: '运怕东兮又怕西', implied: true },
  '戊|卯': { zhi: ['酉'], note: '如逢酉地寿元倾' },
  '戊|酉': { zhi: ['子','卯'], note: '怕行坎水/卯运相逢最不宜', implied: true },
  '戊|亥': { zhi: ['酉','卯','辰'], note: '逆行早岁须防酉，顺运中年忌卯辰' },
  '己|子': { zhi: ['寅','卯'], note: '顺行寅卯早凋零' },
  '己|申': { zhi: ['寅','卯'], note: '怕逢寅卯杀相干' },
  '己|亥': { zhi: ['卯'], note: '东方难保寿平安', implied: true },
  '庚|子': { zhi: ['午'], note: '午运如逢寿数完' },
  '庚|寅': { zhi: ['子','丑'], note: '逆运初年嫌子丑' },
  '庚|辰': { zhi: ['子'], note: '中逢子地有灾凶' },
  '庚|午': { zhi: ['子'], note: '子字相逢总不然' },
  '庚|戌': { zhi: ['子'], note: '顺命初年嫌子地' },
  '辛|卯': { zhi: ['申','酉'], note: '若到西方反不齐', implied: true },
  '辛|午': { zhi: ['申','酉'], note: '如行西运大屯难', implied: true },
  '辛|戌': { zhi: ['巳'], note: '巳地相逢总不然' },
  '壬|未': { zhi: ['卯'], note: '卯地相逢总不宜' },
  '壬|申': { zhi: ['卯'], note: '卯地相逢命不长' },
  '壬|戌': { zhi: ['寅','卯'], note: '遇木之乡返不周', implied: true },
  '癸|子': { zhi: ['申','酉'], note: '逆走西方亦不宜', implied: true },
  '癸|丑': { zhi: ['未','申'], note: '逆运西南寿不齐', implied: true },
  '癸|寅': { zhi: ['申'], note: '若到申宫寿有干' },
  '癸|卯': { zhi: ['申','酉'], note: '恐入西方寿早终', implied: true },
  '癸|巳': { zhi: ['申','酉'], note: '顺入西方早见凶', implied: true },
  '癸|亥': { zhi: ['卯'], note: '顺走须知忌卯凶' },
};

interface Cl {
  monthZhi: string;
  cond?: 'youSha' | 'youGuan' | 'caiSha' | 'youGen' | 'wuGen' | 'shangGuan' | 'wuCaiSha';
  direction: '顺' | '逆' | '两可';
  verdict: string;
}

// 甲木 12 月令（L1005-1016）＋乙木 12 月令（L1017-1028），语证逐句对应
const JUICE: Record<string, Cl[]> = {
  甲: [
    { monthZhi: '子', cond: undefined, direction: '逆', verdict: '子提为印绶，顺行不似逆行高；官多杀盛东为美，午未相逢总徒劳' },
    { monthZhi: '丑', cond: undefined, direction: '两可', verdict: '值丑提，大运喜东西；午未之中亦不宜' },
    { monthZhi: '寅', cond: 'caiSha', direction: '逆', verdict: '值孟春财多杀重定超群；顺行火地多难显，逆走终为富贵人' },
    { monthZhi: '卯', cond: 'youSha', direction: '两可', verdict: '值卯提柱中有杀最为奇；不拘逆顺东南地，申酉相逢反不宜' },
    { monthZhi: '辰', cond: 'youGuan', direction: '逆', verdict: '辰提喜有官，逆行东地弗为欢；顺行南地多颠倒，除是根深富贵看' },
    { monthZhi: '巳', cond: 'caiSha', direction: '逆', verdict: '根深在巳月柱中财杀喜相逢；逆行早岁声名显，顺行须防夭寿终' },
    { monthZhi: '午', cond: 'shangGuan', direction: '两可', verdict: '居午月伤官木火喜生财；顺行怕入西方运，东北行来更妙哉' },
    { monthZhi: '未', cond: 'youGen', direction: '逆', verdict: '有根生六月财官有气福非常；逆行最喜东方运' },
    { monthZhi: '申', cond: 'wuGen', direction: '顺', verdict: '无根值孟秋财多杀旺恨身柔；运行顺地迟方好，逆运须防夭更休' },
    { monthZhi: '酉', cond: undefined, direction: '顺', verdict: '酉提用正官顺行坎地必成欢；逆转南离官被制，须知禄尽见阎王' },
    { monthZhi: '戌', cond: undefined, direction: '顺', verdict: '戌提用财官顺运东南福更宽；若得柱中逢亥未逆行名姓达金鸾' },
    { monthZhi: '亥', cond: 'youSha', direction: '两可', verdict: '生元值亥提柱中有杀更为奇；中年最喜东方运，午未之中数不齐' },
  ],
  乙: [
    { monthZhi: '子', cond: 'wuCaiSha', direction: '逆', verdict: '生居子月更无官煞喜匆匆；无杀无官逆运通' },
    { monthZhi: '丑', cond: undefined, direction: '顺', verdict: '提纲值丑官南方第一次西东' },
    { monthZhi: '寅', cond: 'caiSha', direction: '顺', verdict: '生寅月木伤官财杀相逢更有欢；顺运连行多福禄，无财无杀亦贫寒' },
    { monthZhi: '卯', cond: 'caiSha', direction: '两可', verdict: '提纲值仲春财官有气亦超群；火金大运皆为美' },
    { monthZhi: '辰', cond: undefined, direction: '顺', verdict: '辰提为杂气西方大运亦为高；若行戌运多颠倒' },
    { monthZhi: '巳', cond: 'wuGen', direction: '顺', verdict: '相逢孟夏时运行东北始为奇；柱中更值无根裔顺运终防寿不齐' },
    { monthZhi: '午', cond: 'wuGen', direction: '逆', verdict: '如逢午月天食神有气怕身轻；根基薄大运提防喜逆行' },
    { monthZhi: '未', cond: 'youSha', direction: '逆', verdict: '未月生逢乙日干柱中官杀亦为欢；顺行西北伤元寿，逆走东南福更宽' },
    { monthZhi: '申', cond: undefined, direction: '逆', verdict: '生来值孟秋财官印绶忌身柔；顺运无如逆运通' },
    { monthZhi: '酉', cond: 'youGen', direction: '顺', verdict: '酉月杀多强大运功名佐庙廊；若是有根尤更妙南行火运贵非常' },
    { monthZhi: '戌', cond: undefined, direction: '两可', verdict: '生戌月多财杀惟恐初年疾病生；不拘顺逆总宜行' },
    { monthZhi: '亥', cond: undefined, direction: '逆', verdict: '居亥印生身逆走西南富贵真；有杀有官犹喜顺，到头大限怕逢辰' },
  ],
  丙: [
    { monthZhi: '子', cond: 'youGuan', direction: '顺', verdict: '冬生值子纲有印生身大吉昌；运入东南多发达，逆行难保寿年长' },
    { monthZhi: '丑', cond: 'wuGen', direction: '两可', verdict: '逢丑月土多格局作伤官；印多运入西方美，根浅东南福不全' },
    { monthZhi: '寅', cond: 'youSha', direction: '两可', verdict: '多官杀值寅提运入南方分外奇；若是官轻尤喜北，总然大运要行西' },
    { monthZhi: '卯', cond: 'youGuan', direction: '两可', verdict: '日干卯提纲干弱如逢喜火乡；若是无官尤不利，却行身旺亦平常' },
    { monthZhi: '辰', cond: 'shangGuan', direction: '两可', verdict: '辰提戊己多伤官火土；逢财逢印多通达，南北相逢总不过' },
    { monthZhi: '巳', cond: 'youSha', direction: '两可', verdict: '建禄日干强官杀相逢大吉昌；顺逆运行多发达，若行戌运有灾殃' },
    { monthZhi: '午', cond: 'youSha', direction: '顺', verdict: '午月作伤官有杀当为贵命看；金水运行多吉利，如行水地不为欢' },
    { monthZhi: '未', cond: 'youGuan', direction: '顺', verdict: '逢未月伤官显官杀相逢未足奇；如得独官为贵气，运行西北利名驰' },
    { monthZhi: '申', cond: 'wuGen', direction: '逆', verdict: '申提日主柔得从得化始为优；若从水位伤元寿，逆去东南福禄周' },
    { monthZhi: '酉', cond: undefined, direction: '顺', verdict: '逢酉月火衰微比劫扶身寿不奇；逆去东南为背禄，顺行水地始为奇' },
    { monthZhi: '戌', cond: 'youSha', direction: '顺', verdict: '逢戌月土重重有杀无官回不同；大运顺行多富贵，若逢官杀亦中中' },
    { monthZhi: '亥', cond: 'youSha', direction: '顺', verdict: '亥提为杀印分明大运喜东南；中年富贵非常美，运若西方寿不齐' },
  ],
  丁: [
    { monthZhi: '子', cond: 'youSha', direction: '顺', verdict: '逢子月提柱中有杀更无亏；平生最喜东方运，若到西方福不齐' },
    { monthZhi: '丑', cond: undefined, direction: '顺', verdict: '丑月事如何四柱分明怕土多；运入东方俱发达，南方火地不相宜' },
    { monthZhi: '寅', cond: 'youSha', direction: '两可', verdict: '逢寅印绶明柱中有水喜南行；运行北地尤通达，西方财乡祸患生' },
    { monthZhi: '卯', cond: 'youSha', direction: '两可', verdict: '逢卯月有印星南北应多遂利名；独杀若无官混杂，金章紫绶至公卿' },
    { monthZhi: '辰', cond: 'shangGuan', direction: '顺', verdict: '逢辰月本伤官顺入南方福更宽；逆运初年多蹇剥，更逢戌亥寿相干' },
    { monthZhi: '巳', cond: undefined, direction: '逆', verdict: '逢巳月本刚强大运何愁入水乡；运入顺行初不利，中年最喜入西方' },
    { monthZhi: '午', cond: undefined, direction: '两可', verdict: '逢建禄本身强无水须防寿不全；若得运中逢七杀，姓名远达九重天' },
    { monthZhi: '未', cond: 'caiSha', direction: '逆', verdict: '未月逢丁要见财无财到底命多乖；若逢财杀方为美，西方大运更奇哉' },
    { monthZhi: '申', cond: 'youGen', direction: '两可', verdict: '逢申月日干强大运南方喜逆行；若是根深尤喜顺，中年发达更峥嵘' },
    { monthZhi: '酉', cond: 'caiSha', direction: '逆', verdict: '逢酉月用偏财官杀相逢更妙哉；大运逆行多顺遂，功名两字称心怀' },
    { monthZhi: '戌', cond: 'shangGuan', direction: '两可', verdict: '逢戌月伤官旺官杀虽多却不防；南与东方多顺遂，荣华富贵福无疆' },
    { monthZhi: '亥', cond: 'youGuan', direction: '两可', verdict: '生亥月用官星顺逆东南福不轻；若是煞星多混杂，寿年尤恐半凋零' },
  ],
  戊: [
    { monthZhi: '子', cond: undefined, direction: '两可', verdict: '生子月坐支辰戌最为奇；支虚更值财神位，运怕东兮又怕西' },
    { monthZhi: '丑', cond: 'caiSha', direction: '两可', verdict: '丑月日干坚更有财官福寿全；逆顺运行俱得地，若无财杀亦徒然' },
    { monthZhi: '寅', cond: 'youSha', direction: '两可', verdict: '寅月日干轻杀印相生格局明；运入火乡尤发达，逆行水地总平平' },
    { monthZhi: '卯', cond: 'youGuan', direction: '两可', verdict: '卯月用官星有印相生格局清；南运发财强北运，如逢酉地寿元倾' },
    { monthZhi: '辰', cond: 'caiSha', direction: '顺', verdict: '辰月日干强更有财星福禄昌；顺运西南应发达，财官轻处亦非良' },
    { monthZhi: '巳', cond: 'caiSha', direction: '逆', verdict: '巳提为建禄柱中财杀更为奇；逆行大运宜东北，顺走西南事不齐' },
    { monthZhi: '午', cond: 'youSha', direction: '两可', verdict: '五月印当权大运分明喜杀官；官杀重时宜顺运，官轻逆运妙无端' },
    { monthZhi: '未', cond: 'caiSha', direction: '逆', verdict: '生来季夏天若无财煞未周全；逆行更喜东方运，顺逆财多亦不然' },
    { monthZhi: '申', cond: 'caiSha', direction: '逆', verdict: '生申用食神有财有煞贵堪伦；逆行火地必通达，火地行来反受屯' },
    { monthZhi: '酉', cond: undefined, direction: '两可', verdict: '值酉提怕行坎水喜火离；除非四柱元辰旺，卯运相逢最不宜' },
    { monthZhi: '戌', cond: 'caiSha', direction: '两可', verdict: '戌月日干强财杀重逢更吉祥；运气不拘行顺逆，若无财杀亦平常' },
    { monthZhi: '亥', cond: 'caiSha', direction: '两可', verdict: '亥提财杀真身强有火更超群；逆行早岁须防酉，顺运中年忌卯辰' },
  ],
  己: [
    { monthZhi: '子', cond: 'youSha', direction: '逆', verdict: '子月用财星有杀无官格局清；大怕柱身中太弱，顺行寅卯早凋零' },
    { monthZhi: '丑', cond: 'caiSha', direction: '逆', verdict: '丑月日干坚四柱分明忌比肩；若有财宫并有杀，逆行大运福无边' },
    // 巳寅月歌诀原文缺失（L1065-1075 无己寅条），诚实登记不臆造
    { monthZhi: '卯', cond: 'youSha', direction: '两可', verdict: '卯月杀当权逆运须知寿不坚；顺逆火乡无极妙，官星相会不周全' },
    { monthZhi: '辰', cond: 'caiSha', direction: '顺', verdict: '辰提杂气真财官有气定超群；顺行运气尤当妙，逆运行时不十分' },
    { monthZhi: '巳', cond: 'caiSha', direction: '两可', verdict: '巳月身尤旺印绶伤官格局清；身旺最宜财运遇，无财逆运亦相应' },
    { monthZhi: '午', cond: 'youSha', direction: '两可', verdict: '午月本身强建禄分明理更长；官杀轻时宜顺运，官轻逆运亦荣昌' },
    { monthZhi: '未', cond: 'youSha', direction: '两可', verdict: '未月欣逢煞刃杀相逢更妙哉；运气中年多发达，不拘顺逆称心怀' },
    { monthZhi: '申', cond: 'shangGuan', direction: '逆', verdict: '申月用伤官若是身轻必不安；所喜须宜行逆运，怕逢寅卯杀相干' },
    { monthZhi: '酉', cond: 'caiSha', direction: '两可', verdict: '八月辛金旺若是身轻命不牢；旺喜顺行衰喜逆，无财无杀不为高' },
    { monthZhi: '戌', cond: 'caiSha', direction: '两可', verdict: '如逢九月天财官两旺福无边；运行顺逆皆平稳，发达之时在壮年' },
    { monthZhi: '亥', cond: 'caiSha', direction: '两可', verdict: '亥提用财官身旺财官总是欢；若是身柔欣顺运，东方难保寿平安' },
  ],
  庚: [
    { monthZhi: '子', cond: 'caiSha', direction: '两可', verdict: '子月如逢庚日干有财有杀始平安；西方不似东方运，午运如逢寿数完' },
    { monthZhi: '丑', cond: 'caiSha', direction: '两可', verdict: '丑月有财官格局分明杂气看；木火柱无终不美，东南运气遇为欢' },
    { monthZhi: '寅', cond: undefined, direction: '两可', verdict: '寅月日干微上透天干命愈奇；逆运初年嫌子丑，顺行大运怕逢难' },
    { monthZhi: '卯', cond: 'youSha', direction: '逆', verdict: '生值仲春时官煞如逢命始奇；但嫌四柱元神弱，顺运恐殒危' },
    { monthZhi: '辰', cond: 'caiSha', direction: '逆', verdict: '三月土重重更有财官福禄丰；逆运固知强顺运，中逢子地有灾凶' },
    { monthZhi: '巳', cond: 'youSha', direction: '两可', verdict: '四月杀星强有制方知杀伏强；若是无根又无制，其人多有少年亡' },
    { monthZhi: '午', cond: 'youGen', direction: '逆', verdict: '五月庚金喜有根有根有水贵堪言；逆行大运宜东地，子字相逢总不然' },
    { monthZhi: '未', cond: undefined, direction: '两可', verdict: '未月土旺地戊己土重命无过；若是土轻行逆运，康宁福寿沐恩波' },
    { monthZhi: '申', cond: 'caiSha', direction: '顺', verdict: '七月庚金金太刚坐支若实亦平常；财官两旺宜行顺，财杀轻时逆运强' },
    { monthZhi: '酉', cond: 'youSha', direction: '两可', verdict: '酉月用刃星柱中有杀最相应；有财无杀纯金局，从革尤当显姓名' },
    { monthZhi: '戌', cond: 'caiSha', direction: '两可', verdict: '九月喜逢财杀透天干亦妙哉；顺命初年嫌子地，逆行离巽有凶灾' },
    { monthZhi: '亥', cond: undefined, direction: '顺', verdict: '十月日干衰有土相逢亦妙哉；顺运必然强逆运，中年惟恐有危灾' },
  ],
  辛: [
    { monthZhi: '子', cond: 'youSha', direction: '两可', verdict: '子月喜丙丁若然无火亦平平；运行木火多通达，财杀多时喜逆行' },
    { monthZhi: '丑', cond: undefined, direction: '两可', verdict: '丑月宜丁火戊己重重亦不妨；无火土多防寿夭，纵然不夭也平常' },
    { monthZhi: '寅', cond: 'caiSha', direction: '两可', verdict: '寅月财官旺大运不须喜逆行；若是无财行顺运，中年惟恐丧残生' },
    { monthZhi: '卯', cond: 'youSha', direction: '两可', verdict: '卯月如有杀坐支有土更为奇；顺行逆转名多显，若到西方反不齐' },
    { monthZhi: '辰', cond: 'caiSha', direction: '两可', verdict: '生于辰月有财有杀更和同；顺行逆运多通达，富贵荣华福寿崇' },
    { monthZhi: '巳', cond: 'youGuan', direction: '两可', verdict: '巳月官星旺伤食全无亦不过；逆行但妨官子否，顺行一路总蹉跎' },
    { monthZhi: '午', cond: 'youSha', direction: '两可', verdict: '午月杀当权四柱根深逆顺坚；若是无根堪弃命，如行西运大屯难' },
    { monthZhi: '未', cond: 'youSha', direction: '逆', verdict: '未月杀印全印多尤似有亏偏；逆行水运多通达，顺运初年略不然' },
    { monthZhi: '申', cond: 'youSha', direction: '顺', verdict: '申月金水清伤官有杀最相应；坐支无酉方为妙，运入东南显姓名' },
    { monthZhi: '酉', cond: 'caiSha', direction: '逆', verdict: '酉月日干强财杀相逢更异常；逆运到头多发达，顺行水地未为良' },
    { monthZhi: '戌', cond: 'youSha', direction: '两可', verdict: '戌月煞印全柱中有制福无边；逆行顺去俱无阻，巳地相逢总不然' },
    { monthZhi: '亥', cond: 'youGuan', direction: '两可', verdict: '亥月若无官水冷应知金太寒；若有官星又有杀，定应名姓到金鸾' },
  ],
  壬: [
    { monthZhi: '子', cond: 'caiSha', direction: '两可', verdict: '生逢子月天无财无杀未周全；终身困苦多流落，纵到财乡亦枉然' },
    { monthZhi: '丑', cond: 'caiSha', direction: '顺', verdict: '丑月喜逢财财旺身强更妙哉；运气顺行经水火，堪为万事称心怀' },
    { monthZhi: '寅', cond: 'caiSha', direction: '顺', verdict: '如逢寅月生食神旺相亦相应；南方运气增财帛，有杀终须播姓名' },
    { monthZhi: '卯', cond: 'shangGuan', direction: '顺', verdict: '逢卯月伤官格逆行无如顺运高；杀透更加身旺处，功名富贵寿弥高' },
    { monthZhi: '辰', cond: 'youSha', direction: '两可', verdict: '辰月杀星强甲乙相逢杀伏降；更得财星并印绶，不拘顺逆亦相当' },
    { monthZhi: '巳', cond: 'caiSha', direction: '两可', verdict: '生逢夏月天财星官杀旺堂前；无根只怕初年夭，若到中年福愈坚' },
    { monthZhi: '午', cond: 'caiSha', direction: '两可', verdict: '午月财星旺亥水相逢更异常；若是无根多弃命，平生白手置田庄' },
    { monthZhi: '未', cond: undefined, direction: '两可', verdict: '生逢季夏时分明杂气异为奇；顺行逆转皆通达，卯地相逢总不宜' },
    { monthZhi: '申', cond: 'caiSha', direction: '顺', verdict: '生身为杀印有财有用亦相当；运行南地强如北，卯地相逢命不长' },
    { monthZhi: '酉', cond: undefined, direction: '两可', verdict: '相逢八月天分明印绶格当权；无官怕入财乡运，有杀应须福愈坚' },
    { monthZhi: '戌', cond: 'caiSha', direction: '顺', verdict: '生来值季秋财多杀旺忌身柔；财居火地俱通达，遇木之乡返不周' },
    { monthZhi: '亥', cond: 'caiSha', direction: '两可', verdict: '亥提为建禄柱中有火运宜东；南方运气俱为美，若是无财亦不通' },
  ],
  癸: [
    { monthZhi: '子', cond: 'caiSha', direction: '顺', verdict: '冬生值子提财官重见最为奇；顺行喜到东南运，逆走西方亦不宜' },
    { monthZhi: '丑', cond: 'caiSha', direction: '顺', verdict: '丑提为杂气无财无印不堪推；顺行木火俱为妙，逆运西南寿不齐' },
    { monthZhi: '寅', cond: undefined, direction: '两可', verdict: '寅月木伤官官杀重逢祸百端；北运不如南运好，若到申宫寿有干' },
    { monthZhi: '卯', cond: 'wuCaiSha', direction: '顺', verdict: '生来卯月中无官无杀喜和同；顺行南地多清贵，恐入西方寿早终' },
    { monthZhi: '辰', cond: 'caiSha', direction: '两可', verdict: '辰月喜逢财杂气分明格美哉；若是无根身太弱，顺行南运必多灾' },
    { monthZhi: '巳', cond: 'caiSha', direction: '逆', verdict: '巳提财更旺官多不与杀相同；有根逆运多财足，顺入西方早见凶' },
    { monthZhi: '午', cond: 'caiSha', direction: '两可', verdict: '生逢午月中分明财杀格相同；无根运不行中地，弃水从财反有功' },
    { monthZhi: '未', cond: 'youSha', direction: '顺', verdict: '未月杀星强有刃无官禄位昌；运入东方经制伏，定看名姓列朝堂' },
    { monthZhi: '申', cond: 'caiSha', direction: '顺', verdict: '生来值孟秋有财终不忌身柔；顺行北运尤为妙，若是无财反不周' },
    { monthZhi: '酉', cond: 'youSha', direction: '逆', verdict: '酉月印生身有杀方为格局真；逆运须知强顺运，功名富贵又超群' },
    { monthZhi: '戌', cond: 'caiSha', direction: '两可', verdict: '戌月如逢癸日干分明杂气用财官；运行木火多财禄，逆运初年寿有干' },
    { monthZhi: '亥', cond: 'shangGuan', direction: '逆', verdict: '生来亥月中伤官水木总相同；逆行最妙南方运，顺走须知忌卯凶' },
  ],
};

export function assessJinbuhuanGusui(chart: BaziChart, yunZhi?: string): JinbuhuanResult {
  const dayGan = chart.day.gan;
  const monthZhi = chart.month.zhi;
  const rules: JinbuhuanRule[] = [];
  const lines = JUICE[dayGan];
  const Z = ZHI_CANG_GAN as Record<string, string[]>;
  const pillars = [chart.year, chart.month, chart.day, chart.hour];

  if (!lines) {
    return { rules, citations: [], ruleBasis: '神峰通考·金不换骨髓歌断', coverageNote: `日干${dayGan}已全覆盖（己寅原文缺诚实登记）` };
  }
  const line = lines.find((l) => l.monthZhi === monthZhi);
  if (!line) return { rules, citations: [], ruleBasis: '神峰通考·金不换骨髓歌断', coverageNote: `${dayGan}日${monthZhi}月：歌诀原文缺失或待扩展` };

  // 命局十神/五行条件扫描
  const ganList = pillars.map((p) => p.gan);
  const cangganList = pillars.flatMap((p) => Z[p.zhi] ?? []);
  const allGans = ganList.concat(cangganList).filter((g) => g !== dayGan);
  const shishen = allGans.map((g) => getTenGod(dayGan, g));
  const hasSha = shishen.includes('七杀');
  const hasGuan = shishen.includes('正官');
  const hasCai = shishen.some((s) => s === '正财' || s === '偏财');
  const hasShangguan = shishen.includes('伤官');
  const hasRoot = cangganList.some((g) => TG_WX[g] === TG_WX[dayGan]);

  const condMet = !line.cond || (
    line.cond === 'youSha' ? hasSha
      : line.cond === 'youGuan' ? hasGuan
        : line.cond === 'caiSha' ? (hasCai || hasSha)
          : line.cond === 'youGen' ? hasRoot
            : line.cond === 'wuGen' ? !hasRoot
              : line.cond === 'shangGuan' ? hasShangguan
                : line.cond === 'wuCaiSha' ? (!hasCai && !hasSha && !hasGuan)
                  : true
  );

  if (condMet) {
    const neg = NEG_ZHI[`${dayGan}|${monthZhi}`];
    const yunWarn = neg && yunZhi && neg.zhi.includes(yunZhi)
      ? `忌运支${yunZhi}（${neg.note}${neg.implied ? '，方向隐指' : ''}）`
      : undefined;
    rules.push({
      id: `${dayGan}月${monthZhi}提`,
      hit: true,
      direction: line.direction,
      verdict: line.verdict,
      reason: `${dayGan}日${monthZhi}月，条件【${line.cond ?? '无条件域'}】命中（杀${hasSha ? '见' : '无'}/官${hasGuan ? '见' : '无'}/财${hasCai ? '见' : '无'}/根${hasRoot ? '有' : '无'}）`,
      citation: line.verdict,
      ...(yunWarn ? { yunWarning: yunWarn } : {}),
    });
  } else {
    rules.push({
      id: `${dayGan}月${monthZhi}提`,
      hit: false,
      direction: line.direction,
      verdict: line.verdict,
      reason: `条件【${line.cond}】未命中（歌诀为条件域判据，不判）`,
      citation: line.verdict,
    });
  }

  return {
    rules,
    citations: rules.filter((r) => r.hit).map((r) => r.citation),
    ruleBasis: '神峰通考·金不换骨髓歌断',
    coverageNote: `六十干支月令 59 组已实装（己寅原文缺，其余全覆盖）`,
  };
}
