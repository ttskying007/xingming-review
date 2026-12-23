/**
 * B2891：《子平真诠》两章语证实装（ziping_zhenquan.txt，网络评注选段非全本）
 *
 * 一、论四吉神能破格/四凶神能成格（L161-165）
 *   十神两两搭配域 6 判（成 2 + 破 4），口径=透干三神（年月时三干，日干外）结构判定：
 *   成格 2 判：
 *   ①印绶根轻透煞为助（煞能成格）——印透（生我）+七杀透（克我）两神结构
 *   ②财逢比劫伤官可解（伤能成格）——财透+比劫透+伤官透三神结构
 *   ③食神带煞灵枭得用（枭能成格）——食神透+七杀透+偏印透三神结构
 *   ④财逢七煞刃可解厄（刃能成格）——财透+七杀透+阳刃支四柱任支（yangRenOf 复刻 bazi_scoring 口径）
 *   破格 4 判：
 *   ⑤食神带煞透财为害（财能破格）——食神+七杀+正偏财三神结构（与 B2313 众凶克主域不同：
 *     该判为官杀频次≥4 无印比透，此为三神相生链结构，不重复）
 *   ⑥春木火旺见官则忌（官能破格）——木日+月支寅卯辰（春令）+火透+正官透
 *     （火 0/1 档：多档与 B2437 反化「火旺木焚」≥5 口径不同域；原文无数量明文，≥1 最低可达值
 *     登记探测依据——B2882 教训：阈值放宽须考证）
 *   ⑦煞逢食制透印无功（印能破格）——七杀+食神+印三神结构（与 B2035 食神制煞逢枭异源：
 *     元理赋「枭神营运」为运依赖不装域，此为原局三神结构首装）
 *   ⑧财旺生官露食则杂（食能破格）——财+官+食三神结构
 *   总纲句 2 判：
 *   ⑨四吉神用之不当亦能破格（财官印食任透≥3，无成格判命中）——「然用之不当，亦能破格」
 *   ⑩四凶神施之得宜亦能成格（煞伤枭刃频次≥3；或煞伤+枭刃相对施宜两神结构）——
 *     「然施之得宜，亦能成格」
 *
 * 二、论用神纯杂（L122-124，月令藏干两神并透域）
 *   月令（月支藏干）任意两神并透于年月时三干时的两相得/两不相谋判定：
 *   相生两相得→纯（财官相生：财+官 / 财食相生：食伤+财）
 *   相克得其当→纯（煞与食相克：七杀+食神，食制煞为用）
 *   相克两不相谋→杂（官与伤相克：正官+伤官 / 印与财相克：印+财）
 *   输出口径：月令藏神对逐一判纯/杂，纯杂并存时按「纯者吉杂者凶」双注并出。
 *   与 B2385 神峰纯杂（官杀去留型）不同语域不重复。
 *
 * B2895（L166-172 论生克先后分吉凶）已装于本文件 assessZhenquanShengkeXianhou：
 *   R1-R4 同格同神柱序先后 4 对吉凶判 + R5 伤因财间/官伤无隔（L170，财格域）+
 *   R6 不愁隔印之伤/伤印无隔（L171，劫月透官伤印域）；通则=时位之神主晚运结局。
 *   L172 通例（印畏财破/财惧比劫/食伤忌枭印）为泛化指引，R1-R4 已按格域覆盖，不出总纲注。
 * 诚实不装（L173-176 星辰无关格局域=禄贵指正官辨析，吉神
 *   评分域已另制，本批不装；L177-178 外格用舍=定格域框架级重构 defer）
 * 引语原文照录（含 OCR「长抢大戟」「癸己产并」）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';

export interface ZhenquanJiXiongNote { verse: string; verdict: string; quote: string }
export interface ZhenquanChunZaNote { pair: string; kind: '纯' | '杂'; verdict: string; quote: string }

const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

/** 羊刃地支映射（复刻 bazi_scoring.ts yangRenOf 口径解耦） */
function yangRenOf(dayGan: string): string {
  const map: Record<string, string> = {
    甲: '卯', 乙: '辰', 丙: '午', 丁: '未', 戊: '午',
    己: '未', 庚: '酉', 辛: '戌', 壬: '子', 癸: '丑',
  };
  return map[dayGan] || '';
}

/**
 * 论四吉神能破格/四凶神能成格（L161-165）
 */
export function assessZhenquanJiXiong(pillars: Array<{ gan: string; zhi: string }>): ZhenquanJiXiongNote[] {
  const out: ZhenquanJiXiongNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  const dayWx = GAN_WX[dayGan];
  if (!dayWx) return out;
  // 透干十神（年月时三干，日干外）
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const ss = touGans.map((g) => getTenGod(dayGan, g));
  const has = (...gods: string[]) => ss.some((g) => gods.includes(g));
  const zhis = [pillars[0].zhi, pillars[1].zhi, pillars[2].zhi, pillars[3].zhi];
  const monthZhi = pillars[1].zhi;
  const JI = ['正财', '偏财', '正官', '正印', '偏印', '食神'];
  const XIONG = ['七杀', '伤官', '偏印', '劫财'];

  // ── 成格 4 判 ──
  // ①印绶根轻透煞为助（煞能成格）：印透+七杀透
  if (has('正印', '偏印') && has('七杀')) {
    out.push({
      verse: '印绶根轻透煞为助',
      verdict: '印绶根轻透煞为助，煞能成格（身弱印轻，煞生印而印生身，化敌为友）。',
      quote: '印绶根轻，透煞为助，煞能成格也',
    });
  }
  // ②财逢比劫伤官可解（伤能成格）：财透+比劫/劫财透+伤官透
  if (has('正财', '偏财') && has('劫财') && has('伤官')) {
    out.push({
      verse: '财逢比劫伤官可解',
      verdict: '财逢比劫，伤官可解（伤官泄比劫而生财，化争夺为通关），伤能成格。',
      quote: '财逢比劫，伤官可解，伤能成格也',
    });
  }
  // ③食神带煞灵枭得用（枭能成格）：食神+七杀+偏印三神
  if (has('食神') && has('七杀') && has('偏印')) {
    out.push({
      verse: '食神带煞灵枭得用',
      verdict: '食神带煞，灵枭得用（枭制食而存煞制，偏印化敌为用），枭能成格。',
      quote: '食神带煞，灵枭得用，枭能成格也',
    });
  }
  // ④财逢七煞刃可解厄（刃能成格）：财+七杀+阳刃支
  const hasYangren = zhis.some((z) => z === yangRenOf(dayGan));
  if (has('正财', '偏财') && has('七杀') && hasYangren) {
    out.push({
      verse: '财逢七煞刃可解厄',
      verdict: '财逢七煞，刃可解厄（阳刃合煞而护财，凶器施之得宜），刃能成格。',
      quote: '财逢七煞，刃可解厄，刃能成格也',
    });
  }

  // ── 破格 4 判 ──
  // ⑤食神带煞透财为害（财能破格）
  if (has('食神') && has('七杀') && has('正财', '偏财')) {
    out.push({
      verse: '食神带煞透财为害',
      verdict: '食神带煞，透财为害（财化食生煞党煞攻身），财能破格。',
      quote: '如食神带煞，透财为害，财能破格也',
    });
  }
  // ⑥春木火旺见官则忌（官能破格）：木日+春令月支+火透+正官透
  const fireTou = touGans.some((g) => GAN_WX[g] === '火');
  const isSpring = ['寅', '卯', '辰'].includes(monthZhi);
  if (dayWx === '木' && isSpring && fireTou && has('正官')) {
    out.push({
      verse: '春木火旺见官则忌',
      verdict: '春木火旺，见官则忌（火旺木焚，官星复泄木生火，官能破格）。',
      quote: '春木火旺，见官则忌，官能破格也',
    });
  }
  // ⑦煞逢食制透印无功（印能破格）
  if (has('七杀') && has('食神') && has('正印', '偏印')) {
    out.push({
      verse: '煞逢食制透印无功',
      verdict: '煞逢食制，透印无功（印夺食而护煞，制煞之功尽废），印能破格。',
      quote: '煞逢食制，透印无功，印能破格也',
    });
  }
  // ⑧财旺生官露食则杂（食能破格）
  if (has('正财', '偏财') && has('正官') && has('食神')) {
    out.push({
      verse: '财旺生官露食则杂',
      verdict: '财旺生官，露食则杂（食损官之贵气，格杂而不清），食能破格。',
      quote: '财旺生官，露食则杂，食能破格也',
    });
  }

  // ── 总纲句 2 判（结构性兜底：成/破均未命中时按四吉凶神频次出注）──
  if (out.length === 0) {
    const jiCount = ss.filter((g) => JI.includes(g)).length;
    const xiongCount = ss.filter((g) => XIONG.includes(g)).length;
    if (jiCount >= 3) {
      out.push({
        verse: '四吉神用之不当亦能破格',
        verdict: `财官印食四吉神透${jiCount}神，然用之不当，亦能破格（吉神失配反为格累）。`,
        quote: '财官印食，四吉神也，然用之不当，亦能破格',
      });
    } else if (xiongCount >= 3) {
      out.push({
        verse: '四凶神施之得宜亦能成格',
        verdict: `煞伤枭刃四凶神透${xiongCount}神，然施之得宜，亦能成格（如治国长抢大戟，本非美具，而施之得宜，可以戡乱）。`,
        quote: '煞伤枭刃，四凶神也，然施之得宜，亦能成格',
      });
    }
  }
  return out;
}

/**
 * 论用神纯杂（L122-124）：月令藏干两神并透域
 */
export function assessZhenquanChunZa(pillars: Array<{ gan: string; zhi: string }>): ZhenquanChunZaNote[] {
  const out: ZhenquanChunZaNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  const monthZhi = pillars[1].zhi;
  const cangs = ZHI_CANG_GAN[monthZhi] || [];
  if (cangs.length < 2) return out; // 月令本气单神无「互用」可言
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  // 月令藏神→透干位置（含月干本身；一干只计一次）
  const touIdxByGod: Record<string, number[]> = {};
  cangs.forEach((g, gi) => {
    touGans.forEach((tg, ti) => {
      if (tg === g) {
        const key = String(gi);
        (touIdxByGod[key] = touIdxByGod[key] || []).push(ti);
      }
    });
  });
  const touched = Object.keys(touIdxByGod).filter((k) => touIdxByGod[k].length > 0);
  if (touched.length < 2) return out; // 须两神并透方论纯杂

  // 两两判纯杂（i<j）
  for (let a = 0; a < cangs.length; a++) {
    for (let b = a + 1; b < cangs.length; b++) {
      const ia = touIdxByGod[String(a)];
      const ib = touIdxByGod[String(b)];
      if (!ia?.length || !ib?.length) continue;
      const ga = cangs[a];
      const gb = cangs[b];
      const wa = GAN_WX[ga];
      const wb = GAN_WX[gb];
      if (!wa || !wb) continue;
      const godA = getTenGod(dayGan, ga);
      const godB = getTenGod(dayGan, gb);
      const pairLabel = `${ga}(${godA})与${gb}(${godB})`;
      const rel = wa === wb ? '同'
        : (SHENG[wa] === wb || SHENG[wb] === wa) ? '相生'
        : (KE[wa] === wb || KE[wb] === wa) ? '相克' : '同';
      const shenOf = (wx: string, other: string) => KE[wx] === other ? '克' : SHENG[wx] === other ? '生' : '同';
      if (rel === '相生') {
        // 相生两相得→纯
        const dir = shenOf(wa, wb) === '生' ? `${wa}生${wb}` : `${wb}生${wa}`;
        out.push({
          pair: pairLabel,
          kind: '纯',
          verdict: `月令${ga}、${gb}两神并透，${dir}，互用而两相得，用神之纯（纯者吉）。`,
          quote: '何谓纯？互用而两相得者是也',
        });
      } else if (rel === '相克') {
        // 相克分：得其当→纯；两不相谋→杂
        const kl = shenOf(wa, wb) === '克' ? `${wa}克${wb}` : `${wb}克${wa}`;
        const names = [godA, godB];
        const isShaShi = names.includes('七杀') && names.includes('食神');
        const isGuanShang = names.includes('正官') && names.includes('伤官');
        const isYinCai = (names.includes('正印') || names.includes('偏印')) && (names.includes('正财') || names.includes('偏财'));
        if (isShaShi) {
          out.push({
            pair: pairLabel,
            kind: '纯',
            verdict: `月令${ga}、${gb}两神并透，${kl}，相克而得其当（食神制煞为用），亦两相得，用神之纯（纯者吉）。`,
            quote: '癸生未月，乙己并透，煞与食相克，相克而得其当，亦两相得也',
          });
        } else if (isGuanShang || isYinCai) {
          const detail = isGuanShang ? '官与伤相克，两不相谋' : '印与财相克，两不相谋';
          out.push({
            pair: pairLabel,
            kind: '杂',
            verdict: `月令${ga}、${gb}两神并透，${kl}，${detail}，用之杂者也（杂者凶）。`,
            quote: isGuanShang ? '壬生未月，乙己并透，官与伤相克，两不相谋也' : '甲生辰月，戊壬并透，印与财相克，亦两不相谋也',
          });
        } else {
          // 相克而无明文配属：诚实登记泛化口径
          out.push({
            pair: pairLabel,
            kind: '杂',
            verdict: `月令${ga}、${gb}两神并透，${kl}，相克失当两不相谋，用之杂者也（杂者凶；原文仅举官伤/印财二例，此为泛化口径）。`,
            quote: '何谓杂？互用而两不相谋者是也',
          });
        }
      }
      // 同五行两神（如辰月戊己）：原文无明文，不出注（诚实不装）
    }
  }
  return out;
}

// ═══════════════════════════════════════════════════════════════════
// 子平真诠·论生克先后分吉凶（L166-172）—— B2895
// 同格同神而柱序先后殊途：吉凶不在于神，而在于序。
// 语证（ziping_zhenquan.txt 逐字）：
//   L166「如正官同是财伤并透，而先后有殊。假如甲用酉官，丁先戊后，则以财为解伤……
//         若戊先而丁后时，则为官遇财生，而后因伤破……终无结局」
//   L167「印格同是贪财坏印，而先后有殊。如甲用子印，己先癸后，即使不富，稍顺晚境；
//         若癸先而己在时，晚景亦悴矣」
//   L168「食神同是财枭并透，而先后有殊。如壬用甲食，庚先丙后，晚运必亨……
//         若丙先而庚在时，晚运必淡，富贵两空矣」
//   L169「七煞同是财食并透，而先后大殊。如己生卯月，癸先辛后，则为财以助用，而后煞用食制，
//         不失大贵。若辛先而癸在时，则煞逢食制，而财转食党煞……兼难永寿矣」
//   L170「丙生辛酉，年癸时己，伤因财间，伤之无力，间有小贵。假如癸己产并而中无辛隔，格尽破矣」
//   L171「辛生申月，年壬月戊，时上丙官，不愁隔戊之壬，格亦许贵。假使年丙月壬而时戊……
//         则壬能克丙，无望其贵矣」
//   L172「以上举官星为例，余如印畏财破，财惧比劫，食伤忌枭印，意义相同。救应之法，亦可例推矣」
// 口径：柱序=年→月→日→时天然序（index 小者为先）；「先」=在年/月位，「在时」=时位。
// 位置泛化：原文四例皆「X 先而 Y 在时」，实装为 earlyIdx(year/month) < lateIdx(hour)，
//   年月互换序者同样成立（先后由 index 定，不锁死年/时字面）。
// 诚实不装：L170/L171 间隔判（伤因财间/不愁隔戊之壬）需「中间隔位」语义——以 index 差≥2
//   表达「有隔」，两判均实装；L172 通例（印畏财破/财惧比劫/食伤忌枭印）为泛化指引，
//   R1-R4 已按格域覆盖其具体形态，不再出总纲注（诚实不装，防注记洪水）。
// ═══════════════════════════════════════════════════════════════════

export interface ZhenquanXianhouNote { verse: string; verdict: string; quote: string }

