// ===================================================================
// B1843（三百九十七）《三命通会·论偏财》实装
// 语料：docs/gj/txt/sanming_tonghui.txt L1681~L1701。
// 判定链：小格 5 条（年上偏财/月上偏财/纳音天财鬼财/禄命身三等
// 财库/嵗制月建）→ 主纲 8 线 → fallback 人格总纲。
// 语证红线：判定语均含语料原文括注；简化实现处诚实标注。
// ===================================================================
import type { PillarLite } from './bazi_wuxing_shidi';
import { getNayinElement } from './bazi_nayin';
import { getNayin } from './bazi_nayin';
import { XUN_KONGWANG } from './bazi_kongwang.ts';

export interface PianCaiHit {
  /** 命中小格名；主纲命中为 '*' */
  grid: string;
  verdict: string;
  /** 语料原文（压缩空白） */
  quote: string;
}

interface PianCaiRule {
  grid: string;
  test: (ps: PillarLite[], dayGan: string, monthZhi: string) => boolean;
  verdict: string;
  quote: string;
}

const ganOf = (ps: PillarLite[], g: string): boolean => ps.some(p => p.gan === g);
const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

// ── 映射表 ─────────────────────────────────────────────
/** 偏财干（同性所克） */
const PC_CAI: Record<string, string> = {
  '甲': '戊', '乙': '己', '丙': '庚', '丁': '辛', '戊': '壬',
  '己': '癸', '庚': '甲', '辛': '乙', '壬': '丙', '癸': '丁',
};
/** 偏财干禄位支（甲见戊→戊禄巳；语料「甲见戊乙见巳」双口径合并） */
const PC_CAI_LU: Record<string, string> = {
  '甲': '巳', '乙': '巳', '丙': '申', '丁': '申', '戊': '亥',
  '己': '亥', '庚': '寅', '辛': '卯', '壬': '巳', '癸': '午',
};
/** 偏财五行支集（偏财五行所属地支：禄位+库+方局） */
const PC_CAI_ZHI: Record<string, string[]> = {
  '甲': ['辰', '戌', '丑', '未', '巳', '午'], '乙': ['辰', '戌', '丑', '未', '巳', '午'],
  '丙': ['申', '酉', '戌', '丑'], '丁': ['申', '酉', '戌', '丑'],
  '戊': ['亥', '子', '辰'], '己': ['亥', '子', '辰'],
  '庚': ['寅', '卯', '未', '辰'], '辛': ['寅', '卯', '未', '辰'],
  '壬': ['巳', '午', '未'], '癸': ['巳', '午', '未'],
};
const PC_BI: Record<string, string> = {
  '甲': '甲', '乙': '乙', '丙': '丙', '丁': '丁', '戊': '戊',
  '己': '己', '庚': '庚', '辛': '辛', '壬': '壬', '癸': '癸',
};
const PC_JIE: Record<string, string> = {
  '甲': '乙', '乙': '甲', '丙': '丁', '丁': '丙', '戊': '己',
  '己': '戊', '庚': '辛', '辛': '庚', '壬': '癸', '癸': '壬',
};
const PC_GUAN: Record<string, string> = {
  '甲': '辛', '乙': '庚', '丙': '癸', '丁': '壬', '戊': '乙',
  '己': '甲', '庚': '丁', '辛': '丙', '壬': '己', '癸': '戊',
};
/** 五合表（天财判定：日干与纳音财干五合→合化真金之类） */
const PC_WUHE: Record<string, string> = {
  '甲': '己', '己': '甲', '乙': '庚', '庚': '乙', '丙': '辛',
  '辛': '丙', '丁': '壬', '壬': '丁', '戊': '癸', '癸': '戊',
};
/** 旬空支表（B1871 单源：自 bazi_kongwang.ts import，原本地复制表删） */
/** 五行墓库 */
const MU_KU: Record<string, string> = { '木': '未', '火': '戌', '金': '丑', '水': '辰', '土': '辰' };
/** 干→五行 */
const GAN_WUXING: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
};
/** 支→五行（主气） */
const ZHI_WUXING: Record<string, string> = {
  '寅': '木', '卯': '木', '巳': '火', '午': '火', '申': '金', '酉': '金',
  '亥': '水', '子': '水', '辰': '土', '戌': '土', '丑': '土', '未': '土',
};
/** 五行相克：A 克 B */
const KE: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

