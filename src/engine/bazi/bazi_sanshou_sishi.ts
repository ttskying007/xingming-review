/**
 * B3034 三兽四势格系+胎元受气系：《三命通会》卷六（青龙伏形→八专禄旺，偏移 200281 起）
 *
 * 语料结构（顺序排列的并列格，非 first-match 互斥——多命中全出，同 B3033 两篇并列决策）：
 *  ① 青龙伏形：甲申甲戌乙巳乙酉乙丑五日坐下财官，月令有托官星得地，不见伤官，金木相停；
 *     乙巳日时名青龙伏藏——主饮酒有失暗损福寿（负向变体）。
 *  ② 白虎持势：庚午庚寅庚戌辛巳辛卯辛未六日坐下财官印贵，日主有托受生气或官旺得时有助；
 *     辛卯日时犯白虎——不利勇猛战斗，多有眼目之疾，重犯尤忌（负向变体）。
 *  ③ 朱雀乘风：丙丁喜居金水之乡身旺有托——丙子丁亥水火既济；申子辰水局亦为既济；
 *     丙申丙辰丁酉丁丑身有托财官旺相俱吉；丁未日时名朱雀折足（负向变体，有甲乙则有子孙）。
 *  ④ 玄武当权（通会版）：壬寅壬午壬戌壬辰癸巳癸丑癸未俱坐下财官印，身旺有依托官星通月令为贵；
 *     大忌水局伤官重并；壬辰日时名玄武受戮（负向变体）。与 B1301 命海卷八版重叠（支组六日），
 *     通会版七坐+水局伤官忌+受戮负向——补判另立。
 *  ⑤ 勾陈得位（通会版）：戊寅戊辰戊子戊申己卯己亥己未皆坐下财官印，身旺官得时贵/财得时富，
 *     不见伤官劫财为妙，忌冲刑煞旺生灾。与 B2846 金鼎赋版重叠（戊己+寅卯支见）——另立通会版。
 *  ⑥ 胎元财官（受气）：五行绝处即是胎元——甲申乙酉丙子丁亥戊寅己亥庚寅辛卯壬午癸未十日；
 *     身旺财官有气为贵（胞胎逢印绶 bazi_yinshou_lun 已实装，本格做受气十日正判，重叠登记）。
 *  ⑦ 还魂借气：木绝在申遇甲申、金绝在寅遇戊寅（verbatim 两例；通式扩展诚实登记）。
 *  ⑧ 阴借阳生：五阴日逢阳长生——乙得亥、丁得寅、己得申、辛得巳、癸得申；大忌官煞混杂贫苦。
 *  ⑨ 生处聚生：印绶生身+引日长生之地；柱有官星尤贵；大忌克印之辰。
 *  ⑩ 八专禄旺：甲寅乙卯庚申辛酉四日自专禄旺为正；甲乙宜亥卯未寅月成木局、庚申宜巳酉丑申月
 *     成金局为秀气纯而不杂；柱有官煞身强不畏但混杂则禄不得专；带财印食为福；怕比肩劫财；
 *     柱无财食官印多孤或为僧道——干与支同损财伤妻。
 *
 * 诚实登记（不实装）：伏元贵煞（叙事型 10+ 分支且需月令旺衰交互，不可规则化）；
 * 还魂借气通式扩展（绝位表×干扶助组合，语料仅两例）；各格「岁运同」运级触发。
 */

import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface SanshouHit {
  grid: string;
  verdict: string;
  quote: string;
}

const GAN_WX: Readonly<Record<string, string>> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX: Readonly<Record<string, string>> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const ganWx = (g: string): string => GAN_WX[g] ?? '';
const zhiWx = (z: string): string => ZHI_WX[z] ?? '';

const SHENG: Readonly<Record<string, string>> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Readonly<Record<string, string>> = { 金: '木', 木: '土', 土: '水', 水: '火', 火: '金' };
/** 克我者=官煞五行 */
const GUAN_WX: Readonly<Record<string, string>> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
const YANG = '甲丙戊庚壬';

