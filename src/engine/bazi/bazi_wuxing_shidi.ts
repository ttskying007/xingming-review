/**
 * B1801 论木·时地分野明文判据（《三命通会》卷四「论五行时地分野吉凶·论木」）
 *
 * 语证锚点：sanming_tonghui.txt L120045 起（字符偏移 120045）「论木」至「论火」前。
 * 判据主体：木命（日主木）× 月支（十二支季节）× 四柱他柱见某五行。
 *
 * 诚实登记（保守泛化）：
 * - 原文大量判据依赖「九州分野」（徐扬人/冀雍人/荆梁生者等，需出生地→九州映射）与
 *   「昼夜阴晴」（昼生/夜生/晴/雨，需天气数据），均**不实装**，仅实装纯干支/季节明文判据；
 * - 「火多泄气」「火盛无水」等程度词仅取定性命中，不做数量加权；
 * - 地支取主气藏干判定「干支有壬癸亥子」类条件（含天干）；
 * - 口径：判定「见某五行」时**排除月支主气**（月支代表季节本身，原文语境指别柱；
 *   否则戌月土/酉月金/亥子月水等规则会被月支自气永久阻塞）。
 */

import { TIANGAN, BRANCHES as DIZHI } from '../constants.ts';

export interface WuxingShidiHit {
  element: '木';
  yueZhi: string;
  verdict: string;
  quote: string;
}

// 干支五行（主气）
const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};

export interface PillarLite { gan: string; zhi: string }

/** 他柱（年/月/时，排除日柱）天干五行+地支主气五行集合是否含目标五行 */
export function seesWuxing(target: string, pillars: PillarLite[], excludeDay = true): boolean {
  const list = excludeDay ? pillars.filter((_, i) => i !== 2) : pillars;
  return list.some(p => GAN_WX[p.gan] === target || ZHI_WX[p.zhi] === target);
}

/** 判定用四柱：将月支置空（季节本身主气不计入「见」判定） */
export function excludeMonthZhi(pillars: PillarLite[]): PillarLite[] {
  return pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: '' } : p));
}

/** 干支（天干+地支）是否含目标干或目标支（用于「干支有壬癸亥子」「得丁丙相制」类） */
export function seesAnyGanZhi(targets: string[], pillars: PillarLite[], excludeDay = true): boolean {
  const list = excludeDay ? pillars.filter((_, i) => i !== 2) : pillars;
  return list.some(p => targets.includes(p.gan) || targets.includes(p.zhi));
}

interface MuRule {
  yueZhi: string;
  /** 命中条件（按原文顺序，取第一条命中的规则） */
  test: (pillars: PillarLite[]) => boolean;
  verdict: string;
  quote: string;
}

const R = (
  yueZhi: string,
  kind: 'wuxing' | 'ganzhi',
  targets: string[],
  verdict: string,
  quote: string,
): MuRule => ({
  yueZhi,
  test: (ps) => kind === 'wuxing' ? seesWuxing(targets[0], ps) : seesAnyGanZhi(targets, ps),
  verdict,
  quote,
});

/** 论木明文判据（纯干支/季节子集），按月支分组、组内按原文语序 */
export const MU_SHIDI_RULES: readonly MuRule[] = [
  // 正月（寅）：见火生意蔼然；见金折伤得火制为福；见水寒反不吉
  R('寅', 'wuxing', ['水'], '初春之木才有生意，见水则寒，反不为吉', '正月生者…见水不为子母相生…见水则寒反不为吉'),
  R('寅', 'wuxing', ['金'], '逢金有折伤之患，须得火制之方为福', '逢金折伤之患得火制之为福'),
  R('寅', 'wuxing', ['火'], '见火则生意蔼然，富贵（火多则泄木元气）', '见火则生意蔼然富贵无敌火多泄其元气'),
  // 二月（卯）：干支有壬癸亥子为咎；见金旺处遭伤
  R('卯', 'ganzhi', ['壬', '癸', '亥', '子'], '干支有壬癸亥子为咎，情性流荡、离祖迁居之虞', '干支有壬癸亥子者咎也见水生之太过情性流荡离祖迁居'),
  R('卯', 'wuxing', ['金'], '春木虽旺不宜逢金，旺处遭伤、戕其生意', '春木虽旺不宜逢金者此也'),
  // 三月（辰）：见土根深蒂固；见火文章秀发；忌金水
  R('辰', 'wuxing', ['土'], '见土则根深蒂固，福寿绵延', '见土则根深蒂固福寿绵延'),
  R('辰', 'wuxing', ['火'], '见火则木通火明，文章秀发', '见火则木通火明文章秀发'),
  R('辰', 'wuxing', ['金'], '逢金伐木防不吉，忌金水运', '逢金伐木…忌金水运'),
  // 四月（巳）：见火枝叶茂；见土利就名成；干支有壬癸亥子富贵；逢金灾讼
  R('巳', 'wuxing', ['金'], '逢金有克之灾讼不免', '逢金尅之灾讼不免'),
  R('巳', 'wuxing', ['土'], '见土利就名成', '见土利就名成'),
  R('巳', 'ganzhi', ['壬', '癸', '亥', '子'], '干支有壬癸亥子者富贵', '干支有壬癸亥子者富贵'),
  R('巳', 'wuxing', ['火'], '见火则枝叶茂繁，荫庇发福', '见火则枝叶茂繁荫庇发福'),
  // 五六月（午/未）：夏木喜水与他时不类；火盛无水贫夭；水土同行富贵寿
  R('午', 'wuxing', ['水'], '夏木喜水，与他时不类，得水以达其枝', '大抵夏木喜水与他时不类'),
  R('午', 'wuxing', ['土'], '得土培根得水达枝，水土同行非惟富贵且寿考康宁', '得土以培其根…且寿考康宁矣'),
  R('未', 'wuxing', ['水'], '夏木喜水（小暑后土多亦忌，衰木不克旺土）', '五六月之木喜雨水…大抵夏木喜水与他时不类'),
  R('未', 'wuxing', ['土'], '得土培根，水土同行富贵寿考', '得土以培其根得水以达其枝若水土同行非惟富贵且寿考康宁矣'),
  // 初秋（申）：不宜与火同行；金水同行化凶为吉；逢土培植利就名成
  R('申', 'wuxing', ['火'], '初秋炎威未退，不宜与火同行', '初秋之时炎威未退不宜与火同行'),
  R('申', 'wuxing', ['土'], '逢土培植，利就名成', '逢土培植利就名成'),
  R('申', 'wuxing', ['水'], '处暑后金水同行，化凶为吉', '金水同行化防为吉'),
  // 八九月（酉/戌）：见水漂流之患；得土栽培根基稳厚；见金反吉（斧斤成器）
  R('酉', 'wuxing', ['水'], '见水有漂流之患，秋水非滋木之时', '见水有漂流之患盖秋水非滋木之时也'),
  R('酉', 'wuxing', ['土'], '得土栽培，根基稳厚', '得土栽培根基穏厚'),
  R('酉', 'wuxing', ['金'], '见金反吉——仗斧斤之力斫削成器为栋梁之用', '见金反吉…斵削成器而为栋梁之用'),
  R('戌', 'wuxing', ['水'], '见水有漂流之患，秋水非滋木之时', '八九月之木…见水有漂流之患'),
  R('戌', 'wuxing', ['土'], '得土栽培，根基稳厚', '得土栽培根基穏厚'),
  R('戌', 'wuxing', ['金'], '见金反吉，仗斧斤成器为栋梁', '见金反吉…为栋梁之用'),
  // 十月（亥）：遇火贵而有寿；火土辅运富贵双全；见金无害骨肉参商；得水滋助
  R('亥', 'wuxing', ['金'], '见金虽无害其根本，未免骨肉参商', '见金虽无害其根本未免骨肉参商'),
  R('亥', 'wuxing', ['土'], '火土辅运，富贵双全', '火土辅运富贵双全'),
  R('亥', 'wuxing', ['火'], '遇火贵而有寿——冰寒土冻仗火以温暖其根', '十月之木遇火贵而有寿'),
  R('亥', 'wuxing', ['水'], '得水则有滋助之意', '得水则有滋助之意'),
  // 子丑月：喜火融之；与土同躔位登台鼎；见水防克；见金无咎；干支得丁丙相制富贵
  R('子', 'ganzhi', ['丁', '丙'], '干支得丁丙相制者，却能富贵', '干支得丁丙相制者却能富贵岂独免祸而已'),
  R('子', 'wuxing', ['水'], '冬木遇水而寒，无火温之则冰凝冻合、生意摧折', '冬木遇水而寒无火温之则氷凝冻合而生意摧折矣'),
  R('子', 'wuxing', ['金'], '见金虽伤不害——归根之木斧斤无所施', '见金虽伤不害'),
  R('子', 'wuxing', ['火'], '冬木喜火融之（运宜南方）', '若子丑月之木喜火融之'),
  R('子', 'wuxing', ['土'], '与土同躔，位登台鼎', '与土同躔位登台鼎'),
  R('丑', 'ganzhi', ['丁', '丙'], '干支得丁丙相制者却能富贵', '干支得丁丙相制者却能富贵'),
  R('丑', 'wuxing', ['水'], '冬木遇水而寒，无火温之生意摧折', '冬木遇水而寒'),
  R('丑', 'wuxing', ['金'], '见金虽伤不害', '见金而无咎也'),
  R('丑', 'wuxing', ['火'], '喜火融之，冬木喜南奔（东方次之）', '若子丑月之木喜火融之…冬木喜南奔也'),
  R('丑', 'wuxing', ['土'], '与土同躔位登台鼎', '与土同躔位登台鼎'),
];

/**
 * 论木时地分野判定：日主为木（甲乙）时按月支+他柱五行取第一条命中规则。
 * 日主非木返回 null（诚实：本表只覆盖木命）。
 */
export function assessMuShidi(pillars: PillarLite[], dayGan: string): WuxingShidiHit | null {
  if (!GAN_WX[dayGan] || GAN_WX[dayGan] !== '木') return null;
  if (pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = MU_SHIDI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj));
  if (!rule) return null;
  return { element: '木', yueZhi, verdict: rule.verdict, quote: rule.quote };
}

// ═══════════════ B1803 论火·时地分野（《三命通会》卷四「论火」段） ═══════════════

export interface HuoShidiHit {
  element: '火';
  yueZhi: string;
  verdict: string;
  quote: string;
}

interface HuoRule {
  yueZhi: string;
  test: (pillars: PillarLite[]) => boolean;
  verdict: string;
  quote: string;
}

const H = (
  yueZhi: string,
  kind: 'wuxing' | 'ganzhi' | 'combo',
  targets: string[],
  verdict: string,
  quote: string,
): HuoRule => ({
  yueZhi,
  test: (ps) => {
    if (kind === 'wuxing') return seesWuxing(targets[0], ps);
    if (kind === 'ganzhi') return seesAnyGanZhi(targets, ps);
    // combo: 全部 targets 皆为五行且都须命中
    return targets.every(t => seesWuxing(t, ps));
  },
  verdict,
  quote,
});

