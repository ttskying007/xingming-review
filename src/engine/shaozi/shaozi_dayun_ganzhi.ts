/**
 * 邵子神数·混天四推二期 —— 干支五年分断大运法（大运起数表实装）  B1207
 *
 * 权威基准：《陈抟神数秘旨》（马川）卷二「混天章·断大运」，
 * 源文本 docs/gj/txt/chentuan_shenzhi_mizhi_v2_马川.pdf提取.txt（附表19-26）。
 *
 * 链路（书例：辛卯 戊戌 丁亥 己酉 阳男，大运 丁酉 丙申 乙未 甲午 癸巳 壬辰 辛卯 庚寅）：
 *  1. 附表20 起数表：Σ(干元+支运)+天命数 → ÷8 余数 → 附表19 先天八卦数 → 上卦；
 *     Σ(干会+支世)+地命数 → ÷8 余数 → 下卦（书例 12860÷8 余4=震，8587÷8 余3=离 → 雷火丰）
 *  2. 附表21：动爻 = (上卦序数+下卦序数+人命数) ÷6 余数（除尽=六爻动）
 *     （书例 震4+离5+3744=3753÷6 余3 → 三爻动）
 *  3. 变卦：变卦一 = 本卦动爻变；变卦二 = 变卦一动爻+1（循环）爻变；
 *     各卦动爻依次递增（书例 雷火丰3 → 震为雷4 → 地雷复5）
 *  4. 八步大运干支按 [干1,支1,干2,支2,…] 交织序，从本卦动爻起「上行到顶、再从初爻补到动爻前一位」
 *     逐爻配入，跨三卦共 18 爻位取前 16 位
 *  5. 每个配入的大运干支：附表22 查「干支爻位五音」（表一=天干/表二=地支），
 *     查表爻位 = 配入爻位 − 变卦序（本卦−0、一变−1、二变−2，mod 6 循环；已用书例 16 项逐位互证），
 *     与所在卦爻纳甲干支之纳音五行配合，
 *     查附表23（干）/附表24（支）→ 四象 → 附表26 四象卦位表(一) → 卦 → 64卦数（内卦先天数×100+外卦先天数）
 *  6. 附表25 查大运干支声音 → 96气数表 → 气数；卦数+气数 = 条文数
 *
 * 刊误/存疑登记（诚实化原则）：
 *  - 庚运：书正文写「庚→日→乾→卦数=101→7171」，但附表26(一) 明载「日→小畜(105)」，
 *    且同为「日」的乙运正文作 2175=透2070+105。16 例中 15 例与附表26 吻合，唯庚运矛盾，
 *    按多数一致性实装为 7175（=泥7070+105），书值 7171 登记为疑似刊误（先例：混天财运 ÷75 刊误）。
 *  - 附表25 己→声音「甲」：与 96 气数表字母「甲(6070)」相容（甲天干行→徹），照录原文。
 *  - 附表19 除尽（余0）情形例题未涉及，取表序 8（兑）处理。
 */

import {
  TRIGRAMS, CODE_TO_TRIGRAM, NAYIN_GAN, NAYIN_ZHI, NAYIN_ZHI_UPPER, TRIGRAM_TO_HEXAGRAM,
} from '../liuyao/hexagram_data';
import { getNayin, getNayinElement } from '../bazi/bazi_nayin';
import { getShaoziGuaShu } from './shaozi_engine';
import { getQishuValue } from './shaozi_qishu_table';

// ── 附表19：先天八卦数表（大运卦 ÷8 用；注意与 64 卦数公式的先天序不同）──
const BT19_XIANTIAN_DAYUN: Record<string, number> = {
  乾: 1, 兑: 2, 离: 3, 震: 4, 巽: 5, 坎: 6, 艮: 7, 坤: 8,
};
const BT19_NUM_TO_TRIGRAM: Record<number, string> = {};
for (const [g, n] of Object.entries(BT19_XIANTIAN_DAYUN)) BT19_NUM_TO_TRIGRAM[n] = g;