/** 日主身旺粗判（月支禄/刃或干透比劫≥2） */
function pcStrong(ps: PillarLite[], dayGan: string, monthZhi: string): boolean {
  const lu: Record<string, string> = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
  const ren: Record<string, string | undefined> = { '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子' };
  if ([lu[dayGan], ren[dayGan]].filter(Boolean).includes(monthZhi)) return true;
  const peers = ps.filter(p => p.gan === dayGan || p.gan === PC_JIE[dayGan]).length - 1;
  return peers >= 2;
}

/** 五行→墓库支是否在柱 */
function muInPillars(ps: PillarLite[], wx: string): boolean {
  const mu = MU_KU[wx];
  return !!mu && ps.some(p => p.zhi === mu);
}

// ── 小格条件条（first-match 语序）──────────────────────
export const PC_RULES: PianCaiRule[] = [
  // 1. 年上偏财：年干透偏财+月令生旺（月支∈偏财支集）→受伯叔祖考产业/外祖恩养
  {
    grid: '年上偏财',
    test: (ps, dg, mz) => ps[0]?.gan === PC_CAI[dg] && (PC_CAI_ZHI[dg] ?? []).includes(mz),
    verdict: '年上偏财生旺月令、柱中通气，主受伯叔祖考产业丰隆，或外祖产业恩养——大要日主兴隆、财星生旺，运向财旺之乡发福',
    quote: '年上偏财生旺月令柱中通气主受伯叔祖考产防丰隆或外祖产业恩养大要日主兴隆财星生旺运向财旺之乡发福',
  },
  // 2. 月上偏财（通明赋）：月干透偏财+无劫败（比肩劫财不透）→富甲人间
  {
    grid: '月上偏财',
    test: (ps, dg) => ps[1]?.gan === PC_CAI[dg] && !ganOf(ps, PC_BI[dg] === dg ? '\u0000' : PC_BI[dg]) && !ganOf(ps, PC_JIE[dg]),
    verdict: '月上偏财无劫无败，富甲人间——偏财月令所带最重，不宜柱中多逢',
    quote: '通明赋云月上偏财无刼无败富甲人间…偏财月令所带最重不宜柱中多逢',
  },
  // 3. 纳音天财/鬼财：日柱纳音克 X 行，X 干透他柱；日干与 X 干五合→天财，否则→鬼财
  {
    grid: '纳音天财鬼财',
    test: (ps, dg) => {
      const day = ps[2];
      if (!day) return false;
      const nyWx = GAN_WUXING[dg]; // 简化：以日干五行代日柱纳音五行（语例乙亥纳音火=日干乙五行木?不符——改真纳音）
      void nyWx;
      const ny = getNayin(day.gan + day.zhi);
      const nyEl = getNayinElement(ny);
      if (!nyEl) return false;
      const keTarget = KE[nyEl]; // 纳音所克之行（火克金→金为纳音之财）
      if (!keTarget) return false;
      // 他柱透出被纳音所克之干（=纳音之财干）
      const caiGan = TIANGAN.find(g => GAN_WUXING[g] === keTarget);
      if (!caiGan) return false;
      return ps.some((p, i) => i !== 2 && p.gan === caiGan);
    },
    verdict: '天财主富足优逸（日干与财干五合，合化真情）；纳音反制克干头为鬼财，主一生得世财，或为豪猾胥吏起家；更带辰戌丑未，主为艺术大获世财',
    quote: '如乙亥人月日时中见庚乙亥纳音火乙庚真金干头自是财也此名天财主富足优逸若纳音反制尅干头…此名鬼财主一生得世财或为豪猾胥吏起家…更带辰戌丑未主为艺术大获世财',
  },
  // 4. 禄命身三等财库：禄干财墓/命支财墓/身（纳音）财墓任一在柱
  {
    grid: '禄命身三等财库',
    test: (ps, dg) => {
      const day = ps[2];
      if (!day) return false;
      const luWx = GAN_WUXING[dg];
      const keLu = KE[luWx];
      if (keLu && muInPillars(ps, keLu)) return true; // 禄财库
      const mingWx = ZHI_WUXING[day.zhi];
      const keMing = KE[mingWx];
      if (keMing && muInPillars(ps, keMing)) return true; // 命财库
      const ny = getNayin(day.gan + day.zhi);
      const shenWx = getNayinElement(ny);
      const keShen = shenWx ? KE[shenWx] : undefined;
      return !!keShen && muInPillars(ps, keShen); // 身财库
    },
    verdict: '禄命身三等财库，主财产丰盈，少年辛苦渐老成遂——甲子金人：甲禄属木克土、土墓在辰为禄财库；子命属水克火、火墓在戌为命财库；金身克木、木墓在未为身财库',
    quote: '又曰禄命身三等财库如甲子金甲为禄属木木尅土故土为禄财土墓在辰是为禄财库也…主财产丰盈少年辛苦渐老成遂',
  },
  // 5. 嵗制月建：年干五行克月支五行（甲乙人在辰戌丑未/丙丁人在申酉等）→职位崇高
  {
    grid: '嵗制月建',
    test: (ps, _dg, mz) => {
      const yGan = ps[0]?.gan;
      if (!yGan) return false;
      return KE[GAN_WUXING[yGan]] === ZHI_WUXING[mz];
    },
    verdict: '嵗制月建（甲乙人在辰戌丑未、丙丁人在申酉等类），主职位崇高、印绶显赫；若身衰不能克财，翻成损气',
    quote: '有嵗制月建如甲乙人在辰戌丑未丙丁人在申酉等类若人遇之主职位崇髙印绶显赫若身衰不能尅财…翻成损气',
  },
];