/** 论火明文判据（纯干支/季节子集），按月支分组、组内按原文语序 */
export const HUO_SHIDI_RULES: readonly HuoRule[] = [
  // 正月（寅）火：逢金为财/金木同行官居鼎鼐；逢金值水夭折无疑；见土盗泄卑贱
  H('寅', 'combo', ['金', '水'], '逢金值水，夭折无疑（火气未消之月）', '逢金値水夭折无疑'),
  H('寅', 'wuxing', ['土'], '见土盗泄，阳气浮薄卑贱', '见土盗泄防阳浮薄卑贱'),
  H('寅', 'wuxing', ['金'], '逢金为财，金木同行官居鼎鼐，富而好礼', '逢金为财…金木同行官居鼎鼐'),
  // 二月（卯）火：见木败处逢生文章富贵；不宜有水（湿木不生无焰火）
  H('卯', 'wuxing', ['水'], '不宜有水——湿木不生无焰之火', '但不宜有水盖湿木不生无焰火也'),
  H('卯', 'wuxing', ['木'], '见木败处逢生，木秀火明，文章富贵', '二月见木败处逢生木秀火明文章富贵人也'),
  // 三月（辰）火：谷雨后土司时木主令，见水无妨（化凶为吉）
  H('辰', 'wuxing', ['水'], '谷雨后生者见水无妨——土司时木主令，化凶为吉', '谷雨之后生者防水无防盖土司时木主令化防而为吉也'),
  // 四月（巳）火：见金名成利就；逢土有权有谋；遇木富而好礼；见水贵不可言（水济木）
  H('巳', 'wuxing', ['水'], '见水济木，其贵不可言', '防水济木其贵不可言也'),
  H('巳', 'wuxing', ['金'], '见金名成利就', '见金名成利就'),
  H('巳', 'wuxing', ['土'], '逢土有权有谋', '逢土有权有谋'),
  H('巳', 'wuxing', ['木'], '遇木富而好礼', '遇木富而好礼'),
  // 五六月（午/未）：得水制之则都将相；见土权衡之贵；见木生过反伤；遇金破财；水土同行名成利就
  H('午', 'wuxing', ['木'], '见木生过反伤', '见木生过反伤'),
  H('午', 'wuxing', ['金'], '遇金为财，然火烁金流反有破财荡家之患', '遇金为财火烁金流反有破财荡家之患'),
  H('午', 'combo', ['水', '土'], '水土同行，名成利就', '水土同行名成利就'),
  H('午', 'wuxing', ['水'], '得水制之，则都将相（火炎之极贵在得水）', '得水制之则都将相'),
  H('午', 'wuxing', ['土'], '见土略泄其盛，有权衡之贵', '见土畧泄其盛而有权衡之贵'),
  H('未', 'wuxing', ['木'], '见木生过反伤', '见木生过反伤'),
  H('未', 'combo', ['水', '土'], '水土同行，名成利就', '水土同行名成利就'),
  H('未', 'wuxing', ['水'], '得水制之，则都将相', '得水制之则都将相'),
  H('未', 'wuxing', ['土'], '见土略泄其盛，有权衡之贵', '见土畧泄其盛而有权衡之贵'),
  // 秋初（申）：水不能克反主贵荣；见金富贵豪侈；逢土显达非常；见木寿不永
  H('申', 'wuxing', ['木'], '见木助之——干支火多者虽富贵而寿不永', '见木助之…虽富贵而寿不永'),
  H('申', 'wuxing', ['土'], '逢土则息，显达非常', '逢土则息显达非常'),
  H('申', 'wuxing', ['金'], '见金为财，富贵豪侈', '见金为财富贵豪侈'),
  H('申', 'wuxing', ['水'], '秋初水不能克，反主贵荣', '水不能尅反主贵荣'),
  // 八九月（酉/戌）：见木富贵无敌；金木同躔官居宰辅（有金无木主弱敌强）；见土孤刑冷退；见水防夭
  H('酉', 'wuxing', ['水'], '见水防夭', '见水防夭'),
  H('酉', 'wuxing', ['土'], '与土同躔泄其真元，孤刑冷退', '与土同躔泄其眞元孤刑冷退'),
  H('酉', 'combo', ['金', '木'], '金木同躔，官居宰辅（有金无木主弱敌强）', '金木同躔官居宰辅'),
  H('酉', 'wuxing', ['木'], '失时之火见木，生生之意无穷，富贵无敌', '见木生生之意无穷富贵无敌'),
  H('戌', 'wuxing', ['水'], '见水防夭', '八九月失时之火…见水防夭'),
  H('戌', 'wuxing', ['土'], '与土同躔泄其真元，孤刑冷退', '与土同躔泄其眞元孤刑冷退'),
  H('戌', 'combo', ['金', '木'], '金木同躔，官居宰辅', '金木同躔官居宰辅'),
  H('戌', 'wuxing', ['木'], '失时之火见木，生生之意无穷，富贵无敌', '见木生生之意无穷富贵无敌'),
  // 冬月（亥/子/丑）：木生为贵；见水疾夭（有水无木）；逢土蹇滞；见金为财（冬火喜木忌水）
  H('亥', 'wuxing', ['水'], '见水为凶——有水无木，轻者疾重者夭', '见水为凶木生为贵有水无木轻者疾重者夭'),
  H('亥', 'wuxing', ['土'], '逢土泄之，弱中又弱，蹇滞终身', '逢土泄之弱中又弱蹇滞终身'),
  H('亥', 'wuxing', ['金'], '见金为财（冬火喜木忌水，金须木解）', '见金为财'),
  H('亥', 'wuxing', ['木'], '木生为贵——寒谷回春，冬火喜木', '木生为贵…大抵冬火喜木忌水'),
  H('子', 'wuxing', ['水'], '见水为凶——有水无木，轻者疾重者夭', '见水为凶木生为贵有水无木轻者疾重者夭'),
  H('子', 'wuxing', ['土'], '逢土泄之，蹇滞终身（小寒后旺土晦光定主昏愚）', '小寒之后旺土晦其光明定主昏愚'),
  H('子', 'wuxing', ['金'], '见金为财（金之子水克其母，须木解之）', '见金为财…无木觧之有刀兵狱讼之厄'),
  H('子', 'wuxing', ['木'], '木生为贵，冬火喜木', '大抵冬火喜木忌水'),
  H('丑', 'wuxing', ['水'], '见水为凶——有水无木，轻者疾重者夭', '见水为凶木生为贵有水无木轻者疾重者夭'),
  H('丑', 'wuxing', ['土'], '逢土泄之，蹇滞终身', '逢土泄之弱中又弱蹇滞终身'),
  H('丑', 'wuxing', ['金'], '见金为财（须木解之）', '见金为财'),
  H('丑', 'wuxing', ['木'], '木生为贵，冬火喜木', '大抵冬火喜木忌水'),
];

/** 论火时地分野判定：日主为火（丙丁）时按月支+他柱五行取语序首条命中 */
export function assessHuoShidi(pillars: PillarLite[], dayGan: string): HuoShidiHit | null {
  const wx = GAN_WX[dayGan];
  if (wx !== '火') return null;
  if (pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = HUO_SHIDI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj));
  if (!rule) return null;
  return { element: '火', yueZhi, verdict: rule.verdict, quote: rule.quote };
}


// ═══════════════ B1805 论土/论金/论水·时地分野（《三命通会》卷四同段） ═══════════════

export interface ShidiHitEx {
  element: '土' | '金' | '水';
  yueZhi: string;
  verdict: string;
  quote: string;
}

interface ExRule {
  yueZhi: string;
  test: (pillars: PillarLite[]) => boolean;
  verdict: string;
  quote: string;
}

const X = (
  yueZhi: string,
  kind: 'wuxing' | 'ganzhi' | 'combo',
  targets: string[],
  verdict: string,
  quote: string,
): ExRule => ({
  yueZhi,
  test: (ps) => {
    if (kind === 'wuxing') return seesWuxing(targets[0], ps);
    if (kind === 'ganzhi') return seesAnyGanZhi(targets, ps);
    return targets.every(t => seesWuxing(t, ps));
  },
  verdict,
  quote,
});

/** 论土明文判据：戊己日主按月支+他柱取语序首条命中 */
export const TU_SHIDI_RULES: readonly ExRule[] = [
  // 正月（寅）：得火温之荣华莫比；逢金制木名利两成；遇水则冰、値木则病
  X('寅', 'wuxing', ['水'], '遇水则冰（尚有霜寒，遇雨则冻）', '正月之土尚有霜寒遇雨則凍遇水則氷'),
  X('寅', 'wuxing', ['木'], '値木则病（木气发泄之时）', '正月之土…値木則病'),
  X('寅', 'wuxing', ['金'], '逢金制木，名利两成', '逢金制木亦名利兩成'),
  X('寅', 'wuxing', ['火'], '惟得火以温之，则荣华莫比', '惟得火以温之則榮華莫比'),
  // 二月（卯）：木盛土崩——遇木灾轻疾重夭；见火位登台鼎；见水防土溃贫寒疾夭；见金泄气难免灾
  X('卯', 'wuxing', ['木'], '木盛土崩——遇木同躔有脾胃肠风痔漏之灾，轻者疾重者夭', '二月之土正木盛土崩之時遇木同躔有脾胃腸風痔漏之災輕者疾重者夭'),
  X('卯', 'wuxing', ['火'], '见火同躔，位登台鼎', '見火同躔位登台鼎'),
  X('卯', 'wuxing', ['水'], '见水防水涌土溃之危，贫寒疾夭', '見水則防水湧土潰之危…貧寒疾夭'),
  X('卯', 'wuxing', ['金'], '见金以泄土气，难免灾', '見金以泄土氣難免災'),
  // 三月（辰）：土旺季月——见火阳气发舒；见木非疾则夭；水木同度贫薄；见金制木反成吉
  X('辰', 'wuxing', ['火'], '有火温燠，阳气发舒而生物茂', '有火溫燠則陽氣發舒而生物茂矣'),
  X('辰', 'combo', ['木', '水'], '水木同度，贫薄无聊', '水木同度貧薄無聊'),
  X('辰', 'wuxing', ['木'], '见木非疾则夭', '見木非疾則夭'),
  X('辰', 'wuxing', ['金'], '见金制木，反防成吉（运喜南方西方次之）', '見金制木反防成吉運喜南方西方次之'),
  // 四月（巳）：喜火助；逢木疾夭；见水为财；见金遇木则贵
  X('巳', 'wuxing', ['木'], '逢木则疾夭无疑', '逢木則疾夭無疑'),
  X('巳', 'wuxing', ['金'], '见金遇木则贵', '見金遇木則貴'),
  X('巳', 'wuxing', ['水'], '见水为财', '見水為財'),
  X('巳', 'wuxing', ['火'], '炎气未盛，终喜火以助之', '孟夏之土炎氣未盛終喜火以助之'),
  // 五六月（午/未）：见水滋养富贵文章；见木聪明特达；见火燥焦防焚；遇金无用（火盛金衰）
  X('午', 'wuxing', ['水'], '见水滋养万物，主富贵文章', '見水滋養萬物主富貴文章'),
  X('午', 'wuxing', ['木'], '见木疏通其性，多聪明特达', '見木疏通其性多聰明特達'),
  X('午', 'wuxing', ['金'], '遇金无用——火盛金衰不能制木', '遇金無用蓋火盛金衰不能制木'),
  X('午', 'wuxing', ['火'], '见火则燥而万物焦枯，防火焚风血之灾', '五六月之土見火則燥而萬物焦枯…火焚風血之災'),
  X('未', 'wuxing', ['水'], '阴雨湿养万物，见水为吉（长夏土旺）', '土旺長夏…陰雨則濕養萬物故見水為吉'),
  X('未', 'wuxing', ['火'], '亢旱则田畴坼，遇火为防', '亢旱則田疇坼故遇火為防'),
  // 七月（申）：喜水滋之；逢木为灾
  X('申', 'wuxing', ['水'], '喜水滋之，则万物实（得水济火之燥为妙）', '七月之土火氣未除土性尚燥喜水滋之則萬物實矣'),
  X('申', 'wuxing', ['木'], '逢木为灾（徐扬荆梁人无忌）', '逢木為災'),
  // 八九月（酉/戌）：见木不能克富贵而寿；见火文武名高；见水为财；见金泄气冷退
  X('酉', 'wuxing', ['金'], '见金泄气太甚，不免冷退怯弱之患', '見金洩氣太甚…不免有冷退怯弱之患'),
  X('酉', 'wuxing', ['木'], '见木则不能克，富贵而寿', '八九月之土見木則不能尅…富貴而壽'),
  X('酉', 'wuxing', ['火'], '见火助之，文武名高', '見火助之文武名高'),
  X('酉', 'wuxing', ['水'], '见水为财，富而无敌', '見水為財…富而無敵'),
  X('戌', 'wuxing', ['金'], '见金泄气太甚，冷退怯弱（戌月运喜火土之乡）', '見金洩氣太甚…戌月僅可運喜火土之鄉'),
  X('戌', 'wuxing', ['木'], '见木则不能克，富贵而寿', '見木則不能尅…富貴而壽'),
  X('戌', 'wuxing', ['火'], '见火助之，文武名高', '見火助之文武名高'),
  X('戌', 'wuxing', ['水'], '见水为财（水过盛者反主贫薄）', '見水為財…水過盛者反主貧薄'),
  // 十月（亥）：惟喜火温之；见木防；逢金滞；遇水孤寒
  X('亥', 'wuxing', ['火'], '惟喜火以温之，土脉阳和', '十月之土惟喜火以温之則土脈陽和'),
  X('亥', 'wuxing', ['木'], '见木则防', '見木則防'),
  X('亥', 'wuxing', ['金'], '逢金则滞', '逢金則滯'),
  X('亥', 'wuxing', ['水'], '遇水则主孤寒', '遇水則主孤寒'),
  // 子丑月：火日融和功名成就；见木最忌；见水疾夭；见金贫薄
  X('子', 'wuxing', ['木'], '见木最忌', '見木最忌'),
  X('子', 'wuxing', ['水'], '见水阴气愈甚，水寒地冻，轻者疾重者夭', '見水則陰氣愈甚水寒地凍輕者疾重者夭'),
  X('子', 'wuxing', ['金'], '见金亦主贫薄', '見金亦主貧薄'),
  X('子', 'wuxing', ['火'], '火日融和，功名成就', '子丑之月寒氣之極火日融和功名成就'),
  X('丑', 'wuxing', ['木'], '见木最忌', '見木最忌'),
  X('丑', 'wuxing', ['水'], '见水阴气愈甚，水寒地冻，轻者疾重者夭', '見水則陰氣愈甚水寒地凍輕者疾重者夭'),
  X('丑', 'wuxing', ['金'], '见金亦主贫薄', '見金亦主貧薄'),
  X('丑', 'wuxing', ['火'], '火日融和，功名成就（岁运南方最佳北方大忌）', '火日融和功名成就…歲運南方最佳北方大忌'),
];

