/**
 * B1620 神峰通考·络绎赋（L2951）六亲宫位判据限域实装
 *
 * 模式：宫位（年/月/日/时柱）× 十神/神煞（煞/马/禄/印/枭/财/食）→ 六亲断语。
 * 十神单源 getTenGod（相对日干）；支以主气（ZHI_CANG_GAN[0]）取十神；
 * 驿马单源三合表.yima（年支/日支两组）；禄位=日干临官（通行禄诀表，B640 口径注记）。
 * 「父母早丧/子息必亏」为六亲事件语（非命主寿元域），verdict 保留原文。
 * 原文权威：docs/gj/txt/shenfeng_tongkao.txt L2951。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN, getTenGod, getGanzhiEmpty } from './bazi_engine';
import { CLASH_MAP } from '../constants.ts';
import { SANHE_TABLE } from './shensha_calc';

export interface LuoyiRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface LuoyiResult {
  rules: LuoyiRule[];
  citations: string[];
  ruleBasis: '神峰通考·络绎赋';
  coverageNote: string;
}

/** 日干临官禄位（通行禄诀：甲禄寅…癸禄子，与 CHANGSHENG_STAGES 临官一致） */
const LU_TABLE: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

/** 支→三合局组首 */
function zhiGroup(zhi: string): string {
  if (['申', '子', '辰'].includes(zhi)) return '申';
  if (['寅', '午', '戌'].includes(zhi)) return '寅';
  if (['巳', '酉', '丑'].includes(zhi)) return '巳';
  return '亥';
}

const WX_KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const TG_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

