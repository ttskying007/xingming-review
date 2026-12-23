/**
 * B1671 喜忌篇续（神峰通考 L1814-1819）两则命局级结构化
 *
 * 1. 财官印长生四孟格局（L1816「官星财气长生，镇居于寅申巳亥」）：支寅申巳亥≥3
 *    →positive「四孟格局」；壬申辛亥己巳丙寅古籍例（4 孟齐）为锁锚。
 * 2. 戊日庚申专旺食神（L1818「庚申时逢戊日名食神干旺之方。岁月犯甲丙寅卯
 *    遇而不遇」）：戊日+庚申时→positive 专旺食神（财源在申中壬水长生）；
 *    +年月干透甲或丙、或年月支见寅或卯→negative「遇而不遇」（坏申中庚之贵气）。
 *    双分支。古籍例：丙子己亥戊辰庚申（生员，露丙字，中备卷三次）为负向锚。
 *
 * 重叠登记：杂气财官格已在 bazi_patterns（grep 计 3 处），不重复实装；
 * 月生日干印绶格与主干印绶判定重叠；土重金埋/比劫多刀笔吏两读登记。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine';
import { GAN_MAP, MONTH_GAN_TABLE } from './shensha_calc';

const ZHI_ORDER = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

/** B1675: 官杀干支计数（干透+支藏主气） */
function countGuanSha(chart: BaziChart, dayGan: string): { tougan: string[]; total: number } {
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const tougan = gans.filter((g) => ['正官', '七杀'].includes(getTenGod(dayGan, g)));
  let total = tougan.length;
  for (const z of [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]) {
    const main = (ZHI_CANG_GAN[z] || [])[0];
    if (main && ['正官', '七杀'].includes(getTenGod(dayGan, main))) total += 1;
  }
  return { tougan, total };
}
import type { BaziChart } from './bazi_engine';

export interface XijiRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface XijiPianResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: XijiRule[];
  coverageNote: string;
}

const SIMENG = ['寅', '申', '巳', '亥'];

/**
 * 喜忌篇（**规则判定版**）：返回 `XijiPianResult`（四孟/格局/喜忌规则集）。
 *
 * B3930：原名 `assessXijiPian`，与 `bazi_xiji_pian.assessXijiPian`（**条文注记版**，返回 `XijiNote[]`）
 * 同名不同义 ⇒ 改为 `assessXijiPianRules`。
 */