/** 论金明文判据：庚辛日主按月支+他柱取语序首条命中 */
export const JIN_SHIDI_RULES: readonly ExRule[] = [
  // 正月（寅）：见木为财；火同躔重婚重嫁；见火遇土富贵非常；逢水孤寒懦弱
  X('寅', 'wuxing', ['水'], '逢水泄之，孤寒懦弱', '逢水泄之孤寒懦弱'),
  X('寅', 'combo', ['火', '土'], '见火遇土，富贵非常', '見火遇土富貴非常'),
  X('寅', 'wuxing', ['火'], '火若同躔，男女重婚重嫁', '火若同躔男女重婚重嫁'),
  X('寅', 'wuxing', ['木'], '见木为财（木神太旺仅足衣资）', '正月之金見木為財木神太旺僅足衣資'),
  // 二月（卯）：见土生生无穷富贵而寿；逢水泄气贫薄；见火囚金遇鬼贫夭；见木困滞官讼
  X('卯', 'wuxing', ['木'], '见木有困滞之灾——弱金制旺木如婴儿御强敌，防求荣反辱官讼争攘', '見木而有困滯之災…必有求榮反辱之虞官訟爭攘之事'),
  X('卯', 'wuxing', ['火'], '见火则囚金遇鬼，贫夭无疑', '見火則囚金遇鬼貧夭無疑'),
  X('卯', 'wuxing', ['水'], '逢水泄其元气，亦主贫薄', '逢水泄其元氣亦主貧薄無情'),
  X('卯', 'wuxing', ['土'], '见土则生生之意无穷，富贵而寿', '二三月之金見土則生生之意無窮主人富貴而壽'),
  // 三月（辰）：同二三月口径
  X('辰', 'wuxing', ['木'], '见木有困滞之灾（仁义相刑）', '見木而有困滯之災…謂其仁義相刑故也'),
  X('辰', 'wuxing', ['火'], '见火则囚金遇鬼，贫夭无疑', '見火則囚金遇鬼貧夭無疑'),
  X('辰', 'wuxing', ['水'], '逢水泄其元气，亦主贫薄', '逢水泄其元氣亦主貧薄無情'),
  X('辰', 'wuxing', ['土'], '见土则生生之意无穷，富贵而寿', '見土則生生之意無窮主人富貴而壽'),
  // 四月（巳）：夏金宜土；见火贫夭；见木为财；遇水孤寒
  X('巳', 'wuxing', ['水'], '遇水孤寒——弱金不能生水', '遇水孤寒蓋弱金不能生水故也'),
  X('巳', 'wuxing', ['木'], '见木为财', '見木為財'),
  X('巳', 'wuxing', ['火'], '见火则火炎金烁，贫夭居多', '見火則火炎金爍貧夭居多'),
  X('巳', 'combo', ['火', '土'], '与火土同行，富贵康宁', '若與火土同行則富貴康寧'),
  X('巳', 'wuxing', ['土'], '夏金俱宜见土——出将入相、金马玉堂之贵', '夏令之金俱宜見土主人有出將入相之權'),
  // 五六月（午/未）：同夏金口径
  X('午', 'wuxing', ['水'], '遇水孤寒——弱金不能生水', '遇水孤寒蓋弱金不能生水故也'),
  X('午', 'wuxing', ['木'], '见木为财', '見木為財'),
  X('午', 'wuxing', ['火'], '见火则火炎金烁，贫夭居多', '見火則火炎金爍貧夭居多雖富而夭'),
  X('午', 'combo', ['火', '土'], '与火土同行，富贵康宁', '若與火土同行則富貴康寧'),
  X('午', 'wuxing', ['土'], '夏金俱宜见土——出将入相之权', '夏令之金俱宜見土'),
  X('未', 'wuxing', ['水'], '遇水孤寒——弱金不能生水', '遇水孤寒蓋弱金不能生水故也'),
  X('未', 'wuxing', ['木'], '见木为财', '見木為財'),
  X('未', 'wuxing', ['火'], '见火则火炎金烁，贫夭居多', '見火則火炎金爍貧夭居多'),
  X('未', 'combo', ['火', '土'], '与火土同行，富贵康宁', '若與火土同行則富貴康寧'),
  X('未', 'wuxing', ['土'], '夏金俱宜见土——金马玉堂之贵', '夏令之金俱宜見土…金馬玉堂之貴'),
  // 七月（申）：仗火制威玉带金鱼；见水金白水清词林清贵；见木为财；逢土埋光
  X('申', 'wuxing', ['土'], '逢土隐彩埋光，虽有财而不发（秋金埋土反旺）', '逢土則隱彩埋光雖有財而不發…秋金埋土而反旺也'),
  X('申', 'wuxing', ['木'], '见木为财，富而且贵', '見木為財…富而且貴'),
  X('申', 'wuxing', ['水'], '见水泄其旺气，金白水清，多主词林清贵', '見水泄其旺氣金白水清多主詞林清貴'),
  X('申', 'wuxing', ['火'], '仗火以制其威，则有玉带金鱼之贵（顽金无火不能成器）', '仗火以制其威則有玉帶金魚之貴'),
  // 八月（酉）：同申月口径；九月（戌）：逢木克反骨肉参商
  X('酉', 'wuxing', ['土'], '逢土隐彩埋光，虽有财而不发', '逢土則隱彩埋光雖有財而不發'),
  X('酉', 'wuxing', ['木'], '见木为财，富而且贵', '見木為財…富而且貴'),
  X('酉', 'wuxing', ['水'], '见水泄其旺气，金白水清词林清贵', '見水泄其旺氣金白水清多主詞林清貴'),
  X('酉', 'wuxing', ['火'], '仗火以制其威，玉带金鱼之贵', '仗火以制其威則有玉帶金魚之貴'),
  X('戌', 'wuxing', ['木'], '逢木则克反，应骨肉参商', '逢木則尅反應骨肉參商'),
  X('戌', 'wuxing', ['水'], '见水济之（金气稍退之月）', '見水濟之'),
  X('戌', 'wuxing', ['火'], '遇火为奇（九月金气稍退，运喜东南西北忌之）', '九月生者金氣稍退遇火夜生為竒'),
  X('戌', 'wuxing', ['土'], '逢土亦晦', '逢土亦晦'),
  // 十月（亥）：初冬见火伤残；遇土衣禄丰足；见水寒贫；遇木为财主富
  X('亥', 'wuxing', ['水'], '见水则寒，贫贱疾夭', '見水則寒…賤貧疾夭'),
  X('亥', 'wuxing', ['木'], '遇木为财，主富享闲中之福', '遇木為財主富享閒中之福'),
  X('亥', 'wuxing', ['火'], '初冬之金见火则为伤残（干支无土者贫夭）', '初冬之金見火則為傷殘'),
  X('亥', 'wuxing', ['土'], '遇土则衣禄丰足', '遇土則衣祿豐足'),
  // 子丑月：亦喜火温之得火为贵；见水寒贫；遇木为财
  X('子', 'wuxing', ['水'], '见水则寒（水冷金寒），贫贱疾夭', '見水則寒'),
  X('子', 'wuxing', ['木'], '遇木为财主富（衰金不能制木者防之）', '遇木為財主富享閒中之福'),
  X('子', 'wuxing', ['土'], '有土无火者孤贫——寒土非生金之资', '有土无火者孤貧蓋寒土非生金之資也'),
  X('子', 'wuxing', ['火'], '得火融之夺其寒气，富贵非常', '冬月之金得火融之然後可以奪其寒氣則富貴非常矣'),
  X('丑', 'wuxing', ['水'], '见水则寒，贫贱疾夭', '見水則寒'),
  X('丑', 'wuxing', ['木'], '遇木为财主富', '遇木為財主富'),
  X('丑', 'wuxing', ['土'], '有土无火者孤贫（寒土非生金之资）', '有土无火者孤貧'),
  X('丑', 'wuxing', ['火'], '得火温之为贵（子丑月亦喜火以温之）', '子丑月生者亦喜火以溫之…得火為貴'),
];

