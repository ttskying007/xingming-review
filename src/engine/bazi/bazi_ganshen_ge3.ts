/**
 * B3268：《五行精纪·干神一域》两格机判（注记级不评分）。
 * 语源：wuxing_jingji.txt：
 *   ①【荣神格】@12542（引《神白经》）「春甲乙日时 夏丙丁日时 秋庚辛日时 冬壬癸日时 四季戊己日时
 *      主人心明，日时金见者足寿，富贵多权。（神白经）」
 *      机判口径：月支定季（寅卯=春/巳午=夏/申酉=秋/亥子=冬/辰戌丑未=四季土月，十二支无重叠归属），
 *      日柱+时柱天干 ∈ 该季对应干组 → 命中；
 *      「日时金见者足寿」追加条件：日或时见金（庚辛干/申酉支）→ 追加注记（原文「足寿」义属寿元域，
 *      verdict 按【寿元红线】改写为「日时见金者更佳」，不写入寿字）。
 *   ②【五行纯阴阳格】@12721 「谓纯得五形阴阳，天元之气不杂断者，更有福神生旺之气助之，则至贵之命，
 *      甲丙戊庚壬为纯阳，乙丁己辛癸为纯阴。」
 *      机判口径：四柱天干全 ∈ 阳干组（纯阳）或全 ∈ 阴干组（纯阴）→ 命中；
 *      「更有福神生旺之气助之，则至贵」为等级修饰（无助无贬义描述），注记照录原文不发断。
 * 登记不装（本批审验定谳）：
 *   ·【喜神】@12700（引《三命铃》）「盖取十干遇生己之位也，谓甲遇壬见癸之类，水能生木，馀准此」——
 *     判据歧义：①「遇壬见癸」=壬癸并见还是见其一②「位」指干位还是支位③「生己之位」按干五行生我
 *     可推全表但原文未列，三义不可同时排除 ⇒ 红线 4 起例不全登记不装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface GanshenGe3Hit {
  grid: '荣神格' | '五行纯阴阳格';
  detail: string;
  verdict: string;
  quote: string;
}

const YANG_GANS = ['甲', '丙', '戊', '庚', '壬'];
const YIN_GANS = ['乙', '丁', '己', '辛', '癸'];
const METAL_GANS = ['庚', '辛'];
const METAL_ZHIS = ['申', '酉'];

/** 月支 → 季（十二支无重叠归属：四土月归四季） */
function seasonOf(monthZhi: string): '春' | '夏' | '秋' | '冬' | '四季' | null {
  if (monthZhi === '寅' || monthZhi === '卯') return '春';
  if (monthZhi === '巳' || monthZhi === '午') return '夏';
  if (monthZhi === '申' || monthZhi === '酉') return '秋';
  if (monthZhi === '亥' || monthZhi === '子') return '冬';
  if (['辰', '戌', '丑', '未'].includes(monthZhi)) return '四季';
  return null;
}

const SEASON_GANS: Record<string, string[]> = {
  春: ['甲', '乙'], 夏: ['丙', '丁'], 秋: ['庚', '辛'], 冬: ['壬', '癸'], 四季: ['戊', '己'],
};

export const RONGSHEN_QUOTE = '主人心明，日时金见者足寿，富贵多权。（神白经）';
export const CHUNYINYANG_QUOTE = '谓纯得五形阴阳，天元之气不杂断者，更有福神生旺之气助之，则至贵之命，甲丙戊庚壬为纯阳，乙丁己辛癸为纯阴。';

/** 两格机判（并列可多命中） */
export function assessGanshenGe3(pillars: PillarLite[], monthZhi: string): GanshenGe3Hit[] {
  const hits: GanshenGe3Hit[] = [];
  if (pillars.length < 4) return hits;
  const gans = pillars.slice(0, 4).map(p => p.gan);
  const dayGan = gans[2];
  const hourGan = gans[3];
  const dayZhi = pillars[2].zhi;
  const hourZhi = pillars[3].zhi;

  // ① 荣神格：日时干 ∈ 月季对应干组
  const season = seasonOf(monthZhi);
  if (season) {
    const seasonGans = SEASON_GANS[season];
    const inDay = seasonGans.includes(dayGan);
    const inHour = seasonGans.includes(hourGan);
    if (inDay || inHour) {
      const pos = inDay && inHour ? '日时' : inDay ? '日' : '时';
      let verdict = `${season}月${pos}干${inDay && inHour ? dayGan + hourGan : (inDay ? dayGan : hourGan)}同季干（${seasonGans.join('')}），主人心明，富贵多权`;
      const metalSeen = [...METAL_GANS, ...METAL_ZHIS].includes(dayGan) || [...METAL_GANS, ...METAL_ZHIS].includes(hourGan)
        || METAL_ZHIS.includes(dayZhi) || METAL_ZHIS.includes(hourZhi)
        || METAL_GANS.includes(dayGan) || METAL_GANS.includes(hourGan);
      if (metalSeen) verdict += '，日时见金者更佳';
      hits.push({ grid: '荣神格', detail: `${season}月${pos}干合季`, verdict, quote: RONGSHEN_QUOTE });
    }
  }

  // ② 五行纯阴阳格：四柱天干全阳/全阴
  const allYang = gans.every(g => YANG_GANS.includes(g));
  const allYin = gans.every(g => YIN_GANS.includes(g));
  if (allYang || allYin) {
    const polarity = allYang ? '纯阳' : '纯阴';
    const seq = gans.join('');
    hits.push({
      grid: '五行纯阴阳格', detail: `四柱天干${seq}（${polarity}）`,
      verdict: `四柱天干${seq}得${polarity}（${allYang ? '甲丙戊庚壬' : '乙丁己辛癸'}），天元之气不杂，得福神生旺之气助则至贵`,
      quote: CHUNYINYANG_QUOTE,
    });
  }

  return hits;
}