/** 我生者异性=伤官 */
function isShangGuan(dayGan: string, otherGan: string): boolean {
  const dw = ganWx(dayGan);
  const ow = ganWx(otherGan);
  if (!dw || !ow || dw === ow) return false;
  if (SHENG[dw] !== ow) return false;
  return YANG.includes(dayGan) !== YANG.includes(otherGan);
}

/** 克我者=官煞 */
function isGuanSha(dayGan: string, otherGan: string): boolean {
  const dw = ganWx(dayGan);
  const ow = ganWx(otherGan);
  if (!dw || !ow || dw === ow) return false;
  return KE[ow] === dw;
}

/** 生我者=印 */
function isYin(dayGan: string, otherGan: string): boolean {
  const dw = ganWx(dayGan);
  const ow = ganWx(otherGan);
  if (!dw || !ow || dw === ow) return false;
  return SHENG[ow] === dw;
}

/** 同我异干=比劫 */
const isBiJian = (dayGan: string, otherGan: string): boolean =>
  ganWx(dayGan) === ganWx(otherGan) && dayGan !== otherGan;

const otherGans = (ps: PillarLite[]): string[] =>
  ps.filter((_, i) => i !== 2).map((p) => p.gan).filter(Boolean);
const otherZhis = (ps: PillarLite[]): string[] =>
  ps.filter((_, i) => i !== 2).map((p) => p.zhi).filter(Boolean);
const allGans = (ps: PillarLite[]): string[] => ps.map((p) => p.gan).filter(Boolean);
const allZhis = (ps: PillarLite[]): string[] => ps.map((p) => p.zhi).filter(Boolean);

/** 官星有气：他干透官煞或他支主气为官煞根 */
function guanShaYouQi(dayGan: string, ps: PillarLite[]): boolean {
  const guanWx = GUAN_WX[ganWx(dayGan)];
  if (!guanWx) return false;
  return otherGans(ps).some((g) => ganWx(g) === guanWx) ||
    otherZhis(ps).some((z) => zhiWx(z) === guanWx);
}

/** 身旺有托：他支通根或他干比劫 */
function shenYouTuo(dayGan: string, ps: PillarLite[]): boolean {
  const dw = ganWx(dayGan);
  return otherZhis(ps).some((z) => zhiWx(z) === dw) ||
    otherGans(ps).some((g) => ganWx(g) === dw);
}

/** 印透他干 */
const yinTou = (dayGan: string, ps: PillarLite[]): boolean =>
  otherGans(ps).some((g) => isYin(dayGan, g));

/** 财星有气：他干透财或他支主气为财根 */
function caiYouQi(dayGan: string, ps: PillarLite[]): boolean {
  const caiWx = KE[ganWx(dayGan)];
  if (!caiWx) return false;
  return otherGans(ps).some((g) => ganWx(g) === caiWx) ||
    otherZhis(ps).some((z) => zhiWx(z) === caiWx);
}

const juCount = (ps: PillarLite[], members: string[]): number =>
  allZhis(ps).filter((z) => members.includes(z)).length;
const shenZiChenJu = (ps: PillarLite[]): boolean => juCount(ps, ['申', '子', '辰']) >= 2;
const haiMaoWeiJu = (ps: PillarLite[]): boolean => juCount(ps, ['亥', '卯', '未']) >= 2;
const siYouChouJu = (ps: PillarLite[]): boolean => juCount(ps, ['巳', '酉', '丑']) >= 2;

/** 水局伤官重并：亥子支≥2+干透伤官（玄武大忌） */
function shuiJuShangGuanZhong(dayGan: string, ps: PillarLite[]): boolean {
  const hasWater = allZhis(ps).filter((z) => ['亥', '子'].includes(z)).length >= 2;
  const sgTou = allGans(ps).some((g) => isShangGuan(dayGan, g));
  return hasWater && sgTou;
}

const CHONG: Readonly<Record<string, string>> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

/** 日支被他支冲 */
const dayZhiChong = (ps: PillarLite[]): boolean => {
  const dz = ps[2]?.zhi;
  if (!dz) return false;
  return otherZhis(ps).some((z) => CHONG[z] === dz);
};

