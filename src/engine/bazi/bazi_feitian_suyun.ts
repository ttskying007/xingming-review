/**
 * B3349 飞天禄马·岁运层注记（补 B3342 登记的最后一项「岁运见官减分」）
 *
 * 语证（《三命通会》飞天禄马段）：
 *   庚子日「……则庚日得官星……见丁字为官露，丙为煞显，午字填实，戊吞防则减分数，岁运同」
 *   辛亥/癸亥日「……则辛癸得官星……见丙戊巳为官星显露，减分数，岁运同」
 *   「忌官星显露，禄难飞冲，合神羁绊，不能飞冲」
 *
 * 口径：
 *  - 仅作用于**本命已成飞天禄马格者**（四日 + 亥/子月），其余命局一律不注（避免满盘误报）。
 *  - 岁运天干见官/杀 → 「官星显露，禄难飞冲，减分数」
 *  - 岁运地支见填实（子日午 / 亥日巳） → 「填实减分」
 *  - 岁运地支见羁绊（子日丑 / 亥日寅） → 「贪合不能冲」
 *  - 干支同现时并列（古法「减分数」可叠加，不硬判吉凶总分）。
 *
 * 诚实边界：①原文未给减分幅度 → 只出注记不改评分；②岁运分大运/流年两层，本函数按调用方
 * 传入的单一干支判定（调用方分别传入大运干支与流年干支各一次）；③「戊吞防」按原文明列减分项实现注记
 * （字义存疑，见函数内注释：枭印夺食／戊癸贪合／传抄讹字三说并存，不延伸判据）。
 */
import type { BaziChart } from './bazi_engine.ts';
import { getTenGod } from './bazi_engine.ts';

/** 本命是否为飞天禄马格（四日 + 亥/子月；与 bazi_patterns 同口径的轻量前置判） */
export function isFeitianLumaNatal(chart: BaziChart): boolean {
  const dayGZ = `${chart.day.gan}${chart.day.zhi}`;
  if (!['庚子', '壬子', '辛亥', '癸亥'].includes(dayGZ)) return false;
  return ['亥', '子'].includes(chart.month.zhi);
}

export interface FeitianSuYunNote {
  /** 命中的岁运层 */
  layer: 'dayun' | 'liunian';
  /** 岁运干支 */
  ganzhi: string;
  /** 注记文本 */
  text: string;
  /** 命中类型 */
  kinds: ('官星显露' | '填实' | '羁绊' | '戊吞防')[];
  /** 语证原句 */
  quote: string;
}

/**
 * 飞天禄马岁运注记
 * @param chart 本命盘
 * @param suiYunGanzhi 岁运干支（大运或流年，如「丙午」）
 * @param layer 层级标记
 */
export function analyzeFeitianLumaSuYun(
  chart: BaziChart,
  suiYunGanzhi: string,
  layer: 'dayun' | 'liunian' = 'liunian',
): FeitianSuYunNote[] {
  if (!suiYunGanzhi || suiYunGanzhi.length < 2) return [];
  if (!isFeitianLumaNatal(chart)) return [];
  const gan = suiYunGanzhi[0];
  const zhi = suiYunGanzhi[1];
  const dayZhi = chart.day.zhi;
  const kinds: FeitianSuYunNote['kinds'] = [];
  const parts: string[] = [];
  const quotes: string[] = [];

  // 官星显露（官/杀同忌——原文「官星显露」「丙为煞显」并列）
  const god = getTenGod(chart.day.gan, gan);
  if (god === '正官' || god === '七杀') {
    kinds.push('官星显露');
    parts.push(`岁运干${gan}为${god}显露，禄难飞冲，福力减分`);
    quotes.push(dayZhi === '子' ? '见丁字为官露，丙为煞显' : '见丙戊为官星显露');
  }

  // 填实（子日午 / 亥日巳）
  const fillZhi = dayZhi === '子' ? '午' : '巳';
  if (zhi === fillZhi) {
    kinds.push('填实');
    parts.push(`岁运支${zhi}填实所冲之禄马，减分`);
    quotes.push(dayZhi === '子' ? '午字填实' : '巳字填实');
  }

  // 戊吞防（庚子/壬子日条并列减分项；壬日戊属七杀已由官杀面覆盖，故实际生效面为庚日见戊）
  // 诚实登记：原文「戊吞防」字义存疑（三说：枭印夺食／戊癸贪合绊子／传抄讹字），
  // 但戊确在原文明列减分项中（与「丁官露/丙煞显/午填实」并列）→ 按「原文明列即注记」处理，不延伸判据。
  if (dayZhi === '子' && gan === '戊' && !kinds.includes('官星显露')) {
    kinds.push('戊吞防');
    parts.push('岁运干戊临子日禄马之乡，原文列为减分项（戊吞防）');
    quotes.push('戊吞防则减分数，岁运同');
  }

  // 羁绊（子日丑 / 亥日寅）
  const bindZhi = dayZhi === '子' ? '丑' : '寅';
  if (zhi === bindZhi) {
    kinds.push('羁绊');
    parts.push(`岁运支${zhi}与日支贪合，羁绊不能飞冲`);
    quotes.push(dayZhi === '子' ? '若有丑羁绊，子去贪合，不能冲午中之禄' : '有寅羁绊，则亥贪合，不能冲巳中之禄');
  }

  if (kinds.length === 0) return [];
  return [{
    layer,
    ganzhi: suiYunGanzhi,
    text: `${layer === 'dayun' ? '大运' : '流年'}${suiYunGanzhi}：${parts.join('；')}（《三命通会》飞天禄马：忌官星显露、填实、合神羁绊，减分数，岁运同）`,
    kinds,
    quote: quotes.join('；'),
  }];
}
