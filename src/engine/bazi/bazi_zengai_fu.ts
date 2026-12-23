/**
 * B1957 憎爱赋第 1 批（三命通会·憎爱赋，flat @399760~401191，继善篇之前）
 * 语证（《三命通会》憎爱赋正文，六神篇之后、消息赋之前；赋体短句，取可计算句群实装）：
 * ①富莫富于纯粹——五行纯一（四柱干支主气同五行，如甲乙寅卯亥未皆木）
 * ②贵莫贵于秀实——天乙贵人在支+禄位在局（贵而有实）
 * ③日干旺而灾咎寡——身旺（通根+月令生扶）且四柱无冲刑
 * ④财命衰而惆怅多——身弱（无根+月不生）财多（财全柱≥3）
 * ⑤贫莫贫于战争——四柱两两相克交战（金木/水火交战干支各≥2）
 * ⑥贱莫贱于反伤——官星被伤（伤官透而官透，官被食伤反制）
 *
 * 口径（憎爱赋全部为「局象定性注记」，不评总分，诚实化标注）：
 * - 判据用可计算条件近似（五行纯一/贵人禄位/身旺弱/五行交战/伤官见官）；
 * - 赋中「文章锦绣贵马防于学堂」等文采性句与岁运句（「一岁吉凶凭于气运」段）不实装，verdict 诚实标注；
 * - 贵人表/羊刃表沿 bazi_liushen_pian.ts 口径（B1953/B1955 基础设施复用）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ZengAiHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface ZengAiReport {
  hits: ZengAiHit[];
  summary: string | null;
}

const ZA_WU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土',
  庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_ZHU_ZA: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const ZA_TIANGUI: Record<string, string[]> = {
  甲: ['丑', '未'], 乙: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'],
  戊: ['丑', '未'], 己: ['子', '申'], 庚: ['丑', '未'], 辛: ['寅', '午'],
  壬: ['卯', '巳'], 癸: ['卯', '巳'],
};
const ZA_LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
const ZA_SHENG: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const ZA_KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
// 十干十神映射（正/偏统一取「财」「官」「伤」）
const ZA_SHI: Record<string, { cai: string; pian: string; guan: string; sha: string; shang: string; shi: string }> = {
  甲: { cai: '己', pian: '戊', guan: '辛', sha: '庚', shang: '丁', shi: '丙' },
  乙: { cai: '戊', pian: '己', guan: '庚', sha: '辛', shang: '丙', shi: '丁' },
  丙: { cai: '辛', pian: '庚', guan: '癸', sha: '壬', shang: '己', shi: '戊' },
  丁: { cai: '庚', pian: '辛', guan: '壬', sha: '癸', shang: '戊', shi: '己' },
  戊: { cai: '癸', pian: '壬', guan: '乙', sha: '甲', shang: '辛', shi: '庚' },
  己: { cai: '壬', pian: '癸', guan: '甲', sha: '乙', shang: '庚', shi: '辛' },
  庚: { cai: '乙', pian: '甲', guan: '丁', sha: '丙', shang: '癸', shi: '壬' },
  辛: { cai: '甲', pian: '乙', guan: '丙', sha: '丁', shang: '壬', shi: '癸' },
  壬: { cai: '丁', pian: '丙', guan: '己', sha: '戊', shang: '乙', shi: '甲' },
  癸: { cai: '丙', pian: '丁', guan: '戊', sha: '己', shang: '甲', shi: '乙' },
};

// 引文常量（语料逐字）
const Q_FU = '富莫富于纯粹贫莫贫于战争贵莫贵于秀实贱莫贱于反伤';
const Q_WANG = '日干旺而灾咎寡财命衰而惆怅多';

/** 憎爱赋评估（独立并列，命中即登记；定性注记不评总分） */
export function assessZengAiFu(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): ZengAiReport {
  const empty: ZengAiReport = { hits: [], summary: null };
  const ss = ZA_SHI[dayGan];
  if (!ss || pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const tou = (g: string): number => gans.filter((x, i) => !(i === 2) && x === g).length;
  const cntAll = (g: string): number =>
    gans.filter((x) => x === g).length + zhis.filter((z) => ZHI_ZHU_ZA[z] === g).length;

  // 五行集合（干+支主气）
  const wuxingSet = new Set<string>();
  for (const g of gans) wuxingSet.add(ZA_WU[g]);
  for (const z of zhis) wuxingSet.add(ZA_WU[ZHI_ZHU_ZA[z]]);

  // 五行计数辅助（干+支主气）
  function wxCntPrecomputed(w: string, gs: string[], zs: string[]): number {
    let c = 0;
    for (const g of gs) if (ZA_WU[g] === w) c++;
    for (const z of zs) if (ZA_WU[ZHI_ZHU_ZA[z]] === w) c++;
    return c;
  }

  // 身旺弱（沿 liushen 口径：通根 or 月令生扶；B1957 放宽：月支主气与日主同五行=得令比肩也算）
  const ZHI_CANG: Record<string, string[]> = {
    子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'],
    辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'],
    未: ['己', '乙', '丁'], 申: ['庚', '壬', '戊'], 酉: ['辛'],
    戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
  };
  const hasRoot = zhis.some((z) => (ZHI_CANG[z] ?? []).includes(dayGan));
  const monthZhuWu = ZA_WU[ZHI_ZHU_ZA[monthZhi]];
  const monthShengWo =
    monthZhuWu === ZA_WU[dayGan] ||
    (ZHI_CANG[monthZhi] ?? []).some((cg) => ZA_WU[cg] === ZA_SHENG[ZA_WU[dayGan]]);
  const bodyWang = hasRoot || monthShengWo;

  const hits: ZengAiHit[] = [];

  // 五行交战对（金木/水火/木土——模块内共常量）
  const WAR_PAIRS: [string, string][] = [
    ['金', '木'], ['水', '火'], ['木', '土'],
  ];

  // ①富莫富于纯粹：一气成象（日主五行计数≥4 且无「克对双方均≥2」的交战——真交战归⑤战争条）
  const wuSelf = wxCntPrecomputed(ZA_WU[dayGan], gans, zhis);
  const wxCntPure: Record<string, number> = {};
  for (const g of gans) wxCntPure[ZA_WU[g]] = (wxCntPure[ZA_WU[g]] ?? 0) + 1;
  for (const z of zhis) {
    const w = ZA_WU[ZHI_ZHU_ZA[z]];
    wxCntPure[w] = (wxCntPure[w] ?? 0) + 1;
  }
  const noKeWar = !WAR_PAIRS.some(([a, b]) => {
    const ka = wxCntPure[a] ?? 0;
    const kb = wxCntPure[b] ?? 0;
    return ka >= 2 && kb >= 2;
  });
  if (wuSelf >= 4 && noKeWar) {
    hits.push({
      rank: '富莫富于纯粹',
      verdict: '富莫富于纯粹——五行纯一一气专旺，纯粹之命富之至也',
      quote: Q_FU,
    });
  }

  // ⑤贫莫贫于战争：五行交战（相克五行对：克方≥2 且被克方≥2——干支主气计）
  const wxCnt: Record<string, number> = {};
  for (const g of gans) wxCnt[ZA_WU[g]] = (wxCnt[ZA_WU[g]] ?? 0) + 1;
  for (const z of zhis) {
    const w = ZA_WU[ZHI_ZHU_ZA[z]];
    wxCnt[w] = (wxCnt[w] ?? 0) + 1;
  }
  const warHit = WAR_PAIRS.some(([a, b]) => {
    const ka = wxCnt[a] ?? 0;
    const kb = wxCnt[b] ?? 0;
    return ka >= 2 && kb >= 2;
  });
  if (warHit && wuxingSet.size >= 2) {
    hits.push({
      rank: '贫莫贫于战争',
      verdict: '贫莫贫于战争——五行交战克伐无序（金木/水火/木土各≥2 交战），战克纷争贫之至也',
      quote: Q_FU,
    });
  }

  // ②贵莫贵于秀实：天乙贵人在支+禄位在局（贵而有实）
  const guiZhis = ZA_TIANGUI[dayGan] ?? [];
  const guiIn = zhis.filter((z) => guiZhis.includes(z)).length;
  const luZhi = ZA_LU[dayGan];
  const luIn = luZhi && zhis.includes(luZhi);
  if (guiIn >= 1 && luIn) {
    hits.push({
      rank: '贵莫贵于秀实',
      verdict: '贵莫贵于秀实——天乙贵人在支又得禄位居局，贵而有实秀而实也',
      quote: Q_FU,
    });
  }

  // ⑥贱莫贱于反伤：伤官透而官透（官被伤官反制——「反伤」）
  if (tou(ss.shang) >= 1 && (tou(ss.guan) + tou(ss.sha)) >= 1) {
    hits.push({
      rank: '贱莫贱于反伤',
      verdict: '贱莫贱于反伤——官煞透干而伤官同透反制其官，反伤之格贱之基也',
      quote: Q_FU,
    });
  }

  // ③日干旺而灾咎寡：身旺（通根+月令生扶双重）且四柱地支无冲（六冲对）
  const CHONG: Record<string, string> = {
    子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
    卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
  };
  const hasChong = zhis.some((z, i) =>
    zhis.some((z2, j2) => i !== j2 && CHONG[z] === z2),
  );
  if (hasRoot && monthShengWo && !hasChong) {
    hits.push({
      rank: '日干旺而灾咎寡',
      verdict: '日干旺而灾咎寡——通根得月生扶且四柱无冲刑，身旺自稳灾咎自然稀少',
      quote: Q_WANG,
    });
  }

  // ④财命衰而惆怅多：身弱（无根+月不生）财多（财全柱≥3）
  const caiAll = cntAll(ss.cai) + cntAll(ss.pian);
  if (!hasRoot && !monthShengWo && caiAll >= 3) {
    hits.push({
      rank: '财命衰而惆怅多',
      verdict: '财命衰而惆怅多——身弱财多力不能任，惆怅忧疑之象（衣食奔波旺处遭尅）',
      quote: Q_WANG,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '憎爱赋（定性注记不评总分）：富莫富于纯粹/贫莫贫于战争/贵莫贵于秀实/贱莫贱于反伤/日干旺而灾咎寡/财命衰而惆怅多';
  return { hits, summary };
}