/** 论水明文判据：壬癸日主按月支+他柱取语序首条命中 */
export const SHUI_SHIDI_RULES: readonly ExRule[] = [
  // 正月（寅）：见火富贵雍容；得金相助；逢木水冷木寒；遇土克水贫寒
  X('寅', 'wuxing', ['土'], '遇土克水，亦主贫寒', '遇土尅水亦主貧寒'),
  X('寅', 'wuxing', ['木'], '逢木无火，则水冷木寒未有生意', '逢木无火則水冷木寒未有生意'),
  X('寅', 'wuxing', ['金'], '得金相助（水有寒气之月）', '得金相助'),
  X('寅', 'wuxing', ['火'], '见火则冰融冻释，富贵雍容', '正月生者水有寒氣見火則氷融凍釋富貴雍容'),
  // 二三月（卯/辰）：见土堤防昼则富贵；见火水火相刑灾讼；遇金泛溢无情；见木施惠及人
  X('卯', 'wuxing', ['金'], '遇金生水泛溢无情', '遇金生水泛溢無情'),
  X('卯', 'wuxing', ['火'], '见火则水火相刑，灾讼不免', '見火則水火相刑災訟不免'),
  X('卯', 'wuxing', ['木'], '见木泄之，能施惠及人', '見木泄之能施惠及人'),
  X('卯', 'wuxing', ['土'], '见土则有堤防，昼则富贵', '二三月之水浩無邊際見土則有隄防晝則富貴'),
  X('辰', 'wuxing', ['金'], '遇金生水泛溢无情', '遇金生水泛溢無情'),
  X('辰', 'wuxing', ['火'], '见火则水火相刑，灾讼不免', '見火則水火相刑災訟不免'),
  X('辰', 'wuxing', ['木'], '见木泄之能施惠及人', '見木泄之能施惠及人'),
  X('辰', 'wuxing', ['土'], '见土有堤防（谷雨后土浑水浊者防痹惫之疾）', '見土則有隄防…生於穀雨後者或主滛邪痺憊之疾'),
  // 四月（巳）：得土止而不流福气深厚；不宜与火同行；逢水利就名成；金生反主孤克
  X('巳', 'wuxing', ['金'], '金若生之反主孤克——夏令金衰母弱不能生子', '金若生之反主孤尅蓋夏令金衰母弱不能生子'),
  X('巳', 'wuxing', ['火'], '不宜与火同行——火盛土燥而水涸', '但不宜與火同行蓋火盛則土燥而水涸'),
  X('巳', 'wuxing', ['水'], '逢水，利就名成', '逢水利就名成'),
  X('巳', 'wuxing', ['土'], '得土止而不流，福气深厚', '得土止而不流則福氣深厚'),
  // 五六月（午/未）：喜土同行富贵文章；见火涸水疾夭；见木富贵豪雄；逢金弱无力反孤克
  X('午', 'wuxing', ['金'], '逢金气弱无力生水，不可例以母曜论之，反主孤克', '逢金氣弱無力生水…反主孤尅'),
  X('午', 'wuxing', ['木'], '见木亦主富贵豪雄', '見木亦主富貴豪雄'),
  X('午', 'wuxing', ['火'], '见火则有涸水之嫌，轻者疾重者夭', '見火則有涸水之嫌輕者疾重者夭'),
  X('午', 'combo', ['水', '土'], '喜土同行、得水济之，主富贵文章', '五六月之水正能滋助萬物喜土同行…主富貴文章'),
  X('午', 'wuxing', ['土'], '喜土同行，生时值阴雨者主富贵文章', '喜土同行'),
  X('未', 'wuxing', ['金'], '逢金气弱无力生水，反主孤克', '逢金氣弱無力生水…反主孤尅'),
  X('未', 'wuxing', ['木'], '见木亦主富贵豪雄（兖青人泄其真气非佳）', '見木亦主富貴豪雄'),
  X('未', 'wuxing', ['火'], '见火则有涸水之嫌，轻者疾重者夭', '見火則有涸水之嫌輕者疾重者夭'),
  X('未', 'combo', ['水', '土'], '喜土同行、得水济之，主富贵文章', '喜土同行…得水濟之防中反吉'),
  X('未', 'wuxing', ['土'], '喜土同行，正能滋助万物', '五六月之水正能滋助萬物喜土同行'),
  // 七月（申）：不宜与火同行；金为母曜文章清贵；土来同处化祸为祥；木联行亦贵显
  X('申', 'wuxing', ['火'], '不宜与火同行（徐扬火多者贫夭无依）', '七月之水…不宜與火同行'),
  X('申', 'wuxing', ['木'], '木若联行，亦当贵显', '木若聮行亦當貴顯'),
  X('申', 'wuxing', ['土'], '土来同处，化祸为祥', '土來同處化禍為祥'),
  X('申', 'wuxing', ['金'], '金为母曜适当其时，子母相生文章清贵', '金為母曜適當其時子母相生文章清貴'),
  // 八九月（酉/戌）：遇令星福寿难量；金火同躔功名炬赫；见木疏泄先成后败；火同垣痰疾刑伤；见土金化难为福
  X('酉', 'combo', ['金', '火'], '金火同躔，则功名炬赫', '金火同躔則功名炬赫'),
  X('酉', 'wuxing', ['火'], '火若同垣，恩金失力，痰疾刑伤', '火若同垣恩金失力…未免痰疾刑傷'),
  X('酉', 'wuxing', ['木'], '见木终被疏泄，先成后败', '見木終被疏泄不免先成後敗'),
  X('酉', 'wuxing', ['土'], '见土虽防不防——秋令金最能化难为福', '見土雖防不防蓋秋令金最能化難為福'),
  X('酉', 'wuxing', ['金'], '遇令星则福寿难量', '八九月之水遇令星則福壽難量'),
  X('戌', 'combo', ['金', '火'], '金火同躔，则功名炬赫', '金火同躔則功名炬赫'),
  X('戌', 'wuxing', ['火'], '火若同垣，恩金失力，痰疾刑伤', '火若同垣恩金失力'),
  X('戌', 'wuxing', ['木'], '见木终被疏泄，先成后败', '見木終被疏泄不免先成後敗'),
  X('戌', 'wuxing', ['土'], '见土虽防不防（干支土多者困滞，运利西北）', '見土雖防不防…干支土多者亦困滯終身運利西北'),
  X('戌', 'wuxing', ['金'], '遇令星则福寿难量', '遇令星則福壽難量'),
  // 冬月（亥子丑）：俱喜火温之富贵无虞；见金子母相生；逢土金骨肉参商；遇木贫夭；木土同垣制煞反吉
  X('亥', 'wuxing', ['木'], '遇木水寒木冻，俱无生意，贫夭无疑', '遇木水寒木凍俱無生意貧夭無疑'),
  X('亥', 'combo', ['土', '金'], '逢土金，骨肉参商', '逢土金骨肉參商'),
  X('亥', 'wuxing', ['金'], '见金子母相生（水冷金寒者得火同行为吉）', '見金子母相生'),
  X('亥', 'wuxing', ['火'], '冬三月俱喜火以温之，则富贵无虞', '冬三月俱喜火以温之則富貴無虞矣'),
  X('子', 'wuxing', ['木'], '遇木水寒木冻，贫夭无疑', '遇木水寒木凍俱無生意貧夭無疑'),
  X('子', 'combo', ['土', '金'], '逢土金，骨肉参商', '逢土金骨肉參商'),
  X('子', 'wuxing', ['金'], '见金子母相生（水冷金寒者得火同行为吉）', '見金子母相生…得火同行為吉'),
  X('子', 'wuxing', ['火'], '冬三月俱喜火以温之，富贵无虞', '冬三月俱喜火以温之則富貴無虞矣'),
  X('丑', 'wuxing', ['木'], '遇木水寒木冻贫夭（木土同垣制煞反吉者贵显）', '遇木水寒木凍…木土同垣制煞反吉丑月生者貴顯'),
  X('丑', 'combo', ['木', '土'], '木土同垣制煞反吉，丑月贵显', '木土同垣制煞反吉丑月生者貴顯'),
  X('丑', 'combo', ['土', '金'], '逢土金骨肉参商', '逢土金骨肉參商'),
  X('丑', 'wuxing', ['金'], '见金子母相生', '見金子母相生'),
  X('丑', 'wuxing', ['火'], '冬三月俱喜火以温之，富贵无虞（运喜南方东方次之）', '冬三月俱喜火以温之…運喜南方東方次之'),
];

/**
 * 论土/金/水时地分野判定：日主五行匹配时按月支+他柱取语序首条命中。
 * 日主不匹配返回 null（诚实：各表只覆盖本五行日主）。
 */
export function assessTuShidi(pillars: PillarLite[], dayGan: string): ShidiHitEx | null {
  const wx = GAN_WX[dayGan];
  if (wx !== '土' || pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = TU_SHIDI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj));
  return rule ? { element: '土', yueZhi, verdict: rule.verdict, quote: rule.quote } : null;
}

export function assessJinShidi(pillars: PillarLite[], dayGan: string): ShidiHitEx | null {
  const wx = GAN_WX[dayGan];
  if (wx !== '金' || pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = JIN_SHIDI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj));
  return rule ? { element: '金', yueZhi, verdict: rule.verdict, quote: rule.quote } : null;
}

export function assessShuiShidi(pillars: PillarLite[], dayGan: string): ShidiHitEx | null {
  const wx = GAN_WX[dayGan];
  if (wx !== '水' || pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = SHUI_SHIDI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj));
  return rule ? { element: '水', yueZhi, verdict: rule.verdict, quote: rule.quote } : null;
}

// ═══════════════ B1807 论甲乙·十干四季用神（《三命通会》卷四「论甲乙」段 124373 起） ═══════════════

export interface SijiHit {
  stem: '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸';
  yueZhi: string;
  verdict: string;
  quote: string;
}

interface JiayiRule {
  yueZhi: string;
  test: (pillars: PillarLite[], dayGan: string) => boolean;
  verdict: string;
  quote: string;
}

/** 他柱（排除日柱）中五行出现次数（天干+地支主气） */
function countWuxing(target: string, pillars: PillarLite[]): number {
  return pillars
    .filter((_, i) => i !== 2)
    .reduce((n, p) => n + (GAN_WX[p.gan] === target ? 1 : 0) + (ZHI_WX[p.zhi] === target ? 1 : 0), 0);
}

const hasWx = (t: string, ps: PillarLite[]) => countWuxing(t, ps) > 0;

/**
 * 甲乙日主按月支+他柱取语序首条命中（正二月用金火/夏用金水火土比肩/
 * 秋印煞口径甲乙分论/冬印格煞印官印）。
 * 趋干/曲直类象、行运吉凶、命例引证不实装（诚实登记）。
 */
export const JIAYI_SIJI_RULES: readonly JiayiRule[] = [
  // 正二月（寅/卯）：其木专旺——遇金用金（不宜见火）；遇火用火（不宜见金水）；水土休死难为用
  { yueZhi: '寅', test: (ps) => hasWx('金', ps) && hasWx('火', ps), verdict: '用金不宜见火——金火相战难为用', quote: '用金不宜见火用火不宜見金水' },
  { yueZhi: '寅', test: (ps) => hasWx('金', ps), verdict: '遇金用金，是木要成材（用金尚宜水印）', quote: '甲乙生正二月其木专旺遇金用金是木要成材定見金也' },
  { yueZhi: '寅', test: (ps) => hasWx('火', ps), verdict: '遇火用火，木火通明之象（用火不宜见金水）', quote: '遇火用火是木火通明之象也' },
  { yueZhi: '寅', test: () => true, verdict: '水土休死难为用神（趋干曲直类象格另论）', quote: '水土此二月休死難為用神' },
  { yueZhi: '卯', test: (ps) => hasWx('金', ps) && hasWx('火', ps), verdict: '用金不宜见火——金火相战难为用', quote: '用金不宜见火用火不宜見金水' },
  { yueZhi: '卯', test: (ps) => hasWx('金', ps), verdict: '遇金用金，是木要成材', quote: '遇金用金是木要成材定見金也' },
  { yueZhi: '卯', test: (ps) => hasWx('火', ps), verdict: '遇火用火，木火通明之象', quote: '遇火用火是木火通明之象也' },
  { yueZhi: '卯', test: () => true, verdict: '水土休死难为用神（曲直类象格另论）', quote: '水土此二月休死難為用神' },
  // 夏（巳/午）：食伤与财为用——有庚壬金水则用金水；无则用比肩火土
  { yueZhi: '巳', test: (ps) => hasWx('金', ps) || hasWx('水', ps), verdict: '夏木用金水（庚壬有根），不宜再见火土', quote: '甲乙夏生乃食傷與財為用…甲乙二日在夏宜用比肩用火土不宜見金水用金水不宜見火土' },
  { yueZhi: '巳', test: () => true, verdict: '夏木宜用比肩火土（行东大发）', quote: '柱有比肩行東大發' },
  { yueZhi: '午', test: (ps) => hasWx('金', ps) || hasWx('水', ps), verdict: '夏木用金水，不宜再见火土', quote: '用金水不宜見火土' },
  { yueZhi: '午', test: () => true, verdict: '夏木宜用比肩火土', quote: '甲乙二日在夏宜用比肩用火土' },
  // 未月：土神连金用，不透伤官贵可知
  { yueZhi: '未', test: () => true, verdict: '未月土神连金用（不透伤官贵可知）', quote: '土神未月連金用不透傷官貴可知' },
  // 秋（申/酉/戌）：甲不宜金多见印则吉；乙不忌金多得印则贵
  { yueZhi: '申', test: (ps, dg) => dg === '甲' && hasWx('水', ps), verdict: '甲木秋生不宜金多，见印则吉', quote: '甲木秋生不宜金多見印則吉' },
  { yueZhi: '申', test: (ps, dg) => dg === '甲', verdict: '甲秋金多重（官煞重叠），须印化方吉', quote: '甲木春生官煞多要印助之則吉（甲秋同印论）' },
  { yueZhi: '申', test: (ps, dg) => dg === '乙' && hasWx('水', ps), verdict: '乙不忌金多，多得印则贵', quote: '乙不忌金多得印則貴' },
  { yueZhi: '申', test: (_ps, dg) => dg === '乙', verdict: '乙多金贵（无印须行印地）', quote: '甲乙秋生兩様言乙多金貴甲單尊' },
  { yueZhi: '酉', test: (ps, dg) => dg === '甲' && hasWx('水', ps), verdict: '甲生八月正官得时，柱有壬癸子辰水行南亦吉', quote: '柱有壬癸子辰之水雖有火行南亦吉' },
  { yueZhi: '酉', test: (_ps, dg) => dg === '甲', verdict: '甲生八月禄当时，最怕卯丁来破之', quote: '甲生八月禄當時最怕卯丁來破之' },
  { yueZhi: '酉', test: (_ps, dg) => dg === '乙', verdict: '乙日秋官最强，喜逢辛煞反荣昌（防水火）', quote: '乙日秋生官最強喜逢辛煞反榮昌' },
  { yueZhi: '戌', test: (ps, dg) => dg === '甲' && (hasWx('金', ps) && hasWx('火', ps)), verdict: '甲生九月得一金一火入格无破，皆为吉论', quote: '或得一金一火入格無破皆為吉論' },
  { yueZhi: '戌', test: (ps) => hasWx('木', ps), verdict: '甲生九月宜比肩及亥卯未佐之', quote: '甲生九月宜比肩及亥卯未佐之' },
  { yueZhi: '戌', test: (_ps, dg) => dg === '乙', verdict: '乙日戌月中原有戊辛丁，须见壬癸亥子之印方妙', quote: '乙日九月戌中原有戊辛丁…須見壬癸亥子之印方妙' },
  // 冬（亥/子/丑）：本印——柱多金拟煞印官印格上命；见火土食伤两旺行东南发达；水太盛不作吉
  { yueZhi: '亥', test: (ps) => countWuxing('金', ps) >= 2, verdict: '柱多申酉庚辛，拟煞印官印格，作上命论', quote: '柱多申酉庚辛巳丑乃擬煞印官印格作上命論' },
  { yueZhi: '亥', test: (ps) => hasWx('火', ps) || hasWx('土', ps), verdict: '得丙丁戊己食伤两旺，行东南运发达', quote: '如得丙丁戊己食傷兩旺行東南運發達' },
  { yueZhi: '亥', test: (ps) => countWuxing('水', ps) >= 2, verdict: '水太盛亦不作吉', quote: '用申酉官煞若水太盛亦不作吉' },
  { yueZhi: '亥', test: () => true, verdict: '甲乙冬生木本枯，本印持美（无金火土则不足）', quote: '甲乙冬生本印無金火土則不足持印之美' },
  { yueZhi: '子', test: (ps) => countWuxing('金', ps) >= 2, verdict: '柱多申酉庚辛，拟煞印官印格，作上命论', quote: '柱多申酉庚辛巳丑乃擬煞印官印格作上命論' },
  { yueZhi: '子', test: (ps) => hasWx('火', ps) || hasWx('土', ps), verdict: '得丙丁戊己食伤两旺，行东南运发达', quote: '如得丙丁戊己食傷兩旺行東南運發達' },
  { yueZhi: '子', test: (ps) => countWuxing('水', ps) >= 2, verdict: '水太盛亦不作吉', quote: '若水太盛亦不作吉當細詳之' },
  { yueZhi: '子', test: () => true, verdict: '甲乙冬生木本枯，本印持美', quote: '甲乙冬生木本枯若逢金土反宜乎' },
  { yueZhi: '丑', test: (ps) => countWuxing('金', ps) >= 2, verdict: '柱多申酉庚辛巳丑，拟煞印官印格，作上命论', quote: '柱多申酉庚辛巳丑乃擬煞印官印格作上命論' },
  { yueZhi: '丑', test: (ps) => hasWx('火', ps) || hasWx('土', ps), verdict: '得丙丁戊己食伤两旺，行东南运发达', quote: '如得丙丁戊己食傷兩旺行東南運發達' },
  { yueZhi: '丑', test: () => true, verdict: '甲乙冬生木本枯，本印持美', quote: '甲乙冬生木本枯' },
];

