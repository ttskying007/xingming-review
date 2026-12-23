/**
 * B2003 明通赋·格局十一篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第十三段）
 * 语证①（@429360）：「若也纯官纯煞纯马纯财身旺无杂则官居极品」
 *   （注：甲日辛为官柱中只有酉辛字是谓纯官以庚为煞柱中只有申庚字是谓纯煞以正财为马柱中只有丑未巳字
 *    以偏财为财柱中只有辰戌戊字谓之纯马纯财值身旺为大富贵格……命例癸卯乙卯己巳乙丑此命纯煞）
 * 语证②（@429430）：「全印全冲全制全食命强无破则禄受千钟」
 *   （注：全印如甲日见子癸壬亥或正或偏无所驳杂；全冲如地支纯亥冲出禄马……命例辛亥己亥辛亥己亥四柱纯亥冲出巳中丙戊全冲为贵）
 * 语证③（@429750）：「衰受众枭乃是寄食长工絶逢重食宜作屠行牙侩」
 *   （注：衰而逢枭难作偏印絶而逢食难作夀星故皆不吉）
 * 语证④（@429940）：「身弱有生必发忌财马以相伤」
 *   （注：身弱用印忌财伤印为贪财坏印之説）
 * 语证⑤（@430040）：「食神逢枭则夭喜财星而生救」
 *   （注：食神怕枭要财制枭为用神有救）
 * 判据（四柱结构可计算项）：
 * ①纯格四式——干支+支藏主气同属一类十神（纯官/纯煞/纯财[正偏各论]）且无驳杂 → 定性注记（身旺评分诚实不装）
 * ②全印——四支藏干全是印星（正偏不拘）+干无财星驳杂
 * ③全冲——四支全同（如纯亥/纯巳/纯子/纯午）→ 冲出禄马定性注记
 * ④衰受众枭——干无帮扶（无比劫印）+偏印多见（≥2）→ 寄食长工凶断
 * ⑤身弱用印/食神逢枭有救——月令食神+枭透+财透（财制枭有救）；身弱印透+财透相伤注记
 * 诚实不实装：①「身旺」评分（纯格/全印须身旺方贵——无旺衰评分模块）；②子遥巳/専食合禄/正冲倒冲遥合禄马诸格（@430070 起，另批）；
 * ③日干太旺无依僧道判；④行运贵显刑防细法；⑤命例推演扩展（癸卯乙卯己巳乙丑/辛亥己亥辛亥己亥/己未乙亥丙寅辛卯）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj11Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj11Report {
  hits: MingTongGj11Hit[];
  summary: string | null;
}

const Q1 = '若也纯官纯煞纯马纯财身旺无杂则官居极品';
const Q2 = '全印全冲全制全食命强无破则禄受千钟';
const Q3 = '衰受众枭乃是寄食长工絶逢重食宜作屠行牙侩';
const Q4 = '身弱有生必发忌财马以相伤';
const Q5 = '食神逢枭则夭喜财星而生救';

const CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const YY: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };

function ss(dayGan: string, other: string): string {
  const dw = ZHU[dayGan];
  const ow = ZHU[other];
  const same = YY[dayGan] === YY[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[ow] === dw) return same ? '偏印' : '正印';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  return same ? '比肩' : '劫财';
}

export function assessMingTongGeJu11(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj11Report {
  const empty: MingTongGj11Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const ssList = otherGans.map((g) => ss(dayGan, g));
  const has = (name: string) => ssList.includes(name);

  const hits: MingTongGj11Hit[] = [];

  // ①纯格四式：他柱干+三支藏主气全为同一十神（官/煞/财各论）且干无驳杂
  const allSS = [...otherGans, ...zhis.map((z) => CANG[z])].map((g) => ss(dayGan, g));
  const uniq = new Set(allSS);
  const PURE_SETS: Record<string, string> = {
    正官: '纯官', 七煞: '纯煞', 正财: '纯马', 偏财: '纯财',
  };
  for (const [k, label] of Object.entries(PURE_SETS)) {
    if (uniq.size === 1 && uniq.has(k)) {
      hits.push({
        rank: label,
        verdict: `${label}——干支藏主气尽归${k}（纯粹不杂；值身旺为大富贵格官居极品）`,
        quote: Q1,
      });
      break;
    }
  }

  // ②全印：四支藏主气全为印星+干无财星驳杂
  const zhiSS = zhis.map((z) => ss(dayGan, CANG[z]));
  const allYin = zhiSS.every((s) => s === '正印' || s === '偏印');
  const ganNoCai = !has('正财') && !has('偏财');
  if (allYin && ganNoCai) {
    hits.push({
      rank: '全印',
      verdict: `全印——四支藏主气尽归印星（${zhis.join('')}或正或偏）+干无财星驳杂（命强无破禄受千钟）`,
      quote: Q2,
    });
  }

  // ③全冲：四支全同
  if (new Set(zhis).size === 1) {
    hits.push({
      rank: '全冲',
      verdict: `全冲——四柱地支纯${zhis[0]}（如纯亥冲出禄马；命例辛亥己亥辛亥己亥冲出巳中丙戊全冲为贵）`,
      quote: Q2,
    });
  }

  // ④衰受众枭：干无比劫正印帮扶（偏印为枭本身不算）+偏印≥2
  const xiaoCount = ssList.filter((s) => s === '偏印').length;
  const hasHelp = has('比肩') || has('劫财') || has('正印');
  if (!hasHelp && xiaoCount >= 2) {
    hits.push({
      rank: '衰受众枭',
      verdict: `衰受众枭——干无帮扶+偏印${xiaoCount}位（身嫌衰绝衰而逢枭难作偏印：寄食长工凶断）`,
      quote: Q3,
    });
  }

  // ⑤食神逢枭有救：月令食神+枭透+财透（财制枭）；无财则伤印注记
  const monthSS = ss(dayGan, CANG[zhis[1]]);
  if (monthSS === '食神' && has('偏印')) {
    const hasCai = has('正财') || has('偏财');
    hits.push({
      rank: '食神逢枭',
      verdict: `食神逢枭——月令${zhis[1]}食神+枭神透${hasCai ? '+财星透（财制枭为用神有救）' : '（无财救应：忌财马相伤转凶断）'}`,
      quote: hasCai ? Q5 : Q4,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局十一篇（定性注记不评总分）：纯官/纯煞/纯马/纯财/全印/全冲/衰受众枭/食神逢枭';
  return { hits, summary };
}