export function assessXijiPianRules(chart: BaziChart): XijiPianResult {
  const dayGan = chart.day.gan;
  const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const rules: XijiRule[] = [];

  // 1. 四孟格局
  {
    const cnt = zhis.filter((z) => SIMENG.includes(z)).length;
    if (cnt >= 3) {
      rules.push({
        id: '四孟格局',
        hit: true,
        verdict: `官星财气长生镇居寅申巳亥（positive，${cnt} 孟）`,
        reason: `支${zhis.filter((z) => SIMENG.includes(z)).join('')}，${cnt} 孟齐`,
        citation: 'L1816',
      });
    } else {
      rules.push({
        id: '四孟格局',
        hit: false,
        verdict: '不构成',
        reason: `孟支仅 ${cnt} 位`,
        citation: 'L1816',
      });
    }
  }

  // 2. 戊日庚申专旺食神·遇而不遇
  {
    const isWuGengShen = dayGan === '戊' && chart.hour.gan === '庚' && chart.hour.zhi === '申';
    if (isWuGengShen) {
      const fanGan = [chart.year.gan, chart.month.gan].filter((g) => g === '甲' || g === '丙');
      const fanZhi = [chart.year.zhi, chart.month.zhi].filter((z) => z === '寅' || z === '卯');
      if (fanGan.length + fanZhi.length >= 1) {
        rules.push({
          id: '戊日庚申遇而不遇',
          hit: true,
          verdict: '岁月犯甲丙寅卯，遇而不遇（negative）',
          reason: `坏申中庚之贵气：犯${[...fanGan, ...fanZhi].join('')}`,
          citation: 'L1818',
        });
      } else {
        rules.push({
          id: '戊日庚申遇而不遇',
          hit: true,
          verdict: '庚申时逢戊日，食神干旺之方（positive，财源申中长生）',
          reason: '戊日庚申时无甲丙寅卯犯',
          citation: 'L1818',
        });
      }
    } else {
      rules.push({
        id: '戊日庚申遇而不遇',
        hit: false,
        verdict: '不构成',
        reason: '非戊日庚申时',
        citation: 'L1818',
      });
    }
  }

  // 3. 官星太旺天元赢弱（B1675，L1861-1862）
  {
    const dayGan2 = dayGan;
    const { tougan, total } = countGuanSha(chart, dayGan2);
    const guanWang = tougan.length >= 2 || (tougan.length >= 1 && total >= 3);
    const otherGans = [chart.year.gan, chart.month.gan, chart.hour.gan];
    const yingRuo = otherGans.every((g) => {
      const tg = getTenGod(dayGan2, g);
      return !['正印', '偏印', '比肩', '劫财'].includes(tg);
    });
    if (guanWang && yingRuo) {
      rules.push({
        id: '官旺身弱',
        hit: true,
        verdict: '柱中官星太旺，天元赢弱（negative，行官旺乡尤忌——运级不判）',
        reason: `官杀透${tougan.join('')}共${total}位，天干无印比劫帮扶`,
        citation: 'L1861-1862',
      });
    } else {
      rules.push({
        id: '官旺身弱',
        hit: false,
        verdict: '不构成',
        reason: guanWang ? '官旺但天干有印比劫扶身' : `官杀仅${total}位不旺`,
        citation: 'L1861-1862',
      });
    }
  }

  // 4. 日干无气时逢羊刃不为凶（B1677，L1876-1877）：时支=日干刃位（禄前一位）+日支藏干克刃支主气藏干→豁免（中性）
  {
    const luZhi4 = (GAN_MAP.lu?.[dayGan] ?? [])[0];
    const renZhi = luZhi4 ? ZHI_ORDER[(ZHI_ORDER.indexOf(luZhi4) + 1) % 12] : '';
    const kexue = (z: string) => (ZHI_CANG_GAN[z] || [])[0];
    const dayMain = kexue(chart.day.zhi);
    const renMain = kexue(renZhi);
    // 我克刃支主气：官杀（木克土型）或财（克者为我所胜）——原文申庚克卯乙取「克」义
    const woKe = !!dayMain && !!renMain && ['七杀', '正官', '偏财', '正财'].includes(getTenGod(dayMain, renMain));
    if (chart.hour.zhi === renZhi && woKe) {
      rules.push({
        id: '时刃无气',
        hit: true,
        verdict: '日干无气，时逢羊刃不为凶（中性豁免）',
        reason: `时支${renZhi}为刃，日支藏${dayMain}克刃中${renMain}（${chart.day.zhi}日${renZhi}时，原文甲申日卯时例）`,
        citation: 'L1876-1877',
      });
    } else if (chart.hour.zhi === renZhi) {
      rules.push({
        id: '时刃无气',
        hit: true,
        verdict: '时逢羊刃（无克制豁免，按月劫刃常规评估——归主干羊刃逻辑）',
        reason: `时支${renZhi}为刃但日支无克刃之藏干`,
        citation: 'L1876-1877',
      });
    }
  }

  // 5. 天元太弱弱处复生（B1677，L1884-1885）：日支主气官杀+同支藏印→胎生元命弱处复生（正面）
  {
    const dayMain5 = (ZHI_CANG_GAN[chart.day.zhi] || [])[0];
    const dayCangs5 = ZHI_CANG_GAN[chart.day.zhi] || [];
    const isSha = dayMain5 && ['正官', '七杀'].includes(getTenGod(dayGan, dayMain5));
    const hasYin = dayCangs5.some((g) => ['正印', '偏印'].includes(getTenGod(dayGan, g)));
    // 受气（B1680，L1896-1899）：日支=日干绝位（五行绝处是胎元）+藏干含印→positive「生日逢之富贵全」
    const JUE: Record<string, string> = { 甲: '申', 乙: '酉', 丙: '亥', 丁: '子', 戊: '亥', 己: '子', 庚: '寅', 辛: '卯', 壬: '巳', 癸: '午' };
    const jueZhi = JUE[dayGan];
    if (jueZhi && chart.day.zhi === jueZhi && dayCangs5.some((g) => ['正印', '偏印'].includes(getTenGod(dayGan, g)))) {
      rules.push({
        id: '受气',
        hit: true,
        verdict: '五行绝处是胎元，生日逢之名曰受气（positive，富贵全）',
        reason: `日支${chart.day.zhi}为${dayGan}干绝位，藏${dayCangs5.join('')}含印佑助（原文李侍郎例胎元逢生）`,
        citation: 'L1896-1899',
      });
    } else if (isSha && hasYin) {
      rules.push({
        id: '弱处复生',
        hit: true,
        verdict: '天元太弱，弱处复生（positive，胎生元命）',
        reason: `日支${chart.day.zhi}主气${dayMain5}为官杀，但藏干${dayCangs5.join('')}含印，自坐绝处逢生（原文甲胎在申例：庚偏官壬偏印同宫）`,
        citation: 'L1884-1885',
      });
    }
  }

  // 6. 偏官时遇制伏太过乃是贫儒（B1679，L1890-1891）：杀存在+食伤计数≥3 且≥杀计数→negative（原文例：钱雁秀才丙午甲午癸亥乙卯，伤残目盲足跛却有文章秀气终身贫穷）
  {
    const gans6 = [chart.year.gan, chart.month.gan, chart.hour.gan];
    const zhis6 = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    const shaCount = gans6.filter((g) => getTenGod(dayGan, g) === '七杀').length
      + zhis6.filter((z) => (ZHI_CANG_GAN[z] || []).some((g) => getTenGod(dayGan, g) === '七杀')).length;
    const shishangCount = gans6.filter((g) => ['食神', '伤官'].includes(getTenGod(dayGan, g))).length
      + zhis6.filter((z) => ['食神', '伤官'].includes(getTenGod(dayGan, (ZHI_CANG_GAN[z] || [])[0]))).length;
    if (shaCount > 0 && shishangCount >= 3 && shishangCount >= shaCount) {
      rules.push({
        id: '制伏太过',
        hit: true,
        verdict: '偏官制伏太过，尽法无民乃是贫儒（negative；原文例有文章秀气，非无才之贫）',
        reason: `杀${shaCount}位而食伤制伏${shishangCount}位（宽口径，精确比例两读登记）`,
        citation: 'L1890-1891',
      });
    }
  }

  // 7. 年伤日干主本不和（B1680，L1905-1906）：年干=日干七杀→negative（祖宗无力过房注记）
  if (getTenGod(dayGan, chart.year.gan) === '七杀') {
    rules.push({
      id: '年伤日干',
      hit: true,
      verdict: '年伤日干，名为主本不和（negative）',
      reason: `年干${chart.year.gan}为日干${dayGan}之七杀，克主本（歌释：祖宗无力过房）`,
      citation: 'L1905-1906',
    });
  }

  // 8. 六壬生临午位禄马同乡（B1682，L1934-1936）：日支=午（藏丁正财己正官财官同宫）→positive
  {
    const wuCangs = ZHI_CANG_GAN['午'] || [];
    if (dayGan === '壬' && chart.day.zhi === '午' && wuCangs.some((g) => getTenGod(dayGan, g) === '正财') && wuCangs.some((g) => getTenGod(dayGan, g) === '正官')) {
      rules.push({
        id: '禄马同乡',
        hit: true,
        verdict: '六壬生临午位，号曰禄马同乡（positive，财官同宫）',
        reason: `壬日坐午，午藏${wuCangs.join('')}丁财己官同宫（坐向口径；「最喜刑冲官煞旺又怕财官显露」喜忌两读登记）`,
        citation: 'L1934-1936',
      });
    }
  }

  // 9. 癸日坐向巳官财官双美（B1682，L1937-1939）：日支=巳（藏丙正财戊正官）→positive（与 patterns 干透口径并行）
  {
    const siCangs = ZHI_CANG_GAN['巳'] || [];
    if (dayGan === '癸' && chart.day.zhi === '巳' && siCangs.some((g) => getTenGod(dayGan, g) === '正财') && siCangs.some((g) => getTenGod(dayGan, g) === '正官')) {
      rules.push({
        id: '财官双美坐向',
        hit: true,
        verdict: '癸日坐向巳官，乃是财官双美（positive，坐向口径与干透口径并行）',
        reason: `癸日坐巳，巳藏${siCangs.join('')}丙财戊官同宫（「月时运同倒冲刑贫贱多疑」运岁域登记）`,
        citation: 'L1937-1939',
      });
    }
  }

  // 10. 逢煞切宜看印，印绶化煞为权（B1683，L1944-1945）：杀存在+印存在（干透或藏干）→positive；与官印相生格（正官+印）区分在杀
  {
    const allGans = [chart.month.gan, chart.hour.gan];
    const allZhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    const hasSha = allGans.some((g) => g !== dayGan && getTenGod(dayGan, g) === '七杀')
      || allZhis.some((z) => (ZHI_CANG_GAN[z] || []).some((g) => getTenGod(dayGan, g) === '七杀'));
    const hasYin10 = allGans.some((g) => g !== dayGan && ['正印', '偏印'].includes(getTenGod(dayGan, g)))
      || allZhis.some((z) => (ZHI_CANG_GAN[z] || []).some((g) => ['正印', '偏印'].includes(getTenGod(dayGan, g))));
    if (hasSha && hasYin10) {
      rules.push({
        id: '印化煞为权',
        hit: true,
        verdict: '逢煞切宜看印，印绶化煞为权（positive）',
        reason: '杀与印并见，化敌为友（「杀多宜食制为先」制法归制伏规则；运级喜忌登记）',
        citation: 'L1944-1945',
      });
    }
  }

  // 11. 财星归库逢冲开（B1683，L1954-1960 纳粟奏名）：日干财星藏于辰戌丑未库支+该库被四柱六冲支冲开→positive「因财而得富贵」
  {
    const KU = ['辰', '戌', '丑', '未'];
    const CHONG: Record<string, string> = { 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
    const zhis11 = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    for (const kz of KU) {
      const cangs = ZHI_CANG_GAN[kz] || [];
      const caiInKu = cangs.some((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g)));
      if (caiInKu && zhis11.includes(kz) && zhis11.includes(CHONG[kz])) {
        rules.push({
          id: '财库冲开',
          hit: true,
          verdict: '财星归库逢冲开，因财而得富贵（positive，纳粟奏名）',
          reason: `${kz}中藏财遇${CHONG[kz]}冲开（原文庚日未月乙木财归库例；库中之物喜冲）`,
          citation: 'L1954-1960',
        });
        break;
      }
    }
  }

  // 12. 身强杀浅，假煞为权（B1684，L1988-1992）：杀存在且≤2位（浅）+身强（印比干透/主气党≥3 或月令印比）→positive
  {
    const allGans12 = [chart.month.gan, chart.hour.gan];
    const allZhis12 = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    const zhuGans12 = [chart.year.gan, ...allGans12];
    const shaTotal = zhuGans12.filter((g) => getTenGod(dayGan, g) === '七杀').length
      + allZhis12.filter((z) => ['正官', '七杀'].includes(getTenGod(dayGan, (ZHI_CANG_GAN[z] || [])[0]))).length;
    const yinbi = zhuGans12.filter((g) => g !== dayGan && ['正印', '偏印', '比肩', '劫财'].includes(getTenGod(dayGan, g))).length
      + allZhis12.filter((z) => ['正印', '偏印', '比肩', '劫财'].includes(getTenGod(dayGan, (ZHI_CANG_GAN[z] || [])[0]))).length;
    const yueLing12 = getTenGod(dayGan, (ZHI_CANG_GAN[chart.month.zhi] || [])[0]);
    const shenQiang = yinbi >= 3 || ['正印', '偏印', '比肩', '劫财'].includes(yueLing12);
    if (shaTotal >= 1 && shaTotal <= 2 && shenQiang) {
      rules.push({
        id: '身强杀浅',
        hit: true,
        verdict: '身强杀浅，假煞为权（positive）',
        reason: `杀${shaTotal}位而印比党${yinbi}位（${yueLing12 === '比肩' || yueLing12 === '劫财' || yueLing12.includes('印') ? '月令印比' : '党众'}），驾驭杀星（原文甲生寅卯之乡何怕庚金作党）`,
        citation: 'L1988-1992',
      });
    }
  }

  // 13. 素食慈心，印绶遂逢于天德（B1687，L1978-1980/L1985-1986）：印干透+天德或月德临柱→positive
  //     天德/月德表复用 shensha_calc MONTH_GAN_TABLE 单源（B1684 登记防漂移）；命中语义：值天干查柱干、值地支查柱支
  {
    const zhuGans13 = [chart.year.gan, chart.month.gan, chart.hour.gan];
    const zhis13 = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    const yinTou13 = zhuGans13.some((g) => ['正印', '偏印'].includes(getTenGod(dayGan, g)));
    const mz = chart.month.zhi;
    const deHit = (key: 'tiande' | 'yuede') => {
      const vals = MONTH_GAN_TABLE[key]?.[mz];
      if (!vals) return false;
      const arr = Array.isArray(vals) ? vals : [vals];
      return arr.some((v) => (v.length === 1 && ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'].includes(v)) ? zhuGans13.includes(v) : zhis13.includes(v));
    };
    if (yinTou13 && (deHit('tiande') || deHit('yuede'))) {
      rules.push({
        id: '印绶逢天德',
        hit: true,
        verdict: '素食慈心，印绶遂逢于天德（positive，官刑不犯）',
        reason: `印绶透干且${mz}月天德/月德临柱（表源 shensha_calc MONTH_GAN_TABLE 单源）`,
        citation: 'L1978-1980/L1985-1986',
      });
    }
  }

  // 14. 身坐比肩成比局，当为几度新郎（B1693，L2172-2175）：日支主气为日干比肩→negative 婚姻域
  //     诗释「比占妻宫总不宜」——主气口径防误报（藏干口径过宽）
  {
    const dayZhiZhu = ZHI_CANG_GAN[chart.day.zhi]?.[0];
    if (dayZhiZhu && dayZhiZhu === dayGan) {
      rules.push({
        id: '身坐比局',
        hit: true,
        verdict: '身坐比肩成比局，当为几度新郎（negative，比占妻宫）',
        reason: `日支${chart.day.zhi}主气${dayZhiZhu}为日干比肩，占妻宫`,
        citation: 'L2172-2175',
      });
    }
  }

  return {
    ruleBasis: '神峰通考·喜忌篇续',
    genderScoped: false,
    rules,
    coverageNote:
      '杂气财官格（bazi_patterns 重叠）；月生日干印绶格（主干重叠）；土重金埋刀笔吏（两读）；史太师/邵豳杂气二例（随杂气格登记）。B1675 新增登记：刑合/子遥巳/丑遥巳/飞天禄马/拱禄（bazi_patterns 已有 2/4/2/4/5 处）；官杀混杂合杀取清（B492 isHunzaWithoutHe 重叠）；贪合忘官（判据复杂两读）；日干旺甚无依僧道（归属敏感两读）；羊刃戊午作印（两读）；支藏印比不救透干（宽口径两读）。',
  };
}
