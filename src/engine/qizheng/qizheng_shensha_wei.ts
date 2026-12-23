// B1893 《张果星宗》神煞位补全引擎（B1881 登记 FN 缺口）
// 语料：zhangguo_xingzong.txt 11090~12420（天经地纬/天马地驿/职元/局主/卦气/斗标/注受/天乙/玉堂/文昌歌断）。
// 实装四线（本命盘可判）：
//  J1 天经地纬：年干五虎遁顺数至命宫得干支——干主五行=天经、支神五行=地纬（身命逢拱夹=经天纬地才能）；
//  J2 注受（阴注阳受）：月支→宫位表，身命逢之定富荣；
//  J3 天乙/玉堂贵人：年干→支表（昼贵/夜贵），命宫或其对照见之注记；
//  J4 文昌：年干→支表（天干生地支藏人元，辛独以戌），命宫见之入垣主大贵。
// 诚实登记（不实装）：天马地驿（官禄宫遁干+驿马二属星夹拱细则）、职元/局主（卦气顺行+干化禄表）、
// 卦气（昼日/夜月宫逆数）、斗标（戌时加月建顺数至生时——需生时干支联合模型，另涉限运域）。

import type { AstroChart } from '../types';

export interface ShenshaNote {
  rule: string;
  verdict: string;
  quote: string;
}

const GAN10 = '甲乙丙丁戊己庚辛壬癸'.split('');
const ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// 五虎遁起月干表（年干→寅月干）
export const WUHU_QI: Record<string, string> = {
  甲: '丙', 己: '丙', 乙: '戊', 庚: '戊', 丙: '庚',
  辛: '庚', 丁: '壬', 壬: '壬', 戊: '甲', 癸: '甲',
};

// 年干遁至某地支所得天干（自寅顺数）
export function dunGanOf(yearGan: string, zhi: string): string | null {
  const qi = WUHU_QI[yearGan];
  const zIdx = ZHI12.indexOf(zhi);
  if (zIdx < 2) return null; // 遁自寅起
  const off = zIdx - 2;
  return GAN10[(GAN10.indexOf(qi) + off) % 10];
}

const GAN_WUXING: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
// 支神五行（语料明文：寅卯木/巳午火/申酉金/亥子水/辰戌丑未土——「切不可以寅亥二宫属木论」）
export const ZHI_WUXING: Record<string, string> = {
  寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金',
  亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土',
};

// 注受月支→宫位表（歌诀：正七子垣逢，二六三五亥戌同，八与腊月丑上立，九寅子月在寅宫，四酉十卯为截法）
// 语义：正月(寅月)子、七月(申月)子；二月卯→亥、六月未→戌?? 按歌诀结构：正=子 七=子；
// 二=亥 三=亥(?)——「二六三五亥戌同」=二/三月亥、五/六月戌；「八与腊月丑上立」=八月与十二月丑；
// 「九寅子月在寅宫」=九月寅、十一月子月在寅；「四酉十卯为截法」=四月酉、十月卯。
export const ZHUSHOU_MAP: Record<string, string> = {
  寅: '子', 申: '子',   // 正、七
  卯: '亥', 辰: '亥',   // 二、三
  午: '戌', 未: '戌',   // 五、六
  酉: '丑', 丑: '丑',   // 八、腊（十二月丑=丑月? 腊月=丑月，八月酉月→丑）
  戌: '寅', 子: '寅',   // 九、十一月
  巳: '酉', 亥: '卯',   // 四、十
};

// 天乙贵人（昼贵）：甲戊庚牛羊→甲未戊庚丑；乙申己子丙酉辛寅丁亥壬卯癸巳
export const TIANYI_MAP: Record<string, string> = {
  甲: '未', 戊: '丑', 庚: '丑', 乙: '申', 己: '子',
  丙: '酉', 辛: '寅', 丁: '亥', 壬: '卯', 癸: '巳',
};
// 玉堂贵人（夜贵）：甲丑戊庚未丁酉丙亥乙子巳申壬己卯癸辛午
export const YUTANG_MAP: Record<string, string> = {
  甲: '丑', 戊: '未', 庚: '未', 丁: '酉', 丙: '亥',
  乙: '子', 巳: '申', 壬: '卯', 己: '卯', 癸: '卯', 辛: '午',
};
// 文昌：甲乙巳午丙戊申丁巳庚亥辛戌壬寅癸卯
export const WENCHANG_MAP: Record<string, string> = {
  甲: '巳', 乙: '午', 丙: '申', 戊: '申', 丁: '巳',
  庚: '亥', 辛: '戌', 壬: '寅', 癸: '卯',
};