// ── 附表20：天干地支大运起数表（干=元/会两行，支=运/世两行；已与书例逐位互证）──
const BT20_GAN_YUAN: Record<string, number> = { 甲: 294, 乙: 252, 丙: 294, 丁: 252, 戊: 252, 己: 210, 庚: 168, 辛: 210, 壬: 210, 癸: 252 };
const BT20_GAN_HUI: Record<string, number> = { 甲: 7, 乙: 10, 丙: 1, 丁: 6, 戊: 2, 己: 5, 庚: 4, 辛: 3, 壬: 5, 癸: 2 };
const BT20_ZHI_YUN: Record<string, number> = { 子: 133, 丑: 88, 寅: 88, 卯: 88, 辰: 88, 巳: 120, 午: 120, 未: 88, 申: 105, 酉: 105, 戌: 88, 亥: 133 };
const BT20_ZHI_SHI: Record<string, number> = { 子: 2, 丑: 6, 寅: 5, 卯: 4, 辰: 2, 巳: 6, 午: 5, 未: 4, 申: 2, 酉: 6, 戌: 5, 亥: 4 };

// ── 附表21：大运卦序数表（动爻用）──
const BT21_DAYUN_GUA_ORDER: Record<string, number> = {
  乾: 7, 兑: 6, 离: 5, 震: 4, 巽: 3, 坎: 2, 艮: 1, 坤: 0,
};

// ── 附表22：干支爻位五音图（表一=天干、表二=地支；初/二/三/四/五/上 六爻；PDF 徴 统一为「徵」）──
// 变卦查表规则：查表爻位 = 配入爻位 − 变卦序（源文 L676-703 算例逐位互证）
const BT22_WUYIN_GAN: Record<string, string[]> = {
  甲: ['徵', '角', '羽', '羽', '宫', '商'],
  乙: ['宫', '商', '徵', '徵', '角', '羽'],
  丙: ['角', '羽', '宫', '商', '宫', '羽'],
  丁: ['羽', '宫', '商', '羽', '角', '徵'],
  戊: ['商', '宫', '羽', '徵', '角', '羽'],
  己: ['宫', '商', '徵', '羽', '角', '徵'],
  庚: ['宫', '商', '羽', '商', '宫', '羽'],
  辛: ['商', '徵', '角', '羽', '徵', '角'],
  壬: ['商', '徵', '角', '宫', '商', '羽'],
  癸: ['徵', '角', '羽', '角', '羽', '徵'],
};
const BT22_WUYIN_ZHI: Record<string, string[]> = {
  子: ['徵', '角', '羽', '宫', '商', '角'],
  丑: ['角', '羽', '宫', '商', '徵', '角'],
  寅: ['宫', '角', '羽', '宫', '商', '徵'],
  卯: ['羽', '宫', '商', '徵', '角', '角'],
  辰: ['羽', '宫', '商', '徵', '角', '商'],
  巳: ['宫', '商', '徵', '角', '羽', '羽'],
  午: ['羽', '羽', '角', '徵', '商', '宫'],
  未: ['商', '角', '徵', '商', '宫', '羽'],
  申: ['角', '角', '羽', '商', '角', '羽'],
  酉: ['徵', '商', '宫', '羽', '角', '宫'],
  戌: ['角', '徵', '商', '宫', '羽', '角'],
  亥: ['角', '商', '宫', '羽', '角', '徵'],
};

// ── 附表23：大运天干四象表（列=卦爻纳音五行 金木水火土；行=五音 宫商角徵羽）──
const BT23_SIXIANG_GAN: Record<string, Record<string, string>> = {
  宫: { 金: '月', 木: '月', 水: '星', 火: '辰', 土: '日' },
  商: { 金: '日', 木: '星', 水: '辰', 火: '月', 土: '辰' },
  角: { 金: '辰', 木: '日', 水: '辰', 火: '月', 土: '星' },
  徵: { 金: '星', 木: '辰', 水: '月', 火: '日', 土: '月' },
  羽: { 金: '辰', 木: '月', 水: '日', 火: '星', 土: '辰' },
};
// ── 附表24：大运地支四象表 ──
const BT24_SIXIANG_ZHI: Record<string, Record<string, string>> = {
  宫: { 金: '火', 木: '火', 水: '土', 火: '石', 土: '水' },
  商: { 金: '水', 木: '土', 水: '石', 火: '火', 土: '石' },
  角: { 金: '石', 木: '水', 水: '石', 火: '火', 土: '土' },
  徵: { 金: '土', 木: '石', 水: '火', 火: '水', 土: '火' },
  羽: { 金: '石', 木: '火', 水: '水', 火: '土', 土: '石' },
};