/**
 * B1843 论偏财主纲：assessPianCai(pillars, dayGan, monthZhi, dayZhi)
 * 判定序：小格 5 条（PC_RULES first-match）→ 主纲 8 线 → fallback。
 */
export function assessPianCai(ps: PillarLite[], dayGan: string, monthZhi: string, dayZhi: string): PianCaiHit | null {
  if (!dayGan || ps.length < 3) return null;
  const cai = PC_CAI[dayGan];
  if (!cai) return null;

  // 一、小格先行
  for (const rule of PC_RULES) {
    try {
      if (rule.test(ps, dayGan, monthZhi)) {
        return { grid: rule.grid, verdict: rule.verdict, quote: rule.quote };
      }
    } catch {
      /* 单格异常不阻断主纲 */
    }
  }

  const caiCount = ps.filter(p => p.gan === cai).length;
  const hasBiJie = ganOf(ps, PC_JIE[dayGan]) || ps.filter((p, i) => i !== 2 && p.gan === PC_BI[dayGan]).length > 0;
  const hasGuan = ganOf(ps, PC_GUAN[dayGan]);
  const strong = pcStrong(ps, dayGan, monthZhi);
  const caiShown = caiCount > 0;
  const caiZhiIn = (PC_CAI_ZHI[dayGan] ?? []).some(z => ps.some(p => p.zhi === z));

  // 二、主纲线
  // 0. 年月带财+时逢劫败→先富后贫（特定于年月祖财，先于泛分夺线）
  {
    const ymCai0 = ps[0]?.gan === cai || ps[1]?.gan === cai;
    if (ymCai0 && caiShown && hasBiJie) {
      return {
        grid: '*',
        verdict: '年月带财而时逢劫败、运临败地，晚年祖财破尽、终身困穷，先富后贫',
        quote: '若生时不得地或有刼败更运临防地晚年祖财破尽终身困穷先富后贫',
      };
    }
  }
  // 1. 比劫分夺+柱无官星→祸患百出（官星制比劫护财）
  if (caiShown && hasBiJie && !hasGuan) {
    return {
      grid: '*',
      verdict: '偏财乃众人之财，切忌兄弟姊妹分夺，柱无官星（制比劫）则祸患百出——唯怕分夺，一名孤辰一名逐马，主克妻害子破财贫薄，又防阴贼小人同类相伤',
      quote: '非妻所带乃众人之财也切忌有姊妹兄弟分夺柱无官星祸患百出…最怕刼败比肩…一名孤辰一名逐马主尅妻害子破财贫薄又防阴贼小人同类相伤',
    };
  }
  // 2. 财落空亡→官将不成财将不住
  {
    const xun = getXunKong(ps, dayGan, dayZhi);
    const kw = XUN_KONGWANG[xun] ?? [];
    const caiLu = PC_CAI_LU[dayGan];
    const caiKong = kw.includes(caiLu) || kw.some(z => (PC_CAI_ZHI[dayGan] ?? []).includes(z) && ps.some(p => p.zhi === z));
    if (caiShown && caiKong) {
      return {
        grid: '*',
        verdict: '偏财落空亡——官将不成、财将不住；偏财好出亦不惧藏，唯怕分夺及落空亡，有一于此皆不吉',
        quote: '经曰偏财好出亦不惧藏唯怕分夺及落空亡有一于此官将不成财将不住',
      };
    }
  }
  // 3. 财盛身弱→不能胜任（脱财/惹灾生）
  if (!strong && (caiCount >= 2 || (caiCount >= 1 && caiZhiIn))) {
    return {
      grid: '*',
      verdict: '财盛身势无力不能胜任——元用偏财身旺发财、身旺脱财；财多身弱惹灾生，纵财多无往不利亦恐自不能任',
      quote: '但恐身势无力不能胜任…元用正财身旺发财元用偏财身旺脱财…财多身弱惹灾生',
    };
  }
  // 4. 财旺生官/柱带官星+身旺→一遇官乡发福（好命）
  if (strong && hasGuan) {
    return {
      grid: '*',
      verdict: '偏财得地不止财丰亦能旺官，以财盛自生官，运行旺相福禄俱臻，一遇官乡便可发福；柱中原带官星便作好命看',
      quote: '若是得地不止财丰亦能旺官以财盛自生官运行旺相福禄俱臻一遇官乡便可发福如柱中原带官星便作好命看',
    };
  }
  // 5. 身旺财旺无官→趋求商贾之人（惊神赋）+偏财重实其福则厚
  if (strong && (caiCount >= 2 || caiZhiIn)) {
    return {
      grid: '*',
      verdict: '偏财身旺趋求商贾之人——偏正二财喜忌大同，唯有喜官星不喜官星小异；有正财不若有偏财，偏财重实其福则厚',
      quote: '惊神赋云偏财身旺趂求商贾之人…偏正二财喜忌大同唯有喜官星不喜官星小异有正财不若有偏财偏财重实其福则厚',
    };
  }
  // 6a. 年月无财日时带财无劫败→自家成立中晚大发
  if (caiShown && !hasBiJie) {
    const ymCai = ps[0]?.gan === cai || ps[1]?.gan === cai;
    if (!ymCai) {
      return {
        grid: '*',
        verdict: '年月本无财而日时带财，别无劫败冲克，主自家成立、中晚之年大发',
        quote: '若年月本无日时带财别无刼败冲尅则主自家成立中晚之年大发',
      };
    }
  }
  // 7. 财多身弱少年休败→百不如意中末勃兴（三合助我）
  if (caiCount >= 2 && !strong) {
    return {
      grid: '*',
      verdict: '柱中财多身弱，少年又经休败之地，多事频并百不如意；中末年后忽临父母之地或三合可以助我，则勃然而兴',
      quote: '若柱中财多身弱少年又经休败之地多事频并百不如意中末年后忽临父母之地或三合可以助我则勃然而兴',
    };
  }
  // fallback：人格总纲（相心赋+古歌）
  return {
    grid: '*',
    verdict: '偏财透露，轻财好义、爱人趋奉，慷慨不甚吝财与人有情而多诈；好说是非、嗜酒贪花——偏财格遇最难明，日旺却从高路行；出现偏财少爱正妻多爱妾；偏财能益算延年',
    quote: '偏财格主人慷慨不甚吝财与人有情而多诈…相心赋云偏财透露轻财好义爱人趋奉好说是非嗜酒贪花…千里马云出现偏财少爱正妻多爱妾…奥防云偏财能益算延年',
  };
}

/** 旬名（甲X）推算（与 bazi_kongwang.getXunName 同法，避免循环依赖） */
function getXunKong(ps: PillarLite[], dayGan: string, dayZhi: string): string {
  void ps;
  const gIdx = TIANGAN.indexOf(dayGan);
  const zIdx = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].indexOf(dayZhi ?? '');
  if (gIdx === -1 || zIdx === -1) return '甲子';
  return '甲' + ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(zIdx - gIdx + 12) % 12];
}
