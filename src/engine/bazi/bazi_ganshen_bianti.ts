/**
 * B1901（四百五十六）论干神变体·专重纳音取用（《三命通会》卷四末篇）
 * 语料：sanming_tonghui.txt 偏移 142600~146600（甲坤黄数五→…→滋荫福元/变鬼为官/破祸成福/鬼气临官/根源浑厚…）。
 * 结构：十干各立「真数」主线（甲=眞火数五/乙=眞金/丙=水干龙之数一/丁=父木成数三/戊=土/己=五数眞土/庚=四金阳之数/辛=天之水数/壬=眞木数三/癸=眞火数二），
 * 核心判据=干化曜（戊癸/丙辛/丁壬/甲己/乙庚）「有X无Y以Z代之」替补规则 + 关键地支格局 + 干音（纳音）五行加入。
 * 口径：日干为元神，四柱（年月日时，排除日柱自身重计者照计）中按替补规则合成真数对，再验地支/纳音条件，语序 first-match。
 * 不实装（诚实登记）：各条歌断后附命例引证（甲子丙寅癸丑甲寅行申中休致/癸巳己未壬午庚子丙辰状元等）；
 * 太冲登明/传送功曹等十二天将神名与地支对照的全文考据（仅取语料明示的卯/亥/申/寅/戌五支）；
 * 纳音五行逐柱细推只取「干音带火/带木」级别粗判（干音=日柱纳音，非年柱本音——语料「甲辰甲戌皆干音火木」指日柱而言）。
 * B3032 补实装：十干真数篇内 14 段有列名未实装分支——甲(荫助清奇/天地有余)、丙(禄旺兴元/烟防灰飞/食神为鬼)、
 * 丁(飞活清秀/禄基成实/禄气差迟/破相孤独)、戊(戊火数二篇题)、庚(相参成庆)、辛(威高志远)、壬(相呼集福/反防成庆)；
 * B3033 补实装：纳音延伸篇 16 段（偏移 145888~147308：滋荫福元→长鬼为殃）——以日柱纳音五行为主体（木人/火人/
 * 土人/金人/水人），逐段按「生地/败地/特定干支柱+五行加入」判定（逐柱纳音粗判口径：特定干支柱 verbatim 匹配+五行计数）。
 * 16 段=木4(滋荫福元/变鬼为官/破祸成福/鬼气临官)+火3(根源浑厚/兑宫生鬼/迍蹇多灾)+土4(气数淳厚/五木成烟/救助减福/基本衰弱)
 * +金2(滋荫成官/天盗离乡)+水3(源远流清/无救成防/长鬼为殃)。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { getNayin, getNayinElement } from './bazi_nayin.ts';

export interface GanShenBiantiHit {
  stem: string;
  grid: string;
  verdict: string;
  quote: string;
}

/** 替补规则：真数对（A 干主、B 干辅）；有 A 无 B 以代1 代之，有 B 无 A 以代2 代之 */
interface PairSpec {
  a: string;
  b: string;
  daiA: string; // 有 A 无 B 时以代之
  daiB: string; // 有 B 无 A 时以代之
}

const PAIRS: Record<string, PairSpec> = {
  甲: { a: '戊', b: '癸', daiA: '子', daiB: '巳' }, // 甲坤黄数五：有戊无癸以子代之、有癸无戊以巳代之
  乙: { a: '丙', b: '辛', daiA: '酉', daiB: '巳' }, // 乙四真金：有丙无辛以酉代之、有辛无丙以巳代之
  丙: { a: '甲', b: '己', daiA: '未', daiB: '寅' }, // 丙水干龙：有甲无巳以未代之、有巳无甲以寅代之
  丁: { a: '戊', b: '癸', daiA: '子', daiB: '巳' }, // 丁火父木：有癸无戊以子代之、有戊无癸以巳代之
  庚: { a: '戊', b: '癸', daiA: '子', daiB: '巳' }, // 庚四金阳之数：有戊无癸以子代之、有癸无戊以巳代之
  辛: { a: '丁', b: '壬', daiA: '亥', daiB: '未' }, // 辛天之水数：有丁无壬以亥代之、有壬无丁以未代之
  壬: { a: '丙', b: '辛', daiA: '酉', daiB: '巳' }, // 壬真木数三：有丙无辛以酉代之、有辛无丙以巳代之
  癸: { a: '甲', b: '己', daiA: '未', daiB: '寅' }, // 癸真火数二：有甲无巳以未代之、有巳无甲以寅代之
  己: { a: '乙', b: '庚', daiA: '申', daiB: '卯' }, // B1903 巳五数真土：有乙无庚以申代之、有庚无乙以卯代之
};

const ZHI_TAIYUAN: Record<string, string> = {
  卯: '太冲', 亥: '登明', 申: '传送', 寅: '功曹', 戌: '天魁',
};

const ZHI_SET = new Set(['寅', '午', '戌', '亥', '卯', '未', '申', '子', '辰', '巳', '酉', '丑']);

/** 收集四柱干支+地支替补标记 */
function scanPillars(pillars: PillarLite[], spec: PairSpec) {
  let hasA = false;
  let hasB = false;
  const dai: string[] = [];
  const zhis: string[] = [];
  const gans: string[] = [];
  for (const p of pillars) {
    if (p.gan === spec.a) hasA = true;
    if (p.gan === spec.b) hasB = true;
    gans.push(p.gan);
    if (ZHI_SET.has(p.zhi)) zhis.push(p.zhi);
    if (p.zhi === spec.daiA || p.zhi === spec.daiB) dai.push(p.zhi);
  }
  return { hasA, hasB, dai, zhis, gans };
}

/** 日柱纳音五行（干音粗判，语料「干音带火来」级） */
function dayNayinElement(pillars: PillarLite[]): string {
  const d = pillars[2];
  if (!d) return '';
  return getNayinElement(getNayin(d.gan + d.zhi));
}

function fmtPair(dai: string[]): string {
  if (dai.length === 0) return '干化曜双全';
  return `以${dai.join('、')}代之`;
}