/** 论甲乙四季用神判定：甲/乙日主按月支取语序首条命中 */
export function assessJiaYiSiji(pillars: PillarLite[], dayGan: string): SijiHit | null {
  if (dayGan !== '甲' && dayGan !== '乙') return null;
  if (pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = JIAYI_SIJI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj, dayGan));
  return rule ? { stem: dayGan, yueZhi, verdict: rule.verdict, quote: rule.quote } : null;
}

// ===================================================================
// B1809（三百六十三）论丙丁·十干四季用神明文判据
// 语料：《三命通会》卷四「论丙丁」（sanming_tonghui.txt 128401~131164）。
// 口径同 B1807：丙/丁日主按月支+他柱取语序首条命中（排除日柱+排除月支主气；月干计入）。
// 不实装（诚实登记）：炎上倒冲/飞晶拱禄类象格细节、行运吉凶（verdict 中括注）、
// 命例引证、丙申日壬辰时/丁巳己巳日刑全等日时特殊格。
// ===================================================================

interface BingdingRule {
  yueZhi: string;
  test: (pillars: PillarLite[], dayGan: string) => boolean;
  verdict: string;
  quote: string;
}

export const BINGDING_SIJI_RULES: readonly BingdingRule[] = [
  // 春（寅/卯）：木印当令——丁壬合化最宜；水多印浮不吉；不忌浮金
  { yueZhi: '寅', test: (ps, dg) => dg === '丁' && seesAnyGanZhi(['壬'], ps), verdict: '丁壬合化，正印当春最宜', quote: '丙丁春月以木為印綬水為官煞丁壬合化最宜' },
  { yueZhi: '寅', test: (ps) => countWuxing('水', ps) >= 2, verdict: '水多印浮不吉（怕水多不能生火，徒有印名）', quote: '怕水多不能生火徒有印名' },
  { yueZhi: '寅', test: () => true, verdict: '木印当令，不忌干头虚金，行南俱吉', quote: '不忌干頭虛金行南俱吉' },
  { yueZhi: '卯', test: (ps, dg) => dg === '丁' && seesAnyGanZhi(['壬'], ps), verdict: '丁壬合化，正印当春最宜', quote: '丁壬合化最宜' },
  { yueZhi: '卯', test: (ps) => countWuxing('水', ps) >= 2, verdict: '水多印浮不吉（徒有印名）', quote: '怕水多不能生火徒有印名' },
  { yueZhi: '卯', test: () => true, verdict: '木印当令，不忌干头虚金', quote: '不忌干頭虛金行南俱吉' },
  // 夏（巳/午）：金水相逢浑有赖；无则戊己为用；午月丁日元自旺只支土为用
  { yueZhi: '巳', test: (ps) => hasWx('金', ps) || hasWx('水', ps), verdict: '夏月金水相逢，浑有赖以富贵论（不宜再见火土混杂）', quote: '丙丁夏生…或見一壬亥癸及申子辰全運行西方以富貴論' },
  { yueZhi: '巳', test: (ps) => hasWx('土', ps), verdict: '戊己为用，枭煞相征行西亦发', quote: '有戊巳為用梟煞相征行西亦發' },
  { yueZhi: '巳', test: () => true, verdict: '无格局无用神主不吉（多辟谷休粮之辈）', quote: '如非格局又無用神及有用破壞皆主不吉多辟穀休糧之軰也' },
  { yueZhi: '午', test: (_ps, dg) => dg === '丁', verdict: '丁生五月日元自旺，只支土为用（金水不成飞晶拱禄）', quote: '丁生五月日元自旺若遇金水不成飛晶拱祿戊巳不透只支土為用' },
  { yueZhi: '午', test: (ps, dg) => dg === '丙' && (hasWx('金', ps) || hasWx('水', ps)), verdict: '丙午月金水为用（炎上倒冲不成格则取金水）', quote: '丙有炎上倒衝類象等格…不成前格或見一壬亥癸及申子辰全' },
  { yueZhi: '午', test: () => true, verdict: '戊己为用（丙夏无金水取土）', quote: '有戊巳為用' },
  // 季月（辰/未）：伤官从土——得寅午戌时俱入格；土透亦吉不忌官星
  { yueZhi: '辰', test: (ps) => ['寅', '午', '戌'].includes(ps[3]?.zhi || ''), verdict: '伤官从土，得寅午戌时俱入格', quote: '丙生季月內有戊巳或透或不透不透從土…得寅午戌時俱入格' },
  { yueZhi: '辰', test: (ps) => hasWx('土', ps), verdict: '土透亦吉，不忌官星', quote: '土透亦吉不忌官星' },
  { yueZhi: '辰', test: (ps) => hasWx('木', ps) || ps[3]?.zhi === '卯', verdict: '无土无寅午戌时——不宜卯未随乙反伤正用', quote: '不宜卯未隨乙而反傷正用' },
  { yueZhi: '未', test: (ps) => ['寅', '午', '戌'].includes(ps[3]?.zhi || ''), verdict: '伤官从土，得寅午戌时俱入格', quote: '丙生季月…得寅午戌時俱入格' },
  { yueZhi: '未', test: (ps) => hasWx('土', ps), verdict: '土透亦吉，不忌官星', quote: '土透亦吉不忌官星' },
  { yueZhi: '未', test: (ps) => hasWx('木', ps) || ps[3]?.zhi === '卯', verdict: '无土无寅午戌时——不宜卯未随乙反伤正用', quote: '不宜卯未隨乙而反傷正用' },
  // 秋（申/酉/戌）：金得时令总为财——申月煞官透宜戊己食制；酉月丙死财多秀而不实/丁弃命就财
  { yueZhi: '申', test: (ps) => hasWx('土', ps), verdict: '煞官透宜见戊己食神制煞（为寿星，行官贵发达）', quote: '丙生七月遇煞地或透煞官宜見戊己為壽星再行官貴發達' },
  { yueZhi: '申', test: (_ps, dg) => dg === '丁', verdict: '丁七月官煞财重（行南方则吉，不用木印）', quote: '丁生七月遇官煞及財重宜行南則吉不用木印' },
  { yueZhi: '申', test: () => true, verdict: '秋金得时总为财（金得时令俱作财论）', quote: '丙丁秋生金得時令俱作財論' },
  { yueZhi: '酉', test: (_ps, dg) => dg === '丙', verdict: '八月丙死，财多秀而不实', quote: '八月丙死若財多則秀而不實' },
  { yueZhi: '酉', test: (_ps, dg) => dg === '丁', verdict: '弃命就财，忌官星比肩', quote: '八月棄命就財宜財格…不利官星比肩' },
  { yueZhi: '戌', test: (ps) => hasWx('金', ps) && !hasWx('木', ps) && !hasWx('水', ps), verdict: '九月用庚辛为用（四柱不宜见官煞）', quote: '若遇庚辛為用四柱不宜見官煞' },
  { yueZhi: '戌', test: (ps) => hasWx('木', ps) || hasWx('水', ps), verdict: '甲乙壬癸破用（用戊己不宜见甲乙壬癸）', quote: '戊己為用不宜見甲乙壬癸' },
  { yueZhi: '戌', test: () => true, verdict: '九月近冬，时一贵不多', quote: '九月近冬時一貴不多' },
  // 冬（亥/子/丑）：官煞当时——水多从化作上命；子月丙无壬亥申以财官论；丑月戊己为用怕木坏
  { yueZhi: '亥', test: (ps, dg) => dg === '丁' && ps[3]?.zhi === '寅', verdict: '亥月寅时丁壬正化格，富贵', quote: '丁生亥月遇寅時成正化格富貴' },
  { yueZhi: '亥', test: (ps) => countWuxing('水', ps) >= 2, verdict: '官煞当时从化作上命（柱有辛则化、有戊己则制）', quote: '丙丁冬月水當時官煞旺若從化作上命' },
  { yueZhi: '亥', test: () => true, verdict: '官煞当时嫌日旺（无生清用便为恩）', quote: '官煞當時嫌日旺無生清用便為恩' },
  { yueZhi: '子', test: (ps) => countWuxing('水', ps) >= 2, verdict: '水旺从杀/煞旺，须防休囚（从化作上命）', quote: '若從化作上命防' },
  { yueZhi: '子', test: (ps, dg) => dg === '丙' && !seesAnyGanZhi(['壬', '亥', '申'], ps), verdict: '丙生子月以财官论（柱无壬亥及坐申）', quote: '丙生子月財官柱無壬亥及坐申皆以財官論' },
  { yueZhi: '子', test: () => true, verdict: '官煞当时，怕刑冲破坏及分官', quote: '怕刑衝破壞及分官' },
  { yueZhi: '丑', test: (ps) => hasWx('土', ps), verdict: '戊己为用宜身旺（怕木坏之）', quote: '丙生丑月有戊己為用宜身旺怕木壞之' },
  { yueZhi: '丑', test: (ps) => hasWx('木', ps), verdict: '木坏用主防（身弱则防）', quote: '宜身旺怕木壞之' },
  { yueZhi: '丑', test: (ps) => hasWx('金', ps), verdict: '丑为财库，透辛庚不宜见官煞', quote: '丑為財庫如透辛庚不宜見官煞' },
  { yueZhi: '丑', test: () => true, verdict: '财库须日主健旺则吉', quote: '要日主健旺則吉破用主弱則防' },
];

/** 论丙丁四季用神判定：丙/丁日主按月支取语序首条命中 */
export function assessBingDingSiji(pillars: PillarLite[], dayGan: string): SijiHit | null {
  if (dayGan !== '丙' && dayGan !== '丁') return null;
  if (pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = BINGDING_SIJI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj, dayGan));
  return rule ? { stem: dayGan, yueZhi, verdict: rule.verdict, quote: rule.quote } : null;
}

// ===================================================================
// B1811（三百六十五）论戊己·十干四季用神明文判据
// 语料：《三命通会》卷四「论戊巳」（sanming_tonghui.txt 131164~134477，3313 字）。
// 口径同 B1807/B1809：戊/己日主按月支+他柱取语序首条命中（排除日柱+排除月支主气；月干计入）。
// 不实装（诚实登记）：勾陈得位日柱组合格（戊寅/己卯/己未/己亥日+亥卯未寅月）、
// 拱禄拱贵格、化印格、巳日四月庚辛酉丑申全等日时全条件格、行运吉凶（verdict 括注除外）、
// 命例引证（己丑甲戌己丑甲子二品武职等）。
// ===================================================================

interface WujiRule {
  yueZhi: string;
  test: (pillars: PillarLite[], dayGan: string) => boolean;
  verdict: string;
  quote: string;
}

