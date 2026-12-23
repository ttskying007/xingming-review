// ===================================================================
// B1817（三百七十一）六庚日十二时断明文判据
// 语料：《三命通会》卷八「六庚日十二时断」（sanming_tonghui.txt L3918 起，
// 六庚日子时断~六庚日亥时断，12 段 × 6 日柱 = 72 条日柱断语）。
// 口径：庚日主 × 时柱（hourGan+hourZhi，12 时柱）→ 段总纲 + 日柱细断（六庚日支）。
// test 入参 pillars 为排除日柱后的他柱（年/月/时），monthZhi 为月支。
// 不实装（诚实登记）：命例引证（【】块，含乔行简/明成化皇帝/文彦博等）、
// 行运细节（verdict 括注除外）、诗诀收束局名（游鱼避网局等）、
// 所忌月分联注跨段合并（「以下六庚日所忌月分与上同时犯并论」）。
// ===================================================================

import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface RishiduanHit {
  hourGanZhi: string;
  dayZhi: string; // '*' = 段总纲
  verdict: string;
  quote: string;
}

interface RishiduanRule {
  hourGanZhi: string;
  dayZhi: string; // '*' = 段总纲；'子|寅|辰|午|申|戌' = 六庚日支
  seasons?: string[]; // 春=寅卯 夏=巳午 秋=申酉 冬=亥子丑 四季=辰未戌丑
  test?: (ps: PillarLite[], monthZhi: string) => boolean;
  verdict: string;
  quote: string;
}

const SEASON: Record<string, string> = {
  寅: '春', 卯: '春', 巳: '夏', 午: '夏', 申: '秋', 酉: '秋',
  亥: '冬', 子: '冬', 丑: '冬', 辰: '四季', 未: '四季', 戌: '四季',
};

const ganOf = (ps: PillarLite[], g: string) => ps.some(p => p.gan === g);
const zhiOf = (ps: PillarLite[], z: string) => ps.some(p => p.zhi === z);
const ganCount = (ps: PillarLite[], g: string) => ps.filter(p => p.gan === g).length;
const zhiCount = (ps: PillarLite[], z: string) => ps.filter(p => p.zhi === z).length;

export const GENG_RI_SHIDUAN_RULES: readonly RishiduanRule[] = [
  // ── 六庚日丙子时：身鬼俱衰，有托荣华无托贱，鬼逢生旺寿难长 ──
  { hourGanZhi: '丙子', dayZhi: '*', verdict: '身鬼俱衰弱（庚以癸为伤、丙为鬼，子上庚死丙火无气癸水建旺），有托荣华无托贱，鬼逢生旺寿难长', quote: '庚日丙子时身鬼俱衰弱庚以癸为伤丙为鬼子上庚死丙火无气癸水建' },
  { hourGanZhi: '丙子', dayZhi: '子', test: (ps) => zhiCount(ps, '子') >= 2 && !ganOf(ps, '戊') && !ganOf(ps, '己'), verdict: '年月再子并冲午中丁为官巳为印，入飞天禄马格，柱无戊己字填实者贵', quote: '庚子日丙子时贵年月再子并冲午中丁为官巳为印入飞天祿馬格柱無' },
  { hourGanZhi: '丙子', dayZhi: '子', verdict: '年月非再子（不入飞天格，详见总纲）', quote: '庚子日丙子时贵年月再子并冲午中丁为官巳为印入飞天祿馬格' },
  { hourGanZhi: '丙子', dayZhi: '寅', seasons: ['春'], verdict: '春生带财带煞，行金火运金紫', quote: '庚寅日丙子时春生带財帶煞行金火運金紫' },
  { hourGanZhi: '丙子', dayZhi: '寅', seasons: ['夏'], verdict: '夏煞旺大贵', quote: '夏煞旺大貴' },
  { hourGanZhi: '丙子', dayZhi: '寅', seasons: ['秋'], verdict: '秋身旺须行南', quote: '秋身旺須行南' },
  { hourGanZhi: '丙子', dayZhi: '辰', test: (_ps, mz) => ['巳', '酉'].includes(mz), verdict: '忌乙巳月破败刑、丁酉月旺中刑防', quote: '庚辰日丙子时月通木火氣行西運妙忌乙巳月破敗刑丁酉月旺中刑防' },
  { hourGanZhi: '丙子', dayZhi: '辰', verdict: '月通木火气行西运妙', quote: '庚辰日丙子时月通木火氣行西運妙' },
  { hourGanZhi: '丙子', dayZhi: '午', verdict: '贵，时日相冲忧伤妻子，运喜西南，通火木月气风宪三四品', quote: '庚午日丙子时貴時日相沖憂傷妻子運喜西南通火木月氣風憲三四品' },
  { hourGanZhi: '丙子', dayZhi: '申', seasons: ['秋'], verdict: '申月生土厚地方贵；辰未年月行西运金方吉', quote: '庚申日丙子时申月生土厚地方貴辰未年月行西運金方吉' },
  { hourGanZhi: '丙子', dayZhi: '申', test: (_ps, mz) => mz === '巳', verdict: '辛巳月防刑', quote: '辛巳月防刑' },
  { hourGanZhi: '丙子', dayZhi: '申', verdict: '申月生土厚地方贵', quote: '庚申日丙子时申月生土厚地方貴' },
  { hourGanZhi: '丙子', dayZhi: '戌', seasons: ['春', '夏'], verdict: '春夏生西南运贵', quote: '庚戌日丙子时春夏生西南運' },
  { hourGanZhi: '丙子', dayZhi: '戌', seasons: ['秋'], verdict: '秋月木火运贵', quote: '秋月木火運俱貴' },
  { hourGanZhi: '丙子', dayZhi: '戌', test: (_ps, mz) => mz === '巳' || mz === '亥', verdict: '忌乙巳月防破、乙亥月官事', quote: '忌乙巳月防破乙亥月官事' },
  // ── 六庚日丁丑时：贵地逢官火太轻，木火运通轩冕客，不通独立只虚名 ──
  { hourGanZhi: '丁丑', dayZhi: '*', verdict: '金重火轻（庚以丁为官、巳为印，丑上丁火气轻巳土正位），木火运通轩冕客，不通独立只虚名', quote: '庚日丁丑時金重火輕庚以丁為官以巳為印丑上丁火氣輕巳土正位' },
  { hourGanZhi: '丁丑', dayZhi: '子', seasons: ['春', '夏'], verdict: '春夏贵', quote: '庚子日丁丑時春夏貴秋平常冬孤尅' },
  { hourGanZhi: '丁丑', dayZhi: '子', seasons: ['秋'], verdict: '秋平常', quote: '庚子日丁丑時春夏貴秋平常冬孤尅' },
  { hourGanZhi: '丁丑', dayZhi: '子', seasons: ['冬'], verdict: '冬孤尅', quote: '庚子日丁丑時春夏貴秋平常冬孤尅' },
  { hourGanZhi: '丁丑', dayZhi: '寅', test: (ps, mz) => ['寅', '卯', '午', '未', '亥'].includes(mz) || ['寅', '卯', '午', '未', '亥'].some(z => ps.some(p => p.zhi === z)), verdict: '魁元，寅卯午未亥月清秀高命，行午未运贵显，通火土年月', quote: '庚寅日丁丑時魁元寅夘午未亥月淸秀髙命行午未運貴顯通火土年月' },
  { hourGanZhi: '丁丑', dayZhi: '辰', test: (_ps, mz) => mz === '丑', verdict: '丑月富而寿促', quote: '庚辰日丁丑時丑月富而壽促' },
  { hourGanZhi: '丁丑', dayZhi: '辰', test: (_ps, mz) => mz === '巳', verdict: '巳近侍大贵', quote: '巳近侍大貴' },
  { hourGanZhi: '丁丑', dayZhi: '辰', verdict: '通火旺土生月贵（不得运遇亦贵）', quote: '通火旺土生月貴不得運遇亦' },
  { hourGanZhi: '丁丑', dayZhi: '午', verdict: '通土月气贵，不亦富有名声', quote: '庚午日丁丑時通土月氣貴不亦富有名聲' },
  { hourGanZhi: '丁丑', dayZhi: '申', test: (_ps, mz) => mz === '丑', verdict: '丑月金火运极品', quote: '庚申日丁丑時丑月金火運極品' },
  { hourGanZhi: '丁丑', dayZhi: '申', seasons: ['四季', '夏'], test: (ps, mz) => ['辰', '巳', '午', '未', '戌'].includes(mz), verdict: '辰巳午未戌月官印两旺贵', quote: '辰巳午未戌月官印兩旺貴' },
  { hourGanZhi: '丁丑', dayZhi: '申', seasons: ['秋'], verdict: '申酉身太旺', quote: '申酉身太旺' },
  { hourGanZhi: '丁丑', dayZhi: '戌', seasons: ['春'], verdict: '春财旺', quote: '庚戌日丁丑時春財旺夏官旺秋平淡冬無力' },
  { hourGanZhi: '丁丑', dayZhi: '戌', seasons: ['夏'], verdict: '夏官旺', quote: '庚戌日丁丑時春財旺夏官旺秋平淡冬無力' },
  { hourGanZhi: '丁丑', dayZhi: '戌', seasons: ['秋'], verdict: '秋平淡（一云刑四十后发）', quote: '庚戌日丁丑時春財旺夏官旺秋平淡冬無力【一云】刑四十后發' },
  { hourGanZhi: '丁丑', dayZhi: '戌', seasons: ['冬'], verdict: '冬无力', quote: '庚戌日丁丑時春財旺夏官旺秋平淡冬無力' },
  // ── 六庚日戊寅时：火生金絶福亏人，月通从革或秋降，却作皇家柱石臣 ──
  { hourGanZhi: '戊寅', dayZhi: '*', verdict: '火生金絶（庚以丙为鬼、戊为倒食，寅上有明戊合癸化火庚金气絶），月通从革或秋降，却作皇家柱石臣', quote: '庚日戊寅時火生金絶庚以丙為鬼戊為倒食寅上有明戊合癸化火庚金' },
  { hourGanZhi: '戊寅', dayZhi: '子', test: (ps) => zhiOf(ps, '寅') || zhiOf(ps, '午'), verdict: '寅午年月登科显达', quote: '庚子日戊寅時寅午年月登科顯達' },
  { hourGanZhi: '戊寅', dayZhi: '子', test: (ps) => zhiCount(ps, '申') >= 2, verdict: '纯申三四品贵', quote: '純申三四品貴' },
  { hourGanZhi: '戊寅', dayZhi: '子', seasons: ['冬'], test: (_ps, mz) => mz === '丑', verdict: '丑月金火运公卿', quote: '丑月金火運公卿' },
  { hourGanZhi: '戊寅', dayZhi: '寅', test: (ps, mz) => mz === '午' || zhiOf(ps, '午') || zhiOf(ps, '戌') || SEASON[mz] === '秋', verdict: '月通火局或秋生，行身旺运贵', quote: '庚寅日戊寅時月通火局或秋生行身旺運貴' },
  { hourGanZhi: '戊寅', dayZhi: '寅', test: (_ps, mz) => mz === '子', verdict: '庚子月自死（年见辛酉贫夭）', quote: '庚子月自死年見辛酉貧夭' },
  { hourGanZhi: '戊寅', dayZhi: '辰', seasons: ['春', '夏'], test: (ps) => ganOf(ps, '丙') || ganOf(ps, '丁'), verdict: '春夏生干透丙丁，运行身旺贵', quote: '庚辰日戊寅時春夏生干透丙丁運行身旺貴' },
  { hourGanZhi: '戊寅', dayZhi: '午', test: (ps, mz) => ['寅', '午', '戌'].includes(mz) || zhiCount(ps, '寅') >= 2, verdict: '寅午戌月金衰火旺当带残疾；纯寅反主极贵', quote: '庚午日戊寅時寅午戌月金衰火旺當帶殘疾純寅反主極貴' },
  { hourGanZhi: '戊寅', dayZhi: '午', seasons: ['秋'], verdict: '秋金旺多贵', quote: '秋金旺多貴' },
  { hourGanZhi: '戊寅', dayZhi: '申', verdict: '时日并冲忧伤妻子；寅卯辰月火金运侯伯，春月西南运大', quote: '庚申日戊寅時時日並沖憂傷妻子寅夘辰月火金運侯伯春月西南運大' },
  { hourGanZhi: '戊寅', dayZhi: '戌', test: (_ps, mz) => mz === '戌', verdict: '贵，戌月杂气财官印绶贵', quote: '庚戌日戊寅時貴戌月雜氣財官印綬貴' },
  { hourGanZhi: '戊寅', dayZhi: '戌', test: (ps, mz) => zhiCount(ps, '辰') >= 1 && mz === '卯', verdict: '庚辰年己卯月者侯伯', quote: '庚辰年己夘月者侯伯' },


// ── 六庚日己卯时：胎生元命发因妻，柱中有托逢庚旺，财禄丰盈福寿齐 ──
  { hourGanZhi: '己卯', dayZhi: '*', verdict: '胎生元命（庚金卯上受胎，见巳为生气印绶），庚以乙为财卯有旺乙，柱中有托逢庚旺，财禄丰盈福寿齐', quote: '庚日己夘時胎生元命庚金夘上受胎見巳為生氣印綬庚以乙為財夘有' },
  { hourGanZhi: '己卯', dayZhi: '子', test: (ps) => zhiOf(ps, '子') && zhiOf(ps, '卯'), verdict: '子卯相刑忧伤妻子；子年月贵、丑未官至三品（一云破祖凶终）', quote: '庚子日己夘時子夘相刑憂傷妻子子年月貴丑未官至三品【一云】破祖' },
  { hourGanZhi: '己卯', dayZhi: '寅', seasons: ['冬'], test: (ps, mz) => ['亥', '卯'].includes(mz) || zhiOf(ps, '亥'), verdict: '亥卯月财星格早荣早退', quote: '庚寅日己夘時亥夘月財星格早榮早退' },
  { hourGanZhi: '己卯', dayZhi: '寅', test: (ps) => (zhiOf(ps, '午') && zhiOf(ps, '戌')) || (zhiOf(ps, '午') && zhiOf(ps, '寅')), verdict: '午戌三合官局干透金水行西北贵', quote: '午戌三合官局干透金水行西北' },
  { hourGanZhi: '己卯', dayZhi: '辰', test: (ps, mz) => (mz === '卯' || zhiOf(ps, '卯')) || (ganOf(ps, '甲') && zhiOf(ps, '寅')), verdict: '孤，年月通木气及有倚托者贵', quote: '庚辰日己夘時孤年月通木氣及有倚托者貴' },
  { hourGanZhi: '己卯', dayZhi: '午', verdict: '刑破：申子辰巳酉丑俱行东南运贵；寅午戌亥卯未须得西北运', quote: '庚午日己夘時刑破申子辰巳酉丑俱行東南運貴寅午戌亥夘未須得西' },
  { hourGanZhi: '己卯', dayZhi: '申', test: (_ps, mz) => mz === '卯', verdict: '卯月财星格不贵即富；丑巳年月翰林清贵官至亚卿', quote: '庚申日己夘時夘月財星格不貴即富丑巳年月翰林清貴官至亞卿' },
  { hourGanZhi: '己卯', dayZhi: '戌', verdict: '少孤母贱中年贵；卯酉辰丑月官至公卿', quote: '庚戌日己夘時少孤母賤中年貴夘酉辰丑月官至公卿' },
// ── 六庚日庚辰时：金火秋生气象纯，若有魁罡包贵贱，财官喜忌六宫分 ──
  { hourGanZhi: '庚辰', dayZhi: '*', verdict: '金水清白：六庚之中庚戌庚辰为魁罡，怕见财官刑冲（不见主贵），财官喜忌六宫分', quote: '庚日庚辰時金水淸白六庚之中庚戌庚辰為魁罡怕見財官刑冲不見主' },
  { hourGanZhi: '庚辰', dayZhi: '子', seasons: ['秋'], test: (_ps, mz) => mz === '申', verdict: '申月生井栏义格：柱并运不见丙丁巳午寅戌字贵', quote: '庚子日庚辰時申月生井欄義格柱并運不見丙丁巳午寅戌字貴' },
  { hourGanZhi: '庚辰', dayZhi: '子', test: (_ps, mz) => mz === '卯', verdict: '纯卯年月（顽金要火）', quote: '純夘年月一命頑金要火' },
  { hourGanZhi: '庚辰', dayZhi: '寅', test: (ps) => ganOf(ps, '丙') || ganOf(ps, '丁') || ganOf(ps, '戊') || ganOf(ps, '己'), verdict: '龙虎拱门：年月通火土者贵', quote: '庚寅日庚辰時龍虎拱門年月通火土者貴' },
  { hourGanZhi: '庚辰', dayZhi: '寅', test: (ps) => zhiCount(ps, '庚') + ganCount(ps, '庚') >= 2, verdict: '纯庚辰王侯，不然极凶', quote: '純庚辰王侯不然極凶' },
  { hourGanZhi: '庚辰', dayZhi: '辰', test: (ps, mz) => !(ganOf(ps, '丙') || ganOf(ps, '丁')) && !(zhiOf(ps, '戌')) && !(zhiOf(ps, '午')) && !(zhiOf(ps, '寅')), verdict: '魁罡年月不见财官并戌字贵，冲破者富；申子年月作井栏叉', quote: '庚辰日庚辰時魁罡年月不見財官并戌字貴冲破者富申子年月作井欄' },
  { hourGanZhi: '庚辰', dayZhi: '午', verdict: '自刑金神入火乡：申月行火木运官可六品', quote: '庚午日庚辰時自刑金神入火鄕申月行火木運官可六品' },
  { hourGanZhi: '庚辰', dayZhi: '申', test: (ps) => (zhiOf(ps, '子') || zhiOf(ps, '申')) && !ganOf(ps, '丙') && !ganOf(ps, '丁') && !zhiOf(ps, '巳') && !zhiOf(ps, '午'), verdict: '子申年月入井栏义，柱运不逢丙丁巳午字贵', quote: '庚申日庚辰時子申年月入井欄義柱運不逢丙丁巳午字貴' },
  { hourGanZhi: '庚辰', dayZhi: '戌', test: (ps, mz) => zhiCount(ps, '丑') + zhiCount(ps, '戌') + zhiCount(ps, '未') + zhiCount(ps, '辰') >= 1 || (mz === '子' || zhiOf(ps, '子')), verdict: '魁罡土厚地方官高禄重，子月西南运贵；寅辰年月平常', quote: '庚戌日庚辰時魁罡土厚地方官髙祿重子月西南運貴寅辰年月平常' },
// ── 六庚日辛巳时：偏官合刃自身生，为人刚毅妻财损，运到金乡贵禄亨 ──
  { hourGanZhi: '辛巳', dayZhi: '*', verdict: '阳刃偏官（庚以辛为刃、丙为杀，明辛暗丙合煞为权），通身旺月贵，为人刚毅妻财损，运到金乡贵禄亨', quote: '庚日辛巳時陽刃偏官庚以辛為刃丙為殺明辛暗丙合煞為權通身旺月' },
  { hourGanZhi: '辛巳', dayZhi: '子', seasons: ['春'], verdict: '春富（冬贫）', quote: '庚子日辛巳時春富夏秋貴冬貧' },
  { hourGanZhi: '辛巳', dayZhi: '子', seasons: ['夏', '秋'], verdict: '夏秋贵', quote: '庚子日辛巳時春富夏秋貴冬貧' },
  { hourGanZhi: '辛巳', dayZhi: '子', seasons: ['冬'], verdict: '冬贫（春富）', quote: '庚子日辛巳時春富夏秋貴冬貧' },
  { hourGanZhi: '辛巳', dayZhi: '子', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz) || ['辰', '戌', '丑', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '辰戌丑未年月印绶行西南运贵', quote: '辰戌丑未年月印綬行西南運貴' },
  { hourGanZhi: '辛巳', dayZhi: '寅', test: (ps, mz) => ['巳', '酉', '丑'].includes(mz) || zhiCount(ps, '酉') + zhiCount(ps, '丑') >= 1, verdict: '己酉丑月身旺贵（煞旺身弱月贫）', quote: '庚寅日辛巳時己酉丑月身旺貴煞旺身弱月貧' },
  { hourGanZhi: '辛巳', dayZhi: '寅', test: (_ps, mz) => mz === '申', verdict: '纯申年月大贵悠久', quote: '純申年月大貴悠久' },
  { hourGanZhi: '辛巳', dayZhi: '寅', seasons: ['冬'], test: (_ps, mz) => mz === '亥', verdict: '亥月艰难', quote: '純申年月大貴悠久亥月艱難' },
  { hourGanZhi: '辛巳', dayZhi: '辰', verdict: '终蹇：年月不见财高、通木气行西南运、未申东北运俱贵', quote: '庚辰日辛巳時終蹇年月不見財髙通木氣行西南運未申東北運俱貴' },
  { hourGanZhi: '辛巳', dayZhi: '午', test: (ps, mz) => ['巳', '午', '卯'].includes(mz) || zhiOf(ps, '巳') || zhiOf(ps, '午') || zhiOf(ps, '卯'), verdict: '巳午卯年月进士风宪', quote: '庚午日辛巳時巳午夘年月進士風憲' },
  { hourGanZhi: '辛巳', dayZhi: '午', test: (ps) => ['巳', '申', '酉', '戌'].some(z => ps.some(p => p.zhi === z)) || zhiOf(ps, '巳'), verdict: '巳申酉戌行上木运侯伯', quote: '巳申酉戌行上木運侯伯' },
  { hourGanZhi: '辛巳', dayZhi: '申', test: (ps, mz) => ['巳', '酉', '丑'].includes(mz) || zhiCount(ps, '酉') + zhiCount(ps, '丑') >= 1, verdict: '刑，己酉丑月特达', quote: '庚申日辛巳時刑巳酉丑月特達' },
  { hourGanZhi: '辛巳', dayZhi: '申', seasons: ['春', '夏'], verdict: '春夏木火旺财官得地吉', quote: '春夏木火旺財官得地吉' },
  { hourGanZhi: '辛巳', dayZhi: '申', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz) || ['辰', '戌', '丑', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '辰戌丑未印绶吉', quote: '辰戌丑未印綬' },
  { hourGanZhi: '辛巳', dayZhi: '戌', test: (ps) => zhiOf(ps, '午') || zhiOf(ps, '未'), verdict: '年月遇财吉，午未行东南运文职操权恐无好终', quote: '庚戌日辛巳時年月遇財吉午未行東南運文職操權恐無好終' },
  { hourGanZhi: '辛巳', dayZhi: '戌', seasons: ['春'], test: (_ps, mz) => mz === '寅' || mz === '申', verdict: '寅申翰林', quote: '庚戌日辛巳時年月遇財吉午未行東南運文職操權恐無好終寅申翰林' },

// ── 六庚日壬午时：官印福宫聚食神，金土助身须显贵，月逢火旺命难通 ──
  { hourGanZhi: '壬午', dayZhi: '*', verdict: '官印健旺（庚以丁为官、巳为印、壬为食，午上壬食无气丁巳禄同宫），金土助身须显贵，月逢火旺命难通', quote: '庚日壬午時官印健旺庚以丁為官巳為印壬為食午上壬食無氣丁巳祿' },
  { hourGanZhi: '壬午', dayZhi: '子', verdict: '时日并冲忧伤妻子：通金气贵、火气大贵但多忧劳碌', quote: '庚子日壬午時時日並沖憂傷妻子通金氣貴火氣大貴但多憂勞碌' },
  { hourGanZhi: '壬午', dayZhi: '寅', test: (ps, mz) => ['辰', '戌', '丑', '未', '巳', '申', '酉'].includes(mz) || ['辰', '戌', '丑', '未', '巳', '申', '酉'].some(z => ps.some(p => p.zhi === z)), verdict: '辰戌丑未巳申酉月身旺俱贵', quote: '庚寅日壬午時辰戌丑未巳申酉月身旺俱貴' },
  { hourGanZhi: '壬午', dayZhi: '寅', seasons: ['夏'], test: (ps, mz) => mz === '午' || zhiCount(ps, '午') + zhiCount(ps, '戌') >= 1, verdict: '寅午火旺运气再遇寿促不吉', quote: '寅午火旺運氣再遇壽促不吉' },
  { hourGanZhi: '壬午', dayZhi: '辰', verdict: '食神旺善饮食有操持，发即死', quote: '庚辰日壬午時食神旺善飲食有操持發即死' },
  { hourGanZhi: '壬午', dayZhi: '午', test: (ps, mz) => ['寅', '午', '戌'].includes(mz) || zhiCount(ps, '午') + zhiCount(ps, '戌') + zhiCount(ps, '寅') >= 1, verdict: '寅午戌月金柔火旺畏缩残疾', quote: '庚午日壬午時寅午戌月金柔火旺畏縮殘疾' },
  { hourGanZhi: '壬午', dayZhi: '午', seasons: ['冬'], test: (ps, mz) => ['亥', '子'].includes(mz) || zhiCount(ps, '亥') + zhiCount(ps, '子') >= 1, verdict: '亥子午月行木火运贵', quote: '亥子午月行木火運貴' },
  { hourGanZhi: '壬午', dayZhi: '申', test: (ps, mz) => ['午', '未'].includes(mz) || zhiCount(ps, '午') + zhiCount(ps, '未') >= 1, verdict: '禄马同乡最吉：午未年月位至台阁', quote: '庚申日壬午時祿馬同鄕最吉如午未年月位至台閣' },
  { hourGanZhi: '壬午', dayZhi: '申', test: (ps, mz) => ['卯', '辰', '巳', '戌'].includes(mz) || ['卯', '辰', '巳', '戌'].some(z => ps.some(p => p.zhi === z)), verdict: '卯辰巳贵；戌月行火运亦贵', quote: '夘辰巳貴戌月行火運' },
  { hourGanZhi: '壬午', dayZhi: '戌', test: (_ps, mz) => mz === '卯', verdict: '卯月正财吉', quote: '庚戌日壬午時夘月正財吉' },
  { hourGanZhi: '壬午', dayZhi: '戌', test: (_ps, mz) => ['未', '辰', '丑'].includes(mz), verdict: '未月杂气财官贵，辰丑月同', quote: '未月雜氣財官貴辰丑月同' },
// ── 六庚日癸未时：官星魁制权星退，柱中见巳不逢丁，却能显达得官位 ──
  { hourGanZhi: '癸未', dayZhi: '*', verdict: '印财库（庚以乙为财未中入库、用丁为官巳为印，未中己丁却制伏癸水），官星魁制权星退，柱中见巳不逢丁却能显达得官位', quote: '庚日癸未時印財庫庚以乙為財未中入庫用丁為官巳為印未中己丁却' },
  { hourGanZhi: '癸未', dayZhi: '子', test: (ps) => !ganOf(ps, '丁') && (ganOf(ps, '戊') || ganOf(ps, '己') || zhiOf(ps, '巳')), verdict: '年月无丁透露、有巳土制伏癸水者贵', quote: '庚子日癸未時年月無丁透露有巳土制伏癸水者貴' },
  { hourGanZhi: '癸未', dayZhi: '寅', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz) || ['辰', '戌', '丑', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '贵：辰戌丑未月高，夏富岁运同', quote: '庚寅日癸未時貴辰戌丑未月髙夏富歲運同' },
  { hourGanZhi: '癸未', dayZhi: '寅', test: (ps, mz) => ['巳', '酉', '申'].includes(mz) || zhiCount(ps, '酉') + zhiCount(ps, '申') >= 1, verdict: '巳酉申月身旺大贵', quote: '巳酉申月身旺大貴' },
  { hourGanZhi: '癸未', dayZhi: '辰', test: (ps) => !ganOf(ps, '丁'), verdict: '魁罡日辰中有土制癸、年月无丁贵；卯月金水运七品贵', quote: '庚辰日癸未時魁罡日辰中有土制癸年月無丁貴夘月金水運七品貴' },
  { hourGanZhi: '癸未', dayZhi: '午', test: (ps, mz) => ['酉', '申', '巳', '亥'].includes(mz) || ['酉', '申', '巳', '亥'].some(z => ps.some(p => p.zhi === z)), verdict: '贵：酉申巳亥年月总领兵戎官至二品，先虚后实', quote: '庚午日癸未時貴酉申巳亥年月總領兵戎官至二品先虛后實' },
  { hourGanZhi: '癸未', dayZhi: '申', test: (_ps, mz) => mz === '酉', verdict: '酉月武贵', quote: '庚申日癸未時酉月武貴初年剥權' },
  { hourGanZhi: '癸未', dayZhi: '申', test: (ps, mz) => (['寅', '午', '戌'].includes(mz) || ['子', '申', '辰'].includes(mz)) && (zhiCount(ps, '寅') + zhiCount(ps, '午') + zhiCount(ps, '戌') >= 1 && zhiCount(ps, '子') + zhiCount(ps, '申') + zhiCount(ps, '辰') >= 1), verdict: '初年剥权；年月寅午戌申子辰二局相参贵', quote: '初年剥權年月寅午戌申子辰二局相參貴' },
  { hourGanZhi: '癸未', dayZhi: '戌', test: (ps, mz) => mz === '戌' || (mz === '辰' && zhiOf(ps, '卯')), verdict: '戌月东方运贵；辰月卯年大贵，秋生最吉', quote: '庚戌日癸未時戌月東方運貴辰月夘年大貴秋生最吉夏須西北運方吉' },
// ── 六庚日甲申时：归禄带财格最纯，己丙与寅柱不见，功名富贵自然臻 ──
  { hourGanZhi: '甲申', dayZhi: '*', verdict: '日禄居时（庚金申上见禄，甲为偏财），柱中不通丙火己寅冲刑，归禄带财格最纯功名富贵自然臻', quote: '庚日甲申時日祿居時庚金申上見祿甲為偏財柱中不通丙火己寅冲刑' },
  { hourGanZhi: '甲申', dayZhi: '子', test: (ps) => ganOf(ps, '甲') && !ganOf(ps, '己') && !ganOf(ps, '丙') && !zhiOf(ps, '寅'), verdict: '时犯日禄见财星、柱无己寅丙富贵双全', quote: '庚子日甲申時時犯日祿見財星柱無己寅丙富貴雙全' },
  { hourGanZhi: '甲申', dayZhi: '子', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz) || ['辰', '戌', '丑', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '辰戌丑未土能生金', quote: '辰戌丑未土能生金' },
  { hourGanZhi: '甲申', dayZhi: '寅', test: (ps, mz) => ['寅', '亥'].includes(mz) || zhiCount(ps, '亥') >= 1, verdict: '寅亥月官至三品', quote: '庚寅日甲申時寅亥月官至三品' },
  { hourGanZhi: '甲申', dayZhi: '辰', test: (ps) => !ganOf(ps, '丙') && !ganOf(ps, '丁') && !zhiOf(ps, '寅') && !zhiOf(ps, '午') && !zhiOf(ps, '戌') && !zhiOf(ps, '巳'), verdict: '日魁罡又归禄俱不喜财官：柱无寅午戌丙丁巳字贵', quote: '庚辰日甲申時日魁罡又歸祿俱不喜財官柱無寅午戌丙丁巳字貴' },
  { hourGanZhi: '甲申', dayZhi: '午', test: (ps) => !ganOf(ps, '丙') && !zhiOf(ps, '巳') && !zhiOf(ps, '寅') && !zhiOf(ps, '午') && !ganOf(ps, '丁'), verdict: '贵：通身旺月无丙巳寅午丁伤破贵', quote: '庚午日甲申時貴通身旺月無丙巳寅午丁傷破貴' },
  { hourGanZhi: '甲申', dayZhi: '申', test: (ps, mz) => !zhiOf(ps, '卯') && !zhiOf(ps, '午') && !zhiOf(ps, '未') && !zhiOf(ps, '戌') && !ganOf(ps, '丙') && !ganOf(ps, '丁'), verdict: '贵无卯午未戌丙丁字；子丑月金水运文贵', quote: '庚申日甲申時貴無夘午未戌丙丁字貴子丑月金水運文貴' },
  { hourGanZhi: '甲申', dayZhi: '戌', test: (ps, mz) => ['寅', '巳', '午', '戌'].includes(mz) || ['寅', '巳', '午', '戌'].some(z => ps.some(p => p.zhi === z)), verdict: '寅巳午戌月妻贤子孝贵（神白经云金水带印生清显）', quote: '庚戌日甲申時寅巳午戌月妻賢子孝貴【神白經云】金水帶印生清顯' },
// ── 六庚日乙酉时：金中相会化真金，柱中无火多刚缺，有火相成贵气荣 ──
  { hourGanZhi: '乙酉', dayZhi: '*', verdict: '气化真金（庚以乙为财辛为刃，酉上财絶刃旺），柱中无火多刚缺，有火相成贵气荣', quote: '庚日乙酉時氣化真金庚以乙為財辛為刃酉上財絶刃旺若化真金柱中' },
  { hourGanZhi: '乙酉', dayZhi: '子', test: (ps, mz) => ganOf(ps, '丙') || ganOf(ps, '丁') || ['巳', '午', '未'].includes(mz) || ['巳', '午', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '主富：月通火气贵，不通平常运通亦称意', quote: '庚子日乙酉時主富月通火氣貴不通平常運通亦稱意' },
  { hourGanZhi: '乙酉', dayZhi: '子', test: (ps, mz) => ['卯', '亥'].includes(mz) || zhiCount(ps, '卯') + zhiCount(ps, '亥') >= 1, verdict: '卯亥年月帅阃', quote: '夘亥年月帥閫' },
  { hourGanZhi: '乙酉', dayZhi: '寅', verdict: '刑：寅午戌吉，申子防暴', quote: '庚寅日乙酉時刑寅午戌吉申子防暴' },
  { hourGanZhi: '乙酉', dayZhi: '辰', test: (ps, mz) => (['寅', '卯', '午', '未'].includes(mz) || ['寅', '卯', '午', '未'].some(z => ps.some(p => p.zhi === z))), verdict: '刑：寅卯午未年月二品权贵；戌亥大贵（神白经云化金）', quote: '庚辰日乙酉時刑寅夘午未年月二品權貴戌亥大貴【神白經云】化金' },
  { hourGanZhi: '乙酉', dayZhi: '午', test: (ps, mz) => ['寅', '午', '戌', '亥', '卯', '未', '巳'].includes(mz) || ['寅', '午', '戌', '亥', '卯', '未', '巳'].some(z => ps.some(p => p.zhi === z)), verdict: '刑中贵：寅午戌亥卯未二局贵，巳亦吉', quote: '庚午日乙酉時刑中貴寅午戌亥夘未二局貴巳亦吉' },
  { hourGanZhi: '乙酉', dayZhi: '申', test: (ps, mz) => ['寅', '午', '戌'].includes(mz) || zhiCount(ps, '午') + zhiCount(ps, '戌') + zhiCount(ps, '寅') >= 1, verdict: '真刑：寅午戌大贵', quote: '庚申日乙酉時真刑寅午戌大貴' },
  { hourGanZhi: '乙酉', dayZhi: '申', test: (ps, mz) => ['巳', '酉', '丑'].includes(mz) || zhiCount(ps, '酉') + zhiCount(ps, '丑') + zhiCount(ps, '巳') >= 1, verdict: '巳酉丑中贵', quote: '巳酉丑中貴' },
  { hourGanZhi: '乙酉', dayZhi: '申', test: (ps, mz) => ['申', '子', '辰'].includes(mz) || zhiCount(ps, '子') + zhiCount(ps, '辰') + zhiCount(ps, '申') >= 1, verdict: '申子辰富', quote: '庚申日乙酉時真刑寅午戌大貴巳酉丑中貴申子辰富亥夘未凋零' },
  { hourGanZhi: '乙酉', dayZhi: '申', test: (ps, mz) => ['亥', '卯', '未'].includes(mz) || zhiCount(ps, '亥') + zhiCount(ps, '卯') + zhiCount(ps, '未') >= 1, verdict: '亥卯未凋零', quote: '亥夘未凋零' },
  { hourGanZhi: '乙酉', dayZhi: '戌', test: (ps, mz) => ['寅', '午', '戌'].includes(mz) || zhiCount(ps, '寅') + zhiCount(ps, '午') + zhiCount(ps, '戌') >= 1, verdict: '刑后发：寅午戌官星明朗贵', quote: '庚戌日乙酉時刑后發寅午戌官星明朗貴' },
  { hourGanZhi: '乙酉', dayZhi: '戌', test: (ps, mz) => ['亥', '卯', '未'].includes(mz) || zhiCount(ps, '亥') + zhiCount(ps, '卯') + zhiCount(ps, '未') >= 1, verdict: '亥卯未富或五六品贵', quote: '亥夘未富或五六品貴' },
  { hourGanZhi: '乙酉', dayZhi: '戌', test: (ps, mz) => ['巳', '酉', '丑'].includes(mz) || zhiCount(ps, '酉') + zhiCount(ps, '丑') + zhiCount(ps, '巳') >= 1, verdict: '巳酉丑亦贵', quote: '巳酉丑亦貴' },

// ── 六庚日丙戌时：金火持争事不祥，身旺月通印绶吉，不通无救祸难当 ──
  { hourGanZhi: '丙戌', dayZhi: '*', verdict: '金火持争（庚以丙为鬼、丙火戊土合局金无气），若通身旺印绶吉，不通无救祸难当', quote: '庚日丙戌時金火持爭庚以丙為鬼丙火戊土合局金無氣若通身旺印夘' },
  { hourGanZhi: '丙戌', dayZhi: '子', seasons: ['春'], test: (ps) => ganOf(ps, '甲') || ganOf(ps, '乙') || zhiOf(ps, '寅') || zhiOf(ps, '卯'), verdict: '春偏官用财吉', quote: '庚子日丙戌時春偏官用財吉' },
  { hourGanZhi: '丙戌', dayZhi: '子', seasons: ['夏'], verdict: '夏煞旺身衰防暴', quote: '夏煞旺身衰防暴' },
  { hourGanZhi: '丙戌', dayZhi: '子', seasons: ['秋'], verdict: '秋身煞俱旺，巳酉丑月西方运吉', quote: '秋身煞俱旺巳酉丑月西' },
  { hourGanZhi: '丙戌', dayZhi: '寅', seasons: ['秋'], test: (ps, mz) => ['申', '子', '辰'].includes(mz) || zhiCount(ps, '申') + zhiCount(ps, '子') + zhiCount(ps, '辰') >= 1, verdict: '申子辰月偏官有制吉', quote: '庚寅日丙戌時申子辰月偏官有制吉' },
  { hourGanZhi: '丙戌', dayZhi: '寅', seasons: ['秋'], verdict: '秋生身煞俱旺有禄权', quote: '秋生身煞俱旺有祿權' },
  { hourGanZhi: '丙戌', dayZhi: '寅', test: (_ps, mz) => mz === '午', verdict: '纯午孤贫无寿', quote: '純午孤貧無壽' },
  { hourGanZhi: '丙戌', dayZhi: '辰', verdict: '时日相冲忧伤妻子：月通金水气贵，木火气重者艰辛贫夭', quote: '庚辰日丙戌時時日相沖憂傷妻子月通金水氣貴木火氣重者艱辛貧夭' },
  { hourGanZhi: '丙戌', dayZhi: '午', test: (ps, mz) => ['申', '酉', '亥', '丑'].includes(mz) || ['申', '酉', '亥', '丑'].some(z => ps.some(p => p.zhi === z)), verdict: '富贵三品', quote: '庚午日丙戌時申酉亥丑富貴三品' },
  { hourGanZhi: '丙戌', dayZhi: '午', test: (ps, mz) => ['巳', '午', '未', '申'].includes(mz) || (zhiCount(ps, '午') + zhiCount(ps, '未') + zhiCount(ps, '巳') >= 1) || ganOf(ps, '壬'), verdict: '巳午未申透出壬字艮坎干方运卿相', quote: '巳午未申透出壬字艮坎干方運卿相' },
  { hourGanZhi: '丙戌', dayZhi: '申', test: (ps, mz) => ['戌', '亥'].includes(mz) || zhiCount(ps, '戌') + zhiCount(ps, '亥') >= 1, verdict: '戌亥年月东南运贵', quote: '庚申日丙戌時戌亥年月東南運貴' },
  { hourGanZhi: '丙戌', dayZhi: '申', test: (_ps, mz) => mz === '申', verdict: '申月大贵', quote: '庚申日丙戌時戌亥年月東南運貴申月大貴' },
  { hourGanZhi: '丙戌', dayZhi: '戌', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz) || zhiCount(ps, '辰') + zhiCount(ps, '丑') + zhiCount(ps, '未') >= 1, verdict: '辰戌丑未月印绶生助吉', quote: '庚戌日丙戌時辰戌丑未月印綬生助吉' },
  { hourGanZhi: '丙戌', dayZhi: '戌', test: (ps, mz) => ['申', '子', '辰'].includes(mz) || zhiCount(ps, '子') >= 1, verdict: '申子辰偏官有制贵', quote: '申子辰偏官有制貴' },
  { hourGanZhi: '丙戌', dayZhi: '戌', test: (ps) => ganOf(ps, '庚') || ganOf(ps, '辛') || zhiOf(ps, '申') || zhiOf(ps, '酉'), verdict: '月通金气不为凶', quote: '月通金氣不' },
// ── 六庚日丁亥时：官星失地自身衰，不通月气难成福，若见魁罡却妙哉 ──
  { hourGanZhi: '丁亥', dayZhi: '*', verdict: '官星失地（庚以甲为财壬为食丁为官，亥上丁火无气壬旺甲生庚金失地），不通月气难成福，若见魁罡却妙哉', quote: '庚日丁亥時庚以甲為財壬為食丁為官亥上丁火無氣壬旺甲生庚金失' },
  { hourGanZhi: '丁亥', dayZhi: '子', verdict: '贵；申子辰月伤官劳碌', quote: '庚子日丁亥時貴申子辰月傷官勞碌' },
  { hourGanZhi: '丁亥', dayZhi: '子', test: (_ps, mz) => mz === '卯', verdict: '卯月金火运五六品贵', quote: '夘月金火運五六品貴' },
  { hourGanZhi: '丁亥', dayZhi: '寅', verdict: '平：初贫中秀末主富旺；辰戌年月贵显', quote: '庚寅日丁亥時平初貧中秀末主富旺辰戌年月貴顯' },
  { hourGanZhi: '丁亥', dayZhi: '寅', test: (ps, mz) => ['申', '酉', '亥', '卯', '巳', '午'].includes(mz) || ['申', '酉', '亥', '卯', '巳', '午'].some(z => ps.some(p => p.zhi === z)), verdict: '申酉亥卯巳午年月平常', quote: '申酉亥夘巳午年月' },
  { hourGanZhi: '丁亥', dayZhi: '辰', test: (ps) => zhiCount(ps, '未') >= 1 || zhiOf(ps, '未'), verdict: '纯未显达', quote: '庚辰日丁亥時純未顯達' },
  { hourGanZhi: '丁亥', dayZhi: '辰', test: (ps, mz) => zhiCount(ps, '亥') + zhiCount(ps, '卯') >= 2 || (mz === '亥' && zhiOf(ps, '卯')), verdict: '亥卯金紫有权', quote: '亥夘金紫有權' },
  { hourGanZhi: '丁亥', dayZhi: '辰', test: (_ps, mz) => mz === '申', verdict: '申月建禄', quote: '庚辰日丁亥時純未顯達己午西北運風憲金紫亥夘金紫有權申月建祿' },
  { hourGanZhi: '丁亥', dayZhi: '辰', test: (ps, mz) => ['巳', '午'].includes(mz) || (mz === '亥' && (zhiOf(ps, '子') || zhiOf(ps, '丑'))), verdict: '己午西北运风宪金紫', quote: '己午西北運風憲金紫' },
  { hourGanZhi: '丁亥', dayZhi: '午', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz) || ['辰', '戌', '丑', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '贵：辰戌丑未月土能生金荣显', quote: '庚午日丁亥時貴辰戌丑未月土能生金榮顯' },
  { hourGanZhi: '丁亥', dayZhi: '午', test: (ps, mz) => ['申', '亥', '酉'].includes(mz) || zhiCount(ps, '申') + zhiCount(ps, '亥') + zhiCount(ps, '酉') >= 1, verdict: '申亥酉月行木火运极品', quote: '申亥酉月行木火運極品' },
  { hourGanZhi: '丁亥', dayZhi: '申', test: (ps, mz) => (['寅', '午', '戌'].includes(mz) || zhiCount(ps, '午') + zhiCount(ps, '戌') + zhiCount(ps, '寅') >= 1) && !['亥', '子', '丑'].includes(mz), verdict: '秋生南运贵显（北运平常）', quote: '庚申日丁亥時秋生南運貴顯北運平常' },
  { hourGanZhi: '丁亥', dayZhi: '戌', test: (ps, mz) => ['辰', '巳', '午'].includes(mz) || zhiCount(ps, '辰') + zhiCount(ps, '巳') + zhiCount(ps, '午') >= 1, verdict: '辰巳午月官煞虽混亦主武贵', quote: '庚戌日丁亥時辰巳午月官煞雖混亦主武貴' },
  { hourGanZhi: '丁亥', dayZhi: '戌', test: (_ps, mz) => mz === '丑', verdict: '丑月西运郎官', quote: '丑月西運郎官' },
  { hourGanZhi: '丁亥', dayZhi: '戌', test: (_ps, mz) => mz === '辰', verdict: '辰月西北运（原文缀贵）', quote: '辰月西北運' },
];

const DIZHI_R = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const GENG_DAY_ZHIS = ['子', '寅', '辰', '午', '申', '戌'];

/** 判定庚日十二时断：时柱匹配→段内（段总纲+日柱细断）语序首条命中 */
export function assessGengRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '庚' || !DIZHI_R.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = GENG_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length || !GENG_DAY_ZHIS.includes(dayZhi)) return null;
  // 排除月支主气（同四季用神口径）；日柱已由调用方单传，不再混入他柱判定
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: '' } : p));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  // 语义：先取该日柱细断（原文逐日柱断语），按语序取第一条命中/兜底；
  // 该日柱仅存在带 test 条目且全不满足时，回落段总纲。
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}

// ===================================================================
// B1827 六乙日十二时断（《三命通会》卷七，sanming_tonghui.txt L2612~2872）
// 语料结构：每时辰段 = 诗诀总纲 → 通则（时干十神论述）→ 六日细断
// （乙丑/乙卯/乙巳/乙未/乙酉/乙亥）→ 命例 → 局名诗诀 → 收束诗。
// 实装口径：verdict+quote 锚定语料原句；命例引证（【】块）、行运细则括注、
// 【一云】异说并存注、编纂性按语（以上六日喜忌大同）诚实不实装。
// ===================================================================

export const YI_DAY_ZHIS = ['丑', '卯', '巳', '未', '酉', '亥'];

export const YI_RI_SHIDUAN_RULES: readonly RishiduanRule[] = [
  // ── 六乙日丙子时：伤官坐贵福不全，柱中不见官刑破 ──
  { hourGanZhi: '丙子', dayZhi: '*', verdict: '伤官坐贵福不全，柱中不见官刑破方是平生贵禄缘（六乙防贵：乙用庚为官庚死于子，见丙为伤，丙暗邀辛化煞为权；柱中不见庚辛无丑绊午冲方成格贵，若有上忌及不通月气无救助者暴恶贫下有疾寿促）', quote: '六乙日生时丙子伤官坐贵福不全柱中不见官刑破方是平生贵禄' },
  { hourGanZhi: '丙子', dayZhi: '丑', verdict: '身弱平常，无午穿冲贤徳温厚；申酉年月风宪，寅子贵显，忌丙癸', quote: '乙丑日丙子时身弱平常无午穿冲贤徳温厚申酉年月风宪寅子贵显忌丙寅己未甲戌己丑等月主凶刑恶死' },
  { hourGanZhi: '丙子', dayZhi: '卯', test: (_ps, mz) => ['辰', '戌', '丑', '未', '亥'].includes(mz), verdict: '年月不见官星者贵', quote: '乙卯日丙子时高辰戌丑未亥年月不见官星贵' },
  { hourGanZhi: '丙子', dayZhi: '巳', verdict: '吉；若己午年月寿促，不然身孤劳碌；纯土财旺生官行西运、子辰行水火运俱二三品贵；申月正官酉月偏官卯月建禄', quote: '乙巳日丙子时吉若己午年月寿促不然身孤劳碌纯土财旺生官行西运子辰行水火运俱二三品贵' },
  { hourGanZhi: '丙子', dayZhi: '未', test: (_ps, mz) => ['子', '亥'].includes(mz), verdict: '大贵（歳运同）', quote: '乙未日丙子时平若子亥年月大贵歳运同' },
  { hourGanZhi: '丙子', dayZhi: '未', verdict: '平；忌己未月刑伤、丙申月身不完死、己丑月破祖恶死', quote: '乙未日丙子时平若子亥年月大贵歳运同忌己未月刑伤丙申月身不完死己丑月破祖恶死' },
  { hourGanZhi: '丙子', dayZhi: '酉', verdict: '贵身孤反覆起倒；月通水气不见辛午亦贵；忌戊寅月大凶、丁巳月破祖贫、己酉月金刃死', quote: '乙酉日丙子时贵身孤反覆起倒月通水气不见辛午亦贵忌戊寅月大凶丁巳月破祖贫己酉月金刃死' },
  { hourGanZhi: '丙子', dayZhi: '亥', verdict: '化青赤主福；生庚辰年月富贵；纯亥成败丑月行南运郎官，己午西运极贫；忌壬辰月刑、乙酉月破祖高贵中恶死', quote: '乙亥日丙子时化青赤主福生庚辰年月富贵纯亥成败丑月行南运郎官己午西运极贫忌壬辰月刑乙酉月破祖髙贵中恶死' },
  { hourGanZhi: '丙子', dayZhi: '*', test: (ps) => !ganOf(ps, '庚') && !ganOf(ps, '辛'), verdict: '时逢六贵局，先险却无凶，早歳难成就，未中财禄丰（柱中不见官刑破方是平生贵禄缘）', quote: '时逢六贵局　　　先险却无凶早歳难成就　　　未中财禄丰' },

  // ── 六乙日丁丑时：食神相助遇财官，月通金气化为福 ──
  { hourGanZhi: '丁丑', dayZhi: '*', verdict: '食神相助遇财官，月通金气化为福，不是寻常下贱人（食防财官：丁为食庚为官己为财，丑中有辛金合局巳土得位）', quote: '六乙日生时丁丑食神相助遇财官月通金气化为福不是寻常下贱' },
  { hourGanZhi: '丁丑', dayZhi: '丑', seasons: ['秋'], verdict: '秋生有权主带疾', quote: '乙丑日丁丑时秋生有权主带疾夏吉冬平春旺贵寿' },
  { hourGanZhi: '丁丑', dayZhi: '丑', seasons: ['夏'], verdict: '夏吉', quote: '乙丑日丁丑时秋生有权主带疾夏吉冬平春旺贵寿' },
  { hourGanZhi: '丁丑', dayZhi: '丑', seasons: ['冬'], verdict: '冬平', quote: '乙丑日丁丑时秋生有权主带疾夏吉冬平春旺贵寿' },
  { hourGanZhi: '丁丑', dayZhi: '丑', seasons: ['春'], verdict: '春旺贵寿', quote: '乙丑日丁丑时秋生有权主带疾夏吉冬平春旺贵寿' },
  { hourGanZhi: '丁丑', dayZhi: '卯', test: (_ps, mz) => mz === '亥', verdict: '亥月身旺见辛偏官，桂有丁制，风宪武职', quote: '乙卯日丁丑时亥月身旺见辛偏官桂有丁制风宪武职' },
  { hourGanZhi: '丁丑', dayZhi: '巳', test: (_ps, mz) => ['亥', '卯', '未', '寅'].includes(mz), verdict: '生亥卯未寅月贵；通金气月有倚托者福重', quote: '乙巳日丁丑时生亥卯未寅月贵通金气月有倚托者福重' },
  { hourGanZhi: '丁丑', dayZhi: '未', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月富', quote: '乙未日丁丑时辰戌丑未月富春寿长秋名利夏贫下冬平常申年月武职' },
  { hourGanZhi: '丁丑', dayZhi: '未', verdict: '春寿长秋名利夏贫下冬平常，申年月武职', quote: '乙未日丁丑时辰戌丑未月富春寿长秋名利夏贫下冬平常申年月武职' },
  { hourGanZhi: '丁丑', dayZhi: '酉', verdict: '若通木气有倚托者显贵；申丑年月亦好，寅亥尤佳', quote: '乙酉日丁丑时若通木气有倚托者显贵申丑年月亦好寅亥尤佳' },
  { hourGanZhi: '丁丑', dayZhi: '亥', test: (_ps, mz) => mz === '亥', verdict: '亥月性急有操持，妻贤子孝，官至六七品', quote: '乙亥日丁丑时亥月性急有操持妻贤子孝官至六七品午月长生年月透' },
  { hourGanZhi: '丁丑', dayZhi: '亥', test: (_ps, mz) => mz === '午', verdict: '午月长生，年月透庚者贵', quote: '乙亥日丁丑时亥月性急有操持妻贤子孝官至六七品午月长生年月透' },
  { hourGanZhi: '丁丑', dayZhi: '*', verdict: '时上财官局：天干透食神，刑冲若早遇，发福定然真；仓库时开乙见丁，食神坐库禄财亲，无匙不作朝中客，也是清闲有福人', quote: '时上财官局　　　天干透食神刑冲若早遇　　　发福定然真' },

  // ── 六乙日戊寅时：败财背禄实伤身，有心无力多成败 ──
  { hourGanZhi: '戊寅', dayZhi: '*', verdict: '败财背禄实伤身，有心无力多成败，止是平常衣禄人（乙用庚为官寅中有丙伤官背禄，用戊巳为财寅中丙彦劫之）', quote: '六乙日生时戊寅　败财背禄实伤身有心无力多成败　止是平常衣禄人' },
  { hourGanZhi: '戊寅', dayZhi: '丑', test: (_ps, mz) => mz === '戌', verdict: '生子年戌月者富贵；辰戌行木火运威权', quote: '乙丑日戊寅时髙生子年戌月者富贵辰戌行木火运威权' },
  { hourGanZhi: '戊寅', dayZhi: '卯', seasons: ['秋'], verdict: '刑中发福，秋生贵', quote: '乙卯日戊寅时刑中发福秋生贵酉年遇辰戌丑未月富卯月建禄午月印生透官印俱吉' },
  { hourGanZhi: '戊寅', dayZhi: '卯', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '酉年遇辰戌丑未月富', quote: '乙卯日戊寅时刑中发福秋生贵酉年遇辰戌丑未月富卯月建禄午月印生透官印俱吉' },
  { hourGanZhi: '戊寅', dayZhi: '卯', verdict: '卯月建禄，午月印生透官印俱吉', quote: '乙卯日戊寅时刑中发福秋生贵酉年遇辰戌丑未月富卯月建禄午月印生透官印俱吉' },
  { hourGanZhi: '戊寅', dayZhi: '巳', verdict: '孤尅平常；若年月申庚正官、丑辛七煞俱贵；辰月北方运吉', quote: '乙巳日戊寅时孤尅平常若年月申庚正官丑辛七煞俱贵辰月北方运吉' },
  { hourGanZhi: '戊寅', dayZhi: '未', seasons: ['春'], verdict: '春生有寿', quote: '乙未日戊寅时春生有寿秋贵显夏平常冬反覆辰戌丑未俱吉歳运同' },
  { hourGanZhi: '戊寅', dayZhi: '未', seasons: ['秋'], verdict: '秋贵显', quote: '乙未日戊寅时春生有寿秋贵显夏平常冬反覆辰戌丑未俱吉歳运同' },
  { hourGanZhi: '戊寅', dayZhi: '未', verdict: '夏平常冬反覆，辰戌丑未俱吉歳运同', quote: '乙未日戊寅时春生有寿秋贵显夏平常冬反覆辰戌丑未俱吉歳运同' },
  { hourGanZhi: '戊寅', dayZhi: '酉', seasons: ['春'], verdict: '春生富', quote: '乙酉日戊寅时春生富夏平秋贵寿促冬吉' },
  { hourGanZhi: '戊寅', dayZhi: '酉', seasons: ['秋'], verdict: '秋贵寿促', quote: '乙酉日戊寅时春生富夏平秋贵寿促冬吉' },
  { hourGanZhi: '戊寅', dayZhi: '酉', verdict: '夏平冬吉', quote: '乙酉日戊寅时春生富夏平秋贵寿促冬吉' },
  { hourGanZhi: '戊寅', dayZhi: '亥', verdict: '春吉夏劳力秋冬贵；子丑年月贵至三品，有起有落寿永', quote: '乙亥日戊寅时春吉夏劳力秋冬贵子丑年月贵至三品有起有落寿永' },
  { hourGanZhi: '戊寅', dayZhi: '*', verdict: '虎卧平原局：行藏恐虑危，正当明月出，光处又云迷（败财背禄柱中排，富贵妻儿刑害，运旺财官发福，运行比煞兴灾）', quote: '虎卧平原局　　　行藏恐虑危正当明月出　　　光处又云迷' },

  // ── 六乙日己卯时：时居日禄财临好旺，通木气贵无疑 ──
  { hourGanZhi: '己卯', dayZhi: '*', verdict: '时居日禄财临好旺，通木气贵无疑，酉土辛重亦可恼（禄入庙堂：乙木逢卯建禄为人秀丽，通木火者贵，见庚辛为伤禄破命患目疾）', quote: '六乙日生逢己卯　时居日禄财临好旺通木气贵无疑　酉土辛重亦可恼' },
  { hourGanZhi: '己卯', dayZhi: '丑', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '若辰戌丑未月金紫贵', quote: '乙丑日己卯时高中年大福春生身太旺孤夏贫秋有疾冬温厚柱不见辛金吉若辰戌丑未月金紫贵' },
  { hourGanZhi: '己卯', dayZhi: '丑', verdict: '高中年大福；春生身太旺孤，夏贫秋有疾冬温厚，柱不见辛金吉', quote: '乙丑日己卯时高中年大福春生身太旺孤夏贫秋有疾冬温厚柱不见辛金吉' },
  { hourGanZhi: '己卯', dayZhi: '卯', seasons: ['春'], verdict: '春生旺为僧道富足', quote: '乙卯日己卯时高春生旺为僧道富足夏平常不见辛金吉秋带疾冬温厚卯丑年月显逹高寿' },
  { hourGanZhi: '己卯', dayZhi: '卯', test: (_ps, mz) => ['卯', '丑'].includes(mz), verdict: '卯丑年月显逹高寿', quote: '乙卯日己卯时高春生旺为僧道富足夏平常不见辛金吉秋带疾冬温厚卯丑年月显逹高寿' },
  { hourGanZhi: '己卯', dayZhi: '卯', verdict: '夏平常不见辛金吉，秋带疾冬温厚', quote: '乙卯日己卯时高春生旺为僧道富足夏平常不见辛金吉秋带疾冬温厚卯丑年月显逹高寿' },
  { hourGanZhi: '己卯', dayZhi: '巳', seasons: ['春'], verdict: '春孤贫', quote: '乙巳日己卯时春孤贫夏平秋带疾冬贵午辰年月地支一路相连尤吉' },
  { hourGanZhi: '己卯', dayZhi: '巳', seasons: ['冬'], verdict: '冬贵', quote: '乙巳日己卯时春孤贫夏平秋带疾冬贵午辰年月地支一路相连尤吉' },
  { hourGanZhi: '己卯', dayZhi: '巳', test: (_ps, mz) => ['午', '辰'].includes(mz), verdict: '午辰年月地支一路相连尤吉', quote: '乙巳日己卯时春孤贫夏平秋带疾冬贵午辰年月地支一路相连尤吉' },
  { hourGanZhi: '己卯', dayZhi: '未', test: (ps) => !ganOf(ps, '庚') && !ganOf(ps, '辛'), verdict: '年月不见庚辛金贵；秋生防地厚薄', quote: '乙未日己卯时年月不见庚辛金贵秋生防地厚薄如生壬戌年月三四品贵' },
  { hourGanZhi: '己卯', dayZhi: '未', test: (_ps, mz) => mz === '戌', verdict: '如生壬戌年月三四品贵', quote: '乙未日己卯时年月不见庚辛金贵秋生防地厚薄如生壬戌年月三四品贵' },
  { hourGanZhi: '己卯', dayZhi: '酉', verdict: '秀，初年破祖中主发财末年孤刑；申丑年月金紫', quote: '乙酉日己卯时秀初年破祖中主发财末年孤刑【一云】主死无塟地申丑年月金紫' },
  { hourGanZhi: '己卯', dayZhi: '亥', test: (ps, mz) => ['寅', '巳'].includes(mz) && !ganOf(ps, '庚') && !ganOf(ps, '辛'), verdict: '生寅巳月不见庚辛，日禄归时格显逹清贵', quote: '乙亥日己卯时生寅巳月不见庚辛日禄归时格显逹清贵纯卯年月高僧羽士戌特逹聪明有财禄' },
  { hourGanZhi: '己卯', dayZhi: '亥', test: (_ps, mz) => mz === '卯', verdict: '纯卯年月高僧羽士', quote: '乙亥日己卯时生寅巳月不见庚辛日禄归时格显逹清贵纯卯年月高僧羽士戌特逹聪明有财禄' },
  { hourGanZhi: '己卯', dayZhi: '亥', test: (_ps, mz) => mz === '戌', verdict: '戌特逹聪明有财禄', quote: '乙亥日己卯时生寅巳月不见庚辛日禄归时格显逹清贵纯卯年月高僧羽士戌特逹聪明有财禄' },
  { hourGanZhi: '己卯', dayZhi: '*', verdict: '日禄在时局：青云折桂枝，若无官破害，名誉四方知（日禄居时格不同，食神则马要相逢，伤官印运皆为吉，官不逢兮禄自丰）', quote: '日禄在时局　　　青云折桂枝若无官破害　　　名誉四方知' },

  // ── 六乙日庚辰时：水白金清化象真，壬从辛酉通官贵 ──
  { hourGanZhi: '庚辰', dayZhi: '*', verdict: '水白金清化象真，壬从辛酉通官贵，却防目疾减精神（妻贤子贵：乙合庚化金，若通申巳酉丑月为人秀丽主贵却防目疾，如不见化以壬为印庚为官辰土癸水合局）', quote: '六乙日生时庚辰　水白金清化象真壬从辛酉通官贵　却防目疾减精神' },
  { hourGanZhi: '庚辰', dayZhi: '丑', verdict: '破祖尅父身弱忌疾；通月气者贵；子申年月天干透甲戊合三竒大贵', quote: '乙丑日庚辰时破祖尅父身弱忌疾通月气者贵子申年月天干透甲戊合三竒大贵' },
  { hourGanZhi: '庚辰', dayZhi: '卯', verdict: '富贵；通火土年月大贵', quote: '乙卯日庚辰时富贵通火土年月大贵【一云】刑后大发【一云】恶死' },
  { hourGanZhi: '庚辰', dayZhi: '巳', verdict: '作事成败，僧道富贵带疾常人刑尅妻子；申子辰卯巳年月贵', quote: '乙巳日庚辰时作事成败僧道富贵带疾常人刑尅妻子申子辰卯巳年月贵' },
  { hourGanZhi: '庚辰', dayZhi: '未', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯月身旺', quote: '乙未日庚辰时亥卯月身旺己申官旺天干透煞印皆贵丑酉纯煞柱有火' },
  { hourGanZhi: '庚辰', dayZhi: '未', test: (_ps, mz) => ['己', '申'].includes(mz), verdict: '己申官旺', quote: '乙未日庚辰时亥卯月身旺己申官旺天干透煞印皆贵丑酉纯煞柱有火' },
  { hourGanZhi: '庚辰', dayZhi: '未', verdict: '天干透煞印皆贵；丑酉纯煞柱有火则吉', quote: '乙未日庚辰时亥卯月身旺己申官旺天干透煞印皆贵丑酉纯煞柱有火' },
  { hourGanZhi: '庚辰', dayZhi: '酉', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子年月干透戊癸贵', quote: '乙酉日庚辰时亥子年月干透戊癸贵寅巳午月官煞有制吉纯酉化金主' },
  { hourGanZhi: '庚辰', dayZhi: '酉', verdict: '寅巳午月官煞有制吉；纯酉化金主贵', quote: '乙酉日庚辰时亥子年月干透戊癸贵寅巳午月官煞有制吉纯酉化金主' },
  { hourGanZhi: '庚辰', dayZhi: '亥', verdict: '不贵则富；若年月癸戊一化申卯两旺，己丑酉防金，行木土运发财', quote: '乙亥日庚辰时不贵则富若年月癸戊一化申卯两旺己丑酉防金行木土运' },
  { hourGanZhi: '庚辰', dayZhi: '*', verdict: '天地化气局：秋生大吉昌，运行东与北，显要岂寻常（乙庚相防贵无疑，隂木阳金正合时，运吉身强无冲破，陞迁自有贵人提）', quote: '天地化气局　　　秋生大吉昌运行东与北　　　显要岂寻常' },

  // ── 六乙日辛巳时：金木交争主不仁，有化月中身旺贵 ──
  { hourGanZhi: '辛巳', dayZhi: '*', verdict: '金木交争主不仁，有化月中身旺贵，不通无化恐伤人（暗金交争是非日有，若通身旺月有倚托化鬼为官行身旺运贵）', quote: '六乙日生时辛巳　金木交争主不仁有化月中身旺贵　不通无化恐伤人' },
  { hourGanZhi: '辛巳', dayZhi: '丑', test: (_ps, mz) => ['寅', '午'].includes(mz), verdict: '生寅午丙丁年月偏官有制作高命', quote: '乙丑日辛巳时先杂后纯生寅午丙丁年月偏官有制作高命防巳申酉丑月官煞重叠多带疾从煞亦吉惟身强主兵权有名誉' },
  { hourGanZhi: '辛巳', dayZhi: '丑', verdict: '先杂后纯；防巳申酉丑月官煞重叠多带疾，从煞亦吉，惟身强主兵权有名誉', quote: '乙丑日辛巳时先杂后纯生寅午丙丁年月偏官有制作高命防巳申酉丑月官煞重叠多带疾从煞亦吉惟身强主兵权有名誉' },
  { hourGanZhi: '辛巳', dayZhi: '卯', seasons: ['春'], verdict: '春生身强煞浅大贵', quote: '乙卯日辛巳时春生身强煞浅大贵夏平常秋官煞旺冬印绶旺俱吉秋不如冬' },
  { hourGanZhi: '辛巳', dayZhi: '卯', verdict: '夏平常；秋官煞旺冬印绶旺俱吉，秋不如冬', quote: '乙卯日辛巳时春生身强煞浅大贵夏平常秋官煞旺冬印绶旺俱吉秋不如冬' },
  { hourGanZhi: '辛巳', dayZhi: '巳', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '巳酉丑月木柔金重主带疾，不然寿促', quote: '乙巳日辛巳时尅妻妻子俱晚若巳酉丑月木柔金重主带疾不然寿促甲巳子巳年月入偏官格西运风宪春月身旺' },
  { hourGanZhi: '辛巳', dayZhi: '巳', test: (ps, mz) => (ganOf(ps, '甲') || ganOf(ps, '己') || ganOf(ps, '子') || ganOf(ps, '巳')) && mz !== undefined, verdict: '甲巳子巳年月入偏官格，西运风宪，春月身旺', quote: '乙巳日辛巳时尅妻妻子俱晚若巳酉丑月木柔金重主带疾不然寿促甲巳子巳年月入偏官格西运风宪春月身旺' },
  { hourGanZhi: '辛巳', dayZhi: '巳', verdict: '尅妻，妻子俱晚', quote: '乙巳日辛巳时尅妻妻子俱晚若巳酉丑月木柔金重主带疾不然寿促甲巳子巳年月入偏官格西运风宪春月身旺' },
  { hourGanZhi: '辛巳', dayZhi: '未', test: (_ps, mz) => mz === '午', verdict: '午月干强武职有名誉', quote: '乙未日辛巳时午月干强武职有名誉亥子印绶吉' },
  { hourGanZhi: '辛巳', dayZhi: '未', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子印绶吉', quote: '乙未日辛巳时午月干强武职有名誉亥子印绶吉' },
  { hourGanZhi: '辛巳', dayZhi: '酉', test: (_ps, mz) => mz === '未', verdict: '若未月生身坐制伏则吉', quote: '乙酉日辛巳时若未月生身坐制伏则吉秋偏官贵酉月行南方运贫不然残疾' },
  { hourGanZhi: '辛巳', dayZhi: '酉', seasons: ['秋'], verdict: '秋偏官贵', quote: '乙酉日辛巳时若未月生身坐制伏则吉秋偏官贵酉月行南方运贫不然残疾' },
  { hourGanZhi: '辛巳', dayZhi: '酉', test: (_ps, mz) => mz === '酉', verdict: '酉月行南方运贫，不然残疾', quote: '乙酉日辛巳时若未月生身坐制伏则吉秋偏官贵酉月行南方运贫不然残疾' },
  { hourGanZhi: '辛巳', dayZhi: '亥', test: (_ps, mz) => ['巳', '午'].includes(mz), verdict: '生巳午月偏官有制', quote: '乙亥日辛巳时生巳午月偏官有制春干强位居风宪秋煞重主残疾' },
  { hourGanZhi: '辛巳', dayZhi: '亥', seasons: ['春'], verdict: '春干强位居风宪', quote: '乙亥日辛巳时生巳午月偏官有制春干强位居风宪秋煞重主残疾' },
  { hourGanZhi: '辛巳', dayZhi: '亥', seasons: ['秋'], verdict: '秋煞重主残疾', quote: '乙亥日辛巳时生巳午月偏官有制春干强位居风宪秋煞重主残疾' },
  { hourGanZhi: '辛巳', dayZhi: '*', verdict: '时上偏官局：临危却有亨，身强逢旺运，离祖贵方成（乙巳相伤逢金木，求名求利常反覆，六亲骨肉有如无，印绶运乡能发福）', quote: '时上偏官局　　　临危却有亨身强逢旺运　　　离祖贵方成' },

  // ── 六乙日壬午时：印绶生身财食聚，月通水木禄丰盈 ──
  { hourGanZhi: '壬午', dayZhi: '*', verdict: '印绶生身财食聚，月通水木禄丰盈，不通月气平常数（印绶学堂：乙木长生在午，见壬为印，用丁为食，巳为财）', quote: '六乙日生时壬午　印绶生身财食聚月通水木禄丰盈　不通月气平常数' },
  { hourGanZhi: '壬午', dayZhi: '丑', seasons: ['春', '夏'], verdict: '春夏多富贵', quote: '乙丑日壬午时春夏多富贵秋冬官印或纯煞透干尤吉' },
  { hourGanZhi: '壬午', dayZhi: '丑', seasons: ['秋', '冬'], verdict: '秋冬官印或纯煞透干尤吉', quote: '乙丑日壬午时春夏多富贵秋冬官印或纯煞透干尤吉' },
  { hourGanZhi: '壬午', dayZhi: '卯', test: (_ps, mz) => mz === '丑', verdict: '丑月入杂气财官', quote: '乙卯日壬午时高丑月入杂气财官申酉月身煞两停俱主显贵纯午酉年月' },
  { hourGanZhi: '壬午', dayZhi: '卯', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉月身煞两停俱主显贵', quote: '乙卯日壬午时高丑月入杂气财官申酉月身煞两停俱主显贵纯午酉年月' },
  { hourGanZhi: '壬午', dayZhi: '卯', verdict: '纯午酉年月透干者凶', quote: '乙卯日壬午时高丑月入杂气财官申酉月身煞两停俱主显贵纯午酉年月' },
  { hourGanZhi: '壬午', dayZhi: '巳', verdict: '吉；春夏富贵秋冬平常', quote: '乙巳日壬午时吉春夏富贵秋冬平常' },
  { hourGanZhi: '壬午', dayZhi: '未', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯身旺', quote: '乙未日壬午时寅卯身旺亥子印旺丑月财官印三奇俱主贵显申月正官' },
  { hourGanZhi: '壬午', dayZhi: '未', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子印旺', quote: '乙未日壬午时寅卯身旺亥子印旺丑月财官印三奇俱主贵显申月正官' },
  { hourGanZhi: '壬午', dayZhi: '未', test: (_ps, mz) => mz === '丑', verdict: '丑月财官印三奇俱主贵显', quote: '乙未日壬午时寅卯身旺亥子印旺丑月财官印三奇俱主贵显申月正官' },
  { hourGanZhi: '壬午', dayZhi: '未', test: (_ps, mz) => mz === '申', verdict: '申月正官', quote: '乙未日壬午时寅卯身旺亥子印旺丑月财官印三奇俱主贵显申月正官' },
  { hourGanZhi: '壬午', dayZhi: '酉', seasons: ['春'], verdict: '春吉', quote: '乙酉日壬午时春吉秋夏平常柱纯乙酉透庚合化或见印助大贵' },
  { hourGanZhi: '壬午', dayZhi: '酉', verdict: '秋夏平常；柱纯乙酉透庚合化或见印助大贵', quote: '乙酉日壬午时春吉秋夏平常柱纯乙酉透庚合化或见印助大贵' },
  { hourGanZhi: '壬午', dayZhi: '亥', seasons: ['春'], verdict: '春身旺', quote: '乙亥日壬午时春身旺夏福厚秋反覆冬吉庆' },
  { hourGanZhi: '壬午', dayZhi: '亥', seasons: ['夏'], verdict: '夏福厚', quote: '乙亥日壬午时春身旺夏福厚秋反覆冬吉庆' },
  { hourGanZhi: '壬午', dayZhi: '亥', seasons: ['冬'], verdict: '冬吉庆', quote: '乙亥日壬午时春身旺夏福厚秋反覆冬吉庆' },
  { hourGanZhi: '壬午', dayZhi: '亥', seasons: ['秋'], verdict: '秋反覆', quote: '乙亥日壬午时春身旺夏福厚秋反覆冬吉庆' },
  { hourGanZhi: '壬午', dayZhi: '*', verdict: '印绶临时局：其中遇食神，时来身显逹，运拙阻功名（月通水木贵人钦，运行官旺无冲破，家业丰隆事称心）', quote: '印绶临时局　　　其中遇食神时来身显逹　　　运拙阻功名' },

  // ── 六乙日癸未时：入墓之中遇倒伤，马劣财微食见尅 ──
  { hourGanZhi: '癸未', dayZhi: '*', verdict: '入墓之中遇倒伤，马劣财微食见尅，一生衣禄主平常（乙以癸为倒食，未中丁火食神巳土偏财破癸，癸倒未中丁火）', quote: '六乙日生时癸未　入墓之中遇倒伤马劣财微食见尅　一生衣禄主平常' },
  { hourGanZhi: '癸未', dayZhi: '丑', verdict: '凶刑孤独；年月通土气吉', quote: '乙丑日癸未时凶刑孤独年月通土气吉【一云】始杂后纯' },
  { hourGanZhi: '癸未', dayZhi: '卯', test: (_ps, mz) => ['午', '未'].includes(mz), verdict: '午未年月贵，春尤贵', quote: '乙卯日癸未时改祖离亲就妻为家午未年月贵春尤贵' },
  { hourGanZhi: '癸未', dayZhi: '卯', seasons: ['春'], verdict: '春尤贵（改祖离亲就妻为家）', quote: '乙卯日癸未时改祖离亲就妻为家午未年月贵春尤贵' },
  { hourGanZhi: '癸未', dayZhi: '卯', verdict: '改祖离亲就妻为家', quote: '乙卯日癸未时改祖离亲就妻为家午未年月贵春尤贵' },
  { hourGanZhi: '癸未', dayZhi: '巳', test: (_ps, mz) => mz === '午', verdict: '纯午三品贵', quote: '乙巳日癸未时不贵则富先难后易纯午三品贵辰戌丑月俱吉' },
  { hourGanZhi: '癸未', dayZhi: '巳', test: (_ps, mz) => ['辰', '戌', '丑'].includes(mz), verdict: '辰戌丑月俱吉', quote: '乙巳日癸未时不贵则富先难后易纯午三品贵辰戌丑月俱吉' },
  { hourGanZhi: '癸未', dayZhi: '巳', verdict: '不贵则富，先难后易', quote: '乙巳日癸未时不贵则富先难后易纯午三品贵辰戌丑月俱吉' },
  { hourGanZhi: '癸未', dayZhi: '未', seasons: ['春'], verdict: '春身旺刑伤', quote: '乙未日癸未时春身旺刑伤秋官煞旺科名有分冬安稳夏平常' },
  { hourGanZhi: '癸未', dayZhi: '未', seasons: ['秋'], verdict: '秋官煞旺科名有分', quote: '乙未日癸未时春身旺刑伤秋官煞旺科名有分冬安稳夏平常' },
  { hourGanZhi: '癸未', dayZhi: '未', seasons: ['冬'], verdict: '冬安稳', quote: '乙未日癸未时春身旺刑伤秋官煞旺科名有分冬安稳夏平常' },
  { hourGanZhi: '癸未', dayZhi: '未', seasons: ['夏'], verdict: '夏平常', quote: '乙未日癸未时春身旺刑伤秋官煞旺科名有分冬安稳夏平常' },
  { hourGanZhi: '癸未', dayZhi: '酉', seasons: ['春'], verdict: '春身旺吉', quote: '乙酉日癸未时身坐煞春身旺吉夏身弱煞衰贫秋煞旺身能从化贵冬平' },
  { hourGanZhi: '癸未', dayZhi: '酉', seasons: ['秋'], verdict: '秋煞旺身能从化贵', quote: '乙酉日癸未时身坐煞春身旺吉夏身弱煞衰贫秋煞旺身能从化贵冬平' },
  { hourGanZhi: '癸未', dayZhi: '酉', seasons: ['夏'], verdict: '夏身弱煞衰贫', quote: '乙酉日癸未时身坐煞春身旺吉夏身弱煞衰贫秋煞旺身能从化贵冬平' },
  { hourGanZhi: '癸未', dayZhi: '酉', seasons: ['冬'], verdict: '冬平常', quote: '乙酉日癸未时身坐煞春身旺吉夏身弱煞衰贫秋煞旺身能从化贵冬平' },
  { hourGanZhi: '癸未', dayZhi: '亥', test: (_ps, mz) => ['申'].includes(mz), verdict: '申月官旺贵', quote: '乙亥日癸未时春木旺刑伤妻子申月官旺贵酉煞旺年月有火则吉午未' },
  { hourGanZhi: '癸未', dayZhi: '亥', test: (_ps, mz) => ['酉'].includes(mz), verdict: '酉煞旺年月有火则吉，午未亦然', quote: '乙亥日癸未时春木旺刑伤妻子申月官旺贵酉煞旺年月有火则吉午未' },
  { hourGanZhi: '癸未', dayZhi: '亥', seasons: ['春'], verdict: '春木旺刑伤妻子', quote: '乙亥日癸未时春木旺刑伤妻子申月官旺贵酉煞旺年月有火则吉午未' },
  { hourGanZhi: '癸未', dayZhi: '*', verdict: '六乙日墓局：身旺用财官四柱无伤尅，功名不等闲（离祖不成家，有刑尅害多成败，运吉如添锦上花）', quote: '六乙日墓局　　　身旺用财官四柱无伤尅　　　功名不等闲' },

  // ── 六乙日甲申时：官星得印位生成，月中通气无冲破 ──
  { hourGanZhi: '甲申', dayZhi: '*', verdict: '官星得印位生成，月中通气无冲破，必定荣华仕路人（官印生身：乙用庚为官壬为印，申上庚旺壬生，身有倚托通金水月运者贵，不通身弱官重）', quote: '六乙日生时甲申　官星得印位生成月中通气无冲破　必定荣华仕路人' },
  { hourGanZhi: '甲申', dayZhi: '丑', test: (ps, mz) => ['子', '辰'].includes(mz) && !ganOf(ps, '己') && !ganOf(ps, '丁'), verdict: '纯子辰年月行东南运大贵', quote: '乙丑日甲申时高纯子辰年月行东南运大贵己酉丑贵中防凶午未纯吉亥卯亦吉余月平平' },
  { hourGanZhi: '甲申', dayZhi: '丑', test: (_ps, mz) => ['己', '酉', '丑'].includes(mz), verdict: '己酉丑贵中防凶', quote: '乙丑日甲申时高纯子辰年月行东南运大贵己酉丑贵中防凶午未纯吉亥卯亦吉余月平平' },
  { hourGanZhi: '甲申', dayZhi: '丑', test: (_ps, mz) => ['午', '未', '亥', '卯'].includes(mz), verdict: '午未纯吉，亥卯亦吉', quote: '乙丑日甲申时高纯子辰年月行东南运大贵己酉丑贵中防凶午未纯吉亥卯亦吉余月平平' },
  { hourGanZhi: '甲申', dayZhi: '卯', test: (_ps, mz) => ['水'].includes(mz) || ['亥', '子'].includes(mz), verdict: '化贵：月通水气无伤破者贵，不然富', quote: '乙卯日甲申时化贵月通水气无伤破者贵不然富' },
  { hourGanZhi: '甲申', dayZhi: '卯', verdict: '化贵，月通水气无伤破者贵不然富', quote: '乙卯日甲申时化贵月通水气无伤破者贵不然富' },
  { hourGanZhi: '甲申', dayZhi: '巳', seasons: ['春'], verdict: '春聪明显逹官至四品（身强官旺）', quote: '乙巳日甲申时身强官旺春聪明显逹官至四品夏身心劳碌秋冬眼疾午年月行财运贵' },
  { hourGanZhi: '甲申', dayZhi: '巳', seasons: ['夏'], verdict: '夏身心劳碌', quote: '乙巳日甲申时身强官旺春聪明显逹官至四品夏身心劳碌秋冬眼疾午年月行财运贵' },
  { hourGanZhi: '甲申', dayZhi: '巳', seasons: ['秋', '冬'], verdict: '秋冬眼疾', quote: '乙巳日甲申时身强官旺春聪明显逹官至四品夏身心劳碌秋冬眼疾午年月行财运贵' },
  { hourGanZhi: '甲申', dayZhi: '巳', test: (_ps, mz) => mz === '午', verdict: '午年月行财运贵', quote: '乙巳日甲申时身强官旺春聪明显逹官至四品夏身心劳碌秋冬眼疾午年月行财运贵' },
  { hourGanZhi: '甲申', dayZhi: '未', test: (_ps, mz) => ['未', '酉', '亥'].includes(mz), verdict: '生未酉亥月聪俊特逹官至二三品', quote: '乙未日甲申时生未酉亥月聪俊特逹官至二三品丙丁寅午卯酉年月伤食制煞权贵' },
  { hourGanZhi: '甲申', dayZhi: '未', test: (ps, mz) => ['丙', '丁'].includes(ganOf(ps, '丙') ? '丙' : ganOf(ps, '丁') ? '丁' : '无') || ['寅', '午', '卯', '酉'].includes(mz), verdict: '丙丁寅午卯酉年月伤食制煞权贵', quote: '乙未日甲申时生未酉亥月聪俊特逹官至二三品丙丁寅午卯酉年月伤食制煞权贵' },
  { hourGanZhi: '甲申', dayZhi: '酉', verdict: '官煞混杂，若柱丁火制煞留官则吉；亥卯未酉年月武职极品不久，行东南方运大贵', quote: '乙酉日甲申时官煞混杂若柱丁火制煞留官则吉亥卯未酉年月武职极品不久行东南方运大贵' },
  { hourGanZhi: '甲申', dayZhi: '亥', verdict: '时落空亡主少子；秋生官居六卿，亥卯午未月俱吉', quote: '乙亥日甲申时时落空亡主少子秋生官居六卿亥卯午未月俱吉【神白经云】通乙庚之化主厚福' },
  { hourGanZhi: '甲申', dayZhi: '*', verdict: '长生驿马局：天福主文章，金土运乡吉，功名不可量（长生驿马内相亲，贵人天乙来相助，释却褐衣入紫宸）', quote: '长生驿马局　　　天福主文章金土运乡吉　　　功名不可量' },

  // ── 六乙日乙酉时：得逢金局火为竒，用神遇木重重见 ──
  { hourGanZhi: '乙酉', dayZhi: '*', verdict: '得逢金局火为竒，用神遇木重重见，鬼絶寿伤反无依（身絶鬼旺：乙以辛为鬼酉上辛旺乙絶，若通巳酉丑月化金局者贵）', quote: '六乙日生时乙酉　得逢金局火为竒用神遇木重重见　鬼絶寿伤反无依' },
  { hourGanZhi: '乙酉', dayZhi: '丑', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '生巳酉丑月合金局更行西运大贵', quote: '乙丑日乙酉时高生巳酉丑月合金局更行西运大贵寅午戌月贫下亥卯未月吉纯子年月行南运一二品贵寅月火' },
  { hourGanZhi: '乙酉', dayZhi: '丑', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月贫下', quote: '乙丑日乙酉时高生巳酉丑月合金局更行西运大贵寅午戌月贫下亥卯未月吉纯子年月行南运一二品贵寅月火' },
  { hourGanZhi: '乙酉', dayZhi: '丑', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未月吉', quote: '乙丑日乙酉时高生巳酉丑月合金局更行西运大贵寅午戌月贫下亥卯未月吉纯子年月行南运一二品贵寅月火' },
  { hourGanZhi: '乙酉', dayZhi: '丑', test: (_ps, mz) => mz === '子', verdict: '纯子年月行南运一二品贵', quote: '乙丑日乙酉时高生巳酉丑月合金局更行西运大贵寅午戌月贫下亥卯未月吉纯子年月行南运一二品贵寅月火' },
  { hourGanZhi: '乙酉', dayZhi: '卯', test: (ps, mz) => ['巳', '酉', '丑', '申', '庚'].some(k => mz === k || ganOf(ps, k)), verdict: '月通金局者贵', quote: '乙卯日乙酉时月通金局者贵未寅年月官至一二品' },
  { hourGanZhi: '乙酉', dayZhi: '卯', test: (_ps, mz) => ['未', '寅'].includes(mz), verdict: '未寅年月官至一二品', quote: '乙卯日乙酉时月通金局者贵未寅年月官至一二品' },
  { hourGanZhi: '乙酉', dayZhi: '巳', seasons: ['春'], verdict: '春吉', quote: '乙巳日乙酉时春吉夏伤官有制好秋木弱金重夭不然有疾冬福厚亦夭' },
  { hourGanZhi: '乙酉', dayZhi: '巳', seasons: ['夏'], verdict: '夏伤官有制好', quote: '乙巳日乙酉时春吉夏伤官有制好秋木弱金重夭不然有疾冬福厚亦夭' },
  { hourGanZhi: '乙酉', dayZhi: '巳', seasons: ['秋'], verdict: '秋木弱金重夭，不然有疾', quote: '乙巳日乙酉时春吉夏伤官有制好秋木弱金重夭不然有疾冬福厚亦夭' },
  { hourGanZhi: '乙酉', dayZhi: '巳', seasons: ['冬'], verdict: '冬福厚亦夭', quote: '乙巳日乙酉时春吉夏伤官有制好秋木弱金重夭不然有疾冬福厚亦夭' },
  { hourGanZhi: '乙酉', dayZhi: '未', test: (_ps, mz) => mz === '申', verdict: '拱贵格有申填实则非', quote: '乙未日乙酉时拱贵格无刑破者贵有申填实则非' },
  { hourGanZhi: '乙酉', dayZhi: '未', test: (ps, mz) => !ganOf(ps, '申') && !['申'].includes(mz) && !['亥', '卯'].includes(mz), verdict: '拱贵格无刑破者贵，有申填实则非', quote: '乙未日乙酉时拱贵格无刑破者贵有申填实则非亥卯月行西运贵【一云】旺中有刑' },
  { hourGanZhi: '乙酉', dayZhi: '未', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯月行西运贵', quote: '乙未日乙酉时拱贵格无刑破者贵有申填实则非亥卯月行西运贵【一云】旺中有刑' },
  { hourGanZhi: '乙酉', dayZhi: '酉', test: (ps, mz) => ['火', '土'].includes(mz) || ['丙', '丁', '戊', '己'].some(g => ganOf(ps, g)) || ['午', '戌', '未'].includes(mz), verdict: '旺处自刑，年月火土重主灾', quote: '乙酉日乙酉时旺处自刑年月火土重主灾若通月气透出印食行火木运大贵地支纯酉化成金象但带印绶贵不可言' },
  { hourGanZhi: '乙酉', dayZhi: '酉', verdict: '若通月气透出印食行火木运大贵；地支纯酉化成金象但带印绶贵不可言', quote: '乙酉日乙酉时旺处自刑年月火土重主灾若通月气透出印食行火木运大贵地支纯酉化成金象但带印绶贵不可言' },
  { hourGanZhi: '乙酉', dayZhi: '亥', test: (_ps, mz) => mz === '寅', verdict: '春生仁寿格贵；寅月行金火运大贵', quote: '乙亥日乙酉时春生仁寿格贵寅月行金火运大贵' },
  { hourGanZhi: '乙酉', dayZhi: '亥', seasons: ['春'], verdict: '春生仁寿格贵', quote: '乙亥日乙酉时春生仁寿格贵寅月行金火运大贵' },
  { hourGanZhi: '乙酉', dayZhi: '*', verdict: '顺水行船局：长江逐日流，煞降身旺吉，财禄任贪求（日干是乙时临酉，假煞为权身旺竒，身弱遇官徒费力，功名须待运通时）', quote: '顺水行船局　　　长江逐日流煞降身旺吉　　　财禄任贪求' },

  // ── 六乙日丙戌时：鬼败临身有损伤，若不气通身旺月 ──
  { hourGanZhi: '丙戌', dayZhi: '*', verdict: '鬼败临身有损伤，若不气通身旺月，孤贫劳碌苦难当（乙用庚为官见丙背禄，戌中有辛余气丙丁库食神制煞，若柱透庚伤官见官为祸百端）', quote: '六乙日生时丙戌　鬼败临身有损伤若不气通身旺月　孤贫劳碌苦难当' },
  { hourGanZhi: '丙戌', dayZhi: '丑', seasons: ['春'], verdict: '春身旺吉', quote: '乙丑日丙戌时春身旺吉夏伤官太重秋劳力辛苦冬亥子印绶带伤官极贵戌月木火运七品贵纯戍年月天干透庚' },
  { hourGanZhi: '丙戌', dayZhi: '丑', seasons: ['夏'], verdict: '夏伤官太重', quote: '乙丑日丙戌时春身旺吉夏伤官太重秋劳力辛苦冬亥子印绶带伤官极贵戌月木火运七品贵纯戍年月天干透庚' },
  { hourGanZhi: '丙戌', dayZhi: '丑', seasons: ['秋'], verdict: '秋劳力辛苦', quote: '乙丑日丙戌时春身旺吉夏伤官太重秋劳力辛苦冬亥子印绶带伤官极贵戌月木火运七品贵纯戍年月天干透庚' },
  { hourGanZhi: '丙戌', dayZhi: '丑', seasons: ['冬'], verdict: '冬亥子印绶带伤官极贵', quote: '乙丑日丙戌时春身旺吉夏伤官太重秋劳力辛苦冬亥子印绶带伤官极贵戌月木火运七品贵纯戍年月天干透庚' },
  { hourGanZhi: '丙戌', dayZhi: '丑', test: (_ps, mz) => mz === '戌', verdict: '戌月木火运七品贵；纯戌年月天干透庚凶', quote: '乙丑日丙戌时春身旺吉夏伤官太重秋劳力辛苦冬亥子印绶带伤官极贵戌月木火运七品贵纯戍年月天干透庚' },
  { hourGanZhi: '丙戌', dayZhi: '卯', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯月行西运六七品贵', quote: '乙卯日丙戌时寅卯月行西运六七品贵子月印绶丑月杂气刑出财官俱贵' },
  { hourGanZhi: '丙戌', dayZhi: '卯', test: (_ps, mz) => mz === '子', verdict: '子月印绶', quote: '乙卯日丙戌时寅卯月行西运六七品贵子月印绶丑月杂气刑出财官俱贵' },
  { hourGanZhi: '丙戌', dayZhi: '卯', test: (_ps, mz) => mz === '丑', verdict: '丑月杂气刑出财官俱贵', quote: '乙卯日丙戌时寅卯月行西运六七品贵子月印绶丑月杂气刑出财官俱贵' },
  { hourGanZhi: '丙戌', dayZhi: '巳', verdict: '吉；丑戌未年月风宪六卿，亥月行东运翰院清贵', quote: '乙巳日丙戌时吉丑戌未年月风宪六卿亥月行东运翰院清贵' },
  { hourGanZhi: '丙戌', dayZhi: '未', test: (_ps, mz) => ['卯', '午', '未', '戌'].includes(mz), verdict: '卯午未戌年月贵显', quote: '乙未日丙戌时旺处凶卯午未戌年月贵显' },
  { hourGanZhi: '丙戌', dayZhi: '未', verdict: '旺处凶', quote: '乙未日丙戌时旺处凶卯午未戌年月贵显' },
  { hourGanZhi: '丙戌', dayZhi: '酉', seasons: ['春'], verdict: '春身旺大贵', quote: '乙酉日丙戌时春身旺冬印旺大贵夏己午秋酉戌俱贵亦防天干何如丁未甲辰生计辛苦一生遇贵丑月刑戌吉' },
  { hourGanZhi: '丙戌', dayZhi: '酉', seasons: ['冬'], verdict: '冬印旺大贵', quote: '乙酉日丙戌时春身旺冬印旺大贵夏己午秋酉戌俱贵亦防天干何如丁未甲辰生计辛苦一生遇贵丑月刑戌吉' },
  { hourGanZhi: '丙戌', dayZhi: '酉', test: (_ps, mz) => ['己', '午', '酉', '戌'].includes(mz), verdict: '夏己午秋酉戌俱贵（亦防天干何如）', quote: '乙酉日丙戌时春身旺冬印旺大贵夏己午秋酉戌俱贵亦防天干何如丁未甲辰生计辛苦一生遇贵丑月刑戌吉' },
  { hourGanZhi: '丙戌', dayZhi: '酉', test: (_ps, mz) => mz === '丑', verdict: '丑月刑戌吉', quote: '乙酉日丙戌时春身旺冬印旺大贵夏己午秋酉戌俱贵亦防天干何如丁未甲辰生计辛苦一生遇贵丑月刑戌吉' },
  { hourGanZhi: '丙戌', dayZhi: '亥', verdict: '血疾；亥子卯未寅月遇贵发福，天干透财伤官生财尤吉', quote: '乙亥日丙戌时血疾亥子卯未寅月遇贵发福天干透财伤官生财尤吉' },
  { hourGanZhi: '丙戌', dayZhi: '*', verdict: '枯木相逢局：逢春叶更生，晚年方得地，花发再重荣（火库藏辛遇丑乃吉昌，若也运逢凶尅害，算来此命且如常）', quote: '枯木相逢局　　　逢春叶更生晚年方得地　　　花发再重荣' },

  // ── 六乙日丁亥时：食神印绶亦奇哉，月气水土无财贵 ──
  { hourGanZhi: '丁亥', dayZhi: '*', verdict: '食神印绶亦奇哉，月气水土无财贵，切忌伤妻与子灾（死处逢生：乙木死亥却壬水为生气印绶，乙用丁为食亥中丁坐无气，喜甲木生助丁食为福）', quote: '六乙日生丁亥时　食神印绶亦奇哉月气水土无财贵　切忌伤妻与子灾' },
  { hourGanZhi: '丁亥', dayZhi: '丑', test: (ps, mz) => ['壬', '子', '申', '未', '卯'].some(k => mz === k || ganOf(ps, k)), verdict: '秀，生壬子申未卯月干透财印者才徳兼全职在风宪', quote: '乙丑日丁亥时秀生壬子申未卯月干透财印者才徳兼全职在风宪年月干支纯金身衰煞旺主凶死' },
  { hourGanZhi: '丁亥', dayZhi: '丑', test: (ps) => ganOf(ps, '辛') && ganOf(ps, '庚') !== undefined, verdict: '年月干支纯金身衰煞旺主凶死', quote: '乙丑日丁亥时秀生壬子申未卯月干透财印者才徳兼全职在风宪年月干支纯金身衰煞旺主凶死' },
  { hourGanZhi: '丁亥', dayZhi: '卯', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '巳酉丑月偏官', quote: '乙卯日丁亥时巳酉丑月偏官申月正官俱贵亥月东南运风宪未月三合木局大贵' },
  { hourGanZhi: '丁亥', dayZhi: '卯', test: (_ps, mz) => mz === '申', verdict: '申月正官俱贵', quote: '乙卯日丁亥时巳酉丑月偏官申月正官俱贵亥月东南运风宪未月三合木局大贵' },
  { hourGanZhi: '丁亥', dayZhi: '卯', test: (_ps, mz) => mz === '亥', verdict: '亥月东南运风宪', quote: '乙卯日丁亥时巳酉丑月偏官申月正官俱贵亥月东南运风宪未月三合木局大贵' },
  { hourGanZhi: '丁亥', dayZhi: '卯', test: (_ps, mz) => mz === '未', verdict: '未月三合木局大贵', quote: '乙卯日丁亥时巳酉丑月偏官申月正官俱贵亥月东南运风宪未月三合木局大贵' },
  { hourGanZhi: '丁亥', dayZhi: '巳', test: (_ps, mz) => mz === '卯', verdict: '卯月西北运五品贵', quote: '乙巳日丁亥时吉卯月西北运五品贵通月气南方运中贵年月干透丁壬支坐卯酉寅辰者大贵' },
  { hourGanZhi: '丁亥', dayZhi: '巳', test: (ps, mz) => ganOf(ps, '丁') || ganOf(ps, '壬') || ['卯', '酉', '寅', '辰'].includes(mz), verdict: '年月干透丁壬、支坐卯酉寅辰者大贵', quote: '乙巳日丁亥时吉卯月西北运五品贵通月气南方运中贵年月干透丁壬支坐卯酉寅辰者大贵' },
  { hourGanZhi: '丁亥', dayZhi: '巳', verdict: '吉；通月气南方运中贵', quote: '乙巳日丁亥时吉卯月西北运五品贵通月气南方运中贵年月干透丁壬支坐卯酉寅辰者大贵' },
  { hourGanZhi: '丁亥', dayZhi: '未', test: (_ps, mz) => ['子', '亥'].includes(mz), verdict: '贵，子亥年月公侯', quote: '乙未日丁亥时贵子亥年月公侯春生行西运郎官酉孤贵年月木火主发髙科水土金与日干合化有用者俱吉' },
  { hourGanZhi: '丁亥', dayZhi: '未', seasons: ['春'], verdict: '春生行西运郎官', quote: '乙未日丁亥时贵子亥年月公侯春生行西运郎官酉孤贵年月木火主发髙科水土金与日干合化有用者俱吉' },
  { hourGanZhi: '丁亥', dayZhi: '未', test: (_ps, mz) => mz === '酉', verdict: '酉孤贵', quote: '乙未日丁亥时贵子亥年月公侯春生行西运郎官酉孤贵年月木火主发髙科水土金与日干合化有用者俱吉' },
  { hourGanZhi: '丁亥', dayZhi: '未', verdict: '年月木火主发髙科；水土金与日干合化有用者俱吉', quote: '乙未日丁亥时贵子亥年月公侯春生行西运郎官酉孤贵年月木火主发髙科水土金与日干合化有用者俱吉' },
  { hourGanZhi: '丁亥', dayZhi: '酉', test: (ps, mz) => ['巳', '酉', '丑', '申', '庚', '辛'].some(k => mz === k || ganOf(ps, k)), verdict: '月通金局行水运大贵', quote: '乙酉日丁亥时月通金局行水运大贵通木气发逹土气称意' },
  { hourGanZhi: '丁亥', dayZhi: '酉', verdict: '通木气发逹，土气称意', quote: '乙酉日丁亥时月通金局行水运大贵通木气发逹土气称意' },
  { hourGanZhi: '丁亥', dayZhi: '亥', test: (ps, mz) => ['寅', '卯'].includes(mz) && ganOf(ps, '戊') !== undefined, verdict: '有财自刑：寅卯身旺天干透财者富', quote: '乙亥日丁亥时有财自刑寅卯身旺天干透财者富辰丑行金火运贵亥子申官印双清更辅以财大贵' },
  { hourGanZhi: '丁亥', dayZhi: '亥', test: (_ps, mz) => ['辰', '丑'].includes(mz), verdict: '辰丑行金火运贵', quote: '乙亥日丁亥时有财自刑寅卯身旺天干透财者富辰丑行金火运贵亥子申官印双清更辅以财大贵' },
  { hourGanZhi: '丁亥', dayZhi: '亥', test: (ps, mz) => ['亥', '子', '申'].includes(mz) && (ganOf(ps, '壬') || ganOf(ps, '庚')), verdict: '亥子申官印双清更辅以财大贵', quote: '乙亥日丁亥时有财自刑寅卯身旺天干透财者富辰丑行金火运贵亥子申官印双清更辅以财大贵' },
  { hourGanZhi: '丁亥', dayZhi: '*', verdict: '时逢印食局：功名不可量，贵人相聚防，富贵坐朝堂（时上生逢亥与丁，食神乙木遇长生，月气相扶为最贵，身衰无倚是常人）', quote: '时逢印食局　　　功名不可量贵人相聚防　　　富贵坐朝堂' },

];

// B1827 六乙日十二时断判定：乙日主 + 日支∈{丑卯巳未酉亥} + 月支为地支
export function assessYiRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '乙' || !YI_DAY_ZHIS.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = YI_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length) return null;
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: p.zhi } : p));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}

// ===================================================================
// B1829（三百八十三）六丙日十二时断（卷七 L2873~L3132，12 段 × 6 丙日柱）
// 语料：《三命通会》六丙日戊子/己丑/庚寅/辛卯(卯时)/壬辰/癸巳/甲午/
//       乙未/丙申/丁酉/戊戌/己亥时断。
// 口径：丙日主（日支∈{子寅辰午申戌}）× 时柱十二干支。
// 每段：段总纲（dayZhi '*'，通则）+ 六日柱细断（季节/月支/干支组合条件）。
// 不实装（诚实登记）：命例引证（【】块：董玘/应大猷/邹应辰/毛伯知/
// 顔子亚圣/曹学程/郑岳/费宷/王铎/夏言/许天锡/倪元璐/林廷机/王琼/
// 莫状/马自强/林廷防/王锡爵/傅宗龙/游振徳/顾鼎臣/明光宗/贾似道/
// 张敬脩/邵宝/李冲奎/赵秉忠/张宪/李廷相/韩邦彦/张瀚/王以旂/郭持平/
// 臧尔劝等）、神白经引注、诗诀收束局名（食神迎马局/时上财神局/
// 丙辛化水局/炎火销金局/时上食神局/天乙扶官局/炎火添柴局/未时正印局/
// 官旺长生局/辰为官库局/日禄归时局等）、行运吉凶细则（verdict 括注除外）。
// ===================================================================

export const BING_DAY_ZHIS = ['子', '寅', '辰', '午', '申', '戌'];

export const BING_RI_SHIDUAN_RULES: readonly RishiduanRule[] = [

  { hourGanZhi: '戊子', dayZhi: '子', test: (_ps, mz) => ['寅', '巳', '卯', '未'].includes(mz), verdict: '寅巳卯未月木能生火，大贵', quote: '寅巳卯未月木能生火大贵' },

  { hourGanZhi: '戊子', dayZhi: '子', seasons: ['冬'], verdict: '冬月丙火无气，贫夭', quote: '冬月丙火无气贫夭' },

  { hourGanZhi: '戊子', dayZhi: '子', test: (_ps, mz) => mz === '戌', verdict: '戌月行火土运，五六品贵', quote: '戌月行火土运五六品贵' },

  { hourGanZhi: '戊子', dayZhi: '子', test: (ps, mz) => mz === '巳' && ganOf(ps, '丁'), verdict: '忌丁巳月，夭', quote: '忌丁巳月夭' },

  { hourGanZhi: '戊子', dayZhi: '子', test: (_ps, mz) => mz === '酉', verdict: '巳酉月破家失土身贱', quote: '巳酉月破家失土身贱' },

  { hourGanZhi: '戊子', dayZhi: '寅', test: (_ps, mz) => ['卯', '丑'].includes(mz), verdict: '生卯丑月清贵', quote: '生卯丑月清贵' },

  { hourGanZhi: '戊子', dayZhi: '寅', test: (_ps, mz) => ['寅', '戌'].includes(mz), verdict: '寅戌平常', quote: '寅戌平常夏月身旺' },

  { hourGanZhi: '戊子', dayZhi: '寅', test: (ps, mz) => mz === '巳' && ganOf(ps, '癸'), verdict: '忌癸巳月刑', quote: '忌癸巳月刑' },

  { hourGanZhi: '戊子', dayZhi: '寅', test: (ps, mz) => mz === '亥' && ganOf(ps, '癸'), verdict: '癸亥月恶死', quote: '癸亥月恶死' },

  { hourGanZhi: '戊子', dayZhi: '寅', test: (_ps, mz) => ['巳', '酉'].includes(mz), verdict: '巳酉月大败', quote: '巳酉月大败' },

  { hourGanZhi: '戊子', dayZhi: '寅', seasons: ['夏'], test: (ps) => ganOf(ps, '壬') || ganOf(ps, '癸') || ganOf(ps, '庚') || ganOf(ps, '辛'), verdict: '夏月身旺柱有水金方吉', quote: '夏月身旺柱有水金方吉' },



  { hourGanZhi: '戊子', dayZhi: '辰', test: (ps) => ganOf(ps, '壬') || ganOf(ps, '癸'), verdict: '日印格喜见官星', quote: '丙辰为日印格喜见官星' },

  { hourGanZhi: '戊子', dayZhi: '辰', test: (_ps, mz) => mz === '戌', verdict: '戌月身旺最宜武贵', quote: '若生戌月身旺最宜武贵' },

  { hourGanZhi: '戊子', dayZhi: '辰', test: (_ps, mz) => mz === '寅', verdict: '寅月行金水运中贵', quote: '寅月行金水运中贵' },

  { hourGanZhi: '戊子', dayZhi: '辰', test: (_ps, mz) => mz === '卯', verdict: '甲月三合防煞，有印贵', quote: '甲月三合防煞有印贵' },

  { hourGanZhi: '戊子', dayZhi: '辰', test: (ps, mz) => mz === '巳' && ganOf(ps, '己'), verdict: '忌己巳月凶死', quote: '忌己巳月凶死' },

  { hourGanZhi: '戊子', dayZhi: '辰', test: (ps, mz) => mz === '亥' && ganOf(ps, '己'), verdict: '己亥月自刑死', quote: '己亥月自刑死' },

  { hourGanZhi: '戊子', dayZhi: '辰', test: (ps, mz) => mz === '丑' && ganOf(ps, '癸'), verdict: '癸丑月破祖恶死', quote: '癸丑月破祖恶死' },

  { hourGanZhi: '戊子', dayZhi: '午', test: (ps) => ganOf(ps, '壬') || ganOf(ps, '癸'), verdict: '日刃格要官煞制合', quote: '丙午为日刃格要官煞制合' },

  { hourGanZhi: '戊子', dayZhi: '午', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月大富', quote: '生辰戌丑未月大富' },

  { hourGanZhi: '戊子', dayZhi: '午', test: (_ps, mz) => ['亥', '卯', '未', '寅'].includes(mz), verdict: '亥卯未寅年月大贵', quote: '亥卯未寅年月大贵' },

  { hourGanZhi: '戊子', dayZhi: '午', test: (_ps, mz) => ['申', '巳'].includes(mz), verdict: '申巳文贵三品，武贵不永', quote: '申巳文贵三品武贵不永' },

  { hourGanZhi: '戊子', dayZhi: '午', test: (_ps, mz) => mz === '子', verdict: '纯子为子午双包贵格', quote: '纯子为子午双包贵格' },

  { hourGanZhi: '戊子', dayZhi: '午', test: (ps, mz) => mz === '巳' && ganOf(ps, '丁'), verdict: '忌丁巳月恶死', quote: '忌丁巳月恶死' },

  { hourGanZhi: '戊子', dayZhi: '午', test: (ps, mz) => mz === '亥' && ganOf(ps, '丁'), verdict: '丁亥月自刑恶死', quote: '丁亥月自刑恶死' },

  { hourGanZhi: '戊子', dayZhi: '午', test: (ps, mz) => mz === '丑' && ganOf(ps, '辛'), verdict: '辛丑月孤独', quote: '辛丑月孤独' },

  { hourGanZhi: '戊子', dayZhi: '申', test: (_ps, mz) => ['巳', '午'].includes(mz), verdict: '巳午年月行东北运风宪', quote: '巳午年月行东北运风宪' },

  { hourGanZhi: '戊子', dayZhi: '申', test: (_ps, mz) => mz === '子', verdict: '子月行木火运三品', quote: '子月行木火运三品' },

  { hourGanZhi: '戊子', dayZhi: '申', test: (_ps, mz) => mz === '丑', verdict: '丑七品', quote: '丑七品酉亥虽遇贵' },

  { hourGanZhi: '戊子', dayZhi: '申', test: (_ps, mz) => ['酉', '亥'].includes(mz), verdict: '酉亥虽遇贵反贱', quote: '酉亥虽遇贵反贱' },

  { hourGanZhi: '戊子', dayZhi: '申', test: (ps, mz) => mz === '巳' && ganOf(ps, '癸'), verdict: '忌癸巳月中年刑', quote: '忌癸巳月中年刑' },

  { hourGanZhi: '戊子', dayZhi: '申', test: (ps, mz) => mz === '酉' && ganOf(ps, '乙'), verdict: '乙酉月破败', quote: '乙酉月破败' },

  { hourGanZhi: '戊子', dayZhi: '戌', seasons: ['春'], verdict: '春生印绶最吉', quote: '春生印绶最吉' },

  { hourGanZhi: '戊子', dayZhi: '戌', seasons: ['夏'], verdict: '夏身太旺平常', quote: '夏身太旺平常' },

  { hourGanZhi: '戊子', dayZhi: '戌', seasons: ['秋'], test: (ps) => ganOf(ps, '庚') || ganOf(ps, '辛') || ganOf(ps, '壬') || ganOf(ps, '癸'), verdict: '秋财旺身衰有倚托则贵', quote: '秋财旺身衰有倚托则贵' },

  { hourGanZhi: '戊子', dayZhi: '戌', test: (ps, mz) => zhiCount(ps, '酉') >= 1 && mz === '酉', verdict: '纯酉年月文进之贵', quote: '纯酉年月文进之贵' },

  { hourGanZhi: '戊子', dayZhi: '戌', test: (ps, mz) => mz === '亥' && ganOf(ps, '己'), verdict: '忌己亥月死不全尸', quote: '忌己亥月死不全尸' },

  { hourGanZhi: '戊子', dayZhi: '戌', test: (ps, mz) => mz === '丑' && ganOf(ps, '癸'), verdict: '癸丑月贫夭', quote: '癸丑月贫夭' },
  // ── 六丙日戊子时：官旺财生，通火气月有倚托者贵 ──
  { hourGanZhi: '戊子', dayZhi: '*', verdict: '官旺财生（丙用辛为财癸为官，丙合辛戊合癸，子中癸旺辛生，丙火无气；通火气月有倚托者贵，不通贫下，通木气亦吉）', quote: '丙日戊子时官旺财生丙用辛为财癸为官' },

  { hourGanZhi: '己丑', dayZhi: '子', test: (ps, mz) => ['寅', '亥', '申', '辰'].includes(mz) && (ganOf(ps, '庚') || ganOf(ps, '辛') || ganOf(ps, '壬') || ganOf(ps, '癸') || ganOf(ps, '甲') || ganOf(ps, '乙')), verdict: '寅亥申辰年月天干透财印食者贵', quote: '寅亥申辰年月天干透财印食者贵' },

  { hourGanZhi: '己丑', dayZhi: '寅', test: (ps, mz) => mz === '丑' && (ganOf(ps, '壬') || ganOf(ps, '癸')), verdict: '己丑年月干透官印者贵', quote: '己丑年月干透官印者贵' },

  { hourGanZhi: '己丑', dayZhi: '辰', test: (_ps, mz) => ['申', '亥'].includes(mz), verdict: '申亥年月化水则吉，不化寿促', quote: '申亥年月化水则吉不化寿促' },

  { hourGanZhi: '己丑', dayZhi: '辰', test: (_ps, mz) => mz === '戌', verdict: '戌月冲库无人不发', quote: '戌月冲库无人不发' },

  { hourGanZhi: '己丑', dayZhi: '辰', test: (_ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午身旺成炎上格大贵', quote: '寅午身旺成炎上格大贵' },

  { hourGanZhi: '己丑', dayZhi: '午', seasons: ['春'], test: (ps) => ganOf(ps, '丙') || ganOf(ps, '庚'), verdict: '春月行火金运官至极品', quote: '春月行火金运官至极品' },

  { hourGanZhi: '己丑', dayZhi: '午', seasons: ['夏'], verdict: '夏平', quote: '夏平秋富冬贵难为' },

  { hourGanZhi: '己丑', dayZhi: '午', seasons: ['秋'], verdict: '秋富', quote: '秋富冬贵难为妻子' },

  { hourGanZhi: '己丑', dayZhi: '午', seasons: ['冬'], verdict: '冬贵难为妻子', quote: '冬贵难为妻子' },

  { hourGanZhi: '己丑', dayZhi: '午', test: (_ps, mz) => ['午', '酉'].includes(mz), verdict: '午酉年月五六品，月禄生财之验', quote: '午酉年月五六品此月禄生财之验' },

  { hourGanZhi: '己丑', dayZhi: '申', test: (_ps, mz) => mz === '卯', verdict: '卯贵', quote: '卯贵子辰防官寅卯' },

  { hourGanZhi: '己丑', dayZhi: '申', test: (ps) => ganOf(ps, '壬') || ganOf(ps, '癸'), verdict: '子辰防官吉', quote: '子辰防官寅卯防印' },

  { hourGanZhi: '己丑', dayZhi: '申', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯防印俱吉', quote: '寅卯防印俱吉' },

  { hourGanZhi: '己丑', dayZhi: '戌', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '生亥卯月火金运大贵', quote: '生亥卯月火金运大贵' },

  { hourGanZhi: '己丑', dayZhi: '戌', test: (_ps, mz) => ['辰', '未'].includes(mz), verdict: '辰未四库全火土成局大富', quote: '辰未四库全火土成局大富' },
  // ── 六丙日己丑时：伤官背禄，明出地上格主贵 ──
  { hourGanZhi: '己丑', dayZhi: '*', verdict: '伤官背禄傲物志高（丙用癸为官，丑中有癸余气被明暗土伤，柱透癸为祸；见庚辛伤官生财却为福庆，明出地上格主贵）', quote: '丙日己丑时伤官背禄傲物志髙' },

  { hourGanZhi: '己丑', dayZhi: '寅', verdict: '平常；乙酉月正财格有乙庚健旺者贵', quote: '平常生乙酉月正财格有乙庚健旺者贵' },

  { hourGanZhi: '己丑', dayZhi: '申', verdict: '血疾；申月文学儒官成', quote: '血疾申月文学儒官成' },

  { hourGanZhi: '己丑', dayZhi: '戌', verdict: '高武刑后发旺', quote: '髙武刑后发旺' },

  { hourGanZhi: '庚寅', dayZhi: '子', test: (_ps, mz) => mz === '子', verdict: '生子月近贵', quote: '生子月近贵' },

  { hourGanZhi: '庚寅', dayZhi: '子', test: (ps, mz) => mz === '酉' && ganOf(ps, '癸'), verdict: '癸酉月行水木运高贵，火木运五品以上贵', quote: '癸酉月行水木运髙贵火木运五品以上贵' },

  { hourGanZhi: '庚寅', dayZhi: '子', test: (_ps, mz) => ['未', '申'].includes(mz), verdict: '未申癸午年月身居武职大贵寿浅', quote: '未申癸午年月身居武职大贵寿浅' },

  { hourGanZhi: '庚寅', dayZhi: '寅', test: (_ps, mz) => ['子', '丑', '未'].includes(mz), verdict: '子丑寅未贵显，纯寅尤吉', quote: '子丑寅未贵显纯寅尤吉' },

  { hourGanZhi: '庚寅', dayZhi: '辰', test: (_ps, mz) => ['寅', '午', '戌', '未'].includes(mz), verdict: '寅午戌未年月妻贤子孝富贵双全', quote: '生寅午戌未年月妻贤子孝富贵双全' },

  { hourGanZhi: '庚寅', dayZhi: '辰', test: (_ps, mz) => ['申', '子'].includes(mz), verdict: '申子行北运大贵', quote: '申子行北运大贵' },

  { hourGanZhi: '庚寅', dayZhi: '辰', test: (_ps, mz) => ['酉', '丑'].includes(mz), verdict: '酉丑富', quote: '酉丑富一云总高' },

  { hourGanZhi: '庚寅', dayZhi: '午', test: (ps) => !ganOf(ps, '壬') && !ganOf(ps, '癸') && !zhiOf(ps, '子') && !zhiOf(ps, '未') && !zhiOf(ps, '巳'), verdict: '年月无壬癸子未巳字，飞天禄马贵', quote: '年月无壬癸子未巳字飞天禄马贵' },

  { hourGanZhi: '庚寅', dayZhi: '午', test: (_ps, mz) => ['巳', '酉', '丑', '申'].includes(mz), verdict: '巳酉丑申主文学，不贵即富', quote: '巳酉丑申主文学不贵即富' },

  { hourGanZhi: '庚寅', dayZhi: '午', test: (_ps, mz) => mz === '未', verdict: '未月伤官', quote: '未月伤官辰月先贫' },

  { hourGanZhi: '庚寅', dayZhi: '午', test: (_ps, mz) => mz === '辰', verdict: '辰月先贫后富', quote: '辰月先贫后富' },

  { hourGanZhi: '庚寅', dayZhi: '午', test: (_ps, mz) => mz === '亥', verdict: '亥月行西运贵显', quote: '亥月行西运贵显' },

  { hourGanZhi: '庚寅', dayZhi: '申', test: (ps) => zhiOf(ps, '亥') && zhiOf(ps, '卯') && zhiOf(ps, '未'), verdict: '亥卯未局官印两旺大贵', quote: '亥卯未申子辰二局官印两旺大贵' },

  { hourGanZhi: '庚寅', dayZhi: '申', test: (ps) => zhiOf(ps, '申') && zhiOf(ps, '子') && zhiOf(ps, '辰'), verdict: '申子辰局官印两旺大贵', quote: '申子辰二局官印两旺大贵' },

  { hourGanZhi: '庚寅', dayZhi: '申', test: (ps) => (zhiOf(ps, '巳') && zhiOf(ps, '酉')) || (zhiOf(ps, '酉') && zhiOf(ps, '丑')) || (zhiOf(ps, '巳') && zhiOf(ps, '丑')), verdict: '巳酉丑财局吉', quote: '巳酉丑财局吉' },

  { hourGanZhi: '庚寅', dayZhi: '申', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌本局平', quote: '寅午戌本局平' },

  { hourGanZhi: '庚寅', dayZhi: '戌', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '生亥子月贵显', quote: '生亥子月贵显' },

  { hourGanZhi: '庚寅', dayZhi: '戌', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉年月行北方运大贵', quote: '申酉年月行北方运' },

  { hourGanZhi: '庚寅', dayZhi: '戌', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌行官鬼运俱大贵；运临死絶即入黄泉', quote: '寅午戌行官鬼运俱大贵若运临死絶即入黄泉无疑' },
  // ── 六丙日庚寅时：生气学堂，通金局财旺富贵双全 ──
  { hourGanZhi: '庚寅', dayZhi: '*', verdict: '生气学堂（丙寅上长生文章秀气，丙以庚辛为财，寅上庚絶丙旺；通月气金局者财旺富贵双全，喜西方运，不通局者财薄）', quote: '丙日庚寅时生气学堂丙寅上长生文章秀气' },

  { hourGanZhi: '庚寅', dayZhi: '寅', verdict: '贵不久；酉申年月世裔冷职', quote: '贵不久生酉申年月世裔冷职' },

  { hourGanZhi: '辛卯', dayZhi: '子', test: (_ps, mz) => mz === '卯', verdict: '子卯相刑伤妻害子', quote: '子卯相刑伤妻害子' },

  { hourGanZhi: '辛卯', dayZhi: '子', test: (_ps, mz) => ['寅', '午', '丑', '戌'].includes(mz), verdict: '年月同主魁名近侍之贵；寅午丑戌干支俱合者大贵', quote: '年月同主魁名近侍之贵寅午丑戌天干地支俱合者大贵' },

  { hourGanZhi: '辛卯', dayZhi: '寅', test: (_ps, mz) => ['寅', '卯', '未', '子'].includes(mz), verdict: '寅卯未子月贵，余月平', quote: '寅卯未子月贵余月平' },

  { hourGanZhi: '辛卯', dayZhi: '辰', test: (_ps, mz) => ['寅', '戌'].includes(mz), verdict: '寅戌月天月二德高', quote: '生寅戌月天月二徳高' },

  { hourGanZhi: '辛卯', dayZhi: '辰', test: (_ps, mz) => mz === '巳', verdict: '巳月行北方运贵', quote: '巳月行北方运贵' },

  { hourGanZhi: '辛卯', dayZhi: '辰', test: (_ps, mz) => ['酉', '丑'].includes(mz), verdict: '酉丑亦贵', quote: '酉丑亦贵亥卯未大' },

  { hourGanZhi: '辛卯', dayZhi: '辰', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未大贵', quote: '亥卯未大贵' },

  { hourGanZhi: '辛卯', dayZhi: '午', test: (ps) => ganOf(ps, '癸'), verdict: '年月中得癸水官星去刃则吉', quote: '年月中得癸水官星去刃则吉' },

  { hourGanZhi: '辛卯', dayZhi: '午', test: (_ps, mz) => mz === '子', verdict: '子月伤克妻子', quote: '子月伤尅妻子' },

  { hourGanZhi: '辛卯', dayZhi: '午', test: (_ps, mz) => ['寅', '酉'].includes(mz), verdict: '寅酉性格刚强不受击触，三四品贵', quote: '寅酉性格刚强不受击触三四品贵' },

  { hourGanZhi: '辛卯', dayZhi: '午', test: (_ps, mz) => ['午', '戌'].includes(mz), verdict: '午戌行东南运贵', quote: '午戌行东南运' },

  { hourGanZhi: '辛卯', dayZhi: '午', test: (_ps, mz) => mz === '卯', verdict: '卯月行西北运贵', quote: '卯月行西北运俱贵' },

  { hourGanZhi: '辛卯', dayZhi: '申', seasons: ['春'], verdict: '春吉', quote: '春吉冬行北运富贵' },

  { hourGanZhi: '辛卯', dayZhi: '申', seasons: ['冬'], test: (ps) => ganOf(ps, '壬') || ganOf(ps, '癸'), verdict: '冬行北运富贵双全', quote: '冬行北运富贵双全' },

  { hourGanZhi: '辛卯', dayZhi: '申', test: (ps, mz) => mz === '丑' && ganOf(ps, '己'), verdict: '己丑年月行东运二品', quote: '己丑年月行东运二品' },

  { hourGanZhi: '辛卯', dayZhi: '申', test: (_ps, mz) => ['午', '未'].includes(mz), verdict: '午未三品', quote: '己丑年月行东运二品午未三品' },

  { hourGanZhi: '辛卯', dayZhi: '戌', seasons: ['春'], verdict: '春聪明好酒色', quote: '春聪明好酒色' },

  { hourGanZhi: '辛卯', dayZhi: '戌', seasons: ['冬'], test: (ps) => ganOf(ps, '庚') || ganOf(ps, '辛'), verdict: '冬行西运富贵', quote: '冬行西运富贵' },

  { hourGanZhi: '辛卯', dayZhi: '戌', seasons: ['夏'], verdict: '夏风宪', quote: '冬行西运富贵夏风宪' },
  // ── 六丙日辛卯时（卯时断）：败财逢合，身旺不化者贵 ──
  { hourGanZhi: '辛卯', dayZhi: '*', verdict: '败财逢合（丙日卯上沐浴见辛合神，身甚旺不得化者为人无礼贪色欲；身弱化水卯上水死秀而不实；惟丙午丙寅春月生身旺不化者文贵显秀）', quote: '丙日辛卯时败财逢合丙日卯上沐浴见辛合神' },

  { hourGanZhi: '辛卯', dayZhi: '寅', verdict: '无祖自立，有肢体疾', quote: '无祖自立有肢体疾' },

  { hourGanZhi: '辛卯', dayZhi: '申', verdict: '主聪明好酒色，身旺不化者贵', quote: '滞主聪明好酒色身旺不化者贵' },

  { hourGanZhi: '辛卯', dayZhi: '戌', verdict: '伤妻害子，身旺不化者贵', quote: '伤妻害子身旺不化者贵' },

  { hourGanZhi: '壬辰', dayZhi: '子', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月偏官有制吉', quote: '辰戌丑未月偏官有制吉' },

  { hourGanZhi: '壬辰', dayZhi: '子', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯年月富贵', quote: '亥卯年月富贵' },

  { hourGanZhi: '壬辰', dayZhi: '子', test: (_ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午行子运、子行寅午运俱贵，不然僧道', quote: '寅午行子运子行寅午运俱贵不然僧道' },

  { hourGanZhi: '壬辰', dayZhi: '寅', test: (_ps, mz) => ['寅', '卯', '辰', '丑', '未'].includes(mz), verdict: '寅卯辰丑未年月大贵', quote: '寅卯辰丑未年月大贵' },

  { hourGanZhi: '壬辰', dayZhi: '寅', test: (_ps, mz) => ['巳', '午', '戌'].includes(mz), verdict: '巳午戌年月亦贵', quote: '巳午戌年月亦贵' },

  { hourGanZhi: '壬辰', dayZhi: '辰', seasons: ['春'], verdict: '春生行北运贵', quote: '春生行北运' },

  { hourGanZhi: '壬辰', dayZhi: '辰', seasons: ['夏'], verdict: '夏东运贵', quote: '夏东运俱贵' },

  { hourGanZhi: '壬辰', dayZhi: '辰', seasons: ['秋'], test: (ps) => ganOf(ps, '丙') || ganOf(ps, '丁'), verdict: '秋南运官至三品', quote: '秋南运官至三品' },

  { hourGanZhi: '壬辰', dayZhi: '午', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '偏官有制贵，无制平常', quote: '偏官有制贵无制平常' },

  { hourGanZhi: '壬辰', dayZhi: '申', seasons: ['春'], verdict: '春平', quote: '春平夏福秋富冬寿' },

  { hourGanZhi: '壬辰', dayZhi: '申', seasons: ['夏'], verdict: '夏福', quote: '夏福秋富冬寿促若' },

  { hourGanZhi: '壬辰', dayZhi: '申', seasons: ['秋'], verdict: '秋富', quote: '秋富冬贵难为妻子' },

  { hourGanZhi: '壬辰', dayZhi: '申', seasons: ['冬'], verdict: '冬寿促', quote: '冬寿促若申子辰木' },

  { hourGanZhi: '壬辰', dayZhi: '申', test: (ps) => zhiOf(ps, '申') && zhiOf(ps, '子') && zhiOf(ps, '辰') && (ganOf(ps, '甲') || ganOf(ps, '乙') || ganOf(ps, '丙')), verdict: '申子辰木局干透印比助大贵', quote: '申子辰木局干透印比助大贵' },

  { hourGanZhi: '壬辰', dayZhi: '申', test: (ps) => ganOf(ps, '戊') || ganOf(ps, '己'), verdict: '食制煞亦贵；嫌煞透无制财党煞强夭死非命', quote: '食制煞亦贵嫌煞透无制财党煞强夭死非命' },

  { hourGanZhi: '壬辰', dayZhi: '戌', test: (_ps, mz) => ['卯', '未'].includes(mz), verdict: '卯未年月运行火土官至三品妻贤子孝', quote: '卯未年月运行火土官至三品妻贤子孝' },

  { hourGanZhi: '壬辰', dayZhi: '戌', test: (_ps, mz) => ['辰', '戌', '丑'].includes(mz), verdict: '辰戌丑月平稳', quote: '辰戌丑月平稳' },

  { hourGanZhi: '壬辰', dayZhi: '戌', test: (_ps, mz) => ['寅', '午', '子', '巳'].includes(mz), verdict: '寅午子巳年月风宪', quote: '寅午子巳年月风宪' },
  // ── 六丙日壬辰时：水火未济，身旺化鬼为官贵 ──
  { hourGanZhi: '壬辰', dayZhi: '*', verdict: '水火未济（丙见壬偏官，辰上壬水合局火死无光；春夏身旺化鬼为官复行身旺运贵，秋冬身衰鬼旺无倚托贫下残疾）', quote: '丙日壬辰时水火未济丙见壬偏官辰上壬水合局' },

  { hourGanZhi: '壬辰', dayZhi: '寅', verdict: '身煞两旺', quote: '身煞两旺寅卯辰丑' },

  { hourGanZhi: '壬辰', dayZhi: '辰', verdict: '身孤有财主恶死', quote: '身孤有财主恶死' },

  { hourGanZhi: '壬辰', dayZhi: '午', verdict: '贵身旺煞', quote: '贵身旺煞若辰戌丑' },

  { hourGanZhi: '壬辰', dayZhi: '申', verdict: '旺中灾', quote: '旺中灾春平夏福秋' },

  { hourGanZhi: '壬辰', dayZhi: '戌', verdict: '凶', quote: '丙戌日壬辰时凶' },

  { hourGanZhi: '癸巳', dayZhi: '寅', seasons: ['春'], test: (ps) => !ganOf(ps, '壬') && !ganOf(ps, '癸'), verdict: '春月干支无水文进绣衣荣妻', quote: '春月干支无水文进綉衣荣妻' },

  { hourGanZhi: '癸巳', dayZhi: '寅', test: (_ps, mz) => ['卯', '戌', '申', '酉'].includes(mz), verdict: '卯戌申酉年月二三品贵', quote: '卯戌申酉年月二三品贵' },

  { hourGanZhi: '癸巳', dayZhi: '辰', test: (_ps, mz) => ['酉', '戌', '寅', '丑'].includes(mz), verdict: '酉戌寅丑年月魁罡格通身旺贵', quote: '酉戌寅丑年月魁罡格通身旺贵' },

  { hourGanZhi: '癸巳', dayZhi: '午', test: (_ps, mz) => ['丑', '辰'].includes(mz), verdict: '丑辰月杂气财官贵显', quote: '丑辰月杂气财官贵显' },

  { hourGanZhi: '癸巳', dayZhi: '午', test: (_ps, mz) => mz === '寅', verdict: '寅月丙长生', quote: '寅月丙长生' },

  { hourGanZhi: '癸巳', dayZhi: '午', test: (_ps, mz) => mz === '巳', verdict: '巳月丙建禄，天干透财印者大贵', quote: '巳月丙建禄天干透财印者大贵' },

  { hourGanZhi: '癸巳', dayZhi: '午', test: (_ps, mz) => mz === '子', verdict: '子官旺吉', quote: '子官旺酉财旺俱吉' },

  { hourGanZhi: '癸巳', dayZhi: '午', test: (_ps, mz) => mz === '酉', verdict: '酉财旺吉', quote: '酉财旺俱吉' },

  { hourGanZhi: '癸巳', dayZhi: '申', test: (_ps, mz) => ['巳', '午', '未'].includes(mz), verdict: '巳午未身旺最吉', quote: '巳午未身旺最吉' },

  { hourGanZhi: '癸巳', dayZhi: '申', test: (_ps, mz) => ['寅', '卯', '辰'].includes(mz), verdict: '寅卯辰印旺吉', quote: '寅卯辰印旺' },

  { hourGanZhi: '癸巳', dayZhi: '申', test: (_ps, mz) => ['亥', '子', '丑'].includes(mz), verdict: '亥子丑官旺吉', quote: '亥子丑官旺俱吉' },

  { hourGanZhi: '癸巳', dayZhi: '戌', test: (_ps, mz) => ['卯', '戌', '丑', '未'].includes(mz), verdict: '卯戌丑未月贵不永', quote: '卯戌丑未【月】贵不永' },

  { hourGanZhi: '癸巳', dayZhi: '戌', test: (_ps, mz) => ['寅', '亥'].includes(mz), verdict: '寅亥年月风宪嫌冲刑', quote: '寅亥年月风宪嫌冲刑' },
  // ── 六丙日癸巳时：日禄归时，柱无壬巳寅亥冲刑者贵 ──
  { hourGanZhi: '癸巳', dayZhi: '*', verdict: '日禄归时（丙火己上见癸为正官坐贵，柱无壬巳并寅亥冲刑者贵，有则否；官通水旺丙通木旺无有不贵）', quote: '丙日癸巳时日禄归时丙火己上见癸为正官坐贵' },

  { hourGanZhi: '癸巳', dayZhi: '子', verdict: '丙禄在巳癸禄在子互换禄马，岁月无壬巳寅亥冲破，近侍风宪位至公侯', quote: '丙禄在巳癸禄在子互换禄马歳月无壬巳寅亥冲破近侍风宪位至公侯' },

  { hourGanZhi: '癸巳', dayZhi: '辰', verdict: '不利祖宗', quote: '不利祖宗酉戌寅丑' },

  { hourGanZhi: '癸巳', dayZhi: '申', verdict: '身坐偏官偏财，不贵即富', quote: '身坐偏官偏财不贵即富' },

  { hourGanZhi: '甲午', dayZhi: '子', seasons: ['春'], verdict: '春生吉', quote: '春生吉夏无依秋财' },

  { hourGanZhi: '甲午', dayZhi: '子', seasons: ['夏'], verdict: '夏无依', quote: '夏无依秋财旺冬官' },

  { hourGanZhi: '甲午', dayZhi: '子', seasons: ['秋'], verdict: '秋财旺', quote: '秋财旺身衰有倚托' },

  { hourGanZhi: '甲午', dayZhi: '子', seasons: ['冬'], test: (ps) => ganOf(ps, '壬') || ganOf(ps, '癸'), verdict: '冬官贵少子晚成', quote: '冬官贵少子晚成' },

  { hourGanZhi: '甲午', dayZhi: '寅', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月上伏火气造化得中贵', quote: '生辰戌丑未月上伏火气造化得中贵' },

  { hourGanZhi: '甲午', dayZhi: '寅', test: (_ps, mz) => mz === '午', verdict: '午月火太旺凶', quote: '午月火太旺凶' },

  { hourGanZhi: '甲午', dayZhi: '辰', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯印助吉', quote: '寅卯印助申酉财旺' },

  { hourGanZhi: '甲午', dayZhi: '辰', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉财旺吉', quote: '申酉财旺己午身旺' },

  { hourGanZhi: '甲午', dayZhi: '辰', test: (_ps, mz) => ['巳', '午'].includes(mz), verdict: '己午身旺吉', quote: '己午身旺亥子官旺' },

  { hourGanZhi: '甲午', dayZhi: '辰', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子官旺吉', quote: '亥子官旺俱吉' },

  { hourGanZhi: '甲午', dayZhi: '辰', test: (ps) => !ganOf(ps, '戊') && !ganOf(ps, '己') && !zhiOf(ps, '戌') && !zhiOf(ps, '丑'), verdict: '以火土为重无则福薄', quote: '然以火土为重无则福薄' },

  { hourGanZhi: '甲午', dayZhi: '辰', test: (_ps, mz) => ['未', '戌', '辰', '丑'].includes(mz), verdict: '未戌辰丑见吉', quote: '未戌辰丑见吉' },

  { hourGanZhi: '甲午', dayZhi: '午', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月作倒冲论二三品贵', quote: '寅午戌月作倒冲论二三品贵' },

  { hourGanZhi: '甲午', dayZhi: '午', test: (_ps, mz) => mz === '子', verdict: '子月南运八九品贵', quote: '子月南运八九品贵' },

  { hourGanZhi: '甲午', dayZhi: '午', test: (_ps, mz) => mz === '寅', verdict: '寅月南运金紫贵', quote: '寅月南运金紫贵' },

  { hourGanZhi: '甲午', dayZhi: '午', test: (_ps, mz) => mz === '午', verdict: '午月东方运近侍贵', quote: '午月东方运近侍贵' },

  { hourGanZhi: '甲午', dayZhi: '申', test: (ps) => !ganOf(ps, '戊') && !ganOf(ps, '己') && !zhiOf(ps, '戌') && !zhiOf(ps, '丑') && !ganOf(ps, '丙') && !ganOf(ps, '丁'), verdict: '不见火土气者福薄', quote: '不见火土气者福薄' },

  { hourGanZhi: '甲午', dayZhi: '戌', seasons: ['春'], verdict: '春生吉', quote: '春生吉夏无依秋财' },

  { hourGanZhi: '甲午', dayZhi: '戌', seasons: ['夏'], verdict: '夏孤克', quote: '夏孤尅秋吉子少寅' },

  { hourGanZhi: '甲午', dayZhi: '戌', seasons: ['秋'], verdict: '秋吉子少', quote: '秋吉子少寅午戌月' },

  { hourGanZhi: '甲午', dayZhi: '戌', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月富贵超羣神仙宰相', quote: '寅午戌月富贵超羣神仙宰相' },
  // ── 六丙日甲午时：格入伏晶要见土，不见土难享福 ──
  { hourGanZhi: '甲午', dayZhi: '*', verdict: '格入伏晶（丙火午上太旺要见土，火气伏晶明照四方，不见土难享福；辰戌丑未月上伏火气，年月干再透戊己行金水贵，不透通土气运亦贵，忌刑破）', quote: '丙日甲午时丙火午上太旺要见已合甲化土' },

  { hourGanZhi: '甲午', dayZhi: '申', verdict: '行金水运贵', quote: '行金水运贵' },

  { hourGanZhi: '乙未', dayZhi: '子', seasons: ['春'], verdict: '春印绶稳厚', quote: '春印绶稳厚' },

  { hourGanZhi: '乙未', dayZhi: '子', seasons: ['夏'], verdict: '夏平稳', quote: '夏平稳秋反复冬贵' },

  { hourGanZhi: '乙未', dayZhi: '子', seasons: ['秋'], verdict: '秋反复', quote: '秋反复冬贵歳运同' },

  { hourGanZhi: '乙未', dayZhi: '子', seasons: ['冬'], verdict: '冬贵', quote: '冬贵歳运同' },

  { hourGanZhi: '乙未', dayZhi: '寅', test: (_ps, mz) => ['卯', '未'].includes(mz), verdict: '卯未月印绶格智慧丰厚难为妻子', quote: '生卯未月印绶格智惠丰厚难为妻子' },

  { hourGanZhi: '乙未', dayZhi: '寅', test: (_ps, mz) => ['寅', '巳', '子', '辰'].includes(mz), verdict: '寅巳子辰年月贵', quote: '寅巳子辰年月贵' },

  { hourGanZhi: '乙未', dayZhi: '辰', seasons: ['春'], verdict: '春吉', quote: '春吉冬行北运富贵' },

  { hourGanZhi: '乙未', dayZhi: '辰', seasons: ['夏'], verdict: '夏平稳', quote: '夏平稳秋反复冬贵' },

  { hourGanZhi: '乙未', dayZhi: '辰', seasons: ['秋'], verdict: '秋劳碌', quote: '秋劳碌冬贵显己午' },

  { hourGanZhi: '乙未', dayZhi: '辰', seasons: ['冬'], verdict: '冬贵显', quote: '冬贵显己午月行西' },

  { hourGanZhi: '乙未', dayZhi: '辰', test: (_ps, mz) => ['巳', '午'].includes(mz), verdict: '己午月行西北运六七品贵', quote: '己午月行西北运六七品贵' },

  { hourGanZhi: '乙未', dayZhi: '午', test: (_ps, mz) => ['午', '戌'].includes(mz), verdict: '午戌年月职居风宪', quote: '午戌年月职居风宪' },

  { hourGanZhi: '乙未', dayZhi: '午', test: (ps) => (zhiOf(ps, '申') && zhiOf(ps, '子')) || (zhiOf(ps, '子') && zhiOf(ps, '辰')) || (zhiOf(ps, '申') && zhiOf(ps, '辰')), verdict: '申子辰官星制刃吉', quote: '申子辰官星制刃' },

  { hourGanZhi: '乙未', dayZhi: '午', test: (ps) => (zhiOf(ps, '亥') && zhiOf(ps, '卯')) || (zhiOf(ps, '卯') && zhiOf(ps, '未')) || (zhiOf(ps, '亥') && zhiOf(ps, '未')), verdict: '亥卯未印绶化刃吉', quote: '亥卯未印绶化刃俱吉' },

  { hourGanZhi: '乙未', dayZhi: '午', test: (ps, mz) => ['午', '戌'].includes(mz) || (ganOf(ps, '戊') || ganOf(ps, '己')), verdict: '日刃逢生旺太过，年月偏党刑煞重者眼疾', quote: '日刃逢生旺太过若年月偏党刑煞重者眼' },

  { hourGanZhi: '乙未', dayZhi: '申', test: (ps) => !ganOf(ps, '庚') && !ganOf(ps, '辛') && !ganOf(ps, '壬') && !ganOf(ps, '癸'), verdict: '不通火气不见财星作好命论', quote: '不通火气不见财星作好命论' },

  { hourGanZhi: '乙未', dayZhi: '申', test: (_ps, mz) => ['子', '辰'].includes(mz), verdict: '子辰防官贵', quote: '年月子辰防官' },

  { hourGanZhi: '乙未', dayZhi: '申', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯防印贵', quote: '亥卯防印俱贵' },

  { hourGanZhi: '乙未', dayZhi: '戌', test: (ps) => (zhiOf(ps, '申') && zhiOf(ps, '子')) || (zhiOf(ps, '子') && zhiOf(ps, '辰')), verdict: '申子辰年月近侍贵', quote: '申子辰年月近侍贵' },

  { hourGanZhi: '乙未', dayZhi: '戌', test: (_ps, mz) => ['寅', '卯', '巳'].includes(mz), verdict: '寅卯巳年月大贵', quote: '寅卯巳年月大贵' },
  // ── 六丙日乙未时：生气印绶，不见财星方可慰 ──
  { hourGanZhi: '乙未', dayZhi: '*', verdict: '生气印绶（丙见未为印库，通火气月贵；不通柱无财不行财运亦作高命论，见则贪财坏印主平常；冬生官旺辅印贵显）', quote: '丙日乙未时生气印绶丙见未为印库' },

  { hourGanZhi: '乙未', dayZhi: '午', verdict: '不贵则富', quote: '不贵则富午戌年月' },

  { hourGanZhi: '丙申', dayZhi: '子', test: (ps) => (ganOf(ps, '丙') || ganOf(ps, '丁')) && ['寅', '卯'].includes(ps[2]?.zhi ?? ''), verdict: '通火气及寅卯月再行身旺运吉', quote: '若通火气及寅卯月再行身旺运吉' },

  { hourGanZhi: '丙申', dayZhi: '子', test: (ps, mz) => ['申', '酉'].includes(mz) && (ganOf(ps, '庚') || ganOf(ps, '辛')), verdict: '年月纯金弃命就财亦吉', quote: '年月纯金弃命就财亦以吉论' },

  { hourGanZhi: '丙申', dayZhi: '寅', test: (ps) => (ganOf(ps, '丙') || ganOf(ps, '丁')), verdict: '通火气月行身旺运吉', quote: '通火气月行身旺运吉' },

  { hourGanZhi: '丙申', dayZhi: '寅', test: (_ps, mz) => mz === '亥', verdict: '亥月手艺；旺中脱败死', quote: '亥月手艺【一云】旺中脱败死' },

  { hourGanZhi: '丙申', dayZhi: '辰', test: (_ps, mz) => mz === '寅', verdict: '寅月行南运贵', quote: '寅月行南运贵' },

  { hourGanZhi: '丙申', dayZhi: '辰', test: (ps, mz) => mz === '子' && (ganOf(ps, '甲') || ganOf(ps, '乙')), verdict: '子三合官局天干透印大贵', quote: '子三合官局天干透印大贵' },

  { hourGanZhi: '丙申', dayZhi: '辰', test: (ps, mz) => mz === '亥' && ganOf(ps, '壬'), verdict: '亥生透壬多夭', quote: '亥生透壬多夭' },

  { hourGanZhi: '丙申', dayZhi: '辰', test: (_ps, mz) => ['戌', '未'].includes(mz), verdict: '戌未平常', quote: '亥生透壬多夭戌未平常' },

  { hourGanZhi: '丙申', dayZhi: '午', test: (ps, mz) => mz === '巳' && (ganOf(ps, '庚') || ganOf(ps, '辛')), verdict: '巳月生庚辛透露财星格武贵', quote: '若巳月生庚辛透露财星格武贵' },

  { hourGanZhi: '丙申', dayZhi: '申', test: (_ps, mz) => ['子', '辰'].includes(mz), verdict: '子辰年月东运贵', quote: '子辰年月东运贵' },

  { hourGanZhi: '丙申', dayZhi: '申', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未吉', quote: '不然残疾寿促亥卯未吉' },

  { hourGanZhi: '丙申', dayZhi: '戌', test: (ps) => !ganOf(ps, '壬') && !ganOf(ps, '癸') && !zhiOf(ps, '亥') && !zhiOf(ps, '子') && !zhiOf(ps, '酉'), verdict: '柱无壬癸亥子酉字填实作拱格论贵', quote: '柱无壬癸亥子酉字填实作拱格论贵' },

  { hourGanZhi: '丙申', dayZhi: '戌', test: (_ps, mz) => ['寅', '戌', '巳', '午'].includes(mz), verdict: '寅戌巳午身旺无依僧道；破祖火血灾', quote: '寅戌巳午身旺无依僧道【一云】破祖了发火血灾' },
  // ── 六丙日丙申时：财旺身衰，比肩分夺 ──
  { hourGanZhi: '丙申', dayZhi: '*', verdict: '财旺身衰（丙逢庚为财壬为鬼，申庚旺壬生丙火无气，财须比肩分夺；不通身旺月者贫下，有倚托救助又通身旺月运再同贵）', quote: '丙日丙申时财旺身衰丙逄庚为财壬为鬼' },

  { hourGanZhi: '丙申', dayZhi: '寅', verdict: '时日对冲忧伤妻子', quote: '时日对冲忧伤妻子' },

  { hourGanZhi: '丙申', dayZhi: '午', verdict: '主血火厄后大发', quote: '主血火厄后大发' },

  { hourGanZhi: '丙申', dayZhi: '申', verdict: '高好色', quote: '髙好色子辰年月东' },

  { hourGanZhi: '丙申', dayZhi: '申', verdict: '不然残疾寿促', quote: '不然残疾寿促' },

  { hourGanZhi: '丁酉', dayZhi: '子', seasons: ['春'], verdict: '春稳', quote: '春稳夏贵秋平冬吉' },

  { hourGanZhi: '丁酉', dayZhi: '子', seasons: ['夏'], verdict: '夏贵', quote: '夏贵秋平冬吉未申' },

  { hourGanZhi: '丁酉', dayZhi: '子', seasons: ['秋'], verdict: '秋平', quote: '秋平冬吉未申酉亥' },

  { hourGanZhi: '丁酉', dayZhi: '子', seasons: ['冬'], verdict: '冬吉', quote: '冬吉未申酉亥年月' },

  { hourGanZhi: '丁酉', dayZhi: '子', test: (_ps, mz) => ['未', '申', '酉', '亥'].includes(mz), verdict: '未申酉亥年月大贵', quote: '未申酉亥年月大贵' },

  { hourGanZhi: '丁酉', dayZhi: '子', test: (ps, mz) => mz === '辰', verdict: '有辰防子（贵）', quote: '有辰防子有丑防酉' },

  { hourGanZhi: '丁酉', dayZhi: '子', test: (ps, mz) => mz === '丑', verdict: '有丑防酉（贵）', quote: '有丑防酉俱以贵论' },

  { hourGanZhi: '丁酉', dayZhi: '寅', test: (ps, mz) => ['卯', '亥', '未'].includes(mz) && (ganOf(ps, '壬') || ganOf(ps, '癸')), verdict: '卯亥未年月干透官煞者贵', quote: '卯亥未年月干透官煞者贵' },

  { hourGanZhi: '丁酉', dayZhi: '辰', test: (ps, mz) => ['寅', '午', '戌', '巳'].includes(mz) && (ganOf(ps, '壬') || ganOf(ps, '癸')) && (ganOf(ps, '甲') || ganOf(ps, '乙')), verdict: '寅午戌巳年月干透煞印者贵', quote: '寅午戌巳年月干透煞印者贵' },

  { hourGanZhi: '丁酉', dayZhi: '辰', test: (_ps, mz) => ['申', '子'].includes(mz), verdict: '申子防官贵', quote: '申子防官干透印比' },

  { hourGanZhi: '丁酉', dayZhi: '辰', test: (ps) => (ganOf(ps, '甲') || ganOf(ps, '乙')) && (ganOf(ps, '丙') || ganOf(ps, '丁')), verdict: '干透印比者贵', quote: '干透印比者贵' },

  { hourGanZhi: '丁酉', dayZhi: '辰', test: (ps) => ganOf(ps, '戊') || ganOf(ps, '己'), verdict: '年月火土宜见财则吉', quote: '如年月火土宜见财则吉' },

  { hourGanZhi: '丁酉', dayZhi: '午', test: (_ps, mz) => ['巳', '午', '戌'].includes(mz), verdict: '巳午戌月僧道命好', quote: '生巳午戌月僧道命好' },

  { hourGanZhi: '丁酉', dayZhi: '午', test: (_ps, mz) => mz === '酉', verdict: '酉月贵', quote: '酉月贵亥子丑寅卯' },

  { hourGanZhi: '丁酉', dayZhi: '午', test: (_ps, mz) => ['亥', '子', '丑', '寅', '卯', '辰'].includes(mz), verdict: '亥子丑寅卯辰官印年月大贵', quote: '亥子丑寅卯辰官印年月大贵' },

  { hourGanZhi: '丁酉', dayZhi: '申', test: (ps) => ganOf(ps, '甲') || ganOf(ps, '乙') || ganOf(ps, '壬') || ganOf(ps, '癸'), verdict: '通木水气月行水木运贵', quote: '通木水气月行水木运贵' },

  { hourGanZhi: '丁酉', dayZhi: '申', test: (_ps, mz) => ['巳', '午'].includes(mz), verdict: '巳午身旺', quote: '巳午身旺无依僧道' },

  { hourGanZhi: '丁酉', dayZhi: '申', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子官旺', quote: '亥子官旺俱吉然以' },

  { hourGanZhi: '丁酉', dayZhi: '申', test: (ps, mz) => (['巳', '午'].includes(mz) && (ganOf(ps, '丙'))) || (['亥', '子'].includes(mz) && (ganOf(ps, '壬'))), verdict: '年月两全者大贵', quote: '年月两全者大贵' },

  { hourGanZhi: '丁酉', dayZhi: '戌', test: (ps) => ganOf(ps, '甲') || ganOf(ps, '乙'), verdict: '月通木气行水运贵', quote: '月通木气行水运贵' },

  { hourGanZhi: '丁酉', dayZhi: '戌', test: (ps) => ganOf(ps, '庚') || ganOf(ps, '辛'), verdict: '通金气行火运金马玉堂才名冠世', quote: '通金气行火运金马玉堂才名冠世' },

  { hourGanZhi: '丁酉', dayZhi: '戌', test: (ps) => ganOf(ps, '庚') && ganOf(ps, '戊'), verdict: '露庚藏戊贫夭', quote: '露庚藏戊贫夭' },
  // ── 六丙日丁酉时：刃生身死，就财弃命难长寿 ──
  { hourGanZhi: '丁酉', dayZhi: '*', verdict: '刃生身死（丁为刃辛为财，酉上辛旺丙死丁火长生，就财弃命；无救助不通身旺月为人凶狠，通月气或有救助为技艺便巧之流；癸卯月生癸破丁刃为官，行水木运贵显）', quote: '丙日丁酉时刃生身死丁为刃辛为财酉上辛旺丙死' },

  { hourGanZhi: '丁酉', dayZhi: '寅', verdict: '余月有艺平常', quote: '余月有艺平常' },

  { hourGanZhi: '戊戌', dayZhi: '子', test: (_ps, mz) => ['寅', '亥', '卯', '未'].includes(mz), verdict: '寅亥卯未印及主贵', quote: '寅亥卯未印及申酉戌巳年月主贵' },

  { hourGanZhi: '戊戌', dayZhi: '子', test: (_ps, mz) => ['申', '酉', '戌', '巳'].includes(mz), verdict: '申酉戌巳年月主贵', quote: '申酉戌巳年月主贵' },

  { hourGanZhi: '戊戌', dayZhi: '寅', seasons: ['夏'], verdict: '夏月福寿双全', quote: '夏月福寿双全' },

  { hourGanZhi: '戊戌', dayZhi: '寅', seasons: ['春'], test: (_ps, mz) => mz !== '寅', verdict: '春木克土食神被枭', quote: '春木尅土食神被枭' },

  { hourGanZhi: '戊戌', dayZhi: '寅', test: (_ps, mz) => mz === '寅', verdict: '寅月丙戊俱长生最吉', quote: '寅月丙戊俱长生最吉' },

  { hourGanZhi: '戊戌', dayZhi: '寅', test: (ps) => ganOf(ps, '庚') && zhiOf(ps, '申'), verdict: '有申庚制甲大贵', quote: '有申庚制甲大贵' },

  { hourGanZhi: '戊戌', dayZhi: '寅', seasons: ['秋', '冬'], verdict: '秋冬火衰贫下', quote: '秋冬火衰贫下' },

  { hourGanZhi: '戊戌', dayZhi: '寅', test: (_ps, mz) => ['巳', '申', '亥'].includes(mz), verdict: '巳申亥年月风宪极品', quote: '巳申亥年月风宪极品' },

  { hourGanZhi: '戊戌', dayZhi: '辰', test: (ps) => ganOf(ps, '丙') || ganOf(ps, '丁'), verdict: '干月丙火有气土厚地方五六品贵', quote: '干月丙火有气土厚地方五六品贵' },

  { hourGanZhi: '戊戌', dayZhi: '辰', test: (_ps, mz) => mz === '亥', verdict: '亥月金火运风宪', quote: '亥月金火运风宪' },

  { hourGanZhi: '戊戌', dayZhi: '午', test: (_ps, mz) => ['亥', '未', '辰', '戌'].includes(mz), verdict: '亥未辰戊年月西方运风宪', quote: '亥未辰戊年月西方运风宪' },

  { hourGanZhi: '戊戌', dayZhi: '申', test: (_ps, mz) => mz === '亥', verdict: '亥月东方运贵', quote: '亥月东方运贵' },

  { hourGanZhi: '戊戌', dayZhi: '申', test: (ps, mz) => ['寅', '午'].includes(mz) && (ganOf(ps, '庚') || ganOf(ps, '辛')), verdict: '寅午身旺干透财吉', quote: '寅午身旺干透财吉' },

  { hourGanZhi: '戊戌', dayZhi: '申', test: (_ps, mz) => ['丑', '辰'].includes(mz), verdict: '丑辰刑冲戌库发于晚年', quote: '丑辰刑冲戌库发于晚年' },

  { hourGanZhi: '戊戌', dayZhi: '戌', test: (ps) => (zhiOf(ps, '寅') && zhiOf(ps, '巳')) || (zhiOf(ps, '巳') && zhiOf(ps, '午')) || (zhiOf(ps, '午') && zhiOf(ps, '戌')) || (zhiOf(ps, '寅') && zhiOf(ps, '戌')), verdict: '通寅巳午戌火局福寿双全大贵', quote: '若通寅巳午戌火局福寿双全大贵' },

  { hourGanZhi: '戊戌', dayZhi: '戌', test: (ps) => ganOf(ps, '庚') || ganOf(ps, '辛'), verdict: '见财亦吉', quote: '福寿双全大贵见财亦吉' },
  // ── 六丙日戊戌时：庙堂食神，通火气月及东南运福厚有寿 ──
  { hourGanZhi: '戊戌', dayZhi: '*', verdict: '庙堂食神（丙以戊为食神寿星，戌上丙火入库戊土专位；通火气月及东南运福厚有寿，不通平常）', quote: '丙日戊戌时庙堂食神丙以戊为食神寿星' },

  { hourGanZhi: '戊戌', dayZhi: '子', verdict: '寿永名利不失', quote: '寿永名利不失' },

  { hourGanZhi: '戊戌', dayZhi: '辰', verdict: '一云破祖孤可为僧道', quote: '【一云】破祖孤可为僧道' },

  { hourGanZhi: '戊戌', dayZhi: '午', verdict: '羊刃食神健旺名利骤发', quote: '羊刃食神健旺名利骤发' },

  { hourGanZhi: '戊戌', dayZhi: '午', verdict: '一云喜中有灾', quote: '【一云】喜中有灾' },

  { hourGanZhi: '戊戌', dayZhi: '申', verdict: '一云夭贫', quote: '【一云】夭贫' },

  { hourGanZhi: '戊戌', dayZhi: '戌', verdict: '贫', quote: '丙戌日戊戌时贫' },

  { hourGanZhi: '己亥', dayZhi: '子', test: (_ps, mz) => mz === '子', verdict: '子月行东运大贵', quote: '子月行东运大贵' },

  { hourGanZhi: '己亥', dayZhi: '子', test: (_ps, mz) => mz === '未', verdict: '未月行水木运干透木火者贵', quote: '未月行水木运干透木火者贵' },

  { hourGanZhi: '己亥', dayZhi: '子', seasons: ['秋', '冬'], verdict: '秋冬平常', quote: '秋冬平常未月行水' },

  { hourGanZhi: '己亥', dayZhi: '子', test: (_ps, mz) => ['申', '亥', '丑', '戌'].includes(mz), verdict: '申亥丑戌年月亦贵', quote: '申亥丑戌年月亦贵' },

  { hourGanZhi: '己亥', dayZhi: '寅', seasons: ['夏'], verdict: '夏生化鬼为官妻贤子孝不贵则富', quote: '夏生化鬼为官妻贤子孝不贵则富' },

  { hourGanZhi: '己亥', dayZhi: '寅', test: (_ps, mz) => ['寅', '卯', '辰', '巳', '申', '丑'].includes(mz), verdict: '寅卯辰巳申丑年月贵', quote: '寅卯辰巳申丑年月' },

  { hourGanZhi: '己亥', dayZhi: '寅', test: (ps) => zhiOf(ps, '午') && zhiOf(ps, '戌') && ganOf(ps, '丙'), verdict: '午戌防局天干更透丙戌字主大权贵', quote: '午戌防局天干更透丙戌字主大权贵' },

  { hourGanZhi: '己亥', dayZhi: '辰', test: (_ps, mz) => mz === '寅', verdict: '日德格寅月生吉', quote: '日徳格寅月生吉' },

  { hourGanZhi: '己亥', dayZhi: '辰', test: (_ps, mz) => mz === '辰', verdict: '辰月为僧道主富平人孤克', quote: '辰月为僧道主富平人孤尅' },

  { hourGanZhi: '己亥', dayZhi: '辰', test: (_ps, mz) => mz === '戌', verdict: '戌月冲辰吉', quote: '戌月冲辰巳月冲亥' },

  { hourGanZhi: '己亥', dayZhi: '辰', test: (_ps, mz) => mz === '巳', verdict: '巳月冲亥丙旺库俱吉', quote: '巳月冲亥丙旺库俱吉' },

  { hourGanZhi: '己亥', dayZhi: '辰', test: (_ps, mz) => ['卯', '未'].includes(mz), verdict: '卯未防行金水运贵', quote: '卯未防行金水运' },

  { hourGanZhi: '己亥', dayZhi: '辰', test: (_ps, mz) => ['申', '子'].includes(mz), verdict: '申子防行木火运贵', quote: '申子防行木火运俱贵' },

  { hourGanZhi: '己亥', dayZhi: '午', test: (_ps, mz) => ['寅', '巳', '午'].includes(mz), verdict: '寅巳午月生妻重子晚不贵即富', quote: '寅巳午月生妻重子晚不贵即富' },

  { hourGanZhi: '己亥', dayZhi: '午', seasons: ['秋', '冬'], verdict: '秋冬名利进退', quote: '秋冬名利进退' },

  { hourGanZhi: '己亥', dayZhi: '午', test: (_ps, mz) => ['酉', '午', '戌'].includes(mz), verdict: '酉午戌大贵', quote: '酉午戌大贵' },

  { hourGanZhi: '己亥', dayZhi: '申', seasons: ['春', '夏'], verdict: '春夏生移根换叶就妻改福', quote: '春夏生移根换叶就妻改福' },

  { hourGanZhi: '己亥', dayZhi: '申', seasons: ['秋', '冬'], verdict: '秋冬平常', quote: '秋冬平常未月行水' },

  { hourGanZhi: '己亥', dayZhi: '申', test: (_ps, mz) => mz === '酉', verdict: '酉月行东南运风宪', quote: '酉月行东南运风宪' },

  { hourGanZhi: '己亥', dayZhi: '戌', test: (_ps, mz) => ['寅', '卯', '巳', '午'].includes(mz), verdict: '寅卯巳午木生火炎妻伤子少聪明富贵', quote: '寅卯巳午木生火炎妻伤子少聪明富贵' },

  { hourGanZhi: '己亥', dayZhi: '戌', test: (_ps, mz) => ['酉', '亥', '子', '丑'].includes(mz), verdict: '酉亥子丑平常', quote: '酉亥子丑平常' },

  { hourGanZhi: '己亥', dayZhi: '戌', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '东运亦贵', quote: '酉亥子丑平常东运亦贵' },
  // ── 六丙日己亥时：鬼旺身绝，通身旺月有倚托者化鬼为官 ──
  { hourGanZhi: '己亥', dayZhi: '*', verdict: '鬼旺身绝（丙见己为伤煞壬为正鬼甲为倒食，亥上有明己旺壬生甲丙火绝气；通身旺月有倚托者化鬼为官主贵终亦凶狠；身弱无倚托柱透壬字为祸百端）', quote: '丙日己亥时鬼旺身絶丙见己为伤煞壬为正鬼' },

  { hourGanZhi: '己亥', dayZhi: '午', verdict: '武贵', quote: '武贵寅月行金水运' },
];

// B1829 六丙日十二时断判定：丙日主 + 日支∈{子寅辰午申戌} + 月支为地
// 支 + 时柱在十二时段集合内。匹配顺序：同 dayZhi 先条件条后无条件兜底
// （语序 first-match），无日柱条命中时段总纲（dayZhi '*'）。
export function assessBingRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '丙' || !BING_DAY_ZHIS.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = BING_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length) return null;
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: p.zhi } : p));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}

// ===================================================================
// B1833（三百八十七）六戊日十二时断（卷七 L3391~L3645，12 段 × 6 戊
// 日柱 ≈220+ 条）。口径：戊日主 × 时柱（壬子/癸丑/甲寅/乙卯/丙辰/
// 丁巳/戊午/己未/庚申/辛酉/壬戌/癸亥——戊戌时原文标题笔误作「六戊日
// 戊戌时断」而内文通篇「壬戌时」，按时柱周期归壬戌，诚实登记）。
// 匹配：同 dayZhi 条件条语序 first-match（特异前置），无命中落段
// 总纲（dayZhi '*'）。
// 不实装（诚实登记）：命例引证（【】块：杨巍/王鏊/梁储/马文升/鄢懋
// 卿/赵贞吉/孙交/唐効纯/张元忭/葛守礼/顾宪成/沈链/王崇古/钱福/
// 张琏/赵志皋/李文进/姚谟/刘铤等 70+ 例）、【一云】【经云】
// 【神白经云】【又云】异说引注、诗诀收束局名（财旺生官局/化合南离局/
// 时上偏官局/天禄朝元局/水库藏财局/风云聚会局/石中藏玉局/古镜重磨局/
// 食神生旺局/时上伤官局/弃旧迎新局/天干化火象 12 局——格意已并入
// 段总纲 verdict）、行运吉凶细则（verdict 括注除外）。
// ===================================================================

const WU_DAY_ZHIS = ['子', '寅', '辰', '午', '申', '戌'];

export const WU_RI_SHIDUAN_RULES: readonly RishiduanRule[] = [
  // ── 六戊日壬子时：财旺生官（壬妻财子上旺），不化者获财，化落水乡
  { hourGanZhi: '壬子', dayZhi: '*', verdict: '妻财俱旺（戊以壬为妻财，子上壬旺戊土无气）；生辰戌丑未月不化者获财；若合癸化落水旺乡火不显其光，作事无成虚而不实当患目灾；通月气旺者贵（财旺生官局）', quote: '月通四季墓中财' },
  { hourGanZhi: '壬子', dayZhi: '子', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯月禄马朝元显贵（财星格）', quote: '寅卯月禄马朝元显贵' },
  { hourGanZhi: '壬子', dayZhi: '子', test: (_ps, mz) => ['酉', '亥', '丑'].includes(mz), verdict: '酉亥丑年月西北运金紫风宪', quote: '酉亥丑年月西北运金紫风宪' },
  { hourGanZhi: '壬子', dayZhi: '子', test: (ps) => zhiOf(ps, '乙') || zhiOf(ps, '卯'), verdict: '忌乙卯年刑', quote: '忌乙卯年刑' },
  { hourGanZhi: '壬子', dayZhi: '子', test: (_ps, mz) => mz === '巳', verdict: '忌癸巳月旺中刑', quote: '忌癸巳月旺中刑' },
  { hourGanZhi: '壬子', dayZhi: '子', test: (_ps, mz) => mz === '午', verdict: '忌丙午月旺中受刑', quote: '丙午月旺中受刑' },
  { hourGanZhi: '壬子', dayZhi: '寅', test: (_ps, mz) => mz === '卯', verdict: '卯月正官格贵', quote: '卯月正官格贵' },
  { hourGanZhi: '壬子', dayZhi: '寅', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏乖', quote: '夏乖' },
  { hourGanZhi: '壬子', dayZhi: '寅', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋少顺', quote: '秋少顺' },
  { hourGanZhi: '壬子', dayZhi: '寅', test: (_ps, mz) => ['丑', '酉'].includes(mz), verdict: '丑酉年月吉', quote: '丑酉年月吉' },
  { hourGanZhi: '壬子', dayZhi: '寅', test: (_ps, mz) => mz === '巳', verdict: '忌己巳月刑', quote: '忌己巳月刑' },
  { hourGanZhi: '壬子', dayZhi: '寅', test: (_ps, mz) => mz === '亥', verdict: '忌己亥月凶刑', quote: '己亥月凶刑' },
  { hourGanZhi: '壬子', dayZhi: '辰', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春财官旺贵', quote: '春财官旺贵' },
  { hourGanZhi: '壬子', dayZhi: '辰', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏乖', quote: '夏乖' },
  { hourGanZhi: '壬子', dayZhi: '辰', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋少顺', quote: '秋少顺' },
  { hourGanZhi: '壬子', dayZhi: '辰', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬财旺行西南运五六品贵', quote: '冬财旺行西南运五六品贵' },
  { hourGanZhi: '壬子', dayZhi: '辰', test: (_ps, mz) => mz === '辰', verdict: '忌庚辰月自刑凶', quote: '忌庚辰月自刑凶' },
  { hourGanZhi: '壬子', dayZhi: '辰', test: (_ps, mz) => mz === '巳', verdict: '忌辛巳月截路凶刑', quote: '辛巳月截路凶刑' },
  { hourGanZhi: '壬子', dayZhi: '辰', test: (_ps, mz) => mz === '丑', verdict: '忌乙丑月破败凶', quote: '乙丑月破败凶' },
  { hourGanZhi: '壬子', dayZhi: '午', test: (_ps, mz) => true, verdict: '时日并冲忧伤妻子', quote: '时日并冲忧伤妻子' },
  { hourGanZhi: '壬子', dayZhi: '午', test: (_ps, mz) => ['己', '午'].includes(mz), verdict: '己午年月风宪', quote: '己午年月风宪' },
  { hourGanZhi: '壬子', dayZhi: '午', test: (_ps, mz) => ['寅', '卯', '亥'].includes(mz), verdict: '寅卯亥六卿', quote: '寅卯亥六卿' },
  { hourGanZhi: '壬子', dayZhi: '午', test: (_ps, mz) => mz === '申', verdict: '申月行木火运侯伯', quote: '申月行木火运侯伯' },
  { hourGanZhi: '壬子', dayZhi: '午', test: (_ps, mz) => mz === '午', verdict: '忌丙午月身不全', quote: '忌丙午月身不全' },
  { hourGanZhi: '壬子', dayZhi: '午', test: (_ps, mz) => mz === '亥', verdict: '忌癸亥自刑夭', quote: '癸亥自刑夭' },
  { hourGanZhi: '壬子', dayZhi: '午', test: (ps) => zhiOf(ps, '子') && zhiOf(ps, '午'), verdict: '年月子午不杂丑戌又刑俱主大贵', quote: '月子午不杂丑戌又刑俱主大贵' },
  { hourGanZhi: '壬子', dayZhi: '申', test: (_ps, mz) => ['酉', '子'].includes(mz), verdict: '子酉年月时上偏财贵', quote: '子酉年月时上偏财贵' },
  { hourGanZhi: '壬子', dayZhi: '申', test: (_ps, mz) => ['己', '午', '未', '戌'].includes(mz), verdict: '己午未戌身有制化用财亦专皆以吉论', quote: '己午未戌身有制化用财亦专' },
  { hourGanZhi: '壬子', dayZhi: '申', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉食伤生财天干透甲乙者富贵双全', quote: '申酉食伤生财天干透甲乙者富贵双全' },
  { hourGanZhi: '壬子', dayZhi: '申', test: (_ps, mz) => mz === '巳', verdict: '忌己巳月刑害', quote: '忌己巳月刑害' },
  { hourGanZhi: '壬子', dayZhi: '申', test: (_ps, mz) => mz === '午', verdict: '忌壬午月夭伤', quote: '壬午月夭伤' },
  { hourGanZhi: '壬子', dayZhi: '申', test: (_ps, mz) => mz === '亥', verdict: '忌癸亥月孤贫', quote: '癸亥月孤贫' },
  { hourGanZhi: '壬子', dayZhi: '戌', test: (_ps, mz) => ['寅', '巳', '午'].includes(mz), verdict: '寅巳午年月去财留印三四品贵（能见义忘利取印舍财）', quote: '寅巳午年月去财留印三四品贵' },
  { hourGanZhi: '壬子', dayZhi: '戌', test: (_ps, mz) => ['子', '酉'].includes(mz), verdict: '子酉五品翰林', quote: '子酉五品翰林' },
  { hourGanZhi: '壬子', dayZhi: '戌', test: (ps) => zhiOf(ps, '酉') && !zhiOf(ps, '卯') && !zhiOf(ps, '辰'), verdict: '纯酉水木运玉堂极贵', quote: '纯酉水木运玉堂极贵' },
  { hourGanZhi: '壬子', dayZhi: '戌', test: (_ps, mz) => mz === '午', verdict: '忌戊午月刺面短夭', quote: '忌戊午月刺靣短夭' },
  { hourGanZhi: '壬子', dayZhi: '戌', test: (_ps, mz) => mz === '卯', verdict: '忌辛卯月破败凶刑', quote: '辛卯月破败凶刑' },
  { hourGanZhi: '壬子', dayZhi: '戌', test: (_ps, mz) => mz === '丑', verdict: '忌癸丑月受刑', quote: '癸丑月受刑' },
  { hourGanZhi: '壬子', dayZhi: '戌', test: (_ps, mz) => mz === '午', verdict: '忌庚午月贫瞽', quote: '庚午月贫瞽' },
  // ── 六戊日癸丑时：从妻成配偶（癸妻财丑余气），化火为人聪明
  { hourGanZhi: '癸丑', dayZhi: '*', verdict: '却去从妻成配偶（戊以癸为妻财，丑中癸余气从财）；癸旺通月气化为真火为人聪明；通土气主富贵操权；夏月行东方运贵显', quote: '却去从妻成配偶' },
  { hourGanZhi: '癸丑', dayZhi: '子', test: (ps, mz) => ['午', '酉'].includes(mz) && (ganOf(ps, '庚') || ganOf(ps, '乙')), verdict: '年月午酉干透庚乙贵禄交加遇者主极品', quote: '年月午酉干透庚乙贵禄交加' },
  { hourGanZhi: '癸丑', dayZhi: '寅', test: (_ps, mz) => ['寅', '巳', '午', '未', '戌'].includes(mz), verdict: '寅巳午未戌月化火吉', quote: '寅巳午未戌月化火吉' },
  { hourGanZhi: '癸丑', dayZhi: '寅', test: (_ps, mz) => ['秋', '冬'].includes(SEASON[mz]), verdict: '秋冬平常', quote: '秋冬平常' },
  { hourGanZhi: '癸丑', dayZhi: '辰', test: (_ps, mz) => ['寅', '巳', '午', '未', '戌'].includes(mz), verdict: '寅巳午未戌月化火得地', quote: '寅巳午未戌月化火得地' },
  { hourGanZhi: '癸丑', dayZhi: '辰', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '申子辰财局亦吉', quote: '申子辰财局亦吉' },
  { hourGanZhi: '癸丑', dayZhi: '辰', test: (ps) => ganOf(ps, '戊') && zhiCount(ps, '辰') + zhiCount(ps, '戌') + zhiCount(ps, '丑') + zhiCount(ps, '未') >= 4, verdict: '年月干支纯土得四库全者贵', quote: '年月干支纯土得四库全者贵' },
  { hourGanZhi: '癸丑', dayZhi: '午', test: (_ps, mz) => ['寅', '戌', '未', '午'].includes(mz), verdict: '寅戌未午年月聪明特达威权', quote: '寅戌未午年月聪明特逹威权' },
  { hourGanZhi: '癸丑', dayZhi: '申', test: (_ps, mz) => ['辰', '戌', '丑', '未', '午'].includes(mz), verdict: '辰戌丑未午月生富贵爱酒色', quote: '辰戌丑未午月生富贵爱酒色' },
  { hourGanZhi: '癸丑', dayZhi: '申', test: (_ps, mz) => ['夏'].includes(SEASON[mz]) || ['巳', '午'].includes(mz), verdict: '夏东方运贵', quote: '夏东方运贵' },
  { hourGanZhi: '癸丑', dayZhi: '申', test: (_ps, mz) => ['秋', '冬'].includes(SEASON[mz]), verdict: '秋冬财旺生官；若身衰不夭即贫', quote: '秋冬财旺生官若身衰不夭即贫' },
  { hourGanZhi: '癸丑', dayZhi: '戌', test: (_ps, mz) => ['夏'].includes(SEASON[mz]) || ['巳', '午'].includes(mz), verdict: '夏生东方运贵', quote: '夏生东方运贵' },
  { hourGanZhi: '癸丑', dayZhi: '戌', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月富贵操权好花酒风流', quote: '辰戌丑未月富贵操权好花酒风流' },
  // ── 六戊日甲寅时：身衰鬼旺（甲鬼寅建禄），有倚托化鬼为官
  { hourGanZhi: '甲寅', dayZhi: '*', verdict: '身衰鬼旺（戊以甲为鬼，寅中甲建禄丙生身）；通身旺月有倚托有救助化鬼为官主富贵，反此贫夭；行身旺运亦吉', quote: '病中又被鬼伤身' },
  { hourGanZhi: '甲寅', dayZhi: '子', test: (_ps, mz) => mz === '未', verdict: '未月生干有制伏贵', quote: '未月生干有制伏贵' },
  { hourGanZhi: '甲寅', dayZhi: '子', test: (_ps, mz) => mz === '午', verdict: '午月无制聪明近贵', quote: '午月无制聪明近贵' },
  { hourGanZhi: '甲寅', dayZhi: '子', test: (_ps, mz) => ['辰', '戌', '丑'].includes(mz), verdict: '辰戌丑身旺', quote: '辰戌丑身旺' },
  { hourGanZhi: '甲寅', dayZhi: '子', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯煞旺但有印有制贵', quote: '亥卯煞旺但有印有制贵' },
  { hourGanZhi: '甲寅', dayZhi: '子', test: (ps) => zhiOf(ps, '丑') && ganOf(ps, '乙') && !zhiOf(ps, '申') && !zhiOf(ps, '酉'), verdict: '纯乙丑年月金紫', quote: '纯乙丑年月金紫' },
  { hourGanZhi: '甲寅', dayZhi: '寅', test: (_ps) => true, verdict: '身旺骨肉不同居', quote: '身旺骨肉不同居' },
  { hourGanZhi: '甲寅', dayZhi: '寅', test: (_ps, mz) => mz === '午', verdict: '午月刃印带煞', quote: '午月刃印带煞' },
  { hourGanZhi: '甲寅', dayZhi: '寅', test: (_ps, mz) => mz === '子', verdict: '子月正财党煞干透制', quote: '子月正财党煞干透制' },
  { hourGanZhi: '甲寅', dayZhi: '寅', test: (ps) => ['亥', '卯', '未'].filter(z => zhiOf(ps, z)).length === 3 && ganOf(ps, '戊') && !ganOf(ps, '甲') && !ganOf(ps, '乙'), verdict: '亥卯未纯煞身柔干透刃行西南兵权万里', quote: '亥卯未纯煞身柔干透刃' },
  { hourGanZhi: '甲寅', dayZhi: '寅', test: (_ps, mz) => ['己', '丑', '戌'].includes(mz), verdict: '己丑戌年月身旺敌煞', quote: '己丑戌年月身旺敌煞' },
  { hourGanZhi: '甲寅', dayZhi: '寅', test: (_ps, mz) => ['酉', '丑', '申'].includes(mz), verdict: '酉丑申制煞皆主大贵', quote: '酉丑申制煞皆主大贵' },
  { hourGanZhi: '甲寅', dayZhi: '辰', test: (_ps, mz) => true, verdict: '时上偏官印绶带煞', quote: '时上偏官印绶带煞' },
  { hourGanZhi: '甲寅', dayZhi: '辰', test: (ps) => ganOf(ps, '庚') || ganOf(ps, '辛'), verdict: '柱有庚辛制伏者贵', quote: '柱有庚辛制伏者贵' },
  { hourGanZhi: '甲寅', dayZhi: '辰', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未身旺亦贵', quote: '辰戌丑未身旺亦贵' },
  { hourGanZhi: '甲寅', dayZhi: '午', test: (_ps) => true, verdict: '日羊刃时偏官以刃合煞贵', quote: '日羊刃时偏官以刃合煞贵' },
  { hourGanZhi: '甲寅', dayZhi: '午', test: (_ps, mz) => ['酉', '丑'].includes(mz), verdict: '己酉丑月刀笔惊人', quote: '己酉丑月刀笔惊人' },
  { hourGanZhi: '甲寅', dayZhi: '午', test: (ps, mz) => ['寅', '卯', '辰', '巳', '戌', '子'].includes(mz) && (ganOf(ps, '庚') || ganOf(ps, '辛')), verdict: '寅卯辰巳戌子年月天干有制伏俱主大贵', quote: '寅卯辰巳戌子年月天干有制伏俱主大贵' },
  { hourGanZhi: '甲寅', dayZhi: '申', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉伤官带煞土厚地方贵', quote: '申酉伤官带煞土厚地方贵' },
  { hourGanZhi: '甲寅', dayZhi: '申', test: (_ps, mz) => ['丑', '卯'].includes(mz), verdict: '丑卯年月去煞留官大贵要行金火运位极人臣', quote: '丑卯年月去煞留官大贵' },
  { hourGanZhi: '甲寅', dayZhi: '戌', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月行水木运三品', quote: '辰戌丑未月行水木运三品' },
  { hourGanZhi: '甲寅', dayZhi: '戌', test: (_ps, mz) => ['丑', '未'].includes(mz), verdict: '丑未年月行金水运富贵双全', quote: '丑未年月行金水运富贵双全' },
  { hourGanZhi: '甲寅', dayZhi: '戌', test: (_ps, mz) => ['申', '子', '酉'].includes(mz), verdict: '申子酉子年月俱贵子孙亦昌', quote: '申子酉子年月俱贵子孙亦昌' },
  { hourGanZhi: '甲寅', dayZhi: '戌', test: (_ps, mz) => ['己', '午'].includes(mz), verdict: '己午贵伤妻害子', quote: '己午贵伤妻害子' },
  // ── 六戊日乙卯时：官强身弱（乙官卯上旺戊死），身旺有托贵显
  { hourGanZhi: '乙卯', dayZhi: '*', verdict: '官强身弱（戊用乙为官，卯上乙旺戊死）；无倚托不通月气身弱化官为鬼纵贵寿夭；通月气身旺有托柱中不见申酉辛庚伤官甲木破命者贵显', quote: '四柱伤官不见好' },
  { hourGanZhi: '乙卯', dayZhi: '子', test: (_ps) => true, verdict: '时日相刑伤妻害子自成自立；年月再遇主风宪', quote: '时日相刑伤妻害子' },
  { hourGanZhi: '乙卯', dayZhi: '子', test: (ps) => zhiOf(ps, '午') && zhiOf(ps, '酉') && zhiOf(ps, '卯') && zhiOf(ps, '子'), verdict: '午酉四正全大贵', quote: '午酉四正全大贵' },
  { hourGanZhi: '乙卯', dayZhi: '寅', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子年月妻贤子孝贵', quote: '亥子年月妻贤子孝贵' },
  { hourGanZhi: '乙卯', dayZhi: '寅', test: (_ps, mz) => ['卯', '辰'].includes(mz), verdict: '卯辰纯吉', quote: '卯辰纯吉' },
  { hourGanZhi: '乙卯', dayZhi: '寅', test: (_ps, mz) => ['寅', '巳'].includes(mz), verdict: '寅巳亦吉', quote: '寅巳亦吉' },
  { hourGanZhi: '乙卯', dayZhi: '辰', test: (_ps) => true, verdict: '身孤贵', quote: '身孤贵' },
  { hourGanZhi: '乙卯', dayZhi: '辰', test: (_ps, mz) => ['己', '卯'].includes(mz), verdict: '己卯年月身强官旺荣身显祖子孝妻贤', quote: '己卯年月身强官旺荣身显祖' },
  { hourGanZhi: '乙卯', dayZhi: '午', test: (_ps, mz) => ['子', '寅', '卯', '辰', '午', '未', '申', '亥'].includes(mz), verdict: '子寅卯辰午未申亥年月俱主贵显', quote: '子寅卯辰午未申亥年月俱主贵显' },
  { hourGanZhi: '乙卯', dayZhi: '午', test: (_ps, mz) => true, verdict: '刃格正官去刃为福', quote: '刃格正官去刃为福' },
  { hourGanZhi: '乙卯', dayZhi: '申', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春贵', quote: '春贵' },
  { hourGanZhi: '乙卯', dayZhi: '申', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏近贵', quote: '夏近贵' },
  { hourGanZhi: '乙卯', dayZhi: '申', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋孤苦', quote: '秋孤苦' },
  { hourGanZhi: '乙卯', dayZhi: '申', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬富贵双全', quote: '冬富贵双全' },
  { hourGanZhi: '乙卯', dayZhi: '申', test: (_ps, mz) => mz === '巳', verdict: '巳月木火运五品上贵', quote: '巳月木火运五品上贵' },
  { hourGanZhi: '乙卯', dayZhi: '戌', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春官旺', quote: '春官旺' },
  { hourGanZhi: '乙卯', dayZhi: '戌', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏官印双全贵显', quote: '夏官印双全贵显' },
  { hourGanZhi: '乙卯', dayZhi: '戌', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋平', quote: '秋平' },
  { hourGanZhi: '乙卯', dayZhi: '戌', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬贵', quote: '冬贵' },
  { hourGanZhi: '乙卯', dayZhi: '戌', test: (_ps, mz) => ['戌', '丑'].includes(mz), verdict: '戌丑年月方面三品', quote: '戌丑年月方面三品' },
  { hourGanZhi: '乙卯', dayZhi: '戌', test: (_ps, mz) => mz === '戌', verdict: '戌月行东方运孤贫', quote: '戌月行东方运孤贫' },
  // ── 六戊日丙辰时：官藏财库（丙倒食辰库壬癸），有倚托通月气贵显
  { hourGanZhi: '丙辰', dayZhi: '*', verdict: '官藏财库（戊用壬癸为财乙为官丙为倒食；辰上丙无气壬癸入库乙有余气）；有倚托通月气者贵显（水库藏财局：无冲库不开）', quote: '宝藏财库利于身' },
  { hourGanZhi: '丙辰', dayZhi: '子', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春生近贵', quote: '春生近贵' },
  { hourGanZhi: '丙辰', dayZhi: '子', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏辛苦', quote: '夏辛苦' },
  { hourGanZhi: '丙辰', dayZhi: '子', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋权高寿促', quote: '秋权高寿促' },
  { hourGanZhi: '丙辰', dayZhi: '子', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬财通火土有倚托者贵', quote: '冬财通火土有倚托者贵' },
  { hourGanZhi: '丙辰', dayZhi: '寅', test: (_ps) => true, verdict: '龙吟虎啸中年大贵', quote: '龙吟虎啸中年大贵' },
  { hourGanZhi: '丙辰', dayZhi: '寅', test: (_ps, mz) => mz === '子', verdict: '子月北运土厚地方官至三品', quote: '子月北运土厚地方官至三品' },
  { hourGanZhi: '丙辰', dayZhi: '寅', test: (_ps, mz) => ['丑', '辰'].includes(mz), verdict: '丑辰年月四五品贵', quote: '丑辰年月四五品贵' },
  { hourGanZhi: '丙辰', dayZhi: '寅', test: (ps, mz) => ['寅', '午', '戌'].includes(mz) && ganOf(ps, '戊') === false, verdict: '寅午戌年通土气月行木火运极品', quote: '寅午戌年通土气月行木火运极品' },
  { hourGanZhi: '丙辰', dayZhi: '辰', test: (_ps) => true, verdict: '克父大发', quote: '尅父大发' },
  { hourGanZhi: '丙辰', dayZhi: '辰', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '水木月行身旺运贵', quote: '水木月行身旺运贵' },
  { hourGanZhi: '丙辰', dayZhi: '午', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯年月行东北运富贵', quote: '亥卯年月行东北运富贵' },
  { hourGanZhi: '丙辰', dayZhi: '午', test: (_ps, mz) => ['未', '丑'].includes(mz), verdict: '未丑行西南运风宪', quote: '未丑行西南运风宪' },
  { hourGanZhi: '丙辰', dayZhi: '申', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月贵', quote: '辰戌丑未月贵' },
  { hourGanZhi: '丙辰', dayZhi: '申', test: (_ps, mz) => true, verdict: '不通土气行土运亦贵', quote: '不通土气行土运亦贵' },
  { hourGanZhi: '丙辰', dayZhi: '戌', test: (_ps) => true, verdict: '时日并冲忧伤妻子魁罡行东北方运主权重发福', quote: '时日并冲忧伤妻子魁罡' },
  { hourGanZhi: '丙辰', dayZhi: '戌', test: (_ps, mz) => mz === '酉', verdict: '酉月近贵无福禄', quote: '酉月近贵无福禄' },
  { hourGanZhi: '丙辰', dayZhi: '戌', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未月以官印论贵', quote: '亥卯未月以官印论贵' },
  // ── 六戊日丁巳时：印绶遇禄（戊禄巳丁印帝旺），忌财官见刑冲
  { hourGanZhi: '丁巳', dayZhi: '*', verdict: '印绶遇禄（戊禄居巳见丁为印，巳上丁火帝旺）；年月支干不宜见财官（见官损禄见财损印）；不见官煞不行财官行食伤印运高贵；忌刑冲破害（风云聚会局）', quote: '印生日禄喜归时' },
  { hourGanZhi: '丁巳', dayZhi: '子', test: (_ps, mz) => mz === '子', verdict: '子月正财土厚地方显达', quote: '子月正财土厚地方显逹' },
  { hourGanZhi: '丁巳', dayZhi: '子', test: (_ps, mz) => ['亥', '丑'].includes(mz), verdict: '亥丑年月官居极品内臣中富贵双全', quote: '亥丑年月官居极品' },
  { hourGanZhi: '丁巳', dayZhi: '寅', test: (_ps) => true, verdict: '寅巳相刑忧伤妻子', quote: '寅巳相刑忧伤妻子' },
  { hourGanZhi: '丁巳', dayZhi: '寅', test: (_ps, mz) => mz === '午', verdict: '午月东北运风宪', quote: '午月东北运风宪' },
  { hourGanZhi: '丁巳', dayZhi: '寅', test: (_ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午年月四品', quote: '寅午年月四品' },
  { hourGanZhi: '丁巳', dayZhi: '辰', test: (_ps, mz) => ['己', '酉', '丑'].includes(mz), verdict: '己酉丑月性格风流威权重大', quote: '己酉丑月性格风流威权重大' },
  { hourGanZhi: '丁巳', dayZhi: '辰', test: (ps) => !ganOf(ps, '壬') && !ganOf(ps, '癸') && !zhiOf(ps, '亥') && !zhiOf(ps, '子'), verdict: '年月支干不见财官青云得路', quote: '年月支干不见财官青云得路' },
  { hourGanZhi: '丁巳', dayZhi: '辰', test: (_ps, mz) => ['亥', '戌'].includes(mz), verdict: '亥戌行南运五六品贵', quote: '亥戌行南运五六品贵' },
  { hourGanZhi: '丁巳', dayZhi: '辰', test: (_ps, mz) => mz === '申', verdict: '申行北运贵', quote: '申行北运贵' },
  { hourGanZhi: '丁巳', dayZhi: '午', test: (ps) => !ganOf(ps, '甲') && !ganOf(ps, '乙') && !zhiOf(ps, '卯') && !zhiOf(ps, '寅'), verdict: '柱无甲乙卯寅日禄归时格（戊禄居时丁禄居日互换禄）高贵行伤食印运吉', quote: '日禄归时格又戊禄居时丁禄居日为互换禄' },
  { hourGanZhi: '丁巳', dayZhi: '午', test: (ps) => ganOf(ps, '甲') || ganOf(ps, '乙') || zhiOf(ps, '卯') || zhiOf(ps, '寅') || zhiOf(ps, '未'), verdict: '有甲乙寅卯未字作官印取用亦贵', quote: '有甲乙寅卯未字作官印取用亦贵' },
  { hourGanZhi: '丁巳', dayZhi: '申', test: (_ps, mz) => ['春', '夏'].includes(SEASON[mz]), verdict: '春夏平', quote: '春夏平' },
  { hourGanZhi: '丁巳', dayZhi: '申', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋成败', quote: '秋成败' },
  { hourGanZhi: '丁巳', dayZhi: '申', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬富贵行木金运吉', quote: '冬富贵行木金运吉' },
  { hourGanZhi: '丁巳', dayZhi: '戌', test: (ps) => !zhiOf(ps, '辰') && !zhiOf(ps, '戌') && !zhiOf(ps, '丑') && !zhiOf(ps, '未') && !ganOf(ps, '壬') && !ganOf(ps, '癸') && !zhiOf(ps, '亥') && !zhiOf(ps, '子'), verdict: '无冲破年月不见财官不行财官运贵', quote: '无冲破年月不见财官不行财官运贵' },
  { hourGanZhi: '丁巳', dayZhi: '戌', test: (_ps, mz) => mz === '寅', verdict: '寅月作偏官论行未申运贵', quote: '寅月作偏官论行未申运贵' },
  { hourGanZhi: '丁巳', dayZhi: '戌', test: (_ps, mz) => mz === '子', verdict: '子月透甲亦贵', quote: '子月透甲亦贵' },
  { hourGanZhi: '丁巳', dayZhi: '戌', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未虽见财官俱吉（归禄格不忌官煞与财以身旺得之反为福）', quote: '亥卯未虽见财官俱吉' },
  // ── 六戊日戊午时：刃神重叠（午刃），刑冲破害反良
  { hourGanZhi: '戊午', dayZhi: '*', verdict: '刃神重叠（戊以午为刃性狠多刚）；见刑冲破害刃神受制通月气者为边疆武职；月中有化气得天时者大贵；年月干见甲僧道命；年中火旺戊土被焚多患脾肺疾；月不通寅午戌亥通运气者亦贵（石中藏玉局）', quote: '为人凶狠性多刚' },
  { hourGanZhi: '戊午', dayZhi: '子', test: (_ps, mz) => ['己', '寅', '戌'].includes(mz), verdict: '己寅戌月风宪', quote: '己寅戌月风宪' },
  { hourGanZhi: '戊午', dayZhi: '子', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏不镕铸先刑后发旺处多官灾破祖', quote: '夏不镕铸先刑后发' },
  { hourGanZhi: '戊午', dayZhi: '寅', test: (_ps, mz) => mz === '戌', verdict: '戌月三合火局干透癸化得天时地利者贵', quote: '戌月三合火局干透癸化得天时地利者贵' },
  { hourGanZhi: '戊午', dayZhi: '寅', test: (_ps, mz) => ['申', '子'].includes(mz), verdict: '年月申子防水寅午防火有既济之妙', quote: '年月申子防水寅午防火有旣济之妙' },
  { hourGanZhi: '戊午', dayZhi: '寅', test: (_ps, mz) => mz === '辰', verdict: '辰月亦得', quote: '辰月亦得' },
  { hourGanZhi: '戊午', dayZhi: '寅', test: (_ps, mz) => mz === '酉', verdict: '酉伤官', quote: '酉伤官未官印俱吉' },
  { hourGanZhi: '戊午', dayZhi: '寅', test: (_ps, mz) => mz === '未', verdict: '未官印俱吉', quote: '酉伤官未官印俱吉' },
  { hourGanZhi: '戊午', dayZhi: '辰', test: (ps) => !zhiOf(ps, '寅') && !zhiOf(ps, '巳') && !ganOf(ps, '甲') && !ganOf(ps, '乙'), verdict: '拱禄格年月无寅巳甲乙字贵', quote: '拱禄格年月无寅巳甲乙字贵' },
  { hourGanZhi: '戊午', dayZhi: '辰', test: (_ps, mz) => ['卯', '申'].includes(mz), verdict: '卯申武职', quote: '卯申武职' },
  { hourGanZhi: '戊午', dayZhi: '辰', test: (_ps, mz) => ['酉', '丑', '亥'].includes(mz), verdict: '酉丑亥行南运贵', quote: '酉丑亥行南运贵' },
  { hourGanZhi: '戊午', dayZhi: '午', test: (_ps) => true, verdict: '先刑后发多不善终', quote: '先刑后发多不善终' },
  { hourGanZhi: '戊午', dayZhi: '午', test: (_ps, mz) => ['寅', '巳', '午', '戌'].includes(mz), verdict: '寅巳午戌年月印绶大贵', quote: '寅巳午戌年月印绶大贵' },
  { hourGanZhi: '戊午', dayZhi: '午', test: (ps) => zhiCount(ps, '午') >= 3, verdict: '纯午武职威权名重镇藩', quote: '纯午武职威权名重镇藩' },
  { hourGanZhi: '戊午', dayZhi: '午', test: (_ps, mz) => ['亥', '卯', '未', '申'].includes(mz), verdict: '亥卯未申富贵双全', quote: '亥卯未申富贵双全' },
  { hourGanZhi: '戊午', dayZhi: '申', test: (_ps, mz) => true, verdict: '拱贵格', quote: '拱贵格' },
  { hourGanZhi: '戊午', dayZhi: '申', test: (_ps, mz) => ['寅'].includes(mz), verdict: '年月逢寅行南运风宪', quote: '年月逢寅行南运风宪' },
  { hourGanZhi: '戊午', dayZhi: '申', test: (_ps, mz) => mz === '午', verdict: '逢午贵寿', quote: '逢午贵寿' },
  { hourGanZhi: '戊午', dayZhi: '申', test: (_ps, mz) => mz === '戌', verdict: '戌文贵', quote: '戌文贵' },
  { hourGanZhi: '戊午', dayZhi: '申', test: (_ps, mz) => mz === '未', verdict: '有未填实巳建禄相连一片者大贵', quote: '有未填实已建禄相连一片者大贵' },
  { hourGanZhi: '戊午', dayZhi: '戌', test: (_ps, mz) => ['卯', '午'].includes(mz), verdict: '卯午年月官运贵显', quote: '卯午年月官运贵显' },
  { hourGanZhi: '戊午', dayZhi: '戌', test: (_ps) => true, verdict: '大凶', quote: '大凶' },
  { hourGanZhi: '戊午', dayZhi: '戌', test: (_ps, mz) => mz === '寅', verdict: '寅印绶带煞变凶为吉', quote: '寅印绶带煞变凶为吉' },
  // ── 六戊日己未时：羊刃偏官（己刃甲鬼未合局），有制通月旺者贵
  { hourGanZhi: '己未', dayZhi: '*', verdict: '羊刃偏官（戊以己为羊刃甲为偏官，时上明暗二己为刃甲木未中合局）；见刑冲破害刃煞有制主贵；通月旺者平常衣禄二十年父母俱失；不通月气得寅申者贵（古镜重磨局）', quote: '羊刃偏官不怕冲' },
  { hourGanZhi: '己未', dayZhi: '子', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz) || ['申', '酉'].includes(mz), verdict: '月通土气行财官运贵', quote: '月通土气行财官运贵' },
  { hourGanZhi: '己未', dayZhi: '子', test: (_ps) => true, verdict: '时日相穿忧伤妻子早苦晚好', quote: '时日相穿忧伤妻子' },
  { hourGanZhi: '己未', dayZhi: '子', test: (_ps, mz) => ['亥', '子'].includes(mz) || ['亥', '卯', '未'].includes(mz), verdict: '水木月行身旺运贵', quote: '水木月行身旺运贵' },
  { hourGanZhi: '己未', dayZhi: '寅', test: (ps) => ganOf(ps, '甲') || ganOf(ps, '乙'), verdict: '年月透甲制刃', quote: '年月透甲制刃' },
  { hourGanZhi: '己未', dayZhi: '寅', test: (ps) => zhiOf(ps, '午') || zhiOf(ps, '未'), verdict: '地支午未身旺煞刃双显主大贵', quote: '地支午未身旺煞刃双显主大贵' },
  { hourGanZhi: '己未', dayZhi: '寅', test: (_ps) => true, verdict: '先难后易贵人提携不贵即富', quote: '先难后易贵人提携不贵即富' },
  { hourGanZhi: '己未', dayZhi: '辰', test: (_ps, mz) => ['春', '冬'].includes(SEASON[mz]), verdict: '春冬行北运富贵', quote: '春冬行北运富贵' },
  { hourGanZhi: '己未', dayZhi: '午', test: (_ps) => true, verdict: '羊刃偏官主人机谋寿促不然妻子难为重立重成', quote: '羊刃偏官主人机谋寿促' },
  { hourGanZhi: '己未', dayZhi: '午', test: (_ps, mz) => ['午', '亥'].includes(mz), verdict: '午亥年月金土运贵', quote: '午亥年月金土运贵' },
  { hourGanZhi: '己未', dayZhi: '午', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉富', quote: '申酉富' },
  { hourGanZhi: '己未', dayZhi: '申', test: (_ps) => true, verdict: '贵行财官运发福嫌寅冲煞有凶', quote: '贵行财官运发福嫌寅冲煞有凶' },
  { hourGanZhi: '己未', dayZhi: '戌', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春官旺贵', quote: '春官旺贵' },
  { hourGanZhi: '己未', dayZhi: '戌', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏印安稳', quote: '夏印安稳' },
  { hourGanZhi: '己未', dayZhi: '戌', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋平', quote: '秋平' },
  { hourGanZhi: '己未', dayZhi: '戌', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬孤苦', quote: '冬孤苦' },
  { hourGanZhi: '己未', dayZhi: '戌', test: (_ps, mz) => mz === '戌', verdict: '戌月魁罡格五六品贵', quote: '戌月魁罡格五六品贵' },
  { hourGanZhi: '己未', dayZhi: '戌', test: (ps, mz) => ['申', '子', '辰'].some(z => zhiOf(ps, z)) || ['寅', '午'].some(z => zhiOf(ps, z)) || zhiOf(ps, '酉') || ['亥', '卯'].some(z => zhiOf(ps, z)) || ['未'].includes(mz), verdict: '须年月申子辰会财寅午印绶己酉伤官亥卯官煞各成局面方吉', quote: '须年月申子辰防财寅午印绶己酉伤官亥卯官煞各成局面方吉' },
  // ── 六戊日庚申时：食神合禄（庚食申旺壬生），忌丙夺食甲丙卯寅
  { hourGanZhi: '庚申', dayZhi: '*', verdict: '干上食神喜相亲（戊以庚为食壬癸为财，申上庚旺壬生戊土有气）；无丙火夺食破财再无寅巳刑冲生秋月大贵；如有丙火甲寅并己为人反覆亦有功名；年月干止透甲三奇地支会局或止寅辰皆贵（食神生旺局）', quote: '干上食神喜相亲' },
  { hourGanZhi: '庚申', dayZhi: '子', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '生亥子月亦是合禄贵', quote: '若生亥子月亦是合禄贵' },
  { hourGanZhi: '庚申', dayZhi: '寅', test: (_ps) => true, verdict: '凶刑后发', quote: '凶刑后发' },
  { hourGanZhi: '庚申', dayZhi: '寅', test: (_ps, mz) => mz === '寅', verdict: '生寅月作食禄制煞论贵', quote: '如生寅月作食禄制煞论贵' },
  { hourGanZhi: '庚申', dayZhi: '辰', test: (_ps) => true, verdict: '专食合禄', quote: '専食合禄' },
  { hourGanZhi: '庚申', dayZhi: '辰', test: (ps) => zhiCount(ps, '寅') >= 2, verdict: '纯寅年月二寅不怕一冲亦贵', quote: '纯寅年月二寅不怕一冲亦贵' },
  { hourGanZhi: '庚申', dayZhi: '午', test: (ps, mz) => ['未', '酉', '丑'].includes(mz) && !ganOf(ps, '丙') && !ganOf(ps, '甲') && !zhiOf(ps, '卯') && !zhiOf(ps, '寅'), verdict: '未酉丑年月柱无丙甲卯寅入合禄格行西北运贵', quote: '未酉丑年月柱无丙甲卯寅入合禄格' },
  { hourGanZhi: '庚申', dayZhi: '午', test: (ps) => ganOf(ps, '甲') && ganOf(ps, '丙'), verdict: '有甲丙又合神藏煞没四柱纯阳格大贵', quote: '有甲丙又合神藏煞没四柱纯阳格大贵' },
  { hourGanZhi: '庚申', dayZhi: '申', test: (_ps) => true, verdict: '身禄同窠富贵两全', quote: '身禄同窠富贵两全' },
  { hourGanZhi: '庚申', dayZhi: '申', test: (_ps, mz) => ['子', '辰', '未', '酉'].includes(mz), verdict: '子辰未酉年月行西运入合禄格近上三品', quote: '子辰未酉年月行西运入合禄格近上三品' },
  { hourGanZhi: '庚申', dayZhi: '申', test: (_ps, mz) => ['丑', '戌'].includes(mz), verdict: '年月丑戌吉', quote: '年月丑戌吉' },
  { hourGanZhi: '庚申', dayZhi: '申', test: (_ps, mz) => ['辰', '戌'].includes(mz), verdict: '辰戌伤克平常', quote: '辰戌伤尅平常' },
  { hourGanZhi: '庚申', dayZhi: '申', test: (_ps, mz) => ['亥', '巳'].includes(mz), verdict: '亥巳年月行东北运一二品贵', quote: '亥巳年月行东北运一二品贵' },
  { hourGanZhi: '庚申', dayZhi: '戌', test: (_ps, mz) => mz === '子', verdict: '子月亦合禄格文贵三品', quote: '子月亦合禄格文贵三品' },
  { hourGanZhi: '庚申', dayZhi: '戌', test: (_ps, mz) => ['卯', '辰'].includes(mz), verdict: '卯辰年月大贵', quote: '卯辰年月大贵' },
  // ── 六戊日辛酉时：身败伤官（辛伤酉旺戊沐浴），透乙为祸
  { hourGanZhi: '辛酉', dayZhi: '*', verdict: '身败伤官（戊以乙为官辛为伤官，酉上辛旺戊土沐浴）为人性傲行卑；年月透乙为祸百端；如有乙再行官旺运刑害不吉；通生气月行北运不贵即富（时上伤官局：晚年主困穷）', quote: '伤官暴败怕时逢' },
  { hourGanZhi: '辛酉', dayZhi: '子', test: (_ps, mz) => ['己', '酉', '丑'].includes(mz), verdict: '己酉丑月伤官伤尽行财旺运武职风宪', quote: '己酉丑月伤官伤尽行财旺运武职风宪' },
  { hourGanZhi: '辛酉', dayZhi: '寅', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz) || ['辰', '戌', '丑', '未'].some(z => zhiOf(ps, z)), verdict: '通土气月行西北运不贵亦富', quote: '通土气月行西北运不贵亦富' },
  { hourGanZhi: '辛酉', dayZhi: '辰', test: (ps, mz) => ['丑', '未'].includes(mz) && (ganOf(ps, '壬') || ganOf(ps, '癸')), verdict: '丑未年月干透财主贵', quote: '丑未年月干透财主贵' },
  { hourGanZhi: '辛酉', dayZhi: '辰', test: (_ps, mz) => mz === '巳', verdict: '癸巳月词馆学堂居提纲主文学高科', quote: '癸巳月词舘学堂居提纲主文学髙科' },
  { hourGanZhi: '辛酉', dayZhi: '辰', test: (ps) => ['寅', '申', '巳', '亥'].filter(z => zhiOf(ps, z)).length >= 2, verdict: '寅申己亥年则时犯狼藉煞晚无结果', quote: '寅申己亥年则时犯狼藉煞' },
  { hourGanZhi: '辛酉', dayZhi: '午', test: (_ps, mz) => ['春', '夏'].includes(SEASON[mz]), verdict: '春夏平常', quote: '春夏平常' },
  { hourGanZhi: '辛酉', dayZhi: '午', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋伤官伤尽权贵寿促', quote: '秋伤官伤尽权贵寿促' },
  { hourGanZhi: '辛酉', dayZhi: '午', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬难为妻子', quote: '冬难为妻子' },
  { hourGanZhi: '辛酉', dayZhi: '申', test: (_ps, mz) => ['戌', '亥', '丑', '子'].includes(mz), verdict: '戌亥丑子年月权贵', quote: '戌亥丑子年月权贵' },
  { hourGanZhi: '辛酉', dayZhi: '戌', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月贵', quote: '辰戌丑未月贵' },
  { hourGanZhi: '辛酉', dayZhi: '戌', test: (_ps) => true, verdict: '古人以水土败在酉所以多无结果或功名早退或子息不成', quote: '水土败在酉所以多无结果' },
  // ── 六戊日壬戌时：专位逢财（戌上壬冠带），秋后土坚财命有气
  { hourGanZhi: '壬戌', dayZhi: '*', verdict: '身居正位见天财（戌以壬为财，戌上水冠带）；春夏壬水无气财帛不旺；冬则大旺土虚身弱不能驱驾；惟秋后戊土坚厚财命有气富贵（弃旧迎新局）', quote: '身居正位见天财' },
  { hourGanZhi: '壬戌', dayZhi: '子', test: (_ps, mz) => ['酉', '申', '戌'].includes(mz), verdict: '酉申戌月家财满目', quote: '酉申戌月家财满目' },
  { hourGanZhi: '壬戌', dayZhi: '子', test: (_ps, mz) => ['辰', '丑'].includes(mz), verdict: '辰丑冲刑库开俱吉', quote: '辰丑冲刑库开俱吉' },
  { hourGanZhi: '壬戌', dayZhi: '寅', test: (_ps, mz) => ['寅', '午', '戌', '辰'].includes(mz), verdict: '寅午戌辰年月金水运大贵', quote: '寅午戌辰年月金水运大贵' },
  { hourGanZhi: '壬戌', dayZhi: '辰', test: (_ps) => true, verdict: '时日并冲忧伤妻子；如土厚地方大贵', quote: '时日并冲忧伤妻子' },
  { hourGanZhi: '壬戌', dayZhi: '辰', test: (_ps, mz) => mz === '卯', verdict: '卯月火金运中贵', quote: '卯月火金运中贵' },
  { hourGanZhi: '壬戌', dayZhi: '辰', test: (_ps, mz) => ['寅', '申', '戌', '丑'].includes(mz), verdict: '寅申戌丑行西南运极贵', quote: '寅申戌丑行西南运极贵' },
  { hourGanZhi: '壬戌', dayZhi: '午', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月生时岁火多以印绶论未免孤克先难后易不贵即富', quote: '寅午戌月生时歳火多以印绶论' },
  { hourGanZhi: '壬戌', dayZhi: '午', test: (_ps, mz) => mz === '卯', verdict: '卯月官星制刃吉', quote: '卯月官星制刃吉' },
  { hourGanZhi: '壬戌', dayZhi: '申', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春贵', quote: '春贵' },
  { hourGanZhi: '壬戌', dayZhi: '申', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏平', quote: '夏平' },
  { hourGanZhi: '壬戌', dayZhi: '申', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋富贵', quote: '秋富贵' },
  { hourGanZhi: '壬戌', dayZhi: '申', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬平常', quote: '冬平常' },
  { hourGanZhi: '壬戌', dayZhi: '戌', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋富贵', quote: '秋富贵' },
  { hourGanZhi: '壬戌', dayZhi: '戌', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏西运贵', quote: '夏西运春北运冬南运俱贵' },
  { hourGanZhi: '壬戌', dayZhi: '戌', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春北运贵', quote: '春北运' },
  { hourGanZhi: '壬戌', dayZhi: '戌', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬南运贵', quote: '冬南运俱贵' },
  { hourGanZhi: '壬戌', dayZhi: '戌', test: (_ps, mz) => ['辰', '丑'].includes(mz), verdict: '辰丑月尤吉', quote: '辰丑月尤吉' },
  // ── 六戊日癸亥时：戊癸化火绝于亥战于水乡，三奇透干贵
  { hourGanZhi: '癸亥', dayZhi: '*', verdict: '化火无根（戊合癸化火火绝于亥战于水乡不成其象）为人虚秀多是九流艺术近贵之人主患目疾；戊以甲为鬼壬癸为财亥上壬旺甲生戊土气绝财帛聚散；年月干头见乙丁庚旺为三奇之贵；通土气月身旺行火木运吉（天干化火象）', quote: '化火无根战水乡' },
  { hourGanZhi: '癸亥', dayZhi: '子', test: (ps) => !ganOf(ps, '戊') || !zhiOf(ps, '戌'), verdict: '年月不见戊字破格贵', quote: '年月不见戊字破格贵' },
  { hourGanZhi: '癸亥', dayZhi: '子', test: (_ps, mz) => ['申', '子'].includes(mz), verdict: '申子年月东南运', quote: '申子年月东南运' },
  { hourGanZhi: '癸亥', dayZhi: '子', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯南运俱贵', quote: '亥卯南运俱贵' },
  { hourGanZhi: '癸亥', dayZhi: '子', test: (_ps, mz) => ['巳', '午', '未'].includes(mz), verdict: '巳午未旺大贵', quote: '巳午未旺大贵' },
  { hourGanZhi: '癸亥', dayZhi: '寅', test: (_ps, mz) => ['午', '未'].includes(mz), verdict: '午未月生化火会局高命', quote: '午未月生化火防局髙命' },
  { hourGanZhi: '癸亥', dayZhi: '寅', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春官煞混杂温饱衣禄', quote: '春官煞混杂温饱衣禄' },
  { hourGanZhi: '癸亥', dayZhi: '寅', test: (_ps, mz) => ['酉', '丑'].includes(mz), verdict: '酉丑年月三品京堂', quote: '酉丑年月三品京堂' },
  { hourGanZhi: '癸亥', dayZhi: '辰', test: (_ps) => true, verdict: '秀', quote: '秀亥子月财官格不贵则富' },
  { hourGanZhi: '癸亥', dayZhi: '辰', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子月财官格不贵则富', quote: '亥子月财官格不贵则富' },
  { hourGanZhi: '癸亥', dayZhi: '辰', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯年月贵显', quote: '寅卯年月贵显' },
  { hourGanZhi: '癸亥', dayZhi: '辰', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏生教职', quote: '夏生敎职' },
  { hourGanZhi: '癸亥', dayZhi: '午', test: (_ps, mz) => ['寅', '巳'].includes(mz), verdict: '寅巳年月土厚水秀地方六七品贵', quote: '寅巳年月土厚水秀地方六七品贵' },
  { hourGanZhi: '癸亥', dayZhi: '午', test: (_ps, mz) => ['卯', '未', '辰', '丑'].includes(mz), verdict: '卯未辰丑俱吉', quote: '卯未辰丑俱吉' },
  { hourGanZhi: '癸亥', dayZhi: '申', test: (_ps, mz) => ['子', '未'].includes(mz), verdict: '子未年月无祖业因妻致富不然移根换叶贫而且贱', quote: '子未年月无祖业因妻致富' },
  { hourGanZhi: '癸亥', dayZhi: '戌', test: (ps, mz) => ['寅', '卯', '午', '巳', '丑', '戌', '亥'].includes(mz) && (ganOf(ps, '乙') || ganOf(ps, '庚') || ganOf(ps, '丁')), verdict: '寅卯午巳丑戌亥年月天干透乙庚丁字清要权贵宜火土运', quote: '寅卯午巳丑戌亥年月天干透乙庚丁字清要权贵宜火土运' },
];

// B1833 六戊日十二时断判定：戊日主 + 日支∈WU_DAY_ZHIS + 时柱在十二
// 时段集合内。匹配顺序：同 dayZhi 先条件条（语序 first-match），无
// 日柱条命中时段总纲（dayZhi '*'）。
export function assessWuRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '戊' || !WU_DAY_ZHIS.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = WU_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length) return null;
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: p.zhi } : p));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}

// ===================================================================
// B1831（三百八十五）六丁日十二时断（卷七 L3133~L3390，12 段 × 6 丁日
// 柱 ≈240+ 条）。口径：丁日主 × 时柱（庚子/辛丑/壬寅/癸卯/甲辰/乙巳/
// 丙午/丁未/戊申/己酉/庚戌/辛亥）。匹配：同 dayZhi 条件条语序
// first-match（特异前置），无命中落段总纲（dayZhi '*'）。
// 不实装（诚实登记）：命例引证（【】块：王锡爵/高文荐/李三才/胡濙/
// 王荆公/杨继盛/彭泽/胡宗宪/祖大寿/谭纶/杨一清/费宏/明太祖考/欧阳
// 必进/谢三洲/明武宗/郭朴/卢象升/耿裕/陈以勤/王廷相/李维桢/许成名/
// 陈子壮/郑汝璧/万防/李仁杰/傅朝佑/喻天性/任状元/黄洪宪/汪可受等）、
// 【一云】/【神白经云】/【又云】异说引注、诗诀收束局名（沙里淘金局/
// 时上库财局/防铁成金局/梦中蝶化局/时中官库局/偏印破财局/马化麒麟局/
// 时逢库木局/福禄艺随局/秋月当生局/残花值雨局/鲲化为鹏局等 12 局
// ——格意已并入段总纲 verdict）、行运吉凶细则（verdict 括注除外）。
// ===================================================================

const DING_DAY_ZHIS = ['丑', '卯', '巳', '未', '酉', '亥'];

export const DING_RI_SHIDUAN_RULES: readonly RishiduanRule[] = [
  // ── 六丁日庚子时：身衰鬼旺暗中藏，身旺有托贵，无托贫夭
  { hourGanZhi: '庚子', dayZhi: '*', verdict: '身衰鬼旺（丁以庚为财、癸为鬼，子中癸旺丁火无气）；通身旺月有倚托行身旺运大贵，反是贫夭下贱；丁属心主血病（身衰防血疾）', quote: '身衰鬼旺暗中藏' },
  { hourGanZhi: '庚子', dayZhi: '丑', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子年月贵（丁火阴柔不怕水乡）', quote: '亦有亥子年月贵者以丁火隂柔不怕水' },
  { hourGanZhi: '庚子', dayZhi: '丑', test: (_ps, mz) => mz === '寅', verdict: '戊寅月夭', quote: '戊寅月夭' },
  { hourGanZhi: '庚子', dayZhi: '丑', test: (_ps, mz) => mz === '丑', verdict: '辛丑月破祖中年蹇', quote: '辛丑月破祖中年蹇' },
  { hourGanZhi: '庚子', dayZhi: '丑', test: (_ps, mz) => ['春', '夏'].includes(SEASON[mz]) || ['寅', '卯', '巳', '午'].includes(mz), verdict: '平通木火气或行身旺运贵', quote: '平通木火气或行身旺运贵' },
  { hourGanZhi: '庚子', dayZhi: '卯', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月偏官有制吉', quote: '辰戌丑未偏官有制' },
  { hourGanZhi: '庚子', dayZhi: '卯', test: (_ps, mz) => mz === '午', verdict: '午月干强吉', quote: '午月干强春身旺俱吉' },
  { hourGanZhi: '庚子', dayZhi: '卯', test: (_ps, mz) => mz === '巳', verdict: '忌癸巳月破祖凶', quote: '忌癸巳月破祖凶' },
  { hourGanZhi: '庚子', dayZhi: '卯', test: (_ps, mz) => ['春', '夏'].includes(SEASON[mz]), verdict: '春身旺俱吉', quote: '春身旺俱吉' },
  { hourGanZhi: '庚子', dayZhi: '卯', test: (_ps, mz) => mz === '未', verdict: '己未月刑伤', quote: '己未月刑伤' },
  { hourGanZhi: '庚子', dayZhi: '卯', test: (_ps, mz) => mz === '申', verdict: '甲申月刺面血光死', quote: '甲申月刺面血光死' },
  { hourGanZhi: '庚子', dayZhi: '巳', test: (_ps, mz) => ['春', '夏'].includes(SEASON[mz]), verdict: '春旺夏强俱贵', quote: '春旺夏强俱贵' },
  { hourGanZhi: '庚子', dayZhi: '巳', test: (_ps, mz) => ['秋', '冬'].includes(SEASON[mz]), verdict: '秋冬平常', quote: '秋冬平常' },
  { hourGanZhi: '庚子', dayZhi: '巳', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '四季月制伏得中吉', quote: '四季月制伏得中吉' },
  { hourGanZhi: '庚子', dayZhi: '巳', test: (_ps, mz) => ['子', '辰'].includes(mz), verdict: '子辰行西运四五品贵（横发大旺）', quote: '子辰行西运四五品贵' },
  { hourGanZhi: '庚子', dayZhi: '巳', test: (_ps, mz) => mz === '寅', verdict: '忌庚寅月刑', quote: '忌庚寅月刑' },
  { hourGanZhi: '庚子', dayZhi: '巳', test: (_ps, mz) => mz === '申', verdict: '忌庚申月大破', quote: '庚申月大破' },
  { hourGanZhi: '庚子', dayZhi: '巳', test: (_ps, mz) => mz === '酉', verdict: '忌辛酉月破刑', quote: '辛酉月破刑' },
  { hourGanZhi: '庚子', dayZhi: '未', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月偏官有制吉', quote: '辰戌丑未月偏官有制' },
  { hourGanZhi: '庚子', dayZhi: '未', test: (_ps, mz) => mz === '午', verdict: '午月干强贵', quote: '午月干强贵' },
  { hourGanZhi: '庚子', dayZhi: '未', test: (_ps, mz) => mz === '子', verdict: '戊子文章显秀', quote: '戊子文章显秀' },
  { hourGanZhi: '庚子', dayZhi: '未', test: (_ps, mz) => mz === '申', verdict: '忌戊申月夭', quote: '戊申月夭' },
  { hourGanZhi: '庚子', dayZhi: '未', test: (_ps, mz) => mz === '戌', verdict: '忌丙戌月刑', quote: '丙戌月刑' },
  { hourGanZhi: '庚子', dayZhi: '未', test: (_ps, mz) => mz === '丑', verdict: '忌辛丑月刑凶', quote: '辛丑月刑凶' },
  { hourGanZhi: '庚子', dayZhi: '酉', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月刚明特达贵', quote: '辰戌丑未月刚明特逹贵' },
  { hourGanZhi: '庚子', dayZhi: '酉', test: (_ps, mz) => ['辰', '巳'].includes(mz), verdict: '辰巳年月贵尊相府', quote: '辰巳年月贵尊相府' },
  { hourGanZhi: '庚子', dayZhi: '酉', test: (_ps, mz) => mz === '寅', verdict: '忌甲寅月破败恶死', quote: '忌甲寅月破败恶死' },
  { hourGanZhi: '庚子', dayZhi: '酉', test: (_ps, mz) => mz === '巳', verdict: '忌癸巳月离乡恶死', quote: '癸巳月离乡恶死' },
  { hourGanZhi: '庚子', dayZhi: '酉', test: (_ps, mz) => mz === '酉', verdict: '忌乙酉月刑死', quote: '乙酉月刑死' },
  { hourGanZhi: '庚子', dayZhi: '亥', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月吉（五十后大旺）', quote: '五十后大旺辰戌丑未月吉' },
  { hourGanZhi: '庚子', dayZhi: '亥', test: (_ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午年月贵', quote: '寅午年月贵' },
  { hourGanZhi: '庚子', dayZhi: '亥', test: (_ps, mz) => mz === '寅', verdict: '忌庚寅月恶死', quote: '忌庚寅月恶死' },
  { hourGanZhi: '庚子', dayZhi: '亥', test: (_ps, mz) => mz === '申', verdict: '忌庚申月身不全死', quote: '庚申月身不全死' },
  { hourGanZhi: '庚子', dayZhi: '亥', test: (_ps, mz) => mz === '酉', verdict: '忌辛酉月破败', quote: '辛酉月破败' },
  // ── 六丁日辛丑时：丑为财库（辛妻财/暗巳食神），失时就妻而发，
  //    有倚托财食丰足（时上库财局）
  { hourGanZhi: '辛丑', dayZhi: '*', verdict: '丑为财库（辛为妻财、巳为食神，丑旺金局暗巳得位）；丁火无气失天时无倚托者就妻而发，有倚托救助者财食丰足（时上库财局：柱无匙钥难言富，刑冲运至遇高人发迹他乡）', quote: '库中财谷多陈朽' },
  { hourGanZhi: '辛丑', dayZhi: '丑', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉月财格财旺生官贵', quote: '申酉月财格财旺生官贵' },
  { hourGanZhi: '辛丑', dayZhi: '丑', test: (_ps, mz) => mz === '午', verdict: '午月伤财（身旺主官禄、纯子寅武贵三品、水月艰辛）', quote: '午月伤财身旺主官禄' },
  { hourGanZhi: '辛丑', dayZhi: '丑', test: (_ps, mz) => mz === '辰', verdict: '辰月贵戚', quote: '辰月贵戚' },
  { hourGanZhi: '辛丑', dayZhi: '卯', test: (_ps, mz) => ['辰', '巳', '未'].includes(mz), verdict: '辰巳未年月富贵（妻子迟）', quote: '辰巳未年月富贵妻子迟' },
  { hourGanZhi: '辛丑', dayZhi: '卯', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯印助（戌库身旺刑丑丁得倚托大贵）', quote: '寅卯印助戌库身旺刑丑丁得倚托大贵' },
  { hourGanZhi: '辛丑', dayZhi: '巳', test: (_ps, mz) => ['巳', '酉', '丑', '申'].includes(mz), verdict: '巳酉丑申年月财旺生官富贵', quote: '巳酉丑申年月财旺生官富贵' },
  { hourGanZhi: '辛丑', dayZhi: '巳', test: (_ps, mz) => mz === '卯', verdict: '卯月平常（行北运亦贵）', quote: '卯月平常行北运亦贵' },
  { hourGanZhi: '辛丑', dayZhi: '巳', test: (_ps, mz) => mz === '丑', verdict: '丑月西南运大贵', quote: '丑月西南运大贵' },
  { hourGanZhi: '辛丑', dayZhi: '巳', test: (ps, mz) => mz === '午' && ganOf(ps, '丁') === false, verdict: '午月建禄透官吉', quote: '午月建禄己酉透官吉' },
  { hourGanZhi: '辛丑', dayZhi: '未', test: (ps) => zhiCount(ps, '未') >= 1 && zhiCount(ps, '丑') >= 2, verdict: '时日并冲忧伤妻子（酉月通水气吉、岁运同）', quote: '时日并冲忧伤妻子酉月通水气吉' },
  { hourGanZhi: '辛丑', dayZhi: '酉', test: (_ps, mz) => ['寅', '卯', '巳', '午'].includes(mz), verdict: '寅卯巳午身旺有托主文名高贵宠遇非常', quote: '寅卯巳午身旺有托主文名髙贵宠遇非常' },
  { hourGanZhi: '辛丑', dayZhi: '酉', test: (_ps, mz) => ['申', '酉', '戌'].includes(mz), verdict: '申酉戌财旺从之最吉', quote: '申酉戌财旺从之最吉' },
  { hourGanZhi: '辛丑', dayZhi: '酉', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子官旺亦吉', quote: '亥子官旺亦吉' },
  { hourGanZhi: '辛丑', dayZhi: '亥', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春印绶吉', quote: '春印绶吉' },
  { hourGanZhi: '辛丑', dayZhi: '亥', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋生有火气亦吉', quote: '秋生有火气亦吉' },
  { hourGanZhi: '辛丑', dayZhi: '亥', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏太旺凶', quote: '夏太旺凶' },
  { hourGanZhi: '辛丑', dayZhi: '亥', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬官煞旺吉', quote: '冬官煞旺吉' },
  { hourGanZhi: '辛丑', dayZhi: '亥', test: (_ps, mz) => ['未', '戌'].includes(mz), verdict: '未戌月冲开丑库富', quote: '未戌月冲开丑库富' },
  // ── 六丁日壬寅时：丁壬化木（身去从官），水月大贵，防金乡破格
  { hourGanZhi: '壬寅', dayZhi: '*', verdict: '丁壬化木（身去从官，寅上健旺）；水局之月大贵，通木月亦贵；化气忌金乡（丁壬合化入金乡狗禄蝇名空自忙）', quote: '身去从官化木神' },
  { hourGanZhi: '壬寅', dayZhi: '丑', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '生冬月官旺贵', quote: '化贵生冬月官旺贵' },
  { hourGanZhi: '壬寅', dayZhi: '丑', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春印绶安稳', quote: '春印绶安稳' },
  { hourGanZhi: '壬寅', dayZhi: '丑', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏吉', quote: '夏吉' },
  { hourGanZhi: '壬寅', dayZhi: '丑', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋平（行东运好）', quote: '秋平行东运好' },
  { hourGanZhi: '壬寅', dayZhi: '卯', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯年月化吉（行金水运大贵）', quote: '化吉寅卯年月行金水运大贵' },
  { hourGanZhi: '壬寅', dayZhi: '卯', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子月行西运贵', quote: '亥子月行西运贵' },
  { hourGanZhi: '壬寅', dayZhi: '巳', test: (_ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午年月身旺（可言贵；丁死于寅巳无生意被寅刑有始无终，行金水运荣贵）', quote: '寅午年月身旺' },
  { hourGanZhi: '壬寅', dayZhi: '巳', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '申子辰官旺俱可言贵', quote: '申子辰官旺亥卯未印旺俱可言贵' },
  { hourGanZhi: '壬寅', dayZhi: '巳', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未印旺俱可言贵', quote: '亥卯未印旺俱可言贵' },
  { hourGanZhi: '壬寅', dayZhi: '未', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春生印吉', quote: '春生印吉' },
  { hourGanZhi: '壬寅', dayZhi: '未', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏木火运发福', quote: '夏木火运发福' },
  { hourGanZhi: '壬寅', dayZhi: '未', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋富', quote: '秋富' },
  { hourGanZhi: '壬寅', dayZhi: '未', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬贵', quote: '秋富冬贵' },
  { hourGanZhi: '壬寅', dayZhi: '未', test: (_ps, mz) => ['酉', '戌'].includes(mz), verdict: '酉戌年月官至三品', quote: '酉戌年月官至三品' },
  { hourGanZhi: '壬寅', dayZhi: '未', test: (_ps, mz) => ['亥', '卯', '寅', '戌'].includes(mz), verdict: '亥卯寅戌文贵', quote: '亥卯寅戌文贵' },
  { hourGanZhi: '壬寅', dayZhi: '酉', test: (_ps, mz) => ['亥', '未', '寅', '卯'].includes(mz), verdict: '亥未寅卯年月聪明富贵风宪极品', quote: '亥未寅卯申子年月聪明富贵' },
  { hourGanZhi: '壬寅', dayZhi: '酉', test: (_ps, mz) => ['申', '子'].includes(mz), verdict: '申子年月聪明富贵', quote: '申子年月聪明富贵风宪' },
  { hourGanZhi: '壬寅', dayZhi: '酉', test: (_ps, mz) => ['己', '午'].includes(mz) && false, verdict: '己午宰相（年月干支四柱合参，留待扩展）', quote: '己午宰相' },
  { hourGanZhi: '壬寅', dayZhi: '酉', test: (_ps, mz) => mz === '辰', verdict: '辰月行金水运贵', quote: '辰月行金水运' },
  { hourGanZhi: '壬寅', dayZhi: '酉', test: (_ps, mz) => mz === '戌', verdict: '戌月东方运贵', quote: '戌月东方运俱贵' },
  { hourGanZhi: '壬寅', dayZhi: '亥', test: (_ps, mz) => mz === '子', verdict: '子月大贵（日贵格壬寅官印俱全文章显达）', quote: '文章显逹子月大贵' },
  // ── 六丁日癸卯时：身衰鬼旺（癸鬼乙倒食），倚托化鬼为官
  { hourGanZhi: '癸卯', dayZhi: '*', verdict: '身衰鬼旺（丁以癸为鬼、乙为倒食，卯上癸生乙旺）；有倚托救助及身旺月化鬼为官吉，柱无运通亦吉；反此贫下、失明血疾、妻灾子少', quote: '鬼旺身衰困不禁' },
  { hourGanZhi: '癸卯', dayZhi: '丑', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月制伏得中吉', quote: '辰戌丑未月制伏得中' },
  { hourGanZhi: '癸卯', dayZhi: '丑', test: (_ps, mz) => mz === '午', verdict: '午月干强贵', quote: '午月干强贵' },
  { hourGanZhi: '癸卯', dayZhi: '丑', test: (_ps, mz) => ['申', '丑'].includes(mz), verdict: '申丑风宪', quote: '申丑风宪' },
  { hourGanZhi: '癸卯', dayZhi: '卯', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯月印绶带煞不为凶论（行官运贵显）', quote: '寅卯月生印绶带煞不为凶论' },
  { hourGanZhi: '癸卯', dayZhi: '巳', test: (_ps, mz) => mz === '丑', verdict: '丑月生北方运土厚地方吉（水秀之地二三品贵）', quote: '丑月生北方运土厚地方吉' },
  { hourGanZhi: '癸卯', dayZhi: '巳', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉用财亦吉', quote: '申酉用财亦吉' },
  { hourGanZhi: '癸卯', dayZhi: '未', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春吉（偏官生印）', quote: '偏官生印春吉' },
  { hourGanZhi: '癸卯', dayZhi: '未', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏平', quote: '夏平' },
  { hourGanZhi: '癸卯', dayZhi: '未', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋富', quote: '秋富' },
  { hourGanZhi: '癸卯', dayZhi: '未', test: (_ps, mz) => ['冬'].includes(SEASON[mz]) || ['亥', '子'].includes(mz), verdict: '冬生亥子煞重身柔大贵（丁火不怕水）', quote: '冬生亥子煞重身柔大贵' },
  { hourGanZhi: '癸卯', dayZhi: '未', test: (_ps, mz) => ['丑', '未'].includes(mz), verdict: '丑未行东运贵', quote: '丑未行东运贵' },
  { hourGanZhi: '癸卯', dayZhi: '酉', test: (_ps, mz) => ['春', '夏'].includes(SEASON[mz]), verdict: '春夏身旺化鬼为官（日时俱坐贵最吉）', quote: '春夏身旺化鬼为官' },
  { hourGanZhi: '癸卯', dayZhi: '酉', test: (_ps, mz) => ['秋', '冬'].includes(SEASON[mz]), verdict: '秋冬身衰勤苦', quote: '秋冬身衰勤苦' },
  { hourGanZhi: '癸卯', dayZhi: '酉', test: (_ps, mz) => ['巳', '戌'].includes(mz), verdict: '巳戌月贵', quote: '巳戌月贵' },
  { hourGanZhi: '癸卯', dayZhi: '酉', test: (ps, mz) => ['午', '丑'].includes(mz) && ganOf(ps, '庚') && ganOf(ps, '巳') === false, verdict: '纯午丑年月干透庚巳清贵', quote: '纯午丑年月干透庚巳清贵' },
  { hourGanZhi: '癸卯', dayZhi: '亥', test: (_ps, mz) => mz === '卯', verdict: '卯月印绶近侍之贵', quote: '卯月印绶近侍之贵' },
  { hourGanZhi: '癸卯', dayZhi: '亥', test: (_ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午京官五六品', quote: '寅午京官五六品' },
  // ── 六丁日甲辰时：印绶官库（甲印壬官辰库），通月气有倚托贵
  { hourGanZhi: '甲辰', dayZhi: '*', verdict: '印绶官库（甲为印、壬为官，辰中甲木印绶生身官星合局）；通月气有倚托者贵否则平常；春生喜北运、冬生喜南运吉（时中官库局：发福要刑冲）', quote: '官星得位印生身' },
  { hourGanZhi: '甲辰', dayZhi: '丑', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子月富贵', quote: '亥子月富贵' },
  { hourGanZhi: '甲辰', dayZhi: '丑', test: (_ps, mz) => mz === '申', verdict: '申月东方运贵', quote: '申月东方运' },
  { hourGanZhi: '甲辰', dayZhi: '丑', test: (_ps, mz) => mz === '午', verdict: '午月金水运贵', quote: '午月金水运俱贵' },
  { hourGanZhi: '甲辰', dayZhi: '丑', test: (_ps, mz) => ['寅'].includes(mz), verdict: '纯寅风宪极品', quote: '纯寅风宪极品' },
  { hourGanZhi: '甲辰', dayZhi: '卯', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月孤克（运通发财）', quote: '辰戌丑未月孤尅运通发财' },
  { hourGanZhi: '甲辰', dayZhi: '卯', test: (_ps, mz) => mz === '丑', verdict: '丑月南方运贵', quote: '丑月南方运贵' },
  { hourGanZhi: '甲辰', dayZhi: '卯', test: (_ps, mz) => mz === '卯', verdict: '卯月金水运近侍权贵（不利建白）', quote: '卯月金水运近侍权贵' },
  { hourGanZhi: '甲辰', dayZhi: '巳', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春印吉', quote: '春印吉' },
  { hourGanZhi: '甲辰', dayZhi: '巳', test: (_ps, mz) => ['夏', '秋'].includes(SEASON[mz]), verdict: '夏秋平常', quote: '夏秋平常' },
  { hourGanZhi: '甲辰', dayZhi: '巳', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬官旺', quote: '冬官旺' },
  { hourGanZhi: '甲辰', dayZhi: '巳', test: (_ps, mz) => mz === '戌', verdict: '纯戌木火运官居冷职', quote: '纯戌木火运官居冷职' },
  { hourGanZhi: '甲辰', dayZhi: '未', test: (_ps, mz) => ['丑', '亥', '卯', '未'].includes(mz), verdict: '丑亥卯未月印绶官贵', quote: '丑亥卯未月印绶官贵' },
  { hourGanZhi: '甲辰', dayZhi: '未', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏平', quote: '夏平' },
  { hourGanZhi: '甲辰', dayZhi: '未', test: (_ps, mz) => ['辰', '戌'].includes(mz), verdict: '辰戌贵厚', quote: '辰戊贵厚' },
  { hourGanZhi: '甲辰', dayZhi: '未', test: (_ps, mz) => ['酉', '午'].includes(mz), verdict: '酉午金水运大贵', quote: '酉午金水运大贵' },
  { hourGanZhi: '甲辰', dayZhi: '酉', test: (ps) => !zhiOf(ps, '戌'), verdict: '年月不见戌字日主荣贵格（春生南运贵北运大贵）', quote: '年月不见戌字日主荣贵格' },
  { hourGanZhi: '甲辰', dayZhi: '亥', test: (_ps, mz) => ['申', '辰'].includes(mz), verdict: '申辰年月大贵（日贵格官禄得位必当显达）', quote: '申辰年月大贵' },
  { hourGanZhi: '甲辰', dayZhi: '亥', test: (_ps, mz) => mz === '午', verdict: '午月东北运贵', quote: '午月东北运' },
  { hourGanZhi: '甲辰', dayZhi: '亥', test: (_ps, mz) => mz === '辰', verdict: '辰月北方运贵', quote: '辰月北方运俱贵' },
  // ── 六丁日乙巳时：伤官暗里防枭（乙倒食暗戊伤官），金水月贵
  { hourGanZhi: '乙巳', dayZhi: '*', verdict: '伤官暗里防枭（丁以壬为官、乙为倒食，明乙倒食暗戊伤官健旺）；为人傲物志高平常，通金水月气贵、运通亦贵（偏印破财局：早年掩埋运行官禄地富贵自天来）', quote: '伤官暗里防枭神' },
  { hourGanZhi: '乙巳', dayZhi: '丑', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春富', quote: '春富' },
  { hourGanZhi: '乙巳', dayZhi: '丑', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏孤', quote: '夏孤' },
  { hourGanZhi: '乙巳', dayZhi: '丑', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋吉', quote: '秋吉' },
  { hourGanZhi: '乙巳', dayZhi: '丑', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬贵', quote: '冬贵' },
  { hourGanZhi: '乙巳', dayZhi: '卯', test: (_ps, mz) => ['午', '未'].includes(mz), verdict: '午未年月文章贵显（行官禄运吉）', quote: '午未年月文章贵显' },
  { hourGanZhi: '乙巳', dayZhi: '巳', test: (_ps, mz) => mz === '巳', verdict: '巳月倒冲亥壬为官（无水填实破格者主四五品贵）', quote: '再生巳月倒冲亥壬为官' },
  { hourGanZhi: '乙巳', dayZhi: '未', test: (_ps, mz) => ['己', '亥'].includes(mz) && false, verdict: '己亥年月三四品贵（倒冲格无冲破）', quote: '己亥年月三四品贵' },
  { hourGanZhi: '乙巳', dayZhi: '未', test: (_ps, mz) => ['酉', '丑'].includes(mz), verdict: '酉丑合财局富', quote: '酉丑合财局富' },
  { hourGanZhi: '乙巳', dayZhi: '酉', test: (_ps, mz) => ['申', '酉', '亥', '子', '辰', '巳'].includes(mz), verdict: '通金水年月行金水运吉', quote: '若通金水年月行金水运吉' },
  { hourGanZhi: '乙巳', dayZhi: '亥', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz) || ['申', '子', '辰'].includes(mz), verdict: '巳酉丑申子辰金水二局财官得用以富贵论', quote: '巳酉丑申子辰金水二局财官得用' },
  // ── 六丁日丙午时：日禄居时（午建禄），柱无卯/癸破禄纯粹主贵
  { hourGanZhi: '丙午', dayZhi: '*', verdict: '青云得路（丁火午上建禄日禄居时）；支无子卯、干无癸刑禄元纯粹主贵；支有子卯干有癸破禄遇而不遇（马化麒麟局）', quote: '日禄喜居时上' },
  { hourGanZhi: '丙午', dayZhi: '丑', test: (_ps, mz) => ['寅', '卯', '戌', '未'].includes(mz), verdict: '寅卯戌未年月贵', quote: '寅卯戌未年月贵' },
  { hourGanZhi: '丙午', dayZhi: '丑', test: (_ps, mz) => ['酉', '丑'].includes(mz), verdict: '酉丑用财最吉', quote: '酉丑用财最吉' },
  { hourGanZhi: '丙午', dayZhi: '丑', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '忌亥子官煞', quote: '忌亥子官煞' },
  { hourGanZhi: '丙午', dayZhi: '卯', test: (ps) => zhiOf(ps, '卯'), verdict: '卯字刑破白丁（旺中有灾）', quote: '卯字刑破白丁' },
  { hourGanZhi: '丙午', dayZhi: '卯', test: (_ps, mz) => mz === '巳', verdict: '巳月西北运贵（东南极品有权）', quote: '巳月西北运贵东南极品' },
  { hourGanZhi: '丙午', dayZhi: '卯', test: (_ps, mz) => ['寅', '亥'].includes(mz), verdict: '寅亥武职二品', quote: '寅亥武职二品' },
  { hourGanZhi: '丙午', dayZhi: '卯', test: (ps) => zhiOf(ps, '子') && zhiOf(ps, '酉'), verdict: '全子酉大贵', quote: '若全子酉大贵' },
  { hourGanZhi: '丙午', dayZhi: '巳', test: (ps) => !zhiOf(ps, '寅') && !zhiOf(ps, '亥') && !zhiOf(ps, '子'), verdict: '互换禄格柱无寅亥子字文章贵显', quote: '互换禄格柱无寅亥子字文章贵显' },
  { hourGanZhi: '丙午', dayZhi: '未', test: (ps, mz) => ganOf(ps, '壬') || ganOf(ps, '癸'), verdict: '年月忌壬癸字（破祖而成）', quote: '年月忌壬癸字' },
  { hourGanZhi: '丙午', dayZhi: '未', test: (_ps, mz) => mz === '申', verdict: '甲申月财官印三奇', quote: '甲申月财官印三竒' },
  { hourGanZhi: '丙午', dayZhi: '未', test: (_ps, mz) => mz === '辰', verdict: '辰月官库大贵', quote: '辰月官库' },
  { hourGanZhi: '丙午', dayZhi: '未', test: (_ps, mz) => mz === '亥', verdict: '亥月官印俱大贵', quote: '亥月官印俱大贵' },
  { hourGanZhi: '丙午', dayZhi: '酉', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未年月贵', quote: '亥卯未年月贵' },
  { hourGanZhi: '丙午', dayZhi: '酉', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '巳酉丑平', quote: '巳酉丑平' },
  { hourGanZhi: '丙午', dayZhi: '酉', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌富', quote: '寅午戌富' },
  { hourGanZhi: '丙午', dayZhi: '亥', test: (_ps, mz) => mz === '子', verdict: '子月金水运郎官', quote: '子月金水运郎官' },
  { hourGanZhi: '丙午', dayZhi: '亥', test: (_ps, mz) => ['未', '申', '酉', '丑'].includes(mz), verdict: '未申酉丑年月俱吉（先破后富）', quote: '未申酉丑年月俱吉' },
  // ── 六丁日丁未时：火托木局（未木库甲印），亥卯未局有倚托安稳
  { hourGanZhi: '丁未', dayZhi: '*', verdict: '火托木局（丁以甲为印绶、未为木库印绶之乡）；柱不见财星不行财运、月年通亥卯未局有倚托者安稳之福；运见水方得地（时逢库木局：印绶喜匙开）', quote: '火托木局生有气' },
  { hourGanZhi: '丁未', dayZhi: '丑', test: (ps) => zhiOf(ps, '丑') && zhiOf(ps, '未') && zhiOf(ps, '辰') && zhiOf(ps, '戌'), verdict: '年月辰戌四库全贵当极品（申未三品法司淡薄清闲）', quote: '年月辰戌四库全贵当极品' },
  { hourGanZhi: '丁未', dayZhi: '丑', test: (_ps, mz) => ['申', '未'].includes(mz), verdict: '申未三品法司淡薄清闲', quote: '申未三品法司淡薄清闲' },
  { hourGanZhi: '丁未', dayZhi: '丑', test: (ps) => zhiOf(ps, '丑') && zhiOf(ps, '未'), verdict: '丑未刑冲不得善终（破祖刑）', quote: '丑未刑冲不得善终' },
  { hourGanZhi: '丁未', dayZhi: '卯', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯月印绶发财敦厚（刑中发）', quote: '刑中发寅卯月印绶发财敦厚' },
  { hourGanZhi: '丁未', dayZhi: '卯', test: (_ps, mz) => ['辰', '戌', '申', '午'].includes(mz), verdict: '辰戌申午俱吉', quote: '辰戌申午俱吉' },
  { hourGanZhi: '丁未', dayZhi: '巳', test: (ps) => zhiOf(ps, '子'), verdict: '年有子字午为阙门得拱大贵（拱禄格；忌空亡填实）', quote: '拱禄格贵年有子字则午为阙门' },
  { hourGanZhi: '丁未', dayZhi: '巳', test: (ps) => ganOf(ps, '财') === false && (ganOf(ps, '庚') || ganOf(ps, '辛') || ganOf(ps, '壬') || ganOf(ps, '癸')), verdict: '年月见财官印俱吉财富官印贵', quote: '年月见财官印俱吉' },
  { hourGanZhi: '丁未', dayZhi: '未', test: (_ps, mz) => ['申', '酉', '亥', '子'].includes(mz) || ['申', '酉', '亥', '子'].some(z => ['秋', '冬'].includes(SEASON[mz])), verdict: '柱通金水木并金水运衣禄安稳大贵（八专太旺早克父母妻子，为僧道吉；凶中晚发大富）', quote: '柱通金水木并金水运衣禄安稳大贵' },
  { hourGanZhi: '丁未', dayZhi: '未', test: (_ps) => true, verdict: '八专太旺衣禄平常（早克父母妻子，为僧道吉）', quote: '八专太旺早尅父母妻子衣禄平常' },
  { hourGanZhi: '丁未', dayZhi: '酉', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz) || mz === '寅', verdict: '亥卯未寅月生衣禄敦厚（日贵格）', quote: '若亥卯未寅月生衣禄敦厚' },
  { hourGanZhi: '丁未', dayZhi: '酉', test: (_ps, mz) => mz === '寅', verdict: '寅月金水运金紫风宪', quote: '寅月金水运金紫风宪' },
  { hourGanZhi: '丁未', dayZhi: '亥', test: (_ps, mz) => mz === '卯', verdict: '卯月三合印局贵而有寿', quote: '卯月三合印局贵而有寿' },
  { hourGanZhi: '丁未', dayZhi: '亥', test: (_ps, mz) => mz === '申', verdict: '申财官旺吉', quote: '申财官旺' },
  { hourGanZhi: '丁未', dayZhi: '亥', test: (_ps, mz) => mz === '亥', verdict: '亥官旺吉', quote: '亥官旺俱吉' },
  { hourGanZhi: '丁未', dayZhi: '亥', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏生丁火有气儒官（不免孤贫）', quote: '夏生丁火有气儒官' },
  // ── 六丁日戊申时：天元背禄（戊伤官克壬官），透壬为祸，喜甲寅
  { hourGanZhi: '戊申', dayZhi: '*', verdict: '天元背禄（丁以壬为官、申上见戊土伤克）；年月干透壬见官为祸，虽有旺庚为财自败不能制克；不通身旺月平常；喜甲寅年月忌壬子（福禄艺随局：凶中反化吉运行金水乡方是发财日）', quote: '天元背禄败其身' },
  { hourGanZhi: '戊申', dayZhi: '丑', test: (_ps, mz) => ['未', '申'].includes(mz), verdict: '未申年月贵（行东南运大贵）', quote: '未申年月贵行东南运大贵' },
  { hourGanZhi: '戊申', dayZhi: '丑', test: (_ps, mz) => mz === '巳', verdict: '巳月西北运六卿之职', quote: '巳月西北运六卿之职' },
  { hourGanZhi: '戊申', dayZhi: '卯', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春伤官用印吉', quote: '春伤官用印' },
  { hourGanZhi: '戊申', dayZhi: '卯', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋伤官用财吉', quote: '秋伤官用财俱吉' },
  { hourGanZhi: '戊申', dayZhi: '卯', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏比肩', quote: '夏比肩' },
  { hourGanZhi: '戊申', dayZhi: '卯', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬伤官见官平常', quote: '冬伤官见官平常' },
  { hourGanZhi: '戊申', dayZhi: '卯', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '四季月吉', quote: '四季月吉' },
  { hourGanZhi: '戊申', dayZhi: '巳', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏生行西北运贵（不贵即富未免刑克）', quote: '夏生行西北运贵' },
  { hourGanZhi: '戊申', dayZhi: '巳', test: (_ps, mz) => ['秋', '冬'].includes(SEASON[mz]), verdict: '秋冬劳苦', quote: '秋冬劳苦' },
  { hourGanZhi: '戊申', dayZhi: '未', test: (_ps, mz) => ['己', '午', '未', '戌'].includes(mz), verdict: '己午未戌年月身旺贵显', quote: '生己午未戌身旺贵显' },
  { hourGanZhi: '戊申', dayZhi: '未', test: (_ps, mz) => ['亥', '卯'].includes(mz) || ['子', '辰'].includes(mz), verdict: '亥卯会未、子辰会申俱以贵论', quote: '亥卯防未子辰防申俱以贵论' },
  { hourGanZhi: '戊申', dayZhi: '酉', test: (_ps, mz) => ['寅', '午', '戌', '丑', '辰', '未'].includes(mz), verdict: '寅午戌丑辰未月生伤官伤尽为奇（又日贵格主登科第，行金水运腰金衣紫）', quote: '寅午戌丑辰未月生伤官伤尽为竒' },
  { hourGanZhi: '戊申', dayZhi: '亥', test: (ps, mz) => zhiOf(ps, '戌') && zhiOf(ps, '巳') && ganOf(ps, '丁'), verdict: '年月戊戌丁巳火土太重者目疾', quote: '年月戊戌丁巳火土太重者目疾' },
  { hourGanZhi: '戊申', dayZhi: '亥', test: (_ps, mz) => ['春', '夏', '秋', '冬'].includes(SEASON[mz]), verdict: '通月气身旺者贵显（日时相害忧伤妻子）', quote: '通月气身旺者贵显' },
  // ── 六丁日己酉时：学堂遇贵（酉长生+天乙+食神己/暗辛财），卯乙冲破不贵
  { hourGanZhi: '己酉', dayZhi: '*', verdict: '学堂遇贵（丁火酉上长生、学堂、天乙贵人兼得；己为食辛为财，酉上明己暗辛生旺文章秀丽）；见卯乙冲破者不贵（秋月当生局：财星朗朗明）', quote: '学堂遇贵格诚稀' },
  { hourGanZhi: '己酉', dayZhi: '丑', test: (_ps, mz) => ['辰', '巳', '午', '未', '申', '戌'].includes(mz), verdict: '辰巳午未申戌年月贵', quote: '辰己午未申戌年月贵' },
  { hourGanZhi: '己酉', dayZhi: '卯', test: (ps) => ganOf(ps, '乙') || zhiOf(ps, '卯'), verdict: '忌乙卯字冲破不贵（时日并冲忧伤妻子；通火气吉；有亥未己丑一字两合不以冲论）', quote: '忌乙卯字年月有亥未己丑' },
  { hourGanZhi: '己酉', dayZhi: '卯', test: (ps) => zhiOf(ps, '亥') || zhiOf(ps, '未') || zhiOf(ps, '丑'), verdict: '有亥未己丑一字两合不以冲论（通火气吉）', quote: '有亥未己丑但一字两合不以冲论' },
  { hourGanZhi: '己酉', dayZhi: '巳', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '巳酉丑年月财旺生官终身富贵', quote: '己酉丑年月财旺生官终身富贵' },
  { hourGanZhi: '己酉', dayZhi: '巳', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子亦吉', quote: '亥子亦吉' },
  { hourGanZhi: '己酉', dayZhi: '未', test: (ps) => ganOf(ps, '乙') || zhiOf(ps, '卯') || ganOf(ps, '癸'), verdict: '见卯乙癸字不贵（通火气贵）', quote: '通火气贵见卯乙癸字不贵' },
  { hourGanZhi: '己酉', dayZhi: '未', test: (_ps, mz) => ['夏'].includes(SEASON[mz]) || ['巳', '午'].includes(mz), verdict: '通火气贵', quote: '通火气贵' },
  { hourGanZhi: '己酉', dayZhi: '酉', test: (_ps, mz) => ['春', '夏'].includes(SEASON[mz]) || ['寅', '卯', '巳', '午'].includes(mz), verdict: '通木火月吉（刑害孤恶）', quote: '刑害孤恶通木火月吉' },
  { hourGanZhi: '己酉', dayZhi: '亥', test: (ps) => zhiOf(ps, '卯') || ganOf(ps, '甲') || ganOf(ps, '乙') || zhiOf(ps, '寅'), verdict: '卯甲乙寅西北运贵（蹇滞如戊己丙丁年月居近侍有权）', quote: '卯甲乙寅西北运贵' },
  { hourGanZhi: '己酉', dayZhi: '亥', test: (ps, mz) => ganOf(ps, '戊') || ganOf(ps, '己') || ganOf(ps, '丙') || ganOf(ps, '丁'), verdict: '戊己丙丁年月居近侍有权', quote: '如戊己丙丁年月居近侍有权' },
  // ── 六丁日庚戌时：墓中逢败（戌中丙败），无救助叠癸伤目
  { hourGanZhi: '庚戌', dayZhi: '*', verdict: '墓中逢败（丁以庚辛为财、戌中有丙为败不成其福）；若无救助叠见癸水主伤目（残花值雨局：遇者不能通运至财官地方知免困穷）', quote: '墓中逢败难成福' },
  { hourGanZhi: '庚戌', dayZhi: '丑', test: (_ps, mz) => ['寅', '亥', '申', '酉'].includes(mz), verdict: '寅亥申酉年月官至三品', quote: '寅亥申酉年月官至三品' },
  { hourGanZhi: '庚戌', dayZhi: '丑', test: (_ps, mz) => ['午', '未', '子', '辰'].includes(mz), verdict: '午未子辰行金木运亦贵（时日相刑忧伤妻子）', quote: '午未子辰行金木运亦贵' },
  { hourGanZhi: '庚戌', dayZhi: '卯', test: (_ps, mz) => ['亥', '未'].includes(mz), verdict: '亥未年月三合会印贵', quote: '生亥未年月三合防印贵' },
  { hourGanZhi: '庚戌', dayZhi: '卯', test: (_ps, mz) => mz === '子', verdict: '子月煞印吉', quote: '子月煞印吉' },
  { hourGanZhi: '庚戌', dayZhi: '卯', test: (_ps, mz) => ['午', '卯', '未', '寅'].includes(mz), verdict: '年月建禄僧道主贵', quote: '年月建禄僧道主贵' },
  { hourGanZhi: '庚戌', dayZhi: '卯', test: (ps) => ganOf(ps, '癸'), verdict: '柱无救助见癸旺多患目疾', quote: '柱无救助见癸旺多患目疾' },
  { hourGanZhi: '庚戌', dayZhi: '卯', test: (ps, mz) => mz === '酉' && ganOf(ps, '己') && ganOf(ps, '甲'), verdict: '纯酉戌年月天干透己甲者贵中带凶', quote: '纯酉戌年月天干透己甲者贵中带凶' },
  { hourGanZhi: '庚戌', dayZhi: '巳', test: (_ps, mz) => ['辰', '巳'].includes(mz), verdict: '辰巳月金水运风宪', quote: '辰巳月金水运风宪' },
  { hourGanZhi: '庚戌', dayZhi: '巳', test: (ps) => ganOf(ps, '癸') || zhiOf(ps, '子') || ganOf(ps, '壬') || zhiOf(ps, '亥'), verdict: '癸子壬亥南方运极品', quote: '癸子壬亥南方运极品' },
  { hourGanZhi: '庚戌', dayZhi: '巳', test: (_ps, mz) => mz === '未', verdict: '纯未西北运三四品', quote: '纯未西北运三四品' },
  { hourGanZhi: '庚戌', dayZhi: '巳', test: (_ps) => true, verdict: '身旺不行财官运平常（为僧道清高）', quote: '身旺不行财官运平常为僧道清髙' },
  { hourGanZhi: '庚戌', dayZhi: '未', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯会印文贵', quote: '亥卯会印' },
  { hourGanZhi: '庚戌', dayZhi: '未', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '申子辰会官主文贵', quote: '申子辰会官俱主文贵' },
  { hourGanZhi: '庚戌', dayZhi: '未', test: (_ps, mz) => mz === '午', verdict: '午月建禄（有子冲凶）', quote: '午月建禄有子冲凶' },
  { hourGanZhi: '庚戌', dayZhi: '未', test: (ps) => ganOf(ps, '戊') || ganOf(ps, '己'), verdict: '年月用土生财主富（用财生官富贵两全）', quote: '年月用土生财主富' },
  { hourGanZhi: '庚戌', dayZhi: '酉', test: (_ps, mz) => ['秋'].includes(SEASON[mz]) || ['申', '酉', '戌'].includes(mz), verdict: '秋月五六品贵（日贵格近贵晓艺业有机谋；酉戌六害骨肉无情）', quote: '秋月五六品贵' },
  { hourGanZhi: '庚戌', dayZhi: '亥', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '巳酉丑年月四五品贵（日贵格）', quote: '巳酉丑年月四五品贵' },
  { hourGanZhi: '庚戌', dayZhi: '亥', test: (_ps, mz) => ['寅', '卯', '亥'].includes(mz), verdict: '寅卯亥火金运位至六卿', quote: '寅卯亥火金运位至六卿' },
  // ── 六丁日辛亥时：财官双美印长生（辛财/壬官/甲印），通火气大贵
  { hourGanZhi: '辛亥', dayZhi: '*', verdict: '财官双美印长生（丁用壬为官、辛为财、甲为印，亥上明辛为财暗壬为官生甲为印）；通火气有倚托者大贵有全美之名，不通名利乖劣（鲲化为鹏局：运行官禄地发达岂寻常）', quote: '财官双羙印长生' },
  { hourGanZhi: '辛亥', dayZhi: '丑', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋财旺贵显', quote: '秋财旺' },
  { hourGanZhi: '辛亥', dayZhi: '丑', test: (_ps, mz) => ['夏'].includes(SEASON[mz]), verdict: '夏身旺贵显', quote: '夏身旺' },
  { hourGanZhi: '辛亥', dayZhi: '丑', test: (_ps, mz) => ['春'].includes(SEASON[mz]), verdict: '春印旺贵显', quote: '春印旺贵显' },
  { hourGanZhi: '辛亥', dayZhi: '丑', test: (_ps, mz) => ['冬'].includes(SEASON[mz]), verdict: '冬官煞太重恐身弱不能胜任其福', quote: '冬官煞太重恐身弱不能胜任其福' },
  { hourGanZhi: '辛亥', dayZhi: '卯', test: (ps) => ganOf(ps, '甲') || ganOf(ps, '壬') || ganOf(ps, '辛'), verdict: '时上财官印三奇（再得年月印助财生皆主大贵）', quote: '时上财官印三竒' },
  { hourGanZhi: '辛亥', dayZhi: '卯', test: (_ps, mz) => mz === '子', verdict: '纯子行木火运官可六品', quote: '纯子行木火运官可六品' },
  { hourGanZhi: '辛亥', dayZhi: '卯', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '巳酉丑月辛财得局方有倚旺富贵双全', quote: '巳酉丑月辛财得局方有倚旺富贵双全' },
  { hourGanZhi: '辛亥', dayZhi: '巳', test: (_ps, mz) => ['秋'].includes(SEASON[mz]), verdict: '秋生行东运贵（通火气）', quote: '若通火气秋生行东运贵' },
  { hourGanZhi: '辛亥', dayZhi: '巳', test: (ps) => ps[1]?.gan === '辛', verdict: '辛月得己亥者破祖显秀', quote: '辛月得己亥者破祖显秀' },
  { hourGanZhi: '辛亥', dayZhi: '未', test: (ps) => ganOf(ps, '甲') && ganOf(ps, '壬'), verdict: '干透正印正官者聪明贵显（行西运极品）', quote: '干透正印正官者聪明贵显行西运极品' },
  { hourGanZhi: '辛亥', dayZhi: '未', test: (_ps, mz) => ['亥', '卯', '未', '寅', '辰', '午'].includes(mz), verdict: '亥卯未寅辰午年月聪明贵显', quote: '亥卯未寅辰午年月干透正印正官者聪明贵显' },
  { hourGanZhi: '辛亥', dayZhi: '未', test: (_ps, mz) => mz === '丑', verdict: '己丑月风宪', quote: '己丑月风宪' },
  { hourGanZhi: '辛亥', dayZhi: '酉', test: (_ps, mz) => mz === '子', verdict: '子月东方运风宪（贵人捧印）', quote: '贵人捧印贵子月东方运风宪' },
  { hourGanZhi: '辛亥', dayZhi: '酉', test: (ps) => zhiOf(ps, '丑') || zhiOf(ps, '卯') || zhiOf(ps, '未'), verdict: '柱有己丑会财、卯未会印（天干透财官印者大贵）', quote: '柱有己丑防财卯未防印' },
  { hourGanZhi: '辛亥', dayZhi: '亥', test: (_ps, mz) => ['卯', '未'].includes(mz), verdict: '卯未三合印局大贵', quote: '卯未三合印局大贵' },
  { hourGanZhi: '辛亥', dayZhi: '亥', test: (_ps, mz) => ['春', '夏', '秋', '冬'].includes(SEASON[mz]), verdict: '通月气身旺者贵（日贵格又三奇全）', quote: '通月气身旺者贵' },
  { hourGanZhi: '辛亥', dayZhi: '亥', test: (_ps, mz) => ['子', '丑'].includes(mz), verdict: '年月子丑与亥相连官煞重惟丁阴柔最吉（又云自刑滞）', quote: '年月子丑与亥相连官煞重惟丁隂柔最吉' },
];

// B1831 六丁日十二时断判定：丁日主 + 日支∈DING_DAY_ZHIS + 时柱在十二
// 时段集合内。匹配顺序：同 dayZhi 先条件条（语序 first-match），无
// 日柱条命中时段总纲（dayZhi '*'）。
export function assessDingRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '丁' || !DING_DAY_ZHIS.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = DING_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length) return null;
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: p.zhi } : p));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}

// ===================================================================
// B1819（三百七十三）六辛日十二时断（卷八 L4226~L4500，12 段 × 6 辛日柱）
// 口径：辛日主 × 时柱（戊子/己丑/庚寅/辛卯/壬辰/癸巳/甲午/乙未/丙申/丁酉/戊戌/己亥）。
// 不实装（诚实登记）：命例引证（【】块：孙慎/明世宗/罗洪先/张居正/吕纯阳/明神宗等）、
// 行运吉凶细则（verdict 括注除外）、诗诀收束局名（寒门生贵局/细水长流局/
// 合化天元局/苓芝出草局等 24 局）、跨段联注合并（「以下六辛日所忌月分同上时犯并论」）。
// ===================================================================

export const XIN_RI_SHIDUAN_RULES: readonly RishiduanRule[] = [
  // ── 六辛日戊子时：六阴朝阳，印绶学堂坐食神，不见丙丁同午破必荣华 ──
  { hourGanZhi: '戊子', dayZhi: '*', verdict: '六阴朝阳（辛金子上长生学堂，戊为印癸为食，时上明戊），不见丙丁同午破必是荣华贵显人', quote: '辛日戊子時六陰朝陽辛金子上長生學堂辛以戊為印癸為食時上明戊' },
  { hourGanZhi: '戊子', dayZhi: '丑', test: (_ps, mz) => mz === '丑', verdict: '丑月杂气财官贵', quote: '辛丑日戊子时丑月雜氣財官貴' },
  { hourGanZhi: '戊子', dayZhi: '丑', test: (ps) => zhiCount(ps, '丑') >= 2, verdict: '纯丑儒职', quote: '辛丑日戊子时丑月杂气财官贵纯丑儒职纯辰行西运都宪' },
  { hourGanZhi: '戊子', dayZhi: '丑', test: (_ps, mz) => mz === '辰', verdict: '纯辰行西运都宪', quote: '純辰行西運都憲' },
  { hourGanZhi: '戊子', dayZhi: '丑', test: (_ps, mz) => mz === '酉', verdict: '酉月东北运（贵）', quote: '酉月東北運' },
  { hourGanZhi: '戊子', dayZhi: '卯', seasons: ['春'], test: (ps) => zhiOf(ps, '寅'), verdict: '春生寅贫', quote: '辛夘日戊子时春生寅貧夘貴' },
  { hourGanZhi: '戊子', dayZhi: '卯', seasons: ['春'], verdict: '春生卯贵（寅贫）', quote: '辛夘日戊子时春生寅貧夘貴' },
  { hourGanZhi: '戊子', dayZhi: '卯', seasons: ['夏'], verdict: '夏清贵（冬富）', quote: '辛夘日戊子时春生寅贫夘贵夏清贵秋羊刃无益冬富丑月尤吉' },
  { hourGanZhi: '戊子', dayZhi: '卯', seasons: ['秋'], verdict: '秋羊刃无益', quote: '秋羊刃無益' },
  { hourGanZhi: '戊子', dayZhi: '卯', seasons: ['冬'], verdict: '冬富（丑月尤吉）', quote: '冬富丑月尤吉' },
  { hourGanZhi: '戊子', dayZhi: '巳', test: (ps, mz) => ['寅', '巳', '午'].includes(mz), verdict: '寅巳午月正官贵显', quote: '辛巳日戊子时寅巳午月正官貴顯' },
  { hourGanZhi: '戊子', dayZhi: '巳', test: (ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子伤官子少妻多', quote: '亥子傷官子少妻多' },
  { hourGanZhi: '戊子', dayZhi: '巳', test: (ps, mz) => ['卯', '戌'].includes(mz), verdict: '卯戌五品贵', quote: '夘戌五品貴' },
  { hourGanZhi: '戊子', dayZhi: '未', test: (ps, mz) => ['寅', '巳', '午', '酉'].includes(mz) || ['寅', '巳', '午', '酉'].some(z => ps.some(p => p.zhi === z)), verdict: '贵：寅巳午酉年月火木运贵', quote: '辛未日戊子时貴寅己午酉年月火木運貴' },
  { hourGanZhi: '戊子', dayZhi: '未', test: (ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子翰苑', quote: '辛未日戊子时貴寅己午酉年月火木運貴亥子翰苑' },
  { hourGanZhi: '戊子', dayZhi: '未', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未杂气财官', quote: '辰戌丑未雜氣財官' },
  { hourGanZhi: '戊子', dayZhi: '酉', test: (ps, mz) => ['子', '酉'].includes(mz), verdict: '子酉月生无丙丁火不行南运三四品贵（伤妻子武职权重）', quote: '辛酉日戊子时子酉月生無丙丁火不行南運三四品貴傷妻子武職權重' },
  { hourGanZhi: '戊子', dayZhi: '亥', test: (ps, mz) => mz === '亥', verdict: '亥月无官伤官伤尽发福子少', quote: '辛亥日戊子时不貴則富亥月無官傷官傷盡發福子少' },
  { hourGanZhi: '戊子', dayZhi: '亥', seasons: ['春', '夏', '冬'], test: (ps, mz) => ['亥', '子', '丑'].includes(mz), verdict: '春夏亥子丑木火（运）', quote: '春夏亥子丑木火' },
  // ── 六辛日己丑时：金土持争势不安，年月财官相救助免贫困 ──
  { hourGanZhi: '己丑', dayZhi: '*', verdict: '金土相争（辛以己为倒食，丑上明己暗辛），岁月无财官救助则贫困受饥寒', quote: '辛日己丑時金土相爭辛以巳為倒食丑上有明巳暗辛歲月無財官救助' },
  { hourGanZhi: '己丑', dayZhi: '丑', seasons: ['秋'], verdict: '孤浊滞：申酉月金旺运行火乡疏通（刑伤妻子为僧道贵）', quote: '辛丑日己丑時孤濁滯生申酉月金旺運行火鄕疏通刑傷妻子為僧道貴' },
  { hourGanZhi: '己丑', dayZhi: '卯', test: (ps, mz) => ['寅', '卯', '亥', '未'].includes(mz) || ['寅', '卯', '亥', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '寅卯亥未等月财星格南方运贵', quote: '辛夘日己丑時寅夘亥未等月財星格南方運貴' },
  { hourGanZhi: '己丑', dayZhi: '巳', test: (ps, mz) => ['丑', '巳', '申', '酉'].includes(mz), verdict: '丑巳申酉月生金多尅木损伤妻子僧道贵', quote: '辛巳日己丑時丑巳申酉月生金多尅木損傷妻子僧道貴' },
  { hourGanZhi: '己丑', dayZhi: '巳', test: (ps, mz) => ['寅', '卯', '辰'].includes(mz), verdict: '寅卯辰月南运（贵）', quote: '寅夘辰月南運' },
  { hourGanZhi: '己丑', dayZhi: '未', test: (ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯木月财星格（己午官显）', quote: '辛未日己丑時寅夘木月財星格己午官顯' },
  { hourGanZhi: '己丑', dayZhi: '酉', test: (ps, mz) => ['酉', '丑', '巳'].includes(mz), verdict: '破祖：己酉丑月金多尅木俊俏有财难为妻子', quote: '辛酉日己丑時破祖己酉丑月金多尅木俊俏有財難為妻子' },
  { hourGanZhi: '己丑', dayZhi: '酉', test: (ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午月近侍（贵）', quote: '寅午月近侍' },
  { hourGanZhi: '己丑', dayZhi: '亥', test: (ps, mz) => ['寅', '巳', '午'].includes(mz), verdict: '寅巳午月官星明朗立计成家', quote: '辛亥日己丑時寅巳午月官星明朗立訃成家' },
  { hourGanZhi: '己丑', dayZhi: '亥', test: (ps, mz) => ['卯', '未'].includes(mz) || (zhiOf(ps, '卯') && zhiOf(ps, '未')), verdict: '卯未财局富贵（未戌冲吉）', quote: '夘未財局富貴未戌沖吉' },
  // ── 六辛日庚寅时：财旺生官遇贵神，金木局中通月气必荣贵 ──
  { hourGanZhi: '庚寅', dayZhi: '*', verdict: '贵人财官（辛以寅为天乙贵、丙火为官、甲木为财，寅上丙甲旺），金木局中通月气必为荣贵富豪人', quote: '辛日庚寅時貴人財官辛以寅為天乙貴丙火為官甲木為財寅上丙甲旺' },
  { hourGanZhi: '庚寅', dayZhi: '丑', seasons: ['春'], verdict: '春贵（辛丑日庚寅時）', quote: '辛丑日庚寅時春貴夏官旺秋顯達冬吉丑月南運風憲或武貴' },
  { hourGanZhi: '庚寅', dayZhi: '丑', seasons: ['夏'], verdict: '夏官旺（辛丑日庚寅時）', quote: '辛丑日庚寅時春貴夏官旺秋顯達冬吉丑月南運' },
  { hourGanZhi: '庚寅', dayZhi: '丑', seasons: ['秋'], verdict: '秋显达（辛丑日庚寅時）', quote: '辛丑日庚寅時春貴夏官旺秋顯達冬吉' },
  { hourGanZhi: '庚寅', dayZhi: '丑', seasons: ['冬'], verdict: '冬吉（丑月南运风宪或武贵）', quote: '冬吉丑月南運風憲或武貴' },
  { hourGanZhi: '庚寅', dayZhi: '卯', test: (ps, mz) => ['午', '未', '亥', '子'].includes(mz), verdict: '午未亥子俱贵', quote: '辛夘日庚寅時午未亥子俱貴' },
  { hourGanZhi: '庚寅', dayZhi: '卯', test: (ps, mz) => ['寅', '卯', '申', '酉'].includes(mz), verdict: '寅卯申酉六七品贵', quote: '寅夘申酉六七品貴' },
  { hourGanZhi: '庚寅', dayZhi: '巳', seasons: ['春'], verdict: '春贵（辛巳日庚寅時）', quote: '辛巳日庚寅時春貴夏官祿行西北運大貴秋身旺冬暴狠【一云】刑後' },
  { hourGanZhi: '庚寅', dayZhi: '巳', seasons: ['夏'], verdict: '夏官禄（行西北运大贵）', quote: '夏官祿行西北運大貴' },
  { hourGanZhi: '庚寅', dayZhi: '巳', seasons: ['秋'], verdict: '秋身旺（辛巳日庚寅時）', quote: '辛巳日庚寅時春貴夏官祿行西北運大貴秋身旺冬暴狠' },
  { hourGanZhi: '庚寅', dayZhi: '巳', seasons: ['冬'], verdict: '冬暴狠（辛巳日庚寅時）', quote: '辛巳日庚寅時春貴夏官祿行西北運大貴秋身旺冬暴狠' },
  { hourGanZhi: '庚寅', dayZhi: '未', test: (ps, mz) => ['巳', '未', '丑'].includes(mz), verdict: '己未丑月名标金榜妻贤子孝（晚年风疾）', quote: '辛未日庚寅時己未丑月名標金標妻賢子孝晚年風疾' },
  { hourGanZhi: '庚寅', dayZhi: '未', test: (ps, mz) => ['寅', '卯', '午', '戌'].includes(mz), verdict: '寅卯午戌俱吉', quote: '寅夘午戌俱吉' },
  { hourGanZhi: '庚寅', dayZhi: '酉', seasons: ['春'], verdict: '春财聚（辛酉日庚寅時）', quote: '辛酉日庚寅時貴春財聚夏官祿成秋身旺亥子丑戌午酉等年月俱貴' },
  { hourGanZhi: '庚寅', dayZhi: '酉', seasons: ['夏'], verdict: '夏官禄成', quote: '辛酉日庚寅時貴春財聚夏官祿成秋身旺亥子丑戌午酉等年月俱貴' },
  { hourGanZhi: '庚寅', dayZhi: '酉', seasons: ['秋'], verdict: '秋身旺（亥子丑戌午酉等年月俱贵）', quote: '秋身旺亥子丑戌午酉等年月俱貴' },
  { hourGanZhi: '庚寅', dayZhi: '亥', test: (ps, mz) => ['午', '酉', '寅', '亥'].includes(mz) || ['午', '酉', '寅', '亥'].some(z => ps.some(p => p.zhi === z)), verdict: '贵主有暗疾，干透丙发：午酉寅亥年月南方运贵', quote: '辛亥日庚寅時貴主有暗疾干透丙發午酉寅亥年月南方運貴' },
  // ── 六辛日辛卯时：比肩分财，妻子难为 ──
  { hourGanZhi: '辛卯', dayZhi: '*', verdict: '比肩分财（辛以乙为财卯上乙旺，遇比分夺损伤妻子），生秋冬者贫下', quote: '辛日辛夘時比肩分財辛以乙為財夘上乙旺遇比分奪損傷妻子生秋冬' },
  { hourGanZhi: '辛卯', dayZhi: '丑', seasons: ['春', '夏'], test: (ps) => ['辰', '戌', '丑', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '春夏生土厚地方富贵', quote: '辛丑日辛夘時春夏生土厚地方富貴秋尅妻刑子冬艱辛' },
  { hourGanZhi: '辛卯', dayZhi: '丑', seasons: ['秋'], verdict: '秋克妻刑子', quote: '秋尅妻刑子' },
  { hourGanZhi: '辛卯', dayZhi: '丑', seasons: ['冬'], verdict: '冬艰辛（辛丑日辛夘時）', quote: '辛丑日辛夘時春夏生土厚地方富貴秋尅妻刑子冬艱辛' },
  { hourGanZhi: '辛卯', dayZhi: '卯', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月财官双美贵显', quote: '辛夘日辛夘時寅午戌月財官雙美貴顯' },
  { hourGanZhi: '辛卯', dayZhi: '卯', test: (_ps, mz) => ['卯', '酉', '申', '辰'].includes(mz), verdict: '卯酉申辰年月近侍贵（见官印财则吉）', quote: '夘酉申辰年月近侍貴見官印財' },
  { hourGanZhi: '辛卯', dayZhi: '巳', seasons: ['春'], verdict: '春财旺（辛巳日辛夘時）', quote: '辛巳日辛夘時春財旺夏官旺秋身強冬懦弱己酉年月行木火運貴' },
  { hourGanZhi: '辛卯', dayZhi: '巳', seasons: ['夏'], verdict: '夏官旺（己酉月贵戚）', quote: '辛巳日辛夘时春财旺夏官旺秋身强冬懦弱己酉年月行木火运贵戚申月水火运金紫' },
  { hourGanZhi: '辛卯', dayZhi: '巳', seasons: ['秋'], verdict: '秋身强（辛巳日辛夘時）', quote: '辛巳日辛夘時春財旺夏官旺秋身強冬懦弱己酉年月行木火運貴' },
  { hourGanZhi: '辛卯', dayZhi: '巳', seasons: ['冬'], verdict: '冬懦弱（己酉年月行木火运贵）', quote: '冬懦弱己酉年月行木火運貴' },
  { hourGanZhi: '辛卯', dayZhi: '未', test: (ps) => zhiCount(ps, '未') >= 2 && zhiOf(ps, '丁'), verdict: '纯未丁年月虽大权贵不善终', quote: '辛未日辛夘時純未丁年月雖大權貴不善終' },
  { hourGanZhi: '辛卯', dayZhi: '未', test: (_ps, mz) => ['寅', '巳', '亥'].includes(mz), verdict: '寅巳亥纯吉', quote: '寅己亥純吉' },
  { hourGanZhi: '辛卯', dayZhi: '酉', test: (_ps, mz) => mz === '巳', verdict: '出身孤苦中年获福末年封妻荫子：巳月官印逢天德贵', quote: '辛酉日辛夘時出身孤苦中年獲福末年封妻蔭子貴巳月官印逢天德貴' },
  { hourGanZhi: '辛卯', dayZhi: '亥', seasons: ['春', '夏'], verdict: '春夏财官双美贵显', quote: '辛亥日辛夘時春夏財官雙美貴顯' },
  { hourGanZhi: '辛卯', dayZhi: '亥', seasons: ['秋', '冬'], verdict: '秋冬背禄逐马劳碌反复', quote: '秋冬背祿逐馬勞碌反覆' },
  { hourGanZhi: '辛卯', dayZhi: '亥', test: (ps) => zhiCount(ps, '亥') >= 2, verdict: '纯亥金水（清贵）', quote: '辛亥日辛夘時春夏財官雙美貴顯秋冬背祿逐馬勞碌反覆純亥金水' },
  // ── 六辛日壬辰时：伤官伤尽倍精神，暗金沉水底 ──
  { hourGanZhi: '壬辰', dayZhi: '*', verdict: '暗金沉水底（辛用丙为官壬为伤官，辰为水库丙辛无气），伤官伤尽倍精神，四柱火虚防克害，九流技艺卜医人', quote: '辛日壬辰時暗金沈水底辛用丙為官壬為傷官辰水庫丙辛無氣' },
  { hourGanZhi: '壬辰', dayZhi: '丑', seasons: ['春'], verdict: '春显达（辛丑日壬辰時）', quote: '辛丑日壬辰時春顯達夏平常有名利主暴虐酉月行東運貴' },
  { hourGanZhi: '壬辰', dayZhi: '丑', seasons: ['夏'], verdict: '夏平常有名利主暴虐（酉月行东运贵）', quote: '夏平常有名利主暴虐酉月行東運貴' },
  { hourGanZhi: '壬辰', dayZhi: '丑', test: (ps) => ['戌', '未'].some(z => zhiCount(ps, z) >= 1) && zhiCount(ps, '丑') >= 1, verdict: '戌未四库全（贵）', quote: '戌未四庫全' },
  { hourGanZhi: '壬辰', dayZhi: '卯', seasons: ['春'], verdict: '春财旺妻贤子孝', quote: '辛夘日壬辰時春財旺妻賢子孝' },
  { hourGanZhi: '壬辰', dayZhi: '卯', seasons: ['夏'], verdict: '夏伤官见官然亦多富', quote: '夏傷官見官然亦多富' },
  { hourGanZhi: '壬辰', dayZhi: '卯', seasons: ['秋'], verdict: '秋吉（辛夘日壬辰時）', quote: '辛夘日壬辰時春財旺妻賢子孝夏傷官見官然亦多富秋吉冬孤尅多貴' },
  { hourGanZhi: '壬辰', dayZhi: '卯', seasons: ['冬'], verdict: '冬孤克多贵', quote: '冬孤尅多貴' },
  { hourGanZhi: '壬辰', dayZhi: '巳', seasons: ['春'], verdict: '春伤官生财', quote: '辛巳日壬辰時春傷官生財夏行藏反復或防暴' },
  { hourGanZhi: '壬辰', dayZhi: '巳', seasons: ['夏'], verdict: '夏行藏反复或防暴（午未亦奇）', quote: '夏行藏反復或防暴午未亦奇' },
  { hourGanZhi: '壬辰', dayZhi: '巳', seasons: ['秋'], verdict: '秋申酉身旺得（地）', quote: '秋申酉身旺得' },
  { hourGanZhi: '壬辰', dayZhi: '未', seasons: ['春'], verdict: '春生财星格吉', quote: '辛未日壬辰時身孤春生財星格吉' },
  { hourGanZhi: '壬辰', dayZhi: '未', seasons: ['夏'], verdict: '夏劳碌（辛未日壬辰時）', quote: '辛未日壬辰時身孤春生財星格吉夏勞碌秋貴' },
  { hourGanZhi: '壬辰', dayZhi: '未', seasons: ['秋'], verdict: '秋贵（辛未日壬辰時）', quote: '辛未日壬辰時身孤春生財星格吉夏勞碌秋貴' },
  { hourGanZhi: '壬辰', dayZhi: '未', seasons: ['冬'], verdict: '冬伤官伤尽为奇', quote: '冬傷官傷盡為竒' },
  { hourGanZhi: '壬辰', dayZhi: '酉', seasons: ['春'], verdict: '春富贵双全', quote: '辛酉日壬辰時春富貴雙全夏好秋身旺貴' },
  { hourGanZhi: '壬辰', dayZhi: '酉', seasons: ['夏'], verdict: '夏好（辛酉日壬辰時）', quote: '辛酉日壬辰時春富貴雙全夏好秋身旺貴' },
  { hourGanZhi: '壬辰', dayZhi: '酉', seasons: ['秋'], verdict: '秋身旺贵', quote: '辛酉日壬辰時春富貴雙全夏好秋身旺貴' },
  { hourGanZhi: '壬辰', dayZhi: '酉', seasons: ['冬'], verdict: '冬白丁（子月辛生地学堂主文）', quote: '冬白丁子月辛生地學堂主文' },
  { hourGanZhi: '壬辰', dayZhi: '亥', seasons: ['春'], verdict: '春财旺扶身', quote: '辛亥日壬辰時貴春財旺扶身' },
  { hourGanZhi: '壬辰', dayZhi: '亥', seasons: ['夏'], verdict: '夏吉（辛亥日壬辰時）', quote: '辛亥日壬辰時貴春財旺扶身夏吉秋身旺好' },
  { hourGanZhi: '壬辰', dayZhi: '亥', seasons: ['秋'], verdict: '秋身旺好', quote: '辛亥日壬辰時貴春財旺扶身夏吉秋身旺好' },
  { hourGanZhi: '壬辰', dayZhi: '亥', seasons: ['冬'], verdict: '冬伤官伤尽自立自成（卯未局吉）', quote: '冬傷官傷盡自立自成夘未' },
  // ── 六辛日癸巳时：官印扶身，贵气无伤 ──
  { hourGanZhi: '癸巳', dayZhi: '*', verdict: '官印扶身（辛以丙为官戊为印癸为食神，巳上丙戊健旺癸合戊），贵气无伤官印强', quote: '辛日癸巳時官印扶身辛以丙為官戊為印癸為食神巳上丙戊健旺' },
  { hourGanZhi: '癸巳', dayZhi: '丑', seasons: ['春', '夏'], verdict: '春夏吉（防别父母发福）', quote: '辛丑日癸巳時防別父母發福春夏吉' },
  { hourGanZhi: '癸巳', dayZhi: '丑', seasons: ['秋', '冬'], verdict: '秋冬防暴', quote: '辛丑日癸巳時防別父母發福春夏吉秋冬防暴' },
  { hourGanZhi: '癸巳', dayZhi: '卯', seasons: ['春', '夏'], verdict: '春夏身弱寿促', quote: '辛夘日癸巳時春夏身弱壽促' },
  { hourGanZhi: '癸巳', dayZhi: '卯', seasons: ['秋'], verdict: '秋身强劳力辛苦（加月气火木三四品贵）', quote: '秋身強勞力辛苦加月氣火木三四品貴' },
  { hourGanZhi: '癸巳', dayZhi: '巳', test: (_ps, mz) => ['子', '午'].includes(mz) || ['寅', '午', '戌'].includes(mz), verdict: '化贵：子午年寅午戌月贵', quote: '辛巳日癸巳時化貴子午年寅午戌月貴' },
  { hourGanZhi: '癸巳', dayZhi: '巳', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未清贵', quote: '亥夘未清貴' },
  { hourGanZhi: '癸巳', dayZhi: '巳', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '申子辰无义之人', quote: '申子辰無義之人' },
  { hourGanZhi: '癸巳', dayZhi: '未', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月高命', quote: '辛未日癸巳時寅午戌月髙命' },
  { hourGanZhi: '癸巳', dayZhi: '未', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '巳酉丑身旺平稳', quote: '巳酉丑身旺平穩' },
  { hourGanZhi: '癸巳', dayZhi: '未', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '申子辰白丁（亥卯未清贵）', quote: '申子辰白丁亥夘未清貴' },
  { hourGanZhi: '癸巳', dayZhi: '酉', verdict: '贵显酒色重（寅卯财旺吉、丑三合全富贵）', quote: '辛酉日癸巳時貴顯酒色重寅夘財旺吉丑三合全富貴' },
  { hourGanZhi: '癸巳', dayZhi: '亥', verdict: '时日并冲忧伤妻子（春财旺夏吉秋平冬防暴、酉午年月木运吉）', quote: '辛亥日癸巳時時日並沖憂傷妻子春財旺夏吉秋平冬防暴' },
  // ── 六辛日甲午时：鬼旺身衰，暗鬼枭神真可畏 ──
  { hourGanZhi: '甲午', dayZhi: '*', verdict: '鬼旺身衰（辛用丁为鬼己为倒食甲为财，甲午木死则神无气），暗鬼枭神真可畏，若无倚托反劳生', quote: '辛日甲午時鬼旺身衰辛用丁為鬼巳為倒食甲為財甲午木死則神無氣' },
  { hourGanZhi: '甲午', dayZhi: '丑', test: (ps, mz) => ['未', '申'].includes(mz) || (ps.some(p => p.zhi && ['辰', '戌', '丑', '未'].includes(p.zhi) && ps.some(q => q.zhi && ['子', '卯'].includes(q.zhi)))), verdict: '未申年月四柱有刑害虽富寿夭（通金虽贵不永）', quote: '辛丑日甲午時未申年月四柱有刑害雖富壽夭' },
  { hourGanZhi: '甲午', dayZhi: '卯', test: (_ps, mz) => mz === '卯', verdict: '卯月武贵', quote: '辛夘日甲午時夘月武貴' },
  { hourGanZhi: '甲午', dayZhi: '卯', test: (_ps, mz) => ['寅', '戌'].includes(mz), verdict: '寅戌破祖不然残夭', quote: '寅戌破祖不然殘夭' },
  { hourGanZhi: '甲午', dayZhi: '卯', test: (_ps, mz) => ['巳', '午'].includes(mz), verdict: '巳午七八品贵', quote: '己午七八品貴' },
  { hourGanZhi: '甲午', dayZhi: '巳', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌官旺吉', quote: '辛巳日甲午時平寅午戌官旺吉' },
  { hourGanZhi: '甲午', dayZhi: '巳', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '申子辰平常', quote: '申子辰平常' },
  { hourGanZhi: '甲午', dayZhi: '巳', test: (ps, mz) => ['卯', '戌'].includes(mz) && (ps.some(p => p.zhi && ['巳', '午', '未', '申', '酉', '戌'].includes(p.zhi))), verdict: '卯戌年官印双全公侯', quote: '夘戌年官印雙全公侯' },
  { hourGanZhi: '甲午', dayZhi: '未', test: (ps, mz) => ['申', '子', '辰'].includes(mz) || ['申', '子', '辰'].some(z => ps.some(p => p.zhi === z)), verdict: '申子辰偏官有制吉', quote: '辛未日甲午時申子辰偏官有制吉' },
  { hourGanZhi: '甲午', dayZhi: '未', test: (_ps, mz) => ['丑', '戌'].includes(mz), verdict: '丑戌方面（未月贵）', quote: '丑戌方面未月貴' },
  { hourGanZhi: '甲午', dayZhi: '酉', seasons: ['春'], verdict: '春财旺（辛酉日甲午時）', quote: '辛酉日甲午時春財旺夏官貴俱吉' },
  { hourGanZhi: '甲午', dayZhi: '酉', seasons: ['夏'], verdict: '夏官贵俱吉', quote: '夏官貴俱吉' },
  { hourGanZhi: '甲午', dayZhi: '酉', seasons: ['秋'], verdict: '秋身强虽富不永', quote: '秋身強雖富不永' },
  { hourGanZhi: '甲午', dayZhi: '酉', seasons: ['冬'], verdict: '冬平常（虽富不永）', quote: '辛酉日甲午时春财旺夏官贵俱吉秋身强虽富不永冬平常' },
  { hourGanZhi: '甲午', dayZhi: '亥', test: (ps, mz) => ['亥', '子'].includes(mz) || ['亥', '子'].some(z => ps.some(p => p.zhi === z)), verdict: '亥子年月金水秀文学堪夸', quote: '辛亥日甲午時亥子年月金水秀文學堪夸' },
  { hourGanZhi: '甲午', dayZhi: '亥', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未杂气财官贵显', quote: '辰戌丑未雜氣財官貴顯' },
  // ── 六辛日乙未时：天财入库，火木相成金不畏 ──
  { hourGanZhi: '乙未', dayZhi: '*', verdict: '天财入库（辛以乙为财未上入库，己为倒食丁为正鬼），火木相成金不畏，财旺生官身自贵', quote: '辛日乙未時天財入庫辛以乙為財未上入庫巳為倒食丁為正鬼' },
  { hourGanZhi: '乙未', dayZhi: '丑', test: (ps, mz) => ['亥', '卯', '未', '寅'].includes(mz) || ['亥', '卯', '未', '寅'].some(z => ps.some(p => p.zhi === z)), verdict: '刑：亥卯未寅月财旺生官不贵则富', quote: '辛丑日乙未時刑亥夘未寅月財旺生官不貴則富' },
  { hourGanZhi: '乙未', dayZhi: '丑', test: (ps, mz) => ['辰', '戌', '丑', '子'].includes(mz), verdict: '辰戌丑子俱吉', quote: '辰戌丑子俱吉' },
  { hourGanZhi: '乙未', dayZhi: '卯', test: (ps, mz) => ['亥', '卯', '未'].includes(mz) || ['亥', '卯', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '亥卯未月财盛生官吉', quote: '辛夘日乙未時亥夘未月財盛生官吉' },
  { hourGanZhi: '乙未', dayZhi: '巳', verdict: '月通金火贵运通亦贵', quote: '辛巳日乙未時月通金火貴運通亦貴' },
  { hourGanZhi: '乙未', dayZhi: '未', test: (ps, mz) => ['寅', '卯', '未'].includes(mz) || ['寅', '卯', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '寅卯未年月财旺生官名高禄重（通火气行西、通金气行南）', quote: '辛未日乙未時寅夘未年月財旺生官名髙祿重' },
  { hourGanZhi: '乙未', dayZhi: '酉', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '月通火气行东运贵：辰戌丑未最吉', quote: '辛酉日乙未時月通火氣行東運貴辰戌丑未最吉' },
  { hourGanZhi: '乙未', dayZhi: '酉', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯贵显不久（秋生身）', quote: '亥夘貴顯不久秋生身' },
  { hourGanZhi: '乙未', dayZhi: '亥', test: (ps, mz) => ['亥', '卯', '未'].includes(mz) || ['亥', '卯', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '亥卯未月财星格吉', quote: '辛亥日乙未時亥夘未月財星格吉' },
  { hourGanZhi: '乙未', dayZhi: '亥', seasons: ['秋', '冬'], verdict: '秋冬孤独', quote: '辛亥日乙未時亥夘未月財星格吉秋冬孤獨' },
  { hourGanZhi: '乙未', dayZhi: '亥', test: (_ps, mz) => ['辰', '丑'].includes(mz), verdict: '辰丑近侍三品', quote: '辰丑近侍三品' },
  // ── 六辛日丙申时：丙辛化水，月通金火转精神 ──
  { hourGanZhi: '丙申', dayZhi: '*', verdict: '丙辛化水（申上长生，月通巳酉丑金气者精神秀丽文章聚福），化成金水逢金地聚福能为富贵人', quote: '辛日丙申時丙辛化水申上長生若月通巳酉丑金氣者精神秀麗文章聚' },
  { hourGanZhi: '丙申', dayZhi: '丑', test: (_ps, mz) => mz === '亥', verdict: '化贵少年蹇剥中贵显：亥月作化气看吉', quote: '辛丑日丙申時化貴少年蹇剝中貴顯亥月作化氣看吉' },
  { hourGanZhi: '丙申', dayZhi: '丑', test: (_ps, mz) => ['寅', '午', '巳', '未', '戌'].includes(mz), verdict: '寅午巳未戌月官星（明朗）', quote: '寅午戊巳未月官' },
  { hourGanZhi: '丙申', dayZhi: '卯', test: (_ps, mz) => ['寅', '巳', '午', '未', '戌', '酉', '亥'].includes(mz), verdict: '化贵：寅巳午未戌酉亥月官星明朗山明水秀登科荣贵', quote: '辛夘日丙申時化貴寅巳午未戌酉亥月官星明朗山明水秀登科榮貴' },
  { hourGanZhi: '丙申', dayZhi: '巳', test: (ps, mz) => ['申', '未'].includes(mz) || ['申', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '见血则福（贵中失）：申未年月身厚妻重子孝武职', quote: '辛巳日丙申時見血則福貴中失申未年月身厚妻重子孝武職' },
  { hourGanZhi: '丙申', dayZhi: '未', seasons: ['春'], verdict: '春清贵（因贵人门下得富）', quote: '辛未日丙申時因貴人門下得富春清貴' },
  { hourGanZhi: '丙申', dayZhi: '未', seasons: ['夏'], verdict: '夏平常（辛未日丙申時）', quote: '辛未日丙申時因貴人門下得富春清貴夏平常秋富' },
  { hourGanZhi: '丙申', dayZhi: '未', seasons: ['秋'], verdict: '秋富（辛未日丙申時）', quote: '辛未日丙申時因貴人門下得富春清貴夏平常秋富' },
  { hourGanZhi: '丙申', dayZhi: '未', seasons: ['冬'], verdict: '冬大贵寿促', quote: '冬大貴壽促' },
  { hourGanZhi: '丙申', dayZhi: '酉', test: (_ps, mz) => ['寅', '巳', '午', '未', '戌'].includes(mz), verdict: '寅巳午未戌月官旺荣贵（水化主贵）', quote: '辛酉日丙申時寅巳午未戌月官旺榮貴水化主貴' },
  { hourGanZhi: '丙申', dayZhi: '亥', test: (ps) => ['巳', '酉', '丑'].some(z => zhiCount(ps, z) >= 1) && zhiCount(ps, '亥') >= 1, verdict: '发福防孤克带疾：通金气秀丽福厚、通水气大贵', quote: '辛亥日丙申時發福防孤尅帶疾通金氣主人秀麗福厚通水氣大貴' },
  // ── 六辛日丁酉时：火金持争，鬼破禄元祸百端 ──
  { hourGanZhi: '丁酉', dayZhi: '*', verdict: '火金持争（辛金酉上健旺见丁为正鬼，酉上丁长生破禄不成），鬼破禄元祸百端，倚托身强方断吉', quote: '辛日丁酉時火金持爭辛金酉上健旺見丁為正鬼酉上丁長生破祿不成' },
  { hourGanZhi: '丁酉', dayZhi: '丑', test: (_ps, mz) => mz === '酉', verdict: '高平稳：酉月木土运方面', quote: '辛丑日丁酉時髙平穩酉月木土運方面' },
  { hourGanZhi: '丁酉', dayZhi: '丑', test: (ps, mz) => ['戌', '亥', '子', '未'].includes(mz) || ['戌', '亥', '子'].some(z => ps.some(p => p.zhi === z)), verdict: '戌亥子年月大贵', quote: '戌亥子年月大貴' },
  { hourGanZhi: '丁酉', dayZhi: '卯', test: (ps) => zhiCount(ps, '卯') >= 1 && zhiCount(ps, '酉') >= 1, verdict: '时日并冲：月通金气不透丙丁南方运贵', quote: '辛夘日丁酉時時日並沖月通金氣不透丙丁南方運貴' },
  { hourGanZhi: '丁酉', dayZhi: '巳', seasons: ['冬'], verdict: '平：子月贵戚（亥月反复不定、午月偏官带疾显达寿促）', quote: '辛巳日丁酉時平亥月反復不定午月偏官帶疾顯達壽促子月貴戚' },
  { hourGanZhi: '丁酉', dayZhi: '未', test: (ps) => !ps.some(p => p.gan === '丙' || p.gan === '丁'), verdict: '不贵则富：月通金气无丙丁字行南运贵', quote: '辛未日丁酉時不貴則富月通金氣無丙丁字行南運貴' },
  { hourGanZhi: '丁酉', dayZhi: '酉', test: (ps, mz) => ['巳', '酉', '丑'].some(z => zhiCount(ps, z) >= 1), verdict: '年月通金气吉（丑月西方运风宪、寅午戌贵）', quote: '辛酉日丁酉時年月通金氣吉丑月西方運風憲寅午戌貴' },
  { hourGanZhi: '丁酉', dayZhi: '亥', test: (ps, mz) => ['丑', '寅', '卯', '酉'].includes(mz) || ['丑', '寅', '卯', '酉'].some(z => ps.some(p => p.zhi === z)), verdict: '贵：丑寅卯酉年月近侍金紫', quote: '辛亥日丁酉時貴丑寅夘酉年月近侍金紫' },
  // ── 六辛日戊戌时：印绶生身坐禄堂 ──
  { hourGanZhi: '戊戌', dayZhi: '*', verdict: '禄同印堂同居（辛以戌为禄堂，戌上明戊为印绶丙丁为鬼），印绶生身坐禄堂，有托福人难靠祖，不通月气是平常', quote: '辛日戊戌時祿同印堂同居辛以戌為祿堂戌上有明戊為印綬以丙丁為' },
  { hourGanZhi: '戊戌', dayZhi: '丑', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '刑害：辰戌丑未印绶行南运大贵（寅巳正官贵、子午卯酉武）', quote: '辛丑日戊戌時刑害辰戌丑未印綬行南運大貴寅巳正官貴子午夘酉武' },
  { hourGanZhi: '戊戌', dayZhi: '卯', test: (ps, mz) => ['亥', '卯'].includes(mz) || ['亥', '卯'].some(z => ps.some(p => p.zhi === z)), verdict: '刑害饕餮：亥卯月木火运五六品贵', quote: '辛夘日戊戌時刑害饕餮亥夘月木火運五六品貴' },
  { hourGanZhi: '戊戌', dayZhi: '巳', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '印绶文贵少病（生土厚分野贵、戌月行木火运）', quote: '辛巳日戊戌時辰戌丑未月印綬文貴少病生土厚分野貴' },
  { hourGanZhi: '戊戌', dayZhi: '未', test: (ps, mz) => ['寅', '巳', '午', '戌', '丑'].includes(mz), verdict: '凶恶狠暴忧伤妻子：寅巳午戌丑月贵', quote: '辛未日戊戌時凶惡狠暴憂傷妻子寅巳午戌丑月貴' },
  { hourGanZhi: '戊戌', dayZhi: '未', test: (ps, mz) => ['申', '子', '辰', '亥'].includes(mz) || ['申', '子', '辰', '亥'].some(z => ps.some(p => p.zhi === z)), verdict: '申子辰亥金水秀（气清）', quote: '申子辰亥金水秀' },
  { hourGanZhi: '戊戌', dayZhi: '酉', test: (ps, mz) => ['巳', '酉', '丑'].some(z => zhiCount(ps, z) >= 1) && ['辰', '戌', '未'].some(z => zhiCount(ps, z) >= 1), verdict: '防刑：己酉丑辰戌未年月魁元卿尹之命', quote: '辛酉日戊戌時防刑己酉丑辰戌未年月魁元卿尹之命' },
  { hourGanZhi: '戊戌', dayZhi: '亥', verdict: '防狠机谋奸猾计较（一云防后发）', quote: '辛亥日戊戌時防狠機謀姦猾計較' },
  // ── 六辛日己亥时：背禄剥官，如作飞天禄马贵 ──
  { hourGanZhi: '己亥', dayZhi: '*', verdict: '飞禄合局（辛以丙为官亥上有旺壬伤故官无气），背禄剥官反破伤，如再得亥月作飞天禄马贵', quote: '辛日己亥時飛祿合局辛以丙為官亥上有旺壬傷故官無氣' },
  { hourGanZhi: '己亥', dayZhi: '丑', test: (ps, mz) => ['辰', '戌', '丑', '未', '寅', '卯'].includes(mz) || ['辰', '戌', '丑', '未', '寅', '卯'].some(z => ps.some(p => p.zhi === z)), verdict: '辰戌丑未及寅卯月生作飞天禄马贵（未月金水运金紫）', quote: '辛丑日巳亥時辰戌丑未及寅夘月生作飛天祿馬貴' },
  { hourGanZhi: '己亥', dayZhi: '卯', test: (ps, mz) => ['寅', '卯', '亥', '未'].includes(mz) || ['寅', '卯', '亥', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '寅卯亥未月财旺生官终身有庆', quote: '辛夘日己亥時寅夘亥未月財旺生官終身有慶' },
  { hourGanZhi: '己亥', dayZhi: '巳', test: (ps) => zhiCount(ps, '巳') >= 1, verdict: '填实巳字不入飞天格作官印论（父母竭力扶持而后富）', quote: '辛巳日己亥時填實巳字不入飛天格作官印論主父母竭力扶持而後富' },
  { hourGanZhi: '己亥', dayZhi: '未', test: (ps, mz) => ['亥', '卯', '未', '寅'].includes(mz) || ['亥', '卯', '未', '寅'].some(z => ps.some(p => p.zhi === z)), verdict: '贵：亥卯未寅月金能克木为财盛生官名利贵显', quote: '辛未日己亥時貴亥夘未寅月金能尅木為財盛生官名利貴顯' },
  { hourGanZhi: '己亥', dayZhi: '酉', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未杂气财官吉', quote: '辛酉日己亥時辰戌丑未雜氣財官吉' },
  { hourGanZhi: '己亥', dayZhi: '酉', test: (ps) => zhiCount(ps, '亥') >= 1 && zhiCount(ps, '巳') >= 1, verdict: '纯亥冲巳中丙火为官贵', quote: '純亥沖巳中丙火為官貴' },
  { hourGanZhi: '己亥', dayZhi: '亥', test: (ps) => zhiCount(ps, '亥') >= 2, verdict: '年月再亥飞天禄马三四品贵（武职极品侯伯、寅巳填实则败）', quote: '辛亥日己亥時年月再亥飛天祿馬三四品貴武職極品侯伯寅巳填實' },
];

// ===================================================================

// ===================================================================
// B1821 六壬日十二时断（三命通会卷八 L4500~L4776）
// 段目：庚子=刃旺身强/辛丑=官印得位/壬寅=水火既济/癸卯=身死刃生·败财背禄/
// 甲辰=壬骑龙背/乙巳=财旺身绝/丙午=禄马三奇/丁未=夫从妻化·丁壬化木/
// 戊申=水土混浊/己酉=败处逢生/庚戌=枭临财库/辛亥=日禄居时·印禄相随
// ===================================================================
export const REN_RI_SHIDUAN_RULES: readonly RishiduanRule[] = [
  // ── 六壬日庚子时：刃旺身强，明庚暗刃 ──
  { hourGanZhi: '庚子', dayZhi: '*', verdict: '刃旺身强（壬以庚为倒食癸为羊刃，时上明庚癸旺），通火土月气制伏庚癸大贵，不通凶狠平常，通运亦贵', quote: '壬日庚子时刃旺身强壬以庚為倒食癸為羊刃時上明庚癸旺若通火土月氣制伏庚癸大貴' },
  { hourGanZhi: '庚子', dayZhi: '子', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月杂气财官贵', quote: '壬子日庚子时辰戌丑未月杂气财官' },
  { hourGanZhi: '庚子', dayZhi: '子', test: (ps, mz) => ['巳', '申', '酉', '丑'].includes(mz), verdict: '巳申酉丑印绶居土厚分野俱贵', quote: '巳申酉丑印綬居土厚分野俱貴' },
  { hourGanZhi: '庚子', dayZhi: '子', test: (_ps, mz) => mz === '寅', verdict: '寅月金水运近侍金紫', quote: '寅月金水運近侍金紫' },
  { hourGanZhi: '庚子', dayZhi: '子', test: (_ps, mz) => mz === '午', verdict: '午月行西运六品，子运败防', quote: '午月行西運六品子運敗防' },
  { hourGanZhi: '庚子', dayZhi: '子', test: (ps) => zhiCount(ps, '子') >= 3, verdict: '纯壬子羊刃贫防（一云少年富三十五后艰辛末大富）', quote: '若純壬子羊刃貧防【一云】少年富三十五後艱辛末大富' },
  { hourGanZhi: '庚子', dayZhi: '寅', verdict: '贵而刑：辰戌丑未月杂气财官、巳申酉月印绶俱贵（忌乙巳/丁酉/乙亥月）', quote: '壬寅日庚子時貴而刑辰戌丑未月雜氣財官巳申酉月印綬俱貴' },
  { hourGanZhi: '庚子', dayZhi: '辰', test: (ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午月生财星旺', quote: '壬辰日庚子時若寅午月生財星旺' },
  { hourGanZhi: '庚子', dayZhi: '辰', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未官旺俱吉', quote: '辰戌丑未官旺俱吉' },
  { hourGanZhi: '庚子', dayZhi: '辰', test: (ps) => zhiCount(ps, '辰') >= 2 && ps.some(p => p.gan === '庚') && !ps.some(p => p.gan === '壬'), verdict: '纯辰透庚（无壬）作壬骑龙背格大贵', quote: '純辰透庚壬作壬騎龍背格大貴' },
  { hourGanZhi: '庚子', dayZhi: '午', verdict: '时日并冲女多男少：丑未月行南运富贵余年月', quote: '壬午日庚子時時日並沖女多男少丑未月行南運富貴餘年月' },
  { hourGanZhi: '庚子', dayZhi: '申', test: (_ps, mz) => mz === '未', verdict: '贫刑未月杂气财官行财旺运贵显先难后易', quote: '壬申日庚子時貧刑未月雜氣財官行財旺運貴顯先難後易' },
  { hourGanZhi: '庚子', dayZhi: '申', test: (_ps, mz) => mz === '辰', verdict: '辰会水太旺须行火土运吉', quote: '辰會水太旺須行火土運吉' },
  { hourGanZhi: '庚子', dayZhi: '申', test: (ps, mz) => ['丑', '戌'].includes(mz), verdict: '丑戌财官印绶俱吉', quote: '丑戌財官印綬俱吉' },
  { hourGanZhi: '庚子', dayZhi: '申', seasons: ['春', '冬'], verdict: '春冬平常', quote: '春冬平常秋夏吉慶' },
  { hourGanZhi: '庚子', dayZhi: '申', seasons: ['秋', '夏'], verdict: '秋夏吉庆', quote: '春冬平常秋夏吉慶' },
  { hourGanZhi: '庚子', dayZhi: '戌', test: (_ps, mz) => mz === '丑', verdict: '夭：丑月金火运', quote: '壬戌日庚子時夭丑月金火運' },
  { hourGanZhi: '庚子', dayZhi: '戌', test: (ps, mz) => ['辰', '未'].includes(mz), verdict: '辰未财官格俱贵', quote: '辰未財官格俱貴' },
  { hourGanZhi: '庚子', dayZhi: '戌', test: (ps, mz) => ['寅', '酉'].includes(mz), verdict: '寅酉行西北运贵', quote: '寅酉行西北運貴' },
  { hourGanZhi: '庚子', dayZhi: '戌', test: (ps, mz) => ['申', '子'].includes(mz) || zhiCount(ps, '辰') >= 1, verdict: '申子辰行东南运极品', quote: '申子辰行東南運極品' },
  // ── 六壬日辛丑时：官印得位，金局暗巳 ──
  { hourGanZhi: '辛丑', dayZhi: '*', verdict: '官印得位（壬以巳为官辛为印，丑上金局暗巳得位），通月气为人清秀禄贵安稳，不通主性僻诡谲', quote: '壬日辛丑時官印得位壬以巳為官辛為印丑上金局暗巳得位若通月氣為人清秀祿貴安穩' },
  { hourGanZhi: '辛丑', dayZhi: '子', test: (ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '己酉丑月印绶多受父母荫', quote: '壬子日辛丑時己酉丑月印綬多受父母蔭' },
  { hourGanZhi: '辛丑', dayZhi: '子', test: (_ps, mz) => mz === '申', verdict: '申月火土运近侍有权', quote: '申月火土運近侍有權' },
  { hourGanZhi: '辛丑', dayZhi: '子', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未有官有印丰资旷达名播天涯', quote: '辰戌丑未有官有印豐資曠達名播天涯' },
  { hourGanZhi: '辛丑', dayZhi: '子', test: (ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月财破禄印不成局平常', quote: '寅午戌月財破祿印不成局平常' },
  { hourGanZhi: '辛丑', dayZhi: '子', test: (ps, mz) => ['亥', '申'].includes(mz), verdict: '亥申年月贵', quote: '亥申年月貴' },
  { hourGanZhi: '辛丑', dayZhi: '寅', test: (_ps, mz) => mz === '丑', verdict: '丑月杂气印绶高（辰巳煞强无制伏则财官身弱辛苦）', quote: '壬寅日辛丑時丑月雜氣印綬髙辰巳煞強無制伏財官身弱辛苦' },
  { hourGanZhi: '辛丑', dayZhi: '辰', verdict: '辰戌丑未杂气财官印绶俱吉（春平夏财禄秋吉中有防）', quote: '壬辰日辛丑時辰戌丑未雜氣財官印綬俱吉春平夏財祿' },
  { hourGanZhi: '辛丑', dayZhi: '辰', seasons: ['冬'], verdict: '冬身旺须行南运方显', quote: '冬身旺須行南運方顯' },
  { hourGanZhi: '辛丑', dayZhi: '午', verdict: '禄马同乡贵：夏吉秋财官印全亦贵', quote: '壬午日辛丑時祿馬同鄕貴夏吉秋財官印全亦貴' },
  { hourGanZhi: '辛丑', dayZhi: '申', test: (ps, mz) => ['寅', '卯', '亥', '未'].includes(mz) || ['寅', '卯', '亥', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '寅卯亥未年月进士风宪官至二品终有起倒', quote: '壬申日辛丑時寅夘亥未年月進士風憲官至二品終有起倒' },
  { hourGanZhi: '辛丑', dayZhi: '申', test: (ps, mz) => ['辰', '戌'].includes(mz), verdict: '辰戌富足', quote: '辰戌富足申酉享用自然行北運亦貴' },
  { hourGanZhi: '辛丑', dayZhi: '申', test: (ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉享用自然行北运亦贵', quote: '申酉享用自然行北運亦貴' },
  { hourGanZhi: '辛丑', dayZhi: '戌', test: (_ps, mz) => mz === '辰', verdict: '辰月冲开财官贵', quote: '壬戌日辛丑時辰月沖開財官貴' },
  { hourGanZhi: '辛丑', dayZhi: '戌', test: (ps, mz) => ['丑', '戌'].includes(mz), verdict: '丑戌亦吉', quote: '壬戌日辛丑時辰月沖開財官貴丑戌亦吉' },
  { hourGanZhi: '辛丑', dayZhi: '戌', test: (ps) => ps.some(p => p.gan === '乙') || ps.some(p => p.gan === '癸') || ps.some(p => p.zhi === '卯'), verdict: '柱有乙癸卯字平常', quote: '柱有乙癸夘字平常' },
  // ── 六壬日壬寅时：水火既济（壬趋艮） ──
  { hourGanZhi: '壬寅', dayZhi: '*', verdict: '水火既济（壬用丙为财甲为食，寅上丙生甲旺壬水无气），通水局有倚托皆贵，不通无救福薄', quote: '壬日壬寅時水火既濟壬用丙為財甲為食寅上丙生甲旺壬水無氣若通水局有倚' },
  { hourGanZhi: '壬寅', dayZhi: '子', test: (ps) => zhiCount(ps, '子') >= 2 && !ps.some(p => p.zhi === '午'), verdict: '纯子年月无午冲破入飞天格富贵', quote: '壬子日壬寅時純子年月無午沖破入飛天格富貴' },
  { hourGanZhi: '壬寅', dayZhi: '子', test: (ps, mz) => ['寅', '卯', '巳', '申', '酉', '戌', '亥'].includes(mz), verdict: '寅卯巳申酉戌亥年月俱贵', quote: '寅夘巳申酉戌亥年月俱貴' },
  { hourGanZhi: '壬寅', dayZhi: '寅', verdict: '壬趋艮格：土厚地方山明水秀腰金衣紫（纯寅尤吉）', quote: '壬寅日壬寅時壬趨艮格土厚地方山明水秀腰金衣紫' },
  { hourGanZhi: '壬寅', dayZhi: '寅', test: (ps, mz) => mz === '亥' || ps.some(p => p.gan === '己' && p.zhi === '亥'), verdict: '己亥年月武职三品富厚纯笃', quote: '己亥年月武職三品富厚純篤' },
  { hourGanZhi: '壬寅', dayZhi: '寅', test: (ps, mz) => ['寅', '午'].includes(mz), verdict: '寅年午月行北运金紫', quote: '寅年午月行北運金紫' },
  { hourGanZhi: '壬寅', dayZhi: '寅', test: (_ps, mz) => mz === '巳', verdict: '巳月行西北运贵', quote: '巳月行西北運貴' },
  { hourGanZhi: '壬寅', dayZhi: '寅', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未亦吉', quote: '辰戌丑未亦吉' },
  { hourGanZhi: '壬寅', dayZhi: '辰', test: (ps) => zhiCount(ps, '辰') >= 2 && !ps.some(p => ['丙', '丁', '戊', '巳'].includes(p.gan)), verdict: '纯辰壬骑龙背格干头无丙丁戊巳行比肩运大贵', quote: '壬辰日壬寅時純辰壬騎龍背格幹頭無丙丁戊巳運行比肩大貴' },
  { hourGanZhi: '壬寅', dayZhi: '辰', test: (ps) => zhiCount(ps, '寅') >= 1 && zhiCount(ps, '辰') >= 1, verdict: '纯寅大富', quote: '壬辰日壬寅時純辰壬騎龍背格幹頭無丙丁戊巳運行比肩大貴純寅大富' },
  { hourGanZhi: '壬寅', dayZhi: '辰', test: (ps, mz) => ['卯', '戌'].includes(mz), verdict: '卯戌月木金运三五品贵', quote: '夘戌月木金運三五品貴' },
  { hourGanZhi: '壬寅', dayZhi: '辰', test: (_ps, mz) => mz === '午', verdict: '午月平常', quote: '壬辰日壬寅時純辰壬騎龍背格幹頭無丙丁戊巳運行比肩大貴午月平常' },
  { hourGanZhi: '壬寅', dayZhi: '午', seasons: ['春'], verdict: '少年多疾厄', quote: '壬午日壬寅時少年多疾厄壬午祿馬同鄕' },
  { hourGanZhi: '壬寅', dayZhi: '午', test: (ps, mz) => ['辰', '寅'].includes(mz), verdict: '辰寅年月二品贵', quote: '辰寅年月二品貴' },
  { hourGanZhi: '壬寅', dayZhi: '午', test: (ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉高尚', quote: '壬午日壬寅時少年多疾厄壬午祿馬同鄕辰寅年月二品貴申酉髙尚' },
  { hourGanZhi: '壬寅', dayZhi: '午', test: (_ps, mz) => mz === '戌', verdict: '通木火才名冠世贵：戌月行东南运方面极品', quote: '若通木火才名冠世貴戌月行東南運方面極品' },
  { hourGanZhi: '壬寅', dayZhi: '申', test: (ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '己酉丑月武职三品', quote: '壬申日壬寅時己酉丑月武職三品' },
  { hourGanZhi: '壬寅', dayZhi: '申', test: (ps, mz) => ['卯', '戌'].includes(mz), verdict: '辛卯戌月亦贵', quote: '辛夘戌月亦貴' },
  { hourGanZhi: '壬寅', dayZhi: '申', test: (ps, mz) => ['子', '寅'].includes(mz), verdict: '子寅大贵（一云贫而发亦不久）', quote: '子寅大貴【一云】貧而發亦不久' },
  { hourGanZhi: '壬寅', dayZhi: '戌', test: (_ps, mz) => mz === '巳', verdict: '巳月偏官格名标金榜身坐玉堂', quote: '壬戌日壬寅時巳月偏官格名標金榜身坐玉堂' },
  { hourGanZhi: '壬寅', dayZhi: '戌', test: (ps) => zhiCount(ps, '子') >= 2, verdict: '纯子三品', quote: '壬戌日壬寅時巳月偏官格名標金榜身坐玉堂純子三品' },
  { hourGanZhi: '壬寅', dayZhi: '戌', test: (ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯行北运风宪', quote: '寅夘行北運風憲' },
  { hourGanZhi: '壬寅', dayZhi: '戌', test: (ps, mz) => !['巳', '子', '寅', '卯'].includes(mz), verdict: '六壬日见壬寅时名白太虚贵不久盛而祸生', quote: '又六壬日見壬寅時名白太虛貴不久盛而禍生' },
  // ── 六壬日癸卯时：身死刃生·败财背禄 ──
  { hourGanZhi: '癸卯', dayZhi: '*', verdict: '身死刃生（壬以癸为刃卯为暗乙伤官鬼，卯上癸生乙旺壬死），不通身旺月气无救助者夭贱；通身旺见金气行财运贵，伤官伤尽行南运亦贵', quote: '壬日癸夘時身死刃生壬以癸為刃夘為暗乙而傷官鬼夘上癸生乙旺壬死' },
  { hourGanZhi: '癸卯', dayZhi: '子', test: (ps) => zhiCount(ps, '子') >= 1 && zhiCount(ps, '卯') >= 1, verdict: '子卯相刑忧伤妻子：贵人提携财帛盈余敦厚之命', quote: '壬子日癸夘時子夘相刑憂傷妻子貴人提攜財帛盈餘敦厚之命' },
  { hourGanZhi: '癸卯', dayZhi: '寅', test: (ps, mz) => ['子'].includes(mz), verdict: '背财败禄或兴或废：子年月贵', quote: '壬寅日癸夘時背財敗祿或興或廢子年月貴' },
  { hourGanZhi: '癸卯', dayZhi: '寅', test: (_ps, mz) => mz === '巳', verdict: '巳月财官虽刑亦贵', quote: '巳月財官雖刑亦貴' },
  { hourGanZhi: '癸卯', dayZhi: '寅', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未官煞制刃俱吉', quote: '辰戌丑未官煞制刃俱吉' },
  { hourGanZhi: '癸卯', dayZhi: '辰', verdict: '通身旺月见土金破刃行财运贵', quote: '壬辰日癸夘時通身旺月見土金破刃行財運貴' },
  { hourGanZhi: '癸卯', dayZhi: '午', verdict: '壬居午位禄马同乡又值卯时贵显荣达', quote: '壬午日癸夘時壬居午位祿馬同鄕又值夘時貴顯榮達' },
  { hourGanZhi: '癸卯', dayZhi: '午', test: (ps, mz) => mz === '午' || ps.some(p => p.gan === '己' && p.zhi === '午'), verdict: '己午年月武职风宪', quote: '己午年月武職風憲' },
  { hourGanZhi: '癸卯', dayZhi: '申', test: (ps, mz) => ['亥', '卯', '未', '寅'].includes(mz) || ['亥', '卯', '未', '寅'].some(z => ps.some(p => p.zhi === z)), verdict: '亥卯未寅月伤官伤尽妻贤子孝土厚贵命', quote: '壬申日癸夘時亥夘未寅月傷官傷盡妻賢子孝土厚貴命' },
  { hourGanZhi: '癸卯', dayZhi: '申', test: (ps) => zhiCount(ps, '辰') >= 2, verdict: '纯辰医卜', quote: '壬申日癸夘時亥夘未寅月傷官傷盡妻賢子孝土厚貴命純辰醫卜' },
  { hourGanZhi: '癸卯', dayZhi: '申', test: (_ps, mz) => mz === '子', verdict: '子月水木贵', quote: '子月水木貴' },
  { hourGanZhi: '癸卯', dayZhi: '戌', test: (ps, mz) => ['甲', '癸', '午', '酉'].some(z => [mz].includes(z)) || ['午', '酉'].some(z => ps.some(p => p.zhi === z)), verdict: '甲癸午酉年月文贵', quote: '壬戌日癸夘時甲癸午酉年月文貴' },
  { hourGanZhi: '癸卯', dayZhi: '戌', test: (_ps, mz) => mz === '申', verdict: '申平常金火运贵', quote: '申平常金火運貴' },
  // ── 六壬日甲辰时：壬骑龙背坐食神 ──
  { hourGanZhi: '甲辰', dayZhi: '*', verdict: '亦为壬骑龙背（壬以甲为食神，辰上壬水合局甲有生气食神旺相），通月气者富贵福厚，冬月行卯运不利', quote: '壬日甲辰時亦為壬騎龍背壬以甲為食神辰上壬水合局甲有生氣食神旺相' },
  { hourGanZhi: '甲辰', dayZhi: '子', test: (ps) => zhiCount(ps, '子') >= 2, verdict: '纯子年月飞天禄马无破六卿', quote: '壬子日甲辰時純子年月飛天祿馬無破六卿' },
  { hourGanZhi: '甲辰', dayZhi: '子', test: (ps, mz) => mz === '酉' || ps.some(p => p.zhi === '酉'), verdict: '己酉大贵', quote: '壬子日甲辰時純子年月飛天祿馬無破六卿己酉大貴' },
  { hourGanZhi: '甲辰', dayZhi: '子', test: (_ps, mz) => mz === '亥' || _ps.some(p => p.zhi === '亥'), verdict: '亥亦贵（纯子无破）', quote: '壬子日甲辰時純子年月飛天祿馬無破六卿己酉大貴亥亦貴' },
  { hourGanZhi: '甲辰', dayZhi: '寅', test: (_ps, mz) => mz === '巳', verdict: '巳月偏官格不冲不破贵显', quote: '壬寅日甲辰時巳月偏官格不沖不破貴顯' },
  { hourGanZhi: '甲辰', dayZhi: '寅', test: (_ps, mz) => mz === '午', verdict: '午正官贵', quote: '壬寅日甲辰時巳月偏官格不沖不破貴顯午正官貴' },
  { hourGanZhi: '甲辰', dayZhi: '寅', test: (ps) => zhiCount(ps, '辰') >= 1 && zhiCount(ps, '卯') >= 1, verdict: '辰卯局全东方少年登科荣贵', quote: '辰夘局全東方少年登科榮貴' },
  { hourGanZhi: '甲辰', dayZhi: '辰', test: (_ps, mz) => mz === '辰', verdict: '辰月生壬骑龙背大贵', quote: '壬辰日甲辰時辰月生壬騎龍背大貴' },
  { hourGanZhi: '甲辰', dayZhi: '辰', test: (_ps, mz) => mz === '寅', verdict: '寅月不贵即富', quote: '寅月不貴即富' },
  { hourGanZhi: '甲辰', dayZhi: '辰', test: (_ps, mz) => mz === '戌', verdict: '戌月杂气财官冲开辰库高命', quote: '戌月雜氣財官沖開辰庫髙命' },
  { hourGanZhi: '甲辰', dayZhi: '辰', test: (_ps, mz) => mz === '子', verdict: '子月断根损叶成败不定', quote: '子月斷根損葉成敗不定' },
  { hourGanZhi: '甲辰', dayZhi: '辰', test: (_ps, mz) => mz === '未', verdict: '未月金水运贵', quote: '未月金水運貴' },
  { hourGanZhi: '甲辰', dayZhi: '午', verdict: '水火灾：寅辰年月翰苑宿儒或居祭酒', quote: '壬午日甲辰時水火災寅辰年月翰苑宿儒或居祭酒' },
  { hourGanZhi: '甲辰', dayZhi: '午', test: (ps) => zhiCount(ps, '子') >= 2, verdict: '纯子风宪', quote: '壬午日甲辰時水火災寅辰年月翰苑宿儒或居祭酒純子風憲' },
  { hourGanZhi: '甲辰', dayZhi: '午', test: (ps, mz) => ['卯', '寅'].includes(mz) || ['卯', '寅'].some(z => ps.some(p => p.zhi === z)), verdict: '卯寅富厚', quote: '壬午日甲辰時水火災寅辰年月翰苑宿儒或居祭酒純子風憲夘寅富厚' },
  { hourGanZhi: '甲辰', dayZhi: '午', test: (ps, mz) => ['辰', '子'].includes(mz), verdict: '辰子儒职', quote: '壬午日甲辰時水火災寅辰年月翰苑宿儒或居祭酒純子風憲夘寅富厚辰子儒職' },
  { hourGanZhi: '甲辰', dayZhi: '申', verdict: '水火灾：丑寅年月文行武权', quote: '壬申日甲辰時水火災丑寅年月文行武權' },
  { hourGanZhi: '甲辰', dayZhi: '申', test: (ps) => zhiCount(ps, '子') >= 2, verdict: '纯子金火运方面', quote: '純子金火運方面' },
  { hourGanZhi: '甲辰', dayZhi: '戌', test: (ps, mz) => ['寅', '申', '酉'].includes(mz), verdict: '寅申酉月行南运贵戚', quote: '壬戌日甲辰時寅申酉月行南運貴戚' },
  { hourGanZhi: '甲辰', dayZhi: '戌', test: (ps, mz) => ['亥', '卯', '未', '申', '子', '辰', '巳', '午'].includes(mz) || ['亥', '卯', '未', '申', '子', '辰', '巳', '午'].some(z => ps.some(p => p.zhi === z)), verdict: '亥卯未申子辰巳午年月俱吉', quote: '亥夘未申子辰巳午年月俱吉' },
  // ── 六壬日乙巳时：财旺身绝 ──
  { hourGanZhi: '乙巳', dayZhi: '*', verdict: '财旺身绝（壬用丙为财戊为鬼庚为倒食，巳上乙木伤官丙戊健旺庚金长生壬水气绝），柱有巳官祸患百端傲物夸高；不通身旺月无救助者贫，有倚托通旺或行身旺运皆吉', quote: '壬日乙巳時財旺身絶壬用丙為財戊為鬼庚為倒食己上有乙木為傷官丙戌健旺' },
  { hourGanZhi: '乙巳', dayZhi: '子', verdict: '贵但难为妻子：性格刚强不受击触', quote: '壬子日乙巳時貴但難為妻子性格剛強不受擊觸' },
  { hourGanZhi: '乙巳', dayZhi: '子', test: (_ps, mz) => mz === '戌', verdict: '戌年月纯煞有制行木金运官至三品', quote: '戌年月純煞有制行木金運官至三品' },
  { hourGanZhi: '乙巳', dayZhi: '寅', verdict: '孤高刑妻尅子：如为僧道富贵', quote: '壬寅日乙巳時孤髙刑妻尅子如為僧道富貴' },
  { hourGanZhi: '乙巳', dayZhi: '辰', seasons: ['春'], verdict: '春平（财旺身绝）', quote: '壬辰日乙巳時春平夏財秋穩實冬無助' },
  { hourGanZhi: '乙巳', dayZhi: '辰', seasons: ['夏'], verdict: '夏财（辰日）', quote: '壬辰日乙巳時春平夏財秋穩實冬無助' },
  { hourGanZhi: '乙巳', dayZhi: '辰', seasons: ['秋'], verdict: '秋稳实（辰日）', quote: '壬辰日乙巳時春平夏財秋穩實冬無助' },
  { hourGanZhi: '乙巳', dayZhi: '辰', seasons: ['冬'], verdict: '冬无助救主贫苦', quote: '冬無助救主貧苦' },
  { hourGanZhi: '乙巳', dayZhi: '午', test: (ps, mz) => ['辰', '戌'].includes(mz), verdict: '辰戌月贵', quote: '壬午日乙巳時辰戌月貴' },
  { hourGanZhi: '乙巳', dayZhi: '午', test: (_ps, mz) => mz === '亥', verdict: '亥月金运位至都帅', quote: '亥月金運位至都帥' },
  { hourGanZhi: '乙巳', dayZhi: '申', verdict: '身坐长生学堂：财帛进退名利驱驰', quote: '壬申日乙巳時身坐長生學堂財帛進退名利驅馳' },
  { hourGanZhi: '乙巳', dayZhi: '申', test: (ps, mz) => ['寅', '卯'].includes(mz), verdict: '木月行北运贵', quote: '木月行北運貴' },
  { hourGanZhi: '乙巳', dayZhi: '申', test: (ps, mz) => ['辰', '戌', '丑'].includes(mz), verdict: '辰戌丑俱吉', quote: '辰戌丑俱吉' },
  { hourGanZhi: '乙巳', dayZhi: '戌', test: (ps, mz) => mz === '寅' || ['寅'].some(z => ps.some(p => p.zhi === z)), verdict: '寅年月入日德格贵', quote: '壬戌日乙巳時寅年月入日德格貴' },
  { hourGanZhi: '乙巳', dayZhi: '戌', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未贵', quote: '辰戌丑未貴' },
  { hourGanZhi: '乙巳', dayZhi: '戌', seasons: ['秋'], verdict: '秋印俱吉', quote: '秋印夏財官俱吉春傷冬旺' },
  { hourGanZhi: '乙巳', dayZhi: '戌', seasons: ['夏'], verdict: '夏财官俱吉', quote: '秋印夏財官俱吉春傷冬旺' },
  { hourGanZhi: '乙巳', dayZhi: '戌', seasons: ['春'], verdict: '春伤（干透取贵）', quote: '秋印夏財官俱吉春傷冬旺' },
  { hourGanZhi: '乙巳', dayZhi: '戌', seasons: ['冬'], verdict: '冬旺看干透何如亦可取贵', quote: '冬旺看干透何如亦可取貴' },
  // ── 六壬日丙午时：禄马三奇·弃命就财 ──
  { hourGanZhi: '丙午', dayZhi: '*', verdict: '禄马三奇（壬以己为官丙丁为财，午上丁巳是禄马壬水受胎），有倚托通金水月气就财生旺主富贵，通火气亦贵', quote: '壬日丙午時祿馬三奇壬以己為官丙丁為財午上丁巳是祿馬壬水受胎有倚託' },
  { hourGanZhi: '丙午', dayZhi: '子', test: (ps, mz) => (zhiCount(ps, '子') >= 1 && zhiCount(ps, '午') >= 1) || (mz === '午' && zhiCount(ps, '子') >= 2), verdict: '年月子午字重水火既济极品', quote: '年月子午字重水火既濟極品' },
  { hourGanZhi: '丙午', dayZhi: '子', verdict: '公直撑持孤高而贵', quote: '壬子日丙午時公直撐持孤高而貴' },
  { hourGanZhi: '丙午', dayZhi: '寅', test: (ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月财星格但嫌身弱宜僧道吉', quote: '壬寅日丙午時寅午戌月財星格但嫌身弱宜僧道吉' },
  { hourGanZhi: '丙午', dayZhi: '寅', seasons: ['秋'], verdict: '秋生印绶', quote: '秋生印綬冬身旺行金火運金紫' },
  { hourGanZhi: '丙午', dayZhi: '寅', seasons: ['冬'], verdict: '冬身旺行金火运金紫', quote: '冬身旺行金火運金紫' },
  { hourGanZhi: '丙午', dayZhi: '辰', test: (ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月财旺大贵', quote: '壬辰日丙午時寅午戌月財旺大貴' },
  { hourGanZhi: '丙午', dayZhi: '午', seasons: ['冬'], verdict: '冬身旺吉', quote: '壬午日丙午時冬日身旺吉夏財多身弱' },
  { hourGanZhi: '丙午', dayZhi: '午', seasons: ['夏'], verdict: '夏财多身弱', quote: '夏財多身弱' },
  { hourGanZhi: '丙午', dayZhi: '午', test: (_ps, mz) => mz === '丑', verdict: '丑日近侍贵', quote: '丑日近侍貴' },
  { hourGanZhi: '丙午', dayZhi: '午', test: (ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午金土运独弱从强弃命就财高命', quote: '寅午金土運獨弱從強棄命就財髙命' },
  { hourGanZhi: '丙午', dayZhi: '申', test: (ps) => ps.some(p => p.gan === '庚') || ps.some(p => p.gan === '辛') || ['申', '酉', '亥', '子'].some(z => ps.some(p => p.zhi === z)), verdict: '通金水月气贵', quote: '壬申日丙午時通金水月氣貴' },
  { hourGanZhi: '丙午', dayZhi: '申', test: (ps) => !ps.some(p => ['庚', '辛'].includes(p.gan) || ['申', '酉', '亥', '子'].includes(p.zhi)), verdict: '不通弃命就财主富不然极贫下', quote: '不通棄命就財主富不然極貧下' },
  { hourGanZhi: '丙午', dayZhi: '戌', test: (_ps, mz) => mz === '寅', verdict: '寅月三合财局弃命相从富', quote: '壬戌日丙午時寅月三合財局棄命相從富' },
  { hourGanZhi: '丙午', dayZhi: '戌', seasons: ['秋'], verdict: '秋身有托贵', quote: '秋身有託貴冬亦吉' },
  { hourGanZhi: '丙午', dayZhi: '戌', seasons: ['冬'], verdict: '冬亦吉（秋身有托）', quote: '秋身有託貴冬亦吉' },
  // ── 六壬日丁未时：夫从妻化·丁壬化木 ──
  { hourGanZhi: '丁未', dayZhi: '*', verdict: '夫从妻化（壬合丁，未上同木局），贵；若月通木局有倚托者发财，不通但有资助因妻致富', quote: '壬日丁未時夫從妻化壬合丁未上同木局貴若月通木局有倚託者發財' },
  { hourGanZhi: '丁未', dayZhi: '子', test: (ps, mz) => ['亥', '卯', '未', '寅'].includes(mz) || ['亥', '卯', '未', '寅'].some(z => ps.some(p => p.zhi === z)), verdict: '月通木气贵', quote: '壬子日丁未時月通木氣貴' },
  { hourGanZhi: '丁未', dayZhi: '子', test: (ps, mz) => ['申', '酉'].includes(mz) || ['申', '酉'].some(z => ps.some(p => p.zhi === z)), verdict: '通金气富', quote: '壬子日丁未時月通木氣貴通金氣富' },
  { hourGanZhi: '丁未', dayZhi: '子', test: (ps, mz) => ['巳', '午'].includes(mz) || ['巳', '午'].some(z => ps.some(p => p.zhi === z)), verdict: '通火土气富贵两全不通', quote: '通火土氣富貴兩全不通' },
  { hourGanZhi: '丁未', dayZhi: '子', test: (ps, mz) => ['丙', '丁'].includes(mz) || ps.some(p => ['戊', '己'].includes(p.gan)), verdict: '行火土运亦吉', quote: '行火土運亦吉' },
  { hourGanZhi: '丁未', dayZhi: '寅', test: (ps, mz) => ['亥', '卯', '未', '寅'].includes(mz) || ['亥', '卯', '未', '寅'].some(z => ps.some(p => p.zhi === z)), verdict: '丁壬化木亥卯未寅月贵', quote: '壬寅日丁未時丁壬化木亥夘未寅月貴' },
  { hourGanZhi: '丁未', dayZhi: '辰', test: (_ps, mz) => mz === '辰', verdict: '辰月生壬骑龙背局贵显', quote: '壬辰日丁未時辰月生壬騎龍背局貴顯' },
  { hourGanZhi: '丁未', dayZhi: '辰', test: (_ps, mz) => mz === '寅', verdict: '寅月妻重子荣', quote: '寅月妻重子榮' },
  { hourGanZhi: '丁未', dayZhi: '辰', test: (ps) => ['亥', '卯', '未'].every(z => ps.some(p => p.zhi === z)) || (zhiCount(ps, '亥') + zhiCount(ps, '卯') + zhiCount(ps, '未') >= 3), verdict: '三合水局身旺无倚多贫尅妻', quote: '三合水局身旺無倚多貧尅妻' },
  { hourGanZhi: '丁未', dayZhi: '午', seasons: ['春'], verdict: '春平（夫从妻化）', quote: '壬午日丁未時春平夏富秋貴冬吉巳午年月' },
  { hourGanZhi: '丁未', dayZhi: '午', seasons: ['夏'], verdict: '夏富（午日）', quote: '壬午日丁未時春平夏富秋貴冬吉巳午年月' },
  { hourGanZhi: '丁未', dayZhi: '午', seasons: ['秋'], verdict: '秋贵（午日）', quote: '壬午日丁未時春平夏富秋貴冬吉巳午年月' },
  { hourGanZhi: '丁未', dayZhi: '午', seasons: ['冬'], verdict: '冬吉（午日）', quote: '壬午日丁未時春平夏富秋貴冬吉巳午年月' },
  { hourGanZhi: '丁未', dayZhi: '午', test: (ps, mz) => ['巳', '午'].includes(mz), verdict: '巳午年月位至王侯', quote: '巳午年月位至王侯' },
  { hourGanZhi: '丁未', dayZhi: '午', test: (_ps, mz) => mz === '未', verdict: '未月东运贵', quote: '未月東運貴' },
  { hourGanZhi: '丁未', dayZhi: '午', test: (_ps, mz) => mz === '子', verdict: '子月正印三奇俱藏贵当极品', quote: '子月正印三奇俱藏貴當極品' },
  { hourGanZhi: '丁未', dayZhi: '申', verdict: '大富（丁未时申日）', quote: '壬申日丁未時大富己午年月或透戊巳富貴雙全' },
  { hourGanZhi: '丁未', dayZhi: '申', test: (ps, mz) => ['己', '午'].includes(mz) || ps.some(p => ['戊', '己'].includes(p.gan) && ['午', '巳'].includes(p.zhi)), verdict: '己午年月或透戊巳富贵双全', quote: '己午年月或透戊巳富貴雙全' },
  { hourGanZhi: '丁未', dayZhi: '戌', verdict: '日德封妻荫子中年又损妻子', quote: '壬戌日丁未時日德封妻蔭子中年又損妻子' },
  { hourGanZhi: '丁未', dayZhi: '戌', test: (ps, mz) => ['亥', '子', '申', '酉'].includes(mz) || ['亥', '子', '申', '酉'].some(z => ps.some(p => p.zhi === z)), verdict: '亥子申酉月贵', quote: '亥子申酉月貴' },
  { hourGanZhi: '丁未', dayZhi: '戌', test: (ps, mz) => ['巳', '午'].includes(mz), verdict: '巳午不贵即富', quote: '巳午不貴即富' },
  { hourGanZhi: '丁未', dayZhi: '戌', test: (_ps, mz) => mz === '辰', verdict: '辰月夭（月德贵）', quote: '辰月夭月德貴' },
  // ── 六壬日戊申时：水土混浊·长生鬼伤 ──
  { hourGanZhi: '戊申', dayZhi: '*', verdict: '水土混浊（壬以戊为鬼庚为印，申上庚金健旺壬水长生戊土偏官身鬼俱强），为人勇暴；通旺月行身旺运有甲木制伏者贵，不通聪明不贵再行鬼旺运难为显达', quote: '壬日戊申時水土混濁壬以戊為鬼庚為印申上庚金健旺壬水長生戊土偏官身鬼俱強' },
  { hourGanZhi: '戊申', dayZhi: '子', test: (ps) => zhiCount(ps, '子') >= 1, verdict: '羊刃带煞贵人提携', quote: '壬子日戊申時羊刃帶煞貴人提攜' },
  { hourGanZhi: '戊申', dayZhi: '子', test: (ps, mz) => ['巳', '午'].includes(mz), verdict: '巳午年月近侍有权', quote: '巳午年月近侍有權' },
  { hourGanZhi: '戊申', dayZhi: '寅', test: (ps) => zhiCount(ps, '寅') >= 1 && zhiCount(ps, '申') >= 1, verdict: '时日相冲身孤为僧道吉', quote: '壬寅日戊申時時日相沖身孤為僧道吉' },
  { hourGanZhi: '戊申', dayZhi: '寅', test: (ps, mz) => ['寅', '午', '戌'].includes(mz) || zhiCount(ps, '辰') >= 2, verdict: '如寅午戌或纯辰年月亦贵', quote: '如寅午戌或純辰年月亦貴' },
  { hourGanZhi: '戊申', dayZhi: '辰', test: (_ps, mz) => mz === '戌', verdict: '戌月生早登科甲官至方面', quote: '壬辰日戊申時戌月生早登科甲官至方面' },
  { hourGanZhi: '戊申', dayZhi: '辰', test: (ps, mz) => ['寅', '卯', '丑', '申', '子', '午'].includes(mz) || ['寅', '卯', '丑', '申', '子', '午'].some(z => ps.some(p => p.zhi === z)), verdict: '寅卯丑申子午等年月极贵武职一品', quote: '寅夘丑申子午等年月極貴武職一品' },
  { hourGanZhi: '戊申', dayZhi: '午', verdict: '偏官偏印', quote: '壬午日戊申時偏官偏印' },
  { hourGanZhi: '戊申', dayZhi: '午', test: (ps, mz) => ['亥', '卯', '未', '寅'].includes(mz) || ['亥', '卯', '未', '寅'].some(z => ps.some(p => p.zhi === z)), verdict: '亥卯未寅月威权', quote: '亥夘未寅月威權' },
  { hourGanZhi: '戊申', dayZhi: '午', test: (ps, mz) => ['子', '丑'].includes(mz), verdict: '子丑月木火运翰林清贵', quote: '子丑月木火運翰林淸貴' },
  { hourGanZhi: '戊申', dayZhi: '午', test: (_ps, mz) => mz === '戌', verdict: '戌月行东南运高品', quote: '戌月行東南運髙品' },
  { hourGanZhi: '戊申', dayZhi: '申', test: (ps, mz) => ['亥', '卯', '未'].includes(mz) || ['亥', '卯', '未'].some(z => ps.some(p => p.zhi === z)), verdict: '壬水长生居申煞旺身强：更生亥卯未月偏官有制吉', quote: '壬申日戊申時壬水長生居申煞旺身強更生亥夘未月偏官有制吉' },
  { hourGanZhi: '戊申', dayZhi: '戌', verdict: '破滞多蹇', quote: '壬戌日戊申時破滯多蹇' },
  { hourGanZhi: '戊申', dayZhi: '戌', test: (ps) => zhiCount(ps, '酉') >= 2, verdict: '纯酉巨富', quote: '壬戌日戊申時破滯多蹇純酉巨富' },
  { hourGanZhi: '戊申', dayZhi: '戌', test: (ps) => !ps.some(p => p.gan === '甲'), verdict: '不通身旺月行煞旺乡不吉（有甲制亦可）', quote: '若不通身旺月行煞旺鄕不吉有甲制亦可' },
  { hourGanZhi: '戊申', dayZhi: '戌', test: (ps) => zhiCount(ps, '戊') >= 0 && ps.filter(p => ['戊', '己'].includes(p.gan)).length >= 2, verdict: '戊巳土重主瞎疾', quote: '戊巳土重主瞎疾' },
  // ── 六壬日己酉时：败处逢生·明官暗印 ──
  { hourGanZhi: '己酉', dayZhi: '*', verdict: '败处逢生（壬水酉上沐浴辛为生气印绶，酉上辛金旺用己为官，酉上有明巳），通月气有倚托行财官运贵反是平常；犯桃花坐命风流人物恋花贪酒', quote: '壬日己酉時敗處逢生壬水酉土沐浴辛為生氣印綬酉上辛金旺用己為官' },
  { hourGanZhi: '己酉', dayZhi: '子', seasons: ['春'], verdict: '春平（己酉时）', quote: '壬子日己酉時春平夏吉秋常冬旺如夘月生' },
  { hourGanZhi: '己酉', dayZhi: '子', seasons: ['夏'], verdict: '夏吉（己酉时）', quote: '壬子日己酉時春平夏吉秋常冬旺如夘月生' },
  { hourGanZhi: '己酉', dayZhi: '子', seasons: ['秋'], verdict: '秋常（己酉时）', quote: '壬子日己酉時春平夏吉秋常冬旺如夘月生' },
  { hourGanZhi: '己酉', dayZhi: '子', seasons: ['冬'], verdict: '冬旺（己酉时）', quote: '壬子日己酉時春平夏吉秋常冬旺如夘月生' },
  { hourGanZhi: '己酉', dayZhi: '子', test: (_ps, mz) => mz === '卯', verdict: '卯月生好花酒', quote: '如夘月生好花酒' },
  { hourGanZhi: '己酉', dayZhi: '寅', verdict: '大富贵喜通水气行官运贵', quote: '壬寅日己酉時大富貴喜通水氣行官運貴' },
  { hourGanZhi: '己酉', dayZhi: '寅', test: (ps, mz) => ['卯'].includes(mz) || ps.some(p => p.zhi === '卯'), verdict: '好花酒风流人物', quote: '但好花酒風流人物' },
  { hourGanZhi: '己酉', dayZhi: '辰', test: (_ps, mz) => mz === '辰', verdict: '辰月同日壬骑龙背大贵', quote: '壬辰日己酉時髙月同日壬騎龍背大貴' },
  { hourGanZhi: '己酉', dayZhi: '辰', test: (_ps, mz) => mz === '巳', verdict: '巳月行东北运贵', quote: '巳月行東北運貴' },
  { hourGanZhi: '己酉', dayZhi: '午', verdict: '禄马同乡先难后易', quote: '壬午日己酉時祿馬同鄕先難後易' },
  { hourGanZhi: '己酉', dayZhi: '午', test: (ps, mz) => ['丑', '寅'].includes(mz), verdict: '丑寅月行金水运武职二品', quote: '丑寅月行金水運武職二品' },
  { hourGanZhi: '己酉', dayZhi: '申', verdict: '官印临门局中无冲破禄马双全不贵即富', quote: '壬申日己酉時官印臨門局中無沖破祿馬雙全不貴即富' },
  { hourGanZhi: '己酉', dayZhi: '申', test: (_ps, mz) => mz === '戌', verdict: '戌月生东南方运腰金衣紫', quote: '戌月生東南方運腰金衣紫' },
  { hourGanZhi: '己酉', dayZhi: '戌', test: (ps, mz) => ['亥', '寅', '子'].includes(mz) || ['亥', '寅', '子'].some(z => ps.some(p => p.zhi === z)), verdict: '亥寅子月行财官运贵显非常', quote: '壬戌日己酉時亥寅子月行財官運貴顯非常' },
  { hourGanZhi: '己酉', dayZhi: '戌', test: (ps) => zhiCount(ps, '亥') >= 2, verdict: '纯亥文贵', quote: '壬戌日己酉時亥寅子月行財官運貴顯非常純亥文貴' },
  // ── 六壬日庚戌时：枭临财库 ──
  { hourGanZhi: '庚戌', dayZhi: '*', verdict: '枭临财库（壬以丙丁为财库于戌，庚为倒食戊偏官），通火木月气有倚托者贵，不通财帛聚散', quote: '壬日庚戌時梟臨財庫壬以丙丁為財庫於戌庚為倒食戊偏官' },
  { hourGanZhi: '庚戌', dayZhi: '子', verdict: '名利进退', quote: '壬子日庚戌時名利進退' },
  { hourGanZhi: '庚戌', dayZhi: '子', test: (ps, mz) => ['庚', '辛'].includes(mz) || ps.some(p => ['庚', '辛'].includes(p.gan)), verdict: '庚辛年月贵', quote: '庚辛年月貴' },
  { hourGanZhi: '庚戌', dayZhi: '子', test: (ps, mz) => ['辰', '丑'].includes(mz), verdict: '辰丑刑冲', quote: '壬子日庚戌時名利進退庚辛年月貴辰丑刑沖' },
  { hourGanZhi: '庚戌', dayZhi: '子', test: (_ps, mz) => mz === '酉', verdict: '酉月破害财库得用', quote: '酉月破害財庫得用' },
  { hourGanZhi: '庚戌', dayZhi: '子', test: (ps, mz) => ['己', '午'].includes(mz) || ['巳', '午'].some(z => ps.some(p => p.zhi === z)), verdict: '己午财官旺俱吉', quote: '己午財官旺俱吉' },
  { hourGanZhi: '庚戌', dayZhi: '寅', verdict: '刑妻尅子', quote: '壬寅日庚戌時刑妻尅子' },
  { hourGanZhi: '庚戌', dayZhi: '寅', seasons: ['春'], verdict: '春平（庚戌时）', quote: '壬寅日庚戌時刑妻尅子若春生平夏冬吉' },
  { hourGanZhi: '庚戌', dayZhi: '寅', seasons: ['夏'], verdict: '平（夏）', quote: '壬寅日庚戌時刑妻尅子若春生平夏冬吉' },
  { hourGanZhi: '庚戌', dayZhi: '寅', seasons: ['冬'], verdict: '冬吉（庚戌时）', quote: '壬寅日庚戌時刑妻尅子若春生平夏冬吉辰丑未月貴' },
  { hourGanZhi: '庚戌', dayZhi: '寅', test: (ps, mz) => ['辰', '丑', '未'].includes(mz), verdict: '辰丑未月贵', quote: '辰丑未月貴' },
  { hourGanZhi: '庚戌', dayZhi: '辰', seasons: ['夏'], verdict: '夏月不富则贵', quote: '壬辰日庚戌時夏月不富則貴春平秋穩' },
  { hourGanZhi: '庚戌', dayZhi: '辰', seasons: ['春'], verdict: '春平（庚戌时）', quote: '壬辰日庚戌時夏月不富則貴春平秋穩' },
  { hourGanZhi: '庚戌', dayZhi: '辰', seasons: ['秋'], verdict: '秋稳（庚戌时）', quote: '壬辰日庚戌時夏月不富則貴春平秋穩' },
  { hourGanZhi: '庚戌', dayZhi: '辰', seasons: ['冬'], verdict: '冬辛勤劳苦或为僧道有财破刑', quote: '冬辛勤勞苦或為僧道有財破刑' },
  { hourGanZhi: '庚戌', dayZhi: '午', verdict: '禄马同乡壬自坐禄：有庚辛制甲乙为贵', quote: '壬午日庚戌時祿馬同鄕壬自坐祿有庚辛制甲乙為貴' },
  { hourGanZhi: '庚戌', dayZhi: '午', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未年月吉', quote: '辰戌丑未年月吉' },
  { hourGanZhi: '庚戌', dayZhi: '午', test: (_ps, mz) => mz === '申', verdict: '申月学堂文贵大显', quote: '申月學堂文貴大顯' },
  { hourGanZhi: '庚戌', dayZhi: '申', test: (ps, mz) => ['巳', '午', '寅', '卯'].includes(mz) || ['巳', '午', '寅', '卯'].some(z => ps.some(p => p.zhi === z)), verdict: '通火木月气富贵不通', quote: '壬申日庚戌時通火木月氣富貴不通' },
  { hourGanZhi: '庚戌', dayZhi: '申', test: (ps, mz) => ['丑', '戌'].includes(mz), verdict: '通运亦好丑戌年月大贵', quote: '通運亦好丑戌年月大貴' },
  { hourGanZhi: '庚戌', dayZhi: '戌', test: (ps) => zhiCount(ps, '戌') >= 2, verdict: '纯戌贵（庚戌时）', quote: '壬戌日庚戌時不利妻主被妻妾害反覆成敗純戌貴' },
  { hourGanZhi: '庚戌', dayZhi: '戌', verdict: '不利妻主被妻妾害反覆成败', quote: '壬戌日庚戌時不利妻主被妻妾害反覆成敗' },
  { hourGanZhi: '庚戌', dayZhi: '戌', test: (ps, mz) => ['寅', '丑'].includes(mz), verdict: '寅丑武职', quote: '壬戌日庚戌時不利妻主被妻妾害反覆成敗純戌貴寅丑武職' },
  { hourGanZhi: '庚戌', dayZhi: '戌', test: (_ps, mz) => mz === '申', verdict: '申月长生学堂修文多贵', quote: '申月長生學堂修文多貴' },
  // ── 六壬日辛亥时：日禄居时·印禄相随 ──
  { hourGanZhi: '辛亥', dayZhi: '*', verdict: '日禄居时无尅破有倚托：柱中不见财官富贵显达行东运大贵，若通气减福南方运不贵巨富', quote: '壬日辛亥時日祿居時無尅破有倚託柱中不見財官富貴顯達行東運大貴' },
  { hourGanZhi: '辛亥', dayZhi: '子', verdict: '主父母不得善终后发不富', quote: '壬子日辛亥時主父母不得善終後發不富' },
  { hourGanZhi: '辛亥', dayZhi: '子', test: (ps, mz) => ['亥', '卯'].includes(mz) || ['亥', '卯'].some(z => ps.some(p => p.zhi === z)), verdict: '亥卯年月文章进身大贵', quote: '亥夘年月文章進身大貴' },
  { hourGanZhi: '辛亥', dayZhi: '寅', verdict: '艰难中发', quote: '壬寅日辛亥時艱難中發' },
  { hourGanZhi: '辛亥', dayZhi: '寅', test: (_ps, mz) => mz === '未', verdict: '未月杂气财官敦厚中年贵五十后终', quote: '未月雜氣財官敦厚中年貴五十後終' },
  { hourGanZhi: '辛亥', dayZhi: '寅', test: (_ps, mz) => mz === '亥', verdict: '亥月东南运方面', quote: '亥月東南運方面' },
  { hourGanZhi: '辛亥', dayZhi: '辰', verdict: '秀贵恶死', quote: '壬辰日辛亥時秀貴惡死' },
  { hourGanZhi: '辛亥', dayZhi: '辰', test: (ps, mz) => mz === '午' && !ps.some(p => p.gan === '己'), verdict: '午月干头无己土青云得路', quote: '午月干頭無己土青雲得路' },
  { hourGanZhi: '辛亥', dayZhi: '辰', test: (ps) => ps.some(p => p.gan === '甲'), verdict: '有甲合为去官留煞三四品贵', quote: '若有甲合為去官畱煞三四品貴' },
  { hourGanZhi: '辛亥', dayZhi: '辰', test: (_ps, mz) => mz === '酉', verdict: '酉月亦贵', quote: '壬辰日辛亥時秀貴惡死午月干頭無己土青雲得路酉月亦貴' },
  { hourGanZhi: '辛亥', dayZhi: '午', test: (_ps, mz) => mz === '丑', verdict: '丑月风宪', quote: '壬午日辛亥時平丑月風憲' },
  { hourGanZhi: '辛亥', dayZhi: '午', verdict: '平（辛亥时午日）', quote: '壬午日辛亥時平' },
  { hourGanZhi: '辛亥', dayZhi: '午', test: (_ps, mz) => mz === '寅', verdict: '寅月禄马同乡行金水运方面', quote: '寅月祿馬同鄕行金水運方面' },
  { hourGanZhi: '辛亥', dayZhi: '午', test: (_ps, mz) => mz === '戌', verdict: '戌月东北运四五品', quote: '戌月東北運四五品' },
  { hourGanZhi: '辛亥', dayZhi: '午', test: (ps, mz) => ['丑', '午'].includes(mz) || ['丑', '午'].some(z => ps.some(p => p.zhi === z)), verdict: '丑午僧道官命', quote: '丑午僧道官命' },
  { hourGanZhi: '辛亥', dayZhi: '申', verdict: '贵：辰戌丑未杂气财官吉', quote: '壬申日辛亥時貴辰戌丑未雜氣財官吉' },
  { hourGanZhi: '辛亥', dayZhi: '申', test: (ps) => !ps.some(p => p.gan === '己'), verdict: '年月干无己土入日禄格', quote: '年月干無己土入日祿格' },
  { hourGanZhi: '辛亥', dayZhi: '申', test: (ps, mz) => ['酉', '申', '卯'].includes(mz) || ['申', '卯'].some(z => ps.some(p => p.zhi === z)), verdict: '酉月申卯年行东北运显贵', quote: '酉月申夘年行東北運顯貴' },
  { hourGanZhi: '辛亥', dayZhi: '戌', seasons: ['春', '夏'], verdict: '少年富贵', quote: '壬戌日辛亥時少年富貴' },
  { hourGanZhi: '辛亥', dayZhi: '戌', test: (ps, mz) => ['亥', '申', '巳', '戌'].includes(mz) || ['亥', '申', '巳', '戌'].some(z => ps.some(p => p.zhi === z)), verdict: '亥申巳戌年月一二品贵', quote: '亥申巳戌年月一二品貴' },
  { hourGanZhi: '辛亥', dayZhi: '戌', test: (ps) => zhiCount(ps, '戌') >= 2, verdict: '纯戌水火运金紫', quote: '純戌水火運金紫' },
];


// B1819 通用辛日判定：与庚日同语义（时柱匹配→日柱细断语序首条命中/
// 无条件兜底→回落段总纲），参数化规则表。
// ===================================================================

const XIN_DAY_ZHIS = ['丑', '卯', '巳', '未', '酉', '亥']; // 六辛日柱：辛丑/辛卯/辛巳/辛未/辛酉/辛亥

/** 判定辛日十二时断：dayGan==='辛' 且日支属六辛日柱（子丑卯巳未酉亥中的原文六支：丑卯巳未酉亥不入表→null） */
export function assessXinRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '辛' || !XIN_DAY_ZHIS.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = XIN_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length) return null;
  // 排除月支主气（同四季用神口径）
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: '' } : p));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}

// ===================================================================

// ===================================================================
// B1823 六癸日十二时断（卷八 L4776~L5054）
// 语料：三命通会卷八 六癸日子时断~亥时断，12 段总纲 + 六癸日柱（丑卯巳未酉亥）细断。
// 时柱五鼠遁（戊癸起壬子）：壬子/癸丑/甲寅/乙卯/丙辰/丁巳/戊午/己未/庚申/辛酉/壬戌/癸亥。
// ===================================================================
export const GUI_RI_SHIDUAN_RULES: RishiduanRule[] = [
  // ── 壬子时（日禄归时）总纲 L4779
  { hourGanZhi: '壬子', dayZhi: '*', verdict: '日禄归时柱无戊巳午未字刑冲破害有倚托者文章秀丽官职显达', quote: '癸日壬子時日祿歸時癸水子上建祿若年月干支無戊巳午未字刑冲破害三元有倚託通月氣者文章秀麗官職顯達' },
  { hourGanZhi: '壬子', dayZhi: '丑', verdict: '午寅乙丑己丑年月文职四五品通身旺木气月显贵', quote: '癸丑日壬子時午寅乙丑己丑年月文職四五品通身旺木氣月無戊巳午巳字顯貴' },
  { hourGanZhi: '壬子', dayZhi: '卯', verdict: '时日相刑伤妻尅子近贵无己土威权', quote: '癸夘日壬子時時日相刑傷妻尅子近貴無己土威權' },
  { hourGanZhi: '壬子', dayZhi: '卯', test: (ps) => ps.some(p => p.gan === '己') && zhiCount(ps, '亥') >= 1, verdict: '亥己俱全进士乌府', quote: '若亥己俱全進士烏府' },
  { hourGanZhi: '壬子', dayZhi: '巳', seasons: ['春', '夏'], verdict: '春夏发财福', quote: '癸巳日壬子時春夏發財福' },
  { hourGanZhi: '壬子', dayZhi: '巳', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月不贵终富', quote: '辰戌丑未不貴終富' },
  { hourGanZhi: '壬子', dayZhi: '未', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉月贵', quote: '癸未日壬子時申酉月貴' },
  { hourGanZhi: '壬子', dayZhi: '未', test: (_ps, mz) => ['戌', '亥'].includes(mz), verdict: '戌亥月大富贵', quote: '戌亥大富貴' },
  { hourGanZhi: '壬子', dayZhi: '未', verdict: '寅卯月孤辰巳防', quote: '癸未日壬子時寅夘孤辰巳防' },
  { hourGanZhi: '壬子', dayZhi: '酉', verdict: '行藏进退少子难为妻家', quote: '癸酉日壬子時行藏進退少子難為妻家' },
  { hourGanZhi: '壬子', dayZhi: '亥', test: (_ps, mz) => mz === '亥', verdict: '亥月生飞天禄马登科甲第大贵', quote: '癸亥日壬子時貴亥月生飛天祿馬登科甲第大貴' },
  { hourGanZhi: '壬子', dayZhi: '亥', verdict: '癸禄居子壬禄居亥日时互换贵', quote: '又癸祿居子壬祿居亥日時互換' },
  // ── 癸丑时（支得隐鬼）总纲 L4802
  { hourGanZhi: '癸丑', dayZhi: '*', verdict: '支得隐鬼己为偏官丑中暗巳得位刑合出巳中丙戌为财官干头无戊己字大贵', quote: '癸日癸丑時支得隱鬼癸以己為偏官丑中有暗巳得位…刑合出巳中丙戌為財官須干頭無戊己字大貴' },
  { hourGanZhi: '癸丑', dayZhi: '丑', test: (_ps, mz) => mz === '午', verdict: '午月平常（癸丑日癸亥时）', quote: '癸丑日癸亥時作拱祿格己酉丑生福德秀氣午月平常' },
  { hourGanZhi: '癸丑', dayZhi: '丑', test: (ps, mz) => ['丑', '寅', '申', '子', '酉'].includes(mz) || zhiCount(ps, '丑') >= 2, verdict: '丑寅申子酉三合年月主妻贤子孝荣贵特达', quote: '癸丑日癸丑時丑遙巳中丙戌為財官若生丑寅申子酉三合年月主妻賢子孝榮貴特達' },
  { hourGanZhi: '癸丑', dayZhi: '卯', verdict: '日贵格身孤尅主贵', quote: '癸夘日癸丑時日貴格身孤尅主貴' },
  { hourGanZhi: '癸丑', dayZhi: '卯', test: (ps, mz) => ['丑', '寅', '辰'].includes(mz) && !ps.some(p => ['戊', '巳', '己'].includes(p.gan)) && mz !== '卯', verdict: '丑寅辰年月干支无戊巳己字极品', quote: '丑寅辰年月干支無戊巳己午夘字極品' },
  { hourGanZhi: '癸丑', dayZhi: '巳', verdict: '福德秀气格学问聪明英才特达贵', quote: '癸巳日癸丑時福德秀氣格學問聰明英才特達貴' },
  { hourGanZhi: '癸丑', dayZhi: '巳', test: (ps) => zhiCount(ps, '丑') >= 2 || zhiCount(ps, '巳') >= 1, verdict: '纯丑巳年月大贵', quote: '若純丑巳年月大貴' },
  { hourGanZhi: '癸丑', dayZhi: '未', test: (ps, mz) => ['子', '丑', '寅'].includes(mz), verdict: '子丑寅年月贵中年富', quote: '癸未日癸丑時子丑寅年月貴中年富' },
  { hourGanZhi: '癸丑', dayZhi: '未', test: (_ps, mz) => mz === '卯', verdict: '卯月行金水运极品', quote: '夘月行金水運極品' },
  { hourGanZhi: '癸丑', dayZhi: '未', test: (ps) => zhiCount(ps, '辰') >= 1 && zhiCount(ps, '戌') >= 1, verdict: '辰戌四库全大贵', quote: '辰戌四庫全大貴' },
  { hourGanZhi: '癸丑', dayZhi: '酉', verdict: '福德秀气格学问渊源行藏进退难为妻家', quote: '癸酉日癸丑時福德秀氣格學問淵源行藏進退難為妻家' },
  { hourGanZhi: '癸丑', dayZhi: '亥', verdict: '拱禄格怕冲破填实柱无子己午未字大贵', quote: '癸亥日癸丑時拱祿格怕冲破填實柱無子己午未字大貴' },
  { hourGanZhi: '癸丑', dayZhi: '亥', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月南方运六七品', quote: '寅午戌月南方運六七品' },
  // ── 甲寅时（刑合财官）总纲 L4828
  { hourGanZhi: '甲寅', dayZhi: '*', verdict: '刑合财官寅刑出巳中丙戊为财官柱无官煞及刑冲破害损格贵', quote: '癸日甲寅時刑合財官癸以丙為財戊為官寅刑出巳中丙戊為財官若柱無官煞及刑冲破害損格貴' },
  { hourGanZhi: '甲寅', dayZhi: '丑', verdict: '本贵丑中辛金减其分数纯水年月官至一品', quote: '癸丑日甲寅時本貴丑中有辛金減其分數純水年月官至一品' },
  { hourGanZhi: '甲寅', dayZhi: '丑', test: (_ps, mz) => ['申', '酉', '戌'].includes(mz), verdict: '秋生印绶亦贵', quote: '秋生印綬亦貴' },
  { hourGanZhi: '甲寅', dayZhi: '卯', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯木月至贵', quote: '癸夘日甲寅時亥夘木月至貴' },
  { hourGanZhi: '甲寅', dayZhi: '卯', test: (ps, mz) => ['寅', '卯'].includes(mz) || zhiCount(ps, '寅') >= 1, verdict: '寅卯年月刑合格侯伯', quote: '寅夘年月刑合格侯伯' },
  { hourGanZhi: '甲寅', dayZhi: '巳', verdict: '平通身旺月大贵', quote: '癸巳日甲寅時平通身旺月大貴' },
  { hourGanZhi: '甲寅', dayZhi: '未', verdict: '主秀实中年贵显', quote: '癸未日甲寅時主秀實中年貴顯' },
  { hourGanZhi: '甲寅', dayZhi: '未', test: (ps) => ps.some(p => (p.gan === '己' && p.zhi === '未') || (p.gan === '己' && p.zhi === '巳')), verdict: '己未己巳年月武贵', quote: '若生己未己巳年月武貴' },
  { hourGanZhi: '甲寅', dayZhi: '酉', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '金神格寅午戌月结火局贵显官至二三品', quote: '癸酉日甲寅時金神格寅午戌月結火局貴顯特達官至二三品' },
  { hourGanZhi: '甲寅', dayZhi: '酉', test: (ps) => zhiCount(ps, '丑') >= 1, verdict: '忌丑年不贵', quote: '忌丑年不貴' },
  { hourGanZhi: '甲寅', dayZhi: '亥', test: (_ps, mz) => ['子', '丑', '未', '申'].includes(mz), verdict: '子丑未申月进士运行金水风宪', quote: '癸亥日甲寅時子丑未申月進士運行金水風憲' },
  { hourGanZhi: '甲寅', dayZhi: '亥', test: (ps, mz) => ['卯', '戌'].includes(mz) || zhiCount(ps, '卯') >= 1 || zhiCount(ps, '戌') >= 1, verdict: '卯戌年月地支六合贵', quote: '夘戌年月地支六合貴' },
  // ── 乙卯时（食神干旺）总纲 L4854
  { hourGanZhi: '乙卯', dayZhi: '*', verdict: '食神干旺卯上癸水长生乙坐禄柱无巳破辛夺午酉刑冲通月气主聪明有寿居官食禄', quote: '癸日乙夘時食神干旺癸以乙為學堂食神夘上癸水長生乙坐祿柱中無巳破辛奪午酉刑冲通月氣有倚託主聰明有壽居官食祿' },
  { hourGanZhi: '乙卯', dayZhi: '丑', test: (_ps, mz) => ['辰', '丑'].includes(mz), verdict: '辰丑月高贵', quote: '癸丑日乙夘時辰丑月髙貴' },
  { hourGanZhi: '乙卯', dayZhi: '卯', verdict: '艰难生', quote: '癸夘日乙夘時艱難生' },
  { hourGanZhi: '乙卯', dayZhi: '卯', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯月伤官格难言富贵', quote: '生寅夘月傷官格難言富貴' },
  { hourGanZhi: '乙卯', dayZhi: '卯', test: (ps, mz) => ['未', '戌'].includes(mz) || zhiCount(ps, '未') >= 1 || zhiCount(ps, '戌') >= 1, verdict: '未戌年月技艺近贵', quote: '未戌年月技藝近貴' },
  { hourGanZhi: '乙卯', dayZhi: '巳', verdict: '财官双美', quote: '癸巳日乙夘時財官雙美' },
  { hourGanZhi: '乙卯', dayZhi: '巳', seasons: ['春'], verdict: '春伤官', quote: '癸巳日乙夘時春傷官夏財旺秋印穩冬平常' },
  { hourGanZhi: '乙卯', dayZhi: '巳', seasons: ['夏'], verdict: '夏财旺', quote: '癸巳日乙夘時春傷官夏財旺秋印穩冬平常' },
  { hourGanZhi: '乙卯', dayZhi: '巳', seasons: ['秋'], verdict: '秋印稳', quote: '癸巳日乙夘時春傷官夏財旺秋印穩冬平常' },
  { hourGanZhi: '乙卯', dayZhi: '巳', seasons: ['冬'], verdict: '冬平常', quote: '癸巳日乙夘時春傷官夏財旺秋印穩冬平常' },
  { hourGanZhi: '乙卯', dayZhi: '未', test: (_ps, mz) => ['寅', '亥', '卯', '未'].includes(mz), verdict: '寅亥卯未月伤官伤尽刚断平常', quote: '癸未日乙夘時寅亥夘未月傷官傷盡剛斷平常' },
  { hourGanZhi: '乙卯', dayZhi: '未', test: (_ps, mz) => ['辰', '戌', '申', '子'].includes(mz), verdict: '辰戌申子月贵', quote: '辰戌申子月貴' },
  { hourGanZhi: '乙卯', dayZhi: '酉', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '申子辰月贵', quote: '癸酉日乙夘時申子辰月貴' },
  { hourGanZhi: '乙卯', dayZhi: '酉', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月平', quote: '寅午戌中亥夘未平' },
  { hourGanZhi: '乙卯', dayZhi: '酉', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未月平', quote: '寅午戌中亥夘未平' },
  { hourGanZhi: '乙卯', dayZhi: '酉', test: (_ps, mz) => ['己', '酉', '丑'].includes(mz), verdict: '己酉丑月富', quote: '癸酉日乙夘時申子辰月貴寅午戌中亥夘未平己酉丑富' },
  { hourGanZhi: '乙卯', dayZhi: '亥', test: (_ps, mz) => ['辰', '巳'].includes(mz), verdict: '辰巳月风宪', quote: '癸亥日乙夘時辰巳月風憲' },
  // ── 丙辰时（身坐官库）总纲 L4877
  { hourGanZhi: '丙辰', dayZhi: '*', verdict: '身坐官库辰上土墓为官库柱无甲破官损库主贵', quote: '癸日丙辰時身坐官庫癸用戊巳為官辰上土墓為官庫見丙為財辰為水局丙火無氣癸水合局柱無甲破官損庫主貴' },
  { hourGanZhi: '丙辰', dayZhi: '丑', verdict: '平（丑日丙辰时）', quote: '癸丑日丙辰時平' },
  { hourGanZhi: '丙辰', dayZhi: '丑', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月财官有气贵', quote: '辰戌丑未月' },
  { hourGanZhi: '丙辰', dayZhi: '卯', verdict: '孤独难为椿萱有财帛贵人钦敬', quote: '癸夘日丙辰時孤獨難為椿萱有財帛貴人欽敬' },
  { hourGanZhi: '丙辰', dayZhi: '卯', test: (ps, mz) => ['卯', '亥'].includes(mz) || zhiCount(ps, '卯') >= 1 || zhiCount(ps, '亥') >= 1, verdict: '卯亥年月日贵格', quote: '夘亥年月日貴格' },
  { hourGanZhi: '丙辰', dayZhi: '巳', test: (_ps, mz) => mz === '子', verdict: '子月生南方山明水秀地方高贵', quote: '癸巳日丙辰時子月生南方山明水秀地方髙貴' },
  { hourGanZhi: '丙辰', dayZhi: '巳', test: (ps, mz) => zhiCount(ps, '子') >= 1 || zhiCount(ps, '未') >= 1, verdict: '子未年月富厚', quote: '子未年月富厚' },
  { hourGanZhi: '丙辰', dayZhi: '未', test: (_ps, mz) => ['寅', '卯', '未'].includes(mz), verdict: '寅卯未月平常', quote: '癸未日丙辰時髙寅夘未月平常' },
  { hourGanZhi: '丙辰', dayZhi: '未', test: (_ps, mz) => ['辰', '戌', '丑'].includes(mz), verdict: '辰戌丑月吉', quote: '辰戌丑月吉' },
  { hourGanZhi: '丙辰', dayZhi: '未', test: (_ps, mz) => mz === '巳', verdict: '巳月财官俱旺贵', quote: '巳月財官俱旺貴' },
  { hourGanZhi: '丙辰', dayZhi: '酉', verdict: '孤贵（酉日丙辰时）', quote: '癸酉日丙辰時孤貴' },
  { hourGanZhi: '丙辰', dayZhi: '酉', test: (_ps, mz) => ['己', '酉', '丑'].includes(mz), verdict: '己酉丑月贵', quote: '癸酉日丙辰時孤貴己酉丑月貴' },
  { hourGanZhi: '丙辰', dayZhi: '酉', test: (_ps, mz) => mz === '戌', verdict: '戌月大贵', quote: '癸酉日丙辰時孤貴戌月大貴' },
  { hourGanZhi: '丙辰', dayZhi: '亥', test: (ps) => !ps.some(p => p.gan === '甲'), verdict: '柱无甲木破损官库贵运南', quote: '癸亥日丙辰時柱無甲木破損官庫貴運南' },
  // ── 丁巳时（贵人禄马同乡）总纲 L4903
  { hourGanZhi: '丁巳', dayZhi: '*', verdict: '癸合财官巳上庚金长生丙戊建禄贵人禄马同乡有倚托通水气月贵时逢三奇发于晚年', quote: '癸日丁巳時癸合財官…巳上庚金長生丙戊建祿癸水受胎若有倚託通水氣月貴…時逢三奇大抵發於晚年' },
  { hourGanZhi: '丁巳', dayZhi: '丑', verdict: '先贫后富行火水运发达', quote: '癸丑日丁巳時先貧後富行火水運發達' },
  { hourGanZhi: '丁巳', dayZhi: '卯', test: (_ps, mz) => mz === '子', verdict: '子月身旺财旺贵显', quote: '癸夘日丁巳時若子月身旺財旺貴顯' },
  { hourGanZhi: '丁巳', dayZhi: '巳', verdict: '财官双美', quote: '癸巳日丁巳時財官雙美子月貴火月富' },
  { hourGanZhi: '丁巳', dayZhi: '巳', test: (_ps, mz) => mz === '子', verdict: '子月贵', quote: '癸巳日丁巳時財官雙美子月貴' },
  { hourGanZhi: '丁巳', dayZhi: '巳', test: (ps, mz) => ['巳', '午'].includes(mz) || zhiCount(ps, '午') >= 1, verdict: '火月富', quote: '癸巳日丁巳時財官雙美火月富' },
  { hourGanZhi: '丁巳', dayZhi: '巳', test: (ps) => ps.some(p => ['戊', '己'].includes(p.gan)) && zhiCount(ps, '午') + zhiCount(ps, '未') >= 1, verdict: '干透土地支午未主大权贵', quote: '天干透土地支午未主大權貴' },
  { hourGanZhi: '丁巳', dayZhi: '未', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月身财旺显', quote: '癸未日丁巳時寅午戌月身財旺顯' },
  { hourGanZhi: '丁巳', dayZhi: '未', seasons: ['秋', '冬'], verdict: '秋冬禄旺伤残疾', quote: '秋冬祿旺傷殘疾' },
  { hourGanZhi: '丁巳', dayZhi: '酉', verdict: '先贫后富', quote: '癸酉日丁巳時先貧後富己酉月官印俱旺' },
  { hourGanZhi: '丁巳', dayZhi: '酉', test: (_ps, mz) => mz === '酉', verdict: '己酉月官印俱旺', quote: '癸酉日丁巳時先貧後富己酉月官印俱旺' },
  { hourGanZhi: '丁巳', dayZhi: '酉', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '亥卯未月食伤生财贵显', quote: '亥夘未食傷生財貴顯' },
  { hourGanZhi: '丁巳', dayZhi: '酉', test: (_ps, mz) => ['午', '戌'].includes(mz), verdict: '午戌月财旺亦吉', quote: '午戌財旺亦吉' },
  { hourGanZhi: '丁巳', dayZhi: '亥', verdict: '刑害春夏月生好', quote: '癸亥日丁巳時刑害春夏月生好' },
  { hourGanZhi: '丁巳', dayZhi: '亥', seasons: ['秋'], verdict: '秋印绶吉', quote: '秋印綬吉冬平常' },
  { hourGanZhi: '丁巳', dayZhi: '亥', seasons: ['冬'], verdict: '冬平常', quote: '秋印綬吉冬平常' },
  { hourGanZhi: '丁巳', dayZhi: '亥', test: (ps, mz) => (mz === '寅' || zhiCount(ps, '寅') >= 1) && ps.some(p => p.gan === '庚'), verdict: '庚寅年月武贵', quote: '庚寅年月武貴' },
  // ── 戊午时（化气成火局）总纲 L4929
  { hourGanZhi: '戊午', dayZhi: '*', verdict: '化气成火局癸合戊化火午上帝旺合局身旺不化引到南方癸水无气贵而寿促东方运吉', quote: '癸日戊午時化氣成火局癸合戊化火午上帝旺合局而貫身旺不化…貴而壽促東方運吉' },
  { hourGanZhi: '戊午', dayZhi: '丑', verdict: '财厚南运主贵寿促东运吉', quote: '癸丑日戊午時財厚南運主貴壽促東運吉' },
  { hourGanZhi: '戊午', dayZhi: '卯', test: (_ps, mz) => ['申', '子', '辰', '亥'].includes(mz), verdict: '申子辰亥月身旺不化平常', quote: '癸夘日戊午時申子辰亥月身旺不化平常' },
  { hourGanZhi: '戊午', dayZhi: '卯', test: (_ps, mz) => ['卯', '戌'].includes(mz), verdict: '卯戌月贵', quote: '癸夘日戊午時申子辰亥月身旺不化平常夘戌月貴' },
  { hourGanZhi: '戊午', dayZhi: '巳', verdict: '中年大富若行东运贵显', quote: '癸巳日戊午時中年大富若行東運貴顯' },
  { hourGanZhi: '戊午', dayZhi: '巳', test: (_ps, mz) => ['申', '未'].includes(mz), verdict: '申未月亦贵', quote: '癸巳日戊午時中年大富申未月亦貴' },
  { hourGanZhi: '戊午', dayZhi: '未', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌化火合局贵显', quote: '癸未日戊午時寅午戌化火合局貴顯' },
  { hourGanZhi: '戊午', dayZhi: '酉', test: (ps) => zhiCount(ps, '子') >= 1, verdict: '子年子贵而无禄', quote: '子年子貴而無祿' },
  { hourGanZhi: '戊午', dayZhi: '酉', verdict: '主伤妻家财有始无终行南运好', quote: '癸酉日戊午時主傷妻家財有始無終…行南運好' },
  { hourGanZhi: '戊午', dayZhi: '亥', verdict: '贵（亥日戊午时）', quote: '癸亥日戊午時貴未月東方運金月有制俱貴顯' },
  { hourGanZhi: '戊午', dayZhi: '亥', test: (_ps, mz) => mz === '未', verdict: '未月东方运贵', quote: '癸亥日戊午時貴未月東方運金月有制俱貴顯' },
  { hourGanZhi: '戊午', dayZhi: '亥', test: (_ps, mz) => ['申', '酉', '戌', '亥'].includes(mz), verdict: '金月有制俱贵显', quote: '癸亥日戊午時貴金月有制俱貴顯' },
  // ── 己未时（鬼旺身衰）总纲 L4949
  { hourGanZhi: '己未', dayZhi: '*', verdict: '鬼旺身衰己为鬼未上明暗二巳得坐专位癸水无气浑浊不清反复成败', quote: '癸日己未時鬼旺身衰癸以己為鬼未上明暗二巳得坐專位癸水無氣渾濁不清反覆成敗' },
  { hourGanZhi: '己未', dayZhi: '丑', verdict: '高（丑日己未时）', quote: '癸丑日己未時髙年月俱丑貧薄辰戌丑未土旺主目疾貧賤通金木水氣貴' },
  { hourGanZhi: '己未', dayZhi: '丑', test: (ps) => zhiCount(ps, '丑') >= 3, verdict: '年月俱丑贫薄', quote: '癸丑日己未時髙年月俱丑貧薄' },
  { hourGanZhi: '己未', dayZhi: '丑', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未土旺主目疾贫贱', quote: '癸丑日己未時髙辰戌丑未土旺主目疾貧賤' },
  { hourGanZhi: '己未', dayZhi: '丑', test: (ps, mz) => !['辰', '戌', '丑', '未'].includes(mz), verdict: '通金木水气贵', quote: '癸丑日己未時髙通金木水氣貴' },
  { hourGanZhi: '己未', dayZhi: '卯', test: (ps, mz) => zhiCount(ps, '子') >= 1 || mz === '未', verdict: '子己未年月二品', quote: '癸夘日己未時子己未年月二品' },
  { hourGanZhi: '己未', dayZhi: '卯', test: (ps) => ps.some(p => (p.gan === '己' && p.zhi === '寅')) || zhiCount(ps, '寅') >= 1, verdict: '己寅字刑六亲', quote: '己寅字刑六親' },
  { hourGanZhi: '己未', dayZhi: '巳', verdict: '财官双美柱无戊土有卯木合局作时上偏官有制贵', quote: '癸巳日己未時財官雙美柱無戊土有夘木合局作時上偏官有制貴' },
  { hourGanZhi: '己未', dayZhi: '未', seasons: ['春'], verdict: '春偏官有制吉', quote: '癸未日己未時髙春偏官有制吉' },
  { hourGanZhi: '己未', dayZhi: '未', seasons: ['夏'], verdict: '夏平常', quote: '癸未日己未時髙春偏官有制吉夏平常' },
  { hourGanZhi: '己未', dayZhi: '未', seasons: ['秋', '冬'], verdict: '秋冬身旺', quote: '癸未日己未時髙春偏官有制吉夏平常秋冬身旺' },
  { hourGanZhi: '己未', dayZhi: '未', test: (_ps, mz) => mz === '申', verdict: '申月行木运显贵', quote: '癸未日己未時髙申月行木運顯貴己辰年六卿' },
  { hourGanZhi: '己未', dayZhi: '酉', test: (ps, mz) => ['寅', '申', '酉', '丑', '戌'].includes(mz) || zhiCount(ps, '寅') >= 1 || zhiCount(ps, '申') >= 1, verdict: '寅申酉丑戌年月贵', quote: '癸酉日己未時寅申酉丑戌年月貴' },
  { hourGanZhi: '己未', dayZhi: '亥', test: (_ps, mz) => mz === '未', verdict: '未月生忠孝双全官至风宪', quote: '癸亥日己未時貴未月生忠孝雙全官至風憲' },
  { hourGanZhi: '己未', dayZhi: '亥', test: (ps) => ps.some(p => p.gan === '己' || p.gan === '戊') && ps.some(p => p.gan === '癸'), verdict: '煞官混杂恐终在外', quote: '如煞官混雜恐終在外' },
  { hourGanZhi: '己未', dayZhi: '亥', test: (_ps, mz) => mz === '亥', verdict: '亥年月贵', quote: '癸亥日己未時貴未月生忠孝雙全官至風憲亥年月貴' },
  // ── 庚申时（专印合禄）总纲 L4969
  { hourGanZhi: '庚申', dayZhi: '*', verdict: '专印合禄庚为正印申上庚旺戊生以申合己中戊丙得财官柱中无财及破害刑冲官印主贵', quote: '癸日庚申時作專印合祿癸以戊為正官庚為正印申上庚旺戊生以申合己中戊丙癸日得財官…柱中無財及破害刑冲官印主貴' },
  { hourGanZhi: '庚申', dayZhi: '丑', test: (ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未年月文章冠世官至三品', quote: '癸丑日庚申時辰戌丑未年月文章冠世官至三品' },
  { hourGanZhi: '庚申', dayZhi: '丑', test: (_ps, mz) => mz === '子', verdict: '子月坐禄亦吉', quote: '子月坐祿亦吉' },
  { hourGanZhi: '庚申', dayZhi: '卯', test: (_ps, mz) => mz === '卯', verdict: '卯月作合禄格西北运贵金紫', quote: '癸夘日庚申時夘月作合祿格西北運貴金紫' },
  { hourGanZhi: '庚申', dayZhi: '卯', test: (_ps, mz) => mz === '申', verdict: '申月东北运风宪', quote: '申月東北運風憲' },
  { hourGanZhi: '庚申', dayZhi: '巳', verdict: '贫亦是合禄格未月生问学有成', quote: '癸巳日庚申時貧亦是合祿格未月生問學有成' },
  { hourGanZhi: '庚申', dayZhi: '未', test: (ps) => (ps.some(p => p.gan === '甲' && p.zhi === '寅') || ps.some(p => p.gan === '乙' && p.zhi === '卯')) && ps.some(p => p.gan === '巳' || p.gan === '乙' || p.gan === '庚'), verdict: '柱有甲寅乙卯巳与甲乙庚合妻贤子孝荣华在后', quote: '癸未日庚申時柱有甲寅乙夘巳與甲合乙與庚合妻賢子孝榮華在後' },
  { hourGanZhi: '庚申', dayZhi: '酉', test: (ps, mz) => ['卯', '酉', '戌', '寅'].includes(mz) || zhiCount(ps, '卯') >= 1, verdict: '卯酉戌寅年月贵', quote: '癸酉日庚申時夘酉戌寅年月貴' },
  { hourGanZhi: '庚申', dayZhi: '酉', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉火木运大贵', quote: '申酉火木運大貴' },
  { hourGanZhi: '庚申', dayZhi: '亥', test: (_ps, mz) => ['卯', '未'].includes(mz), verdict: '卯未月饱学贵命', quote: '夘未月飽學貴命' },
  { hourGanZhi: '庚申', dayZhi: '亥', test: (_ps, mz) => ['子', '申'].includes(mz), verdict: '子申近侍有权', quote: '子申近侍有權' },
  { hourGanZhi: '庚申', dayZhi: '亥', verdict: '性平身孤', quote: '癸亥日庚申時性平身孤' },
  // ── 辛酉时（明暗枭神）总纲 L4989
  { hourGanZhi: '辛酉', dayZhi: '*', verdict: '明暗枭神癸见辛为倒食酉上辛建旺癸失地无倚托救助者遇贵生涯有倚托则吉', quote: '癸日辛酉時明暗梟神癸見辛為倒食酉上辛建旺癸失地若無倚託救助者遇貴生涯有倚託則吉' },
  { hourGanZhi: '辛酉', dayZhi: '丑', test: (_ps, mz) => ['申', '酉', '戌'].includes(mz), verdict: '秋月印绶格行官煞运吉', quote: '癸丑日辛酉時秋月印綬格行官煞運吉' },
  { hourGanZhi: '辛酉', dayZhi: '丑', seasons: ['冬'], verdict: '冬福禄双全', quote: '冬福祿雙全' },
  { hourGanZhi: '辛酉', dayZhi: '丑', test: (ps, mz) => ['子', '寅'].includes(mz) && !ps.some(p => ['戊', '巳'].includes(p.gan)), verdict: '子寅年月干头无戊巳字贵', quote: '子寅年月干頭無戊巳字貴' },
  { hourGanZhi: '辛酉', dayZhi: '卯', verdict: '日贵格', quote: '癸夘日辛酉時日貴格辰戌丑未月貴子夘年月大貴' },
  { hourGanZhi: '辛酉', dayZhi: '卯', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月贵', quote: '癸夘日辛酉時日貴格辰戌丑未月貴' },
  { hourGanZhi: '辛酉', dayZhi: '卯', test: (ps, mz) => zhiCount(ps, '子') + zhiCount(ps, '卯') >= 1 || ['子', '卯'].includes(mz), verdict: '子卯年月大贵', quote: '癸夘日辛酉時日貴格子夘年月大貴' },
  { hourGanZhi: '辛酉', dayZhi: '卯', test: (ps, mz) => ['己', '午'].includes(mz) || zhiCount(ps, '午') >= 1, verdict: '己午亦贵', quote: '癸夘日辛酉時日貴格己午亦貴' },
  { hourGanZhi: '辛酉', dayZhi: '巳', verdict: '孤（巳日辛酉时）', quote: '癸巳日辛酉時孤寅夘年辰戌丑未月貴子午夘酉中貴寅申己亥最貴' },
  { hourGanZhi: '辛酉', dayZhi: '巳', test: (ps, mz) => zhiCount(ps, '寅') + zhiCount(ps, '卯') >= 1 || ['寅', '卯'].includes(mz), verdict: '寅卯年辰戌丑未月贵', quote: '癸巳日辛酉時孤寅夘年辰戌丑未月貴' },
  { hourGanZhi: '辛酉', dayZhi: '巳', test: (ps, mz) => ['寅', '申', '己', '亥'].includes(mz) || zhiCount(ps, '寅') + zhiCount(ps, '申') + zhiCount(ps, '亥') >= 1, verdict: '寅申己亥最贵', quote: '癸巳日辛酉時孤寅申己亥最貴' },
  { hourGanZhi: '辛酉', dayZhi: '未', seasons: ['春'], verdict: '春贫（辛酉时未日）', quote: '癸未日辛酉時春貧夏先難後易秋吉冬貴' },
  { hourGanZhi: '辛酉', dayZhi: '未', seasons: ['夏'], verdict: '夏先难后易', quote: '癸未日辛酉時春貧夏先難後易秋吉冬貴' },
  { hourGanZhi: '辛酉', dayZhi: '未', seasons: ['秋'], verdict: '秋吉（辛酉时未日）', quote: '癸未日辛酉時春貧夏先難後易秋吉冬貴' },
  { hourGanZhi: '辛酉', dayZhi: '未', seasons: ['冬'], verdict: '冬贵（辛酉时未日）', quote: '癸未日辛酉時春貧夏先難後易秋吉冬貴' },
  { hourGanZhi: '辛酉', dayZhi: '酉', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉月印绶多能守祖破妻家', quote: '癸酉日辛酉時申酉月印綬多能守祖破妻家' },
  { hourGanZhi: '辛酉', dayZhi: '酉', test: (ps, mz) => zhiCount(ps, '子') + zhiCount(ps, '巳') >= 1 || ['子', '巳'].includes(mz), verdict: '子巳年月干透庚辛禄贵印绶俱全贵不可言', quote: '子巳年月干透庚辛祿貴印綬俱全貴不可言' },
  { hourGanZhi: '辛酉', dayZhi: '亥', test: (_ps, mz) => mz === '戌', verdict: '戌月行东南运金紫', quote: '癸亥日辛酉時戌月行東南運金紫' },
  { hourGanZhi: '辛酉', dayZhi: '亥', test: (_ps, mz) => ['寅', '卯', '辰', '巳'].includes(mz), verdict: '东北风宪', quote: '癸亥日辛酉時戌月行東南運金紫東北風憲' },
  { hourGanZhi: '辛酉', dayZhi: '亥', test: (_ps, mz) => mz === '子', verdict: '子月建禄年遇财官大贵', quote: '子月建祿年遇財官大貴' },
  // ── 壬戌时（水火既济）总纲 L5011
  { hourGanZhi: '壬戌', dayZhi: '*', verdict: '水火既济戊与癸合为人智谋通月气有倚托者贵通火土月气富贵双全', quote: '癸日壬戌時水火既濟癸用丙丁為財戊土為官戊與癸合旺為人智謀通月氣有倚託者貴…通火土月氣富貴雙全' },
  { hourGanZhi: '壬戌', dayZhi: '丑', verdict: '刑（丑日壬戌时）', quote: '癸丑日壬戌時刑亥月土厚地方上貴' },
  { hourGanZhi: '壬戌', dayZhi: '丑', test: (_ps, mz) => mz === '亥', verdict: '亥月土厚地方上贵', quote: '亥月土厚地方上貴' },
  { hourGanZhi: '壬戌', dayZhi: '丑', test: (ps, mz) => zhiCount(ps, '辰') + zhiCount(ps, '申') >= 1 || ['辰', '申'].includes(mz), verdict: '辰申年月南方运状元', quote: '辰申年月南方運狀元' },
  { hourGanZhi: '壬戌', dayZhi: '卯', verdict: '日贵格', quote: '癸夘日壬戌時日貴格' },
  { hourGanZhi: '壬戌', dayZhi: '卯', test: (ps, mz) => (['寅', '巳'].includes(mz) || zhiCount(ps, '寅') + zhiCount(ps, '巳') >= 1) && ps.some(p => ['戊', '丁'].includes(p.gan)), verdict: '寅巳年月干透戊丁财官而旺大贵有权', quote: '寅巳年月干透戊丁財官而旺大貴有權' },
  { hourGanZhi: '壬戌', dayZhi: '巳', verdict: '财官双美', quote: '癸巳日壬戌時財官雙美' },
  { hourGanZhi: '壬戌', dayZhi: '巳', seasons: ['春'], verdict: '春平（巳日壬戌时）', quote: '癸巳日壬戌時財官雙美春平夏秋冬貴' },
  { hourGanZhi: '壬戌', dayZhi: '巳', seasons: ['夏', '秋', '冬'], verdict: '夏秋冬贵', quote: '春平夏秋冬貴' },
  { hourGanZhi: '壬戌', dayZhi: '巳', test: (ps, mz) => ['辰', '丑', '未', '寅', '酉'].includes(mz) || zhiCount(ps, '辰') + zhiCount(ps, '丑') + zhiCount(ps, '未') + zhiCount(ps, '寅') + zhiCount(ps, '酉') >= 1, verdict: '辰丑未寅酉年月都宪', quote: '辰丑未寅酉年月都憲' },
  { hourGanZhi: '壬戌', dayZhi: '未', verdict: '刑（未日壬戌时）', quote: '癸未日壬戌時刑巳月生三四品' },
  { hourGanZhi: '壬戌', dayZhi: '未', test: (_ps, mz) => mz === '巳', verdict: '巳月生三四品', quote: '巳月生三四品' },
  { hourGanZhi: '壬戌', dayZhi: '未', test: (ps, mz) => (mz === '子' || zhiCount(ps, '子') >= 1) && ps.some(p => p.gan === '庚'), verdict: '子庚年月近侍贵', quote: '子庚年月近侍貴' },
  { hourGanZhi: '壬戌', dayZhi: '酉', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '亥子月才智高贵妻贤子孝', quote: '癸酉日壬戌時亥子月才智髙貴妻賢子孝' },
  { hourGanZhi: '壬戌', dayZhi: '酉', test: (_ps, mz) => ['辰', '丑'].includes(mz), verdict: '辰丑刑冲戌库贵', quote: '辰丑刑冲戌庫貴' },
  { hourGanZhi: '壬戌', dayZhi: '亥', seasons: ['春'], verdict: '春生伤官见官', quote: '癸亥日壬戌時春生傷官見官夏財旺秋冬吉' },
  { hourGanZhi: '壬戌', dayZhi: '亥', seasons: ['夏'], verdict: '夏财旺', quote: '春生傷官見官夏財旺秋冬吉' },
  { hourGanZhi: '壬戌', dayZhi: '亥', seasons: ['秋', '冬'], verdict: '秋冬吉名利有成', quote: '春生傷官見官夏財旺秋冬吉名利有成' },
  { hourGanZhi: '壬戌', dayZhi: '亥', test: (_ps, mz) => ['戌', '辰'].includes(mz), verdict: '戌辰月行亥子运贵', quote: '戌辰月行亥子運貴' },
  // ── 癸亥时（禄马飞天）总纲 L5033
  { hourGanZhi: '癸亥', dayZhi: '*', verdict: '禄马飞天格亥去冲出巳中丙戊飞来就癸为财官柱无戊巳惹绊及官星破禄见庚辛清白而秀智慧贵为方面', quote: '癸日癸亥時祿馬飛天格癸水亥健旺…亥去冲出巳中丙戊飛來就癸為財官柱無戊巳惹絆及官星破祿若見庚辛清白而秀為人智慧貴為方面' },
  { hourGanZhi: '癸亥', dayZhi: '丑', verdict: '拱禄格己酉丑生福德秀气', quote: '癸丑日癸亥時作拱祿格己酉丑生福德秀氣' },
  { hourGanZhi: '癸亥', dayZhi: '丑', test: (_ps, mz) => mz === '午', verdict: '午月平常', quote: '癸丑日癸亥時作拱祿格午月平常' },
  { hourGanZhi: '癸亥', dayZhi: '丑', test: (_ps, mz) => ['卯', '酉'].includes(mz), verdict: '卯酉月行南运金紫风宪', quote: '夘酉月行南運金紫風憲' },
  { hourGanZhi: '癸亥', dayZhi: '卯', verdict: '平日贵格', quote: '癸夘日癸亥時平日貴格' },
  { hourGanZhi: '癸亥', dayZhi: '卯', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯月伤官论行金水运风宪', quote: '寅夘月傷官論行金水運風憲' },
  { hourGanZhi: '癸亥', dayZhi: '卯', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月官旺', quote: '辰戌丑未月' },
  { hourGanZhi: '癸亥', dayZhi: '巳', test: (_ps, mz) => mz === '丑', verdict: '丑月杂气印绶贵', quote: '癸巳日癸亥時丑月雜氣印綬貴' },
  { hourGanZhi: '癸亥', dayZhi: '巳', test: (ps, mz) => zhiCount(ps, '亥') + zhiCount(ps, '子') >= 1 || ['亥', '子'].includes(mz), verdict: '亥子年月行南运贵', quote: '亥子年月行南運貴' },
  { hourGanZhi: '癸亥', dayZhi: '巳', test: (ps, mz) => zhiCount(ps, '己') + zhiCount(ps, '申') >= 1 || ['申'].includes(mz), verdict: '禄马同乡格己申年月大贵', quote: '又祿馬同鄕格己申年月大貴' },
  { hourGanZhi: '癸亥', dayZhi: '未', verdict: '身下坐财官', quote: '癸未日癸亥時身下坐財官' },
  { hourGanZhi: '癸亥', dayZhi: '未', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月行东北运贵', quote: '辰戌丑未月' },
  { hourGanZhi: '癸亥', dayZhi: '未', test: (_ps, mz) => ['申', '酉', '戌', '亥'].includes(mz), verdict: '秋月东运七八品贵', quote: '秋月東運七八品貴' },
  { hourGanZhi: '癸亥', dayZhi: '酉', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月生涯遂意', quote: '癸酉日癸亥時辰戌丑未月生涯遂意' },
  { hourGanZhi: '癸亥', dayZhi: '酉', test: (_ps, mz) => mz === '酉', verdict: '酉月行东北运八九品贵', quote: '酉月行東北運八九品貴' },
  { hourGanZhi: '癸亥', dayZhi: '酉', test: (_ps, mz) => mz === '申', verdict: '申月东方运五品', quote: '申月東方運五品' },
  { hourGanZhi: '癸亥', dayZhi: '亥', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '冬月生飞天禄马无戊巳子字填实惹绊贵显', quote: '冬月生飛天祿馬無戊巳子字填實惹絆貴顯' },
  { hourGanZhi: '癸亥', dayZhi: '亥', verdict: '性聪飘逸中年大富', quote: '癸亥日癸亥時性聰飄逸中年大富' },
];

// B1821 通用壬日判定：与庚/辛日同语义，参数化规则表。
// 六壬日柱（阳干）：子寅辰午申戌。
// ===================================================================

const REN_DAY_ZHIS = ['子', '寅', '辰', '午', '申', '戌'];

/** 判定壬日十二时断：dayGan==='壬' 且日支属六壬日柱 */
export function assessRenRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '壬' || !REN_DAY_ZHIS.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = REN_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length) return null;
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: '' } : p));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}

// ===================================================================
// B1823 通用癸日判定：与庚/辛/壬日同语义，参数化规则表。
// 六癸日柱（阴干）：丑卯巳未酉亥。
// ===================================================================

const GUI_DAY_ZHIS = ['丑', '卯', '巳', '未', '酉', '亥'];

/** 判定癸日十二时断：dayGan==='癸' 且日支属六癸日柱 */
export function assessGuiRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '癸' || !GUI_DAY_ZHIS.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = GUI_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length) return null;
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: '' } : p));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}
// ===================================================================
// B1825（三百七十九）六甲日十二时断（语料 L2330~2609）
// ===================================================================


// ===================================================================
// B1825（三百七十九）六甲日十二时断明文判据
// 语料：《三命通会》卷七「六甲日十二时断」（sanming_tonghui.txt L2330~2609）
// 六甲日甲子时断~六甲日乙亥时断，12 段 × 6 日柱 = 72 条日柱细断 + 12 总纲 + 12 段注
// 口径：甲日主 × 时柱（hourGan+hourZhi，12 时柱）→ 段总纲（dayZhi='*'）→
// 同 dayZhi 细断（语料顺序，条件条目前置）→ 无条件兜底。
// 不实装（诚实登记）：命例引证（【】块：樊继祖尚书/张四维阁老/李弥纶学士等）、
// 诗诀收束局名（甲干遥禄局/丑为金锁局/仓库钱龙局/食神合禄局/时日偏官格/
// 梦中得禄局/鸡化青鸾局/戌时火墓局/驿马天廷局等）、行运细则括注、【一云】
// 异说并存注、【神白经】等引经注。
// ===================================================================

export const JIA_DAY_ZHIS = ['子', '寅', '辰', '午', '申', '戌'];

export const JIA_RI_SHIDUAN_RULES: readonly RishiduanRule[] = [
  // ── 六甲日甲子时：甲败逢子，暗癸生气印绶兼官生印 ──
  { hourGanZhi: '甲子', dayZhi: '*', verdict: '甲败在子暗有癸水生气印绶兼有官生其印', quote: '甲日甲子时虽甲败在子暗有癸水生气印绶兼有官生其印若' },
  { hourGanZhi: '甲子', dayZhi: '子', test: (ps) => !ganOf(ps, '庚') && !ganOf(ps, '辛') && !ganOf(ps, '申') && !zhiCount(ps, '酉') && !zhiCount(ps, '丑'), verdict: '子遥巳格，年月无庚辛申酉丑绊午冲，离祖自立', quote: '甲子日甲子时子遥巳格年月无庚辛申酉丑绊午冲离祖自立' },
  { hourGanZhi: '甲子', dayZhi: '子', verdict: '年月有庚辛申酉丑绊午冲（不入子遥巳格），以年月通融论', quote: '以上六日年月喜忌当通融活防【下同】' },
  { hourGanZhi: '甲子', dayZhi: '寅', test: (ps) => !ganOf(ps, '庚') && !ganOf(ps, '辛') && !ganOf(ps, '申') && !zhiCount(ps, '酉') && !zhiCount(ps, '丑') && !zhiCount(ps, '未'), verdict: '拱丑中辛贵，年月无庚辛申酉丑未，大贵', quote: '甲寅日甲子时拱丑中辛贵年月无庚辛申酉丑未大贵再甲寅' },
  { hourGanZhi: '甲子', dayZhi: '辰', test: (_ps, mz) => ['亥', '子', '辰', '申'].includes(mz), verdict: '水位年月水泛木浮，主移根换叶；申月煞星防', quote: '甲辰日甲子时若水位年月水泛木浮主移根换叶申月煞星防' },
  { hourGanZhi: '甲子', dayZhi: '午', verdict: '时日并冲忧伤妻子，月通木气者显贵', quote: '甲午日甲子时时日并冲忧伤妻子月通木气者显贵纯子午年' },
  { hourGanZhi: '甲子', dayZhi: '申', verdict: '甲胎逢印印化煞贵，鸳鸯重叠子嗣难为', quote: '甲申日甲子时甲胎逢印印化煞贵鸳鸯重叠子嗣难为若东南' },
  { hourGanZhi: '甲子', dayZhi: '戌', verdict: '拱亥天门防同帝阙，甲长生地不可以隔角论', quote: '甲戌日甲子时拱亥天门防同帝阙甲长生地也不可以隔角论' },

  // ── 六甲日乙丑时：刼财羊刃不宜有，柱中逢火带辛金制 ──
  { hourGanZhi: '乙丑', dayZhi: '*', verdict: '刼财羊刃不宜有，柱中逢火带辛金制伏', quote: '六甲日生时乙丑　刼财羊刃不宜有柱中逢火带辛金　制伏' },
  { hourGanZhi: '乙丑', dayZhi: '*', verdict: '辛金为官巳土为财，丑中暗巳被明乙刼夺', quote: '甲日乙丑时辛金为官巳土为财丑中暗巳被明乙刼夺乙丑金' },
  { hourGanZhi: '乙丑', dayZhi: '子', verdict: '连珠得合妻贤子贵，春月身旺财帛破散', quote: '甲子日乙丑时连珠得合妻贤子贵春月身旺财帛破散夏月甲' },
  { hourGanZhi: '乙丑', dayZhi: '寅', seasons: ['春'], verdict: '春贫', quote: '甲寅日乙丑时春贫秋贵冬富夏火制金神吉' },
  { hourGanZhi: '乙丑', dayZhi: '寅', seasons: ['秋'], verdict: '秋贵', quote: '甲寅日乙丑时春贫秋贵冬富夏火制金神吉' },
  { hourGanZhi: '乙丑', dayZhi: '寅', seasons: ['冬'], verdict: '冬富', quote: '甲寅日乙丑时春贫秋贵冬富夏火制金神吉' },
  { hourGanZhi: '乙丑', dayZhi: '寅', seasons: ['夏'], verdict: '夏火制金神吉', quote: '甲寅日乙丑时春贫秋贵冬富夏火制金神吉' },
  { hourGanZhi: '乙丑', dayZhi: '寅', verdict: '春贫秋贵冬富，夏火制金神吉', quote: '甲寅日乙丑时春贫秋贵冬富夏火制金神吉' },
  { hourGanZhi: '乙丑', dayZhi: '辰', verdict: '主富厚有财，通火气年月贵', quote: '甲辰日乙丑时主富厚有财通火气年月贵【一云】主血' },
  { hourGanZhi: '乙丑', dayZhi: '午', verdict: '金神入火局身弱贫夭，寅戌防火', quote: '甲午日乙丑时金神入火局身弱贫夭寅戌防火是一木叠逢' },
  { hourGanZhi: '乙丑', dayZhi: '申', test: (_ps, mz) => mz === '子', verdict: '子月生南方运贵，秋生化煞', quote: '甲申日乙丑时带疾平常子月生南方运贵秋生化煞天干透' },
  { hourGanZhi: '乙丑', dayZhi: '申', verdict: '带疾平常', quote: '甲申日乙丑时带疾平常子月生南方运贵秋生化煞天干透' },
  { hourGanZhi: '乙丑', dayZhi: '戌', verdict: '田连阡陌贯朽粟陈，未免先刑', quote: '甲戌日乙丑时田连阡陌贯朽粟陈但未免先刑寅年月父子' },

  // ── 六甲日丙寅时：时居日禄坐食神，旺壬不见无刑破 ──
  { hourGanZhi: '丙寅', dayZhi: '*', verdict: '时居日禄坐食神，旺壬不见无刑破福寿', quote: '六甲日生时丙寅　时居日禄坐食神旺壬不见无刑破　福寿' },
  { hourGanZhi: '丙寅', dayZhi: '*', test: (ps) => !ganOf(ps, '壬'), verdict: '甲木寅上健旺丙为食神寿星得地，柱无壬夺癸', quote: '甲日丙寅时甲木寅上健旺丙为食神寿星得地柱无壬夺癸' },
  { hourGanZhi: '丙寅', dayZhi: '子', test: (ps) => !ganOf(ps, '庚') && !ganOf(ps, '辛'), verdict: '日禄居时青云得路，年月无庚辛金贵，通木火', quote: '甲子日丙寅时日禄居时青云得路年月无庚辛金贵通木火' },
  { hourGanZhi: '丙寅', dayZhi: '子', verdict: '年月有庚辛金，以通融论', quote: '以上六日年月喜忌当通融活防【下同】' },
  { hourGanZhi: '丙寅', dayZhi: '寅', test: (ps) => !ganOf(ps, '己') && !ganOf(ps, '酉') && !ganOf(ps, '辛') && !ganOf(ps, '丑'), verdict: '年月无己酉辛丑字是归禄格，位至一二品', quote: '甲寅日丙寅时年月无己酉辛丑字是归禄格位至一二品纯' },
  { hourGanZhi: '丙寅', dayZhi: '寅', verdict: '年月有己酉辛丑字（不入归禄格），以通融论', quote: '以上六日年月喜忌当通融活防【下同】' },
  { hourGanZhi: '丙寅', dayZhi: '辰', verdict: '龙虎拱门又龙吟虎啸主贵，或一生近贵财源', quote: '甲辰日丙寅时龙虎拱门又龙吟虎啸主贵或一生近贵财源' },
  { hourGanZhi: '丙寅', dayZhi: '午', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '通水月木得滋养吉', quote: '甲午日丙寅时身居絶地主平若通水月木得滋养吉火月寿' },
  { hourGanZhi: '丙寅', dayZhi: '午', seasons: ['夏'], verdict: '火月寿促', quote: '甲午日丙寅时身居絶地主平若通水月木得滋养吉火月寿' },
  { hourGanZhi: '丙寅', dayZhi: '午', verdict: '身居絶地主平', quote: '甲午日丙寅时身居絶地主平若通水月木得滋养吉火月寿' },
  { hourGanZhi: '丙寅', dayZhi: '申', verdict: '时日并冲忧伤妻子，若年月日同大贵', quote: '甲申日丙寅时时日并冲忧伤妻子若年月日同大贵己亥二' },
  { hourGanZhi: '丙寅', dayZhi: '戌', test: (ps) => ganOf(ps, '戊') || ganOf(ps, '己') || ganOf(ps, '辰') || ganOf(ps, '戌') || ganOf(ps, '丑') || ganOf(ps, '未'), verdict: '年月有土则富', quote: '甲戌日丙寅时年月有土则富有金反复如有金须生亥子印' },
  { hourGanZhi: '丙寅', dayZhi: '戌', verdict: '有金反复，须生亥子印绶', quote: '甲戌日丙寅时年月有土则富有金反复如有金须生亥子印' },

  // ── 六甲日丁卯时：伤官羊刃真当恼，纵有扶持未免刑 ──
  { hourGanZhi: '丁卯', dayZhi: '*', verdict: '伤官羊刃真当恼，纵然月气有扶持未免刑伤', quote: '六甲日生时丁卯　伤官羊刃眞当恼纵然月气有扶持　未免' },
  { hourGanZhi: '丁卯', dayZhi: '*', verdict: '伤官羊刃：甲用辛为官丁字伤之，用巳为财卯中乙劫', quote: '甲日丁卯时伤官羊刃甲用辛为官丁字伤之用巳为财卯中' },
  { hourGanZhi: '丁卯', dayZhi: '子', verdict: '尅剥悭吝作事进退，不免刑伤妻子或死他乡', quote: '甲子日丁卯时尅剥悭吝作事进退不免刑伤妻子或死他乡' },
  { hourGanZhi: '丁卯', dayZhi: '寅', verdict: '年月木火相停通明之象贵，月令坐丑未贵', quote: '甲寅日丁卯时年月木火相停通明之象贵月令坐丑未贵乙' },
  { hourGanZhi: '丁卯', dayZhi: '辰', seasons: ['春'], verdict: '春生财帛满目生计盈余', quote: '甲辰日丁卯时财帛满目生计盈余妻贤子孝高命论之春生' },
  { hourGanZhi: '丁卯', dayZhi: '辰', verdict: '财帛满目生计盈余，妻贤子孝高命', quote: '甲辰日丁卯时财帛满目生计盈余妻贤子孝高命论之春生' },
  { hourGanZhi: '丁卯', dayZhi: '午', seasons: ['秋', '冬'], verdict: '身坐絶地凶刑，秋冬寿夭', quote: '甲午日丁卯时身坐絶地凶刑若生秋冬寿夭春夏富贵甲午月大贵运宜东北方' },
  { hourGanZhi: '丁卯', dayZhi: '午', seasons: ['春', '夏'], verdict: '春夏富贵，甲午月大贵运宜东北方', quote: '甲午日丁卯时身坐絶地凶刑若生秋冬寿夭春夏富贵甲午月大贵运宜东北方' },
  { hourGanZhi: '丁卯', dayZhi: '午', verdict: '身坐絶地凶刑', quote: '甲午日丁卯时身坐絶地凶刑若生秋冬寿夭春夏富贵甲午月大贵运宜东北方' },
  { hourGanZhi: '丁卯', dayZhi: '申', test: (_ps, mz) => mz === '酉', verdict: '酉月火木运中贵', quote: '甲申日丁卯时主武职风宪权贵酉月火木运中贵寅午年月' },
  { hourGanZhi: '丁卯', dayZhi: '申', verdict: '主武职风宪权贵', quote: '甲申日丁卯时主武职风宪权贵酉月火木运中贵寅午年月' },
  { hourGanZhi: '丁卯', dayZhi: '戌', test: (_ps, mz) => mz === '亥', verdict: '逢亥月有才学贵显', quote: '甲戌日丁卯时逢亥月有才学贵显羊刃最坏造化须有制合' },
  { hourGanZhi: '丁卯', dayZhi: '戌', verdict: '羊刃最坏造化，须有制合', quote: '甲戌日丁卯时逢亥月有才学贵显羊刃最坏造化须有制合' },


  // ── 六甲日戊辰时：天财坐库防滋身，富商巨贾田园盛 ──
  { hourGanZhi: '戊辰', dayZhi: '*', verdict: '天财坐库防滋身，富商巨贾田园盛', quote: '六甲日生时戊辰　天财坐库防滋身富商巨贾田园盛　月' },
  { hourGanZhi: '戊辰', dayZhi: '*', verdict: '时上偏财遇龙守库，主为商贾发财田园', quote: '甲日戊辰时天财坐库时上偏财遇龙守库主为商贾发财田' },
  { hourGanZhi: '戊辰', dayZhi: '子', test: (_ps, mz) => ['未', '丑'].includes(mz), verdict: '未丑月高命论', quote: '甲子日戊辰时主移根换叶改姓易宗妻贤子孝作高命论未' },
  { hourGanZhi: '戊辰', dayZhi: '子', verdict: '主移根换叶改姓易宗，妻贤子孝', quote: '甲子日戊辰时主移根换叶改姓易宗妻贤子孝作高命论未' },
  { hourGanZhi: '戊辰', dayZhi: '寅', verdict: '龙吟虎啸格贵，纯辰中贵纯寅康寿，亥卯未三合', quote: '甲寅日戊辰时龙吟虎啸格贵纯辰中贵纯寅康寿亥卯未三' },
  { hourGanZhi: '戊辰', dayZhi: '辰', test: (_ps, mz) => mz === '酉', verdict: '酉月三四品贵', quote: '甲辰日戊辰时刑冲发财妻重子晚双亲有尅酉月三四品贵' },
  { hourGanZhi: '戊辰', dayZhi: '辰', verdict: '刑冲发财妻重子晚双亲有尅', quote: '甲辰日戊辰时刑冲发财妻重子晚双亲有尅酉月三四品贵' },
  { hourGanZhi: '戊辰', dayZhi: '午', test: (_ps, mz) => ['亥', '子', '丑', '卯', '午', '未'].includes(mz), verdict: '亥子丑卯午未年月大贵', quote: '甲午日戊辰时财多成败早歳灰心亥子丑卯午未年月大贵' },
  { hourGanZhi: '戊辰', dayZhi: '午', verdict: '财多成败早歳灰心', quote: '甲午日戊辰时财多成败早歳灰心亥子丑卯午未年月大贵' },
  { hourGanZhi: '戊辰', dayZhi: '申', test: (_ps, mz) => mz === '丑', verdict: '丑月富贵寅月尤贵', quote: '甲申日戊辰时主孤僧道清髙丑月富贵寅月尤贵' },
  { hourGanZhi: '戊辰', dayZhi: '申', test: (_ps, mz) => mz === '寅', verdict: '寅月尤贵', quote: '甲申日戊辰时主孤僧道清髙丑月富贵寅月尤贵' },
  { hourGanZhi: '戊辰', dayZhi: '申', verdict: '主孤僧道清髙', quote: '甲申日戊辰时主孤僧道清髙丑月富贵寅月尤贵' },
  { hourGanZhi: '戊辰', dayZhi: '戌', test: (_ps, mz) => ['寅', '亥'].includes(mz), verdict: '寅亥年月三四品贵', quote: '甲戌日戊辰时大富年月扶合亦贵寅亥年月三四品贵但时' },
  { hourGanZhi: '戊辰', dayZhi: '戌', verdict: '大富，年月扶合亦贵', quote: '甲戌日戊辰时大富年月扶合亦贵寅亥年月三四品贵但时' },

  // ── 六甲日己巳时：病中财物实难任，月通火气方为贵 ──
  { hourGanZhi: '己巳', dayZhi: '*', verdict: '病中财物实难任，月通火气方为贵', quote: '六甲日生时己巳　病中财物实难任月通火气方为贵　若' },
  { hourGanZhi: '己巳', dayZhi: '*', verdict: '食旺身衰：甲木巳上病，虽有暗戊为财丙为食', quote: '甲日己巳时食旺身衰甲木巳上病虽有暗戊为财丙为食不' },
  { hourGanZhi: '己巳', dayZhi: '子', test: (_ps, mz) => ['寅', '未', '巳', '丑'].includes(mz), verdict: '寅未巳丑年月贵', quote: '甲子日己巳时先贫后富祖业轻微妻勤子拗生寅未巳丑年' },
  { hourGanZhi: '己巳', dayZhi: '子', verdict: '先贫后富祖业轻微妻勤子拗', quote: '甲子日己巳时先贫后富祖业轻微妻勤子拗生寅未巳丑年' },
  { hourGanZhi: '己巳', dayZhi: '寅', test: (_ps, mz) => ['巳', '午', '未'].includes(mz), verdict: '生火年月有明断之才', quote: '甲寅日己巳时时日相刑忧伤妻子生火年月有明断之才掌' },
  { hourGanZhi: '己巳', dayZhi: '寅', verdict: '时日相刑忧伤妻子', quote: '甲寅日己巳时时日相刑忧伤妻子生火年月有明断之才掌' },
  { hourGanZhi: '己巳', dayZhi: '辰', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '巳酉丑年月行（火运发）', quote: '甲辰日己巳时丰姿敦厚一生平安财帛有成巳酉丑年月行' },
  { hourGanZhi: '己巳', dayZhi: '辰', verdict: '丰姿敦厚一生平安财帛有成', quote: '甲辰日己巳时丰姿敦厚一生平安财帛有成巳酉丑年月行' },
  { hourGanZhi: '己巳', dayZhi: '午', test: (_ps, mz) => mz === '酉', verdict: '酉月行火木运武职有权', quote: '甲午日己巳时金神入火乡大贵酉月行火木运武职有权' },
  { hourGanZhi: '己巳', dayZhi: '午', verdict: '金神入火乡大贵', quote: '甲午日己巳时金神入火乡大贵酉月行火木运武职有权' },
  { hourGanZhi: '己巳', dayZhi: '申', verdict: '敦厚聪明善于决断，身孤清贵不免破刑', quote: '甲申日己巳时敦厚聪明善于决断身孤清贵不免破刑' },
  { hourGanZhi: '己巳', dayZhi: '戌', test: (_ps, mz) => ['子', '戌'].includes(mz), verdict: '子戌年月五品以上贵', quote: '甲戌日己巳时财神贵格名利两全子戌年月五品以上贵' },
  { hourGanZhi: '己巳', dayZhi: '戌', verdict: '财神贵格名利两全', quote: '甲戌日己巳时财神贵格名利两全子戌年月五品以上贵' },

  // ── 六甲日庚午时：死处又遭鬼当头，丁丙不逢生再弱 ──
  { hourGanZhi: '庚午', dayZhi: '*', test: (ps) => !ganOf(ps, '丁') && !ganOf(ps, '丙'), verdict: '死处又遭鬼当头，丁丙不逢生再弱', quote: '六甲日生时庚午　死处又遭鬼当头丁丙不逢生再弱　忙' },
  { hourGanZhi: '庚午', dayZhi: '*', verdict: '死地逢鬼：甲木死于午，午头见庚为鬼，不通月气', quote: '甲日庚午时死地逢鬼甲木死于午午头见庚为鬼不通月气' },
  { hourGanZhi: '庚午', dayZhi: '子', test: (_ps, mz) => ['子', '午', '寅', '戌'].includes(mz), verdict: '子午年月及寅戌月', quote: '甲子日庚午时时日相冲忧伤妻子平常若子午年月及寅戌' },
  { hourGanZhi: '庚午', dayZhi: '子', verdict: '时日相冲忧伤妻子平常', quote: '甲子日庚午时时日相冲忧伤妻子平常若子午年月及寅戌' },
  { hourGanZhi: '庚午', dayZhi: '寅', seasons: ['春'], verdict: '春月有寿', quote: '甲寅日庚午时春月有寿夏月伤官伤尽财源进退申有权酉' },
  { hourGanZhi: '庚午', dayZhi: '寅', seasons: ['夏'], verdict: '夏月伤官伤尽', quote: '甲寅日庚午时春月有寿夏月伤官伤尽财源进退申有权酉' },
  { hourGanZhi: '庚午', dayZhi: '寅', test: (_ps, mz) => mz === '申', verdict: '申月有权', quote: '甲寅日庚午时春月有寿夏月伤官伤尽财源进退申有权酉' },
  { hourGanZhi: '庚午', dayZhi: '寅', verdict: '春月有寿夏月伤官伤尽，财源进退申有权酉', quote: '甲寅日庚午时春月有寿夏月伤官伤尽财源进退申有权酉' },
  { hourGanZhi: '庚午', dayZhi: '辰', test: (_ps, mz) => mz === '寅', verdict: '寅月行金运风宪', quote: '甲辰日庚午时田园乐赏寅月行金运风宪【一云】主血发' },
  { hourGanZhi: '庚午', dayZhi: '辰', verdict: '田园乐赏', quote: '甲辰日庚午时田园乐赏寅月行金运风宪【一云】主血发' },
  { hourGanZhi: '庚午', dayZhi: '午', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌年月贵', quote: '甲午日庚午时破祖业发财禄因财不得善终寅午戌年月贵' },
  { hourGanZhi: '庚午', dayZhi: '午', verdict: '破祖业发财禄，因财不得善终', quote: '甲午日庚午时破祖业发财禄因财不得善终寅午戌年月贵' },
  { hourGanZhi: '庚午', dayZhi: '申', test: (_ps, mz) => ['子', '辰'].includes(mz), verdict: '子辰年月印', quote: '甲申日庚午时子辰年月防印亥卯年月身旺俱贵寅戌防伤' },
  { hourGanZhi: '庚午', dayZhi: '申', test: (_ps, mz) => ['亥', '卯'].includes(mz), verdict: '亥卯年月身旺俱贵', quote: '甲申日庚午时子辰年月防印亥卯年月身旺俱贵寅戌防伤' },
  { hourGanZhi: '庚午', dayZhi: '申', test: (_ps, mz) => ['寅', '戌'].includes(mz), verdict: '寅戌防伤', quote: '甲申日庚午时子辰年月防印亥卯年月身旺俱贵寅戌防伤' },
  { hourGanZhi: '庚午', dayZhi: '申', verdict: '子辰年月印亥卯年月身旺俱贵，寅戌防伤', quote: '甲申日庚午时子辰年月防印亥卯年月身旺俱贵寅戌防伤' },
  { hourGanZhi: '庚午', dayZhi: '戌', test: (_ps, mz) => ['辰', '戌'].includes(mz), verdict: '生辰戌月敦厚不贵则富', quote: '甲戌日庚午时生辰戌月敦厚不贵则富丑月行火土运金紫' },
  { hourGanZhi: '庚午', dayZhi: '戌', test: (_ps, mz) => mz === '丑', verdict: '丑月行火土运金紫', quote: '甲戌日庚午时生辰戌月敦厚不贵则富丑月行火土运金紫' },
  { hourGanZhi: '庚午', dayZhi: '戌', verdict: '辰戌月敦厚不贵则富', quote: '甲戌日庚午时生辰戌月敦厚不贵则富丑月行火土运金紫' },


  // ── 六甲日辛未时：官星坐贵最为奇，月逢金气须荣贵 ──
  { hourGanZhi: '辛未', dayZhi: '*', verdict: '官星坐贵最为奇，月逢金气须荣贵', quote: '六甲日生辛未时　官星坐贵最为竒月逢金气须荣贵　财' },
  { hourGanZhi: '辛未', dayZhi: '*', verdict: '时贵逢官：甲见辛为官，未有天乙贵己为财未中（丁余气）', quote: '甲日辛未时时贵逢官甲见辛为官未有天乙贵己为财未中' },
  { hourGanZhi: '辛未', dayZhi: '子', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月土金地方文贵显达', quote: '甲子日辛未时辰戌丑未及巳酉月土金地方文贵显逹' },
  { hourGanZhi: '辛未', dayZhi: '子', test: (_ps, mz) => ['巳', '酉'].includes(mz), verdict: '巳酉月土金地方文贵显达', quote: '甲子日辛未时辰戌丑未及巳酉月土金地方文贵显逹' },
  { hourGanZhi: '辛未', dayZhi: '子', verdict: '辰戌丑未及巳酉月土金地方文贵显达', quote: '甲子日辛未时辰戌丑未及巳酉月土金地方文贵显逹' },
  { hourGanZhi: '辛未', dayZhi: '寅', test: (_ps, mz) => ['寅', '申'].includes(mz), verdict: '寅申月贵', quote: '甲寅日辛未时寅申月贵纯酉丑年月大贵【神白经云】金' },
  { hourGanZhi: '辛未', dayZhi: '寅', test: (_ps, mz) => ['酉', '丑'].includes(mz), verdict: '纯酉丑年月大贵', quote: '甲寅日辛未时寅申月贵纯酉丑年月大贵【神白经云】金' },
  { hourGanZhi: '辛未', dayZhi: '寅', verdict: '寅申月贵，纯酉丑年月大贵', quote: '甲寅日辛未时寅申月贵纯酉丑年月大贵【神白经云】金' },
  { hourGanZhi: '辛未', dayZhi: '辰', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月富', quote: '甲辰日辛未时辰戌丑未月富己酉丑子年月贵' },
  { hourGanZhi: '辛未', dayZhi: '辰', test: (_ps, mz) => ['巳', '酉', '丑', '子'].includes(mz), verdict: '己酉丑子年月贵', quote: '甲辰日辛未时辰戌丑未月富己酉丑子年月贵' },
  { hourGanZhi: '辛未', dayZhi: '辰', verdict: '辰戌丑未月富，己酉丑子年月贵', quote: '甲辰日辛未时辰戌丑未月富己酉丑子年月贵' },
  { hourGanZhi: '辛未', dayZhi: '午', seasons: ['春'], verdict: '春吉', quote: '甲午日辛未时春吉夏凶秋身弱难任官禄冬贵【一云】高' },
  { hourGanZhi: '辛未', dayZhi: '午', seasons: ['夏'], verdict: '夏凶', quote: '甲午日辛未时春吉夏凶秋身弱难任官禄冬贵【一云】高' },
  { hourGanZhi: '辛未', dayZhi: '午', seasons: ['秋'], verdict: '秋身弱难任官禄', quote: '甲午日辛未时春吉夏凶秋身弱难任官禄冬贵【一云】高' },
  { hourGanZhi: '辛未', dayZhi: '午', seasons: ['冬'], verdict: '冬贵', quote: '甲午日辛未时春吉夏凶秋身弱难任官禄冬贵【一云】高' },
  { hourGanZhi: '辛未', dayZhi: '午', verdict: '春吉夏凶秋身弱难任官禄冬贵', quote: '甲午日辛未时春吉夏凶秋身弱难任官禄冬贵【一云】高' },
  { hourGanZhi: '辛未', dayZhi: '申', seasons: ['春'], verdict: '春吉', quote: '甲申日辛未时春吉夏辛苦秋显逹冬根基别立贵子丑月大' },
  { hourGanZhi: '辛未', dayZhi: '申', seasons: ['夏'], verdict: '夏辛苦', quote: '甲申日辛未时春吉夏辛苦秋显逹冬根基别立贵子丑月大' },
  { hourGanZhi: '辛未', dayZhi: '申', seasons: ['秋'], verdict: '秋显达', quote: '甲申日辛未时春吉夏辛苦秋显逹冬根基别立贵子丑月大' },
  { hourGanZhi: '辛未', dayZhi: '申', seasons: ['冬'], verdict: '冬根基别立，子丑月大贵', quote: '甲申日辛未时春吉夏辛苦秋显逹冬根基别立贵子丑月大' },
  { hourGanZhi: '辛未', dayZhi: '申', verdict: '春吉夏辛苦秋显达冬根基别立贵', quote: '甲申日辛未时春吉夏辛苦秋显逹冬根基别立贵子丑月大' },
  { hourGanZhi: '辛未', dayZhi: '戌', verdict: '先刑后贵，寅卯酉丑年月贵子申年月位至贵', quote: '甲戌日辛未时先刑后贵寅卯酉丑年月贵子申年月位至贵' },

  // ── 六甲日壬申时：明伤暗鬼坐其身，柱无丙戊秋冬旺 ──
  { hourGanZhi: '壬申', dayZhi: '*', test: (ps) => !ganOf(ps, '丙') && !ganOf(ps, '戊'), verdict: '明伤暗鬼坐其身，柱无丙戊秋冬旺', quote: '六甲生时遇壬申　明伤暗鬼坐其身柱无丙戊秋冬旺　坎' },
  { hourGanZhi: '壬申', dayZhi: '*', verdict: '甲木絶在申：申土壬水长生庚金建禄，明枭暗鬼', quote: '甲日壬申时甲木絶在申申土壬水长生庚金建禄明枭暗鬼' },
  { hourGanZhi: '壬申', dayZhi: '子', test: (_ps, mz) => ['申', '子', '辰', '亥'].includes(mz), verdict: '申子辰亥月水泛木漂移根换叶，玉堂金马之贵', quote: '甲子日壬申时申子辰亥月水泛木漂移根换叶玉堂金马之' },
  { hourGanZhi: '壬申', dayZhi: '子', verdict: '申子辰亥月水泛木漂移根换叶', quote: '甲子日壬申时申子辰亥月水泛木漂移根换叶玉堂金马之' },
  { hourGanZhi: '壬申', dayZhi: '寅', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月勾陈得位', quote: '甲寅日壬申时旺中有失辰戌丑未月勾陈得位寅午戌月偏' },
  { hourGanZhi: '壬申', dayZhi: '寅', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月偏', quote: '甲寅日壬申时旺中有失辰戌丑未月勾陈得位寅午戌月偏' },
  { hourGanZhi: '壬申', dayZhi: '寅', verdict: '旺中有失，辰戌丑未月勾陈得位', quote: '甲寅日壬申时旺中有失辰戌丑未月勾陈得位寅午戌月偏' },
  { hourGanZhi: '壬申', dayZhi: '辰', test: (_ps, mz) => ['寅', '辰'].includes(mz), verdict: '寅辰年月文章显贵，透丙戌尤美', quote: '甲辰日壬申时寅辰年月文章显贵透丙戌尤美' },
  { hourGanZhi: '壬申', dayZhi: '辰', verdict: '寅辰年月文章显贵', quote: '甲辰日壬申时寅辰年月文章显贵透丙戌尤美' },
  { hourGanZhi: '壬申', dayZhi: '午', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '申子辰月改姓更宗敦厚之命', quote: '甲午日壬申时申子辰月改姓更宗敦厚之命午月贵【一云' },
  { hourGanZhi: '壬申', dayZhi: '午', test: (_ps, mz) => mz === '午', verdict: '午月贵', quote: '甲午日壬申时申子辰月改姓更宗敦厚之命午月贵【一云' },
  { hourGanZhi: '壬申', dayZhi: '午', verdict: '申子辰月改姓更宗敦厚之命', quote: '甲午日壬申时申子辰月改姓更宗敦厚之命午月贵【一云' },
  { hourGanZhi: '壬申', dayZhi: '申', test: (_ps, mz) => mz === '寅', verdict: '寅月身煞两停', quote: '甲申日壬申时寅月身煞两停卯月以刃合煞俱贵子辰年月' },
  { hourGanZhi: '壬申', dayZhi: '申', test: (_ps, mz) => mz === '卯', verdict: '卯月以刃合煞俱贵', quote: '甲申日壬申时寅月身煞两停卯月以刃合煞俱贵子辰年月' },
  { hourGanZhi: '壬申', dayZhi: '申', test: (_ps, mz) => ['子', '辰'].includes(mz), verdict: '子辰年月（印）', quote: '甲申日壬申时寅月身煞两停卯月以刃合煞俱贵子辰年月' },
  { hourGanZhi: '壬申', dayZhi: '申', verdict: '寅月身煞两停卯月刃合煞俱贵', quote: '甲申日壬申时寅月身煞两停卯月以刃合煞俱贵子辰年月' },
  { hourGanZhi: '壬申', dayZhi: '戌', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月衣锦有成', quote: '甲戌日壬申时辰戌丑未月衣锦有成亥月学堂寅月建禄俱' },
  { hourGanZhi: '壬申', dayZhi: '戌', test: (_ps, mz) => ['亥', '寅'].includes(mz), verdict: '亥月学堂寅月建禄俱贵', quote: '甲戌日壬申时辰戌丑未月衣锦有成亥月学堂寅月建禄俱' },
  { hourGanZhi: '壬申', dayZhi: '戌', verdict: '辰戌丑未月衣锦有成，亥月学堂寅月建禄', quote: '甲戌日壬申时辰戌丑未月衣锦有成亥月学堂寅月建禄俱' },


  // ── 六甲日癸酉时：暗官明印未希奇，柱中有火无刑破 ──
  { hourGanZhi: '癸酉', dayZhi: '*', verdict: '暗官明印未希奇，柱中有火无刑破元', quote: '六甲日生时癸酉　暗官明印未希竒柱中有火无刑破　元' },
  { hourGanZhi: '癸酉', dayZhi: '*', verdict: '胎生元命：甲木酉上受胎，明癸为印暗（辛为官）', quote: '甲日癸酉时胎生元命甲木酉上受胎为甲生气明癸为印暗' },
  { hourGanZhi: '癸酉', dayZhi: '子', test: (ps, mz) => mz === '酉' && !ganOf(ps, '庚'), verdict: '酉月官纯贵', quote: '甲子日癸酉时春生木旺酉月官纯贵若混之以煞或煞多柱' },
  { hourGanZhi: '癸酉', dayZhi: '子', seasons: ['春'], verdict: '春生木旺', quote: '甲子日癸酉时春生木旺酉月官纯贵若混之以煞或煞多柱' },
  { hourGanZhi: '癸酉', dayZhi: '子', verdict: '春生木旺，酉月官纯贵；混煞煞多（减贵）', quote: '甲子日癸酉时春生木旺酉月官纯贵若混之以煞或煞多柱' },
  { hourGanZhi: '癸酉', dayZhi: '寅', seasons: ['春'], verdict: '春生寿', quote: '甲寅日癸酉时春生寿夏反覆秋性不定多凶冬平常丑未月' },
  { hourGanZhi: '癸酉', dayZhi: '寅', seasons: ['夏'], verdict: '夏反覆', quote: '甲寅日癸酉时春生寿夏反覆秋性不定多凶冬平常丑未月' },
  { hourGanZhi: '癸酉', dayZhi: '寅', seasons: ['秋'], verdict: '秋性不定多凶', quote: '甲寅日癸酉时春生寿夏反覆秋性不定多凶冬平常丑未月' },
  { hourGanZhi: '癸酉', dayZhi: '寅', seasons: ['冬'], verdict: '冬平常', quote: '甲寅日癸酉时春生寿夏反覆秋性不定多凶冬平常丑未月' },
  { hourGanZhi: '癸酉', dayZhi: '寅', test: (_ps, mz) => ['丑', '未'].includes(mz), verdict: '丑未月（贵）', quote: '甲寅日癸酉时春生寿夏反覆秋性不定多凶冬平常丑未月' },
  { hourGanZhi: '癸酉', dayZhi: '寅', verdict: '春生寿夏反覆秋性不定多凶冬平常', quote: '甲寅日癸酉时春生寿夏反覆秋性不定多凶冬平常丑未月' },
  { hourGanZhi: '癸酉', dayZhi: '辰', test: (_ps, mz) => ['子', '戌'].includes(mz), verdict: '子戌年月有财有官贵', quote: '甲辰日癸酉时子戌年月有财有官贵' },
  { hourGanZhi: '癸酉', dayZhi: '辰', verdict: '子戌年月有财有官贵', quote: '甲辰日癸酉时子戌年月有财有官贵' },
  { hourGanZhi: '癸酉', dayZhi: '午', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '寅午戌月行东北方郎官', quote: '甲午日癸酉时主孤生寅午戌月行东北方郎官' },
  { hourGanZhi: '癸酉', dayZhi: '午', verdict: '主孤', quote: '甲午日癸酉时主孤生寅午戌月行东北方郎官' },
  { hourGanZhi: '癸酉', dayZhi: '申', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉年月多夭', quote: '甲申日癸酉时平常通火气月行南运富贵申酉年月多夭有' },
  { hourGanZhi: '癸酉', dayZhi: '申', verdict: '平常通火气月行南运富贵', quote: '甲申日癸酉时平常通火气月行南运富贵申酉年月多夭有' },
  { hourGanZhi: '癸酉', dayZhi: '戌', test: (_ps, mz) => ['子', '戌'].includes(mz), verdict: '子戌年月文章显贵', quote: '甲戌日癸酉时子戌年月文章显贵子午月不贵卽富' },
  { hourGanZhi: '癸酉', dayZhi: '戌', test: (_ps, mz) => ['子', '午'].includes(mz), verdict: '子午月不贵即富', quote: '甲戌日癸酉时子戌年月文章显贵子午月不贵卽富' },
  { hourGanZhi: '癸酉', dayZhi: '戌', verdict: '子戌年月文章显贵，子午月不贵即富', quote: '甲戌日癸酉时子戌年月文章显贵子午月不贵卽富' },

  // ── 六甲日甲戌时：木遭火局气不舒，为人好善福平常 ──
  { hourGanZhi: '甲戌', dayZhi: '*', verdict: '木遭火局气不舒，为人好善福平常', quote: '六甲日生时甲戌　木遭火局气不舒为人好善福平常　父' },
  { hourGanZhi: '甲戌', dayZhi: '*', verdict: '甲用丙为食辛为官，戌上食神入火局辛有余气', quote: '甲日甲戌时甲用丙为食辛为官戌上食神入火局辛有余气' },
  { hourGanZhi: '甲戌', dayZhi: '子', seasons: ['春'], verdict: '春寿', quote: '甲子日甲戌时春寿夏暴秋贵冬移根换叶柱见纯亥夹角虽' },
  { hourGanZhi: '甲戌', dayZhi: '子', seasons: ['夏'], verdict: '夏暴', quote: '甲子日甲戌时春寿夏暴秋贵冬移根换叶柱见纯亥夹角虽' },
  { hourGanZhi: '甲戌', dayZhi: '子', seasons: ['秋'], verdict: '秋贵', quote: '甲子日甲戌时春寿夏暴秋贵冬移根换叶柱见纯亥夹角虽' },
  { hourGanZhi: '甲戌', dayZhi: '子', seasons: ['冬'], verdict: '冬移根换叶', quote: '甲子日甲戌时春寿夏暴秋贵冬移根换叶柱见纯亥夹角虽' },
  { hourGanZhi: '甲戌', dayZhi: '子', verdict: '春寿夏暴秋贵冬移根换叶', quote: '甲子日甲戌时春寿夏暴秋贵冬移根换叶柱见纯亥夹角虽' },
  { hourGanZhi: '甲戌', dayZhi: '寅', verdict: '比肩争禄木气遭焚，四十后渐不如前', quote: '甲寅日甲戌时比肩争禄木气遭焚四十后渐不如前甲丙申' },
  { hourGanZhi: '甲戌', dayZhi: '辰', verdict: '财源稳厚多凶，春月金火运官至六品', quote: '甲辰日甲戌时财源稳厚多凶春月金火运官至六品' },
  { hourGanZhi: '甲戌', dayZhi: '午', seasons: ['春'], verdict: '春生贵人扶持', quote: '甲午日甲戌时春生贵人扶持夏背禄逐马冬印绶吉纯寅年' },
  { hourGanZhi: '甲戌', dayZhi: '午', seasons: ['夏'], verdict: '夏背禄逐马', quote: '甲午日甲戌时春生贵人扶持夏背禄逐马冬印绶吉纯寅年' },
  { hourGanZhi: '甲戌', dayZhi: '午', seasons: ['冬'], verdict: '冬印绶吉', quote: '甲午日甲戌时春生贵人扶持夏背禄逐马冬印绶吉纯寅年' },
  { hourGanZhi: '甲戌', dayZhi: '午', verdict: '春生贵人扶持夏背禄逐马冬印绶吉', quote: '甲午日甲戌时春生贵人扶持夏背禄逐马冬印绶吉纯寅年' },
  { hourGanZhi: '甲戌', dayZhi: '申', verdict: '夹酉官贵但身孤发亦不久，春生木土运贵', quote: '甲申日甲戌时夹酉官贵但身孤发亦不久春生木土运贵' },
  { hourGanZhi: '甲戌', dayZhi: '戌', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月（背禄逐马减凶）', quote: '甲戌日甲戌时背禄逐马平常秋生官煞有气贵辰戌丑未月' },
  { hourGanZhi: '甲戌', dayZhi: '戌', seasons: ['秋'], verdict: '秋生官煞有气贵', quote: '甲戌日甲戌时背禄逐马平常秋生官煞有气贵辰戌丑未月' },
  { hourGanZhi: '甲戌', dayZhi: '戌', verdict: '背禄逐马平常', quote: '甲戌日甲戌时背禄逐马平常秋生官煞有气贵辰戌丑未月' },

  // ── 六甲日乙亥时：羊刃反伤为祸害，财官辛戊不相逢 ──
  { hourGanZhi: '乙亥', dayZhi: '*', test: (ps) => !ganOf(ps, '辛') && !ganOf(ps, '戊'), verdict: '羊刃反伤为祸害，财官辛戊不相逢', quote: '六甲日生时乙亥　羊刃反伤为祸害财官辛戊不相逢　只' },
  { hourGanZhi: '乙亥', dayZhi: '*', verdict: '甲木亥上长生有旺乙为刃尅，学堂壬为倒食', quote: '甲日乙亥时甲木亥上长生有旺乙为刃制尅学堂壬为倒食' },
  { hourGanZhi: '乙亥', dayZhi: '子', test: (_ps, mz) => mz === '申', verdict: '申月煞旺合刃权贵（成趋干格）', quote: '甲子日乙亥时成趋干格贵如生申月煞旺合刃权贵酉月正' },
  { hourGanZhi: '乙亥', dayZhi: '子', test: (_ps, mz) => mz === '酉', verdict: '酉月正官（贵）', quote: '甲子日乙亥时成趋干格贵如生申月煞旺合刃权贵酉月正' },
  { hourGanZhi: '乙亥', dayZhi: '子', verdict: '成趋干格贵', quote: '甲子日乙亥时成趋干格贵如生申月煞旺合刃权贵酉月正' },
  { hourGanZhi: '乙亥', dayZhi: '寅', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '辰戌丑未月富', quote: '甲寅日乙亥时辰戌丑未月富申酉月贵冬平常若寅亥月髙' },
  { hourGanZhi: '乙亥', dayZhi: '寅', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉月贵', quote: '甲寅日乙亥时辰戌丑未月富申酉月贵冬平常若寅亥月髙' },
  { hourGanZhi: '乙亥', dayZhi: '寅', seasons: ['冬'], verdict: '冬平常', quote: '甲寅日乙亥时辰戌丑未月富申酉月贵冬平常若寅亥月髙' },
  { hourGanZhi: '乙亥', dayZhi: '寅', test: (_ps, mz) => ['寅', '亥'].includes(mz), verdict: '寅亥月高', quote: '甲寅日乙亥时辰戌丑未月富申酉月贵冬平常若寅亥月髙' },
  { hourGanZhi: '乙亥', dayZhi: '寅', verdict: '辰戌丑未月富申酉月贵冬平常', quote: '甲寅日乙亥时辰戌丑未月富申酉月贵冬平常若寅亥月髙' },
  { hourGanZhi: '乙亥', dayZhi: '辰', test: (_ps, mz) => mz === '酉', verdict: '酉月正官最贵', quote: '甲辰日乙亥时酉月正官最贵辰戌丑未及寅亥年月俱吉' },
  { hourGanZhi: '乙亥', dayZhi: '辰', test: (_ps, mz) => ['辰', '戌', '丑', '未', '寅', '亥'].includes(mz), verdict: '辰戌丑未及寅亥年月俱吉', quote: '甲辰日乙亥时酉月正官最贵辰戌丑未及寅亥年月俱吉' },
  { hourGanZhi: '乙亥', dayZhi: '辰', verdict: '酉月正官最贵，辰戌丑未寅亥年月俱吉', quote: '甲辰日乙亥时酉月正官最贵辰戌丑未及寅亥年月俱吉' },
  { hourGanZhi: '乙亥', dayZhi: '午', test: (_ps, mz) => mz === '卯', verdict: '卯月羊刃刑并骨肉，身弱不得善终', quote: '甲午日乙亥时卯月羊刃刑并骨肉身弱不得善终春生贵为' },
  { hourGanZhi: '乙亥', dayZhi: '午', seasons: ['春'], verdict: '春生贵', quote: '甲午日乙亥时卯月羊刃刑并骨肉身弱不得善终春生贵为' },
  { hourGanZhi: '乙亥', dayZhi: '午', verdict: '卯月羊刃刑并骨肉身弱不得善终，春生贵', quote: '甲午日乙亥时卯月羊刃刑并骨肉身弱不得善终春生贵为' },
  { hourGanZhi: '乙亥', dayZhi: '申', test: (_ps, mz) => mz === '亥', verdict: '亥月学问有成贵为风宪', quote: '甲申日乙亥时亥月学问有成贵为风宪申酉月先贫后富子' },
  { hourGanZhi: '乙亥', dayZhi: '申', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉月先贫后富', quote: '甲申日乙亥时亥月学问有成贵为风宪申酉月先贫后富子' },
  { hourGanZhi: '乙亥', dayZhi: '申', verdict: '亥月学问有成贵为风宪，申酉月先贫后富', quote: '甲申日乙亥时亥月学问有成贵为风宪申酉月先贫后富子' },
  { hourGanZhi: '乙亥', dayZhi: '戌', seasons: ['春', '冬'], verdict: '春冬生富', quote: '甲戌日乙亥时春冬生富土厚地方显贵夏劳力不聚财秋平' },
  { hourGanZhi: '乙亥', dayZhi: '戌', seasons: ['夏'], verdict: '夏劳力不聚财', quote: '甲戌日乙亥时春冬生富土厚地方显贵夏劳力不聚财秋平' },
  { hourGanZhi: '乙亥', dayZhi: '戌', seasons: ['秋'], verdict: '秋平常', quote: '甲戌日乙亥时春冬生富土厚地方显贵夏劳力不聚财秋平' },
  { hourGanZhi: '乙亥', dayZhi: '戌', verdict: '春冬生富土厚地方显贵', quote: '甲戌日乙亥时春冬生富土厚地方显贵夏劳力不聚财秋平' },
];

export function assessJiaRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '甲' || !JIA_DAY_ZHIS.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = JIA_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length) return null;
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: p.zhi } : p));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}

// B1835（三百八十九）六己日十二时断（卷九 L3652~L3917，12 段，
// 预估 ~230 条）。口径：己日主 × 时柱（甲子/乙丑/丙寅/丁卯/戊辰/
// 己巳/庚午/辛未/壬申/癸酉/甲戌/乙亥）。匹配：同 dayZhi 条件条
// first-match（特异前置），无命中落段总纲（dayZhi '*'）。
// 标题笔误登记：底本「六已日」「六巳日」形近混用（已/巳/己），
// 按内文己日主归「六己日」；「六巳日午时断」等后六段标题省时干，
// 按十二时序补齐（庚午/辛未/壬申/癸酉/甲戌/乙亥）；c10 己丑日条
// 原文「己丑日癸亥时」按时柱周期归癸酉段（底本刻误，诚实登记）。
// 不实装（诚实登记）：命例引证（【】块：于慎行/何寛/沈链/孙继皋/
// 蒋状元/秦耀/万世德/尹台/崔铣/刘钥/公鼐/岳元声/魏谦吉/萧良誉/
// 靳贵/熊浃/沈应时/商辂/袁状/毕锵/瞿景淳/林茂达/杨思忠/罗朝国/
// 马士英/毛钢/谈相/丁士美/舒芬/叶有声/周广/庄仁春/髙钦舜/李廷机/
// 傅应祯/罗瑶/俞大猷/戴时中/孙忠烈/王状/周继昌/王正国/陈益/李克斋/
// 宋景/严讷/秦尚/沈应文/吴一琴/赵标/金幼孜/戚继光/沈懋学/李西涯/
// 崔东洲/黄佐/蔡白石/李旻/董芬/应槚/黄穆/建文君/杨兆/林廷玉/
// 康太和/赵子昻/翁正春/李植/倪嘉庆/袁福征/宋开春/吕调阳/路通/
// 史道/呉山/孙继皋/刘光济/刘詧/萧良誉等 100+ 例）、【一云】/
// 【神白经云】异说引注、诗诀收束局名 12 局（气冲牛斗/时上偏官/
// 虎标标名/偏官偏印/翠竹绯桃/火旺金神/日禄归时/时库官星/鸾鳯栖梧/
// 食神生财/秋叶经霜/鱼入深潭——格意已并入段总纲 verdict）、行运
// 吉凶细则（verdict 括注除外）。
// ===================================================================

const JI_DAY_ZHIS = ['丑', '卯', '巳', '未', '酉', '亥'];

export const JI_RI_SHIDUAN_RULES: readonly RishiduanRule[] = [
  // ── 六己日甲子时：明官暗财，通月气富贵（气冲牛斗局）──
  { hourGanZhi: '甲子', dayZhi: '*', verdict: '明官暗财（己用甲为官癸为财辛为食，子为天乙贵人；身有倚托通月气富贵，不身旺行土气运亦好）', quote: '六已日生时甲子明见官星暗有财' },
  { hourGanZhi: '甲子', dayZhi: '丑', test: (_ps, mz) => ['午', '寅'].includes(mz), verdict: '化贵夭折（午寅年月）', quote: '己丑日甲子时化贵午寅年月夭折' },
  { hourGanZhi: '甲子', dayZhi: '丑', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '通土气月贵', quote: '通土气月贵' },
  { hourGanZhi: '甲子', dayZhi: '丑', test: (ps) => ps[1]?.gan === '甲', verdict: '忌甲寅月贵中恶死', quote: '忌甲寅月贵中恶死' },
  { hourGanZhi: '甲子', dayZhi: '丑', test: (ps, mz) => ps[1]?.gan === '丁' && mz === '未', verdict: '丁未月受刑', quote: '丁未月受刑' },
  { hourGanZhi: '甲子', dayZhi: '丑', test: (_ps, mz) => mz === '丑', verdict: '丁丑月破祖失乡恶死', quote: '丁丑月破祖失鄕恶死' },
  { hourGanZhi: '甲子', dayZhi: '卯', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '先破祖后旺贵', quote: '己卯日甲子时先破祖后旺或旺中有伤辰戌丑未月贵' },
  { hourGanZhi: '甲子', dayZhi: '卯', test: (_ps, mz) => mz === '午', verdict: '午身旺子聚贵', quote: '午身旺子聚贵' },
  { hourGanZhi: '甲子', dayZhi: '卯', test: (_ps, mz) => mz === '亥', verdict: '亥官长生俱大贵', quote: '亥官长生俱大贵' },
  { hourGanZhi: '甲子', dayZhi: '卯', test: (_ps, mz) => mz === '巳', verdict: '忌己巳月破败防死', quote: '忌己巳月破败防死' },
  { hourGanZhi: '甲子', dayZhi: '卯', test: (_ps, mz) => mz === '申', verdict: '忌庚申月血光恶死', quote: '庚申月血光恶死' },
  { hourGanZhi: '甲子', dayZhi: '卯', test: (_ps, mz) => mz === '子', verdict: '忌壬子月刑害死', quote: '壬子月刑害死' },
  { hourGanZhi: '甲子', dayZhi: '巳', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '风宪三品（行水木运）', quote: '己巳日庚子时辰戌丑未月风宪三品要行水木运' }, // 底本串行刻误（甲子段内文写庚子时），按段收录
  { hourGanZhi: '甲子', dayZhi: '巳', test: (_ps, mz) => ['子', '寅'].includes(mz), verdict: '东南运贵显', quote: '子寅年月东南运贵显' },
  { hourGanZhi: '甲子', dayZhi: '巳', test: (ps) => ps[1]?.gan === '壬', verdict: '忌壬寅月受刑', quote: '忌壬寅月受刑' }, // 语料原文即「忌壬寅月」
  { hourGanZhi: '甲子', dayZhi: '巳', test: (_ps, mz) => mz === '未', verdict: '忌乙未月刑伤', quote: '忌乙未月刑伤' },
  { hourGanZhi: '甲子', dayZhi: '巳', test: (_ps, mz) => mz === '酉', verdict: '忌癸酉月夭', quote: '忌癸酉月夭' },
  { hourGanZhi: '甲子', dayZhi: '未', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '身坐官库吉', quote: '己未日甲子时髙身坐官库辰戌丑未月吉' },
  { hourGanZhi: '甲子', dayZhi: '未', test: (_ps, mz) => ['寅', '亥'].includes(mz), verdict: '官旺文章振发贵显易成', quote: '寅亥月官旺文章振发贵显易成' },
  { hourGanZhi: '甲子', dayZhi: '未', test: (_ps, mz) => mz === '丑', verdict: '己丑文贵晚成', quote: '已丑文贵晚成' },
  { hourGanZhi: '甲子', dayZhi: '未', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '寅卯贫下', quote: '寅卯贫下' },
  { hourGanZhi: '甲子', dayZhi: '未', test: (ps) => ps[1]?.gan === '甲', verdict: '忌甲申月身不完死', quote: '忌甲申月身不完死' },
  { hourGanZhi: '甲子', dayZhi: '未', test: (ps) => ps[1]?.gan === '丙', verdict: '忌丙子月孤贫', quote: '丙子月孤贫' },
  { hourGanZhi: '甲子', dayZhi: '未', test: (_ps, mz) => mz === '丑', verdict: '忌丁丑月刑害', quote: '丁丑月刑害' },
  { hourGanZhi: '甲子', dayZhi: '酉', test: (_ps, mz) => ['寅', '申', '午', '未', '丑'].includes(mz), verdict: '文贵风宪', quote: '己酉日甲子时寅申午未丑年月文贵风宪' },
  { hourGanZhi: '甲子', dayZhi: '酉', test: (_ps, mz) => mz === '午', verdict: '午月东北运极品', quote: '午月东北运极品' },
  { hourGanZhi: '甲子', dayZhi: '酉', test: (ps, mz) => ps[1]?.gan === '庚' && mz === '寅', verdict: '忌庚寅年破败恶死', quote: '忌庚寅年破败恶死' },
  { hourGanZhi: '甲子', dayZhi: '酉', test: (_ps, mz) => mz === '巳', verdict: '忌己巳月防恶', quote: '己巳月防恶' },
  { hourGanZhi: '甲子', dayZhi: '酉', test: (_ps, mz) => mz === '戌', verdict: '忌戊戌月孤单血死', quote: '戊戌月孤单血死' },
  { hourGanZhi: '甲子', dayZhi: '亥', test: (_ps, mz) => ['春', '夏'].includes(SEASON[mz]), verdict: '财官生旺吉', quote: '己亥日甲子时春夏财官生旺吉' },
  { hourGanZhi: '甲子', dayZhi: '亥', test: (_ps, mz) => ['秋', '冬'].includes(SEASON[mz]), verdict: '背禄逐马（秋冬四季）', quote: '秋冬四季背禄逐马' },
  { hourGanZhi: '甲子', dayZhi: '亥', test: (_ps, mz) => mz === '寅', verdict: '寅月金火运郎官', quote: '防寅月金火运郎官' },
  { hourGanZhi: '甲子', dayZhi: '亥', test: (_ps, mz) => mz === '午', verdict: '午月东北运金紫', quote: '午月东北运金紫' },
  { hourGanZhi: '甲子', dayZhi: '亥', test: (ps) => ps[1]?.gan === '壬', verdict: '忌壬寅月恶死', quote: '忌壬寅月恶死' },
  { hourGanZhi: '甲子', dayZhi: '亥', test: (_ps, mz) => mz === '申', verdict: '忌壬申月孤贫遭刑', quote: '壬申月孤贫遭刑' },
  { hourGanZhi: '甲子', dayZhi: '亥', test: (_ps, mz) => mz === '酉', verdict: '忌癸酉月破败', quote: '癸酉月破败' },
  // ── 六己日乙丑时：专财逢鬼，身旺贵（时上偏官局）──
  { hourGanZhi: '乙丑', dayZhi: '*', verdict: '专财逢鬼（丑上明乙为鬼暗癸为财；身旺有倚托贵，通运亦吉；鬼旺身衰不能任者衣禄平常）', quote: '巳日乙丑时专财逢鬼' },
  { hourGanZhi: '乙丑', dayZhi: '丑', test: (_ps, mz) => mz === '卯', verdict: '时上偏官武职都阃（卯月金水运六七品贵）', quote: '己丑日乙丑时时上偏官居武职都阃' },
  { hourGanZhi: '乙丑', dayZhi: '卯', test: (_ps, mz) => ['子', '申'].includes(mz), verdict: '子申月金土运侯伯', quote: '己卯日乙丑时子申月行金土运侯伯' },
  { hourGanZhi: '乙丑', dayZhi: '卯', test: (_ps, mz) => ['巳', '酉', '丑', '戌'].includes(mz), verdict: '年月俱吉', quote: '巳酉丑戌年月俱吉' },
  { hourGanZhi: '乙丑', dayZhi: '巳', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '偏官格无酉戌字文进贵命', quote: '己巳日乙丑时寅卯月偏官格无酉戌字文进贵命' },
  { hourGanZhi: '乙丑', dayZhi: '巳', test: (ps) => !zhiOf(ps, '酉') && !zhiOf(ps, '戌'), verdict: '无酉戌字文进贵命', quote: '无酉戌字文进贵命' },
  { hourGanZhi: '乙丑', dayZhi: '未', test: (_ps, mz) => ['卯', '午'].includes(mz), verdict: '金神入火乡西南运贵', quote: '己未日乙丑时卯午年月金神入火鄕西南运贵' },
  { hourGanZhi: '乙丑', dayZhi: '未', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '四季全大贵', quote: '辰戌四季全大贵' },
  { hourGanZhi: '乙丑', dayZhi: '未', test: (ps) => ganOf(ps, '丁') && ganOf(ps, '辛'), verdict: '干透丁辛纯阴亦贵', quote: '干透丁辛纯阴亦贵' },
  { hourGanZhi: '乙丑', dayZhi: '酉', test: (_ps, mz) => mz === '卯', verdict: '卯月偏官贵', quote: '己酉日乙丑时卯月偏官' },
  { hourGanZhi: '乙丑', dayZhi: '酉', test: (_ps, mz) => mz === '辰', verdict: '辰月财煞贵', quote: '辰月财煞贵' },
  { hourGanZhi: '乙丑', dayZhi: '酉', test: (_ps, mz) => ['申', '酉'].includes(mz), verdict: '申酉伤官伤尽贵', quote: '申酉伤官伤尽' },
  { hourGanZhi: '乙丑', dayZhi: '酉', test: (_ps, mz) => ['巳', '午'].includes(mz), verdict: '巳午印绶俱贵', quote: '巳午印绶俱贵' },
  { hourGanZhi: '乙丑', dayZhi: '酉', test: (_ps, mz) => ['丑', '戌'].includes(mz), verdict: '丑戌亦贵', quote: '丑戌亦贵' },
  { hourGanZhi: '乙丑', dayZhi: '亥', test: (_ps, mz) => mz === '卯', verdict: '卯月大贵', quote: '己亥日乙丑时卯月大贵' },
  { hourGanZhi: '乙丑', dayZhi: '亥', test: (_ps, mz) => mz === '申', verdict: '申月水木运风宪方面', quote: '申月水木运风宪方面' },
  // ── 六己日丙寅时：官印生旺，通木局月气大贵（虎标标名局）──
  { hourGanZhi: '丙寅', dayZhi: '*', verdict: '官印生旺（己用甲为官丙为印，寅上甲旺丙生；无破通木局月气大贵，喜行木火不宜金水，岁君同）', quote: '巳日丙寅时官印生旺' },
  { hourGanZhi: '丙寅', dayZhi: '丑', seasons: ['春'], verdict: '春官旺', quote: '己丑日丙寅时春官旺' },
  { hourGanZhi: '丙寅', dayZhi: '丑', seasons: ['夏'], verdict: '夏印旺', quote: '夏印旺' },
  { hourGanZhi: '丙寅', dayZhi: '丑', seasons: ['秋'], verdict: '秋既济', quote: '秋既济' },
  { hourGanZhi: '丙寅', dayZhi: '丑', seasons: ['冬'], verdict: '冬平', quote: '冬平' },
  { hourGanZhi: '丙寅', dayZhi: '丑', test: (_ps, mz) => ['辰', '戌'].includes(mz), verdict: '文贵显达', quote: '辰戌年月文贵显达' },
  { hourGanZhi: '丙寅', dayZhi: '丑', test: (ps) => zhiCount(ps, '丑') >= 3, verdict: '纯丑寿高', quote: '纯丑寿髙' },
  { hourGanZhi: '丙寅', dayZhi: '丑', test: (_ps, mz) => mz === '戌', verdict: '戌月木火运五六品贵', quote: '戌月木火运五六品贵' },
  { hourGanZhi: '丙寅', dayZhi: '卯', test: (_ps, mz) => ['午', '辰'].includes(mz), verdict: '文章显达大贵', quote: '己卯日丙寅时午辰年月文章显达大贵' },
  { hourGanZhi: '丙寅', dayZhi: '卯', test: (_ps, mz) => ['寅', '午'].includes(mz), verdict: '官至三品', quote: '寅午官至三品' },
  { hourGanZhi: '丙寅', dayZhi: '巳', test: (_ps, mz) => mz === '寅', verdict: '先刑后旺正官格文章显贵', quote: '己巳日丙寅时先刑后旺寅月正官格文章显贵' },
  { hourGanZhi: '丙寅', dayZhi: '巳', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '水运贵', quote: '亥子水运贵' },
  { hourGanZhi: '丙寅', dayZhi: '巳', test: (ps) => zhiCount(ps, '戌') >= 3, verdict: '纯戌武职三品', quote: '纯戌武职三品' },
  { hourGanZhi: '丙寅', dayZhi: '巳', test: (ps) => zhiOf(ps, '申') && zhiOf(ps, '亥') && zhiOf(ps, '寅') && zhiOf(ps, '巳'), verdict: '四生局全大贵或不善终', quote: '年月申亥四生局全大贵或不善终' },
  { hourGanZhi: '丙寅', dayZhi: '未', verdict: '生土厚地方贵', quote: '己未日丙寅时生土厚地方贵' },
  { hourGanZhi: '丙寅', dayZhi: '未', test: (_ps, mz) => ['亥', '子', '寅', '卯'].includes(mz), verdict: '东北运贵', quote: '水木年月行东北运贵' },
  { hourGanZhi: '丙寅', dayZhi: '酉', test: (_ps, mz) => ['寅', '卯'].includes(mz), verdict: '月通木火局贵（木火运亦荣达）', quote: '己酉日丙寅时月通木火局贵木火运亦荣达' },
  { hourGanZhi: '丙寅', dayZhi: '亥', seasons: ['春'], verdict: '春官旺贵', quote: '己亥日丙寅时春生官旺贵' },
  { hourGanZhi: '丙寅', dayZhi: '亥', seasons: ['夏', '秋'], verdict: '夏秋平', quote: '夏秋平' },
  { hourGanZhi: '丙寅', dayZhi: '亥', seasons: ['冬'], verdict: '冬财旺吉', quote: '冬财旺吉' },
  { hourGanZhi: '丙寅', dayZhi: '亥', test: (_ps, mz) => ['寅', '申', '丑', '巳', '午', '辰', '戌'].includes(mz), verdict: '年月贵', quote: '寅申丑巳午辰戌年月贵' },
  // ── 六己日丁卯时：支干暗鬼枭虚神，有助为福（偏官偏印局）──
  { hourGanZhi: '丁卯', dayZhi: '*', verdict: '暗鬼枭虚（己以丁为印乙为鬼，卯上明丁暗乙；岁月无救助虚秀不实有成有败；月中见辛制伏身旺者贵，运旺亦吉）', quote: '巳日丁卯时己以丁为印乙为鬼' },
  { hourGanZhi: '丁卯', dayZhi: '丑', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '武职', quote: '己丑日丁卯时申子辰武职' },
  { hourGanZhi: '丁卯', dayZhi: '丑', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '荣贵', quote: '亥卯未荣贵' },
  { hourGanZhi: '丁卯', dayZhi: '丑', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '东北运吉', quote: '己酉丑行东北运吉' },
  { hourGanZhi: '丁卯', dayZhi: '卯', test: (ps) => zhiOf(ps, '酉'), verdict: '制伏得宜庚申合煞文进大贵', quote: '己卯日丁卯时己酉年月制伏得宜庚申合煞文进大贵' },
  { hourGanZhi: '丁卯', dayZhi: '卯', test: (ps, mz) => mz === '子', verdict: '子月刑煞遇贵主兵权或法官', quote: '子月刑煞遇贵主兵权或法官' },
  { hourGanZhi: '丁卯', dayZhi: '卯', test: (ps) => zhiCount(ps, '卯') >= 3, verdict: '地支纯印三合木局运寅混官防死', quote: '地支纯印或三合木局运行寅混官再遇流年冲运防死' },
  { hourGanZhi: '丁卯', dayZhi: '巳', test: (ps) => !zhiOf(ps, '亥') && !zhiOf(ps, '卯') && !zhiOf(ps, '未'), verdict: '无冲破富贵（亥卯未合则破）', quote: '己巳日丁卯时无冲破富贵' },
  { hourGanZhi: '丁卯', dayZhi: '巳', test: (_ps, mz) => ['寅', '午', '辰'].includes(mz), verdict: '刑伤不利', quote: '寅午辰年月刑伤不利' },
  { hourGanZhi: '丁卯', dayZhi: '巳', test: (_ps, mz) => mz === '亥', verdict: '亥月木火运贵', quote: '亥月木火运贵' },
  { hourGanZhi: '丁卯', dayZhi: '巳', seasons: ['春'], test: (ps) => ganOf(ps, '甲') || ganOf(ps, '乙'), verdict: '透甲乙官煞太旺有制化亦贵否则防夭', quote: '春生透甲乙官煞太旺有制化亦贵否则防夭' },
  { hourGanZhi: '丁卯', dayZhi: '未', verdict: '不贵则富（卯戌亥丑年月吉）', quote: '己未日丁卯时不贵则富卯戌亥丑年月吉' },
  { hourGanZhi: '丁卯', dayZhi: '酉', test: (ps) => ganOf(ps, '辛') || ganOf(ps, '癸'), verdict: '辛癸制伏丁乙者吉', quote: '己酉日丁卯时九成十破末年旺年月通身生旺干头有辛癸制伏丁乙者吉' },
  { hourGanZhi: '丁卯', dayZhi: '亥', seasons: ['秋'], verdict: '秋偏官有制富贵', quote: '己亥日丁卯时秋生偏官有制富贵' },
  { hourGanZhi: '丁卯', dayZhi: '亥', seasons: ['春'], verdict: '春寿促', quote: '春寿促' },
  { hourGanZhi: '丁卯', dayZhi: '亥', seasons: ['夏'], verdict: '夏身旺吉', quote: '夏身旺吉' },
  { hourGanZhi: '丁卯', dayZhi: '亥', seasons: ['冬'], verdict: '冬平常', quote: '冬平常' },
  { hourGanZhi: '丁卯', dayZhi: '亥', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '四季月贵', quote: '辰戌丑未月贵' },
  // ── 六己日戊辰时：身得位遇财神，田园富贵（翠竹绯桃局）──
  { hourGanZhi: '戊辰', dayZhi: '*', verdict: '财库专位（己以壬癸为财辰上入墓，为人诚信富贵；通月气或甲乙透出生月带禄大贵；辰月身旺不得父母力，见甲化土大富；冬夏财旺生官富贵，西运平常）', quote: '巳日戊辰时财库专位' },
  { hourGanZhi: '戊辰', dayZhi: '丑', test: (ps) => zhiOf(ps, '寅') || zhiOf(ps, '卯'), verdict: '身孤禄旺', quote: '己丑日戊辰时身孤寅卯月禄旺' },
  { hourGanZhi: '戊辰', dayZhi: '丑', test: (ps, mz) => mz === '辰' && ganOf(ps, '甲'), verdict: '透甲化气大贵', quote: '辰月透甲作化气看贵' },
  { hourGanZhi: '戊辰', dayZhi: '丑', test: (_ps, mz) => mz === '午', verdict: '午富厚', quote: '午富厚' },
  { hourGanZhi: '戊辰', dayZhi: '丑', test: (_ps, mz) => ['寅', '酉'].includes(mz), verdict: '风宪', quote: '寅酉风宪' },
  { hourGanZhi: '戊辰', dayZhi: '卯', test: (_ps, mz) => mz === '卯', verdict: '卯月风宪（水木年月东北运同）', quote: '己卯日戊辰时卯月风宪水木年月行东北运并同' },
  { hourGanZhi: '戊辰', dayZhi: '巳', seasons: ['春'], verdict: '春官贵', quote: '己巳日戊辰时春官贵' },
  { hourGanZhi: '戊辰', dayZhi: '巳', seasons: ['夏'], verdict: '夏平稳', quote: '夏平穏' },
  { hourGanZhi: '戊辰', dayZhi: '巳', seasons: ['秋'], verdict: '秋防暴', quote: '秋防暴' },
  { hourGanZhi: '戊辰', dayZhi: '巳', seasons: ['冬'], verdict: '冬财旺（岁运同）', quote: '冬财旺岁运同' },
  { hourGanZhi: '戊辰', dayZhi: '未', test: (_ps, mz) => mz === '丑', verdict: '丑月杂气财官吉', quote: '己未日戊辰时丑月杂气财官吉' },
  { hourGanZhi: '戊辰', dayZhi: '未', test: (_ps, mz) => ['寅', '辰', '巳', '亥', '午', '戌'].includes(mz), verdict: '文章贵显', quote: '寅辰己亥午戌年月文章贵显' },
  { hourGanZhi: '戊辰', dayZhi: '酉', seasons: ['春'], verdict: '春官旺', quote: '己酉日戊辰时春官旺' },
  { hourGanZhi: '戊辰', dayZhi: '酉', seasons: ['夏'], verdict: '夏平吉', quote: '夏平吉' },
  { hourGanZhi: '戊辰', dayZhi: '酉', seasons: ['秋'], verdict: '秋暴狠', quote: '秋暴狠' },
  { hourGanZhi: '戊辰', dayZhi: '酉', seasons: ['冬'], verdict: '冬财旺', quote: '冬财旺' },
  { hourGanZhi: '戊辰', dayZhi: '亥', test: (_ps, mz) => mz === '丑', verdict: '丑月杂气财官贵', quote: '己亥日戊辰时丑月杂气财官贵' },
  { hourGanZhi: '戊辰', dayZhi: '亥', test: (_ps, mz) => ['寅', '午', '子', '辰'].includes(mz), verdict: '大贵', quote: '寅午子辰年月大贵' },
  // ── 六己日己巳时：金神与火两相和，通月气荣甲科（火旺金神局）──
  { hourGanZhi: '己巳', dayZhi: '*', verdict: '金火相合（己以丙为印巳中丙建旺，己巳金神坐火位；通火月气四柱无财破印不行财运发福非常；不通月气或冬生虚秀不实，得南运亦吉）', quote: '巳日己巳时金火相合' },
  { hourGanZhi: '己巳', dayZhi: '丑', test: (_ps, mz) => mz === '辰', verdict: '西北运贵', quote: '己丑日己巳时辰月西北运贵' },
  { hourGanZhi: '己巳', dayZhi: '丑', test: (_ps, mz) => ['午', '未'].includes(mz), verdict: '火旺大贵', quote: '午未火旺大贵' },
  { hourGanZhi: '己巳', dayZhi: '丑', test: (_ps, mz) => ['申', '子', '戌', '巳'].includes(mz), verdict: '亦吉', quote: '申子戌巳亦吉' },
  { hourGanZhi: '己巳', dayZhi: '卯', test: (ps) => !zhiOf(ps, '辰'), verdict: '夹辰财库主大富（卯以己为驿马二己通看坐马）', quote: '己卯日己巳时夹辰财库主大富' },
  { hourGanZhi: '己巳', dayZhi: '卯', test: (_ps, mz) => mz === '午', verdict: '午月禄马俱有尤贵', quote: '午月禄马俱有尤为贵命' },
  { hourGanZhi: '己巳', dayZhi: '卯', test: (_ps, mz) => mz === '亥', verdict: '亥月财临旺地官遇长生', quote: '亥月财临旺地官遇长生' },
  { hourGanZhi: '己巳', dayZhi: '卯', test: (_ps, mz) => mz === '巳', verdict: '巳月金神遇火大贵', quote: '巳月金神遇火皆主大贵' },
  { hourGanZhi: '己巳', dayZhi: '巳', test: (_ps, mz) => mz === '午', verdict: '权威赫赫名誉昭昭', quote: '己巳日己巳时午年月权威赫赫名誉昭昭' },
  { hourGanZhi: '己巳', dayZhi: '巳', seasons: ['春'], verdict: '春月子孝妻贤', quote: '春月子孝妻贤' },
  { hourGanZhi: '己巳', dayZhi: '巳', seasons: ['秋', '冬'], verdict: '秋冬平常贵而不显', quote: '秋冬平常贵而不显' },
  { hourGanZhi: '己巳', dayZhi: '巳', test: (_ps, mz) => ['辰', '戌'].includes(mz), verdict: '财印官食俱吉', quote: '辰戌财印官食' },
  { hourGanZhi: '己巳', dayZhi: '巳', test: (_ps, mz) => mz === '申', verdict: '伤官生财俱作吉推', quote: '申伤官生财俱作吉推' },
  { hourGanZhi: '己巳', dayZhi: '未', test: (ps) => ps[0]?.zhi !== '午' && ps[1]?.zhi !== '午', verdict: '拱禄格（无羊刃七煞午字填实不犯空亡主显贵）', quote: '己未日己巳时拱禄格若无羊刃七煞午字填实不犯空亡主显贵' },
  { hourGanZhi: '己巳', dayZhi: '未', test: (_ps, mz) => ['亥', '丑', '辰', '申'].includes(mz), verdict: '东运文武极品', quote: '亥丑辰申年月行东运文武极品' },
  { hourGanZhi: '己巳', dayZhi: '未', test: (ps) => zhiOf(ps, '午'), verdict: '午字填实不入拱禄格', quote: '若无羊刃七煞午字填实' },
  { hourGanZhi: '己巳', dayZhi: '酉', seasons: ['夏'], verdict: '金神入火乡贵显（岁运同）', quote: '己酉日己巳时夏主金神入火鄕贵显岁运同前' },
  { hourGanZhi: '己巳', dayZhi: '亥', seasons: ['夏'], verdict: '资财满目行乐轩昂', quote: '己亥日己巳时夏生资财满目行乐轩昂' },
  { hourGanZhi: '己巳', dayZhi: '亥', seasons: ['冬'], verdict: '冬平常', quote: '冬平常' },
  { hourGanZhi: '己巳', dayZhi: '亥', test: (_ps, mz) => mz === '戌', verdict: '戌月东南运国师金紫', quote: '戌月东南运国师金紫' },
  { hourGanZhi: '己巳', dayZhi: '亥', test: (_ps, mz) => mz === '寅', verdict: '寅月亦贵', quote: '寅月亦贵' },
  // ── 六己日庚午时：日禄归时伤官合煞，伏晶格大贵（日禄归时局）──
  { hourGanZhi: '庚午', dayZhi: '*', verdict: '日禄归时（己见庚伤官乙正鬼，午上明庚合乙伤官合煞独立有成；年月无乙伤官临败地柱有甲丙二字伏晶格无冲破主大贵）', quote: '巳日庚午时日禄归时' },
  { hourGanZhi: '庚午', dayZhi: '丑', seasons: ['春'], verdict: '春生贵', quote: '己丑日庚午时寅月生贵' },
  { hourGanZhi: '庚午', dayZhi: '丑', seasons: ['夏'], verdict: '夏防', quote: '夏防' },
  { hourGanZhi: '庚午', dayZhi: '丑', seasons: ['秋'], verdict: '秋暴', quote: '秋暴' },
  { hourGanZhi: '庚午', dayZhi: '丑', seasons: ['冬'], verdict: '冬财旺子少', quote: '冬财旺子少' },
  { hourGanZhi: '庚午', dayZhi: '卯', test: (ps, mz) => ganOf(ps, '甲') && ganOf(ps, '丙'), verdict: '甲丙年月大贵（巳禄居午）', quote: '己卯日庚午时巳禄居午年月有甲丙及寅午者大贵' },
  { hourGanZhi: '庚午', dayZhi: '卯', test: (_ps, mz) => ['寅', '午'].includes(mz), verdict: '寅午大贵', quote: '及寅午者大贵' },
  { hourGanZhi: '庚午', dayZhi: '卯', test: (_ps, mz) => mz === '卯', verdict: '卯月煞旺庚合权贵', quote: '卯月煞旺庚合权贵' },
  { hourGanZhi: '庚午', dayZhi: '巳', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '金神入火乡作印绶论贵显', quote: '己巳日庚午时寅午戌月金神入火鄕作印绶论贵显' },
  { hourGanZhi: '庚午', dayZhi: '巳', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '侯伯', quote: '辰戌丑未年月侯伯' },
  { hourGanZhi: '庚午', dayZhi: '巳', test: (ps) => ganOf(ps, '乙') || ganOf(ps, '庚'), verdict: '逢合煞运不善终', quote: '若逢合煞运必不善终' },
  { hourGanZhi: '庚午', dayZhi: '巳', test: (_ps, mz) => mz === '酉', verdict: '酉月东南运贵', quote: '酉月东南运贵' },
  { hourGanZhi: '庚午', dayZhi: '未', verdict: '背禄伤官六亲刑克（无破晚发未戌年月贵）', quote: '己未日庚午时背禄伤官六亲刑尅无破晚年发旺未戌年月贵' },
  { hourGanZhi: '庚午', dayZhi: '酉', verdict: '原阙（存疑：语料标【原阙】仅存马士英例）', quote: '己酉日庚午时【原阙】' },
  { hourGanZhi: '庚午', dayZhi: '亥', test: (_ps, mz) => ['午', '戌'].includes(mz), verdict: '财官禄印大贵', quote: '己亥日庚午时午戌年月财官禄印大贵' },
  { hourGanZhi: '庚午', dayZhi: '亥', test: (ps, mz) => mz === '寅' && zhiOf(ps, '午'), verdict: '寅年午月巨富', quote: '寅年午月巨富' },
  { hourGanZhi: '庚午', dayZhi: '亥', test: (_ps, mz) => mz === '卯', verdict: '卯月西运贵', quote: '卯月西运贵' },
  // ── 六己日辛未时：食神官库喜相亲，通木气贵（时库官星局）──
  { hourGanZhi: '辛未', dayZhi: '*', verdict: '食神助官（己以辛为食甲为官未为官库，未上明辛暗甲；有倚托通月气贵，食神生旺胜过财官；通木气月官旺尤贵，不通主福通运亦贵）', quote: '巳日辛未时食神助官' },
  { hourGanZhi: '辛未', dayZhi: '丑', verdict: '不贵即富（通土气月富通木气月贵）', quote: '己丑日辛未时不贵即富通土气月富通木气月贵' },
  { hourGanZhi: '辛未', dayZhi: '卯', test: (_ps, mz) => ['酉', '戌', '亥', '卯', '未'].includes(mz), verdict: '年月贵', quote: '己卯日辛未时酉戌亥卯未年月贵' },
  { hourGanZhi: '辛未', dayZhi: '卯', test: (_ps, mz) => ['寅', '卯', '辰'].includes(mz), verdict: '东南运金紫', quote: '行东南运金紫' },
  { hourGanZhi: '辛未', dayZhi: '巳', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '金神日火月贵', quote: '己巳日辛未时金神日寅午戌月生贵' },
  { hourGanZhi: '辛未', dayZhi: '巳', test: (_ps, mz) => ['亥', '卯', '辰', '午'].includes(mz), verdict: '金火水木运大贵', quote: '亥卯辰午行金火水木运大贵' },
  { hourGanZhi: '辛未', dayZhi: '未', seasons: ['春', '夏'], verdict: '丰姿特达名高禄重', quote: '己未日辛未时春夏丰姿特达言语清辨名髙禄重' },
  { hourGanZhi: '辛未', dayZhi: '未', test: (_ps, mz) => mz === '丑', verdict: '丑月同（春夏）', quote: '春夏丑月丰姿特达' },
  { hourGanZhi: '辛未', dayZhi: '未', seasons: ['秋', '冬'], verdict: '平常（木火运刑害发财）', quote: '秋冬平常木火运刑害发财' },
  { hourGanZhi: '辛未', dayZhi: '酉', seasons: ['春'], verdict: '春反复', quote: '己酉日辛未时春反复' },
  { hourGanZhi: '辛未', dayZhi: '酉', seasons: ['夏'], verdict: '夏吉', quote: '夏吉' },
  { hourGanZhi: '辛未', dayZhi: '酉', seasons: ['秋'], verdict: '秋寿促', quote: '秋寿促' },
  { hourGanZhi: '辛未', dayZhi: '酉', seasons: ['冬'], verdict: '冬财帛丰厚', quote: '冬财帛丰厚' },
  { hourGanZhi: '辛未', dayZhi: '酉', test: (_ps, mz) => mz === '卯', verdict: '卯月金水运五品以上贵', quote: '夘月金水运五品以上贵' },
  { hourGanZhi: '辛未', dayZhi: '酉', test: (_ps, mz) => mz === '丑', verdict: '丑月西南运郎官', quote: '丑月西南运郎官' },
  { hourGanZhi: '辛未', dayZhi: '酉', test: (_ps, mz) => ['辰', '戌'].includes(mz), verdict: '财印库地俱吉', quote: '辰戌财印库地俱吉' },
  { hourGanZhi: '辛未', dayZhi: '亥', seasons: ['春'], verdict: '春贵', quote: '己亥日辛未时春贵' },
  { hourGanZhi: '辛未', dayZhi: '亥', seasons: ['夏'], verdict: '夏稳', quote: '夏穏' },
  { hourGanZhi: '辛未', dayZhi: '亥', seasons: ['秋'], verdict: '秋贫', quote: '秋贫' },
  { hourGanZhi: '辛未', dayZhi: '亥', seasons: ['冬'], verdict: '冬富', quote: '冬富' },
  { hourGanZhi: '辛未', dayZhi: '亥', test: (_ps, mz) => mz === '酉', verdict: '酉月己土长生食神遇禄享受自然', quote: '酉月己土长生食神遇禄享受自然' },
  // ── 六己日壬申时：水旺土虚损天元，通土气吉（鸾凤栖梧局）──
  { hourGanZhi: '壬申', dayZhi: '*', verdict: '水旺土虚（己以甲为官壬为财庚背禄，申上庚旺壬生甲绝土气败；通四季土气或行土运吉；失天时无倚托不通月气非贫即夭不然残疾）', quote: '巳日壬申时水旺土虚' },
  { hourGanZhi: '壬申', dayZhi: '丑', test: (_ps, mz) => mz === '酉', verdict: '天干透印富贵好礼慷慨', quote: '己丑日壬申时酉年月天干透印富贵好礼为人慨慷' },
  { hourGanZhi: '壬申', dayZhi: '丑', test: (_ps, mz) => ['辰', '戌'].includes(mz), verdict: '吉', quote: '辰戌吉' },
  { hourGanZhi: '壬申', dayZhi: '丑', test: (_ps, mz) => mz === '亥', verdict: '年干清纯坤夷大格', quote: '亥年干清坤夷大格' },
  { hourGanZhi: '壬申', dayZhi: '丑', test: (ps) => zhiOf(ps, '寅') && zhiOf(ps, '申'), verdict: '寅申官贵相辅俱吉', quote: '寅申官贵相辅俱吉' },
  { hourGanZhi: '壬申', dayZhi: '卯', test: (_ps, mz) => mz === '辰', verdict: '辰月杂气财官早贵', quote: '己卯日壬申时辰月杂气财官早贵' },
  { hourGanZhi: '壬申', dayZhi: '卯', test: (_ps, mz) => mz === '亥', verdict: '亥月南方运五六品贵', quote: '亥月南方运五六品贵' },
  { hourGanZhi: '壬申', dayZhi: '卯', test: (_ps, mz) => ['寅', '申'].includes(mz), verdict: '年月三二品贵', quote: '寅申年三二品贵' },
  { hourGanZhi: '壬申', dayZhi: '巳', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '伤官行财运吉', quote: '己巳日壬申时巳酉丑月伤官行财运吉' },
  { hourGanZhi: '壬申', dayZhi: '巳', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '金神入火乡西南运贵', quote: '寅午戌月金神入火鄕运西南贵' },
  { hourGanZhi: '壬申', dayZhi: '巳', test: (_ps, mz) => ['申', '子', '辰'].includes(mz), verdict: '木火运贵', quote: '申子辰月木火运贵' },
  { hourGanZhi: '壬申', dayZhi: '未', test: (_ps, mz) => mz === '巳', verdict: '巳月贯朽粟陈', quote: '己未日壬申时巳月生贯朽粟陈' },
  { hourGanZhi: '壬申', dayZhi: '未', test: (_ps, mz) => ['亥', '子'].includes(mz), verdict: '寅月金火运侯伯', quote: '亥子寅月金火运侯伯' },
  { hourGanZhi: '壬申', dayZhi: '未', test: (_ps, mz) => ['辰', '亥'].includes(mz), verdict: '近侍贵', quote: '辰亥年月近侍贵' },
  { hourGanZhi: '壬申', dayZhi: '酉', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '伤官伤尽吉', quote: '己酉日壬申时巳酉丑月伤官伤尽吉' },
  { hourGanZhi: '壬申', dayZhi: '酉', test: (_ps, mz) => mz === '寅', verdict: '寅月防暴', quote: '寅月防暴' },
  { hourGanZhi: '壬申', dayZhi: '酉', test: (_ps, mz) => ['卯', '未'].includes(mz), verdict: '武职', quote: '夘未武职' },
  { hourGanZhi: '壬申', dayZhi: '酉', test: (ps, mz) => zhiOf(ps, '子') && zhiOf(ps, '未'), verdict: '子未公侯', quote: '子未公侯' },
  { hourGanZhi: '壬申', dayZhi: '亥', test: (ps) => zhiOf(ps, '卯') && zhiOf(ps, '未'), verdict: '卯未三合防官透印大贵', quote: '己亥日壬申时夘未三合防官干透印大贵' },
  { hourGanZhi: '壬申', dayZhi: '亥', test: (ps, mz) => zhiOf(ps, '子') && mz === '子', verdict: '戊子月财旺生官', quote: '戊子月财旺生官' },
  { hourGanZhi: '壬申', dayZhi: '亥', test: (ps) => zhiOf(ps, '酉') && ganOf(ps, '甲') && ganOf(ps, '丙'), verdict: '酉巳土受生透甲丙俱吉', quote: '酉巳土受生干透甲丙俱吉' },
  // ── 六己日癸酉时：水土浑浊财食聚散，身旺月吉（食神生财局）──
  { hourGanZhi: '癸酉', dayZhi: '*', verdict: '水土浑浊（己以癸为财辛为食，酉上癸病辛旺比肩夺财多聚散；身衰失地成败反复不然寿促；通身旺月或行运吉）', quote: '巳日癸酉时水土浑浊' },
  { hourGanZhi: '癸酉', dayZhi: '丑', seasons: ['春'], verdict: '春平', quote: '己丑日癸酉时春平' },
  { hourGanZhi: '癸酉', dayZhi: '丑', seasons: ['夏'], verdict: '夏稳', quote: '夏穏' },
  { hourGanZhi: '癸酉', dayZhi: '丑', seasons: ['秋'], verdict: '秋伤官伤尽有威权', quote: '秋伤官伤尽有威权' },
  { hourGanZhi: '癸酉', dayZhi: '丑', seasons: ['冬'], verdict: '冬富', quote: '冬富' },
  { hourGanZhi: '癸酉', dayZhi: '丑', test: (_ps, mz) => mz === '丑', verdict: '丑月金水运郎官透乙大贵', quote: '丑月金水运郎官透乙大贵' },
  { hourGanZhi: '癸酉', dayZhi: '卯', verdict: '时日相逢卯酉主迁移刑伤（伤官带煞性凶暴作事迟延，生四季月吉）', quote: '己卯日癸酉时时日相逢夘酉主迁移刑伤' },
  { hourGanZhi: '癸酉', dayZhi: '巳', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '伤官伤尽武职风宪', quote: '己巳日癸酉时己酉丑月伤官伤尽居武职风宪' },
  { hourGanZhi: '癸酉', dayZhi: '巳', test: (_ps, mz) => ['寅', '卯', '戌'].includes(mz), verdict: '金神入火乡贵而能言伤贵收心早退', quote: '寅夘戌月金神入火鄕贵而能言伤贵收心早退' },
  { hourGanZhi: '癸酉', dayZhi: '未', test: (_ps, mz) => ['戌', '亥', '丑', '辰'].includes(mz), verdict: '西方运贵', quote: '己未日癸酉时戌亥丑辰年月西方运贵' },
  { hourGanZhi: '癸酉', dayZhi: '未', test: (_ps, mz) => ['子', '巳'].includes(mz), verdict: '子巳大贵', quote: '子巳大贵' },
  { hourGanZhi: '癸酉', dayZhi: '未', test: (_ps, mz) => ['卯', '辰'].includes(mz), verdict: '卯辰近侍不大', quote: '夘辰近侍不大' },
  { hourGanZhi: '癸酉', dayZhi: '酉', verdict: '偏财遇食主峥嵘（丑未子午俱吉；酉年内戚；巳酉全犯破碎煞一生破败游走无结果）', quote: '己酉日癸酉时偏财遇食主峥嵘' },
  { hourGanZhi: '癸酉', dayZhi: '亥', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '通土气月行木火运贵', quote: '己亥日癸酉时通土气月行木火运贵' },
  // ── 六己日甲戌时：妻从夫化真土，通月气禄源深（秋叶经霜局）──
  { hourGanZhi: '甲戌', dayZhi: '*', verdict: '妻从夫化（己合甲化土成局土神钟秀禄源深厚；月中无化取甲为官丙为印戌土甲木成形丙火合局通月气贵；不通有刑冲破害平常；己身吉父母早失）', quote: '巳日甲戌时妻从夫化' },
  { hourGanZhi: '甲戌', dayZhi: '丑', seasons: ['春'], verdict: '克父太旺（辰月土厚居吉）', quote: '己丑日甲戌时尅父太旺' },
  { hourGanZhi: '甲戌', dayZhi: '丑', test: (_ps, mz) => ['巳', '午', '未', '申'].includes(mz), verdict: '临官帝旺吉', quote: '巳午未申临官帝旺吉' },
  { hourGanZhi: '甲戌', dayZhi: '丑', test: (_ps, mz) => ['亥', '戌', '寅', '卯'].includes(mz), verdict: '土病死防', quote: '亥戌寅夘土病死防' },
  { hourGanZhi: '甲戌', dayZhi: '丑', test: (ps, mz) => ['酉', '辰'].includes(mz), verdict: '酉辰三四品贵中年退闲亥木火运六七品贵', quote: '酉辰三四品贵中年退闲亥木火运六七品贵' },
  { hourGanZhi: '甲戌', dayZhi: '卯', test: (ps) => (ganOf(ps, '丙') || ganOf(ps, '丁')) && zhiOf(ps, '午') === false && zhiOf(ps, '戌') === false, verdict: '丙丁年月干有庚辛制伏官煞山水秀丽二三品', quote: '己卯日甲戌时丙丁午戌年月干有庚辛制伏官煞生山明水秀地方官至二三品' },
  { hourGanZhi: '甲戌', dayZhi: '卯', test: (ps) => ganOf(ps, '庚') || ganOf(ps, '辛'), verdict: '庚辛制伏官煞贵', quote: '干有庚辛制伏官煞' },
  { hourGanZhi: '甲戌', dayZhi: '卯', test: (_ps, mz) => ['未', '酉', '丑'].includes(mz), verdict: '火土运四五品', quote: '未酉丑月行火土运四五品' },
  { hourGanZhi: '甲戌', dayZhi: '卯', test: (_ps, mz) => mz === '午', verdict: '午月东北运大贵子运木火运风宪', quote: '午月东北运大贵子运木火运风宪' },
  { hourGanZhi: '甲戌', dayZhi: '卯', test: (_ps, mz) => ['辰', '巳'].includes(mz), verdict: '有倚托者极品', quote: '辰巳有倚托者极品' },
  { hourGanZhi: '甲戌', dayZhi: '巳', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '金神入火乡贵显', quote: '己巳日甲戌时寅午戌月金神入火鄕贵显' },
  { hourGanZhi: '甲戌', dayZhi: '巳', test: (_ps, mz) => ['亥', '戌'].includes(mz), verdict: '官居守令极有声名', quote: '亥戌年月官居守令极有声名' },
  { hourGanZhi: '甲戌', dayZhi: '巳', test: (_ps, mz) => mz === '子', verdict: '子月木火运极品', quote: '子月木火运极品' },
  { hourGanZhi: '甲戌', dayZhi: '未', verdict: '克父遭刑（寅午年月三四品贵；戌月东南运五品；纯辛卯年月刑）', quote: '己未日甲戌时尅防遭刑寅午年月三四品贵' },
  { hourGanZhi: '甲戌', dayZhi: '酉', test: (_ps, mz) => ['辰', '丑'].includes(mz), verdict: '刑冲财源益进', quote: '己酉日甲戌时辰丑刑冲财源益进' },
  { hourGanZhi: '甲戌', dayZhi: '酉', test: (_ps, mz) => mz === '酉', verdict: '酉戌相害名利中平', quote: '酉戌相害名利中平' },
  { hourGanZhi: '甲戌', dayZhi: '酉', test: (_ps, mz) => mz === '子', verdict: '子月巳贵', quote: '子月巳贵' },
  { hourGanZhi: '甲戌', dayZhi: '酉', test: (_ps, mz) => mz === '寅', verdict: '寅月官印行印运贵', quote: '寅月官印行印运贵' },
  { hourGanZhi: '甲戌', dayZhi: '酉', test: (ps) => ganCount(ps, '乙') >= 2 && zhiCount(ps, '酉') >= 2, verdict: '纯乙酉顽暴', quote: '纯乙酉年月顽暴' },
  { hourGanZhi: '甲戌', dayZhi: '亥', test: (_ps, mz) => ['辰', '戌', '丑', '未'].includes(mz), verdict: '通土气月行木运贵', quote: '己亥日甲戌时通土气月要行木运' },
  { hourGanZhi: '甲戌', dayZhi: '亥', test: (_ps, mz) => ['亥', '卯', '未'].includes(mz), verdict: '通水木月行身旺运贵', quote: '通水木月要行身旺运俱贵' },
  // ── 六己日乙亥时：官藏煞见，逢金制煞方吉（鱼入深潭局）──
  { hourGanZhi: '乙亥', dayZhi: '*', verdict: '官藏煞见（己以甲为官乙为鬼亥上明乙暗甲官煞混杂；见辛制乙去煞留官通月气贵显；亥上水旺土虚漂流失业见财不聚成败进退；身鬼两停方吉不通月气通运亦吉）', quote: '巳日乙亥时煞见官藏' },
  { hourGanZhi: '乙亥', dayZhi: '丑', test: (_ps, mz) => ['巳', '酉', '丑'].includes(mz), verdict: '制煞留官贵', quote: '己丑日乙亥时己酉丑月制煞留官贵' },
  { hourGanZhi: '乙亥', dayZhi: '丑', test: (_ps, mz) => mz === '午', verdict: '午月身旺亦贵', quote: '午月身旺亦贵' },
  { hourGanZhi: '乙亥', dayZhi: '丑', test: (_ps, mz) => mz === '子', verdict: '子月火运七八品贵', quote: '子月火运七八品贵' },
  { hourGanZhi: '乙亥', dayZhi: '丑', test: (ps) => zhiOf(ps, '卯') && zhiOf(ps, '未') && ganOf(ps, '辛'), verdict: '卯未透辛制乙大贵', quote: '夘未透辛制乙大贵' },
  { hourGanZhi: '乙亥', dayZhi: '卯', test: (ps) => !ganOf(ps, '辛') && !ganOf(ps, '庚'), verdict: '卯月偏官格煞重身柔作弃命看志气轩昂', quote: '己卯日乙亥时夘月偏官格煞重身柔作弃命看壬字暗逢志气轩昂' },
  { hourGanZhi: '乙亥', dayZhi: '卯', test: (ps) => ganOf(ps, '辛') || ganOf(ps, '庚'), verdict: '柱有制伏行土金运官至三四品', quote: '柱有制伏行土金运官至三四品' },
  { hourGanZhi: '乙亥', dayZhi: '卯', test: (_ps, mz) => mz === '丑', verdict: '丑月杂气辰巳西运金紫', quote: '丑月杂气辰巳西运金紫' },
  { hourGanZhi: '乙亥', dayZhi: '卯', test: (_ps, mz) => mz === '亥', verdict: '亥月水运夭', quote: '亥月水运夭' },
  { hourGanZhi: '乙亥', dayZhi: '巳', test: (_ps, mz) => ['寅', '午', '戌'].includes(mz), verdict: '金神入火乡贵', quote: '己巳日乙亥时寅午戌月金神入火鄕贵' },
  { hourGanZhi: '乙亥', dayZhi: '巳', test: (_ps, mz) => mz === '巳', verdict: '巳月西北运官至公卿', quote: '巳月西北运官至公卿' },
  { hourGanZhi: '乙亥', dayZhi: '巳', test: (_ps, mz) => ['卯', '午'].includes(mz), verdict: '卯午风宪', quote: '夘午风宪' },
  { hourGanZhi: '乙亥', dayZhi: '巳', test: (ps) => zhiCount(ps, '子') >= 2 && zhiOf(ps, '亥'), verdict: '纯子亥财党煞作弃命看主大兵权', quote: '纯子亥年月以财党煞作弃看主大兵权' },
  { hourGanZhi: '乙亥', dayZhi: '未', test: (ps) => !zhiOf(ps, '亥') && !zhiOf(ps, '卯') && !zhiOf(ps, '未'), verdict: '无刑破混杂清高富贵文学堪夸', quote: '己未日乙亥时无刑破混杂清髙富贵文学堪夸' },
  { hourGanZhi: '乙亥', dayZhi: '酉', seasons: ['春', '夏'], verdict: '春夏显达', quote: '己酉日乙亥时春夏显达' },
  { hourGanZhi: '乙亥', dayZhi: '酉', seasons: ['秋'], verdict: '秋制伏太过贫儒', quote: '秋制伏太过贫儒' },
  { hourGanZhi: '乙亥', dayZhi: '酉', seasons: ['冬'], verdict: '冬财旺', quote: '冬财旺' },
  { hourGanZhi: '乙亥', dayZhi: '酉', test: (_ps, mz) => ['午', '巳', '戌'].includes(mz), verdict: '六七品贵', quote: '午巳戌年月六七品贵' },
  { hourGanZhi: '乙亥', dayZhi: '酉', test: (_ps, mz) => mz === '寅', verdict: '寅月金火运四五品贵', quote: '寅月行金火运四五品贵' },
  { hourGanZhi: '乙亥', dayZhi: '亥', test: (ps) => ganOf(ps, '辛'), verdict: '年月透辛制贵', quote: '己亥日乙亥时年月透辛制贵' },
  { hourGanZhi: '乙亥', dayZhi: '亥', test: (_ps, mz) => mz === '戌', verdict: '戌月风宪', quote: '戌月风宪' },
  { hourGanZhi: '乙亥', dayZhi: '亥', test: (_ps, mz) => mz === '巳', verdict: '巳亦贵', quote: '巳亦贵' },
  { hourGanZhi: '乙亥', dayZhi: '亥', test: (_ps, mz) => mz === '丑', verdict: '丑土厚之宫官至三品', quote: '丑土厚之宫官至三品' },
  { hourGanZhi: '乙亥', dayZhi: '亥', test: (ps) => !ganOf(ps, '辛'), verdict: '无制亦主特达', quote: '无制亦主特达' },
];

export function assessJiRishiduan(
  pillars: PillarLite[],
  dayGan: string,
  dayZhi: string,
  hourGan: string,
  hourZhi: string,
  monthZhi: string,
): RishiduanHit | null {
  if (dayGan !== '己' || !JI_DAY_ZHIS.includes(dayZhi) || !DIZHI_R.includes(monthZhi)) return null;
  const hourGanZhi = `${hourGan}${hourZhi}`;
  const seg = JI_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === hourGanZhi);
  if (!seg.length) return null;
  const ps: PillarLite[] = pillars.map((p, i) => (i === 1 ? { gan: p.gan, zhi: p.zhi } : { gan: p.gan, zhi: p.zhi }));
  const season = SEASON[monthZhi];
  const match = (r: RishiduanRule) => {
    if (r.seasons && !r.seasons.includes(season)) return false;
    if (r.test && !r.test(ps, monthZhi)) return false;
    return true;
  };
  const forDay = seg.filter(r => r.dayZhi === dayZhi);
  if (forDay.length) {
    const unconditional = forDay.find(r => !r.test && !r.seasons);
    const hit = forDay.find(match) ?? unconditional;
    if (hit) return { hourGanZhi, dayZhi: hit.dayZhi, verdict: hit.verdict, quote: hit.quote };
  }
  const segTotal = seg.find(r => r.dayZhi === '*');
  return segTotal ? { hourGanZhi, dayZhi: '*', verdict: segTotal.verdict, quote: segTotal.quote } : null;
}