export const JANSHEN_GRIDS = [
  '甲坤黄数五', '云汉秀气', '福禄归根', '荫助清奇', '天地有余', '破散离业', '夭横无依',
  '乙四真金太阴化气', '滋荫返元', '鬼作截福',
  '丙水干龙之数一', '福禄还藏', '禄旺兴元', '中央夺福', '截根无荫', '烟防灰飞',
  '丁火父木成数三',
  '渊源滋养', '相为庆防', '金火相持', '干鬼为映', '巳五数真土', '包成合禄', '秀特逢生',
  '庚四金阳之数', '声誉远驰', '相参成庆', '禄鬼孤害',
  '六辛天之水数', '威高志远', '先防后吉', '禄气退休',
  '壬为真木数三', '相呼集福', '火奇续贵', '反防成庆', '天鬼相交',
  '癸为真火数二', '互相福应', '天鬼为滞',
] as const;

export function assessGanShenBianti(pillars: PillarLite[], dayGan: string): GanShenBiantiHit | null {
  if (pillars.length < 4) return null;
  const spec = PAIRS[dayGan];
  const s = scanPillars(pillars, spec ?? { a: '', b: '', daiA: '', daiB: '' });
  const { hasA, hasB, dai, zhis } = s;
  const ny = dayNayinElement(pillars);
  const has = (z: string) => zhis.includes(z);

  // ── 己（B1903 巳五数真土线：包成合禄/秀特逢生，语料 143700~143900）──
  if (dayGan === '己') {
    const yiGeng = (hasA && hasB) || dai.length >= 1;
    if (has('巳') && countZhiIn(pillars, ['寅', '午', '戌']) >= 1 && yiGeng) {
      return { stem: '己', grid: '巳五数真土', verdict: `巳火生旺之地+寅午戌造化+乙庚（${dai.length ? fmtPair(dai) : '双全'}）：禄高封，符压兵权`, quote: '六巳相逢巳用功，乙庚相会禄高封，炎上火神加一二，符压兵权静塞冲' };
    }
    if (pillars[1]?.zhi === '寅' && gansCount(pillars, '丙') >= 1 && (hasA || hasB || dai.length >= 1) && !(has('亥') || has('子'))) {
      return { stem: '己', grid: '包成合禄', verdict: '丙寅食神之魁+寅午戌炎上接济、无水损禄：文武佐功来，荣名厚利', quote: '巳人正月正为魁，更于寅午戌相陪，局内不逢真火数，定知文武佐功来' };
    }
    if ((has('申') || has('子') || has('辰')) && gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1) {
      const hasWater = gansCount(pillars, '壬') + gansCount(pillars, '癸') + countZhi(pillars, '亥') + countZhi(pillars, '子') >= 1;
      const hasMetal = gansCount(pillars, '庚') + gansCount(pillars, '辛') + countZhi(pillars, '申') + countZhi(pillars, '酉') >= 1;
      if (hasWater && hasMetal) {
        return { stem: '己', grid: '秀特逢生', verdict: '申子辰水位见甲乘旺+金同水地水益壮：名誉至三公', quote: '六巳相加巳是功，申子辰位甲须丰，更得金神同水化，定知名誉至三公' };
      }
      if (!hasMetal) {
        return { stem: '己', grid: '秀特逢生', verdict: '申子辰见甲而金无水归：金无所归便伤甲乙之木——须水地自生', quote: '若只见金而无水，金无所归便伤甲乙之木，惟有水地则自生' };
      }
    }
  }

  // ── 戊（B1903 纳音生克细目：渊源滋养/相为庆防/金火相持/干鬼为映，语料 143400~143700）──
  if (dayGan === '戊') {
    const water = gansCount(pillars, '壬') + gansCount(pillars, '癸') + countZhi(pillars, '亥') + countZhi(pillars, '子');
    const metalG = gansCount(pillars, '庚') + gansCount(pillars, '辛');
    const metalZ = countZhi(pillars, '申') + countZhi(pillars, '酉');
    const fire = gansCount(pillars, '丙') + gansCount(pillars, '丁') + countZhi(pillars, '巳') + countZhi(pillars, '午');
    // 戊火数二（篇题）：眞火要亥卯未旺+丁壬相合（有丁无壬以亥代、有壬无丁以未代）——戊癸丁壬合贵，眞火爱寅午戌官有力，己酉丑多逢则贵
    const dingRen = gansCount(pillars, '丁') >= 1 && gansCount(pillars, '壬') >= 1;
    const dingRenDai = (gansCount(pillars, '丁') >= 1 && has('亥')) || (gansCount(pillars, '壬') >= 1 && has('未'));
    if ((dingRen || dingRenDai) && countZhiIn(pillars, ['亥', '卯', '未']) >= 2) {
      return { stem: '戊', grid: '戊火数二', verdict: `眞火要亥卯未旺+丁壬相合（${dingRen ? '丁壬双全' : fmtPair(['亥', '未'].filter((z) => has(z)))}）：眞火爱寅午戌官有力，己酉丑多逢则贵——名誉少年魁`, quote: '六戊生人逢曲直，丁壬相合主清才，从革位中兼一二，决须名誉少年魁' };
    }
    if (water >= 1 && (has('申') || has('子')) && metalG >= 1) {
      return { stem: '戊', grid: '渊源滋养', verdict: '见水深+申子金乡金又生水、甲乙自然有气：名誉腾达，少主清华入禁林', quote: '六戊生人见水深，更逢申子旺生金，须知名誉当腾达，少主清华入禁林' };
    }
    const strongEarth = pillars.some((p) => p.gan === '戊' && (p.zhi === '寅' || p.zhi === '申'));
    if (strongEarth && gansCount(pillars, '癸') >= 1 && has('亥') && metalG === 0 && metalZ === 0) {
      return { stem: '戊', grid: '相为庆防', verdict: '戊寅戊申土成体+癸亥就位滋养、五行金不入：名清望重佐朝堂，为福厚', quote: '寅申本是戊人强，癸亥当头贵显扬，但得五行金不入，名清望重佐朝堂' };
    }
    if (fire >= 1 && metalG + metalZ >= 1) {
      return { stem: '戊', grid: '金火相持', verdict: '见火还带旺金：火金相持有情，官神得用', quote: '戊人不贵南方火，见火须还带旺金，有金无火终成咎，有火无金亦不新' };
    }
    if (fire >= 1) {
      return { stem: '戊', grid: '金火相持', verdict: '有火无金：南方火太过盛，金得势来侵而无制——不新', quote: '戊人不贵南方火，见火须还带旺金，有金无火终成咎，有火无金亦不新' };
    }
    // 干鬼为映（甲+水）提前于「有金无火」分支：语料明示庚金+水局救甲伤戊（纵能财禄），非单纯金侵
    if (gansCount(pillars, '甲') >= 1 && water >= 1) {
      const saved = metalG >= 1;
      return { stem: '戊', grid: '干鬼为映', verdict: saved ? '见甲（阳错阴差）得庚金复制甲、又得水为财廪之神：纵能财禄' : '逢甲不如见乙（甲能伤戊），带水甲益壮：纵能财禄亦防余', quote: '戊人有甲终无益，带水拖泥不似初，若得庚金并水局，纵能财禄亦防余' };
    }
    if (metalG + metalZ >= 1) {
      return { stem: '戊', grid: '金火相持', verdict: '有金无火：无火则金得势来侵木，终成咎', quote: '戊人不贵南方火，见火须还带旺金，有金无火终成咎，有火无金亦不新' };
    }
  }

  if (!spec) return null;

  // ── 甲（眞火数五）──
  if (dayGan === '甲') {
    if (hasA && hasB && has('辰') && has('戌') && ny === '火') {
      return { stem: '甲', grid: '甲坤黄数五', verdict: '戊癸双全+辰戌土支+干音火：禄厚权清出帝都，子巳乃土成实之地最贵', quote: '甲人戊癸本非殊，或加从革应相呼，四位土支逢一二，禄厚权清出帝都' };
    }
    if (hasA && hasB && (has('辰') || has('戌'))) {
      return { stem: '甲', grid: '福禄归根', verdict: '戊癸化火生辰戌之土、土厚金壮为木之官：福禄浑厚，少步青云', quote: '甲乙相逢土最精，不逢木辱足珠珍，辰戌両位如逢火，少歩青云日益新' };
    }
    if (dai.length >= 1 && has('巳') && has('酉') && has('丑')) {
      return { stem: '甲', grid: '甲坤黄数五', verdict: `戊癸真火以${dai.join('、')}代之+巳酉丑福元旺水：秀实之气可贵`, quote: '用真火生真土，子巳乃土成实之地，巳酉丑福元旺水生焉' };
    }
    if ((gansCount(pillars, '丙') >= 1) && (has('子') || has('午'))) {
      return { stem: '甲', grid: '云汉秀气', verdict: '木人见火得旺水制（丙子丙午火中有水）：五行至清之气，初年达缙绅', quote: '甲人见火为孤独，水若相逢却至清，若见丙来加子午，定向初年达缙绅' };
    }
    if (countZhi(pillars, '寅') >= 2 && gansCount(pillars, '丙') + gansCount(pillars, '丁') >= 1) {
      return { stem: '甲', grid: '夭横无依', verdict: '甲禄在寅、寅重再逢火：火更有气庚辛受制，触事迍邅禄马不升', quote: '甲人寅重莫逢火，见火平生多坎坷，不然禄马不陞迁' };
    }
    // 破散离业：甲戌日+他柱见木+他柱临寅午戌（B3032 修：原判将日主甲与日支戌自计——恒真）
    if (dayGan === '甲' && pillars[2]?.gan + pillars[2]?.zhi === '甲戌' && (gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 2 || (pillars[2]?.gan !== '甲' && pillars.some((p, i) => i !== 2 && (p.gan === '甲' || p.gan === '乙')))) && countZhiIn(pillars.filter((_, i) => i !== 2), ['寅', '午', '戌']) >= 1) {
      return { stem: '甲', grid: '破散离业', verdict: '甲戌伏藏火再见木更临寅午戌：火炽焚伤飞驰不得归元，破财流移', quote: '甲戌本是火潜藏，木发其神转更忙，又値木临寅午戌，荡除家业远离乡' };
    }
    // 荫助清竒：败金逢旺土官神益壮——金生在巳逢丁巳、金旺在酉逢己酉，丁巳己酉二位土神化毒壮金本源（甲子甲午金带死败得壮）
    if ((pillars.some((p) => p.gan + p.zhi === '丁巳')) || (pillars.some((p) => p.gan + p.zhi === '己酉'))) {
      const metal = metalCount(pillars);
      if (metal >= 1) {
        return { stem: '甲', grid: '荫助清奇', verdict: '金败地（巳生酉旺）得丁巳/己酉土神化毒壮本源：阴阳得中金神挺持，见甲加子午云路峥嵘早岁通', quote: '丁蛇巳酉金偏慕，纵逢火盛不为防，若见甲来加子午，云路峥嵘早岁通' };
      }
    }
    // 天地有余：甲辰/甲戌干神本自生（木加辰戌土纳音火即本位发扬）——不得外加木，木多伤辰戌土不能为福
    if (pillars[2]?.gan + pillars[2]?.zhi === '甲辰' || pillars[2]?.gan + pillars[2]?.zhi === '甲戌') {
      const woodExtra = gansCount(pillars, '甲') + gansCount(pillars, '乙') - 1 + countZhiIn(pillars, ['寅', '卯', '亥']);
      if (woodExtra <= 0) {
        return { stem: '甲', grid: '天地有余', verdict: '甲辰/甲戌干神本自生（木加辰戌土纳音火）本位发扬：天地有余虚名虽有不迁升——不得外加木', quote: '甲辰甲戌皆炎火，木作干神本自生，重遇木神骈辅翼，虚名虽有不迁升' };
      }
      return { stem: '甲', grid: '天地有余', verdict: '甲辰/甲戌带纳音火再见木多：木伤辰戌之土不能为福——五行之理尤用消详', quote: '重遇木神骈辅翼，虚名虽有不迁升（木多则又伤辰戌之土不能为福）' };
    }
  }

  // ── 乙（四眞金太阴化气）──
  if (dayGan === '乙') {
    // 丙辛合+巳酉代：有丙无辛以酉代、有辛无丙以巳代（丙辛巳酉丑为贵）
    if ((hasA && (hasB || has('酉'))) || (hasB && (hasA || has('巳')))) {
      return { stem: '乙', grid: '乙四真金太阴化气', verdict: `丙辛真金有${dai.length ? fmtPair(dai) : '双全'}+巳酉丑子母俱旺：秀实之气故贵`, quote: '六乙之人遇丙辛，从魁大吉要传名，传送更加逢太乙，便是中书燮理人' };
    }
    if (pillars[1]?.zhi === '寅' && pillars[1]?.gan === '戊') {
      return { stem: '乙', grid: '滋荫返元', verdict: '正月戊寅髙阜之土、乙庚绝处逢父母：少年荣；见庚辰羊刃煞则领兵刑之任', quote: '六乙生人正月内，蛇窠逢土少年荣，若见刚金临煞位，必主兵权定塞尘' };
    }
    if (gansCount(pillars, '丙') + gansCount(pillars, '丁') >= 2 && gansCount(pillars, '壬') + gansCount(pillars, '癸') === 0 && !has('子') && !has('亥')) {
      return { stem: '乙', grid: '鬼作截福', verdict: '丙丁盛而无水制：金神不能发生，乙人所不喜——有水则五行还元', quote: '六乙怕逢丙丁盛，如无救助定成防，若値五行多水数，阳土相临主大隆' };
    }
  }

  // ── 丙（水干龙之数一）──
  if (dayGan === '丙') {
    if (hasA && hasB && (has('丑') || has('巳'))) {
      return { stem: '丙', grid: '丙水干龙之数一', verdict: `甲己真土（${fmtPair(dai)}）生金：丑金神墓地为秀实，名标金榜`, quote: '六丙生人不见丙，巳来同甲格最清，大吉若加并太乙，名标金榜世传名' };
    }
    if (has('巳') && has('酉') && has('丑')) {
      return { stem: '丙', grid: '福禄还藏', verdict: '从革局克财生官：得巳为真官之贵；寅午戌干头再逢丙甲其气愈壮', quote: '丙人从革火为良，又乘已位旺青扬，更得炎宫干木火，定知早达佐朝堂' };
    }
    if (has('子') && gansCount(pillars, '戊') + gansCount(pillars, '己') >= 1) {
      return { stem: '丙', grid: '中央夺福', verdict: '见子官神得位而逢土破：水不能胜终被所夺，魁罡火盛更伤残', quote: '丙人见子休逢土，福破中央夺将去，又加火向辰戌中，决定伤残终败露' };
    }
    if (pillars[2]?.gan + pillars[2]?.zhi === '丙寅' && gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1 && gansCount(pillars, '庚') + gansCount(pillars, '辛') === 0) {
      return { stem: '丙', grid: '截根无荫', verdict: '丙寅禄火长生之位逢甲寅生地见鬼：抑塞害妻害子，到老孤贫', quote: '丙寅为禄火长生，甲寅相遇不光荣，忧妻害子无兄弟，到老孤贫谩逞能' };
    }
    // 禄旺兴元：丙本自旺盛，火数多更一木最相和（一木足矣多为过），须一位金助其气——生火人官禄基，早年享福
    if (fireCount(pillars) >= 2 && gansCount(pillars, '甲') + gansCount(pillars, '乙') === 1 && metalCount(pillars) >= 1) {
      return { stem: '丙', grid: '禄旺兴元', verdict: '丙本自旺+火数多一木足矣（多为过）+一位金助其气生官禄基：刚明清健多荣禄，金神更壮早巍峩', quote: '六丙生人火数多，更加一木最相和，刚明清健多荣禄，金神更壮早巍峩' };
    }
    // 烟防灰飞：丙丁巳午皆火之地逢木益炎盛，须水制（相比和又有官神方有应）；无水制一味炎盛必倾亡
    if (fireCount(pillars) >= 2 && countZhiIn(pillars, ['巳', '午']) >= 1 && gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1) {
      const hasWater = waterCount(pillars) >= 1;
      return { stem: '丙', grid: '烟防灰飞', verdict: hasWater ? '火地逢木得水制：相比和又有官神方是有应' : '丙丁巳午火地逢木益炎盛无水制：一味炎盛才逢称意必倾亡', quote: '丙丁巳午皆逢木，炎上威风势猛强，更若五行无水制，才逢称意必倾亡' };
    }
    // 食神为鬼：丙见戊加申子（时人皆谓食神重），若见火神有生位则火旺土壮尭丙官——一生孤蹇禄难逢
    if (gansCount(pillars, '戊') >= 1 && (has('申') || has('子')) && fireCount(pillars) >= 1) {
      return { stem: '丙', grid: '食神为鬼', verdict: '丙见戊加申子时人皆谓食神重，再见火旺土壮尭丙人之官：无官，一生孤蹇禄难逢', quote: '丙人见戊加申子，时人皆谓食神重，若见火神有生位，一生孤蹇禄难逢' };
    }
  }

  // ── 丁（父木成数三）──
  if (dayGan === '丁') {
    if ((hasA || hasB) && dai.length >= 1 && has('申') && has('子') && has('辰')) {
      return { stem: '丁', grid: '丁火父木成数三', verdict: `戊癸为子如萌芽（${fmtPair(dai)}）+申子辰金水壮：位到公侯佩玉袍`, quote: '六丁戊癸本来髙，如加巳亥势雄豪，申子辰宫金水壮，位到公侯佩玉袍' };
    }
    if ((hasA || hasB) && has('亥')) {
      return { stem: '丁', grid: '丁火父木成数三', verdict: '戊癸秀实之气、亥乃成实之地：可贵（己代戊/子代癸之源）', quote: '丁生戊癸为子如萌芽，有癸无戊以子代之，有戊无癸以巳代之，皆为秀实之气' };
    }
    // 飞活清秀：北方水官神得地+金生官+木印续禄+无土损——基本牢壮财官印备，木神加防至三台
    if ((has('亥') || has('子')) && metalCount(pillars) >= 1 && gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1 && gansCount(pillars, '戊') + gansCount(pillars, '己') === 0) {
      return { stem: '丁', grid: '飞活清秀', verdict: '北方水官神得地+金生官+木印防禄+不逢土损：基本牢壮财官印备，木神加防至三台', quote: '丁人爱遇北方水，忽见食神再续来，局内不逢于土数，木神加防至三台' };
    }
    // 禄基成实：子午逢金——午上见金为财、子上见金生官，若无土犯分则气清禄厚
    if ((has('子') || has('午')) && metalCount(pillars) >= 1 && gansCount(pillars, '戊') + gansCount(pillars, '己') === 0) {
      return { stem: '丁', grid: '禄基成实', verdict: '金加子午带死败而丁人反喜（午见金为财、子见金生官）无土犯分：气清禄厚定扶圣主掌陶镕', quote: '金加子午多防暴，若是丁人又喜逢，更防五行无土数，定扶圣主掌陶镕' };
    }
    // 禄气差迟：丁见壬亥未是竒（壬不得地遇而不遇）+亥子正位得时——忽被土来争旺位则有声华亦差迟
    if ((gansCount(pillars, '壬') >= 1 || has('未')) && (has('亥') || has('子'))) {
      const earthRob = gansCount(pillars, '戊') + gansCount(pillars, '己') >= 1 || countZhiIn(pillars, ['辰', '戌', '丑', '未']) >= 2;
      return { stem: '丁', grid: '禄气差迟', verdict: earthRob ? '壬亥未是竒+亥子正位得时，被土争旺位（水土混杂终土胜）：谩有声华亦差迟' : '壬不得地遇而不遇、得水正位官神旺处自然壮', quote: '丁见壬亥未是竒，亥子相逢正得时，忽被土来争旺位，谩有声华亦差迟' };
    }
    // 破相孤独：土长生伤官大旺夺却水位（水土皆生于申就位为土所损）壬癸无依金生被害
    if (gansCount(pillars, '戊') + gansCount(pillars, '己') >= 2 && (has('申') || countZhiIn(pillars, ['辰', '戌', '丑', '未']) >= 1)) {
      return { stem: '丁', grid: '破相孤独', verdict: '六丁以水为福官，土长生（申）伤官大旺夺却水位、有呼无应其格卑下：损妻害子虚名难了达', quote: '六丁忌见土长生，损妻害子强争能，纵有虚名难了达，亦忧田宅乏兴营' };
    }
  }

  // ── 庚（四金阳之数）──
  if (dayGan === '庚') {
    if ((hasA || hasB) && has('丑') || (hasA || hasB) && has('未')) {
      return { stem: '庚', grid: '庚四金阳之数', verdict: `戊癸真火为庚金真官（${fmtPair(dai)}）+丑未大小吉助庚金：名播中华福禄辉`, quote: '六庚真数少人知，戊癸相逢遇者稀，大小吉神逢一二，名播中华福禄辉' };
    }
    if (has('巳') && has('午') && gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1 && gansCount(pillars, '庚') + gansCount(pillars, '辛') === 0 && gansCount(pillars, '壬') + gansCount(pillars, '癸') === 0) {
      return { stem: '庚', grid: '声誉远驰', verdict: '火加巳午官神得地+刚木滋氧、无金水消烁：学问过人掌枢机', quote: '庚人巳午逢刚木，学问过人世所稀，但无金神并水属，少驰声誉掌枢机' };
    }
    if (pillars[2]?.gan + pillars[2]?.zhi === '甲申' && gansCount(pillars, '壬') + gansCount(pillars, '癸') >= 2) {
      return { stem: '庚', grid: '禄鬼孤害', verdict: '火禄遇甲申+水数多生汗漫之水：禄难崇，到头辛苦', quote: '六庚火禄向甲申，水数才多不可逢，更値金神重叠见，到头辛苦禄难崇' };
    }
    // 相参成庆：金得土扶禄元有借+火临辰未两月（火生三月木墓六月源远相参）+木属主光荣
    if (gansCount(pillars, '戊') + gansCount(pillars, '己') >= 1 && countZhiIn(pillars, ['辰', '未']) >= 1 && gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1) {
      return { stem: '庚', grid: '相参成庆', verdict: '金得土扶禄元有借+火临辰未两月（火生三月木墓六月源远相参）+木属：其福愈壮主光荣', quote: '庚人爱得土来亲，火数相乘位显伦，春夏季中生月属，又加木属主光荣' };
    }
  }

  // ── 辛（天之水数）──
  if (dayGan === '辛') {
    if ((hasA || hasB) && dai.length >= 1 && (has('寅') || has('戌'))) {
      return { stem: '辛', grid: '六辛天之水数', verdict: `天乙生水丁壬（${fmtPair(dai)}）+天魁戌/功曹寅：名达朝堂职位清`, quote: '天数当先号六辛，喜逢亲子系丁壬，天魁合防功曹盛，名达朝堂职位清' };
    }
    if (has('卯') || has('酉')) {
      const hasFireStrong = countZhiIn(pillars, ['寅', '午', '戌']) >= 1;
      return { stem: '辛', grid: '先防后吉', verdict: hasFireStrong ? '卯酉火死败地+水损：得火神位寅午戌还元，转祸为福烜赫' : '卯酉值非善又逢水属：主迟蒙——火神胜位方可烜赫', quote: '辛人卯酉値非善，又逢水属主迟蒙，若见火神当胜位，定知烜赫众难同' };
    }
    if ((has('亥') || has('子')) && gansCount(pillars, '甲') + gansCount(pillars, '乙') === 0) {
      return { stem: '辛', grid: '禄气退休', verdict: '火居西北无气之乡又无木助：纵得爵命亦衰蹇休官', quote: '辛人火居西北地，无木相扶仕禄艰，纵得少年膺爵命，亦须衰蹇见休官' };
    }
    // 威高志远：水生木木生火展转相生（辛金得火六气相亲）；见水有损五行、又见木则水随木化不伤于火
    if (fireCount(pillars) >= 1 && waterCount(pillars) >= 1 && gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1) {
      return { stem: '辛', grid: '威高志远', verdict: '水生木木生火展转无穷、辛金得火六气相亲；得木则水随木化不伤于火：文中却作武中虎，武禄静塞尘', quote: '六辛要得火相亲，带水须凭见木神，文中却作武中虎，武禄还须静塞尘' };
    }
  }

  // ── 壬（眞木数三）──
  if (dayGan === '壬') {
    if ((hasA || hasB) && has('卯') && has('亥')) {
      return { stem: '壬', grid: '壬为真木数三', verdict: `丙辛真数（${fmtPair(dai)}）+太冲卯/登明亥木乘旺：金门紫绶`, quote: '六壬逢火自然光，丙辛交会势堂堂，太冲还共登明会，必是金门紫绶章' };
    }
    if (has('丑') || has('未') || has('申') || has('子')) {
      const nyFire = ny === '火';
      if (nyFire && gansCount(pillars, '戊') + gansCount(pillars, '己') >= 1) {
        return { stem: '壬', grid: '火奇续贵', verdict: '丑未土成实/申子土旺之乡+干音带火+土多：壬人食禄显著', quote: '六壬丑未兼申子，四位如逢火数奇，更値五行多土局，少年名位拥旌旗' };
      }
    }
    if (gansCount(pillars, '戊') >= 1 && (has('辰') || has('戌'))) {
      const hasJia = gansCount(pillars, '甲') >= 1;
      return { stem: '壬', grid: '天鬼相交', verdict: hasJia ? '见戊干鬼加魁罡，得甲阳木克戊：有所救' : '戊为干鬼加辰戌魁罡：祸患之端，身中带不安', quote: '六壬最怕干头戊，或加辰戌主伤残，不见甲来为救应，定主身中带不安' };
    }
    // 相呼集福：己亥生成之木下残切土不为壬官；五行火数多则巳亥木随火化藏巳官之土却得还元——不必更见水
    if ((has('巳') || has('亥')) && fireCount(pillars) >= 2) {
      return { stem: '壬', grid: '相呼集福', verdict: '己亥生成之木下残切土不为壬官；五行火数多则巳亥木随火化藏巳官之土还元：定期髙宦达金銮（不必更见水）', quote: '六壬巳亥不为官，忽逢水数禄须还，更値五行多火局，定期髙宦达金銮' };
    }
    // 反防成庆：繁刚木（甲辰甲戌干音火木/庚寅壬午资助）火旺则土盛气数纯全——寅宫并午位将相才
    const strongFireWood = pillars.some((p) => p.gan + p.zhi === '甲辰' || p.gan + p.zhi === '甲戌' || p.gan + p.zhi === '庚寅' || p.gan + p.zhi === '壬午');
    if (strongFireWood && countZhiIn(pillars, ['寅', '午']) >= 1) {
      return { stem: '壬', grid: '反防成庆', verdict: '繁刚木（甲辰/甲戌干音火木、庚寅/壬午资助）火旺土盛气数纯全+寅午位：必作朝中将相才', quote: '六壬若逢繁刚木，须得干音带火来，若是寅宫并午位，必作朝中将相才' };
    }
  }

  // ── 癸（眞火数二）──
  if (dayGan === '癸') {
    if ((hasA || hasB) && (has('亥') || has('卯') || has('未'))) {
      return { stem: '癸', grid: '癸为真火数二', verdict: `甲己真土（${fmtPair(dai)}）+曲直亥卯未木气：阴从母生其子，清奇之格`, quote: '六癸生逢曲直加，如临甲巳最为佳，更加传送还为贵，禄仕千钟福寿遐' };
    }
    if (has('亥') || has('子')) {
      const earthBad = gansCount(pillars, '戊') + gansCount(pillars, '己') >= 1 && !(has('寅') || has('巳'));
      return { stem: '癸', grid: '互相福应', verdict: earthBad ? '亥子聚气而见土、又无寅巳通根：土水争强反为不好' : '亥子水聚之地不见土：自光荣一气清纯', quote: '六癸人生多亥子，不逢土数自光荣，若得土加寅巳上，不须亥子卽为清' };
    }
    if (gansCount(pillars, '己') >= 1 && (pillars[0]?.gan + pillars[0]?.zhi === '己丑' || pillars[0]?.gan + pillars[0]?.zhi === '己未')) {
      return { stem: '癸', grid: '天鬼为滞', verdict: '以戊为官见己为阴阳失序反鬼+己丑己未夹攻：福气藐然', quote: '六癸人逢巳是殃，不逢甲数尽乖张，莫教丑未乘于火，定知贫贱永无粮' };
    }
  }

  return null;
}