const CHANGSHENG: Readonly<Record<string, string>> = {
  甲: '亥', 乙: '午', 丙: '寅', 丁: '酉', 戊: '寅',
  己: '酉', 庚: '巳', 辛: '子', 壬: '申', 癸: '卯',
};

/** 三兽四势格系主入口：并列格多命中全出（语料顺序排列非互斥） */
export function assessSanshouSishi(ps: PillarLite[]): SanshouHit[] {
  const hits: SanshouHit[] = [];
  const dayP = ps[2];
  if (!dayP || !dayP.gan || !dayP.zhi) return hits;
  const dayGan = dayP.gan;
  const dayZhi = dayP.zhi;
  const dayPillar = dayGan + dayZhi;
  const noShangGuan = !allGans(ps).some((g) => isShangGuan(dayGan, g));
  const noJieCai = !allGans(ps).some((g) => ganWx(g) === ganWx(dayGan) && g !== dayGan);

  // ① 青龙伏形
  if (['甲申', '甲戌', '乙巳', '乙酉', '乙丑'].includes(dayPillar)) {
    if (guanShaYouQi(dayGan, ps) && noShangGuan) {
      hits.push({
        grid: '青龙伏形',
        verdict: `${dayPillar}日坐下财官+官星得地+不见伤官：甲乙木伏于金，金木相停为合象，财官两美不寻常`,
        quote: '甲乙如居申酉乡，木逢春旺最为良，四柱若逢库相助，财官两美不寻常',
      });
    }
    if (dayPillar === '乙巳') {
      hits.push({
        grid: '青龙伏藏',
        verdict: '乙巳日时名青龙伏藏：主饮酒有失，暗损福寿，不饮则可',
        quote: '有以乙巳日时名青龙伏藏，主饮酒有失，暗损福寿，不饮则可',
      });
    }
  }

  // ② 白虎持势
  if (['庚午', '庚寅', '庚戌', '辛巳', '辛卯', '辛未'].includes(dayPillar)) {
    const tuo = shenYouTuo(dayGan, ps) || yinTou(dayGan, ps);
    if (tuo || guanShaYouQi(dayGan, ps)) {
      hits.push({
        grid: '白虎持势',
        verdict: `${dayPillar}日坐下财官印贵+${tuo ? '日主有托受生气' : '官旺得时有助'}：庚辛金得其势，用官必贵用财必富`,
        quote: '白虎持世寅卯强，如临巳午未戌乡，四野遇之多富贵，必向皇都作栋梁',
      });
    }
    if (dayPillar === '辛卯') {
      hits.push({
        grid: '犯白虎',
        verdict: '辛卯日时犯白虎：不利勇猛战斗，令人多有眼目之疾，重犯尤忌',
        quote: '有以辛卯日时犯白虎，不利勇猛战鬭，令人多有眼目之疾，重犯尤忌之',
      });
    }
  }

  // ③ 朱雀乘风
  if (['丙', '丁'].includes(dayGan)) {
    if (['丙子', '丁亥'].includes(dayPillar)) {
      hits.push({
        grid: '朱雀乘风',
        verdict: `${dayPillar}日水火既济+合胎元受气之贵+官旺财旺为上：丙丁喜居金水之乡身旺有托`,
        quote: '朱雀乘风是丙丁，如逢金水便峥嵘，申子辰乡多贵达，逢时金殿玉阶行',
      });
    } else if (['丙申', '丙辰', '丁酉', '丁丑'].includes(dayPillar) && shenYouTuo(dayGan, ps) &&
      (caiYouQi(dayGan, ps) || guanShaYouQi(dayGan, ps))) {
      hits.push({
        grid: '朱雀乘风',
        verdict: `${dayPillar}日身有托生气相扶+财官旺相俱吉：火旺得水以成既济之功，须水火相停不致偏枯`,
        quote: '朱雀乘风是丙丁，如逢金水便峥嵘，申子辰乡多贵达，逢时金殿玉阶行',
      });
    } else if (shenYouTuo(dayGan, ps) && shenZiChenJu(ps)) {
      hits.push({
        grid: '朱雀乘风',
        verdict: '丙丁日见申子辰水局为水火既济：身旺有托富贵',
        quote: '丙丁有申子辰水局，亦为既济。赋云：火旺得水，以成既济之功',
      });
    }
    if (dayPillar === '丁未') {
      const hasJiaYi = allGans(ps).some((g) => ['甲', '乙'].includes(g));
      hits.push({
        grid: '朱雀折足',
        verdict: hasJiaYi
          ? '丁未日时名朱雀折足：大不利六畜亡散死伤或患疮疾；有甲乙则有子孙'
          : '丁未日时名朱雀折足：大不利六畜亡散死伤或患疮疾（柱无甲乙，子息亦艰）',
        quote: '有以丁未日时名朱雀折足，大不利六畜，亡散死伤，或患疮疾，有甲乙则有子孙',
      });
    }
  }

  // ④ 玄武当权（通会版）
  if (['壬寅', '壬午', '壬戌', '壬辰', '癸巳', '癸丑', '癸未'].includes(dayPillar)) {
    const tuo = shenYouTuo(dayGan, ps);
    const guan = guanShaYouQi(dayGan, ps);
    if (tuo && guan) {
      hits.push({
        grid: '玄武当权',
        verdict: `${dayPillar}日坐下财官印+身旺有依托+官星有气：玄武当权亦持势之义，无破当为大用人`,
        quote: '玄武当权要得真，日干壬癸坐财星，官星若也居门户，无破当为大用人',
      });
    }
    if (shuiJuShangGuanZhong(dayGan, ps)) {
      hits.push({
        grid: '玄武忌格',
        verdict: '玄武当权大忌水局伤官重并：防恶死于不义',
        quote: '大忌水局伤官重并，防恶死于不义',
      });
    }
    if (dayPillar === '壬辰') {
      hits.push({
        grid: '玄武受戮',
        verdict: '壬辰日时名玄武受戮：主官员被防，有失小人是非不宁',
        quote: '有以壬辰日时名玄武受戮，主官员被防，有失小人是非不宁',
      });
    }
  }

  // ⑤ 勾陈得位（通会版）
  if (['戊寅', '戊辰', '戊子', '戊申', '己卯', '己亥', '己未'].includes(dayPillar)) {
    const guan = guanShaYouQi(dayGan, ps);
    const cai = caiYouQi(dayGan, ps);
    if ((guan || cai) && noShangGuan && noJieCai) {
      hits.push({
        grid: '勾陈得位',
        verdict: `${dayPillar}日坐下财官印+身旺+${guan ? '官得时者贵' : '财得时者富'}+不见伤官劫财：勾陈当位列朝班`,
        quote: '日干戊己坐财官，号曰勾陈得位看，知有大财分瑞气，命中值此列朝班',
      });
    }
    if (dayZhiChong(ps)) {
      hits.push({
        grid: '勾陈忌冲',
        verdict: '勾陈得位忌冲刑煞旺生灾：日支被冲破格',
        quote: '忌冲刑煞旺生灾，岁运同',
      });
    }
  }

  // ⑥ 胎元财官（受气）
  if (['甲申', '乙酉', '丙子', '丁亥', '戊寅', '己亥', '庚寅', '辛卯', '壬午', '癸未'].includes(dayPillar)) {
    if (shenYouTuo(dayGan, ps) && (caiYouQi(dayGan, ps) || guanShaYouQi(dayGan, ps))) {
      hits.push({
        grid: '胎元财官',
        verdict: `${dayPillar}日五行绝处受气+身旺+财官有气：遇此日生但要身旺财官有气为贵，八字虽不入格富贵亦有盈余`,
        quote: '五行绝处即是胎元，生日逢之，名曰受气……遇此日生，但要身旺，财官有气为贵',
      });
    }
  }

  // ⑦ 还魂借气（verbatim 两例；通式扩展诚实登记）
  if (dayPillar === '甲申' && yinTou('甲', ps)) {
    hits.push({
      grid: '还魂借气',
      verdict: '木绝在申而遇甲申（印生扶）：五行自死绝而有救相还，最吉',
      quote: '五行自死绝而有救相还者，如木绝在申而遇甲申、金绝在寅而遇戊寅之类，最吉',
    });
  }
  if (dayPillar === '戊寅' && yinTou('戊', ps)) {
    hits.push({
      grid: '还魂借气',
      verdict: '金绝在寅而遇戊寅（印生扶）：五行自死绝而有救相还，最吉',
      quote: '五行自死绝而有救相还者，如木绝在申而遇甲申、金绝在寅而遇戊寅之类，最吉',
    });
  }

  // ⑧ 阴借阳生：五阴日逢阳长生
  const YIN_JIE_YANG: Readonly<Record<string, { zhi: string; wu: string }>> = {
    乙: { zhi: '亥', wu: '炭柴之木无亥不能生' },
    丁: { zhi: '寅', wu: '石精之火无寅不能复明' },
    己: { zhi: '申', wu: '粪壤之土无申不能生物' },
    辛: { zhi: '巳', wu: '流沙之金无巳不能生' },
    癸: { zhi: '申', wu: '脂膏之水无申则为凝结' },
  };
  const yjy = YIN_JIE_YANG[dayGan];
  // 语料五例均为日支或他柱见借生位（乙亥日/丁酉日得寅/己卯日得申/辛亥日得巳/癸卯日得申）
  if (yjy && allZhis(ps).includes(yjy.zhi)) {
    const guanCount = allGans(ps).filter((g) => isGuanSha(dayGan, g)).length;
    hits.push({
      grid: '阴借阳生',
      verdict: guanCount >= 2
        ? `${dayPillar}日五阴日诞喜阳生（${yjy.wu}）；大忌官煞混杂——贫苦`
        : `${dayPillar}日五阴日诞喜阳生（${yjy.wu}）；命入格更年通月气者大贵`,
      quote: '五阴日诞喜阳生，若是年支福最亨，月气得通须大贵，惟嫌官煞主孤贫',
    });
  }

  // ⑨ 生处聚生：印绶生身+引日长生之地；柱有官星尤贵
  {
    const cs = CHANGSHENG[dayGan];
    if (cs && yinTou(dayGan, ps) && allZhis(ps).includes(cs)) {
      const guan = allGans(ps).some((g) => isGuanSha(dayGan, g));
      hits.push({
        grid: '生处聚生',
        verdict: guan
          ? '印绶生身+引日长生之地+柱有官星：生处聚生五马诸侯之贵（尤贵）'
          : '印绶生身+引日长生之地：生处聚生五马诸侯之贵',
        quote: '生处聚生福最佳，印绶引旺福无涯，长生复到长生地，五马诸侯富贵家',
      });
    }
  }

  // ⑩ 八专禄旺：干支同类四日
  if (['甲寅', '乙卯', '庚申', '辛酉'].includes(dayPillar)) {
    const dw = ganWx(dayGan);
    const juOk = (dw === '木' && (haiMaoWeiJu(ps) || otherZhis(ps).includes('寅'))) ||
      (dw === '金' && (siYouChouJu(ps) || otherZhis(ps).includes('申')));
    const guanZa = guanShaYouQi(dayGan, ps);
    if (juOk && guanZa) {
      hits.push({
        grid: '八专禄旺',
        verdict: `${dayPillar}日自专禄旺+${dw === '木' ? '亥卯未寅月成木局' : '巳酉丑申月成金局'}+柱有官煞：身强不畏，但混杂则禄不得专，终为有祸`,
        quote: '干与支同，损财伤妻。柱有官煞虽身强不畏，但混杂则禄不得专，终为有祸',
      });
    } else if (juOk) {
      hits.push({
        grid: '八专禄旺',
        verdict: `${dayPillar}日自专禄旺+${dw === '木' ? '亥卯未寅月成木局' : '巳酉丑申月成金局'}：秀气纯而不杂，为人聪明有寿，平生少病多好酒色`,
        quote: '干与支同，损财伤妻。柱有官煞虽身强不畏，但混杂则禄不得专，终为有祸',
      });
    }
  }

  return hits;
}