export function assessLuoyiLiuqin(chart: BaziChart): LuoyiResult {
  const rules: LuoyiRule[] = [];
  const citations: string[] = [];
  const dayGan = chart.day?.gan ?? '';
  const pillars = {
    year: chart.year, month: chart.month, day: chart.day, hour: chart.hour,
  };
  const zhuQi = (p?: { zhi: string }) => (p ? (ZHI_CANG_GAN[p.zhi]?.[0] ?? '') : '');
  const shiGan = pillars.hour?.gan ?? '';

  const push = (id: string, hit: boolean, verdict: string, reason: string, citation: string) => {
    rules.push({ id, hit, verdict, reason, citation: `${citation} ${verdict}` });
    if (hit) citations.push(citation);
  };

  // 1. 后煞克年，父母早丧——时干为日干七煞且克年干
  {
    const qiSha = getTenGod(dayGan, dayGan); // 占位不用
    void qiSha;
    const hourTG = shiGan ? getTenGod(dayGan, shiGan) : '';
    const keNian = shiGan && pillars.year?.gan ? WX_KE[TG_WX[shiGan]] === TG_WX[pillars.year.gan] : false;
    push('后煞克年', hourTG === '七杀' && keNian,
      '后煞克年，父母早丧', `时干${shiGan}${hourTG === '七杀' ? '为七杀' : '非七杀'}${keNian ? '且克年干' : ''}`, 'L2951');
  }
  // 2. 前煞克后，子息必亏——月干为七煞且克时干
  {
    const monthTG = pillars.month?.gan ? getTenGod(dayGan, pillars.month.gan) : '';
    const keHou = pillars.month?.gan && shiGan ? WX_KE[TG_WX[pillars.month.gan]] === TG_WX[shiGan] : false;
    push('前煞克后', monthTG === '七杀' && keHou,
      '前煞克后，子息必亏', `月干${pillars.month?.gan ?? ''}${monthTG === '七杀' ? '为七杀' : '非七杀'}${keHou ? '且克时干' : ''}`, 'L2951');
  }
  // 3. 马入妻宫，必得能家之妇——日支=驿马（年/日两组查 SANHE_TABLE）
  {
    const maYear = SANHE_TABLE.yima[zhiGroup(pillars.year?.zhi ?? '')];
    const maDay = SANHE_TABLE.yima[zhiGroup(pillars.day?.zhi ?? '')];
    const dayZhi = pillars.day?.zhi ?? '';
    push('马入妻宫', dayZhi === maYear || dayZhi === maDay,
      '马入妻宫，必得能家之妇', `日支${dayZhi}${dayZhi === maYear ? `=年组驿马(${maYear})` : dayZhi === maDay ? `=日组驿马(${maDay})` : '非驿马'}`, 'L2951');
  }
  // 4. 煞临子位，当招悖逆之儿——时支主气为七煞
  {
    const tg = getTenGod(dayGan, zhuQi(pillars.hour));
    push('煞临子位', tg === '七杀', '煞临子位，当招悖逆之儿', `时支主气${zhuQi(pillars.hour)}=${tg}`, 'L2951');
  }
  // 5. 禄入妻宫，食妻之禄——日支=日干禄位
  {
    const lu = LU_TABLE[dayGan] ?? '';
    push('禄入妻宫', pillars.day?.zhi === lu, '禄入妻宫，食妻之禄', `日干${dayGan}禄在${lu}，日支${pillars.day?.zhi ?? ''}`, 'L2951');
  }
  // 6. 印临子位，受子之荣——时支主气为正印
  {
    const tg = getTenGod(dayGan, zhuQi(pillars.hour));
    push('印临子位', tg === '正印', '印临子位，受子之荣', `时支主气${zhuQi(pillars.hour)}=${tg}`, 'L2951');
  }
  // 7. 枭居年位，破祖之基——年支主气为偏印
  {
    const tg = getTenGod(dayGan, zhuQi(pillars.year));
    push('枭居年位', tg === '偏印', '枭居年位，破祖之基', `年支主气${zhuQi(pillars.year)}=${tg}`, 'L2951');
  }
  // 8. 财宫月旺，得父资财——月支主气为正财/偏财
  {
    const tg = getTenGod(dayGan, zhuQi(pillars.month));
    push('财宫月旺', tg === '正财' || tg === '偏财', '财宫月旺，得父资财', `月支主气${zhuQi(pillars.month)}=${tg}`, 'L2951');
  }
  // 9. 食神暗见，人物丰肥——四支藏干含食神
  {
    const found: string[] = [];
    for (const [k, p] of Object.entries(pillars)) {
      for (const cg of ZHI_CANG_GAN[p?.zhi ?? ''] ?? []) {
        if (getTenGod(dayGan, cg) === '食神') found.push(`${k}藏${cg}`);
      }
    }
    push('食神暗见', found.length > 0, '食神暗见，人物丰肥', found.length ? found.join('、') : '藏干无食神', 'L2951');
  }
  // 10. 枭印重生，祖产飘荡——四支藏干偏印计数≥2
  {
    let cnt = 0;
    for (const p of Object.values(pillars)) {
      for (const cg of ZHI_CANG_GAN[p?.zhi ?? ''] ?? []) {
        if (getTenGod(dayGan, cg) === '偏印') cnt++;
      }
    }
    push('枭印重生', cnt >= 2, '枭印重生，祖产飘荡', `支藏偏印计数${cnt}（≥2 判重生）`, 'L2951');
  }
  // 11. 马落空亡，迁居飘泊——驿马支∈日旬空亡组（B1622 补全，单源 getGanzhiEmpty）
  {
    const kw = getGanzhiEmpty(dayGan, pillars.day?.zhi ?? '');
    const maYear = SANHE_TABLE.yima[zhiGroup(pillars.year?.zhi ?? '')];
    const maDay = SANHE_TABLE.yima[zhiGroup(pillars.day?.zhi ?? '')];
    const maSet = [...new Set([maYear, maDay])].filter(Boolean);
    const hitMa = maSet.filter((m) => kw.includes(m));
    push('马落空亡', hitMa.length > 0, '马落空亡，迁居飘泊',
      hitMa.length ? `驿马${hitMa.join('/')}落空亡（旬空${kw.join('')}）` : `驿马${maSet.join('/')}不落空亡（旬空${kw.join('')}）`, 'L2952');
  }
  // 12. 禄遭冲破，别土离乡——日干禄位支被四柱任一支六冲（单源 CLASH_MAP）
  {
    const lu = LU_TABLE[dayGan] ?? '';
    const allZhis = [pillars.year?.zhi, pillars.month?.zhi, pillars.day?.zhi, pillars.hour?.zhi].filter(Boolean) as string[];
    const chongSource = allZhis.find((z) => CLASH_MAP[z] === lu);
    push('禄遭冲破', !!chongSource, '禄遭冲破，别土离乡',
      chongSource ? `禄位${lu}被${chongSource}六冲（${CLASH_MAP[chongSource]}↔${lu}）` : `禄位${lu}未被冲`, 'L2952');
  }
  return {
    rules,
    citations: [...new Set(citations)],
    ruleBasis: '神峰通考·络绎赋',
    coverageNote: '限域实装 12 条（宫位×十神/神煞六亲判据+马落空亡/禄遭冲破联动）；「年干父支母」宫位亲属映射已在六亲说（B1601）覆盖',
  };
}
