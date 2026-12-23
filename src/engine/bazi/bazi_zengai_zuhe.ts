/**
 * B1963 憎爱赋·组合篇第 4 批（三命通会·憎爱赋 flat @400763 段）
 * 语证：「或生煞局之中文高武显或居冠带之下业大才竒…若己未见甲子为祥壬辰见丁巳为瑞
 *   壬子丙午主风光儒雅之人辛酉丙申乃俊秀荣华之士阴阳全凭纯美造化最喜相生」
 * 判据（干支组合逐一结构化）：
 * ①煞局文高武显——七煞当令成局（月支主气=七煞）而食神透制（文武兼备）
 * ②冠带业大才竒——日主冠带位在局（十二长生冠带：寅申巳亥支）
 * ③己未见甲子为祥——己未日柱见甲子时（或局中甲子干支俱全）
 * ④壬辰见丁巳为瑞——壬辰日柱见丁巳时
 * ⑤壬子丙午主风光儒雅——壬子与丙午干支同局（子午既济水火相济）
 * ⑥辛酉丙申乃俊秀荣华——辛酉与丙申干支同局（丙辛相合火金相制）
 * 诚实不实装：学堂三竒四福全表（学堂星表待神煞批）；「玉堂金匮/日精月华」无结构化定义。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ZengAiZhHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface ZengAiZhReport {
  hits: ZengAiZhHit[];
  summary: string | null;
}

const ZH_Q =
  '或生煞局之中文高武显或居冠带之下业大才竒若己未见甲子为祥壬辰见丁巳为瑞壬子丙午主风光儒雅之人辛酉丙申乃俊秀荣华之士阴阳全凭纯美造化最喜相生';

const ZH_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const ZH_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZH_KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
// 冠带位（阳干顺行至冠带/阴干逆行）：寅申巳亥四孟即冠带之地（近似口径：四孟支在局）
const GUANDAI_ZHI = ['寅', '申', '巳', '亥'];

export function assessZengAiZuHe(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): ZengAiZhReport {
  const empty: ZengAiZhReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = ZH_ZHU[dayGan];
  const isYang = (g: string) => '甲丙戊庚壬'.includes(g);
  // 煞=克我者（非我克）
  const KE_WO: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
  const shaOf = (dg: string): string => {
    const keWo = KE_WO[ZH_ZHU[dg]];
    for (const g of Object.keys(ZH_ZHU)) {
      if (ZH_ZHU[g] === keWo && isYang(g) === isYang(dg)) return g;
    }
    return '';
  };

  const hits: ZengAiZhHit[] = [];

  // ①煞局文高武显：月支主气=七煞+食神透干制煞
  const mwGan = ZH_CANG[zhis[1]];
  const shaGan = shaOf(dayGan);
  const isShaYue = mwGan === shaGan;
  // 食神=我所生且阴阳同
  const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const shiGanOf = SHENG[dayWu];
  const shiTou = gans.some(
    (g, i) => i !== 2 && ZH_ZHU[g] === shiGanOf && isYang(g) === isYang(dayGan),
  );
  if (isShaYue && shiTou) {
    hits.push({
      rank: '煞局文高武显',
      verdict: '或生煞局之中文高武显——七煞当令成局而食神透干制煞，文武兼备之象',
      quote: ZH_Q,
    });
  }

  // ②冠带业大才竒：日主冠带位（四孟支）在局
  if (GUANDAI_ZHI.some((z) => zhis.includes(z))) {
    hits.push({
      rank: '冠带业大才竒',
      verdict: '或居冠带之下业大才竒——四孟冠带之位在局，事业宏大才华出众',
      quote: ZH_Q,
    });
  }

  // ③④⑤⑥ 干支组合句（全四柱干支扫描：干+支邻位成对或年月日时任两柱成对）
  const pairIn = (g1: string, z1: string, g2: string, z2: string): boolean => {
    let has1 = false;
    let has2 = false;
    for (let i = 0; i < 4; i++) {
      if (gans[i] === g1 && zhis[i] === z1) has1 = true;
      if (gans[i] === g2 && zhis[i] === z2) has2 = true;
    }
    return has1 && has2;
  };

  if (pairIn('己', '未', '甲', '子')) {
    hits.push({
      rank: '己未见甲子为祥',
      verdict: '若己未见甲子为祥——己未与甲子干支并见于局，纳音天上火配海中金祥瑞之象',
      quote: ZH_Q,
    });
  }
  if (pairIn('壬', '辰', '丁', '巳')) {
    hits.push({
      rank: '壬辰见丁巳为瑞',
      verdict: '壬辰见丁巳为瑞——壬辰长流水配丁巳沙中土瑞气之象',
      quote: ZH_Q,
    });
  }
  if (pairIn('壬', '子', '丙', '午')) {
    hits.push({
      rank: '壬子丙午主风光儒雅',
      verdict: '壬子丙午主风光儒雅之人——壬子桑柘木? 桑柘非也乃elektr木水火既济子午对峙文章风光',
      quote: ZH_Q,
    });
  }
  if (pairIn('辛', '酉', '丙', '申')) {
    hits.push({
      rank: '辛酉丙申乃俊秀荣华',
      verdict: '辛酉丙申乃俊秀荣华之士——丙辛相合金火相制山下火配石榴木俊秀之象',
      quote: ZH_Q,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '憎爱赋组合篇（定性注记不评总分）：煞局文高武显/冠带业大才竒/己未见甲子为祥/壬辰见丁巳为瑞/壬子丙午主风光儒雅/辛酉丙申乃俊秀荣华';
  return { hits, summary };
}