// 干禄表（甲禄寅/乙卯/丙戊巳/丁己午/庚申/辛酉/壬亥/癸子）——天马取遁干之禄
export const GAN_LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
// 支马表（寅午戌马在申/申子辰在寅/巳酉丑在亥/亥卯未在巳）——地驿取官禄支之马
export const ZHI_MA: Record<string, string> = {
  寅: '申', 午: '申', 戌: '申',
  申: '寅', 子: '寅', 辰: '寅',
  巳: '亥', 酉: '亥', 丑: '亥',
  亥: '巳', 卯: '巳', 未: '巳',
};

// 十干化曜表（果老：甲火乙孛丙木丁金戊土己月庚水辛气壬计癸罗）——局主取合干之化曜
export const GAN_HUAYAO: Record<string, string> = {
  甲: '火星', 乙: '月孛', 丙: '木星', 丁: '金星', 戊: '土星',
  己: '太阴', 庚: '水星', 辛: '紫气', 壬: '计都', 癸: '罗睺',
};
// 五合表（甲己/乙庚/丙辛/丁壬/戊癸）——局主取职元干所合之干
export const GAN_HE: Record<string, string> = {
  甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛',
  辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊',
};
// 卦气起干：阳年从亥起甲、阴年从申起乙（语料双例证：甲年「从亥上起甲」/乙年「从申上起乙」）
function guaqiStart(yearGan: string): { ganIdx: number; zhiIdx: number } {
  const yang = GAN10.indexOf(yearGan) % 2 === 0;
  return yang ? { ganIdx: 0, zhiIdx: 11 } : { ganIdx: 1, zhiIdx: 8 };
}