/**
 * B3033 纳音延伸篇 16 段（三命通会卷四 145888~147308：滋荫福元→长鬼为殃）。
 * 口径：以日柱纳音五行为「木人/火人/土人/金人/水人」主体，逐段按「生地/败地/特定干支柱+五行加入」判定。
 * 与 assessGanShenBianti（十干真数篇）并列注记——语料两篇语义并列（同一盘可各断一条），非互斥 first-match。
 */
export function assessNayinYanshen(pillars: PillarLite[]): GanShenBiantiHit | null {
  const dayPillars = pillars[2];
  if (!dayPillars) return null;
  const ny = getNayinElement(getNayin(dayPillars.gan + dayPillars.zhi));
  // ── B3033 纳音延伸篇（偏移 145888~147308：滋荫福元→长鬼为殃）──
  // 口径：以日柱纳音五行为「木人/火人/土人/金人/水人」主体，逐段按「生地/败地/干音+五行加入」判定（逐柱纳音粗判，非仅日柱）
  const nyEl = ny;
  const nanyinOf = (i: number): string => {
    const p = pillars[i];
    return p ? getNayinElement(getNayin(p.gan + p.zhi)) : '';
  };
  // 木人（日柱纳音木）
  if (nyEl === '木') {
    // 滋荫福元：木生在亥（日柱纳音木而支亥，如乙亥火…癸亥水→用纳音癸亥水滋木？语料「木逢癸亥」=纳音木逢癸亥柱水滋）——日柱外见癸亥柱
    if (pillars.some((p, i) => i !== 2 && p.gan + p.zhi === '癸亥')) {
      const nw = countZhiIn(pillars, ['戌', '亥']) >= 1 && metalCount(pillars) >= 1;
      return { stem: '纳音', grid: '滋荫福元', verdict: nw ? '木逢癸亥正长生得滋益+西北带金生水：木转壮健源深达远，清华禄自存' : '木逢癸亥正长生荫益根元：生中逢生最为喜，必大亨', quote: '木逢癸亥正长生，荫益根元必大亨，更有金临西北位，定主清华禄自存' };
    }
    // 变鬼为官：壬申/癸酉劒锋金临官尧木最怕；亥子见水化藏金毒→返作清达
    if (pillars.some((p) => p.gan + p.zhi === '壬申' || p.gan + p.zhi === '癸酉')) {
      const saved = countZhiIn(pillars, ['亥', '子']) >= 1;
      return { stem: '纳音', grid: '变鬼为官', verdict: saved ? '壬申癸酉劒锋金乘临官尧木，得亥子水神化藏金毒：金不能害木，返作清达显赫人' : '木人最怕逢壬申，若逢癸酉祸增新（劒锋金临官旺地尧木）', quote: '木人最怕逢壬申，若逢癸酉祸增新，但得水临西北地，返作清达显赫人' };
    }
    // 破祸成福：辛亥（木生处逢金=生地见鬼）得火救+火木俱盛则金销
    if (pillars.some((p, i) => i !== 2 && p.gan + p.zhi === '辛亥')) {
      const saved = fireCount(pillars) >= 1 && gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1;
      return { stem: '纳音', grid: '破祸成福', verdict: saved ? '木生处逢辛亥金谓之生地见鬼，得火救之金不敢用事木乃出：功名事成' : '木逢辛亥不长生，不逢火制禄难存', quote: '木逢辛亥不长生，不逢火制禄难存，火神与木俱繁盛，何虑功名事不成' };
    }
    // 鬼气临官：木人火盛灰飞烟灭，得水制火；无水又从革金局则甲乙窘气
    if (fireCount(pillars) >= 2) {
      const saved = waterCount(pillars) >= 1;
      return { stem: '纳音', grid: '鬼气临官', verdict: saved ? '木人火盛得水制火：免灰飞烟灭' : '木人火盛则灰飞烟灭，无水制火局；再见金局其神锐利甲乙窘气：一生险难不安宁', quote: '木人怕见火神兴，无水相临主祸迎，更被金来加局内，一生险难不安宁' };
    }
  }
  // 火人（日柱纳音火）
  if (nyEl === '火') {
    // 根源浑厚：火人日月时带水神+亥卯未干头阴木+寅午戌纳音金剋木生火官
    if (waterCount(pillars) >= 1 && (pillars[0]?.zhi === '亥' || pillars[0]?.zhi === '卯' || pillars[0]?.zhi === '未' || pillars[3]?.zhi === '亥' || pillars[3]?.zhi === '卯' || pillars[3]?.zhi === '未') && (gansCount(pillars, '乙') >= 1 || countZhiIn(pillars, ['亥', '卯', '未']) >= 2) && nanyinOf(0) === '金' || nanyinOf(1) === '金' || nanyinOf(3) === '金') {
      return { stem: '纳音', grid: '根源浑厚', verdict: '火人日月时带水神则火无发露，亥卯未阴木生火不絶+寅午戌纳音金剋木生出火官：五行脱体还元，食禄清官', quote: '火人日月时遭水，须逢曲直乙为干，若得炎宫金纳地，定知食禄是清官' };
    }
    // 兑宫生鬼：火败地（卯）见金+水→金不能为财与水为鬼
    if (countZhiIn(pillars, ['卯']) >= 1 && metalCount(pillars) >= 1 && waterCount(pillars) >= 1) {
      return { stem: '纳音', grid: '兑宫生鬼', verdict: '火至败地（卯）见金则生出水，力不能胜与水为鬼：伤残夭折受病肺连心', quote: '火神败地莫逢金，见水加来愈不禁，不见伤残并夭折，定须受病肺连心' };
    }
    // 迍蹇多灾：火众于生地（寅）却见水（甲寅之类）；须少木资之
    if (countZhiIn(pillars, ['寅']) >= 1 && waterCount(pillars) >= 1) {
      const saved = gansCount(pillars, '甲') + gansCount(pillars, '乙') === 1;
      return { stem: '纳音', grid: '迍蹇多灾', verdict: saved ? '火神稍众得少木资之：有不穷之象' : '众火须防水在寅（如甲寅水），火神多见水何以堪：迍坎谩劳神，到老身孤背六亲', quote: '众火须防水在寅，平生迍坎谩劳神，资财必竟难充溢，到老身孤背六亲' };
    }
  }
  // 土人（日柱纳音土）
  if (nyEl === '土') {
    // 气数淳厚：土数重+火扶（火加巳午土强壮）
    if (gansCount(pillars, '戊') + gansCount(pillars, '己') >= 2 && fireCount(pillars) >= 1 && countZhiIn(pillars, ['巳', '午']) >= 1) {
      return { stem: '纳音', grid: '气数淳厚', verdict: '土数既重借火扶持生生不穷+火加巳午土强壮：职位清华禄益强，盛德髙风处处彰', quote: '土人土重火炎扬，职位清华禄益强，火加巳午逢诸土，盛德髙风处处彰' };
    }
    // 五木成烟：土借木为文曲+带火+重见木神临巽地（干木且同柱支巳=木神坐巽）
    if (fireCount(pillars) >= 1 && pillars.some((p) => (p.gan === '甲' || p.gan === '乙') && p.zhi === '巳')) {
      return { stem: '纳音', grid: '五木成烟', verdict: '土无火不通爽木无土不安植，带火+巳土见木展转生育聚成一体：髙甲陞名福庆开', quote: '土人借木为文曲，四位之中带火来，重见木神临巽地，髙甲陞名福庆开' };
    }
    // 救助减福：火数旺多并生一土其气大燥+水制火虽有救解终不为吉
    if (fireCount(pillars) >= 3 && waterCount(pillars) >= 1) {
      return { stem: '纳音', grid: '救助减福', verdict: '火数旺多并来生一土其气大燥，忽见水返制火：五行虽有救解终不为吉兆，纵免灾殃还坎坷', quote: '土人强位逢诸火，更加火旺生灾祸，就中若见水神波，纵免灾殃还坎坷' };
    }
    // 基本衰弱：土重嫌巳酉（土水败地重重见之则困）+水近土傍
    if (countZhiIn(pillars, ['巳', '酉']) >= 2 && waterCount(pillars) >= 1) {
      return { stem: '纳音', grid: '基本衰弱', verdict: '巳酉乃土水败地重重见之则困，水能胜于火（水到衰乡不如土到酉宫眞败地）：卖尽田园无地耕', quote: '土人若重嫌巳酉，区区终是谩劳生，水近土傍犹见祸，卖尽田园无地耕' };
    }
  }
  // 金人（日柱纳音金）
  if (nyEl === '金') {
    // 滋荫成官：金多（干金/支金/纳音金柱合计）+土+木或火、无水（生旺被鬼所制忌）
    const nayinGold = pillars.filter((p) => getNayinElement(getNayin(p.gan + p.zhi)) === '金').length;
    if (metalCount(pillars) + nayinGold >= 2 && gansCount(pillars, '戊') + gansCount(pillars, '己') >= 1 && (gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1 || fireCount(pillars) >= 1) && waterCount(pillars) === 0) {
      return { stem: '纳音', grid: '滋荫成官', verdict: '金多逢土不为灾（金多自带旺火不为害），切忌金神带水来；木逐火神生旺土发荣：名位足资财', quote: '金多逢土不为灾，切忌金神带水来，木逐火神生旺土，发荣名位足资财' };
    }
    // 天盗离乡：金生处（巳）见乙巳火被火截住+木扶火益壮金自销炼
    if (pillars.some((p, i) => i !== 2 && p.gan + p.zhi === '乙巳')) {
      const woodFed = gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1;
      return { stem: '纳音', grid: '天盗离乡', verdict: woodFed ? '金生处见乙巳火被火截住+木扶火势益壮金自销炼：定残骨肉远离乡' : '金遭乙巳大乖张（生处见火被截住）', quote: '金遭乙巳大乖张，木数来逢主夭亡，便使水多难抑制，定残骨肉远离乡' };
    }
  }
  // 水人（日柱纳音水）
  if (nyEl === '水') {
    // 源远流清：金为水本源+木得水滋；无水火但得金气发露则禄清彻
    if (metalCount(pillars) >= 1 && fireCount(pillars) === 0 && (gansCount(pillars, '甲') + gansCount(pillars, '乙') >= 1 || countZhiIn(pillars, ['寅', '卯', '亥', '未']) >= 1)) {
      return { stem: '纳音', grid: '源远流清', verdict: '金为水本源木得水滋深为利用；五行无水火但得金气发露生出禄源自然清彻：少年登显第', quote: '水人见木为本利，得火相逢防害至，更无火木见金神，决主少年登显第' };
    }
    // 无救成防：戊申/戊寅土成实之地水生处受制病处见鬼；见魁罡鬼气无以化藏
    if (pillars.some((p, i) => i !== 2 && (p.gan + p.zhi === '戊申' || p.gan + p.zhi === '戊寅'))) {
      const kui = gansCount(pillars, '丙') >= 1 && countZhiIn(pillars, ['辰', '戌']) >= 1;
      return { stem: '纳音', grid: '无救成防', verdict: kui ? '戊申戊寅土成实截防根源+魁罡鬼气无以化藏：可谓困矣' : '水人切忌戊申寅截防根源（生处受制病处见鬼）主祸频；局内不逢金发露半生波却受艰辛', quote: '水人切忌戊申寅，截防根源主祸频，局内不逢金发露，半生波却受艰辛' };
    }
    // 长鬼为殃：寅午火生旺炎炽水神竭+丙加辰戌转衰
    if (countZhiIn(pillars, ['寅', '午']) >= 2 || (countZhiIn(pillars, ['寅', '午']) >= 1 && fireCount(pillars) >= 2)) {
      const kui = pillars.some((p) => p.gan === '丙') && countZhiIn(pillars, ['辰', '戌']) >= 1;
      return { stem: '纳音', grid: '长鬼为殃', verdict: kui ? '寅午火生旺炎炽水神竭+丙加辰戌魁罡转衰：定知夭折见悲伤' : '水人大怕火炎扬（寅午火生旺之地炎炽）：水神如此则竭矣', quote: '水人大怕火炎扬，寅午相逢转更忙，若见丙加辰戌位，定知夭折见悲伤' };
    }
  }
  return null;
}

function gansCount(pillars: PillarLite[], g: string): number {
  return pillars.filter(p => p.gan === g).length;
}

function countZhi(pillars: PillarLite[], z: string): number {
  return pillars.filter(p => p.zhi === z).length;
}

function countZhiIn(pillars: PillarLite[], zs: string[]): number {
  return pillars.filter(p => zs.includes(p.zhi)).length;
}

/** 五行计数（干直取+支本气寄宫粗判：金=申酉、水=亥子、火=巳午，B3032 补实装格用） */
function metalCount(pillars: PillarLite[]): number {
  return gansCount(pillars, '庚') + gansCount(pillars, '辛') + countZhiIn(pillars, ['申', '酉']);
}

function waterCount(pillars: PillarLite[]): number {
  return gansCount(pillars, '壬') + gansCount(pillars, '癸') + countZhiIn(pillars, ['亥', '子']);
}

function fireCount(pillars: PillarLite[]): number {
  return gansCount(pillars, '丙') + gansCount(pillars, '丁') + countZhiIn(pillars, ['巳', '午']);
}
