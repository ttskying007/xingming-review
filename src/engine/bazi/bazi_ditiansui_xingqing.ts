// B3241 滴天髓阐微·性情章机判（火烈水奔/木奔南/金见水/西水还南/东火转北/阳明遇金/阳浊藏火）
// 语料：ditiansui_chanwei_clean.txt @130373-138511（卷二十四下篇·性情，原文+原注+任氏曰）。
// 与 B2329 渊海论性情（bazi_lun_xingqing 五行主德×太过不及）角度不同可并存：本章判「党势激化关系」注记。
// 判据口径（语例回归校准）：党势=该五行干数+支本气数+助势五行（生我者干支）≥4；激化=目标异党干透或支本气。
// 甄别不装：顺生遇击神/逆生见闲神（依赖旺衰体系）；羊刃局/伤官格性情段（依赖格局体系，bazi_patterns 域）；纯阴纯阳（shensha 域已有）。

export interface XingQingNote {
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

export function assessDitiansuiXingqing(pillars: Array<{ gan: string; zhi: string }>): XingQingNote[] {
  const notes: XingQingNote[] = [];
  if (pillars.length < 4) return notes;
  const wx = GAN_WX[pillars[2].gan];
  if (!wx) return notes;

  const cnt: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const p of pillars) {
    cnt[GAN_WX[p.gan]] = (cnt[GAN_WX[p.gan]] || 0) + 1;
    cnt[ZHI_WX[p.zhi]] = (cnt[ZHI_WX[p.zhi]] || 0) + 1;
  }
  const zhis = pillars.map((p) => p.zhi);
  const gans = pillars.map((p) => p.gan);
  const has = (arr: string[], ...ws: string[]) => ws.some((w) => arr.includes(w)); // 字面支/干匹配（arr 为干或支字符）
  const hasWx = (arr: string[], ...ws: string[]) => ws.some((w) => arr.some((a) => GAN_WX[a] === w || ZHI_WX[a] === w));
  const SHENG: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };

  // 党势 = 本党 + 生我者（木火通明之类用印比合计口径，语例：丙午+甲丙助=烈）
  const partyOf = (w: string) => cnt[w] + cnt[SHENG[w]];

  // ① 火烈而性燥者，遇金水之激（任注：只可纯用湿土润之；遇金水激则燥争不可御）
  if (wx === '火' && partyOf('火') >= 4) {
    if (has(gans, '庚', '辛', '壬', '癸')) {
      notes.push({ key: '火烈遇金水激', verdict: '火烈性燥而遇金水激之，其燥争不可御，须湿土润之方知礼', quote: '火烈而性燥者遇金水之激', negative: true });
    } else if (hasWx(zhis, '土') || has(zhis, '丑', '辰')) {
      notes.push({ key: '火烈湿土', verdict: '火烈性燥得丑辰湿土晦光敛烈，顺其性悦其情，威而不猛名利双辉', quote: '火烈而性燥者遇金水之激' });
    }
  }
  // ② 水奔而性柔者，全金木之神
  if (wx === '水' && partyOf('水') >= 4) {
    if (has(gans, '戊', '己')) { // 干透土激（任注「未戊两字激水之性」——干透为准，支金不论）
      notes.push({ key: '水奔土激', verdict: '水势冲奔而土激之，逆其性而更刚，作事不端无所忌惮', quote: '水奔而性柔者全金木之神', negative: true });
    } else if (has(gans, '庚', '辛', '甲', '乙')) { // 干透金顺势/木疏塞
      notes.push({ key: '水奔金木', verdict: '水势冲奔得金以顺其势、木以疏其淤塞，其性反柔，刚柔相济仁德兼资', quote: '水奔而性柔者全金木之神' });
    }
  }
  // ③ 木奔南而软怯
  if (wx === '木' && cnt['火'] >= 3) {
    const hasJi = cnt['水'] >= 1 || has(zhis, '辰');
    notes.push({
      key: '木奔南',
      verdict: hasJi
        ? '木奔南泄气太过得水济辰晦，火不烈木不枯，恭而有礼和而中节'
        : '木奔南发泄太过无水济土晦，聪明自恃迁变不常，成妇人之仁',
      quote: '木奔南而软怯',
      negative: !hasJi,
    });
  }
  // ④ 金见水以流通
  if (wx === '金' && cnt['水'] >= 1) {
    if (partyOf('金') >= 4) {
      notes.push({ key: '金旺遇水', verdict: '金旺遇水流通其性，内方外圆能知权变，处世不伤廉惠', quote: '金见水以流通' });
    } else if (cnt['水'] >= 4) {
      notes.push({ key: '金衰水旺', verdict: '金衰水旺气之偏者，作事荒唐口是心非，方正之气绝而圆智之心盛', quote: '金见水以流通', negative: true });
    }
  }
  // ⑤ 最拗者西水还南（原注：用木纳之则智行于仁；无木则逆性强拗）
  if (wx === '水' && partyOf('水') >= 4 && cnt['火'] >= 1) {
    const hasMu = cnt['木'] >= 1;
    notes.push({
      key: '西水还南',
      verdict: hasMu
        ? '西方之水得木以纳之，智之性行于仁，生化有情'
        : '西方之水反行南方逆其性，强拗难制，宜顺行木运不宜火土',
      quote: '最拗者西水还南',
      negative: !hasMu,
    });
  }
  // ⑥ 至刚者东火转北
  if (wx === '火' && cnt['木'] >= 2 && cnt['火'] >= 2) {
    const north = cnt['水'] >= 1;
    if (north) {
      const hasShiTu = hasWx(zhis, '土') || has(zhis, '丑', '辰');
      notes.push({
        key: '东火转北',
        verdict: hasShiTu
          ? '东火炎上之势得丑辰湿土收之，刚烈化为慈爱之德'
          : '东火转北逆其性，必刚暴无礼，须湿土收之或顺行火木',
        quote: '至刚者东火转北',
        negative: !hasShiTu,
      });
    }
  }
  // ⑦ 阳明遇金，郁而多烦（支寅午戌全+湿土藏金）
  if (['寅', '午', '戌'].every((z) => zhis.includes(z)) && zhis.includes('丑')) {
    notes.push({ key: '阳明遇金', verdict: '支全寅午戌阳明之气，丑中辛金伏郁于内，郁郁而多烦闷，一生得意者少', quote: '陽明遇金郁而多烦', negative: true });
  }
  // ⑧ 阳浊藏火，包而多滞（支酉丑亥全+戌土藏火）
  if (['酉', '丑', '亥'].every((z) => zhis.includes(z)) && zhis.includes('戌')) {
    notes.push({ key: '阳浊藏火', verdict: '支全酉丑亥阴晦之气，戌中丁火包藏于内，不发辉而多滞，心欲速而志未逮', quote: '陽浊藏火包而多滞', negative: true });
  }
  return notes;
}