export function assessShenshaWei(chart: AstroChart): ShenshaNote[] {
  const notes: ShenshaNote[] = [];
  const bazi = chart.bazi as unknown as { year?: { gan?: string; zhi?: string }; month?: { zhi?: string }; hour?: { zhi?: string } } | undefined;
  const yearGan = bazi?.year?.gan;
  const yearZhi = bazi?.year?.zhi;
  const monthZhi = bazi?.month?.zhi;
  const hourZhi = bazi?.hour?.zhi;
  const mingGong = chart.mingGongName;
  const stars = Object.values(chart.stars);
  const byName = (n: string) => stars.find((s) => s.name === n);

  // J1 天经地纬
  if (yearGan && mingGong) {
    const jingGan = dunGanOf(yearGan, mingGong);
    if (jingGan) {
      const jingWx = GAN_WUXING[jingGan];
      const weiWx = ZHI_WUXING[mingGong] ?? '';
      notes.push({
        rule: '天经地纬',
        verdict: `${yearGan}年生人${mingGong}宫坐命，五虎遁得${jingGan}——天经属${jingWx}、地纬属${weiWx}（用星不用宫，身命逢拱夹则经天纬地有才能）`,
        quote: '星有天经地纬神，虎遁轮流至命程。地支支神名地纬，天干干主是天经',
      });
    }
  }

  // J2 注受
  if (monthZhi && ZHUSHOU_MAP[monthZhi]) {
    const gong = ZHUSHOU_MAP[monthZhi];
    const hitMing = mingGong === gong;
    const shenGong = chart.shenGongName;
    const hitShen = shenGong === gong && !hitMing;
    if (hitMing || hitShen) {
      notes.push({
        rule: '注受',
        verdict: `${monthZhi}月注受在${gong}，${hitMing ? '命宫' : '身宫'}逢之定富荣（亦曰阴注阳受）`,
        quote: '注受正七子垣逢，二六三五亥戌同。八与腊月丑上立…身命逢之定富荣',
      });
    }
  }

  // J3 天乙/玉堂贵人
  if (yearGan) {
    const ty = TIANYI_MAP[yearGan];
    const yt = YUTANG_MAP[yearGan];
    const ri = byName('太阳');
    const yue = byName('太阴');
    if (ty && ri && ri.palaceName === ty) {
      notes.push({
        rule: '天乙贵人',
        verdict: `${yearGan}干天乙（昼贵）在${ty}，太阳临之——贵人得地`,
        quote: '天乙贵人甲见未，戊庚在丑乙申位。己子丙酉辛居寅，丁亥壬兔巳逢癸',
      });
    }
    if (yt && yue && yue.palaceName === yt) {
      notes.push({
        rule: '玉堂贵人',
        verdict: `${yearGan}干玉堂（夜贵）在${yt}，太阴临之——玉堂得地`,
        quote: '玉堂贵人甲见丑，戊庚在未丁居酉。丙亥乙子巳逢申',
      });
    }
  }

  // J4 文昌
  if (yearGan && WENCHANG_MAP[yearGan]) {
    const wc = WENCHANG_MAP[yearGan];
    const wcStar = byName('文昌');
    const inMing = mingGong === wc;
    if (inMing || (wcStar && wcStar.palaceName === wc)) {
      notes.push({
        rule: '文昌入垣',
        verdict: `${yearGan}干文昌在${wc}${inMing ? '，命宫坐之' : ''}——入垣主大贵（天干生地支所藏人元${yearGan === '辛' ? '，独辛不以生而以戌' : ''}）`,
        quote: '甲乙巳午报君知，丙戊申宫丁巳鸡。庚猪辛犬壬逢虎，癸人见兔入云梯',
      });
    }
  }

  // J5 天马地驿（语料：以年干起五虎遁，顺数至官禄得何干支，取干之禄为天马、官支马为地驿）
  if (yearGan && mingGong) {
    const mingIdx = ZHI12.indexOf(mingGong);
    const guanLuZhi = ZHI12[(mingIdx + 3) % 12]; // 官禄宫=命宫顺数第四（语料例证：甲生寅上安命——官禄在巳得己巳；果老公禄序）
    const dunGan = dunGanOf(yearGan, guanLuZhi);
    if (dunGan && GAN_LU[dunGan] && ZHI_MA[guanLuZhi]) {
      const tianMa = GAN_LU[dunGan];
      const diYi = ZHI_MA[guanLuZhi];
      const hit = mingGong === tianMa || mingGong === diYi || chart.shenGongName === tianMa || chart.shenGongName === diYi;
      notes.push({
        rule: hit ? '天马地驿临身命' : '天马地驿',
        verdict: hit
          ? `${yearGan}年官禄宫${guanLuZhi}遁得${dunGan}${guanLuZhi}，天马在${tianMa}（${dunGan}禄居${tianMa}）、地驿在${diYi}（${guanLuZhi}属${guanLuZhi}局马在${diYi}），身命逢之` 
          : `${yearGan}年官禄宫${guanLuZhi}遁得${dunGan}${guanLuZhi}——天马在${tianMa}（${dunGan}禄居${tianMa}）、地驿在${diYi}（${guanLuZhi}局马在${diYi}）`,
        quote: '天马须将五虎遁，遁过命宫官禄论。论干得禄归何所，所属支神天马定。官禄类垣推地驿，只在巳亥寅申局',
      });
    }
  }

  // J6 斗标（语料：月建宫中起戌时，亥时便向次宫移，顺数至生时——宫=月建+(时支-戌)）
  if (monthZhi && hourZhi && ZHI12.includes(monthZhi) && ZHI12.includes(hourZhi)) {
    const douBiao = ZHI12[(ZHI12.indexOf(monthZhi) + ((ZHI12.indexOf(hourZhi) - ZHI12.indexOf('戌') + 24) % 12)) % 12];
    const hitMing = mingGong === douBiao;
    notes.push({
      rule: hitMing ? '斗标坐命' : '斗标',
      verdict: hitMing
        ? `${monthZhi}月${hourZhi}时生，戌加月建顺数，斗标在${douBiao}——斗柄坐命，命主身星宜居禄贵并生旺`
        : `${monthZhi}月${hourZhi}时生，戌加月建顺数，斗标在${douBiao}宫（命无斗标为人不尊重，命主身星忌临杀位怕逢空）`,
      quote: '月建宫中起戌时，亥时便向次宫移。顺行…斗标者北斗之柄也',
    });
  }

  // J7 职元（语料：以年干起卦气，顺数至命宫得何干，以此干化禄为是——例证甲年寅命得丁、即以丁火为职元）
  if (yearGan && mingGong && ZHI12.includes(mingGong)) {
    const st = guaqiStart(yearGan);
    const off = (ZHI12.indexOf(mingGong) - st.zhiIdx + 12) % 12;
    const zhiyuanGan = GAN10[(st.ganIdx + off) % 10];
    const zyWx = GAN_WUXING[zhiyuanGan];
    const hitMingZy = mingGong && stars.some((s) => s.name === GAN_HUAYAO[zhiyuanGan] && s.palaceName === mingGong);
    const hitShenZy = chart.shenGongName && stars.some((s) => s.name === GAN_HUAYAO[zhiyuanGan] && s.palaceName === chart.shenGongName);
    notes.push({
      rule: hitMingZy || hitShenZy ? '职元临身命' : '职元',
      verdict: hitMingZy || hitShenZy
        ? `${yearGan}年${mingGong}宫坐命，卦气起干顺数得${zhiyuanGan}——职元为${zhiyuanGan}${zyWx}，${GAN_HUAYAO[zhiyuanGan]}临${hitMingZy ? '命' : '身'}宫，居显职`
        : `${yearGan}年${mingGong}宫坐命，卦气起干顺数至命宫得${zhiyuanGan}——职元为${zhiyuanGan}${zyWx}（身命逢之居显职，凡人遇此干才能）`,
      quote: '卦气顺行至命程，干属化曜职元星。身命逢之居显职，凡人遇此干才能',
    });

    // J8 局主（语料：以职元干所合之干，以此干化禄为是——例证职元丁与壬合，取壬计为局主）
    const heGan = GAN_HE[zhiyuanGan];
    const juZhuXing = GAN_HUAYAO[heGan];
    const hitMingJz = stars.some((s) => s.name === juZhuXing && s.palaceName === mingGong);
    const hitShenJz = chart.shenGongName ? stars.some((s) => s.name === juZhuXing && s.palaceName === chart.shenGongName) : false;
    if (hitMingJz || hitShenJz) {
      notes.push({
        rule: '局主',
        verdict: `职元${zhiyuanGan}与${heGan}合，取${heGan}（${juZhuXing}）为局主——${juZhuXing}临${hitMingJz ? '命' : '身'}宫，命身值此无空破，士庶逢之众仰钦`,
        quote: '职元六合推干化，即是一局主之辰。命身值此无空破，士庶逢之众仰钦',
      });
    }
  }

  // J9 卦气/天禄卦气（语料：年干卦气逆回轮，昼生日止夜生月，论干得禄取宫神——
  // 例证甲年太阳酉→逆数得丙→丙戊禄在已→已上卦气；乙年太阴卯→逆数得庚→庚居申→申上卦气）
  if (yearGan && chart.isDaytime !== undefined) {
    const sun = byName('太阳');
    const moon = byName('太阴');
    const target = chart.isDaytime ? sun : moon;
    if (target && ZHI12.includes(target.palaceName)) {
      const st = guaqiStart(yearGan);
      const back = (st.zhiIdx - ZHI12.indexOf(target.palaceName) + 12) % 12; // 逆数步数
      const deGan = GAN10[(st.ganIdx + back) % 10];
      const guaGong = GAN_LU[deGan];
      if (guaGong) {
        const hitGua = mingGong === guaGong;
        notes.push({
          rule: hitGua ? '卦气坐命' : '卦气',
          verdict: `${yearGan}年${chart.isDaytime ? '昼生太阳' : '夜生太阴'}在${target.palaceName}，卦气起干逆数得${deGan}，${deGan}禄在${guaGong}——卦气在${guaGong}宫${hitGua ? '（坐命）' : ''}，又名天禄卦气${hitGua ? '，官贵食天禄' : ''}`,
          quote: '年干卦气逆回轮，日月住处定阳阴。昼生日止夜生月，论干得禄取宫神…官贵命无卦气，安能食天禄',
        });
      }
    }
  }

  return notes;
}