export const WUJI_SIJI_RULES: readonly WujiRule[] = [
  // 春（寅/卯）：官煞当令——戊透煞以煞论得水吉；己官再透丙火官印两吉
  { yueZhi: '寅', test: (ps, dg) => dg === '戊' && hasWx('木', ps) && hasWx('水', ps), verdict: '透官煞只以煞论，柱得水行南则吉', quote: '戊生正月透官煞只以煞論柱得水行南則吉' },
  { yueZhi: '寅', test: (ps, dg) => dg === '己' && seesAnyGanZhi(['丙'], ps), verdict: '官再透丙火，官印两行俱吉', quote: '已生正月乃官再透丙火官印兩行俱吉' },
  { yueZhi: '寅', test: () => true, verdict: '戊巳当春官煞强，火金相见主荣昌', quote: '戊巳當春官煞強火金相見主榮昌' },
  { yueZhi: '卯', test: (ps, dg) => dg === '戊' && hasWx('木', ps) && hasWx('水', ps) && !hasWx('火', ps), verdict: '二月煞宜透出，有财无印顺行功名', quote: '生二月是煞最宜透出官煞為美有財無印順行功名' },
  { yueZhi: '卯', test: (ps, dg) => dg === '戊' && hasWx('木', ps), verdict: '官煞为美（印多则财遇印多，防燥土行午灾咎）', quote: '若財遇印多行午地引領原火火土燥水不能制盜木之氣羊刃無情' },
  { yueZhi: '卯', test: () => true, verdict: '木煞当令，大抵宜行木火忌行金水', quote: '大抵宜行木火忌行金水' },
  // 季春（辰）：戊遇壬癸申子无煞劫行金水发福；己最宜财官全乎一格
  { yueZhi: '辰', test: (ps, dg) => dg === '戊' && hasWx('水', ps) && !hasWx('木', ps) && !hasWx('土', ps), verdict: '遇壬癸申子、柱无煞劫，行金水方发福', quote: '戊生三月遇有壬癸申子柱無煞刼行金水方發福' },
  { yueZhi: '辰', test: (ps, dg) => dg === '戊' && hasWx('水', ps), verdict: '遇劫财便发，亦克妻损子反覆（诚实括注）', quote: '如遇刼財便發亦尅妻損子反覆' },
  { yueZhi: '辰', test: (ps, dg) => dg === '戊' && ps[3]?.zhi === '寅', verdict: '见甲寅时是一格，可云富贵（却忌壬癸喜见庚金）', quote: '見甲寅時是一格可云富貴卻忌壬癸喜見庚金' },
  { yueZhi: '辰', test: (ps, dg) => dg === '己' && hasWx('水', ps) && hasWx('木', ps), verdict: '最宜财官全乎一格，俱拟富贵', quote: '巳生三月最宜財官全乎一格或是傷官生財及丑亥俱擬富貴' },
  { yueZhi: '辰', test: (ps, dg) => dg === '己' && hasWx('金', ps) && !hasWx('火', ps) && !hasWx('木', ps), verdict: '遇庚辛巳酉丑金不见火木，行金水方皆利禄', quote: '若遇庚辛巳酉丑金不見火木行金水方皆利祿' },
  // 夏（巳/午/未）：当垣土过宜防水，俱要金水作用
  { yueZhi: '巳', test: (ps) => hasWx('金', ps) || hasWx('水', ps), verdict: '夏生当垣，俱要金水作用', quote: '戊巳夏生當垣印又生扶土過宜防水滋澤其間俱要金水作用' },
  { yueZhi: '巳', test: () => true, verdict: '土过宜防水滋泽（用印怕财，行财乡不吉）', quote: '土過宜防水滋澤若用印怕財行財鄉不吉' },
  { yueZhi: '午', test: (ps) => hasWx('金', ps) || hasWx('水', ps), verdict: '午月金气可用，俱要金水作用', quote: '五月生遇木行東方可言名利用金絶木宜水' },
  { yueZhi: '午', test: () => true, verdict: '火地燥土，土过宜防水（防羊刃灾咎）', quote: '火土燥水不能制盜木之氣羊刃無情雖得富貴未免災咎' },
  { yueZhi: '未', test: (ps) => hasWx('木', ps), verdict: '六月木库用甲乙须透天干（甲寅时功名）', quote: '六月木庫用甲乙須透天干甲寅時功名餘甲則否' },
  { yueZhi: '未', test: (ps) => hasWx('金', ps) || hasWx('水', ps), verdict: '五六月金气轻伏，近秋作六月推遇金多顺行可言用', quote: '五六月金氣輕伏無可言用須多方取如六月用在七月近秋作六月推者遇金多順行亦可言用' },
  { yueZhi: '未', test: () => true, verdict: '土过宜防水，俱宜防水不为坏印', quote: '遇乙亦不宜混煞清者取貴濁者不利俱宜防水不為壞印' },
  // 秋（申/酉/戌）：本用金水——遇火害用、遇木害身；身旺金水两行功名
  { yueZhi: '申', test: (ps) => hasWx('金', ps) && hasWx('水', ps) && !hasWx('火', ps) && !hasWx('木', ps), verdict: '遇庚辛壬癸身旺，金水两行功名', quote: '如此日生遇庚辛壬癸身旺兩行功名人也' },
  { yueZhi: '申', test: (ps) => (hasWx('金', ps) || hasWx('水', ps)) && (hasWx('火', ps) || hasWx('木', ps)), verdict: '用金水而遇火害用、遇木害身（破用括注）', quote: '戊巳秋生本用金水遇火則害用遇木則害身' },
  { yueZhi: '申', test: () => true, verdict: '秋生本用金水（无金水则泄气少力）', quote: '戊巳秋生本泄氣少宜壬癸怕多逢' },
  { yueZhi: '酉', test: (ps) => ['丑', '亥'].includes(ps[3]?.zhi || '') && hasWx('木', ps), verdict: '八月遇丑亥时叠见乙多，皆富贵', quote: '生八月遇丑亥時疊見乙多皆富貴' },
  { yueZhi: '酉', test: (ps) => hasWx('金', ps) && hasWx('水', ps) && !hasWx('火', ps) && !hasWx('木', ps), verdict: '金水两清，身旺两行功名', quote: '遇庚辛壬癸身旺兩行功名人也' },
  { yueZhi: '酉', test: (ps) => (hasWx('金', ps) || hasWx('水', ps)) && (hasWx('火', ps) || hasWx('木', ps)), verdict: '用金水遇火害用遇木害身（破用括注）', quote: '遇火則害用遇木則害身' },
  { yueZhi: '酉', test: () => true, verdict: '八月金旺本用金水', quote: '戊巳秋生本用金水' },
  { yueZhi: '戌', test: (ps, dg) => dg === '戊' && ps[3]?.gan === '庚' && ps[3]?.zhi === '申', verdict: '庚申时近冬，无玷破及火木亦福', quote: '如庚申時近冬無玷破及火木亦福亦有化印格之擬' },
  { yueZhi: '戌', test: (ps, dg) => dg === '戊' && ps[3]?.zhi === '寅', verdict: '生九月遇甲寅时则是一格，宜临冬首', quote: '若生九月遇甲寅時則是一格宜臨冬首' },
  { yueZhi: '戌', test: (ps) => (hasWx('金', ps) || hasWx('水', ps)) && !hasWx('火', ps) && !hasWx('木', ps), verdict: '金水两清为用，行金水方发福', quote: '戊巳秋生本用金水' },
  { yueZhi: '戌', test: () => true, verdict: '九月金水为用（遇火害用遇木害身）', quote: '遇火則害用遇木則害身' },
  // 冬（亥/子/丑）：遇化是一格；戊庚申时无火木主大富贵；弃命就财
  { yueZhi: '亥', test: (ps, dg) => dg === '戊' && ps[3]?.gan === '庚' && ps[3]?.zhi === '申' && !hasWx('火', ps) && !hasWx('木', ps), verdict: '戊日庚申时无火木，遇申子辰主大富贵', quote: '戊日庚申時無火木遇申子辰無火木主大富貴' },
  { yueZhi: '亥', test: (ps, dg) => dg === '戊' && ps[3]?.zhi === '寅', verdict: '遇甲寅时作煞论，可许功名', quote: '若遇甲寅時作煞論可許功名' },
  { yueZhi: '亥', test: (ps, dg) => dg === '戊' && countWuxing('水', ps) >= 2, verdict: '冬生遇化则是一格，不忌官星更怕枭煞', quote: '戊巳冬生遇化則是一格不忌官星更怕梟煞' },
  { yueZhi: '亥', test: (ps) => hasWx('金', ps) || hasWx('水', ps), verdict: '水金得局，贵比班超富季伦', quote: '戊巳冬生財利濵柱中金水喜相親水金得局空梟煞貴比班超富季倫' },
  { yueZhi: '亥', test: () => true, verdict: '冬生财利滨（金水为相亲之用）', quote: '戊巳冬生財利濵柱中金水喜相親' },
  { yueZhi: '子', test: (ps, dg) => dg === '戊' && countWuxing('水', ps) >= 2, verdict: '合得水局弃命就财（无煞破皆富贵）', quote: '如戊日合得水局棄命就財合祿化火四格無煞破皆富貴' },
  { yueZhi: '子', test: (ps, dg) => dg === '己' && ['子', '戌', '丑', '亥'].includes(ps[3]?.zhi || ''), verdict: '巳日遇子戌丑亥时又一用（见卯未忌透金水）', quote: '巳日遇子戌丑亥時又一用見卯未忌透金水' },
  { yueZhi: '子', test: (ps) => hasWx('金', ps) || hasWx('水', ps), verdict: '水金得局喜相亲', quote: '柱中金水喜相親水金得局空梟煞' },
  { yueZhi: '丑', test: (ps, dg) => dg === '己' && hasWx('金', ps), verdict: '己日丑月透金，伤官及用财二格行金水吉', quote: '己日丑月透金傷官及用財二格行金水申酉巳辰方吉' },
  { yueZhi: '丑', test: (ps) => hasWx('金', ps) || hasWx('水', ps), verdict: '金水喜相亲', quote: '柱中金水喜相親' },
  { yueZhi: '丑', test: () => true, verdict: '冬生宜金水（遇化格不忌官星怕枭煞）', quote: '戊巳冬生遇化則是一格不忌官星更怕梟煞' },
];

/** 论戊己四季用神判定：戊/己日主按月支取语序首条命中 */
export function assessWuJiSiji(pillars: PillarLite[], dayGan: string): SijiHit | null {
  if (dayGan !== '戊' && dayGan !== '己') return null;
  if (pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = WUJI_SIJI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj, dayGan));
  return rule ? { stem: dayGan, yueZhi, verdict: rule.verdict, quote: rule.quote } : null;
}

// ===================================================================
// B1813（三百六十七）论庚辛·十干四季用神明文判据
// 语料：《三命通会》卷四「论庚辛」（sanming_tonghui.txt 134477~137473，约 2996 字）。
// 口径同 B1807/B1809/B1811：庚/辛日主按月支+他柱取语序首条命中（排除日柱+排除月支主气；月干计入）。
// 不实装（诚实登记）：井栏叉格（庚子日水局全）、夹丘飞禄细目、辛未辛卯坐财日柱
// 组合格细目、庚辰日连庚辰时/月大格、行运吉凶（verdict 括注除外）、命例引证
// （己丑庚午庚午丁丑巨富、辛丑庚寅庚子丙戌颠困等）。
// ===================================================================

interface GengxinRule {
  yueZhi: string;
  test: (pillars: PillarLite[], dayGan: string) => boolean;
  verdict: string;
  quote: string;
}

const isGengSha = (ps: PillarLite[]) => seesAnyGanZhi(['壬', '亥', '癸'], ps) || seesAnyGanZhi(['子'], ps);
const isXinGuan = (ps: PillarLite[]) => seesAnyGanZhi(['丙'], ps);
const isYinWuXuShi = (ps: PillarLite[]) => ['寅', '午', '戌'].includes(ps[3]?.zhi || '');

const countGan = (g: string, ps: PillarLite[]) => ps.filter(p => p.gan === g).length;