// ── 附表26：四象卦位表(一) ──
const BT26_GAN_SIXIANG_GUA: Record<string, string> = { 日: '小畜', 月: '乾', 星: '小畜', 辰: '乾' };
const BT26_ZHI_SIXIANG_GUA: Record<string, string> = { 水: '小畜', 火: '乾', 土: '小畜', 石: '乾' };
// 四象卦 → [上卦, 下卦]（供 64 卦数公式）
const SIXIANG_GUA_STRUCTURE: Record<string, [string, string]> = {
  小畜: ['巽', '乾'], 乾: ['乾', '乾'],
};

// ── 附表25：大运干支声音表（兌/徹/內/並 照录，查 96 气数表时归一为 兑/彻/内/并）──
const BT25_SOUND_GAN: Record<string, string> = {
  甲: '彻', 乙: '透', 丙: '安', 丁: '兑', 戊: '巽', 己: '甲', 庚: '泥', 辛: '象', 壬: '娘', 癸: '玉',
};
const BT25_SOUND_ZHI: Record<string, string> = {
  子: '夫', 丑: '敷', 寅: '溪', 卯: '用', 辰: '走', 巳: '北', 午: '法', 未: '疑', 申: '并', 酉: '内', 戌: '贤', 亥: '同',
};

// ── 八卦二进制（下到上 1=阳 0=阴，复用六爻引擎约定）──
const TRIGRAM_BITS: Record<string, number> = {};
for (const [name, info] of Object.entries(TRIGRAMS)) TRIGRAM_BITS[name] = info.code;

/** 三卦（本卦+两变卦）的爻位配入顺序：动爻起上行到顶，再从初爻补到动爻前一位 */
function yaoSlotOrder(dongYao: number): number[] {
  const order: number[] = [];
  for (let y = dongYao; y <= 6; y++) order.push(y);
  for (let y = 1; y < dongYao; y++) order.push(y);
  return order;
}

/** 六爻二进制 → 卦名（上-下查表） */
function bitsToHexName(bits: number): string {
  const lower = CODE_TO_TRIGRAM[bits & 0b111] ?? '未知';
  const upper = CODE_TO_TRIGRAM[(bits >> 3) & 0b111] ?? '未知';
  return TRIGRAM_TO_HEXAGRAM[`${upper}-${lower}`] ?? `${upper}${lower}卦`;
}

/** 卦爻（爻位1-6）纳甲干支 */
function najiaGanZhi(upper: string, lower: string, yaoPos: number): string {
  const isUpper = yaoPos > 3;
  const tri = isUpper ? upper : lower;
  const local = isUpper ? yaoPos - 4 : yaoPos - 1;
  const gan = NAYIN_GAN[tri][isUpper ? 1 : 0];
  const zhi = (isUpper ? NAYIN_ZHI_UPPER : NAYIN_ZHI)[tri][local];
  return gan + zhi;
}

/** ÷8 取余，0 归表序 8（兑）——例题未涉及除尽情形，取附表19 序尾处理 */
function mod8ToTrigram(n: number): string {
  const r = n % 8;
  return BT19_NUM_TO_TRIGRAM[r === 0 ? 8 : r];
}

export interface DayunGanzhiInput {
  /** 四柱干支（年月日时，如 ['辛卯','戊戌','丁亥','己酉']） */
  pillars: string[];
  /** 八步大运干支（从月柱顺/逆排，如 ['丁酉','丙申',…]） */
  dayunGanzhi: string[];
  /** 天命数（邵子命数体系产出） */
  tianMingShu: number;
  /** 地命数 */
  diMingShu: number;
  /** 人命数 */
  renMingShu: number;
}

