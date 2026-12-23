// B3243 滴天髓阐微·寒暖燥湿章机判（寒甚暖有气/暖至寒有根/木火伤官要湿/金水伤官要燥）
// 语料：ditiansui_chanwei_clean.txt 卷二十九寒暖 @72509 起 + 卷三十燥湿 @74600 起（原文+原注+任氏曰+语例）。
// 与 comprehensive_report 调候分析（季节→通用调候）、B3238 干性论（单干体注记）角度不同并存：本章判「全盘党势+暖/寒根气」注记。
// 判据口径（语例回归校准）：寒极=水党（水干+水支+金干支助）≥3（两寒语例均=3）；暖极=火党（火干+火支+木干支助）≥3；伤官判=泄秀五行有气即可（语例水/火仅1）；
//   暖有气=火透干且支有火根（巳午本气或寅长生）；寒有根=水透干且支有水根（亥子本气或辰丑湿土蓄水）。
// B3244 追加：众寡章（去寡/成众二判）+震兑章任氏五理（攻/成/润/从/暖五判，语例回归校准）。
// 甄别不装：调候运评（运级）；「土湿宜燥/金燥宜湿」余段（判据面重叠且语例不足）；
//   震兑内外攻备阵法（「震在内兑在外」等位次论，依赖主喜识别超静态面）；隐显章（「暗用吉神/忌神明透」依赖岁运交互非原局静态）。

export interface HanNuanNote {
  key: string;
  verdict: string;
  quote: string;
  negative?: boolean;
}

const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX: Record<string, string> = {
  寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 子: '水', 亥: '水',
};
const SHENG: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const WOKEx: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };

export function assessDitiansuiHannuan(pillars: Array<{ gan: string; zhi: string }>): HanNuanNote[] {
  const notes: HanNuanNote[] = [];
  if (pillars.length < 4) return notes;
  const wx = GAN_WX[pillars[2].gan];
  if (!wx) return notes;

  const cnt: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const p of pillars) {
    cnt[GAN_WX[p.gan]] += 1;
    cnt[ZHI_WX[p.zhi]] += 1;
  }
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const partyOf = (w: string) => cnt[w] + cnt[SHENG[w]];

  // 寒极（水党强）四判之一：暖有气 → 得气之寒遇暖而发（语例 甲申丙子庚辰戊寅——寅中火根）
  if (partyOf('水') >= 3) {
    const huoGanTou = cnt['火'] >= 1 && (gans.includes('丙') || gans.includes('丁'));
    if (huoGanTou && (zhis.includes('巳') || zhis.includes('午') || zhis.includes('寅'))) {
      notes.push({
        key: '寒甚暖有气',
        verdict: '寒金冷水而暖有气（支得火根），得气之寒遇暖而发，绝处逢生一阳解冻',
        quote: '寒虽甚要暖有气',
      });
    } else if (huoGanTou) {
      notes.push({
        key: '寒甚暖无气',
        verdict: '寒甚而暖无根气（火透无根），反以无暖为美——宜顺金水之势，逢火激反主刑耗',
        quote: '寒虽甚要暖有气',
        negative: true,
      });
    }
  }
  // 暖极（火党强）四判之二：寒有根 → 暖虽至寒有根生成万物（语例 丁丑丙午丙午壬辰——丑辰湿土蓄水）
  if (partyOf('火') >= 3) {
    const shuiGanTou = cnt['水'] >= 1 && (gans.includes('壬') || gans.includes('癸'));
    if (shuiGanTou && (zhis.includes('亥') || zhis.includes('子') || zhis.includes('辰') || zhis.includes('丑'))) {
      notes.push({
        key: '暖至寒有根',
        verdict: '火焰南离而寒有根（水透坐湿土库根），一润一暄生成万物，科甲之征',
        quote: '暖虽至要寒有根',
      });
    } else if (shuiGanTou) {
      notes.push({
        key: '暖至寒无根',
        verdict: '暖之至而寒无根（水透无根激火之烈），反以无寒为美——逢水运冲激恐主破败',
        quote: '暖虽至要寒有根',
        negative: true,
      });
    }
  }
  // 燥湿章：木火伤官要湿（木日+火党泄秀+湿土）
  if (wx === '木' && cnt['火'] >= 1) {
    if (zhis.includes('丑') || zhis.includes('辰')) {
      notes.push({
        key: '木火伤官要湿',
        verdict: '木火伤官得丑辰湿土晦火培木，火不烈木不枯土不燥而有生成之义',
        quote: '木火伤官要湿',
      });
    } else if (zhis.includes('未') || zhis.includes('戌')) {
      notes.push({
        key: '木火伤官遇燥',
        verdict: '木火伤官再见未戌燥土，燥土助火不能晦火，纵有水亦难为力',
        quote: '木火伤官要湿',
        negative: true,
      });
    }
  }
  // 燥湿章：金水伤官要燥（金日+水党泄秀+燥土）
  if (wx === '金' && cnt['水'] >= 1) {
    if (zhis.includes('未') || zhis.includes('戌')) {
      notes.push({
        key: '金水伤官要燥',
        verdict: '金水伤官得未戌燥土去其湿气，水不助寒金得暖局',
        quote: '金水伤官要燥',
      });
    } else if (zhis.includes('丑') || zhis.includes('辰')) {
      notes.push({
        key: '金水伤官遇湿',
        verdict: '金水伤官再见丑辰湿土，湿土助水不能制水，纵有火亦难为力',
        quote: '金水伤官要燥',
        negative: true,
      });
    }
  }
  // ── B3244 众寡章：强众敌寡去其寡 / 强寡敌众成乎众（语例回归校准）──
  // 日主党（同党五行干+支本气）≥4 且官杀类（克我者）干透 ≤1 无根助 → 势在去其寡（negative 语例：戊辰乙丑戊戌辛酉 官星得运刑耗）
  const rizhuParty = cnt[wx] + cnt[SHENG[wx]];
  const keWo = KE[wx];
  const keWoCnt = cnt[keWo];
  const keWoGanTou = gans.some((g) => GAN_WX[g] === keWo);
  if (rizhuParty >= 5 && keWoCnt <= 1 && !keWoGanTou) {
    notes.push({
      key: '强众敌寡',
      verdict: `强众而敌寡（${wx}党众而${keWo}孤无援），势在去其寡——忌岁运扶${keWo}起争夺`,
      quote: '强众而敌寡者势在去其寡',
      negative: true,
    });
  }
  // 日主党 ≤3 而敌党（克我+生克我）≥3 且不小于日主党 → 强寡敌众，势在成乎众（顺其众势，语例 癸丑壬戌丙午庚寅：火党3/水金党3）
  const diParty = cnt[keWo] + cnt[SHENG[keWo]];
  if (rizhuParty <= 3 && diParty >= 3 && diParty >= rizhuParty) {
    notes.push({
      key: '强寡敌众',
      verdict: `强寡而敌众（${wx}孤而${keWo}/${WOKEx[wx]}势众），势在成乎众——顺众势不可逆敌`,
      quote: '强寡而敌众者势在成乎众',
    });
  }
  // ── B3244 震兑章任氏五理（金木相战对治，语例回归校准）──
  // 震=木、兑=金；两党对峙（木金各≥2）时按月令季节取对治
  const mZhi = ZHI_WX[pillars[1].zhi];
  if (wx === '木' && cnt['木'] >= 1 && cnt['金'] >= 2) {
    const dispatch: Record<string, string> = {
      木: '春初之木木嫩金坚，用火以攻之（三阳开泰制金护木）',
      火: '夏令之木木泄金燥，用水以润之（润金化杀存木）',
      土: '仲春之木木旺金衰，用土以成之（生金斩削成器）',
      金: '秋令之木木凋金锐，用土以从之（从金弃木存其义）',
      水: '冬令之木木衰金寒，用火以暖之（暖局解冻木金两成）',
    };
    notes.push({
      key: '震兑五理',
      verdict: dispatch[mZhi] ?? '震兑对峙，观金木竟向当泄则泄当制则制',
      quote: '震兑主仁义之真机势不两立而有相成者存',
    });
  }
  return notes;
}