export const GENGXIN_SIJI_RULES: readonly GengxinRule[] = [
  // 春（寅/卯）：正二月本财——官煞只宜独见不宜混杂，要身强用吉
  { yueZhi: '寅', test: (ps, dg) => dg === '庚' && isGengSha(ps) && !hasWx('土', ps), verdict: '财旺煞生透煞只宜煞（无戊己并见、日主旺行吉地可言功名；身轻财多怕刼及水局盗气火局销镕）', quote: '庚生正月财旺煞生透煞只宜煞不宜再见官星' },
  { yueZhi: '寅', test: (ps, dg) => dg === '辛' && isYinWuXuShi(ps), verdict: '辛生正月寅午戌时成一妙也', quote: '若寅午戌時成一妙也' },
  { yueZhi: '寅', test: (ps) => ps.some(p => p.gan === '乙'), verdict: '乙庚合化另是一论（大怕身轻财多身弱）', quote: '若庚生春遇乙乙庚合化另是一論' },
  { yueZhi: '寅', test: () => true, verdict: '正二月本财，官煞只宜独见不宜混杂，要身强用吉', quote: '庚辛生正二月本财遇官煞只宜獨見不宜混雜要身強用吉為貴' },
  { yueZhi: '卯', test: (ps, dg) => dg === '辛' && isYinWuXuShi(ps), verdict: '辛生二月寅午戌时成一妙也', quote: '若寅午戌時成一妙也' },
  { yueZhi: '卯', test: (ps) => countWuxing('水', ps) >= 2, verdict: '水多本是财生煞，见水屏火不生皆不为贵（太泄困乏）', quote: '若水多原本是財生煞見水屏火不生皆不為貴' },
  { yueZhi: '卯', test: () => true, verdict: '二月本财，官煞宜独见，身强用吉乃康哉', quote: '庚辛春月正逢財最忌干頭比刼來官煞要分嫌混雜身強用吉乃康哉' },
  // 夏（巳/午/未）：两干不一——庚煞要水制、辛官忌壬亥
  { yueZhi: '巳', test: (ps, dg) => dg === '庚' && isGengSha(ps), verdict: '庚生四月本煞，得壬亥癸水制之，格局清者贵次者富', quote: '庚生四月本煞…得壬亥癸水制之無官混格局清者貴次者富' },
  { yueZhi: '巳', test: (ps, dg) => dg === '辛' && isXinGuan(ps), verdict: '辛生四月正官格遇丙合官作贵论；用官忌壬亥，见攻冲必祸', quote: '辛生四月乃正官格遇丙合官…作貴論行西北得時用官忌壬亥再行見攻冲必禍' },
  { yueZhi: '巳', test: (ps, dg) => dg === '辛' && ['巳', '午', '未'].includes(ps[3]?.zhi || ''), verdict: '辛日用煞不忌，得巳午未时为妙', quote: '用煞不忌得巳午未時為妙歲運同' },
  { yueZhi: '巳', test: () => true, verdict: '庚辛夏月两分评：庚遇亥壬煞喜制、辛逢丙合利名成', quote: '庚辛夏月兩分評遇煞逢官各有情庚遇亥壬煞喜制辛逢丙合利名成' },
  { yueZhi: '午', test: (ps, dg) => dg === '庚' && isGengSha(ps), verdict: '五月午多见巳亦煞，皆要亥子壬癸制伏、戊己佐助，皆拟富贵', quote: '五月午多見巳亦煞皆要亥子壬癸制伏戊巳佐助皆擬富貴' },
  { yueZhi: '午', test: (ps) => ps[3]?.gan === '丁' && ps[3]?.zhi === '巳', verdict: '庚午日生五月透丁巳时，官印俱明发达利名', quote: '庚午日生五月透丁巳官印俱明發達利名' },
  { yueZhi: '午', test: (ps) => countWuxing('火', ps) >= 3, verdict: '午多火旺从煞格宜水制之', quote: '如遇丙煞不利若從煞格宜水制之' },
  { yueZhi: '午', test: () => true, verdict: '庚辛夏月遇煞逢官各有情（无水制则患难困乏）', quote: '混壞減論無制平平' },
  { yueZhi: '未', test: (ps, dg) => dg === '辛' && ['巳', '午', '未'].includes(ps[3]?.zhi || ''), verdict: '辛六月宜火木，得巳午未时堪甲第魁选', quote: '如辛未辛卯辛巳等日遇巳午未時行入財官方堪甲第魁選' },
  { yueZhi: '未', test: (ps, dg) => dg === '庚' && isGengSha(ps), verdict: '六月同论：煞要亥子壬癸制伏', quote: '六月同論皆要亥子壬癸制伏戊巳佐助' },
  { yueZhi: '未', test: (ps, dg) => dg === '辛' && isGengSha(ps), verdict: '辛六月忌壬水旺地（癸水不妨）', quote: '六月宜火木宜向火木運行忌壬水旺地不妨癸水' },
  { yueZhi: '未', test: () => true, verdict: '六月宜火木，不遇火木遇水土劫自旺更行金水则混杂无制俱不吉', quote: '若不遇火木遇水土刼自旺更行金水官煞混雜太過無制俱不吉' },
  // 秋（申/酉/戌）：太身强——庚坐寅午戌见官煞宜壬癸及印行南；辛遇丙二三则吉
  { yueZhi: '申', test: (ps, dg) => dg === '庚' && (['寅', '午', '戌'].includes(ps[2]?.zhi || '') || isYinWuXuShi(ps)), verdict: '庚金七八月遇煞最吉，坐寅午戌见官煞宜逢壬癸及印行南运吉', quote: '庚金七八月遇煞最吉坐寅午戌見官煞宜逢壬癸及印行南運吉' },
  { yueZhi: '申', test: (ps, dg) => dg === '辛' && countGan('丙', ps) >= 2, verdict: '辛金七八月遇丙二三则吉，行水地发财', quote: '辛金七八月遇丙二三則吉行水地發財' },
  { yueZhi: '申', test: (ps, dg) => dg === '辛' && countGan('丙', ps) === 1, verdict: '孤立一丙乃小人', quote: '若孤立一丙乃小人也' },
  { yueZhi: '申', test: (ps, dg) => dg === '辛' && countGan('丙', ps) === 0 && countGan('丁', ps) >= 1, verdict: '无丙遇丁则不宜重（煞多则咎；坐亥卯未得甲乙木局行南大发）', quote: '如無丙遇丁則不宜重以煞多則咎' },
  { yueZhi: '申', test: () => true, verdict: '秋月太身强，宜壬癸水引领行水地拟财名', quote: '若用壬癸為引領無戊已破行水地亦擬財名' },
  { yueZhi: '酉', test: (ps, dg) => dg === '辛' && isXinGuan(ps), verdict: '遇丙二三则吉，行水地发财（孤立一丙乃小人）', quote: '辛金七八月遇丙二三則吉行水地發財' },
  { yueZhi: '酉', test: (ps) => ['亥', '卯', '未'].includes(ps[2]?.zhi || '') && hasWx('木', ps), verdict: '坐亥卯未得甲乙木局行南大发（午未时可拟贵）', quote: '坐亥卯未得甲乙木局行南大發午未時可擬貴' },
  { yueZhi: '酉', test: (ps, dg) => dg === '庚' && (ps[2]?.zhi === '午' || ps[3]?.zhi === '寅'), verdict: '庚遇午寅宜见水（行午寅运则灾生）', quote: '庚遇午寅宜見水…行午寅運則災生' },
  { yueZhi: '酉', test: () => true, verdict: '秋月太身强，卯未逢支乃吉昌', quote: '庚辛秋月太身強卯未逢支乃吉昌' },
  { yueZhi: '戌', test: (ps, dg) => dg === '辛' && isXinGuan(ps), verdict: '辛日戌月透丙是一贵格（九月遇丙合不遇丁乃是一格可云富贵，最怕亥壬，有戊巳救亦吉）', quote: '辛日提綱戌巳寅貴乎丙火擢元神…最怕相逢見亥壬' },
  { yueZhi: '戌', test: (ps, dg) => dg === '辛' && isYinWuXuShi(ps), verdict: '逢寅午戌时又云一吉（怕丁混）', quote: '如逢寅午戌時又云一吉怕丁混' },
  { yueZhi: '戌', test: (ps, dg) => dg === '庚' && (ps[2]?.zhi === '午' || ps[3]?.zhi === '寅'), verdict: '庚遇午寅宜见水', quote: '庚遇午寅宜見水' },
  { yueZhi: '戌', test: () => true, verdict: '九月遇官煞清者富贵，亦宜壬癸水', quote: '九月遇官煞清者富貴亦宜壬癸水' },
  // 冬（亥/子/丑）：作伤官——遇官煞皆拟富贵；丑月乃印遇一煞则吉
  { yueZhi: '亥', test: (ps) => countWuxing('火', ps) >= 1, verdict: '遇官煞皆拟富贵（一官一煞俱主利禄）', quote: '庚辛生冬月遇官煞皆擬富貴如庚生亥子遇兩官兩煞一官一煞俱主利祿' },
  { yueZhi: '亥', test: (ps, dg) => dg === '辛' && ['丑', '亥'].includes(ps[3]?.zhi || ''), verdict: '丑亥时乃飞禄，如遇丙亦吉', quote: '若丑亥時乃飛祿如遇丙亦吉' },
  { yueZhi: '亥', test: (ps) => countWuxing('水', ps) >= 3, verdict: '金水自持更无格局用神及无木者贫寒', quote: '如金水自持更無格局用神及無木者貧寒' },
  { yueZhi: '亥', test: () => true, verdict: '冬月作伤官，无官煞宜见财星，行财官煞运亦美', quote: '如無官煞宜見財星原無行財官煞運亦美' },
  { yueZhi: '子', test: (ps) => countWuxing('火', ps) >= 1, verdict: '遇官煞皆拟富贵', quote: '庚辛生冬月遇官煞皆擬富貴' },
  { yueZhi: '子', test: (ps, dg) => dg === '辛' && countWuxing('木', ps) >= 2, verdict: '辛金一煞清者富贵；得木局及寅午戌时引火纵无干火行火木地亦发', quote: '如辛卯辛未日得木局及寅午戌時引火縱無干火行火木地亦發' },
  { yueZhi: '子', test: (ps) => countWuxing('水', ps) >= 3, verdict: '金水自持无格用者贫寒', quote: '若金水自持更無格局用神及無木者貧寒' },
  { yueZhi: '子', test: () => true, verdict: '冬月作伤官（丁丙无逢金水寒）', quote: '庚辛冬月作傷官丁丙無逢金水寒' },
  { yueZhi: '丑', test: (ps) => countWuxing('土', ps) >= 3, verdict: '土重则埋、水多则沉，宜细详之', quote: '土重則埋水多則沉宜細詳之' },
  { yueZhi: '丑', test: (ps) => seesAnyGanZhi(['壬', '癸'], ps), verdict: '丑月乃印也，遇一煞则吉（官轻者宜行官旺方）', quote: '丑月乃印也遇一煞則吉官輕者宜行官旺方' },
  { yueZhi: '丑', test: () => true, verdict: '两干无火木更无格用则不成器', quote: '兩干無火木更無格用則不成器' },
];

/** 论庚辛四季用神判定：庚/辛日主按月支取语序首条命中 */
export function assessGengXinSiji(pillars: PillarLite[], dayGan: string): SijiHit | null {
  if (dayGan !== '庚' && dayGan !== '辛') return null;
  if (pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = GENGXIN_SIJI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj, dayGan));
  return rule ? { stem: dayGan, yueZhi, verdict: rule.verdict, quote: rule.quote } : null;
}

// ===================================================================
// B1815（三百六十九）论壬癸·十干四季用神明文判据
// 语料：《三命通会》卷四「论壬癸」（sanming_tonghui.txt 1344 行起，约 5000 字）。
// 口径同 B1807/B1809/B1811/B1813：壬/癸日主按月支+他柱取语序首条命中（排除日柱+排除月支主气；月干计入）。
// 不实装（诚实登记）：壬骑龙背格细目、飞天禄马/刑合夹丘格细目、六壬日/六癸日
// 特定日柱组合格细目（壬子壬寅壬午壬戌/癸酉癸丑癸巳等）、命例引证（癸巳己未壬午
// 庚子丙辰状元、甲子丙寅癸丑甲寅行申中休致等）。
// ===================================================================

interface RenguiRule {
  yueZhi: string;
  test: (pillars: PillarLite[], dayGan: string) => boolean;
  verdict: string;
  quote: string;
}

const countGanR = (g: string, ps: PillarLite[]) => ps.filter(p => p.gan === g).length;
const hasZhiR = (z: string, ps: PillarLite[]) => ps.some(p => p.zhi === z);