export interface DayunYaoAssignment {
  /** 所在三卦：0=本卦 1=变卦一 2=变卦二 */
  guaIndex: number;
  guaName: string;
  /** 爻位 1-6（初=1） */
  yaoPos: number;
  /** 大运干支单字（如 '丁' / '酉'） */
  char: string;
  isGan: boolean;
  /** 所在爻纳甲干支（如 '己亥'） */
  najia: string;
  /** 卦爻纳音五行 */
  nayinElement: string;
  /** 干支爻位五音（附表22） */
  wuyin: string;
  /** 四象（附表23/24） */
  sixiang: string;
  /** 四象卦（附表26） */
  sixiangGua: string;
  guaShu: number;
  qiShu: number;
  /** 条文数 = 卦数 + 气数 */
  clauseNo: number;
}

export interface DayunClauseResult {
  dayun: string;
  /** 天干条文数（前5年） */
  ganClause: number;
  /** 地支条文数（后5年） */
  zhiClause: number;
  gan: DayunYaoAssignment;
  zhi: DayunYaoAssignment;
}

export interface DayunGanzhiOutput {
  shangGua: string;
  xiaGua: string;
  benGua: string;
  dongYao: number;
  bian1: string;
  bian2: string;
  /** 附表20 起数中间值（诊断） */
  qiShuRaw: { tianSum: number; diSum: number };
  assignments: DayunYaoAssignment[];
  results: DayunClauseResult[];
}

/**
 * 干支五年分断大运法主函数。
 * 黄金对拍：书例 辛卯戊戌丁亥己酉（天11522/地8552/人3744）→
 * 雷火丰三爻动（震为雷/地雷复），16 个条文数见 tests/engine/b1207_dayun_ganzhi_book_example_lock.test.ts。
 */