export function assessZhenquanShengkeXianhou(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  const dayWx = GAN_WX[dayGan];
  if (!dayWx) return out;
  // 位置→十神：年(0)/月(1)/时(3)，日干位跳过
  const pos = [
    { idx: 0, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  const findEarly = (gods: string[]) => pos.filter((p) => p.idx < 3 && gods.includes(p.god));
  const hourGod = pos[2].god;
  const monthZhi = pillars[1].zhi;

  // 月令格域判定（格局用神=月令本气/透干，简化为月令藏干主气十神域，B2891 同口径）
  const monthQi = (ZHI_CANG_GAN[monthZhi]?.[0] ?? '') as string;
  const monthGod = monthQi ? getTenGod(dayGan, monthQi) : '';

  // 通则（四例归纳）：时位之神主晚运结局——时位为格之救应神则吉，为破格神则凶。
  // R1 官格·财伤并透先后（L166）：伤先财后=时财解伤生官（吉，后运必有结局）；
  //   财先伤在时=时伤破官（凶，终无结局）。
  if (monthGod === '正官' && pos.some((p) => p.god === '伤官') && pos.some((p) => p.god === '正财' || p.god === '偏财')) {
    const shangEarly = findEarly(['伤官']).length > 0;
    const caiEarly = findEarly(['正财', '偏财']).length > 0;
    if (shangEarly && (hourGod === '正财' || hourGod === '偏财')) {
      out.push({
        verse: '官格伤先财后',
        verdict: '伤先财后，以财为解伤（财化伤而生官收局），即不能贵，后运必有结局。',
        quote: '假如甲用酉官，丁先戊后，则以财为解伤，即不能贵，后运必有结局',
      });
    } else if (caiEarly && hourGod === '伤官') {
      out.push({
        verse: '官格财先伤在时',
        verdict: '官遇财生，而后因伤破，即使上运稍顺，终无结局，子嗣亦难矣。',
        quote: '若戊先而丁后时，则为官遇财生，而后因伤破，即使上运稍顺，终无结局，子嗣亦难矣',
      });
    }
  }

  // R2 印格·财印并透先后（L167）：财先印后=时印归位（吉，稍顺晚境）；印先财在时=时财坏印（凶，晚景悴）。
  if (monthGod === '正印' || monthGod === '偏印') {
    const caiEarly = findEarly(['正财', '偏财']).length > 0;
    const yinEarly = findEarly(['正印', '偏印']).length > 0;
    if (caiEarly && (hourGod === '正印' || hourGod === '偏印')) {
      out.push({
        verse: '印格财先印在时',
        verdict: '贪财坏印而财先印后，即使不富，稍顺晚境（晚运印用归位）。',
        quote: '如甲用子印，己先癸后，即使不富，稍顺晚境',
      });
    } else if (yinEarly && (hourGod === '正财' || hourGod === '偏财')) {
      out.push({
        verse: '印格印先财在时',
        verdict: '印先而财在时，晚景亦悴矣（晚运坏印，暮年破败）。',
        quote: '若癸先而己在时，晚景亦悴矣',
      });
    }
  }

  // R3 食格·财枭并透先后（L168）：枭先财后=时财制枭护食（吉，晚运必亨）；财先枭在时=时枭夺食（凶，富贵两空）。
  if (monthGod === '食神') {
    const xiaoEarly = findEarly(['偏印']).length > 0;
    const caiEarly = findEarly(['正财', '偏财']).length > 0;
    if (xiaoEarly && (hourGod === '正财' || hourGod === '偏财')) {
      out.push({
        verse: '食格枭先财后',
        verdict: '枭先财后，晚运必亨，格亦富而望贵（财在时制枭护食）。',
        quote: '如壬用甲食，庚先丙后，晚运必亨，格亦富而望贵',
      });
    } else if (caiEarly && hourGod === '偏印') {
      out.push({
        verse: '食格财先枭在时',
        verdict: '财先而枭在时，晚运必淡，富贵两空矣（晚运枭夺食）。',
        quote: '若丙先而庚在时，晚运必淡，富贵两空矣',
      });
    }
  }

  // R4 煞格·财食并透先后（L169）：财先食后=时食制煞（吉，不失大贵）；食先财在时=时财党煞（凶，难永寿）。
  if (monthGod === '七杀') {
    const shiEarly = findEarly(['食神']).length > 0;
    const caiEarly = findEarly(['正财', '偏财']).length > 0;
    if (caiEarly && hourGod === '食神') {
      out.push({
        verse: '煞格财先食后',
        verdict: '财以助用，而后煞用食制，不失大贵（财生煞而时食制之，序得其当）。',
        quote: '如己生卯月，癸先辛后，则为财以助用，而后煞用食制，不失大贵',
      });
    } else if (shiEarly && (hourGod === '正财' || hourGod === '偏财')) {
      out.push({
        verse: '煞格食先财在时',
        verdict: '煞逢食制，而财转食党煞，非特不贵，后运萧索，兼难永寿矣。',
        quote: '若辛先而癸在时，则煞逢食制，而财转食党煞，非特不贵，后运萧索，兼难永寿矣',
      });
    }
  }

  // R5 伤因财间（L170）：例域=财格透官伤（丙生辛酉，年癸官时己伤，月辛财间）。
  //   财隔伤官与正官之间→伤贪生忘克，间有小贵；官伤相邻无财隔→格尽破。
  //   官格财伤域已归 R1，此判收窄 monthGod 为财，防同盘矛盾双发。
  if (monthGod === '正财' || monthGod === '偏财') {
    const shangIdx = pos.find((p) => p.god === '伤官')?.idx;
    const guanIdx = pos.find((p) => p.god === '正官')?.idx;
    const caiIdx = pos.find((p) => p.god === '正财' || p.god === '偏财')?.idx;
    if (shangIdx !== undefined && guanIdx !== undefined) {
      const lo = Math.min(shangIdx, guanIdx);
      const hi = Math.max(shangIdx, guanIdx);
      const betweenGods = pos.filter((p) => p.idx > lo && p.idx < hi).map((p) => p.god);
      const caiBetween = caiIdx !== undefined && caiIdx > lo && caiIdx < hi;
      const yinBetween = betweenGods.some((g) => g === '正印' || g === '偏印');
      if (caiBetween) {
        out.push({
          verse: '伤因财间',
          verdict: '伤因财间，伤之无力，间有小贵（财隔于官伤之间，伤贪生忘克）。',
          quote: '丙生辛酉，年癸时己，伤因财间，伤之无力，间有小贵',
        });
      } else if (!yinBetween) {
        // 官伤之间无财隔亦无印隔（L170 破格 / L171 许贵互斥：印隔情形归 R6 判，不出破格注）
        out.push({
          verse: '官伤无隔格破',
          verdict: '官伤并透而中无隔，伤直克官，格尽破矣。',
          quote: '假如癸己产并而中无辛隔，格尽破矣',
        });
      }
    }
  }

  // R6 不愁隔印之伤（L171）：例域=辛生申月（劫财月令）透官伤印——印隔伤护官则许贵；
  //   官伤相邻（无印隔）伤直克官无望其贵。官格域已归 R1，此判排除 monthGod=正官。
  if (monthGod !== '正官') {
    const guanIdx = pos.find((p) => p.god === '正官')?.idx;
    const shangIdx = pos.find((p) => p.god === '伤官')?.idx;
    const yinIdx = pos.find((p) => p.god === '正印' || p.god === '偏印')?.idx;
    if (guanIdx !== undefined && shangIdx !== undefined && yinIdx !== undefined) {
      const between = yinIdx > Math.min(shangIdx, guanIdx) && yinIdx < Math.max(shangIdx, guanIdx);
      if (between) {
        out.push({
          verse: '不愁隔印之伤',
          verdict: '不愁隔印之伤，格亦许贵（印隔伤护官，化克为生）。',
          quote: '辛生申月，年壬月戊，时上丙官，不愁隔戊之壬，格亦许贵',
        });
      } else {
        out.push({
          verse: '伤印无隔贵绝',
          verdict: '伤印相邻无隔，伤直克官，无望其贵矣。',
          quote: '假使年丙月壬而时戊，或年戊月丙而时壬，则壬能克丙，无望其贵矣',
        });
      }
    }
  }

  // L172 通例（印畏财破/财惧比劫/食伤忌枭印）：R2/R1/R3 已按格域覆盖，不出总纲注（诚实不装）
  return out;
}

// ═══════════════════════════════════════════════════════════════════
// 子平真诠·论正官贵局命例域（L227-230）—— B2897
// 语证（ziping_zhenquan.txt 逐字）：
//   L227「以财印并透者论之，两不相碍，其贵也大。如薛相公命，甲申、壬申、乙巳，戊寅，
//         壬印戊财，以乙隔之，水与土不相碍，故为大贵。……如壬戌、丁未、戊甲、乙卯，
//         杂气正官，透干会支，最为贵格，而壬财丁印，二者相合，仍以孤官无辅论，所以不上七品」
//   L228「若化官为印而透财，则又为甚秀，大贵之格也。如金状元命，乙卯、丁亥、丁未、庚戌，
//         此并用财印，无伤官而不杂煞，所谓去其忌而存其喜者也」
//   L230「至于官格透伤用印者，又忌见财，以财能去印，未能生官，而适以护伤故也。
//         然亦有逢财而反大贵者，如范太傅命，丁丑、壬寅、己巳、丙寅，支具巳丑，会金伤官，
//         丙丁解之，透壬岂非破格？却不知丙丁并透，用一而足，以丁合壬而财去，以丙制伤而官清，
//         无情而愈有情」
// 口径：官格=月令藏干主气/中气为正官（申藏庚/亥藏壬/寅藏甲/未杂气乙/戌藏辛等，ZHI_CANG_GAN 全藏逐支判定）。
// 财印相合判据=相邻位五合（idx 差 1，杂气例壬@0丁@1 型）；遥隔不合（金状元乙@0庚@3 不判合，原文大贵）。
// 伤官域=透干通用 + 巳丑(酉)金局支会（范太傅例域，仅金局半会实装，余五局会局框架 defer 诚实登记）。
// 诚实不装：「戊甲」OCR 存疑（疑为戊戌/戊辰），判据不依赖该字（杂气例核心=财印相邻合+官透）；
//   L228「化官为印而透财甚秀」属官化印变格域（官印相生转化判据），本批不装 defer；
//   丙丁并透「用一而足」（双印取一）细节不出注。
// ═══════════════════════════════════════════════════════════════════

const WU_HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };

export function assessZhenquanGuanLiLi(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  const dayWx = GAN_WX[dayGan];
  if (!dayWx) return out;
  const gans = pillars.map((p) => p.gan);
  const pos = [
    { idx: 0, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  // 官格：月令任一藏干为正官（杂气官含藏透域）
  const monthZhi = pillars[1].zhi;
  const monthIsGuan = (ZHI_CANG_GAN[monthZhi] ?? []).some((z) => getTenGod(dayGan, z as string) === '正官');
  if (!monthIsGuan) return out;
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const shang = pos.find((p) => p.god === '伤官');
  const sha = pos.find((p) => p.god === '七杀');
  const adjHe = (i: number, j: number) => Math.abs(i - j) === 1 && WU_HE[gans[i]] === gans[j];

  // G4 前置：支会金伤官例域（范太傅）优先于 G1/G2——原文该例财印相邻合恰是「财去」机制，非孤官无辅
  const zhisPre = pillars.map((p) => p.zhi);
  const shangWxPre = SHENG[dayWx];
  const huiJinPre = shangWxPre === '金' && zhisPre.includes('巳') && (zhisPre.includes('丑') || zhisPre.includes('酉'));
  if (huiJinPre && yin.length > 0 && cai.length > 0) {
    const caiIdxs = cai.map((c) => c.idx);
    const caiHeAway = caiIdxs.some((ci) => gans.some((g, gi) => gi !== ci && gans[ci] !== dayGan && WU_HE[gans[ci]] === g && adjHe(ci, gi)));
    if (caiHeAway) {
      out.push({
        verse: '官格支会伤官印解财合反贵',
        verdict: '支会伤官，印透解之，透财被合去——无情而愈有情，反大贵（范太傅例域）。',
        quote: '支具巳丑，会金伤官，丙丁解之，透壬岂非破格？却不知丙丁并透，用一而足，以丁合壬而财去',
      });
    } else {
      out.push({
        verse: '官格支会伤官财破格',
        verdict: '支会伤官而印解，财透不被合去则去印护伤，破格（例域仅金局，余五局 defer）。',
        quote: '官格透伤用印者，又忌见财，以财能去印，未能生官，而适以护伤故也',
      });
    }
    return out;
  }

  // G1 财印两不相碍→大贵（L227 薛相公型）：官格+财印并透+不相邻不合+无伤官不杂煞
  if (cai.length > 0 && yin.length > 0 && !shang && !sha) {
    const pairAdjacentHe = cai.some((c) => yin.some((y) => adjHe(c.idx, y.idx)));
    if (!pairAdjacentHe) {
      out.push({
        verse: '官格财印两不相碍',
        verdict: '财印并透而不相碍（不合不邻），存其喜而去其忌，其贵也大。',
        quote: '以财印并透者论之，两不相碍，其贵也大',
      });
    } else {
      // G2 财印相邻相合→孤官无辅（L227 杂气官型）
      out.push({
        verse: '官格财印相合孤官无辅',
        verdict: '财印二者相合，互相牵绊，仍以孤官无辅论，不上七品。',
        quote: '而壬财丁印，二者相合，仍以孤官无辅论，所以不上七品',
      });
    }
    return out;
  }

  // G3 伤官透干+印透制伤+财透：财被合去→反大贵；财不被合→破格（L230 范太傅域）
  if (shang && yin.length > 0 && cai.length > 0) {
    const caiIdxs = cai.map((c) => c.idx);
    const caiHeAway = caiIdxs.some((ci) => gans.some((g, gi) => gi !== ci && gans[ci] !== dayGan && WU_HE[gans[ci]] === g && adjHe(ci, gi)));
    if (caiHeAway) {
      out.push({
        verse: '官格伤印逢财合去反贵',
        verdict: '透财本破格，然财被合去（合财之干在邻位），印制伤而官清，无情而愈有情，反大贵。',
        quote: '以丁合壬而财去，以丙制伤而官清，无情而愈有情',
      });
    } else {
      out.push({
        verse: '官格伤印见财破格',
        verdict: '官格透伤用印，又忌见财——财能去印，未能生官，而适以护伤，破格。',
        quote: '官格透伤用印者，又忌见财，以财能去印，未能生官，而适以护伤故也',
      });
    }
    return out;
  }

  return out;
}


/**
 * B2899：《子平真诠》论正官取运段（L232-236）——官格取运域双模式
 *
 * 【型喜忌 T1-T5（原局静态指引，assessZhenquanGuanQuyun）】
 * 官格成立（月令藏正官）时按结构特征分型，输出行运喜忌指引（原文「运喜X乡/切忌X」
 * 为通用行运规则，可静态输出）。先专后泛优先链：带煞 → 伤食用印制 → 佩印 → 用财 → 用财印。
 *   T1 正官带煞（L236）：伤食反不碍；用劫合煞→财伤食身印皆可惟忌复露煞；用伤合煞→伤食财可不宜印
 *   T2 正官带伤食用印制（L235）：运喜官旺印旺之乡，财运切忌；印绶叠出则财运亦无害
 *   T3 正官佩印（L234）：运喜财乡，伤食反吉；官重身轻佩印则身旺为宜（不必财运）
 *   T4 正官用财（L233）：运喜印绶身旺之地，切忌食伤；身旺财轻官弱仍取财官运
 *   T5 正官用财印（L232）：身稍轻取助身（印比）、官稍轻助官（财官）
 *
 * 【运层守卫 W1-W4（assessZhenquanGuanQuyunDayun，逐大运判定）】
 * L232「若官露而不可逢合，不可杂煞，不可重官。与地支刑冲，不问所就何局，皆不利也」
 * ——主语是行运（探针考证：薛相公原局寅巳申三刑却大贵，故刑冲非判原局）：
 *   W1 官露逢合：原局正官透干，运干与官干五合 → 官被合
 *   W2 官格杂煞：运干七杀 → 杀混官
 *   W3 重官：运干正官 → 官重叠
 *   W4 地支刑冲：运支与命局四支任一六冲，或运支凑齐三刑 → 不利
 *
 * 诚实不装：L232「以正官所统之格分而配之」格局细分域已由 B2897 覆盖，不重复；
 * T5 身/官轻重无量级数值表，以透干十神频次近似（身=印比频次/官=财官频次），红线 4
 * 诚实登记简化实现。
 * 语证行号（ziping_zhenquan.txt 1-based）：L232-236（CORPUS[231..235]）。
 */
export function assessZhenquanGuanQuyun(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  const dayWx = GAN_WX[dayGan];
  if (!dayWx) return out;
  const gans = pillars.map((p) => p.gan);
  const pos = [
    { idx: 0, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  // 官格：月令任一藏干为正官（与 B2897 同口径，杂气官含藏透域）
  const monthIsGuan = (ZHI_CANG_GAN[pillars[1].zhi] ?? []).some((z) => getTenGod(dayGan, z as string) === '正官');
  if (!monthIsGuan) return out;

  const guan = pos.filter((p) => p.god === '正官');
  const sha = pos.filter((p) => p.god === '七杀');
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const bijie = pos.filter((p) => p.god === '比肩' || p.god === '劫财');
  const shangshi = pos.filter((p) => p.god === '伤官' || p.god === '食神');
  const shang = pos.filter((p) => p.god === '伤官');

  // T1 正官带煞（L236）：官格成立（月令藏官，不必透）+七杀透干
  if (sha.length > 0) {
    const shaIdx = sha[0].idx;
    const jieHeSha = bijie.some((b) => Math.abs(b.idx - shaIdx) === 1 && WU_HE[gans[b.idx]] === gans[shaIdx]);
    const shangHeSha = shang.some((s) => Math.abs(s.idx - shaIdx) === 1 && WU_HE[gans[s.idx]] === gans[shaIdx]);
    if (jieHeSha) {
      out.push({
        verse: '带煞用劫合煞',
        verdict: '官格带煞而命中用劫合煞，则财运可行，伤食可行，身旺、印绶亦可行，只忌复露七煞。',
        quote: '其命中用劫合煞，则财运可行，伤食可行，身旺，印绶亦可行，只不过复露七煞',
      });
    } else if (shangHeSha) {
      out.push({
        verse: '带煞用伤合煞',
        verdict: '官格带煞而命中用伤官合煞，则伤食与财俱可行，而不宜逢印（印去伤则煞无制）。',
        quote: '若命用伤官合煞，则伤食与财俱可行，而不宜逢印矣',
      });
    } else {
      out.push({
        verse: '带煞伤食不碍',
        verdict: '正官带煞，伤食反为不碍（伤制煞护官，食亦泄秀），运喜食伤制煞之乡。',
        quote: '正官而带煞，伤食反为不碍',
      });
    }
    return out;
  }
  // T2 正官带伤食用印制（L235，「伤食」并称=伤官或食神）；印绶叠出（yin>=2）域独立先判——
  // 印多重梗塞时财运亦无害，泛化于无伤食配置亦成立（原句承接带伤食语境，诚实登记泛化简化）
  if (yin.length >= 2) {
    out.push({
      verse: '伤食用印印叠',
      verdict: '正官带伤食而用印制，印绶叠出，则财运亦无害（印重不惧财坏）。',
      quote: '若印绶叠出，财运亦无害矣',
    });
    return out;
  }
  if (shangshi.length > 0 && yin.length > 0) {
    out.push({
      verse: '伤食用印制',
      verdict: '正官带伤食而用印制伤，运喜官旺印旺之乡，财运切忌（财坏印护伤）。',
      quote: '正官带伤食而用印制，运喜官旺印旺之乡，财运切忌',
    });
    return out;
  }
  // T3 正官佩印（L234）：印透无伤食无财（财印俱透域归 T5 用财印）
  if (yin.length > 0 && shangshi.length === 0 && cai.length === 0) {
    const guanZhongShenQing = guan.length > 0 && bijie.length === 0;
    if (guanZhongShenQing) {
      out.push({
        verse: '佩印官重身轻',
        verdict: '正官佩印而官重身轻，运喜身旺之地（印比帮身），不必财运也。',
        quote: '若官重身轻而佩印，则身旺为宜，不必财运也',
      });
    } else {
      out.push({
        verse: '佩印喜财乡',
        verdict: '正官佩印，运喜财乡（财生官），伤食运反吉（生财通关不直接克官）。',
        quote: '正官佩印，运喜财乡，伤食反吉',
      });
    }
    return out;
  }
  // T4 正官用财（L233）：财透无印无伤食
  if (cai.length > 0 && yin.length === 0 && shangshi.length === 0) {
    const LU_TABLE: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
    const shenWangCaiQing = bijie.length >= 1 && LU_TABLE[dayGan] === pillars[3].zhi && cai.length === 1 && guan.length === 1;
    if (shenWangCaiQing) {
      out.push({
        verse: '用财身旺财轻',
        verdict: '正官用财而身旺财轻官弱，行运即仍取财官运可也（不必印绶）。',
        quote: '若身旺而财轻官弱，即仍取财官运可也',
      });
    } else {
      out.push({
        verse: '用财喜印身旺',
        verdict: '正官用财（财生官为用），运喜印绶身旺之地，切忌食伤（食伤克官泄财）。',
        quote: '正官用财，运喜印绶身旺之地，切忌食伤',
      });
    }
    return out;
  }
  // T5 正官用财印（L232 首句）：财印俱透不互碍（互碍域 B2897 G2 已判孤官）
  if (cai.length > 0 && yin.length > 0 && shang.length === 0 && sha.length === 0) {
    const shenQing = yin.length + bijie.length > cai.length + guan.length;
    const guanQing = cai.length + guan.length > yin.length + bijie.length;
    if (shenQing) {
      out.push({
        verse: '用财印助身',
        verdict: '正官用财印而身稍轻，取助身（印比之乡）。',
        quote: '正官而用财印，身稍轻则取助身，官稍轻则助官',
      });
    } else if (guanQing) {
      out.push({
        verse: '用财印助官',
        verdict: '正官用财印而官稍轻，取助官（财官之乡）。',
        quote: '正官而用财印，身稍轻则取助身，官稍轻则助官',
      });
    }
    return out;
  }
  return out;
}

/**
 * B2899 运层守卫 W1-W4（L232 后半）：逐大运判定，官格盘专用。
 * @param pillars 原局四柱
 * @param dayunGanZhi 大运干支（如 "庚子"）
 * @returns 命中守卫时返回注记（可多重），否则空数组
 */
export function assessZhenquanGuanQuyunDayun(pillars: Array<{ gan: string; zhi: string }>, dayunGanZhi: string): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4 || !dayunGanZhi || dayunGanZhi.length < 2) return out;
  const dayGan = pillars[2].gan;
  if (!GAN_WX[dayGan]) return out;
  const monthIsGuan = (ZHI_CANG_GAN[pillars[1].zhi] ?? []).some((z) => getTenGod(dayGan, z as string) === '正官');
  if (!monthIsGuan) return out;

  const yunGan = dayunGanZhi[0];
  const yunZhi = dayunGanZhi[1];
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const guanGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan].filter((g) => getTenGod(dayGan, g) === '正官');
  const yunGod = getTenGod(dayGan, yunGan);
  const GUARD_QUOTE = '若官露而不可逢合，不可杂煞，不可重官。与地支刑冲，不问所就何局，皆不利也';

  // W1 官露逢合：原局正官透干，运干与官干五合
  if (guanGans.some((g) => WU_HE[g] === yunGan)) {
    out.push({
      verse: '运逢合官',
      verdict: `正官透干而${dayunGanZhi}运干${yunGan}合官（合官非贵），此运不问所就何局，皆不利。`,
      quote: GUARD_QUOTE,
    });
  }
  // W2 运干杂煞
  if (yunGod === '七杀') {
    out.push({
      verse: '运逢杂煞',
      verdict: `官格逢${dayunGanZhi}运，运干${yunGan}七杀混官，此运不问所就何局，皆不利。`,
      quote: GUARD_QUOTE,
    });
  }
  // W3 运干重官
  if (yunGod === '正官') {
    out.push({
      verse: '运逢重官',
      verdict: `官格逢${dayunGanZhi}运，运干${yunGan}重叠官星（官多变杀），此运不问所就何局，皆不利。`,
      quote: GUARD_QUOTE,
    });
  }
  // W4 运支与命局地支刑冲
  const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const SAN_XING_SETS = [['寅', '巳', '申'], ['丑', '戌', '未'], ['子', '卯']];
  const chongTarget = zhis.find((z) => LIU_CHONG[yunZhi] === z);
  if (chongTarget) {
    out.push({
      verse: '运支冲提',
      verdict: `${dayunGanZhi}运支${yunZhi}冲命局${chongTarget}（地支刑冲），此运不问所就何局，皆不利。`,
      quote: GUARD_QUOTE,
    });
  } else {
    // 三刑：运支∈某刑局 且 命局含该局另两支（局2+运1凑齐）——原局自齐三刑不判运层
    const need = (n: number) => (n === 2 ? 1 : 2); // 二支刑组（子卯）局1+运1即凑齐；三支刑组局2+运1
    const xingHit = SAN_XING_SETS.some((set) => set.includes(yunZhi)
      && !zhis.includes(yunZhi)
      && set.filter((b) => b !== yunZhi && zhis.includes(b)).length === need(set.length));
    if (xingHit) {
      out.push({
        verse: '运支刑局',
        verdict: `${dayunGanZhi}运支${yunZhi}与命局地支凑成三刑（地支刑冲），此运不问所就何局，皆不利。`,
        quote: GUARD_QUOTE,
      });
    }
  }
  return out;
}


/**
 * B2901：《子平真诠》偏官（七煞）取运段（L300-305）——煞格取运域 10 判
 *
 * 语证行号（ziping_zhenquan.txt 1-based，CORPUS[299..304]）：
 *   L300 煞用食制三分支：煞重食轻助食 / 煞轻食重助煞 / 煞食均而身根轻助身；通则忌官混杂畏印夺食
 *   L301 煞用印绶：不利财乡，伤官为美，印绶身旺俱福地
 *   L302 七煞用财（财去印存食）：不利劫财，伤食皆吉，喜财怕印，透煞亦顺
 *   L303 七煞用财（财助煞不及）：财已足喜食印帮身 / 财未足喜财旺露煞
 *   L304 煞带正官：身轻喜助身 / 食轻喜助食；莫去取清之物，无伤制煞之神
 *   L305 煞无食制用刃当煞：煞轻刃重助煞 / 刃轻煞重宜制伏（无食可夺印运何伤）；七煞既纯杂官不利
 * 判定架构（与 B2899 官格取运同型）：
 *   assessZhenquanShaQuyun(pillars)：T 型喜忌静态指引（原局结构分型，先专后泛优先链）
 *   assessZhenquanShaQuyunDayun(pillars, dayunGanZhi)：运层守卫（运干正官混杂/运干印夺食域/运支冲提）
 * 诚实登记：煞重/食轻/刃重等「重轻」无量级数值表——以透干频次+根气近似（红线 4 简化实现）；
 * 刃判据=日主禄前一位（阳刃，仅阳日主）：甲刃卯/丙戊刃午/庚刃酉/壬刃子。
 * 岳统制（癸卯丁巳庚寅庚辰 去官留煞）/赵员外（戊辰甲寅戊寅戊午 煞无食制用印）古例锚。
 */
export function assessZhenquanShaQuyun(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  if (!GAN_WX[dayGan]) return out;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const pos = [
    { idx: 0, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  // 煞格：月令任一藏干为七杀（与官格同口径）
  const monthIsSha = (ZHI_CANG_GAN[pillars[1].zhi] ?? []).some((z) => getTenGod(dayGan, z as string) === '七杀');
  if (!monthIsSha) return out;

  const sha = pos.filter((p) => p.god === '七杀');
  const guan = pos.filter((p) => p.god === '正官');
  const shi = pos.filter((p) => p.god === '食神');
  const shang = pos.filter((p) => p.god === '伤官');
  const shangshi = [...shang, ...shi];
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  const bijie = pos.filter((p) => p.god === '比肩' || p.god === '劫财');
  const YANG_REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
  const ren = dayGan in YANG_REN && zhis.includes(YANG_REN[dayGan]);

  // T4 煞带正官（L304）：官杀并透域（杀透或官透均入——杀为月令格神、官透即杂；赵员外/岳统制型）
  if (guan.length > 0 && (sha.length > 0 || guan.length >= 1)) {
    const shenQing = bijie.length === 0 && yin.length === 0 && shi.length + shang.length === 0; // 制神在局先论食轻
    const shiQing = shi.length + shang.length === 1; // 制煞之神（食/伤）恰一透=力薄宜助；多透则制煞有力归守清
    if (shenQing) {
      out.push({
        verse: '煞带正官身轻',
        verdict: '煞带正官（去官留煞/去煞留官未清），身轻则喜助身（印比之乡）。',
        quote: '煞带正官，不论去官留煞，去煞留官，身轻则喜助身，食轻则喜助食。莫去取清之物，无伤制煞之神',
      });
    } else if (shiQing) {
      out.push({
        verse: '煞带正官食轻',
        verdict: '煞带正官而食轻，行运喜助食（食伤之乡）。莫去取清之物，无伤制煞之神。',
        quote: '煞带正官，不论去官留煞，去煞留官，身轻则喜助身，食轻则喜助食。莫去取清之物，无伤制煞之神',
      });
    } else {
      out.push({
        verse: '煞带正官守清',
        verdict: '煞带正官，行运莫去取清之物（官/煞勿合去），无伤制煞之神（食神勿伤）。',
        quote: '煞带正官，不论去官留煞，去煞留官，身轻则喜助身，食轻则喜助食。莫去取清之物，无伤制煞之神',
      });
    }
    return out;
  }
  // T1 煞用食制（L300）：食神透（伤官制煞归 T4/T5 域判）
  if (shi.length > 0 && sha.length > 0) {
    // 重轻频次近似：煞透数 vs 食透数；煞食均=各1 时看身根（日坐禄/刃/库根近似为根重）
    const LU_TABLE: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
    const shenGenZhong = LU_TABLE[dayGan] === pillars[2].zhi || (dayGan in YANG_REN && YANG_REN[dayGan] === pillars[2].zhi);
    if (sha.length > shi.length) {
      out.push({
        verse: '煞用食制煞重食轻',
        verdict: '煞重食轻，行运助食（食伤之乡），忌官混杂、畏印夺食。',
        quote: '煞用食制，煞重食轻则助食，煞轻食重则助煞，煞食均而日主根轻则助身。忌正官之混杂，畏印绶之夺食',
      });
    } else if (sha.length < shi.length) {
      out.push({
        verse: '煞用食制煞轻食重',
        verdict: '煞轻食重，行运助煞（财煞之乡），忌官混杂、畏印夺食。',
        quote: '煞用食制，煞重食轻则助食，煞轻食重则助煞，煞食均而日主根轻则助身。忌正官之混杂，畏印绶之夺食',
      });
    } else if (!shenGenZhong) {
      out.push({
        verse: '煞用食制身根轻',
        verdict: '煞食均而日主根轻，行运助身（印比之乡），忌官混杂、畏印夺食。',
        quote: '煞用食制，煞重食轻则助食，煞轻食重则助煞，煞食均而日主根轻则助身。忌正官之混杂，畏印绶之夺食',
      });
    } else {
      out.push({
        verse: '煞用食制均衡',
        verdict: '煞用食制而煞食均衡、身根不轻，行运忌正官混杂、畏印绶夺食。',
        quote: '煞用食制，煞重食轻则助食，煞轻食重则助煞，煞食均而日主根轻则助身。忌正官之混杂，畏印绶之夺食',
      });
    }
    return out;
  }
  // T2 煞用印绶（L301）：印透无食无官（官透走 T4 杂官域；食透走 T1）
  if (yin.length > 0 && shi.length === 0 && guan.length === 0) {
    out.push({
      verse: '煞用印绶',
      verdict: '煞用印绶化煞，不利财乡（财坏印），伤官为美（伤生煞不碍印化），印绶身旺俱为福地。',
      quote: '煞用印绶，不利财乡，伤官为美，印绶身旺，俱为福地',
    });
    return out;
  }
  // T3 七煞用财（L302-303 双分支）：财透
  if (cai.length > 0 && yin.length === 0) {
    if (shang.length > 0 || shi.length > 0) {
      // 财去印存食域（L302）：伤食生财制煞
      out.push({
        verse: '煞用财去印存食',
        verdict: '七煞用财而以财去印存食，不利劫财（劫夺财破制），伤食皆吉，喜财怕印，透煞亦顺。',
        quote: '七煞用财，其以财而去印存食者，不利劫财，伤食皆吉，喜财怕印，透煞亦顺',
      });
    } else if (cai.length >= 2) {
      // 财已足（L303 前支）
      out.push({
        verse: '煞用财足喜食印',
        verdict: '七煞用财而财已足，则喜食神与帮身（印比），煞旺不需再助财。',
        quote: '其以财而助煞不及者，财已足，则喜食印与帮身；财未足，则喜财旺而露煞',
      });
    } else {
      // 财未足（L303 后支）
      out.push({
        verse: '煞用财未足喜财煞',
        verdict: '七煞用财而财未足（财助煞不及），行运喜财旺而露煞。',
        quote: '其以财而助煞不及者，财已足，则喜食印与帮身；财未足，则喜财旺而露煞',
      });
    }
    return out;
  }
  // T5 煞无食制用刃当煞（L305）：阳刃支在局
  if (ren && sha.length > 0 && shi.length === 0 && yin.length === 0) {
    out.push({
      verse: '煞用刃当煞',
      verdict: '煞无食制而用刃当煞，煞轻刃重则喜助煞（财煞乡），刃轻煞重则宜制伏（伤食乡）；无食可夺，印运何伤；七煞既纯，杂官不利。',
      quote: '煞无食制而用刃当煞，煞轻刃重则喜助煞，刃轻煞重，则宜制伏，无食可夺，印运何伤？七煞既纯，杂官不利',
    });
    return out;
  }
  return out;
}

/**
 * B2901 运层守卫：煞格逐大运判定（L300 通则「忌正官之混杂」+L305「杂官不利」+冲提）
 * @param pillars 原局四柱
 * @param dayunGanZhi 大运干支
 */
/**
 * B2903 子平真诠·禄劫取运（L345-351）——建禄月劫格七域分判
 *
 * 语料：ziping_zhenquan.txt L345「禄劫取运，即以禄劫所成之局，分而配之…」至 L351「禄劫而官煞并出…财官亦非福运」。
 * 域架构（与 B2899 官格取运/B2901 煞格取运同构，判据语义锚原文）：
 *   L1 禄劫用官印护（L345）：月令藏干比劫+官透+印透 → 喜财（印护官）、忌合官/煞乘、伤食不为害；
 *   L2 财生喜印（L346）：禄劫用官而财生官 → 喜印（护官化伤）、忌伤食相侮、杂煞有碍；
 *   L3 禄劫用财带伤食（L347）：财食重→喜印绶不忌比肩 / 财食轻→宜助财不喜印比，逢煞无伤遇官非福；
 *   L4 禄劫用煞食制（L348）：食重煞轻→运宜助煞 / 食轻煞重→运喜助食（与 B2901 T1 同源互证）；
 *   L5 用煞带财合存（L349）：合煞存财→伤食宜/财运不忌/透官无虑 / 合财存煞用食制→煞轻助煞食轻助食；
 *   L6 禄劫用伤食（L350）：财运最宜/煞亦不忌/行印非吉/透官不美；伤食太重→印亦不忌；
 *   L7 官煞并出（L351）：运喜伤食比肩，印绶非良图，财官非福运。
 * 判据层语义（诚实登记）：
 *   ①「财食重/轻」「食重煞轻/食轻煞重」「伤食太重」以天干十神透干数频次近似（无量级数值表，红线4简化）；
 *   ②合煞存财/合财存煞以「相邻位五合」（B2897 判据同源）近似「命中合」语义；
 *   ③刃劫格锚：月令藏干含比肩或劫财（建禄=禄堂/月劫=劫刃，阳刃支不在此域——B2901 T5 已覆盖阳刃当煞）；
 *   ④L345 官印双透域「伤食不能为害」在局有伤食时不改判（原文「不能为害」为静态断语，非取运条件）。
 */
/**
 * B2916 子平真诠·建禄月劫正文段 L332-344（B2903 已装取运 L345-351，本函数补正文格局九域）
 * 域链（结构特异→通用，全早退；主格域=官煞系先于财/伤食系）：
 *  J7 官煞竞出取清（L340-341 合煞留官=劫合煞/制煞留官=食制煞/两官竞出争官须伤——乙庚劫合/丙食制）→
 *  J6 官伤并透合去伤存官（L342 王总兵 庚印合乙伤）→
 *  J5 用煞制伏（L337 财党煞而劫合财去党+食伤会局制伏——娄参政 壬合丁财+卯未会局）→
 *  J4 合煞存财/去煞存财（L338 袁内阁 戊癸合煞存丙财；B2903 L5 同构——正文域=命局成格判定，先于取运域）→
 *  J3 用官三型（L333-334 印护金丞相/财助李知府/财官印三奇官隔财印王少师）→
 *  J2 化劫为财/化劫为生（L336 巳丑会金局以劫火为财/高尚书劫金化水生财）→
 *  J1 用财带伤食（L335 张都统）兜底；正文无财官煞食伤印可取=不判（L332 建禄月劫必以透干支别取财官煞食用）。
 * 诚实登记 defer：①「干头透一位而不杂地支根多亦可取富但不贵」L343 财不透伤食量化线（根多=支藏财频次近似可达但原文明言「但不贵耳」与贵格判语冲突，暂缓）②「用官煞重而无制伏运行制伏亦可发财」L344 运层句（取运域 B2903 已覆盖制伏逻辑）。
 */
export function assessZhenquanLuJieZhengwen(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  if (!GAN_WX[dayGan]) return out;
  // 禄劫格锚：月令任一藏干为比肩/劫财（建禄月劫同域，L332「可同一格不必加分」）
  const monthCang = ZHI_CANG_GAN[pillars[1].zhi] ?? [];
  const isLuJie = monthCang.some((z) => { const g = getTenGod(dayGan, z as string); return g === '比肩' || g === '劫财'; });
  if (!isLuJie) return out;
  const pos = [
    { idx: 0, gan: pillars[0].gan, zhi: pillars[0].zhi, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, gan: pillars[1].gan, zhi: pillars[1].zhi, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, gan: pillars[3].gan, zhi: pillars[3].zhi, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  const zhis = pillars.map((p) => p.zhi);
  const guan = pos.filter((p) => p.god === '正官');
  const sha = pos.filter((p) => p.god === '七杀');
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const shi = pos.filter((p) => p.god === '食神');
  const shang = pos.filter((p) => p.god === '伤官');
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  const bijie = pos.filter((p) => p.god === '比肩' || p.god === '劫财');
  // 真诠合去规则：干头五合即论合，不论隔位（L340 平章例乙劫隔日主合庚煞/L342 王总兵例庚印隔日主合乙伤——正文明例）
  const adjacentHe = (a: number, b: number) => WU_HE[pillars[a].gan] === pillars[b].gan;
  const SANHE: Record<string, string[]> = { '金': ['巳', '酉', '丑'], '木': ['亥', '卯', '未'], '水': ['申', '子', '辰'], '火': ['寅', '午', '戌'] };
  // 支藏劫：月令外任支藏干含比肩/劫财
  const zhiCangJie = zhis.some((z, i) => i !== 1 && (ZHI_CANG_GAN[z] ?? []).some((g) => { const gd = getTenGod(dayGan, g as string); return gd === '比肩' || gd === '劫财'; }));
  // 支会局：指定五行三合组中任二字以上
  const zhiJuWx = (wx: string) => (SANHE[wx] ?? []).filter((z) => zhis.includes(z)).length >= 2;
  const caiWxSet = new Set(cai.map((c) => GAN_WX[c.gan] ?? ''));
  const shiShangWx = [...shi, ...shang].map((x) => GAN_WX[x.gan] ?? '');

  // J7 官煞竞出取清（L340-341）：合煞留官（劫比五合煞干）/制煞留官（食制煞）/两官竞出须伤制
  if (guan.length > 0 && sha.length > 0) {
    const heSha = sha.some((sh) => bijie.some((b) => adjacentHe(b.idx, sh.idx)));
    const zhiSha = shi.length > 0 || shang.length > 0;
    if (heSha || zhiSha) {
      out.push({
        verse: heSha ? '禄劫官煞竞出合煞留官' : '禄劫官煞竞出制煞留官',
        verdict: heSha
          ? '禄劫而官煞竞出，必取清方为贵格（一平章辛丑庚寅甲辰乙亥例——乙劫合庚煞留辛官是也）。'
          : '禄劫而官煞竞出，必取清方为贵格（辛亥庚寅甲申丙寅例——丙食制庚煞留辛官是也）。',
        quote: '更有禄劫而官煞竞出，必取清方为贵格',
      });
      return out;
    }
    if (guan.length >= 2) {
      out.push({
        verse: '禄劫两官竞出须制伏',
        verdict: '倘或两官竞出，亦须制伏，所谓争正官不可无伤也。',
        quote: '倘或两官竞出，亦须制伏，所谓争正官不可无伤也',
      });
      return out;
    }
    out.push({
      verse: '禄劫官煞竞出未取清',
      verdict: '禄劫而官煞竞出，必取清方为贵格（本局官煞并透而干头未合未制，成格未清，贵气减等）。',
      quote: '更有禄劫而官煞竞出，必取清方为贵格',
    });
    return out;
  }
  // J6 官伤并透合去伤存官（L342 王总兵 己酉乙亥壬戌庚子——庚印合乙伤去伤存官）
  if (guan.length > 0 && shang.length > 0) {
    const heShang = shang.some((sh) => pos.some((q) => q.idx !== sh.idx && adjacentHe(q.idx, sh.idx) && (q.god === '正印' || q.god === '偏印')));
    out.push({
      verse: heShang ? '禄劫官伤并透合去伤存官' : '禄劫官伤并透',
      verdict: heShang
        ? '官伤并透本为破格，然有官伤并透而贵者（王总兵己酉乙亥壬戌庚子例——庚印合乙伤而去伤存官是也）。'
        : '用官而透伤食便有破格之虞（本局官伤并透而干头未合，格有亏）。',
      quote: '然亦有官伤并透而贵者，何也？如己酉、乙亥、壬戌、庚子，庚合乙而去伤存官，王总兵命也',
    });
    return out;
  }
  // J5 用煞制伏（L337）：煞透+财党煞+劫合财去党+食伤会局制伏（娄参政 壬合丁财+卯未会局）
  if (guan.length === 0 && sha.length > 0 && cai.length > 0 && bijie.length > 0) {
    const heCai = cai.some((c) => bijie.some((b) => adjacentHe(b.idx, c.idx)));
    // 制伏=食伤透干 或 支会局克煞（娄参政例卯未会木局克己土煞——真诠「卯未会局以制伏」原义）
    const KE: Record<string, string> = { '金': '木', '木': '土', '土': '水', '水': '火', '火': '金' };
    const shaWx = GAN_WX[sha[0].gan] ?? '';
    const zhiJuZhi = Object.keys(SANHE).some((wx) => zhiJuWx(wx) && KE[wx] === shaWx);
    const zhiJu = shi.length > 0 || shang.length > 0 || zhiJuZhi;
    if (heCai && zhiJu) {
      out.push({
        verse: '禄劫用煞制伏去财党',
        verdict: '禄劫用煞必须制伏（娄参政丁巳壬子癸卯己未例——壬合丁财以去其党煞，卯未会局以制伏是也）。',
        quote: '禄劫用煞，必须制伏，如娄参政命，丁巳、壬子、癸卯、己未，壬合丁财以去其党煞，卯未会局以制伏是也',
      });
      return out;
    }
  }
  // J4 合煞存财（L338 袁内阁 戊煞+癸劫五合+丙财——正文域先于取运域）
  if (guan.length === 0 && sha.length > 0 && cai.length > 0) {
    const heShaCunCai = sha.some((sh) => bijie.some((b) => adjacentHe(b.idx, sh.idx)));
    if (heShaCunCai) {
      out.push({
        verse: '禄劫合煞存财贵格',
        verdict: '至用煞而又逢财本为不美，然能去煞存财又成贵格（袁内阁戊辰癸亥壬午丙午例——戊癸合煞存丙财是也）。',
        quote: '至用煞而又逢财，本为不美，然能去煞存财，又成贵格',
      });
      return out;
    }
  }
  // J3 用官三型（L333-334）：三奇（官+财+印，官隔财印两不相伤）> 印护 > 财助
  if (guan.length > 0) {
    if (yin.length > 0 && cai.length > 0) {
      out.push({
        verse: '禄劫用官财印三奇',
        verdict: '有官而兼带财印者，所谓身强值三奇尤为贵气——三奇者财官印也，只要以官隔之使财印两不相伤其格便大（王少师庚午戊子癸卯丁巳例）。',
        quote: '有官而兼带财印者，所谓身强值三奇，尤为贵气',
      });
      return out;
    }
    if (yin.length > 0) {
      out.push({
        verse: '禄劫用官印护',
        verdict: '禄格用官干头透出为奇，又要财印相随不可孤官无辅（金丞相庚戌戊子癸酉癸亥例——有用官而印护者）。',
        quote: '禄格用官，干头透出为奇，又要财印相随，不可孤官无辅',
      });
      return out;
    }
    const caiZhu = cai.length > 0 || zhis.some((z) => (ZHI_CANG_GAN[z] ?? []).some((g) => { const gd = getTenGod(dayGan, g as string); return gd === '正财' || gd === '偏财'; }));
    if (caiZhu) {
      out.push({
        verse: '禄劫用官财助',
        verdict: '有用官而财助者（李知府丁酉丙午丁巳壬寅例——官透而财星相佐），亦须财印相随之义。',
        quote: '有用官而财助者，如丁酉、丙午、丁巳、壬寅，李知府命是也',
      });
      return out;
    }
    out.push({
      verse: '禄劫用官孤官无辅',
      verdict: '用官而孤官无辅，格局更小，难于取贵，若透伤食便不破格。',
      quote: '若夫用官而孤官无辅，格局更小，难于取贵，若透伤食便不破格',
    });
    return out;
  }
  // J2 化劫为财/化劫为生（L336）：化劫为财=支藏劫+三合财局≥2（己未例巳中丙劫+丑巳会金局）；化劫为生=劫比透干+三合食伤局≥2（高尚书例庚劫比透+申子会水局化劫金为生财之水）
  if ((bijie.length > 0 || zhiCangJie) && cai.length > 0) {
    const huaJu = zhiCangJie && [...caiWxSet].some((wx) => wx !== '土' && zhiJuWx(wx));
    const huaSheng = (shi.length > 0 || shang.length > 0) === false && bijie.length > 0 && shiShangWx.some((wx) => wx !== '土' && zhiJuWx(wx)) || (bijie.length > 0 && shiShangWx.length === 0 && zhiJuWx(GAN_WX[dayGan] === '金' ? '水' : GAN_WX[dayGan] === '木' ? '火' : GAN_WX[dayGan] === '水' ? '木' : '金'));
    if (huaJu) {
      out.push({
        verse: '禄劫化劫为财',
        verdict: '至于化劫为财，尤为秀气（己未己巳丁未辛丑例——丑与巳会，即以劫财之火为金局之财，安得不为大贵）。',
        quote: '至于化劫为财，与化劫为生，尤为秀气',
      });
      return out;
    }
    if (huaSheng) {
      out.push({
        verse: '禄劫化劫为生',
        verdict: '化劫为生尤为秀气（高尚书庚子甲申庚子甲申例——即以劫财之金化为生财之水，所谓化劫为生也）。',
        quote: '如高尚书命，庚子、甲申、庚子、甲申，即以劫财之金，化为生财之水，所谓化劫为生也',
      });
      return out;
    }
  }
  // J1 用财带伤食兜底（L335 张都统）+ 伤食泄秀（L339 无财官煞而用伤食——张状元木火/金水相涵）
  if (cai.length > 0 && (shi.length > 0 || shang.length > 0)) {
    out.push({
      verse: '禄劫用财带伤食',
      verdict: '禄劫用财须带食伤，盖月令为劫而以财作用二物相克，必以伤食化之始可转劫生财（张都统甲子丙子癸丑壬辰例）。',
      quote: '禄劫用财，须带食伤，盖月令为劫而以财作用，二物相克，必以伤食化之，始可转劫生财',
    });
    return out;
  }
  if (shi.length > 0 || shang.length > 0) {
    out.push({
      verse: '禄劫用伤食泄秀',
      verdict: '其禄劫之格无财官而用伤食泄其太过亦为秀气，唯春木秋金用之则贵——盖木逢火则明，金生水则灵（张状元甲子丙寅甲子丙寅木火通明也；癸卯庚申庚子庚辰金水相涵也）。',
      quote: '其禄劫之格，无财官而用伤食，泄其太过，亦为秀气',
    });
    return out;
  }
  return out;
}

export function assessZhenquanLuJieQuyun(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  if (!GAN_WX[dayGan]) return out;
  // 禄劫格锚：月令任一藏干为比肩/劫财（建禄月劫同域）
  const monthCang = ZHI_CANG_GAN[pillars[1].zhi] ?? [];
  const isLuJie = monthCang.some((z) => { const g = getTenGod(dayGan, z as string); return g === '比肩' || g === '劫财'; });
  if (!isLuJie) return out;
  const pos = [
    { idx: 0, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  const guan = pos.filter((p) => p.god === '正官');
  const sha = pos.filter((p) => p.god === '七杀');
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const shi = pos.filter((p) => p.god === '食神');
  const shang = pos.filter((p) => p.god === '伤官');
  const shangshi = [...shang, ...shi];
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  const bijie = pos.filter((p) => p.god === '比肩' || p.god === '劫财');
  // WU_HE 五合表（B2897 同源：甲↔己/乙↔庚/丙↔辛/丁↔壬/戊↔癸）
  const adjacentHe = (a: number, b: number) => Math.abs(a - b) === 1 && WU_HE[pillars[a].gan] === pillars[b].gan;

  // L1 禄劫用官印护（官透+印透）：喜财/忌合官/畏煞乘/伤食不为害
  if (guan.length > 0 && yin.length > 0) {
    out.push({
      verse: '禄劫用官印护',
      verdict: `建禄月劫用官而印绶护官（官${guan[0].idx === 1 ? '出月令' : '透'}印透），行运喜财乡（财生官且不碍印护），忌官星逢合、畏七煞相乘；伤食有印回制不能为害，劫比亦未即为凶。`,
      quote: '禄劫用官，印护者喜财，怕官星之逢合，畏七煞之相乘。伤食不能为害，劫比未即为凶',
    });
    return out;
  }
  // L2 财生喜印（禄劫用官而财生官，无印）：喜印/宜官植根/畏伤食/杂煞有碍
  if (guan.length > 0 && cai.length > 0 && yin.length === 0) {
    out.push({
      verse: '禄劫财生喜印',
      verdict: '建禄月劫用官而财生官，行运喜印绶（化伤护官），宜官星植根；畏伤食相侮，逢财愈见其功，杂煞岂能无碍。',
      quote: '财生喜印，宜官星之植根，畏伤食之相侮，逢财愈见其功，杂煞岂能无碍？',
    });
    return out;
  }
  // L3 禄劫用财带伤食（无官）：财食重→喜印 / 财食轻→助财；逢煞无伤遇官非福
  if (guan.length === 0 && cai.length > 0 && shangshi.length > 0) {
    // 频次近似①：重=财或伤食有重复透（>=2 透同十神）；轻=财食各一透（域要求双在，min=2）
    const zhong = cai.length >= 2 || shangshi.length >= 2;
    out.push({
      verse: zhong ? '禄劫用财食重喜印' : '禄劫用财食轻助财',
      verdict: zhong
        ? '禄劫用财而带伤食，财食重则喜印绶（制伤生财），不忌比肩；逢煞无伤，遇官非福。'
        : '禄劫用财而带伤食，财食轻则宜助财，不喜印比；逢煞无伤，遇官非福。',
      quote: '禄劫用财而带伤食，财食重则喜印绶，而不忌比肩；财食轻则宜助财，而不喜印比。逢煞无伤，遇官非福',
    });
    return out;
  }
  // L4 禄劫用煞食制（煞透无官）
  if (guan.length === 0 && sha.length > 0 && shi.length > 0) {
    const shiZhong = shi.length + shang.length > sha.length;
    out.push({
      verse: shiZhong ? '禄劫用煞食重助煞' : '禄劫用煞食轻助食',
      verdict: shiZhong
        ? '禄劫用煞而食制，食重煞轻，行运宜助煞（财乡生煞）。'
        : '禄劫用煞而食制，食轻煞重，行运喜助食（伤食生扶制神）。',
      quote: '禄劫用煞食制，食重煞轻，则运宜助煞；食轻煞重，则运喜助食',
    });
    return out;
  }
  // L5 用煞带财合存（相邻五合近似「命中合」）
  if (guan.length === 0 && sha.length > 0 && cai.length > 0) {
    const heShaCunCai = pos.some((p) => p.god === '七杀' && (adjacentHe(p.idx, 0) || adjacentHe(p.idx, 1) || adjacentHe(p.idx, 3)) && WU_HE[pillars[p.idx].gan] !== undefined && pos.some((q) => q.idx !== p.idx && adjacentHe(p.idx, q.idx) && (q.god === '劫财' || q.god === '比肩')));
    // B2903 考证：合财存煞=劫干合财干（乙日甲劫合己财/丁日丙劫合辛财——全日主扫描仅劫合财可达，财煞直合不可达）
    const heCaiCunSha = pos.some((p) => (p.god === '正财' || p.god === '偏财') && pos.some((q) => q.idx !== p.idx && adjacentHe(p.idx, q.idx) && (q.god === '劫财' || q.god === '比肩')));
    if (heShaCunCai) {
      out.push({
        verse: '禄劫合煞存财',
        verdict: '禄劫用煞带财而命中合煞存财，行运伤食为宜，财运不忌，透官无虑，身旺亦亨。',
        quote: '若用煞而带财，命中合煞存财，则伤食为宜，财运不忌，透官无虑，身旺亦亨',
      });
      return out;
    }
    if (heCaiCunSha) {
      out.push({
        verse: '禄劫合财存煞',
        verdict: '禄劫用煞带财而命中合财存煞（用食制），煞轻则助煞，食轻则助食则已。',
        quote: '若命中合财存煞，而用食制，煞轻则助煞，食轻则助食则已',
      });
      return out;
    }
  }
  // L6 禄劫用伤食（无官无煞无财——财透伤食属 L3 财带伤食域）
  if (guan.length === 0 && sha.length === 0 && cai.length === 0 && shangshi.length > 0) {
    const taiZhong = shangshi.length >= 2;
    out.push({
      verse: taiZhong ? '禄劫伤食重印亦不忌' : '禄劫用伤食',
      verdict: taiZhong
        ? '禄劫用伤食而命中伤食太重，财运固利，而印亦不忌（印制伤食以平衡）。'
        : '禄劫用伤食，财运最宜，煞亦不忌，行印非吉，透官不美。',
      quote: '禄劫而用伤食，财运最宜，煞亦不忌，行印非吉，透官不美。若命中伤食太重，则财运固利，而印亦不忌矣',
    });
    return out;
  }
  // L7 官煞并出
  if (guan.length > 0 && sha.length > 0) {
    out.push({
      verse: '禄劫官煞并出',
      verdict: '禄劫而官煞并出，不论合煞留官、存官制煞，行运喜伤食（制煞），比肩亦宜；印绶未为良图，财官亦非福运。',
      quote: '禄劫而官煞并出，不论合煞留官，存官制煞，运喜伤食，比肩亦宜，印绶未为良图，财官亦非福运',
    });
    return out;
  }
  return out;
}

export function assessZhenquanShaQuyunDayun(pillars: Array<{ gan: string; zhi: string }>, dayunGanZhi: string): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4 || !dayunGanZhi || dayunGanZhi.length < 2) return out;
  const dayGan = pillars[2].gan;
  if (!GAN_WX[dayGan]) return out;
  const monthIsSha = (ZHI_CANG_GAN[pillars[1].zhi] ?? []).some((z) => getTenGod(dayGan, z as string) === '七杀');
  if (!monthIsSha) return out;

  const yunGan = dayunGanZhi[0];
  const yunZhi = dayunGanZhi[1];
  const zhis = pillars.map((p) => p.zhi);
  const yunGod = getTenGod(dayGan, yunGan);

  // 通则：运干正官混杂（L300 忌官 + L305 杂官不利——煞格纯者最忌）
  if (yunGod === '正官') {
    out.push({
      verse: '运逢官混',
      verdict: `煞格逢${dayunGanZhi}运，运干${yunGan}正官混杂（官杀混杂），此运忌。`,
      quote: '煞用食制，煞重食轻则助食，煞轻食重则助煞，煞食均而日主根轻则助身。忌正官之混杂，畏印绶之夺食',
    });
  }
  // 冲提（月令为煞根）
  const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const monthZhiQ = pillars[1].zhi;
  const chongTarget = zhis.find((z) => LIU_CHONG[yunZhi] === z);
  if (chongTarget === monthZhiQ) {
    out.push({
      verse: '运冲煞提',
      verdict: `${dayunGanZhi}运支${yunZhi}冲月令煞根${chongTarget}（提纲受损），此运凶。`,
      quote: '煞无食制而用刃当煞，煞轻刃重则喜助煞，刃轻煞重，则宜制伏，无食可夺，印运何伤？七煞既纯，杂官不利',
    });
  }
  return out;
}

/**
 * B2905 子平真诠·食神取运（L284-288）五域：
 * L284 食神生财（财食轻行财食/财食重喜帮身/官煞俱不美）；L285 食用煞印（喜印忌财/身旺食伤福/官煞亦吉）；
 * L286 食伤带煞（喜印忌财；食太重煞轻→印最利逢财反吉）；L287 食神太旺带印（最利财/印最忌）；
 * L288 食神带印透财以解（喜财旺/印官煞皆忌）。
 * 域链（特异→通用）：T5 印+财+食（财解印）→T4 印+食重无财（太旺）→T3 煞+食无印→T2 煞+印+食（无财）→T1 财+食无煞印。
 * 诚实登记：①轻重/太重=透干频次近似（红线4）②T5 与 T2 交叠（煞印财食全透时 T5 先判「财解印」语境）③官煞/财原局透出的复合域无语证保守排除④格锚=月令藏干食神（与 B2901 煞格同口径）。
 */
export function assessZhenquanShiShenQuyun(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  if (!GAN_WX[dayGan]) return out;
  // 食神格锚：月令任一藏干为食神（与 B2901 煞格同口径）
  const monthCang = ZHI_CANG_GAN[pillars[1].zhi] ?? [];
  const isShiGe = monthCang.some((z) => getTenGod(dayGan, z as string) === '食神');
  if (!isShiGe) return out;
  const pos = [
    { idx: 0, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  const guan = pos.filter((p) => p.god === '正官');
  const sha = pos.filter((p) => p.god === '七杀');
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const shi = pos.filter((p) => p.god === '食神');
  const shang = pos.filter((p) => p.god === '伤官');
  const shangshi = [...shang, ...shi];
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');

  // T5 带印透财以解（L288）：印+财+食同透 → 印被财解不碍泄秀
  if (yin.length > 0 && cai.length > 0 && shangshi.length > 0) {
    out.push({
      verse: '食神带印透财以解',
      verdict: '食神带印而透财以解（财损印护食），行运喜财旺，食伤亦吉，印与官煞皆忌。',
      quote: '若食神带印，透财以解，运喜财旺，食伤亦吉，印与官煞皆忌也',
    });
    return out;
  }
  // T4 食神太旺带印（L287）：食伤多透+印透无财（财透则属 T5 语境）→ 最利财
  if (yin.length > 0 && cai.length === 0 && shangshi.length >= 2 && sha.length === 0 && guan.length === 0) {
    out.push({
      verse: '食神太旺带印喜财',
      verdict: '食神太旺而带印（泄气太过以印制之），行运最利财（损印佩财），食伤亦吉，印则最忌，官煞皆不吉。',
      quote: '食神太旺而带印，运最利财，食伤亦吉，印则最忌，官煞皆不吉也',
    });
    return out;
  }
  // T3 食伤带煞无印（L286）：煞透+食伤透、印不透 → 喜印忌财；食太重煞轻→印最利逢财反吉
  if (sha.length > 0 && yin.length === 0 && shangshi.length > 0) {
    if (shangshi.length >= 2 && sha.length === 1) {
      out.push({
        verse: '食重煞轻印运最利',
        verdict: '食太重而煞轻（制过），印运最利（损食任煞），逢财反吉（财损印而助煞）。',
        quote: '若食太重而煞轻，印运最利，逢财反吉矣',
      });
    } else {
      out.push({
        verse: '食伤带煞喜印忌财',
        verdict: '食伤带煞，喜行印绶（化煞护食），身旺食伤亦为美运，财则最忌（财生煞党）。',
        quote: '食伤带煞，喜行印绶，身旺，食伤亦为美运，财则最忌',
      });
    }
    return out;
  }
  // T2 食用煞印（L285）：煞+印+食（无财——财透已属 T5）→ 喜印忌财/官煞亦吉
  if (sha.length > 0 && yin.length > 0 && shangshi.length > 0) {
    out.push({
      verse: '食用煞印喜印忌财',
      verdict: '食神用煞配印（印化煞有情），行运喜印旺，切忌财乡（财坏印滋煞）；身旺则食伤亦为福运，行官行煞亦为吉。',
      quote: '食用煞印，运喜印旺，切忌财乡。身旺，食伤亦为福运，行官行煞，亦为吉也',
    });
    return out;
  }
  // T1 食神生财（L284）：财+食透、无煞印官（复合域无语证保守排除）
  if (cai.length > 0 && shangshi.length > 0 && sha.length === 0 && yin.length === 0 && guan.length === 0) {
    const zhong = cai.length + shangshi.length >= 3;
    out.push(
      zhong
        ? {
            verse: '食神生财财食重喜帮身',
            verdict: '食神生财而财食重（多透泄身太过），行运喜帮身（比劫扶身任泄）；官煞之方俱为不美。',
            quote: '食神生财，财食轻，则行财食，财食重则喜帮身。官煞之方，俱为不美',
          }
        : {
            verse: '食神生财财食轻',
            verdict: '食神生财而财食轻（各一透），行运宜财食助起；官煞之方俱为不美。',
            quote: '食神生财，财食轻，则行财食，财食重则喜帮身。官煞之方，俱为不美',
          },
    );
  }
  return out;
}
/**
 * B2907 子平真诠·杂格（L352-359）七格判定+取运：
 * Z1 五行一方秀气（L353 曲直/炎上/稼穑/从革/润下，支全方局，吴相公例）/Z2 从化格（L354 日主五合化神得令支局全，甲戌丁卯壬寅甲辰例）/
 * Z3 倒冲格（L355 三支同冲财官，戊午×4例）/Z4 朝阳格（L356 辛日戊子/戊辰时干头无木火，张知县/徐注戊辰辛酉辛酉戊子例）/
 * Z5 合禄格（L357 戊日庚申时庚合乙/癸日庚申时申合巳，蜀王/赵丞相例）/Z6 弃命保财从煞（L358 四柱皆财/皆煞日主无根，王十万/李侍郎例）/
 * Z7 井栏叉格（L359 庚日申月子现申子辰会而无丙丁巳午，郭统制例）。
 * B2919 补：Z9 遥合格（L361 辛/癸日丑≥3遥会巳，章统制例；甲子遥巳转辗无情原书自判「此格可废」不装）/
 * Z8 刑合格（L360 癸日甲寅时寅刑巳得财官，十二节度使例）/
 * Z0 总纲守卫（L352 如有官煞则自有官煞为用列外格——Z1 门加干头官煞透不判）。
 * B2923 补：X 域徐注取运（L366-418 附论杂格取运，均 second note 返出）：X1 方局气势偏旺宜食伤泄秀（L370/L381）/
 * X2 化气喜旺地忌还原（L374）/X3 从财宜财党忌火乡（L397）/从煞金运最美（L402）/X4 刑合实为从儿喜木火（L414）/
 * X5 倒冲两神成象忌克旺神（L378 杯水车薪）/X6 朝阳井栏遥合金水偏旺顺取（L386/L406/L410）/X7 驳合禄俗名（L394 巳酉未癸庚申例月令偏官格正局清）/X8 子遥巳实为财格用财损印（L418 罗御史例原书自废句的徐注反证）。
 * 域链（构造特异→通用）：Z6→Z7→Z9→Z8→Z3→Z4→Z5→Z2→Z1（Z1 内含 X1 双注同返）→X2-X8。杂格总纲：干头无官煞方成格（有官煞自有官煞为用列外格）。
 * 诚实登记 2：①L362 拱禄拱贵等「一切无理之格既置勿取」原书自废不装②L363-364 伤官伤尽辨为方法论评议（徐注已涵盖伤官忌官义于 B2915 S7 用官域）不装。
 * 诚实登记：①Z1 支全=四支含方局全字（稼穑需四支全辰戌丑未）②Z2 化神得令=月令藏干含化神③Z3 冲支财官以透干+冲支地支不现双口径④Z4 张知县原文三柱，探针用徐注四柱戊辰辛酉辛酉戊子⑤Z6 干透劫财不破从煞（李侍郎甲申时甲=劫原书仍从煞），印透则破⑥Z7 沈氏郭例支仅申子、徐注例全申子辰——判据取支含子+月申。
 */
export function assessZhenquanZaGeQuyun(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  if (!GAN_WX[dayGan]) return out;
  const pos = [
    { idx: 0, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  const guan = pos.filter((p) => p.god === '正官');
  const sha = pos.filter((p) => p.god === '七杀');
  const zhis = pillars.map((p) => p.zhi);
  const ganAll = pillars.map((p) => p.gan);
  const dayWx = GAN_WX[dayGan];
  // Z6 前置共用：日主无根/透印（L358 从格判据：破格印指透干——李侍郎申中壬藏不破；印干从财论=印干五合伴在干头为财（王十万例乙从庚化），全局非邻位限）
  const hasRoot = zhis.some((z) => (ZHI_CANG_GAN[z] ?? []).some((g) => ['比肩', '劫财'].includes(getTenGod(dayGan, g as string))));
  const WU_HE_LOCAL: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
  const caiGanAll = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  const shaGanAll = pos.filter((p) => p.god === '七杀' || p.god === '正官');
  const shangshiAll = pos.filter((p) => p.god === '食神' || p.god === '伤官');
  const caiGanNames = caiGanAll.map((c) => pillars[c.idx].gan);
  const hasYinTou = pos.some((p) => {
    if (p.god !== '正印' && p.god !== '偏印') return false;
    // 印干从财论：印干五合伴在干头为财（王十万例乙从庚化）→不作印
    return !caiGanNames.includes(WU_HE_LOCAL[pillars[p.idx].gan]);
  });
  // 从煞/保财：支全该类（乙酉×3 煞全藏支不透）或透干≥2；破格官煞/印/伤食只论透干（藏支不破——王十万申中壬藏）
  const shaZhiCount = zhis.filter((z) => (ZHI_CANG_GAN[z] ?? []).some((g) => getTenGod(dayGan, g as string) === '七杀')).length;
  const caiZhiCount = zhis.filter((z) => (ZHI_CANG_GAN[z] ?? []).some((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g as string)))).length;
  const shaHeavy = shaGanAll.length >= 2 || shaZhiCount >= 3;
  const caiHeavy = caiGanAll.length >= 2 || caiZhiCount >= 3;

  // Z6 弃命保财/从煞（L358）前置：四柱皆财/皆煞+日主无根（结构特异域优先，免撞 Z3 支重复抢判——李侍郎酉×3/王十万申×2型）
  if (!hasRoot) {
    if (caiHeavy && !hasYinTou && shaGanAll.length === 0) {
      out.push({
        verse: '杂格弃命保财喜伤食财',
        verdict: '四柱皆财而日主无气舍而从之，格成大贵；透印则身赖印生不从、有官煞则无从财兼从煞之理其格不成（印干从财五合作财论——乙从庚化）。行运喜伤食财乡，不宜身旺。',
        quote: '有弃命保财者，四柱皆财而身无气，舍而从之，格成大贵。运喜伤食财乡，不宜身旺',
      });
      out.push({
        verse: '杂格徐注从财运宜财党',
        verdict: '徐乐吾注：弃命从财格，运宜行财党之乡（土金水顺其旺势），南方火乡最忌（逆其旺势），木亦不利（生火助逆）。',
        quote: '为弃命从财格也。运宜行土金水，南方火乡最忌，木亦不利',
      });
      return out;
    }
    if (shaHeavy && caiGanAll.length === 0 && !hasYinTou && shangshiAll.length === 0) {
      out.push({
        verse: '杂格弃命从煞喜财官',
        verdict: '四柱皆煞而日主无根舍而从之，格成大贵；有伤食则煞受制不从、有印则印化煞不从（时干劫财不破——李侍郎甲申例）。行运喜财官，不宜身旺，食伤则尤忌。',
        quote: '有弃命从煞者，四柱皆煞，而日主无根，舍而从之，格成大贵。运喜财官，不宜身旺，食伤则尤忌矣',
      });
      out.push({
        verse: '杂格徐注从煞金运最美',
        verdict: '徐乐吾注：弃命从煞格，金运最美，水土亦吉；木运为日主逢根，火运逆其旺势，皆忌见。',
        quote: '为弃命从煞格。金运最美，水土亦吉。木运为乙木逢根，火运逆其旺势，皆忌见',
      });
      return out;
    }
  }

  // Z7 井栏叉格（L359）：庚日申月+支含子+无丙丁透+支无巳午——须在 Z3 前防申×3 撞倒冲（郭统制 戊子庚申庚申庚申）
  if (dayGan === '庚' && pillars[1].zhi === '申' && zhis.includes('子') && !ganAll.some((g) => '丙丁'.includes(g)) && !zhis.some((z) => '巳午'.includes(z))) {
    out.push({
      verse: '杂格井栏运喜财',
      verdict: '庚金乘旺申月，支会申子（辰）水局以冲寅午戌财官；若透丙丁、有巳午则现有财官无待于冲非此格。行运喜财，不利填实（午戌运），余亦吉。',
      quote: '有井栏成格者，庚金生三七月，方用此格。以申子辰冲寅午戌，财官印绶，合而冲之。运喜财，不利填实，余亦吉也',
    });
    out.push({
      verse: '杂格徐注金水偏旺顺取',
      verdict: '徐乐吾注：此格庚金乘旺泄秀，支全申子辰水局，气势偏于金水，当顺其势以取运——土金水运均美，木运亦可，行火运逆其旺势不利。',
      quote: '此俗所谓井栏叉格。庚金乘旺泄秀，支全申子辰水局。气势偏于金水，当顺其势以取运。土金水运均美，木运亦可，行火运逆其旺势不利',
    });
    return out;
  }

  // B2919 Z9 遥合格（L361）：辛/癸日丑≥3 遥会巳得官（巳中丙戊为辛癸官星）——须在 Z3 前防丑×3 撞倒冲（章统制 辛丑辛丑辛丑庚寅：丑×3冲未不现+干头无财官会被 Z3 抢判）
  if ((dayGan === '辛' || dayGan === '癸') && zhis.filter((z) => z === '丑').length >= 3) {
    const poZi = zhis.includes('子');
    const poGuan = ganAll.some((g) => (dayGan === '辛' ? '丙丁' : '戊己').includes(g));
    if (!poZi && !poGuan) {
      out.push({
        verse: '杂格遥合丑多会巳',
        verdict: `${dayGan}日丑多则会巳（本同一局），遥取巳中${dayGan === '辛' ? '丙' : '戊'}官，亦合禄之意；若命有子字则丑与子合而不遥，${dayGan === '辛' ? '有丙丁' : '有戊己'}则官煞已透无待于遥另有取用，非此格。`,
        quote: '有遥合成格者，巳与丑会，本同一局，丑多则会巳而辛丑处官，亦合禄之意也',
      });
      out.push({
        verse: '杂格徐注金水偏旺顺取',
        verdict: '徐乐吾注：此俗所谓丑遥巳格，土金成局，气势偏于土金，宜土金水运，木火逆其旺势为不宜（与时上无气之木火字同论）。',
        quote: '此俗所谓丑遥巳格。土金成局，生于十二月，时上寅木无气，不能为用。势象偏于土金，宜土金水运，木火逆其旺势为不宜',
      });
      return out;
    }
  }
  // B2919 Z8 刑合格（L360）：癸日甲寅时寅刑巳得财官——破格=庚干或申支现（木被冲克不能刑）或戊己透（现透官煞无待于刑）
  if (dayGan === '癸' && pillars[3].gan === '甲' && pillars[3].zhi === '寅') {
    const poChong = ganAll.includes('庚') || zhis.includes('申');
    const poGuanSha = ganAll.some((g) => '戊己'.includes(g));
    if (!poChong && !poGuanSha) {
      out.push({
        verse: '杂格刑合忌填实金乡',
        verdict: '癸日甲寅时，寅刑巳而得财官，格与合禄相似但合禄喜以合之、刑合硬以致之；命有庚申则木被冲克不能刑，有戊己则现透官煞无待于刑，非此格。行运忌填实（巳字运），不利金乡，余则吉。',
        quote: '有刑合成格者，癸日甲寅时，寅刑巳而得财官，格与合禄相似，但合禄则喜以合之，而刑合则硬以致之也。运忌填实，不利金乡，余则吉矣',
      });
      out.push({
        verse: '杂格徐注刑合实为从儿',
        verdict: '徐乐吾注：《喜忌篇》以寅刑出巳中戊土为格，其实乃从儿格也，气势偏于木，行运最喜木火；从格忌见比劫，而从儿有食伤引化不忌比劫，此为不同之点；官煞大忌，印运亦忌。',
        quote: '以寅刑出巳中戊土为格，其实乃从儿格也。气势偏于木，行运最喜木火。从格忌见比劫，而从儿有食伤引化，不忌比劫，此为不同之点。官煞大忌，印运亦忌',
      });
      return out;
    }
  }
  // Z3 倒冲格（L355）：某支重复≥3 + 干头无财官透 + 冲支地支不现（填实则非格）
  const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const chongCounts = new Map<string, number>();
  for (const z of zhis) chongCounts.set(z, (chongCounts.get(z) ?? 0) + 1);
  for (const [z, n] of chongCounts) {
    if (n >= 3 && guan.length === 0 && sha.length === 0 && !zhis.includes(LIU_CHONG[z])) {
      out.push({
        verse: '杂格倒冲忌填实',
        verdict: `四柱${z}字重复（${n}支）而对冲${LIU_CHONG[z]}中财官，支中字多方冲得动；行运忌填实（${LIU_CHONG[z]}字运冲中财官现则破格），余俱可行。`,
        quote: '有倒冲成格者，以四柱列财官而对面以冲之，要支中字多，方冲得动。运忌填实，余俱可行',
      });
      out.push({
        verse: '杂格徐注倒冲两神成象',
        verdict: '徐乐吾注：两神成象气势偏旺为从旺格，最宜泄旺神之运顺其势；忌见克旺神之运（如以一杯水救车薪之火，立见其灾）——所谓倒冲最忌填实即此意也。',
        quote: '两神成象，而气势偏于火土，为从旺格。最宜金运，泄土之气……若见水运，如以一杯水救车薪之火。立见其灾。所谓倒冲最忌填实，即此意也',
      });
      return out;
    }
  }
  // Z4 朝阳格（L356）：辛日戊子/戊辰时（戊去朝丙，丙戊同禄于巳）+干头无木火
  const hasMuHuo = ganAll.some((g) => '甲乙丙丁'.includes(g));
  if (dayGan === '辛' && (pillars[3].gan === '戊' && (pillars[3].zhi === '子' || pillars[3].zhi === '辰')) && !hasMuHuo) {
    out.push({
      verse: '杂格朝阳喜土金水',
      verdict: '辛日戊子/戊辰时，戊去朝丙（丙戊同禄于巳）以引汲得官，干头无木火方成其格；行运喜土金水，木运平平，火则忌（有火则无待于朝）。',
      quote: '有朝阳成格者，戊去朝丙，辛日得官，以丙戊同禄于巳，即以引汲之意。要干头无木火，方成其格。运喜土金水，木运平平，火则忌矣',
    });
    out.push({
      verse: '杂格徐注金水偏旺顺取',
      verdict: '徐乐吾注：此金水伤官原无官星，气势偏于金水，以顺其性。行土金水运为美，火运为忌；带水之木尚可行，而带火之木则不宜见。',
      quote: '此金水伤官，原无官星，气势偏于金水，以顺其性。行土金水运为美，火运为忌。带水之木尚可行，而带火之木则不宜见',
    });
    return out;
  }
  // Z5 合禄格（L357）：戊日庚申时（庚合乙得其偶）或癸日庚申时（申合巳得其朋）+命无官星透
  if (pillars[3].gan === '庚' && pillars[3].zhi === '申' && (dayGan === '戊' || dayGan === '癸') && guan.length === 0) {
    out.push({
      verse: '杂格合禄忌填实官煞',
      verdict: `${dayGan}日庚申时借合得官（${dayGan === '戊' ? '庚合乙因其主而得其偶' : '申合巳因其主而得其朋'}），命无官星方成格；行运忌填实（乙/巳字现），不利官煞，不宜火克金使庚受制而不能合，余则吉。`,
      quote: '有合禄成格者，命无官星，借干支以合之。运亦忌填实，不利官煞，理会不宜以火克金，使彼受制而不能合，余则吉矣',
    });
    // B2923 X7：赵丞相型（癸日庚申时+月令藏七杀+年干透七杀+时干透印）——徐注驳：月令偏官格正局清，取巳中戊土官星岂非官煞混杂（双注并存：沈氏正文合禄口径维持+徐注驳注如实并列）
    const yueShaX = (ZHI_CANG_GAN[pillars[1].zhi] ?? []).some((g) => getTenGod(dayGan, g as string) === '七杀');
    const nianShaX = pos.some((p) => p.idx === 0 && p.god === '七杀');
    const shiYinX = pos.some((p) => p.idx === 3 && (p.god === '正印' || p.god === '偏印'));
    if (dayGan === '癸' && yueShaX && nianShaX && shiYinX) {
      out.push({
        verse: '杂格徐注驳合禄俗名',
        verdict: '徐乐吾注：俗名之为合禄格（申合巳中戊土为官星），然月令偏官年上透出，时上庚印化煞为用，格正局清有何不美？若取巳中戊土官星，岂非官煞混杂耶？——正格既有取用，不另取杂格（与上合禄正文注并存，两说并列）。',
        quote: '月令偏官，年上透出，时上庚印化煞为用（见论偏官篇），格正局清，有何不美？若取巳中戊土官星，岂非官煞混杂耶？',
      });
    }
    return out;
  }
  // Z2 从化格（L354）：日主与月/时干邻位五合+支全化神方局+月令藏化神（化出之物得时乘令）
  const WU_HE_HUA: Record<string, [string, string]> = { 甲: ['己', '土'], 己: ['甲', '土'], 乙: ['庚', '金'], 庚: ['乙', '金'], 丙: ['辛', '水'], 辛: ['丙', '水'], 丁: ['壬', '木'], 壬: ['丁', '木'], 戊: ['癸', '火'], 癸: ['戊', '火'] };
  const FANG_JU: Record<string, string[][]> = {
    木: [['亥', '卯', '未'], ['寅', '卯', '辰']], 火: [['寅', '午', '戌'], ['巳', '午', '未']],
    土: [['辰', '戌', '丑', '未']], 金: [['巳', '酉', '丑'], ['申', '酉', '戌']], 水: [['申', '子', '辰'], ['亥', '子', '丑']],
  };
  const zhiCangHas = (z: string, wx: string) => (ZHI_CANG_GAN[z] ?? []).some((g) => GAN_WX[g as string] === wx);
  const hua = WU_HE_HUA[dayGan];
  if (hua && (pillars[1].gan === hua[0] || pillars[3].gan === hua[0])) {
    const ju = FANG_JU[hua[1]];
    const zhiSet = new Set(zhis);
    const juQuan = ju.some((g) => g.every((z) => zhiSet.has(z)));
    if (juQuan && zhiCangHas(pillars[1].zhi, hua[1])) {
      out.push({
        verse: '杂格从化喜化神印绶',
        verdict: `${dayGan}${hua[0]}相合化${hua[1]}，化出之物得时乘令四支局全，方为大贵；行运喜所化之物（${hua[1]}）与所化之印绶，财伤亦可，不利官煞。`,
        quote: '有从化取格者，要化出之物，得时乘令，四支局全。运喜所化之物，与所化之印绶，财伤亦可，不利官煞',
      });
      out.push({
        verse: '杂格徐注化气喜旺地忌还原',
        verdict: `徐乐吾注：化${hua[1]}格气势偏于${hua[1]}，化神喜行旺地，最宜${hua[1] === '木' ? '东方寅卯辰比劫乡' : '所化之物比劫之乡'}，而忌官煞；日主还原之地（${dayGan}之印乡）亦忌。`,
        quote: '化神喜行旺地，最宜东方寅卯辰比劫乡，而忌官煞，日主还原之地亦忌',
      });
      return out;
    }
  }
  // Z1 五行一方秀气（L353）：日主五行支全方局（曲直/炎上/稼穑/从革/润下）
  // B2919 总纲守卫（L352）：「如有官煞，则自有官煞为用，列外格矣」——干头透官煞不取 Z1（Z2 从化/Z6 弃命从格官煞为格神本身，不在守卫列）
  const zhiSetAll = new Set(zhis);
  const juDay = FANG_JU[dayWx];
  if (juDay && juDay.some((g) => g.every((z) => zhiSetAll.has(z))) && guan.length === 0 && sha.length === 0) {
    out.push({
      verse: '杂格一方秀气喜印比',
      verdict: `日主${dayWx}而支全方局，一派${dayWx === '木' ? '劫财' : '比劫'}以五行各得其全体所以成格，喜印露而体纯；行运喜印绶比劫之乡，财食亦吉，官煞则忌。`,
      quote: '有取五行一方秀气者，本是一派劫财，以五行各得其全体，所以成格，喜印露而体纯。运亦喜印绶比劫之乡，财食亦吉，官煞则忌矣',
    });
    // X1 徐注：方局格气势偏旺宜本气食伤运（L370 曲直宜水木火官煞最忌财运不宜；L381 炎上最宜土运泄火之气）
    out.push({
      verse: '杂格徐注方局气势偏旺取运',
      verdict: `徐乐吾注：此格气势偏旺于${dayWx}，宜行${dayWx === '木' ? '水木火，官煞运最忌，财运亦不宜' : dayWx === '火' ? '土运泄火之气' : dayWx === '土' ? '金运泄土之气' : dayWx === '金' ? '水运泄金之气' : '木运泄水之气'}（顺其旺势以食伤泄秀为美）。`,
      quote: dayWx === '木' ? '甲乙日主，支全亥卯未或寅卯辰，乃曲直仁寿格也。气势偏旺于木，宜行水木火运，官煞运最忌，财运亦不宜' : '气势偏于火土，为从旺格。最宜金运，泄土之气',
    });
    return out;
  }
  // X8 子遥巳徐注（L418）：月令偏财用财损印，戌藏丁火生起财星遇运透清为美；庚辛申酉官煞生印为忌；午冲子丑刑戌均忌
  if (dayGan === '甲' && zhis.filter((z) => z === '子').length >= 2) {
    const yueCaiX = (ZHI_CANG_GAN[pillars[1].zhi] ?? []).some((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g as string)));
    if (yueCaiX) {
      out.push({
        verse: '杂格徐注子遥巳实为财格',
        verdict: '徐乐吾注：《喜忌篇》以子遥合巳为格，其实月令偏财，用财损印，何必另取格局？戌藏丁火生起财星，遇运透清为美；庚辛申酉官煞生印为忌；午冲子、丑刑戌均为忌也。',
        quote: '以子遥合巳为格，其实月令偏财，用财损印，何必另取格局？戌藏丁火，生起财星，遇运透清为美，庚辛申酉官煞生印为忌，午冲子、丑刑戌均为忌也',
      });
      return out;
    }
  }
  return out;
}

/**
 * B2909 子平真诠·财格贵局+取运（L241-249 八局六运）：
 * C1 财旺生官（L241 身强不透伤官不混七煞，葛参政例）→运喜身旺印绶不利七煞伤官（L249）/
 * C2 财用食生（L242 身强不露官略带比劫，杨待郎例；透官身弱格坏）→财食重身轻喜助身/轻身重仍行财食煞运不忌（L250）/
 * C3 财格佩印（L243 孤财不贵佩印帮身，曾参政例；财印相并；乙己两不相能小富）→运喜官乡身弱最喜印旺（L251）/
 * C4 财用食印（L244 食印两不相碍或去食护官，吴榜眼/平江伯例）→财轻喜财食身轻喜比印官运有碍煞反不忌（L252）/
 * C5 财用伤官（L245 财不旺比强露一位伤官化劫，汪学士例；财旺无劫透伤反不利）→财运亨煞运不利官印未见其美（L253）/
 * C6 财带七煞（L246 合煞存财毛状元/制煞生财李御史）→不论合煞制煞运喜食伤身旺之方（L254）/
 * C7 财用煞印（L247 党煞忌印化之冬土亦贵，赵侍郎例；印独财煞并透不贵不富）→印旺最宜逢财必忌伤食任意（L255）。
 * 暗官/弃财就煞（L248-249 变格）域小众诚实登记 defer（壬午/癸巳暗官+丙辰例弃财就煞须全局研判）。
 * 格锚=月令藏干正财/偏财（原书贵局例多数财藏支不透——寅中甲/子中癸，财透干不设门）；C7 赵侍郎例月令亥藏印非财（原书此例历来争议）→ 煞印域免格锚诚实登记。
 * 域链（结构特异→通用）：C7 煞印→C6 带煞→C5 伤官→C2 食生→C4 食印→C3 佩印→C1 生官。
 * 诚实登记：①身强/身轻/财重=透干频次近似②C2/C4 食印交叠（印财全透时 C4 先判）③合煞存财判据=煞干与劫干五合（毛状元乙庚）④去食护官（平江伯）无语证结构保守并入 C4 食印不相碍判⑤财印不相能反例=财干印干相邻位直克（乙己卯寅例）判小富降级注。
 */
export function assessZhenquanCaiGeQuyun(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  if (!GAN_WX[dayGan]) return out;
  const pos = [
    { idx: 0, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  // 格锚：月令藏干含正财/偏财（贵局判据以局结构为主——原书例多数财藏支不透如寅中甲/子中癸）；C7 煞印域免格锚（赵侍郎例月令亥藏印）
  const yueCai = (ZHI_CANG_GAN[pillars[1].zhi] ?? []).some((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g as string)));
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  // C7 煞印域免格锚（赵侍郎例月令亥藏印）——先行判后统一格锚拦截
  const preSha = pos.filter((p) => p.god === '七杀');
  const preYin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const isShaYin = preSha.length > 0 && preYin.length > 0 && cai.length === 0;
  if (!yueCai && !isShaYin) return out;
  const guan = pos.filter((p) => p.god === '正官');
  const sha = pos.filter((p) => p.god === '七杀');
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const shi = pos.filter((p) => p.god === '食神');
  const shang = pos.filter((p) => p.god === '伤官');
  const bi = pos.filter((p) => p.god === '比肩' || p.god === '劫财');
  const WU_HE_LOCAL: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
  const ganOf = (p: { idx: number }) => pillars[p.idx].gan;
  const caiOrYue = cai.length > 0 || yueCai;

  // C7 财用煞印（L247+L255）：煞+印透+不露财以杂其印（原文「又不露财以杂其印所以贵也」，财煞并透印独→不贵不富）
  if (sha.length > 0 && yin.length > 0 && cai.length === 0) {
    out.push({
      verse: '财格煞印印旺最宜',
      verdict: '财格用煞印者党煞为忌，印以化之格成富局（冬土逢之亦贵）；行运印旺最宜，逢财必忌（财生煞坏印），伤食之方亦任意矣。',
      quote: '有财用煞印者，党煞为忌，印以化之，格成富局，若冬土逢之亦贵格',
    });
    return out;
  }
  // C6 财带七煞（L246+L254）：合煞存财（煞干与劫/比干五合）或制煞生财（食透制煞）
  if (sha.length > 0 && caiOrYue) {
    const heSha = sha.some((s) => bi.some((b) => WU_HE_LOCAL[ganOf(s)] === ganOf(b)));
    const zhiSha = shi.length > 0;
    if (heSha || zhiSha) {
      out.push({
        verse: heSha ? '财格合煞存财喜食伤' : '财格制煞生财喜食伤',
        verdict: heSha
          ? '财带七煞而劫合煞存财（毛状元乙庚合例），贵格也；行运不论合煞制煞，喜食伤身旺之方。'
          : '财带七煞而食神制煞生财（李御史例），贵格也；行运不论合煞制煞，喜食伤身旺之方。',
        quote: '有财带七煞者，或合煞存财，或制煞生财，皆贵格也',
      });
      return out;
    }
  }
  // C5 财用伤官（L245+L253）：财不旺而比强（比劫≥财）+露一位伤官化劫生财
  if (shang.length === 1 && bi.length >= 1 && bi.length >= cai.length) {
    out.push({
      verse: '财格伤官化劫财运亨',
      verdict: '财不甚旺而比劫强，略露一位伤官以化劫生财（汪学士壬化辛劫例）；财旺无劫而透伤反为不利。行运财运则亨，煞运不利，运行官印未见其美。',
      quote: '有财用伤官者，财不甚旺而比强，略露一位伤官以化之',
    });
    return out;
  }
  // C2 财用食生（L242+L250）：食透+无官透+略带比劫（≤1）——透官身弱格坏
  if (shi.length > 0 && guan.length === 0 && sha.length === 0 && bi.length <= 1 && yin.length === 0) {
    out.push({
      verse: '财格食生轻重分运',
      verdict: `财用食生者身强而不露官，略带一位比劫益觉有情（杨待郎例），透官身弱则格坏矣；${cai.length + shi.length >= 3 ? '财食重而身轻，则喜助身' : '财食轻而身重，则仍行财食'}，煞运不忌，官印反晦矣。`,
      quote: '有财用食生者，身强而不露官，略带一位比劫，益觉有情',
    });
    return out;
  }
  // C4 财用食印（L244+L252）：食+印透两不相碍（不相邻互克）
  if (shi.length > 0 && yin.length > 0) {
    const shiIdx = ganOf(shi[0] as { idx: number });
    const yinIdx = ganOf(yin[0] as { idx: number });
    const xiangAi = Math.abs(shi[0].idx - yin[0].idx) > 1; // 隔位不相碍（吴榜眼庚丙隔两戊例）
    out.push({
      verse: '财格食印相碍分运',
      verdict: xiangAi
        ? '有用食而兼用印者，食与印两不相碍（庚与丙隔两戊不相克），皆贵格也；行运财轻则喜财食，身轻则喜比印，官运有碍，煞反不忌也。'
        : '食印相邻相克（平江伯虽食印相克而欲存官去食护官——非此局则减福）；行运财轻则喜财食，身轻则喜比印，官运有碍，煞反不忌。',
      quote: '有用食而兼用印者，食与印两不相碍，或有暗官而去食护官，皆贵格也',
    });
    return out;
  }
  // C3 财格佩印（L243+L251）：印透+财在（透干或月令藏）+无煞食伤（孤财不贵佩印帮身）
  if (yin.length > 0 && caiOrYue && sha.length === 0 && shi.length === 0 && shang.length === 0) {
    // 财印不相能反例：财干与印干相邻位直克（乙未己卯庚寅辛巳例 乙己邻克）→小富降级注
    const caiGans = cai.map(ganOf);
    const yinGans = yin.map(ganOf);
    const xiangNeng = cai.some((c) => yin.some((y) => Math.abs(c.idx - y.idx) === 1));
    out.push({
      verse: xiangNeng ? '财格佩印相能小富' : '财格佩印喜官乡',
      verdict: xiangNeng
        ? '财格佩印而财印两不相能（乙与己邻克即有好处），小富而已；行运仍喜官乡，身弱逢之最喜印旺。'
        : '孤财不贵，佩印帮身即印取贵（曾参政例），财印宜相并；行运喜官乡（官生印），身弱逢之，最喜印旺。',
      quote: '有财格佩印者，盖孤财不贵，佩印帮身，即印取贵',
    });
    return out;
  }
  // C1 财旺生官（L241+L249）：官透+无伤官+无七煞（兜底域）
  if (guan.length > 0 && shang.length === 0 && sha.length === 0 && caiOrYue) {
    out.push({
      verse: '财格生官喜身旺印',
      verdict: '财旺生官者身强而不透伤官不混七煞，贵格也（葛参政例——露不忌盖露以防劫，生官则劫退，譬如府库钱粮有官守护）；行运喜身旺印绶，不利七煞伤官。',
      quote: '有财旺生官者，身强而不透伤官，不混七煞，贵格也',
    });
    return out;
  }
  return out;
}

/**
 * B2911 子平真诠·印格贵局+取运（L257-273）：
 * Y1 印透官（L257 官星清纯即以为用，张参政例）→取运：官露印重财运反吉伤食最利（L267）/
 * Y2 带伤食而贵（L258 壬为戊制不伤官朱尚书/己为乙制己不碍官临淮侯）→运喜官旺印绶之乡伤食为害逢煞不忌（L268）/
 * Y3 印用伤食（L259 身强印旺泄身秀气李状元例；印浅身轻寒贫）→财运反吉伤食亦利官运反见灾煞运反为福（L269）/
 * Y4 用偏官（L260 藉其生印；身轻印重茅状元/身重印轻马参政；身印并重非孤则贫）→印用七煞运喜伤食身旺之方一见财乡其凶立至（L270）/
 * Y5 用煞兼带伤食（L261 用煞有制生身有泄）→运喜身旺印绶之方伤食亦美逢官遇财皆不吉（L271）/
 * Y6 印多用财（L262 印重身强透财抑太过权而用之只要根深；印重财轻兼露伤食就富不贵）→印绶遇财运喜劫地官印亦亨财乡则忌（L272）/
 * Y7 兼透官煞（L265 合煞留官辛亥庚子甲辰乙亥/官煞有制壬子癸卯丙子己亥）→官煞竞透运喜食神伤官印旺身旺行之亦利（L273）。
 * 化印为劫弃就财官（L266 赵知府）/劫存煞印（L266 庚戌例）变格域 defer 诚实登记（「此格毕竟难看宜细详之」原书自注难判）。
 * 格锚=月令藏干正印/偏印。域链（结构特异→通用）：Y7 官煞竞透→Y5 煞+伤食→Y4 七煞单独→Y2 官+伤食→Y6 财→Y3 伤食→Y1 官兜底。
 * 诚实登记：①身强身轻/印轻印重=透干+藏支频次近似②Y7 合煞留官=煞干与劫干五合（辛亥例乙庚合）③Y2 制伤食干=印干邻位克伤食干④Y4 身印并重判不出（频次近似不设门，并入 Y4 双分支注）。
 */
export function assessZhenquanYinGeQuyun(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  if (!GAN_WX[dayGan]) return out;
  const pos = [
    { idx: 0, gan: pillars[0].gan, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, gan: pillars[1].gan, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, gan: pillars[3].gan, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  // 格锚：月令藏干含正印/偏印
  const yueYin = (ZHI_CANG_GAN[pillars[1].zhi] ?? []).some((g) => ['正印', '偏印'].includes(getTenGod(dayGan, g as string)));
  if (!yueYin) return out;
  const guan = pos.filter((p) => p.god === '正官');
  const sha = pos.filter((p) => p.god === '七杀');
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  const shi = pos.filter((p) => p.god === '食神');
  const shang = pos.filter((p) => p.god === '伤官');
  const bi = pos.filter((p) => p.god === '比肩' || p.god === '劫财');
  const shangShi = [...shang, ...shi];
  const WU_HE_LOCAL: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };

  // Y7 印而兼透官煞（L265+L273）：官煞竞透——合煞留官（煞干五合劫干）或官煞有制（伤食透）
  if (guan.length > 0 && sha.length > 0) {
    const heSha = sha.some((s) => bi.some((b) => WU_HE_LOCAL[s.gan] === b.gan));
    const youZhi = shangShi.length > 0;
    if (heSha || youZhi) {
      out.push({
        verse: '印格官煞竞透喜食伤',
        verdict: heSha
          ? '印而兼透官煞，合煞留官（辛亥庚子甲辰乙亥例——乙庚合煞留官），皆为贵格；行运喜食神伤官，印旺身旺，行之亦利。'
          : '印而兼透官煞，官煞有制（壬子癸卯丙子己亥例），皆为贵格；行运喜食神伤官，印旺身旺，行之亦利。',
        quote: '又有印而兼透官煞者，或合煞，或有制，皆为贵格',
      });
      return out;
    }
  }
  // Y5 用煞兼带伤食（L261+L271）：煞+伤食透（有制生身有泄）
  if (sha.length > 0 && shangShi.length > 0) {
    out.push({
      verse: '印格用煞带伤食喜身旺印',
      verdict: '有用煞而兼带伤食者，则用煞而有制，生身而有泄，不论身旺印重，皆为贵格；行运喜身旺印绶之方，伤食亦美，逢官遇财，皆不吉也。',
      quote: '有用煞而兼带伤食者，则用煞而有制，生身而有泄，不论身旺印重，皆为贵格',
    });
    return out;
  }
  // Y4 用偏官（L260+L270）：煞透+无伤食——身轻印重/身重印轻（身印并重非孤则贫注记）
  if (sha.length > 0) {
    const yinCount = yin.length + (ZHI_CANG_GAN[pillars[1].zhi] ?? []).filter((g) => ['正印', '偏印'].includes(getTenGod(dayGan, g as string))).length;
    const biCount = bi.length;
    out.push({
      verse: '印格用煞喜伤食忌财乡',
      verdict: `有用偏官者，偏官本非美物，藉其生印，不得已而用之（${biCount > yinCount ? '身重印轻马参政例' : '身轻印重茅状元例'}）；行运喜伤食，身旺之方亦为美地，一见财乡，其凶立至${biCount > 1 && yinCount > 1 ? '。身印并重而用七煞，非孤则贫矣' : ''}。`,
      quote: '有用偏官者，偏官本非美物，藉其生印，不得已而用之',
    });
    return out;
  }
  // Y2 带伤食而贵（L258+L268）：官透+伤食透——印干邻位克伤食干（壬为戊制/己为乙制）
  if (guan.length > 0 && shangShi.length > 0) {
    out.push({
      verse: '印格官带伤食制护官',
      verdict: '带伤食而贵者，伤食为印所制不碍官星（朱尚书壬为戊制/临淮侯己为乙制例）；行运喜官旺印绶之乡，伤食为害，逢煞不忌矣。',
      quote: '然亦有带伤食而贵者',
    });
    return out;
  }
  // Y6 印多用财（L262-263+L272）：财透+印多（印透≥1 且印频次≥财——印重身强透财抑太过）
  if (cai.length > 0) {
    const yinCount = yin.length;
    out.push({
      verse: '印格用财喜劫地忌财乡',
      verdict: `印多而用财者，印重身强，透财以抑太过，权而用之，只要根深，无防财破${shangShi.length > 0 ? '；印重财轻兼露伤食，财与食相生，即可就富，亦不贵矣' : ''}；行运喜劫地，官印亦亨，财乡则忌。`,
      quote: '有印多而用财者，印重身强，透财以抑太过，权而用之',
    });
    return out;
  }
  // Y3 印用伤食（L259+L269）：伤食透+无官煞财（身强印旺泄身秀气李状元例）
  if (shangShi.length > 0) {
    out.push({
      verse: '印格用伤食泄秀',
      verdict: '有印而用伤食者，身强印旺，恐其太过，泄身以为秀气（李状元例），若印浅身轻而用层层伤食，则寒贫之局矣；行运财运反吉，伤食亦利，若行官运反见其灾，煞运则反能为福矣。',
      quote: '有印而用伤食者，身强印旺，恐其太过，泄身以为秀气',
    });
    return out;
  }
  // Y1 印透官（L257+L267）兜底：官透清纯
  if (guan.length > 0) {
    out.push({
      verse: '印格用官财运反吉',
      verdict: '有印而透官者，正官不独取其生印，而即可以为用，与用煞者不同，故身旺印强不愁太过，只要官星清纯（张参政例）；行运官露印重，财运反吉，伤食之方亦为最利。',
      quote: '有印而透官者，正官不独取其生印，而即可以为用',
    });
    return out;
  }
  return out;
}

/**
 * B2913 子平真诠·阳刃格（L323-331）：
 * R1 兜底（L323 刃宜伏制官煞皆宜财印相随尤为贵显）+取运并入 verdict：
 *    用官运喜助官官根深印比反美（L329）/用煞煞不旺运喜助煞煞太重运喜身旺印绶伤食（L330）/官煞并出运喜制伏身旺亦利财地官乡反凶（L331）
 * R2 官透制刃（L324 透刃不虑——丞相己酉丙子壬寅丙午例官透有力旺财生之）/煞露根浅（L325 辛酉甲午丙申壬辰透煞根浅财印助之亦丞相）
 *    语义分域：官透=官制刃格/煞露=煞制刃格——透刃无成域（煞贪合忘克）defer（丁壬合判据需干合+煞官并透特判，锚不可达诚实登记）
 * R3 制刃带伤食而贵（L326 印护穆同知/裁损贾平章/留煞丙戌例）——印护=印干合伤干或印透/煞太重食制=裁损/官煞竞出合官留煞=取清
 * R4 丙午月化刃为印（L327 戊生午月透丙会火局化刃为印官煞透去刃存印格愈清；财煞并透犯去印存煞忌富贵两空）——判据=戊日午月透丙支会火局
 * R5 阳刃用财（L328 格所不喜；财根深用伤食转刃生财可就富；不然刃财相搏不成局）
 * 域链（结构特异→通用）：R4 化刃为印→R3 伤食制护→R2 官/煞制刃→R5 用财→R1 兜底（B2913 探针复验修正：R5 原排在 R2 前致丞相例财透抢判——官煞制刃为主格，用财域仅在官煞皆无时论）。
 * 格锚=月令藏干含刃位支神（丙午/戊午月=刃自居/壬子月/庚酉月/甲卯月）或四柱任支为阳刃（从宽——原书阳刃格不以月令限定，如丞相例壬子月子=刃）。
 * 诚实登记：①透刃无成域 defer（煞官并透贪合特判）②根深根浅=藏支频次近似③戊生午月支会火局=午+寅戌半会近似（全三合寅午戌任二）。
 */
export function assessZhenquanYangRenGe(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  const YANG_REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
  if (!(dayGan in YANG_REN)) return out;
  const renZhi = YANG_REN[dayGan];
  const zhis = pillars.map((p) => p.zhi);
  if (!zhis.includes(renZhi)) return out;
  const pos = [
    { idx: 0, gan: pillars[0].gan, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, gan: pillars[1].gan, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, gan: pillars[3].gan, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  const guan = pos.filter((p) => p.god === '正官');
  const sha = pos.filter((p) => p.god === '七杀');
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  const shi = pos.filter((p) => p.god === '食神');
  const shang = pos.filter((p) => p.god === '伤官');
  const bi = pos.filter((p) => p.god === '比肩' || p.god === '劫财');
  const shangShi = [...shang, ...shi];
  const WU_HE_LOCAL: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
  // 官煞藏支（穆同知例官藏午寅不透干——原书「官煞藏而不露其贵也小」也算用官煞）
  const cangGans = zhis.flatMap((z) => ZHI_CANG_GAN[z] ?? []);
  const guanShaCang = cangGans.some((g) => ['正官', '七杀'].includes(getTenGod(dayGan, g as string)));

  // R4 化刃为印（L327）：戊生午月透丙支会火局（午+寅/戌 任一）
  if (dayGan === '戊' && pillars[1].zhi === '午' && pos.some((p) => p.gan === '丙') && zhis.some((z, i) => i !== 1 && (z === '寅' || z === '戌'))) {
    const caiShaTou = cai.length > 0 && sha.length > 0;
    out.push({
      verse: caiShaTou ? '阳刃化刃为印犯去印存煞' : '阳刃化刃为印格愈清',
      verdict: caiShaTou
        ? '戊生午月干透丙火支会火局，则化刃为印，或官或煞透则去刃存印其格愈清；倘或财煞并透露，则犯去印存煞之忌，不作生煞制煞之例，富贵两空矣。'
        : '戊生午月干透丙火支会火局，则化刃为印，或官或煞，透则去刃存印其格愈清。',
      quote: '若戊生午月，干透丙火，支会火局，则化刃为印',
    });
    return out;
  }
  // R3 官煞制刃带伤食而贵（L326）：印护（穆同知例——伤官透+偏印透合伤干戊癸合，官藏支亦可）/裁损（煞重食制贾平章）/留煞（官煞竞出合官留煞丙戌例）
  // 印护门=印干五合伤干（戊癸合）；裁损门=煞≥2透+食透；留煞门=官煞并透+食/伤透；官煞藏支亦可成印护域
  if ((guan.length > 0 || sha.length > 0 || guanShaCang) && shangShi.length > 0) {
    const heShang = shang.some((s) => yin.some((y) => WU_HE_LOCAL[s.gan] === y.gan));
    if (heShang || (sha.length >= 2 && shi.length > 0) || (guan.length > 0 && sha.length > 0)) {
      out.push({
        verse: '阳刃制刃带伤食印护',
        verdict: '官煞制刃带伤食而贵者，或是印护（穆同知例——癸水伤寅午之官而戊以合之），或是煞太重而裁损之（贾平章例——食以制之），官煞轻而取清之；况阳刃之格利于留煞，所谓取清也。',
        quote: '然亦有官煞制刃带伤食而贵者',
      });
      return out;
    }
    // 裁损域：煞两透而食制
    if (sha.length >= 2 && shi.length > 0) {
      out.push({
        verse: '阳刃煞重裁损食制',
        verdict: '煞太重而裁损之（贾平章例——甲寅庚午戊申甲寅煞两透而根太重，食以制之），所谓裁损也；阳刃之格利于留煞，取清为贵。',
        quote: '或是煞太重而裁损之',
      });
      return out;
    }
  }
  // R2 官透制刃 / 煞露制刃（L318-319）——官煞制刃为主格，先于用财域（B2913 探针复验修正）
  if (guan.length > 0) {
    const genDeep = (ZHI_CANG_GAN[pillars[0].zhi] ?? []).some((g) => g === guan[0].gan) ||
      (ZHI_CANG_GAN[pillars[3].zhi] ?? []).some((g) => g === guan[0].gan);
    out.push({
      verse: '阳刃用官喜助官',
      verdict: `阳刃用官，透刃不虑，盖官能制刃透而不为害（丞相己酉丙子壬寅丙午例——官透有力旺财生之）；官煞露而根深其贵也大，露而根浅其贵也小${genDeep ? '（本局官星根深，贵大）' : '（本局官星根浅，贵小）'}；行运喜助官，命中官星根深则印绶比劫之方反为美境。`,
      quote: '阳刃用官，透刃不虑',
    });
    return out;
  }
  if (sha.length > 0) {
    out.push({
      verse: '阳刃用煞喜身旺印绶',
      verdict: `阳刃露煞，透刃无成——刃能合煞则有何功（辛酉甲午丙申壬辰例透煞根浅财印助之亦丞相）；行运用煞，煞不甚旺则运喜助煞，煞若太重则运喜身旺印绶伤食。`,
      quote: '阳刃露煞，透刃无成',
    });
    return out;
  }
  // R2c 官煞藏支不透（L319 官煞藏而不露其贵也小）——无伤食时入
  if (guanShaCang) {
    out.push({
      verse: '阳刃官煞藏支贵小',
      verdict: '官煞藏而不露，或露而根浅，其贵也小（官煞制刃主格在位，惟不透干）；行运喜助官煞露头或身旺印绶之方。',
      quote: '官煞藏而不露，或露而根浅，其贵也小',
    });
    return out;
  }
  // R5 阳刃用财（L328）：官煞透藏皆无时财透——伤食透=转刃生财可就富；无伤食=刃财相搏不成局
  if (cai.length > 0) {
    if (shangShi.length > 0) {
      out.push({
        verse: '阳刃用财伤食转生',
        verdict: '阳刃用财，格所不喜，然财根深而用伤食，以转刃生财，虽不比建禄月劫可以取贵，亦可就富。',
        quote: '然财根深而用伤食，以转刃生财',
      });
    } else {
      out.push({
        verse: '阳刃财搏不成局',
        verdict: '阳刃用财，格所不喜；不然，则刃与财相搏，不成局矣（伤食转生方可救）。',
        quote: '不然，则刃与财相搏，不成局矣',
      });
    }
    return out;
  }
  // R1 兜底：刃伏无制（官煞皆无——刃宜伏制而本局无制，待运）
  out.push({
    verse: '阳刃宜伏制待运',
    verdict: '阳刃者，劫我正财之神，乃正财之七煞也；刃宜伏制，官煞皆宜，财印相随尤为贵显（本局官煞未透，待运引动）；行运官煞并出则运喜制伏身旺亦利，财地官乡反凶。',
    quote: '刃宜伏制，官煞皆宜，财印相随，尤为贵显',
  });
  return out;
}

/**
 * B2915 子平真诠·伤官格 L305-322（正文七局+取运五句）
 * 域链（结构特异→通用，全早退）：
 *  S8 冬金化伤为财（L314 郑丞相——辛日亥月丑/辰会金局化伤为财极秀极贵）→
 *  S7 用官（L313 金水独宜财印为辅不可伤官并透：丞相戊申甲子庚午丁丑藏癸露丁戊甲为辅官又得禄）→
 *  S6 官煞并透干头取清（L316）→
 *  S5 用煞印（L312 伤多身弱赖煞生印帮身制伤：蔡贵妃/夏阁老——只要无财便为贵格）→
 *  S4 兼用财印（L311 干头两清不相碍：都统制财重带印/丞相印重带财——隔位不相碍调停中和）→
 *  S3 佩印（L310 印能制伤反要伤官旺身稍弱：孛罗平章夏木逢润）→
 *  S2 化伤为财/财伤有情（L308-309 罗状元亥未会局化木生财/秦龙图己庚同根月令）→
 *  S1 用财兜底（L307 伤官生财转凶为吉只要身强有根：史春芳）。
 * 取运 L317-322 并入 verdict。
 * 诚实登记 defer：①夏木见水/冬金见火秀之尤秀气候量强弱不可执（L306 原书自注微之又微）②偏正叠出反不秀量化线（L310 自注）。
 */
export function assessZhenquanShangGuanGe(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  const YANG: Array<string> = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  if (!YANG.includes(dayGan)) return out;
  const pos = [
    { idx: 0, gan: pillars[0].gan, zhi: pillars[0].zhi, god: getTenGod(dayGan, pillars[0].gan) },
    { idx: 1, gan: pillars[1].gan, zhi: pillars[1].zhi, god: getTenGod(dayGan, pillars[1].gan) },
    { idx: 3, gan: pillars[3].gan, zhi: pillars[3].zhi, god: getTenGod(dayGan, pillars[3].gan) },
  ];
  const zhis = pillars.map((p) => p.zhi);
  const guan = pos.filter((p) => p.god === '正官');
  const sha = pos.filter((p) => p.god === '七杀');
  const yin = pos.filter((p) => p.god === '正印' || p.god === '偏印');
  const cai = pos.filter((p) => p.god === '正财' || p.god === '偏财');
  const shi = pos.filter((p) => p.god === '食神');
  const shang = pos.filter((p) => p.god === '伤官');
  // 伤官格锚：月令（pillars[1].zhi）藏干含伤官，或伤官透干（原书伤官格以月令伤官为正，透干亦可成格）
  const yueCang = ZHI_CANG_GAN[pillars[1].zhi] ?? [];
  const yueShang = yueCang.some((g) => getTenGod(dayGan, g as string) === '伤官');
  if (!yueShang && shang.length === 0) return out;

  const QUYUN = '取运：伤官用财财旺身轻则利印比，身强财浅则喜财运伤官亦宜；佩印运官煞为宜印运亦吉伤食不碍财地则凶；兼用财印者财多带印运喜助印，印多带财运喜助财；用煞印者印运最利伤食亦亨杂官非吉逢财即危；带煞喜印忌财，伤重煞轻运喜印而财亦吉，七煞根重运喜伤食印绶身旺亦吉逢财为凶；用官运喜财印不利食伤。';

  // S8 冬金化伤为财（L314）：辛日亥月（伤官月令），他柱己/丑/辰（湿土生金会局）+官透化伤为财
  if (dayGan === '辛' && pillars[1].zhi === '亥' && guan.length > 0 && zhis.some((z, i) => i !== 1 && ['丑', '辰', '未'].includes(z))) {
    out.push({
      verse: '伤官冬金化伤为财极秀极贵',
      verdict: `若冬金用官，而又化伤为财，则尤为极秀极贵（郑丞相丙申己亥辛未己亥例——己土偏印化伤生官，亥未拱财）；${QUYUN}`,
      quote: '若冬金用官，而又化伤为财，则尤为极秀极贵',
    });
    return out;
  }
  // S7 用官（L313）：官透+财印为辅+伤官不并透（金水日主独宜，原书「他格不用，金水独宜」——本域放宽为有财印辅即判，注记金水尤佳）
  if (guan.length > 0 && cai.length > 0 && yin.length > 0 && shang.length === 0) {
    const jinShui = ['庚', '辛', '壬', '癸'].includes(dayGan);
    out.push({
      verse: jinShui ? '伤官用官金水财印为辅' : '伤官用官财印为辅',
      verdict: `有伤官用官者，他格不用，金水独宜，然要财印为辅，不可伤官并透（丞相戊申甲子庚午丁丑例——藏癸露丁戊甲为辅官又得禄）；孤官无辅或官伤并透则发福不大；${QUYUN}`,
      quote: '有伤官用官者，他格不用，金水独宜',
    });
    return out;
  }
  // S6 官煞并透（L316）：干头取清（合官留煞/合煞留官——五合相邻或食伤制）金水得之亦清
  if (guan.length > 0 && sha.length > 0 && (shang.length > 0 || yueShang)) {
    out.push({
      verse: '伤官官煞并透干头取清',
      verdict: '至于伤官而官煞并透，只要干头取清，金水得之亦清，不然则空结构而已。',
      quote: '至于伤官而官煞并透，只要干头取清',
    });
    return out;
  }
  // S5 用煞印（L312）：煞透+印透+伤官（月令或透）——只要无财便为贵格（夏阁老）；有财降格注记（蔡贵妃煞印两透）
  const heSha = sha.length >= 2 && pos.some((p) => p.god === '劫财' && ['丁', '壬'].includes(p.gan) && sha.some((sh) => ['丁', '壬'].includes(sh.gan)));
  if ((sha.length > 0 && yin.length > 0) || heSha) {
    const wuCai = cai.length === 0;
    out.push({
      verse: wuCai ? '伤官用煞印无财贵格' : '伤官用煞印带财降格',
      verdict: `有伤官用煞印者，伤多身弱，赖煞生印以帮身而制伤（蔡贵妃己未丙子庚子丙子例——煞印两透；夏阁老壬寅丁未丙寅例——煞因伤而有制两得其宜）；只要无财，便为贵格${wuCai ? '' : '（本局有财，破格注记）'}；${QUYUN}`,
      quote: '有伤官用煞印者，伤多身弱，赖煞生印以帮身而制伤',
    });
    return out;
  }
  // S2a 化伤为财（L308 罗状元例）：月令伤官+财透+印透+亥卯未会局——化伤为财时财已转性，先于兼用财印域
  const muJu = (zhis.includes('亥') && zhis.includes('未')) || (zhis.includes('卯') && zhis.includes('未') && zhis.includes('亥'));
  const huaShang = (shang.length > 0 || yueShang) && cai.length > 0 && yin.length > 0 && muJu;
  if (huaShang) {
    out.push({
      verse: '伤官化伤为财大为秀气',
      verdict: '至于化伤为财，大为秀气（罗状元甲子乙亥辛未戊子例——干头之甲通根于亥又会未成局化水为木化之生财尤为有情，安得不为殿元）；' + QUYUN,
      quote: '至于化伤为财，大为秀气',
    });
    return out;
  }
  // S4 兼用财印（L311）：财印并透而隔位不相碍（干头两清）——财重带印（都统制）或印重带财（丞相）
  if (cai.length > 0 && yin.length > 0) {
    const adjacent = cai.some((c) => yin.some((y) => Math.abs(c.idx - y.idx) === 1));
    const twoQing = !adjacent;
    if (twoQing) {
      out.push({
        verse: '伤官兼用财印干头两清',
        verdict: '有伤官兼用财印者，财印相克本不并用，只要干头两清而不相碍（都统制丁酉己酉戊子壬子例——财太重带印丁壬隔以戊己两不碍且金水多得火融和；丞相壬戌己酉戊午丁巳例——印太重隔戊己丁壬不相碍），调停中和遂为贵格；反是则财印不并用而不秀矣。',
        quote: '只要干头两清而不相碍',
      });
      return out;
    }
  }
  // S3 佩印（L310）：印透+伤官旺（月令伤官）——印能制伤反要伤官旺身稍弱
  if (yin.length > 0 && yueShang) {
    out.push({
      verse: '伤官佩印制伤为贵',
      verdict: '有伤官佩印者，印能制伤，所以为贵，反要伤官旺，身稍弱，始为秀气（孛罗平章壬申丙午甲午壬申例——伤官旺印根深身又弱夏木逢润其秀百倍一品之贵）；然印旺极深不必多见，偏正叠出反为不秀，伤轻身重而印绶多见贫穷之格。',
      quote: '有伤官佩印者，印能制伤，所以为贵',
    });
    return out;
  }
  // S2 化伤为财/财伤有情（L308-309）：伤官透干+财透=财伤有情（秦龙图 己庚并透）；伤官仅月令藏+财透落 S1 用财（史春芳）
  if (cai.length > 0 && shang.length > 0) {
    const huaJu = zhis.filter((z) => ['亥', '未', '卯'].includes(z)).length >= 2 && dayGan === '辛';
    out.push({
      verse: huaJu ? '伤官化伤为财大为秀气' : '伤官财伤有情秀气',
      verdict: huaJu
        ? '至于化伤为财，大为秀气（罗状元甲子乙亥辛未戊子例——干头之甲通根于亥又会未成局化水为木化之生财尤为有情，安得不为殿元）；' + QUYUN
        : '至于财伤有情，与化伤为财者其秀气不相上下（秦龙图己卯丁丑丙寅庚寅例——己与庚同根月令是也）；' + QUYUN,
      quote: huaJu ? '至于化伤为财，大为秀气' : '至于财伤有情，与化伤为财者',
    });
    return out;
  }
  // S1 用财兜底（L307）：伤官生财转凶为吉只要身强有根（史春芳例）
  out.push({
    verse: '伤官用财转凶为吉',
    verdict: '故有伤官用财者，盖伤不利于民所以为凶，伤官生财则以伤官为生官之具转凶为吉故最利；只要身强而有根便为贵格（史春芳壬午己酉戊午庚申例）；' + QUYUN,
    quote: '伤官生财，则以伤官为生官之具，转凶为吉',
  });
  return out;
}

const MK_QUYUN = '杂气墓库逢运：透干清用者运助清用之神，冲墓须辨土启水累（L156-159 口径）';

/**
 * B2928 子平真诠·论墓库刑冲之说（L150-160，十七章）——杂气四墓刑冲注记域
 *
 * 语证（1-indexed 行号，python 逐行核定 docs/gj/txt/ziping_zhenquan.txt）：
 * - L150 四墓者杂气也…透干会取其清者用之（定义+取清）
 * - L155 无情而终有情（食制煞/克劫二美格）
 * - L156 辰戌丑未最喜刑冲财官入库不冲不发——俗书盛称然子平无是说（核心驳论）
 * - L157 财官属土冲则库启…干既透即不冲而亦得；财官为水冲则反累（己生辰月壬财戌冲劫动/丁生辰月壬官戌冲伤官）
 * - L158 出库为投库之谬（丁生辰月壬官透干求戌冲土不顾官伤）+身坐库根非身主入库
 * - L159 逢冲而发者：四墓土自为冲乃冲动之冲非冲克之冲（癸生辰月透戊官戌冲不破格）
 * - L160 四墓不忌刑冲，刑冲未必成格（总结句）
 *
 * 判据口径（防 B2844 重复实现：grep 全库无四墓冲库注记域，geju_dayun_interaction 为大运层不同域）：
 * M1 月令四墓+透干会支清用（L150-151 正面）
 * M2 月令四墓+月/时支冲墓（L156-159 驳论三支）：
 *    - 财官属土（戊己为财官）冲则库启宜；透干则不冲而亦得
 *    - 财官为水（壬癸为财官）冲则反累忌（辰戌冲土动劫/伤官起）
 *    - 土为官星（月令藏己透或官星属土）冲不破格（冲动非冲克）
 * M3 干透库物误求冲（L158 出库为投库之谬）：库物已透干而局带冲墓支=谬注记
 * M4 身坐库根谬（L158 后半）：日支四墓而身强判「身坐库根」非「身主入库」
 * 诚实登记 defer：L152-154 有情无情精微辨析（透干会支组合情态学，量判域过宽）不装；
 * L159 「四库喜冲不为不足」与 L160 总结并行口径（原书自含张力）按 L160 总结句为准。
 */
export function assessZhenquanMuKuXingChong(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const dayGan = pillars[2].gan;
  const dayWx = GAN_WX[dayGan];
  if (!dayWx) return out;
  const MU_KU = ['辰', '戌', '丑', '未'];
  const LIU_CHONG: Record<string, string> = { 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
  const monthZhi = pillars[1].zhi;
  const isMuYue = MU_KU.includes(monthZhi);
  // 月令藏干主气十神（杂气取用基准）
  const monthCangs = ZHI_CANG_GAN[monthZhi] || [];
  const monthZhu = monthCangs[0];
  const yueZhuGod = monthZhu ? getTenGod(dayGan, monthZhu) : '';
  // 全局透干集合（年月时干，日干除外）
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  // 财官十神判定：透干中财/官杀
  const caiGans = touGans.filter((g) => ['偏财', '正财'].includes(getTenGod(dayGan, g)));
  const guanGans = touGans.filter((g) => ['七杀', '正官'].includes(getTenGod(dayGan, g)));
  const GAN_WX_T: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const wxOfCai = caiGans.map((g) => GAN_WX_T[g]);
  const wxOfGuan = guanGans.map((g) => GAN_WX_T[g]);

  if (!isMuYue) {
    // L158 后半：月令本非四墓，别有用神，四柱带四墓求刑冲=谬
    const otherKu = pillars.map((p) => p.zhi).filter((z, i) => i !== 1 && MU_KU.includes(z));
    if (otherKu.length >= 2) {
      out.push({
        verse: '月令非四墓带库求冲之谬',
        verdict: '月令本非四墓，别有用神，年月日时中一带四墓便求刑冲；日临四库不以为身坐库根而以为身主入库求冲以解——种种谬论令人掩耳（四柱带' + otherKu.join('') + '，月令' + monthZhi + '用神自明，不因带库而求冲）；' + MK_QUYUN,
        quote: '月令本非四墓，别有用神，年月日时中一带四墓，便求刑冲',
      });
      return out;
    }
    return out;
  }

  // 月令四墓主域
  // M1 透干清用（L150-151）：财或官透=杂气透干取清
  if (caiGans.length > 0 || guanGans.length > 0) {
    const isTu = (wxOfCai.includes('土') || wxOfGuan.includes('土'));
    const isShui = (wxOfCai.includes('水') || wxOfGuan.includes('水'));
    // 月/时支冲墓？
    const chongPairs: Array<[string, string]> = [];
    for (const i of [0, 2, 3]) {
      const z = pillars[i].zhi;
      if (i === 1) continue;
      if (LIU_CHONG[monthZhi] === z) chongPairs.push([i === 0 ? '年' : i === 2 ? '日' : '时', z]);
    }
    const hasChong = chongPairs.length > 0;
    if (isTu) {
      // 官星属土+冲墓：L159 冲动非冲克不破格（癸生辰月透戊官戌冲例）；无冲则透干清用
      if (hasChong && guanGans.length > 0 && wxOfGuan.includes('土') && wxOfCai.length === 0) {
        out.push({
          verse: '四墓土官冲动非冲克',
          verdict: '官最忌冲，然四墓土自为冲，乃冲动之冲非冲克之冲（' + monthZhi + '月' + guanGans.join('') + '官星属土，与' + chongPairs.map((c) => c[1]).join('') + '相冲不见破格，既以土为官何害于事乎）；' + MK_QUYUN,
          quote: '四墓土自为冲，乃冲动之冲，非冲克之冲也',
        });
        return out;
      }
      // 财属土（或土财官并透）：冲则库启；干既透不冲而亦得（L157 前半）
      out.push({
        verse: hasChong ? '财官属土冲则库启' : '杂气财官透干取清',
        verdict: hasChong
          ? '财官属土，冲则库启（' + monthZhi + chongPairs.map((c) => c[1]).join('') + '冲，' + (caiGans.join('') || guanGans.join('')) + '土财官得冲而动）；然终以戊己干头为清用，干既透即不冲而亦得也；' + MK_QUYUN
          : '杂气透干会取其清者用之，杂而不杂也（' + monthZhi + '月' + (caiGans.join('') || guanGans.join('')) + '透，一透则一用）；' + MK_QUYUN,
        quote: hasChong ? '财官属土，冲则库启' : '透干会取其清者用之，杂而不杂也',
      });
      return out;
    }
    if (isShui && hasChong) {
      // 财官为水冲则反累（L157 后半）：戌冲辰则土动劫起/伤官
      out.push({
        verse: '财官为水冲则反累',
        verdict: '至于财官为水，冲则反累（' + (caiGans.join('') || guanGans.join('')) + '水' + (yueZhuGod.includes('官') ? '官' : '财') + '而' + monthZhi + chongPairs.map((c) => c[1]).join('') + '冲则土动，' + (yueZhuGod.includes('官') ? '伤官' : '劫动') + '岂能无害）；' + MK_QUYUN,
        quote: '至于财官为水，冲则反累',
      });
      return out;
    }
    if (guanGans.length > 0 && yueZhuGod.includes('官') && ['土'].includes(GAN_WX_T[guanGans[0]])) {
      // L159 土为官星冲动非冲克
      out.push({
        verse: '四墓土官冲动非冲克',
        verdict: '四墓土自为冲，乃冲动之冲非冲克之冲（' + monthZhi + '月' + guanGans.join('') + '官星属土，既以土为官何害于事乎）；' + MK_QUYUN,
        quote: '四墓土自为冲，乃冲动之冲，非冲克之冲也',
      });
      return out;
    }
    // 通用透干清用
    out.push({
      verse: '杂气透干清用',
      verdict: '四墓者杂气也，透干会取其清者用之，杂而不杂也（' + monthZhi + '月' + (caiGans.join('') || guanGans.join('')) + '透，一透则一用兼透则兼用）；' + MK_QUYUN,
      quote: '透干会取其清者用之，杂而不杂也',
    });
    return out;
  }

  // M3 出库为投库之谬（L158 前半）：库物透干+局带冲墓支=误求冲
  const chongZhi = pillars.map((p) => p.zhi).filter((z) => LIU_CHONG[monthZhi] === z);
  if (chongZhi.length > 0) {
    // 月令藏干中有透干者=库物已出
    const chuKu = monthCangs.filter((c) => touGans.includes(c));
    if (chuKu.length > 0) {
      out.push({
        verse: '出库为投库之谬',
        verdict: '今人不知此理，甚有以出库为投库（' + monthZhi + '月' + chuKu.join('') + '已干头透出，反求' + chongZhi.join('') + '以冲土，不顾' + (chuKu.some((c) => getTenGod(dayGan, c).includes('官')) ? '其官之伤' : '库物之累') + '）；' + MK_QUYUN,
        quote: '甚有以出库为投库',
      });
      return out;
    }
    // L159 逢冲而发：四墓相冲不破格总结
    out.push({
      verse: '四墓不忌刑冲',
      verdict: '四墓不忌刑冲，刑冲未必成格（' + monthZhi + chongZhi.join('') + '冲动之冲非冲克之冲，其理甚明人自不察耳）；' + MK_QUYUN,
      quote: '四墓不忌刑冲，刑冲未必成格',
    });
    return out;
  }

  // M4 无冲无透：杂气定义句兜底
  out.push({
    verse: '杂气藏而不杂',
    verdict: '四墓者杂气也，以其所藏者多用神不一故谓之杂气也（' + monthZhi + '藏' + monthCangs.join('') + '，透干会支取其清者用之）；' + MK_QUYUN,
    quote: '四墓者，杂气也，以其所藏者多，用神不一',
  });
  return out;
}

/**
 * B2933 子平真诠·论行运成格变格（二十六章，语证 L203-207）
 *   L203 总纲：命之格局成于八字，然配之以运亦有成格变格之要权，较之喜忌祸福尤重。
 *   L204 成格：本命用神成而未全，从而就之——丁生辰月透壬官运逢申子会官 / 乙生辰月申子会印局运逢壬癸透之。
 *   L205 变格：运引本命变质——丁生辰月透壬官运逢戌透辰中伤官 / 壬生戌月财旺生官运逢戊透戌中七煞 /
 *              壬生亥月建禄用官运逢卯未会亥化伤。
 *   L206 逢成格不喜：壬生午月运透己官本命有甲乙（官被食伤回克）。
 *   L207 逢变格不忌：丁生辰月透壬官逢戊而命有甲（甲制戊护官）/ 壬生亥月透己用官运逢卯未命有庚辛（庚辛制伤）。
 * 逐大运判定（dayunGanZhi）：成格域 C1-C2 / 变格域 B1-B3 / 豁免域 E1-E2；注记级（不评分）。
 * 诚实登记：成格/变格以「运支三合会局（会局五行=月令用神五行且原局已有其一）」与「运干透出月令藏干十神」
 * 两大机制近似承载；「从而就之」的强弱量判（会局成局度/透清纯度）defer。
 */

const CGBG_QUOTES = {
  zong: '命之格局，成于八字，然配之以运，亦有成格变格之要权。其成格变格，较之喜忌祸福尤重',
  cheng: '何为成格？本命用神，成而未全，从而就之者是也',
  bian: '何为变格？……透出辰中伤官……透出戌中七煞……又化建禄为伤。如此之类，皆变格也',
  chengNoXi: '然亦有逢成格而不喜者，何也？如壬生午月，运透己官，而本命有甲乙之类是也',
  bianNoJi: '又有逢变格而不忌者，何也？如丁生辰月，透壬用官，逢戊而命有甲……而命有庚辛之类是也',
} as const;

const CGBG_SANHE: Record<string, string[]> = { '金': ['巳', '酉', '丑'], '木': ['亥', '卯', '未'], '水': ['申', '子', '辰'], '火': ['寅', '午', '戌'] };

export function assessZhenquanChengGeBianGe(pillars: Array<{ gan: string; zhi: string }>, dayunGanZhi: string): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4 || !dayunGanZhi || dayunGanZhi.length < 2) return out;
  const dayGan = pillars[2].gan;
  const dayWx = GAN_WX[dayGan];
  if (!dayWx) return out;
  const monthZhi = pillars[1].zhi;
  const monthCangs = ZHI_CANG_GAN[monthZhi] || [];
  const monthZhu = monthCangs[0];
  if (!monthZhu) return out;
  // 实际用神判定（B2933 修正）：真诠杂气/月令取用「透干会支取其清」——优先取月令藏干中之透干者十神；
  // 均不透则取主气十神（藏而待用，C2 透清就之基）。
  const monthGods = monthCangs.map((c) => getTenGod(dayGan, c as string));
  const touGanSet = new Set([pillars[0].gan, pillars[1].gan, pillars[3].gan]);
  const touIdx = monthCangs.findIndex((c) => touGanSet.has(c));
  // 第三路（B2933 v5）：透干十神与月令藏干十神同类（官杀/印枭/财/食伤同组互为通根气类）——
  // 原文例1「丁生辰月，透壬为官」（壬非辰藏而官透通根辰中癸气），透干会支取其清之义。
  const CGBG_TONGZU: Record<string, string[]> = {
    '正官': ['七杀'], '七杀': ['正官'], '正印': ['偏印'], '偏印': ['正印'],
    '正财': ['偏财'], '偏财': ['正财'], '食神': ['伤官'], '伤官': ['食神'],
  };
  let yongGod: string | undefined = touIdx >= 0 ? monthGods[touIdx] : undefined;
  if (!yongGod) {
    const viaTou = [pillars[0].gan, pillars[1].gan, pillars[3].gan]
      .map((g) => getTenGod(dayGan, g))
      .find((gd) => gd && monthGods.some((mg) => mg && (mg === gd || (CGBG_TONGZU[mg] ?? []).includes(gd))));
    if (viaTou) yongGod = viaTou;
  }
  if (!yongGod) yongGod = getTenGod(dayGan, monthZhu);
  // 实际用神五行：透干者按其干五行；主气按主气干五行
  const yongZhu2 = touIdx >= 0 ? monthCangs[touIdx] : (yongGod === getTenGod(dayGan, monthZhu) ? monthZhu : (Object.keys(GAN_WX_T_CGBG).find((k) => getTenGod(dayGan, k) === yongGod) ?? monthZhu));
  const yongWx = GAN_WX_T_CGBG[yongZhu2] ?? '';
  const yunGan = dayunGanZhi[0];
  const yunZhi = dayunGanZhi[1];
  const yunGod = getTenGod(dayGan, yunGan);
  const zhis = pillars.map((p) => p.zhi);
  const gans = [pillars[0].gan, pillars[1].gan, pillars[3].gan]; // 年月时干
  const yongZhuGans = gans.filter((g) => getTenGod(dayGan, g) === yongGod); // 实际用神透干数（成而未全判定基）

  // ═══ C 域：成格（L204）——本命用神成而未全，运从而就之 ═══
  // C1 运支会局就之：运支与本命地支三合会成「月令用神五行」局，且本命已有会局一字（成而未全）
  if (yunZhi && yongWx && !['比肩', '劫财'].includes(yongGod ?? '')) { // 禄劫非用神义（B2903/B2916 承载），不判成格会局
    const set3 = CGBG_SANHE[yongWx] ?? [];
    if (set3.includes(yunZhi)) {
      const benMingIn = set3.filter((z) => zhis.includes(z) && z !== yunZhi).length; // 排除运支自身（运来会非本命已有）
      // 会局五行须与月令主气五行同（就月令用神）；本命已有一字=未全，运支补足其二
      if (benMingIn >= 1 && benMingIn <= 2) {
        out.push({
          verse: '运逢成格·会局就之',
          verdict: `${dayGan}生${monthZhi}月，月令${yongGod}（${monthZhu}）成而未全；${dayunGanZhi}运支${yunZhi}与本命${set3.filter((z) => zhis.includes(z)).join('、')}会${yongWx}局从而就之，此运成格（成格较喜忌祸福尤重）。`,
          quote: CGBG_QUOTES.cheng,
        });
      }
    }
  }
  // C2 运干透清就之：运干十神=月令用神十神且原局用神不透（藏而未全），运透清之
  if (yongGod && yunGod === yongGod && yongZhuGans.length === 0) {
    out.push({
      verse: '运逢成格·透清就之',
      verdict: `${dayGan}生${monthZhi}月，月令${yongGod}藏而不透（成而未全）；${dayunGanZhi}运干${yunGan}透出${yongGod}，静而待用者正得其用，此运成格。`,
      quote: '支中喜忌，固与干有别矣，而运逢透清，则静而待用者，正得其用',
    });
  }

  // C2' 会局透清就之（L204 例2）：本命地支已含三合局二字（成而未全之局已成），运干五行=局五行透出
  //（原文：乙生辰月，或申或子会印成局，而运逢壬癸以透之——印局之干透清，格局从而全之）
  if (yunGan && !['比肩', '劫财'].includes(yongGod ?? '')) { // 禄劫格会食伤透食伤=禄劫取运域（B2903/B2916），不判成格
    const yunWx = GAN_WX_T_CGBG[yunGan] ?? '';
    for (const [wx, set3] of Object.entries(CGBG_SANHE)) {
      const benIn = set3.filter((z) => zhis.includes(z) && z !== yunZhi).length; // 排除运支自身
      if (wx === yunWx && benIn >= 2) {
        out.push({
          verse: '运逢成格·会局透清',
          verdict: `${dayGan}生${monthZhi}月，本命${set3.filter((z) => zhis.includes(z)).join('、')}已会${wx}局；${dayunGanZhi}运干${yunGan}（${yunWx}）透之以清其局，格成而全，此运成格。`,
          quote: CGBG_QUOTES.cheng,
        });
        break;
      }
    }
  }

  // ═══ B 域：变格（L205）——运引本命变质 ═══
  // B1 运支冲变：运支冲月令（如丁生辰月透壬官运逢戌，冲辰透出伤官）
  const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  if (LIU_CHONG[yunZhi] === monthZhi) {
    const chongCangs = (ZHI_CANG_GAN[monthZhi] ?? []).slice(1); // 被冲引出之余气
    const bianGods = chongCangs.map((c) => getTenGod(dayGan, c as string)).filter(Boolean);
    out.push({
      verse: '运逢变格·冲动月令',
      verdict: `${dayGan}生${monthZhi}月，月令${yongGod}；${dayunGanZhi}运支${yunZhi}冲动月令，${monthZhi}中${chongCangs.join('') || '余气'}被引出（${bianGods.join('、') || '余气用事'}），本命之格因此生变，此运变格。`,
      quote: CGBG_QUOTES.bian,
    });
  }
  // B2 运干透出月令余气变质：运干十神为月令余气藏干同类，且与实际用神构成变质关系
  //（伤食克官杀 / 财坏印 / 枭夺食 / 比劫分财——克泄坏用方向才论变；同气助用不论）
  const CGBG_HUAI: Record<string, string[]> = {
    '正官': ['伤官', '食神'], '七杀': ['伤官', '食神'],
    '正印': ['正财', '偏财'], '偏印': ['正财', '偏财'],
    '食神': ['偏印'], '伤官': ['正印'],
    '正财': ['比肩', '劫财'], '偏财': ['比肩', '劫财'],
  };
  const yuCangs = monthCangs.slice(1);
  const yuGods = yuCangs.map((c) => getTenGod(dayGan, c as string));
  const huaiDirs = CGBG_HUAI[yongGod] ?? [];
  if (yunGod && yunGod !== yongGod && yuGods.includes(yunGod) && huaiDirs.includes(yunGod)) {
    out.push({
      verse: '运逢变格·透出余气',
      verdict: `${dayGan}生${monthZhi}月，本以${yongGod}为用；${dayunGanZhi}运干${yunGan}透出${monthZhi}中${yuCangs[yuGods.indexOf(yunGod)] ?? ''}之${yunGod}，用神旁移，此运变格。`,
      quote: CGBG_QUOTES.bian,
    });
  }
  // B3 运支会局变质：运支引三合会成「非月令用神五行」之局且本命已有其一（如壬生亥月建禄用官运逢卯未会亥化伤——会木局化官为伤）
  if (yunZhi) {
    for (const [wx, set3] of Object.entries(CGBG_SANHE)) {
      if (wx === yongWx) continue; // 会成用神局=C1 成格域
      if (set3.includes(yunZhi) && wx !== dayWx) { // 会成比劫局（局五行=日主五行）不判变质（建禄化伤义=会出食伤局等异类局）
        const benMingIn = set3.filter((z) => zhis.includes(z) && z !== yunZhi).length; // 排除运支自身
        if (benMingIn === 1) { // 本命仅一字（未半会），运支引入第二字成新局=变质引动；本命已半会（>=2）者属 C2' 透清成格路径，不判变质
          out.push({
            verse: '运逢变格·会局变质',
            verdict: `${dayGan}生${monthZhi}月，本以${yongGod}为用；${dayunGanZhi}运支${yunZhi}与本命${set3.filter((z) => zhis.includes(z)).join('、')}会${wx}局，本命之格随之而化，此运变格。`,
            quote: CGBG_QUOTES.bian,
          });
          break;
        }
      }
    }
  }

  // ═══ E 域：豁免（L206-207）——成格不喜/变格不忌 ═══
  // E1 逢成格不喜：运透官而本命有食伤回克（壬生午月运透己官本命有甲乙例——食伤制官之运透官不喜）
  if (yunGod === '正官' || yunGod === '七杀') {
    const shiShangIn = gans.some((g) => ['食神', '伤官'].includes(getTenGod(dayGan, g)));
    if (shiShangIn) {
      out.push({
        verse: '成格而不喜',
        verdict: `${dayunGanZhi}运干${yunGan}透${yunGod}似成官杀之格，然本命干头有食伤回制，官贵之情为食伤所夺，此运虽成格而不喜。`,
        quote: CGBG_QUOTES.chengNoXi,
      });
    }
  }
  // E2 逢变格不忌：运干透制神护用（丁生辰月透壬官逢戊而命有甲——甲制戊护官）/ 运支会伤局而命有印制伤（壬生亥月命有庚辛例——庚辛制伤护官）
  if (yunGod === '偏印' || yunGod === '正印' || yunGod === '食神' || yunGod === '伤官') {
    const huShen = gans.find((g) => {
      const gd = getTenGod(dayGan, g);
      // 印能制食伤（护官/护食），财能制印（护食）
      if (['食神', '伤官'].includes(yunGod) && ['正印', '偏印'].includes(gd ?? '')) return true;
      if (['正印', '偏印'].includes(yunGod) && ['正财', '偏财'].includes(gd ?? '')) return true;
      return false;
    });
    if (huShen) {
      out.push({
        verse: '变格而不忌',
        verdict: `${dayunGanZhi}运干${yunGan}透出${yunGod}似引本命变格，然本命有${huShen}（${getTenGod(dayGan, huShen)}）制之，变而不忌，此运可解。`,
        quote: CGBG_QUOTES.bianNoJi,
      });
    }
  }

  return out;
}

// 五行辅助表（B2933 局部，避免与既有常量冲突）
const GAN_WX_T_CGBG_KEY = (zhu: string) => zhu;
const GAN_WX_T_CGBG: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

// ═══════════════════════════════════════════════════════════════
// B2936：《子平真诠·论用神格局高低》因败得成双例（L132 总纲+L134 双例）
//   语证（1-indexed）：
//   L132 「八字之中，变化不一，遂分成败；而成败之中，又变化不测，遂有因成得败，因败得成之奇」
//   L134 「官印逢伤，格之败也，然辛生戊月，年丙时壬，壬不能越戊克丙，而反能泄身为秀，是因败得成矣。
//         煞刃逢食，格之败也，然庚生酉月，年丙月丁，时上逢壬，则食神合官留煞，而官煞不杂，煞刃局清，是因败得成矣」
//   （L133 前段因成得败两例：化伤为财党煞/印用七煞带财——D1/D2 同构于 B220 败因层，不出重复注）
//   裁决要点（原文语义）：
//   ①例1 官印逢伤败→成：败=官格逢伤（辛金用丙官，壬伤透时）；救=壬不能越戊克丙——伤与官隔戊（伤官被
//     阻隔不能克官），且壬水转泄金身之秀（伤官泄秀）——败转为成。判据=伤官干与官干之间有干阻隔（邻位合/克
//     截断）且无财护官之嫌（原文「反能泄身为秀」=伤官为用）。
//   ②例2 煞刃逢食败→成：败=煞刃局以煞刃相战无制（庚日酉月刃，丙丁煞官并透）；救=时上壬食神合去丁官
//     （丁壬合）留丙煞——官煞不杂（合官留煞），煞有刃制（刃制煞），局清而成。判据=煞+刃同局+官煞并透+
//     食神五合去官留煞。
//   诚实登记：①「壬不能越戊克丙」的阻隔义以「伤官与官干不相邻+中有他干」近似（真诠未给通用阻隔规则）；
//   ②例2 刃=月令酉（辛劫=羊刃义，庚日酉为刃位）按原文；③因成得败域（D1 化伤为财党煞/D2 印煞忌财）
//   与 B220 baiFactors 层重叠，不出重复注 defer。
// ═══════════════════════════════════════════════════════════════

const CBDC_QUOTES = {
  zong: '八字之中，变化不一，遂分成败；而成败之中，又变化不测，遂有因成得败，因败得成之奇',
  guanYin: '官印逢伤，格之败也，然辛生戊月，年丙时壬，壬不能越戊克丙，而反能泄身为秀，是因败得成矣',
  shaRen: '煞刃逢食，格之败也，然庚生酉月，年丙月丁，时上逢壬，则食神合官留煞，而官煞不杂，煞刃局清，是因败得成矣',
};

export function assessZhenquanYinBaiDeCheng(pillars: Array<{ gan: string; zhi: string }>): ZhenquanXianhouNote[] {
  const out: ZhenquanXianhouNote[] = [];
  if (pillars.length < 4) return out;
  const [y, m, d, h] = pillars;
  const dayGan = d.gan;

  // ── 例1 官印逢伤·阻隔泄秀（辛生戊月，年丙时壬）──
  // 域前置：日主辛；月令主气戊=正印（辛日戊=正印）；官透（丙=正官）；伤透（壬=伤官）→ 官格逢伤=败；
  // 成：伤官壬与正官丙不相邻（隔位），且中隔之干非财（有阻隔），伤官反泄日主之秀。
  if (dayGan === '辛' && (ZHI_CANG_GAN[m.zhi] ?? [])[0] === '戊') {
    const gans = [y.gan, m.gan, h.gan];
    const godOf = (g: string) => getTenGod(dayGan, g);
    const guanGans = gans.filter((g) => godOf(g) === '正官');
    const shangGans = gans.filter((g) => godOf(g) === '伤官');
    if (guanGans.length > 0 && shangGans.length > 0) {
      // 阻隔判据：伤官干与官干在干序（年月时）上不相邻——中间有他干截断，壬不能越而克丙
      const idxOf = (targets: string[]) => gans.map((g, i) => (targets.includes(g) ? i : -1)).filter((i) => i >= 0);
      const guanIdx = idxOf(guanGans);
      const shangIdx = idxOf(shangGans);
      const separated = guanIdx.some((gi) => shangIdx.some((si) => Math.abs(gi - si) > 1));
      // 中隔干非财星（原文「反能泄身为秀」无财通关语，且财会生官党杀另论）
      const midGans = gans.filter((_, i) =>
        guanIdx.some((gi) => shangIdx.some((si) => i > Math.min(gi, si) && i < Math.max(gi, si))));
      const midNoCai = midGans.every((g) => !['正财', '偏财'].includes(godOf(g) ?? ''));
      if (separated && midNoCai) {
        out.push({
          verse: '因败得成·官印逢伤阻隔泄秀',
          verdict: `${dayGan}生${m.zhi}月，官星透干而伤官并透，官格逢伤本败；然伤官${shangGans[0]}不能越中隔之干而克官${guanGans[0]}，反泄日主之秀，败中有救，是因败得成。`,
          quote: CBDC_QUOTES.guanYin,
        });
      }
    }
  }

  // ── 例2 煞刃逢食·合官留煞（庚生酉月，年丙月丁，时上壬）──
  // 域前置：日主庚；月令酉（刃位/羊刃）；官煞并透（丙七杀/丁正官——丙在年丁在月或任意位）；食神透（壬）；
  // 成：食神五合去正官（丁壬合）留七杀，官煞不杂+刃制煞=局清。
  if (dayGan === '庚' && m.zhi === '酉') {
    const gans = [y.gan, m.gan, h.gan];
    const godOf = (g: string) => getTenGod(dayGan, g);
    const hasSha = gans.some((g) => godOf(g) === '七杀');
    const hasGuan = gans.some((g) => godOf(g) === '正官');
    const shiGan = gans.find((g) => godOf(g) === '食神');
    if (hasSha && hasGuan && shiGan) {
      // 食神五合正官（丁壬合：庚日壬食神，被合之官=丁）
      const guanHeByShi = gans.some((g) => godOf(g) === '正官' && WU_HE[shiGan] === g);
      if (guanHeByShi) {
        out.push({
          verse: '因败得成·煞刃逢食合官留煞',
          verdict: `${dayGan}生酉月刃旺，官煞并透本混杂败局；时上食神${shiGan}合去正官独留七杀，官煞不杂，刃旺制煞，煞刃局清，是因败得成。`,
          quote: CBDC_QUOTES.shaRen,
        });
      }
    }
  }

  return out;
}
