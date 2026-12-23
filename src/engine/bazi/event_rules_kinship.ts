/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字六亲类事件规则表（目标一「六亲与事件对应」补全，2026-09）
 *
 * 宫位六亲取法（古籍依据）：
 * - 《渊海子平》论六亲：年柱为祖辈/父母位（年干为父、年支为母宫）、
 *   月柱为兄弟/父母宫、日支为配偶宫（另表）、时柱为子女宫
 * - 《三命通会》论六亲：父母看年月、兄弟看月柱、子女看时柱
 * - 十神对应：正印为母、偏财为父（男命）、正财为妻/父（异文取通行）、
 *   比肩劫财为兄弟、食神伤官为子女
 * - 女命子星取法（B103 溯源标注）：本规则以食神为子（《三命通会》卷十论女命
 *   「食神得地子利也」「食为子息」）；《渊海子平》另有「伤官是子食神是女」异文
 *   （版本分歧，静态分析 bazi_female_analysis 采用《渊海》口径，两处各按古籍可溯源）
 *
 * 流年触发条件（诚实化：输出"可能/概率"口径）：
 * - 父母事件：流年冲/刑父母宫位（年柱），或偏财（父）/正印（母）星受流年冲克
 * - 兄弟事件：流年冲月柱（兄弟宫），或比劫星受流年合冲
 * - 子女事件：流年冲时柱（子女宫），或食伤星受流年冲克
 *
 * developer_note：六亲事件为概率性推演（亲属健康/关系变动等），
 * 非必然断言；宫位六亲为通行取法，个别派系以星宫互易，登记不臆改。
 */
import type { BaziEventRule, BaziEventContext } from './event_rule_common.ts';
import { CHANGSHENG_START } from '../constants.ts';
import {
  isChong, isSanXing, isGanChong, getShiShen, isLiuhe, SANHE,
} from './event_rule_common.ts';

/** 仲神（子午卯酉）——半合成立需含仲神（B1165，子平真铨口径） */
const ZHONGSHEN = ['子', '午', '卯', '酉'];

const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;

/** B1166：天干十二长生墓支（由 constants.CHANGSHENG_START 单源推得，B741 起点表） */
function muXingMuZhi(gan: string): string | undefined {
  const conf = CHANGSHENG_START[gan];
  if (!conf) return undefined;
  const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
  // 长生起点在 ZHI 中的序位，顺/逆行第 8 步（墓）
  const startIdx = ZHI.indexOf(conf.startZhi as (typeof ZHI)[number]);
  const muIdx = (startIdx + conf.direction * 8 + 24) % 12;
  return ZHI[muIdx];
}

/** B1241：子女星临官/帝旺支（《三命通会·论行运》「到临官帝旺主……发福进财生子骨肉之庆」）。
 * 子星取法：男命七杀为子、正官为女（《论子息》），无杀以官；女命食神为子、伤官为女。
 * 十二长生由 CHANGSHENG_START 单源（B741，阴阳分顺逆）步进 3/4 推得。 */
function ziXingLinWangZhi(dayGan: string, sex: 'male' | 'female'): { lin: string; wang: string; star: string } | undefined {
  const want = sex === 'female' ? ['食神', '伤官'] : ['七杀', '正官'];
  const starGan = TIAN_GAN.find((g) => getShiShen(dayGan, g) === want[0])
    ?? TIAN_GAN.find((g) => getShiShen(dayGan, g) === want[1]);
  if (!starGan) return undefined;
  const conf = CHANGSHENG_START[starGan];
  if (!conf) return undefined;
  const ZHI_LW = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
  const startIdx = ZHI_LW.indexOf(conf.startZhi as (typeof ZHI_LW)[number]);
  if (startIdx < 0) return undefined;
  const at = (step: number) => ZHI_LW[(startIdx + conf.direction * step + 24) % 12];
  return { lin: at(3), wang: at(4), star: starGan };
}


/** 流年地支冲原局某柱地支 */
function chongZhu(ctx: BaziEventContext, zhi: string | undefined): boolean {
  return !!zhi && isChong(ctx.yearZhi, zhi);
}

/** 流年地支刑原局某柱地支 */
function xingZhu(ctx: BaziEventContext, zhi: string | undefined): boolean {
  return !!zhi && isSanXing(ctx.yearZhi, zhi);
}

/** 六亲星（十神）受流年天干冲克 */
function qinStarChong(ctx: BaziEventContext, wantShiShen: string): boolean {
  // 原局四柱中找 wantShiShen 天干，看是否被流年干冲（天干相冲：同性相克）
  const pillars = [ctx.chart.year, ctx.chart.month, ctx.chart.day, ctx.chart.hour];
  for (const p of pillars) {
    if (!p) continue;
    if (getShiShen(ctx.dayGan, p.gan) === wantShiShen && isGanChong(ctx.yearGan, p.gan)) return true;
  }
  return false;
}