export function calcDayunGanzhiClauses(input: DayunGanzhiInput): DayunGanzhiOutput {
  const { pillars, dayunGanzhi, tianMingShu, diMingShu, renMingShu } = input;

  // 1. 附表20 起数 → 附表19 定上下卦
  let tianSum = tianMingShu;
  let diSum = diMingShu;
  for (const p of pillars) {
    const gan = p[0];
    const zhi = p[1];
    // B3987：附表20 四张表都是键域穷举（十干/十二支）—— 缺项即表失配，报错而不是按 0 参与求和
    // （0 会让该柱“凭空消失”，上下卦随之改变）
    const gy = BT20_GAN_YUAN[gan];
    const zy = BT20_ZHI_YUN[zhi];
    const gh = BT20_GAN_HUI[gan];
    const zs = BT20_ZHI_SHI[zhi];
    if (gy === undefined || zy === undefined || gh === undefined || zs === undefined) {
      throw new Error(`邵子大运卦起数失败：柱「${p}」有干支不在附表20 四数表内`);
    }
    tianSum += gy + zy;
    diSum += gh + zs;
  }
  const shangGua = mod8ToTrigram(tianSum);
  const xiaGua = mod8ToTrigram(diSum);

  // B3984：卦位模式缺表 ⇒ 报错（旧写法兜 0：`code 0` 就是坤卦的爻位，会把未知卦静默当成坤）
  const xiaBits = TRIGRAM_BITS[xiaGua];
  const shangBits = TRIGRAM_BITS[shangGua];
  if (xiaBits === undefined || shangBits === undefined) {
    throw new Error(`邵子大运卦位计算失败：上「${String(shangGua)}」下「${String(xiaGua)}」不在八卦位模式表内`);
  }
  const benBits = xiaBits | (shangBits << 3);
  const benGua = TRIGRAM_TO_HEXAGRAM[`${shangGua}-${xiaGua}`] ?? `${shangGua}${xiaGua}卦`;

  // 2. 附表21 动爻
  const dongSum = BT21_DAYUN_GUA_ORDER[shangGua] + BT21_DAYUN_GUA_ORDER[xiaGua] + renMingShu;
  const dongYaoRem = dongSum % 6;
  const dongYao = dongYaoRem === 0 ? 6 : dongYaoRem;

  // 3. 三卦：本卦 → 变卦一（动爻变）→ 变卦二（动爻+1 循环变），动爻依次递增
  const bits1 = benBits ^ (1 << (dongYao - 1));
  const dongYao2 = (dongYao % 6) + 1;
  const bits2 = bits1 ^ (1 << (dongYao2 - 1));
  const guas = [
    { name: benGua, bits: benBits, dong: dongYao },
    { name: bitsToHexName(bits1), bits: bits1, dong: dongYao2 },
    { name: bitsToHexName(bits2), bits: bits2, dong: (dongYao2 % 6) + 1 },
  ];

  // 4. 八步大运干支交织配入（干1支1干2支2…），三卦爻位顺序各自动爻起
  const items: { char: string; isGan: boolean }[] = [];
  for (const dz of dayunGanzhi.slice(0, 8)) {
    items.push({ char: dz[0], isGan: true });
    items.push({ char: dz[1], isGan: false });
  }

  const assignments: DayunYaoAssignment[] = [];
  let idx = 0;
  for (let gi = 0; gi < guas.length && idx < items.length; gi++) {
    const gua = guas[gi];
    const lower = CODE_TO_TRIGRAM[gua.bits & 0b111] ?? '未知';
    const upper = CODE_TO_TRIGRAM[(gua.bits >> 3) & 0b111] ?? '未知';
    for (const yaoPos of yaoSlotOrder(gua.dong)) {
      if (idx >= items.length) break;
      const item = items[idx++];
      // 5. 五音（变卦序下移）→ 四象 → 卦数
      const lookupIdx = ((yaoPos - gi - 1) % 6 + 6) % 6;
      const wuyin = (item.isGan ? BT22_WUYIN_GAN : BT22_WUYIN_ZHI)[item.char][lookupIdx];
      const najia = najiaGanZhi(upper, lower, yaoPos);
      const nayinElement = getNayinElement(getNayin(najia));
      const sixiang = (item.isGan ? BT23_SIXIANG_GAN : BT24_SIXIANG_ZHI)[wuyin][nayinElement];
      const sixiangGua = (item.isGan ? BT26_GAN_SIXIANG_GUA : BT26_ZHI_SIXIANG_GUA)[sixiang];
      const [gu, xi] = SIXIANG_GUA_STRUCTURE[sixiangGua];
      const guaShu = getShaoziGuaShu(gu, xi);
      // 6. 声音 → 气数
      const sound = (item.isGan ? BT25_SOUND_GAN : BT25_SOUND_ZHI)[item.char];
      const qiShu = getQishuValue(sound) ?? 0;
      assignments.push({
        guaIndex: gi, guaName: gua.name, yaoPos,
        char: item.char, isGan: item.isGan,
        najia, nayinElement, wuyin, sixiang, sixiangGua,
        guaShu, qiShu, clauseNo: guaShu + qiShu,
      });
    }
  }

  // 7. 每步大运：干条文（前5年）+ 支条文（后5年）
  //    大运干序/支序内单字各不重复（自月柱连续排布），可直接按字取
  const results: DayunClauseResult[] = dayunGanzhi.slice(0, 8).map((dz) => {
    const gan = assignments.find((a) => a.isGan && a.char === dz[0]);
    const zhi = assignments.find((a) => !a.isGan && a.char === dz[1]);
    return { dayun: dz, ganClause: gan!.clauseNo, zhiClause: zhi!.clauseNo, gan: gan!, zhi: zhi! };
  });

  return {
    shangGua, xiaGua, benGua, dongYao,
    bian1: guas[1].name, bian2: guas[2].name,
    qiShuRaw: { tianSum, diSum },
    assignments, results,
  };
}

// ── 大运干支推导（与子平排法一致：月柱为基，阳男阴女顺排、阴男阳女逆排）──
const GAN_SEQ = '甲乙丙丁戊己庚辛壬癸';
const ZHI_SEQ = '子丑寅卯辰巳午未申酉戌亥';

/**
 * 由月柱推导八步大运干支。干支同步进退（60 甲子循环）。
 * @param forward true=顺排（阳男阴女），false=逆排（阴男阳女）
 */
export function deriveDayunGanzhi(monthGan: string, monthZhi: string, forward: boolean, steps = 8): string[] {
  const gi = GAN_SEQ.indexOf(monthGan);
  const zi = ZHI_SEQ.indexOf(monthZhi);
  if (gi < 0 || zi < 0) return [];
  const out: string[] = [];
  for (let i = 1; i <= steps; i++) {
    const d = forward ? i : -i;
    out.push(GAN_SEQ[(gi + d + 10 * 4) % 10] + ZHI_SEQ[(zi + d + 12 * 4) % 12]);
  }
  return out;
}