export const RENGUI_SIJI_RULES: readonly RenguiRule[] = [
  // 春（寅/卯）：用木喜比肩食伤、切忌金重；壬寅辰午戌日透甲；癸刑合格
  { yueZhi: '寅', test: (ps, dg) => dg === '壬' && countGanR('甲', ps) >= 1 && ['寅', '辰', '午', '戌'].includes(ps[2]?.zhi || ''), verdict: '遇寅辰午戌日干透一甲二甲得全阳，清者贵', quote: '壬生正二月遇寅辰午戌干透一甲二甲得全阳寅辰多清者貴' },
  { yueZhi: '寅', test: (ps, dg) => dg === '癸' && ps[3]?.gan === '甲' && ps[3]?.zhi === '寅', verdict: '癸日寅时刑合格（忌庚申，得亥丑辰时又一格；比肩行南北俱吉）', quote: '癸日生正月寅時刑合格忌庚申巳得亥丑辰時又是一格比肩行南北俱吉' },
  { yueZhi: '寅', test: (ps) => countGanR('庚', ps) + countGanR('辛', ps) >= 1 && countGanR('甲', ps) + countGanR('乙', ps) === 0, verdict: '金重无木反坏木用（切忌金重）', quote: '不畏官煞最妙見財切忌金重反壞木用' },
  { yueZhi: '寅', test: () => true, verdict: '春生用木，喜比肩及食伤透干、见财，忌金重', quote: '壬癸生正二月用木喜見比肩及食傷透干不畏官煞最妙見財' },
  { yueZhi: '卯', test: (ps, dg) => dg === '壬' && countGanR('戊', ps) + countGanR('己', ps) >= 1 && countGanR('庚', ps) + countGanR('辛', ps) >= 1, verdict: '二月遇戊己庚辛巳是一贵格，行南北俱吉（透甲为用忌见枭，遇丙屏之亦吉）', quote: '二月寅午戌辰日遇戊巳庚辛巳是一貴格行南北俱吉透甲為用忌見梟遇丙屏之亦吉' },
  { yueZhi: '卯', test: (ps, dg) => dg === '癸' && ps[3]?.gan === '甲' && ps[3]?.zhi === '寅', verdict: '二月寅时拟贵格（不忌浮土浮金，近三月庚字全阴亦可拟贵）', quote: '二月寅時擬貴格不忌浮土浮金亦不忌庚申或近三月庚字全隂亦可擬貴' },
  { yueZhi: '卯', test: () => true, verdict: '春生用木（食伤透干不畏官煞），忌金重坏用', quote: '壬癸春生喜防財干支得土亦竒哉…木遇金多成防荄' },
  // 季春（辰）：煞印官印一格；寅辰午戌日透甲
  { yueZhi: '辰', test: (ps) => countGanR('甲', ps) >= 1 && ['寅', '辰', '午', '戌'].includes(ps[2]?.zhi || ''), verdict: '三月寅辰午戌日干遇一甲两甲，富风云骑龙虎则贵（怕申酉冲刑运）', quote: '三月…若寅辰午戌日干遇一甲兩甲乃富風雲騎龍虎則貴但怕申酉冲刑運' },
  { yueZhi: '辰', test: () => true, verdict: '三月有煞印之名，官印一格成则富贵', quote: '三月有煞印之名官印一格成則富貴' },
  // 夏（巳/午/未）：以火土为用、不宜比劫；夏月水衰官煞旺，得印绶则成士夫
  { yueZhi: '巳', test: (ps, dg) => dg === '壬' && countGanR('戊', ps) + countGanR('庚', ps) + countGanR('辛', ps) >= 1, verdict: '壬子壬寅壬午壬戌日遇戊庚辛一透可拟贵（偏官偏印贵高财足）', quote: '壬子壬寅壬午壬戌日生四五月遇戊庚辛一透可擬貴偏官偏印貴髙財足' },
  { yueZhi: '巳', test: (ps, dg) => dg === '癸' && ['申', '酉', '辰', '巳', '午', '未', '丑', '卯'].includes(ps[3]?.zhi || ''), verdict: '癸日四五月就财富贵，遇申酉辰巳午未丑卯时皆作吉论', quote: '癸日四五月若就財富貴遇申酉辰巳午未丑卯時皆作吉論' },
  { yueZhi: '巳', test: () => true, verdict: '壬癸夏生以火土为用，不宜比劫；得印绶则成士夫君子', quote: '壬癸生夏以火土為用不宜比刼夏月水衰官煞旺但得印綬則成士夫君子' },
  { yueZhi: '午', test: (ps, dg) => dg === '壬' && countGanR('庚', ps) >= 1 && countGanR('戊', ps) >= 1, verdict: '五月忌冲官，庚戊透从煞不忌（惟壬申日不喜财官）', quote: '五月忌冲官庚戊透從煞不忌惟壬申日不喜財官' },
  { yueZhi: '午', test: (ps) => countGanR('丙', ps) + countGanR('丁', ps) >= 1 && countGanR('戊', ps) >= 1, verdict: '丙甲透成煞印可也（怕丙丁，丁从化亦吉）', quote: '丙甲透成煞印可也怕丙丁丁從化亦吉' },
  { yueZhi: '午', test: () => true, verdict: '夏月水衰官煞旺，以火土为用（不宜比劫）', quote: '夏月水衰官煞旺但得印綬則成士夫君子' },
  { yueZhi: '未', test: (ps) => countGanR('丙', ps) >= 1 && ['辰', '巳'].includes(ps[3]?.zhi || ''), verdict: '六月煞印一格贵，丙辰丁巳时俱主功名', quote: '六月有煞印一格貴如丙辰丁巳時又辛巳二時俱主功名' },
  { yueZhi: '未', test: (ps, dg) => dg === '壬' && countGanR('戊', ps) + countGanR('己', ps) >= 1 && ['寅', '辰', '午', '戌'].includes(ps[2]?.zhi || ''), verdict: '壬日六月寅辰午戌日支干透戊己，富贵可拟（趋艮亦吉；遇丁多反覆）', quote: '壬日六月得寅辰午戌日支干透戊己富貴可擬趨艮亦吉遇丁多反覆' },
  { yueZhi: '未', test: () => true, verdict: '六月伤官一格防全者贵富，亦宜正印（用木怕金土宜金）', quote: '六月傷官一格防全者貴富亦宜正印' },
// 秋（申/酉/戌）：金印作用要火土；寅辰戌时煞印论；戌月煞印官印一格
  { yueZhi: '申', test: (ps) => ps[0]?.zhi === '寅' && ['辰', '戌'].includes(ps[3]?.zhi || ''), verdict: '岁月俱寅得辰戌时，以煞印论顺行富贵（子位欠吉，行南破印）', quote: '壬生七月岁月俱寅又得辰戌時得戌申以煞印論順行富貴子位欠吉行南破印' },
  { yueZhi: '申', test: (ps, dg) => dg === '癸' && ps[3]?.gan === '庚' && ps[3]?.zhi === '申', verdict: '癸日七月庚申时合禄，遇火土行北亦吉（忌寅丙冲提）', quote: '癸日七八月遇庚申時合祿七月遇火火土行北亦吉忌寅丙冲提' },
  { yueZhi: '申', test: (ps) => countGanR('丙', ps) >= 1, verdict: '止一丙孤栖，申子辰上行南无害（顺行怕寅）', quote: '若止一丙孤棲申子辰上行南無害順行怕寅' },
  { yueZhi: '申', test: () => true, verdict: '壬癸秋乃印，作用要火土（无火土行北，中秋逢生太过乃不足之流）', quote: '壬癸生秋乃印其作用要火土…如無火土行北旣在中秋逢生太過乃不足之流' },
  { yueZhi: '酉', test: (ps) => countGanR('戊', ps) >= 1 || (ps[3]?.gan === '戊' && ps[3]?.zhi === '申'), verdict: '八月遇戊字及戊申时，顺则贵逆则富', quote: '八月遇戊字及戊申時順則貴逆則富' },
  { yueZhi: '酉', test: (ps, dg) => dg === '癸' && countGanR('戊', ps) + countGanR('己', ps) + countGanR('丙', ps) + countGanR('丁', ps) >= 1, verdict: '八月遇戊己丙丁及地支火土，行北富贵（返南有子怕伤印冲提）', quote: '八月遇戊巳丙丁及地支火土行北富貴但子少返南有子又怕傷印冲提' },
  { yueZhi: '酉', test: () => true, verdict: '秋乃印，无火遇劫行火亦贵，不忌丙', quote: '亦有原無火遇刼行火亦貴不忌丙' },
  { yueZhi: '戌', test: (ps) => countGanR('庚', ps) >= 1, verdict: '九月煞印官印又一格，得全阳及遇庚富贵', quote: '九月煞印官印又是一格其地自有煞印若得全陽及遇庚富貴' },
  { yueZhi: '戌', test: (ps) => countGanR('甲', ps) >= 1 && ['辰', '午', '寅', '戌'].includes(ps[2]?.zhi || ''), verdict: '近冬生更坐辰午寅戌干遇甲木主大富，清者贵', quote: '若近冬生更坐辰午寅戌干遇甲木主大富清者貴' },
  { yueZhi: '戌', test: (ps) => countGanR('甲', ps) >= 2 || hasZhiR('寅', ps), verdict: '遇重木金木交争及刑冲者防', quote: '若遇重木金木交爭及刑冲者防' },
  { yueZhi: '戌', test: () => true, verdict: '九月煞印官印一格（若丑亥寅辰时干支遇煞则吉）', quote: '九月煞印官印又是一格…若丑亥寅辰時干支遇煞則吉' },
  // 冬（亥/子/丑）：飞天禄马从旺则吉怕火土；全阳得甲丙行东南大发
  { yueZhi: '亥', test: (ps) => countGanR('丙', ps) >= 1 && countGanR('甲', ps) >= 1, verdict: '水局从旺如全阳得甲丙，行东南大发富贵', quote: '若水局從旺如全陽得甲丙行東南大發富貴' },
  { yueZhi: '亥', test: (ps) => countGanR('丁', ps) >= 1, verdict: '见丁合化亦吉（遇戊乃煞宜庚辛为印）', quote: '見丁合化亦吉如遇戊乃煞宜庚辛為印不宜見甲' },
  { yueZhi: '亥', test: (ps, dg) => dg === '癸' && countGanR('戊', ps) >= 1, verdict: '十月全阴乃飞禄；见戊官印、巳煞印（忌行丙丁）', quote: '癸水十月全隂乃飛祿…見戊官印巳煞印忌行丙丁官煞多貴小富宜行土金旺地' },
  { yueZhi: '亥', test: (ps) => ['寅', '午', '戌', '辰'].includes(ps[3]?.zhi || '') || ['巳', '辰', '丑', '亥'].includes(ps[3]?.zhi || ''), verdict: '用地支宜寅午戌辰俱有火土主功名；巳辰丑亥时一用俱喜行东南（清者贵混者次）', quote: '如用地支宜寅午戌辰俱有火土主功名…如巳辰丑亥時一用俱喜行東南方清者貴混者次' },
  { yueZhi: '亥', test: () => true, verdict: '冬令再行旺地，飞天禄马禄从旺则吉，怕逢火土（比劫多乃飞禄格忌官填实）', quote: '壬癸生冬令再行旺地飛天祿馬祿從旺則吉怕逢火土' },
  { yueZhi: '子', test: (ps) => countGanR('丙', ps) >= 1 && countGanR('丁', ps) >= 1, verdict: '丑月官煞多遇丙丁宜行酉地吉（偏官偏印及寅午戌辰日时食伤皆可论吉）', quote: '丑月官煞多或遇丙丁宜行酉地吉偏官偏印及寅午戌辰日時食傷之類皆可論吉' },
  { yueZhi: '子', test: (ps, dg) => dg === '癸' && countGanR('戊', ps) >= 1, verdict: '十一月飞禄食木之用（刑合夹丘等格）；遇申酉时宜己煞，清者贵次者富', quote: '十一月亦有飛祿食木之用乃刑合夾丘等格遇申酉時亦宜己煞清者貴次者富' },
  { yueZhi: '子', test: (ps) => countGanR('庚', ps) + countGanR('辛', ps) >= 1, verdict: '癸干冬月甲寅时无印土金透劫亦奇（运宜东南）', quote: '其癸干冬月甲寅時無印土金透刼亦竒運宜東南方' },
  { yueZhi: '子', test: () => true, verdict: '冬令再行旺地飞天禄马（从旺则吉怕火土）', quote: '壬癸生冬令再行旺地飛天祿馬祿從旺則吉怕逢火土' },
  { yueZhi: '丑', test: (ps) => countGanR('丙', ps) + countGanR('丁', ps) >= 1, verdict: '丑月官煞多遇丙丁宜行酉地吉', quote: '丑月官煞多或遇丙丁宜行酉地吉' },
  { yueZhi: '丑', test: (ps, dg) => dg === '癸' && (countGanR('庚', ps) >= 1 || countGanR('辛', ps) >= 1), verdict: '十二月全阴即煞非飞禄；申时酉时乃煞印（忌财方有劫，小畏）', quote: '十二月全陰卽煞非飛祿也…丑月無合祿格申時酉時乃煞印忌財方有刼小畏' },
  { yueZhi: '丑', test: () => true, verdict: '丑月官煞多（遇丙丁宜行酉地吉；先正所谓无煞方重用有煞用难重）', quote: '丑月官煞多或遇丙丁宜行酉地吉…無煞方重用有煞用難重' },
];

/** 论壬癸四季用神判定：壬/癸日主按月支取语序首条命中 */
export function assessRenGuiSiji(pillars: PillarLite[], dayGan: string): SijiHit | null {
  if (dayGan !== '壬' && dayGan !== '癸') return null;
  if (pillars.length < 4) return null;
  const yueZhi = pillars[1]?.zhi;
  if (!yueZhi || !DIZHI.includes(yueZhi)) return null;
  const adj = excludeMonthZhi(pillars);
  const rule = RENGUI_SIJI_RULES.find(r => r.yueZhi === yueZhi && r.test(adj, dayGan));
  return rule ? { stem: dayGan, yueZhi, verdict: rule.verdict, quote: rule.quote } : null;
}