/** 原局某十神是否透干（如食伤透干→子女位有星） */
function hasShiShenTou(ctx: BaziEventContext, want: string): boolean {
  const pillars = [ctx.chart.year, ctx.chart.month, ctx.chart.day, ctx.chart.hour];
  return pillars.some((p) => p && getShiShen(ctx.dayGan, p.gan) === want);
}

export const KINSHIP_EVENT_RULES: BaziEventRule[] = [
  // ── 父母事件（年柱为父母宫，印为母/财为父） ──
  {
    id: 'bazi_kinship_01',
    eventType: 'PARENT_EVENT',
    title: '父母宫逢冲（年柱受流年冲）',
    baseProbability: 0.45,
    source: '《渊海子平》·论六亲：年柱为祖辈父母位',
    description: '流年地支冲年柱（父母宫），主父母宫位动荡，长辈健康或家庭关系有变动之象。',
    check: (ctx) => chongZhu(ctx, ctx.chart.year?.zhi),
    getEvidence: (ctx) => [
      `流年【${ctx.yearZhi}】冲年柱【${ctx.chart.year.zhi}】，父母宫位受冲`,
    ],
  },
  {
    id: 'bazi_kinship_02',
    eventType: 'PARENT_EVENT',
    title: '母星（正印）受流年冲克',
    baseProbability: 0.4,
    source: '《三命通会》·论印绶：正印为母',
    description: '流年天干冲克原局正印（母星），母缘或长辈印星受制，需留意长辈安康。',
    check: (ctx) => qinStarChong(ctx, '正印'),
    getEvidence: (ctx) => [
      `流年【${ctx.yearGan}】冲克原局正印（母星），印星受制`,
    ],
  },
  {
    id: 'bazi_kinship_03',
    eventType: 'PARENT_EVENT',
    title: '父星（偏财）受流年冲克',
    baseProbability: 0.4,
    source: '《三命通会》·论偏财：男命偏财为父',
    description: '流年天干冲克原局偏财（父星），父缘或财星受制，长辈安康与家财需并察。',
    check: (ctx) => qinStarChong(ctx, '偏财'),
    getEvidence: (ctx) => [
      `流年【${ctx.yearGan}】冲克原局偏财（父星），父星受制`,
    ],
  },

  // ── 兄弟事件（月柱为兄弟宫） ──
  {
    id: 'bazi_kinship_04',
    eventType: 'SIBLING_EVENT',
    title: '兄弟宫逢冲（月柱受流年冲）',
    baseProbability: 0.45,
    source: '《渊海子平》·论六亲：月柱为兄弟宫',
    description: '流年地支冲月柱（兄弟宫），兄弟姊妹宫位动荡，手足关系或合作事务有变动之象。',
    check: (ctx) => chongZhu(ctx, ctx.chart.month?.zhi),
    getEvidence: (ctx) => [
      `流年【${ctx.yearZhi}】冲月柱【${ctx.chart.month.zhi}】，兄弟宫位受冲`,
    ],
  },
  {
    id: 'bazi_kinship_05',
    eventType: 'SIBLING_EVENT',
    title: '比劫星受流年冲克',
    baseProbability: 0.4,
    source: '《三命通会》·论比劫：比肩劫财为兄弟',
    description: '流年天干冲克原局比劫（兄弟星），手足星受制，兄弟际遇或同辈合作有变动。',
    check: (ctx) => qinStarChong(ctx, '比肩') || qinStarChong(ctx, '劫财'),
    getEvidence: (ctx) => [
      `流年【${ctx.yearGan}】冲克原局比劫（兄弟星）`,
    ],
  },

  // ── 子女事件（时柱为子女宫，食伤为子女星） ──
  {
    id: 'bazi_kinship_06',
    eventType: 'CHILD_RISK',
    title: '子女宫逢冲（时柱受流年冲）',
    baseProbability: 0.4,
    source: '《渊海子平》·论六亲：时柱为子女宫',
    description: '流年地支冲时柱（子女宫），子女宫位动荡，子息际遇或孕育之事有波动之象。',
    check: (ctx) => chongZhu(ctx, ctx.chart.hour?.zhi),
    getEvidence: (ctx) => [
      `流年【${ctx.yearZhi}】冲时柱【${ctx.chart.hour.zhi}】，子女宫位受冲`,
    ],
  },
  {
    id: 'bazi_kinship_07',
    eventType: 'CHILD_RISK',
    title: '食伤星受流年冲克',
    baseProbability: 0.4,
    source: '《三命通会》·论食伤：食神伤官为子女星',
    description: '流年天干冲克原局食伤（子女星），子息星受制，生育/子女际遇需留意。',
    check: (ctx) => qinStarChong(ctx, '食神') || qinStarChong(ctx, '伤官'),
    getEvidence: (ctx) => [
      `流年【${ctx.yearGan}】冲克原局食伤（子女星）`,
    ],
  },
  {
    id: 'bazi_kinship_08',
    eventType: 'BIRTH_SIGNAL',
    title: '流年引动子女星（添丁信号）',
    baseProbability: 0.5,
    source: '《三命通会》·论食伤：食伤为子女，流年食伤透出或合动子女星主添丁（女命口径）；同书·论子息「男命以官杀为子」（语证单源 shishen_dedi.ts B741 已引）——B1240 补男命流年官杀透干判据',
    description: '流年天干为食神/伤官（流年子女星透出）或流年干与日主五合（合动子女星），主孕育添丁之象。B1240 补男命分支：流年干为正官/七杀（男命子女星透出，《三命通会·论子息》「男命以官杀为子」）→ 添丁信号（毛例 1923 癸亥·丁之七杀、鲁迅例 1929 己巳·壬之正官对拍召回）。原局食伤透干仅作证据加持（B1164 据真实命例对拍修正：原「原局透干硬门」于已核真值命例召回为 0，且所引源文无双透硬门依据——《三命通会》行运篇径以「行运临官帝旺发福生子」论添丁于行运层面）。',
    check: (ctx) => {
      // B1164 主判据（源文口径）：女命流年干为食伤（子女星透出）→ 添丁信号
      const yearShiShen = getShiShen(ctx.dayGan, ctx.yearGan);
      if (yearShiShen === '食神' || yearShiShen === '伤官') return true;
      // B1240 男命分支（女命维持食伤口径）：流年干为官杀=男命子女星透出（女命官杀为夫星，不作子女判据）
      if (ctx.sex !== 'female' && (yearShiShen === '正官' || yearShiShen === '七杀')) return true;
      // B1241 行运分支：《三命通会·论行运》「到临官帝旺主……发福进财生子骨肉之庆」——
      // 流年支/大运支为子女星临官/帝旺之地（毛例 1923 亥=癸帝旺、1936 子=癸临官召回；鲁迅例 1929 巳=戊临官）
      const zw = ziXingLinWangZhi(ctx.dayGan, ctx.sex);
      if (zw && (ctx.yearZhi === zw.lin || ctx.yearZhi === zw.wang || ctx.dayunZhi === zw.lin || ctx.dayunZhi === zw.wang)) return true;
      // 或流年干与日主五合（甲己/乙庚/丙辛/丁壬/戊癸）→ 合动子女星
      const wuhe: Record<string, string> = {
        '甲': '己', '己': '甲', '乙': '庚', '庚': '乙',
        '丙': '辛', '辛': '丙', '丁': '壬', '壬': '丁',
        '戊': '癸', '癸': '戊',
      };
      return wuhe[ctx.yearGan] === ctx.dayGan;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const yearShiShen = getShiShen(ctx.dayGan, ctx.yearGan);
      if (yearShiShen === '食神' || yearShiShen === '伤官') ev.push(`流年【${ctx.yearGan}】为${yearShiShen}，流年子女星透出引动`);
      if (ctx.sex !== 'female' && (yearShiShen === '正官' || yearShiShen === '七杀')) ev.push(`流年【${ctx.yearGan}】为${yearShiShen}，男命子女星（官杀）透出引动（《三命通会·论子息》男命以官杀为子）`);
      // B1164：原局食伤透干降为证据加持（不再硬门）——双透时明示
      if (hasShiShenTou(ctx, '食神') || hasShiShenTou(ctx, '伤官')) ev.push(`原局食伤（子女星）亦透干，双透加持`);
      const wuhe: Record<string, string> = {
        '甲': '己', '己': '甲', '乙': '庚', '庚': '乙',
        '丙': '辛', '辛': '丙', '丁': '壬', '壬': '丁',
        '戊': '癸', '癸': '戊',
      };
      if (wuhe[ctx.yearGan] === ctx.dayGan) ev.push(`流年【${ctx.yearGan}】与日主【${ctx.dayGan}】天干五合，合动子女星`);
      const zwEv = ziXingLinWangZhi(ctx.dayGan, ctx.sex);
      if (zwEv && (ctx.yearZhi === zwEv.lin || ctx.yearZhi === zwEv.wang)) ev.push(`流年【${ctx.yearZhi}】为子女星【${zwEv.star}】之${ctx.yearZhi === zwEv.lin ? '临官' : '帝旺'}地（《三命通会·论行运》临官帝旺主生子之庆）`);
      else if (zwEv && (ctx.dayunZhi === zwEv.lin || ctx.dayunZhi === zwEv.wang)) ev.push(`大运【${ctx.dayunZhi}】为子女星【${zwEv.star}】之${ctx.dayunZhi === zwEv.lin ? '临官' : '帝旺'}地（《三命通会·论行运》）`);
      return ev;
    },
  },
  {
    id: 'bazi_kinship_10',
    eventType: 'PARENT_EVENT',
    title: '母星（正印）入墓于流年',
    baseProbability: 0.4,
    source: '《三命通会》·论印绶忌「死墓辰戌」：印绶忌死墓；十二长生墓支由 CHANGSHENG_START 单源推得（B741）',
    description: '流年支为原局透干正印（母星）之十二长生墓支 → 母星入墓之象，主母星受损（B1166 实装；毛例 1919 己未：丁日主正印甲木墓于未，母文素勤本年卒；对拍真值命中）.',
    check: (ctx) => {
      const yinGan = TIAN_GAN.find((g) => getShiShen(ctx.dayGan, g) === '正印');
      if (!yinGan || !ctx.yearZhi) return false;
      // 母星须显（原局透干：年/月/时干含印星）
      const tou = [ctx.chart.month?.gan, ctx.chart.year?.gan, ctx.chart.hour?.gan].includes(yinGan);
      if (!tou) return false;
      return muXingMuZhi(yinGan) === ctx.yearZhi;
    },
    getEvidence: (ctx) => {
      const yinGan = TIAN_GAN.find((g) => getShiShen(ctx.dayGan, g) === '正印');
      if (!yinGan) return [];
      return [`日主【${ctx.dayGan}】正印【${yinGan}】为母星，流年【${ctx.yearZhi}】为其十二长生墓支，母星入墓`];
    },
  },
  {
    eventType: 'BIRTH_SIGNAL',
    id: 'bazi_kinship_09',
    title: '岁运与命局三合六合（孕产之庆）',
    baseProbability: 0.35,
    source: '《三命通会》引《五行要论》：凡大小二运与岁命三合六合者主有孕生男女之庆；宫位本源《三命指迷》：时为子息之宫',
    description: '流年地支与原局四支（含子息宫时支）成三合（全/半合，半合需含仲神子午卯酉）或六合，主孕育添丁之庆（B1165 实装，毛泽东/鲁迅真值对拍：1936 子辰半合、1940 辰酉六合、1929 巳酉半合均命中）.',
    check: (ctx) => {
      const yz = ctx.yearZhi;
      const branches = [ctx.chart.year?.zhi, ctx.chart.month?.zhi, ctx.chart.day?.zhi, ctx.chart.hour?.zhi].filter(Boolean) as string[];
      if (!yz || branches.length === 0) return false;
      // 六合（含子息宫时支引动）
      if (branches.some((b) => isLiuhe(yz, b))) return true;
      // 三合：全合或半合（半合需含仲神）
      const group = SANHE.find(([a, b, c]) => a === yz || b === yz || c === yz);
      if (!group) return false;
      const members = [group[0], group[1], group[2]].filter((b) => b !== yz);
      const present = members.filter((b) => branches.includes(b));
      if (present.length >= 2) return true; // 全合
      const zhong = members.find((b) => ZHONGSHEN.includes(b));
      if (present.length >= 1 && (ZHONGSHEN.includes(yz) || (zhong && present.includes(zhong)))) return true; // 半合含仲神
      return false;
    },
    getEvidence: (ctx) => {
      const yz = ctx.yearZhi;
      const branches = [ctx.chart.year?.zhi, ctx.chart.month?.zhi, ctx.chart.day?.zhi, ctx.chart.hour?.zhi].filter(Boolean) as string[];
      const ev: string[] = [];
      const lh = branches.find((b) => isLiuhe(yz, b));
      if (lh) ev.push(`流年【${yz}】与原局【${lh}】六合，子息宫引动`);
      const group = SANHE.find(([a, b, c]) => a === yz || b === yz || c === yz);
      if (group) {
        const present = [group[0], group[1], group[2]].filter((b) => b !== yz && branches.includes(b));
        if (present.length >= 2) ev.push(`流年【${yz}】与原局【${present.join('')}】三合全局，孕产之庆`);
        else if (present.length >= 1) ev.push(`流年【${yz}】与原局【${present[0]}】半合（含仲神），孕产之象`);
      }
      return ev.length ? ev : [`流年【${yz}】与命局三合六合引动`];
    },
  },
];
