/**
 * B1973 消息赋·十干贵地批第 3 批（三命通会·通昙子撰集珞琭子赋注十干歌诀）
 * 语证①（@421154）：「壬癸四季巳午荣戊巳荣官财丙丁」（注：壬用巳官癸用戊官巳午官禄之地…得庚辛金神旺相可为助救反主贵）
 * 语证②（@421300）：「火喜辰申亥子宫壬癸官旺土孤穷」（注：丙用癸官丁用壬官真造化既济之道见亥子为正官位）
 * 语证③（@421735）：「庚辛冬至一阳生丙丁生气福如林」（注：庚辛生人冬至后一阳生火有暖气木渐到旺能生丙丁之火为官为禄）
 * 语证④（@420875）：「金逢寅午戌方吉丙戊巳午喜庆德」（注：庚用丁官辛用丙官喜丙丁爱寅午戌利巳午未火旺之地向禄临官）
 * 判据（四柱结构可计算项；节气深浅/岁运交互沿例不实装）：
 * ①水日官贵（壬癸）——土（官）透干或地支四土≥3（四季官禄之地）
 * ②水日煞旺得救——木（食伤）多破官而庚辛金（印）透干助救反主贵
 * ③火日官贵（丙丁）——水（官）透干或亥子辰申贵地≥2（既济之道）
 * ④金日官贵（庚辛）——火（官）透干或寅午戌巳未火地≥3（向禄临官）
 * 诚实不实装：①冬至/夏至节气深浅判定（「一阳生/一阴长」须历法，沿例不实装）；②「戊巳退神甲乙进」
 * 进退神细辨；③「土值寅卯未亥局」土日句（注含 PUA 字玉兎/猪头喻）；④「丁猪丙防」生肖喻句；
 * ⑤纳音身财库细分（未为财库无刑害等）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface XiaoXiWgHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface XiaoXiWgReport {
  hits: XiaoXiWgHit[];
  summary: string | null;
}

const WG_Q1 = '壬癸四季巳午荣戊巳荣官财丙丁';
const WG_Q2 = '火喜辰申亥子宫壬癸官旺土孤穷';
const WG_Q3 = '庚辛冬至一阳生丙丁生气福如林';
const WG_Q4 = '金逢寅午戌方吉丙戊巳午喜庆德';

const WG_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const WG_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

const TU_ZHI = new Set(['辰', '戌', '丑', '未']);
const HUO_ZHI = new Set(['寅', '午', '戌', '巳', '未']);
const SHUI_ZHI = new Set(['亥', '子', '辰', '申']);

export function assessXiaoXiWuxingGui(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): XiaoXiWgReport {
  const empty: XiaoXiWgReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = WG_ZHU[dayGan];

  const tuCount = zhis.filter((z) => TU_ZHI.has(z)).length;
  const huoCount = zhis.filter((z) => HUO_ZHI.has(z)).length;
  const shuiCount = zhis.filter((z) => SHUI_ZHI.has(z)).length;

  const hits: XiaoXiWgHit[] = [];

  if (dayWu === '水') {
    const tuGan = gans.some((g, i) => i !== 2 && WG_ZHU[g] === '土');
    if (tuGan || tuCount >= 3) {
      hits.push({
        rank: '水日官贵',
        verdict: `水日官贵——${tuGan ? '干头土（官）透出' : `地支四土见${tuCount}位`}（壬用巳官癸用戊官，四季巳午荣）`,
        quote: WG_Q1,
      });
    }
    const muCount = gans.filter((g, i) => i !== 2 && WG_ZHU[g] === '木').length +
      zhis.filter((z, i) => i !== 1 && WG_ZHU[WG_CANG[z]] === '木').length;
    const jinGan = gans.some((g, i) => i !== 2 && WG_ZHU[g] === '金');
    if (muCount >= 2 && jinGan) {
      hits.push({
        rank: '水日煞旺得救',
        verdict: '水日煞旺得救——木多破官而庚辛金印透干助救（尅害重者得金神旺相反主贵）',
        quote: WG_Q1,
      });
    }
  }

  if (dayWu === '火') {
    const shuiGan = gans.some((g, i) => i !== 2 && WG_ZHU[g] === '水');
    if (shuiGan || shuiCount >= 2) {
      hits.push({
        rank: '火日官贵',
        verdict: `火日官贵——${shuiGan ? '干头水（官）透出' : `亥子辰申贵地见${shuiCount}位`}（丙用癸官丁用壬官，既济之道）`,
        quote: WG_Q2,
      });
    }
  }

  if (dayWu === '金') {
    const huoGan = gans.some((g, i) => i !== 2 && WG_ZHU[g] === '火');
    if (huoGan || huoCount >= 3) {
      hits.push({
        rank: '金日官贵',
        verdict: `金日官贵——${huoGan ? '干头火（官）透出' : `寅午戌巳未火地见${huoCount}位`}（庚用丁官辛用丙官，向禄临官）`,
        quote: WG_Q3,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '消息赋十干贵地篇（定性注记不评总分）：水日官贵/水日煞旺得救/火日官贵/金日官贵';
  return { hits, summary };
}
