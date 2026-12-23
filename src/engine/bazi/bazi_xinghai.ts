/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字刑害破穿伏吟精确判定引擎 (Bazi Xing-Hai-Po-Chuan-FuYin Engine)
 *
 * 基于《三命通会》《子平真诠》《渊海子平》完整规则：
 *
 * 一、三刑：
 *   1. 无恩之刑：寅→巳→申→寅（三支全）
 *   2. 恃势之刑：丑→戌→未→丑（三支全）
 *   3. 无礼之刑：子→卯→子（两支互刑）
 *   4. 自刑：辰辰、午午、酉酉、亥亥（同支相见）
 *
 * 二、六害（穿/害）：
 *   子未害、丑午害、寅巳害、卯辰害、申亥害、酉戌害
 *
 * 三、六破（破）：
 *   子酉破、丑辰破、寅亥破、卯午破、巳申破、未戌破
 *
 * 四、六穿（与六害同）
 *
 * 五、伏吟：
 *   大运/流年干支与四柱某柱完全相同
 *
 * 六、反吟（返吟）：
 *   大运/流年干支与四柱某柱天克地冲
 *
 * 参考：《三命通会》卷七·论三刑、《渊海子平》论地支刑害
 *
 * ★B339 语料对拍（2026-09，docs/gj/txt/）：
 * - 三刑机制：《三命通会》论三刑「数自卯顺至子子逆至卯极十数而为无礼之刑，寅逆至巳巳逆至申极
 *   十数而为无恩之刑，丑顺至戌戌顺至未极十数而为恃势之刑」+「申子辰三合加寅卯辰…辰见辰自刑」
 *   ——寅巳申/丑戌未/子卯/辰午酉亥四类全合。
 * - 六害机制：《三命通会》六六亲害条「子生人畏午冲而未却去合午…所以皆为害也」逐组破冲
 *   推导，六组全合引擎表。
 * - 伏吟反吟：《三命通会》行运篇「岁运与日相对谓之返吟，岁运压日谓之伏吟，二者不利六亲
 *   非横破财不为吉兆」——引擎反吟=天克地冲（相对+相克）与「相对」义一致（限定 stricter）。
 * - 六破：《三命通会》破煞条为四组口径（不含寅亥/巳申），引擎通行六组保持，见 LIUPO_EFFECTS 注。
 * - 拱合：★B339 勘误——旧实现条件写反（缺首尾才记录），已改为缺中神（帝旺支）才为拱合；
 *   effect 由「待X出现可成局」勘正为「逢X填实则拱格破」（《子平真诠》拱戌格填实不利）。
 */

import {
  type BaziChart,
  type PillarData,
  getTenGod,
  ZHI_CANG_GAN,
} from './bazi_engine.ts';
import { getElement } from './bazi_wuxing_utils.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export type XingHaiType = '三刑' | '六害' | '六破' | '伏吟' | '反吟' | '拱合';

export type XingSeverity = 'heavy' | 'medium' | 'light';

export interface XingHaiItem {
  type: XingHaiType;
  subtype: string;              // 细分类型（如"无恩之刑"、"恃势之刑"）
  pillars: string[];            // 参与的柱位（年/月/日/时/大运/流年）
  dizhiList: string[];          // 参与的地支
  ganzhiList?: string[];        // 参与的干支（伏吟/反吟用）
  severity: XingSeverity;
  effect: string;               // 效应描述
  source: string;               // 古籍出处
  mitigation?: string;          // 解救方法
  score: number;                // 影响分（-20 至 -2，负数居多）
}

export interface XingHaiResult {
  items: XingHaiItem[];
  totalScore: number;           // 累计影响分
  summary: string;              // 综合摘要
  hasSelfPunish: boolean;       // 是否有自刑
  hasFullTriplePunish: boolean; // 是否有完整三刑
  hasFanYin: boolean;           // 是否有反吟
}

// ═══════════════════════════════════════════
// 基础数据表
// ═══════════════════════════════════════════

/**
 * 三刑表
 * 无恩之刑：寅刑巳，巳刑申，申刑寅
 * 恃势之刑：丑刑戌，戌刑未，未刑丑
 * 无礼之刑：子刑卯，卯刑子
 * 自刑：辰辰、午午、酉酉、亥亥
 */

/** 无恩之刑：三支齐见 */
const WUEN_XING = ['寅', '巳', '申'];
/** 恃势之刑：三支齐见 */
const SHISHI_XING = ['丑', '戌', '未'];
/** 无礼之刑：两支互见 */
const WULI_XING: [string, string] = ['子', '卯'];
/** 自刑：同支相见 */
const ZIXING = ['辰', '午', '酉', '亥'];

/** 六害（穿）表 */
// B739：LIUHAI 由 constants.ts LIU_HAI 单源派生（显式首现支序，避免码点序≠地支序）
import { LIU_HAI } from '../constants.ts';
export const LIUHAI: [string, string][] = (
  ['子', '丑', '寅', '卯', '申', '酉'] as const
).map(k => [k, LIU_HAI[k]] as [string, string]);

/** 六破表 */
// B743：LIUPO 收敛 constants.ts 单源（B640/B716 延伸）
import { LIU_PO as LIUPO } from '../constants.ts';

/** 六害效应表 */
const LIUHAI_EFFECTS: Record<string, { effect: string; severity: XingSeverity; source: string }> = {
  '子未': { effect: '子未相害，骨肉离散，六亲缘薄。子为墨池，未为花园，子水入未土受制，主孤苦伶仃。', severity: 'medium', source: '《三命通会》卷七' },
  '丑午': { effect: '丑午相害，官非口舌。丑为金库，午为丁火旺地，丑中辛金受午火克，主暗害损财。', severity: 'medium', source: '《三命通会》卷七' },
  '寅巳': { effect: '寅巳相害，是非缠身。寅为木之禄，巳为火之禄，木火虽相生但寅巳相害，主劳碌奔波。', severity: 'light', source: '《三命通会》卷七' },
  '卯辰': { effect: '卯辰相害，暗箭伤人。卯为雷门，辰为龙宫，木土相战，主暗损暗破。', severity: 'medium', source: '《三命通会》卷七' },
  '申亥': { effect: '申亥相害，竞争不和。申为金之禄，亥为水之禄，金水相生但申亥相害，主争竞不休。', severity: 'light', source: '《三命通会》卷七' },
  '酉戌': { effect: '酉戌相害，嫉妒损财。酉为金鸡，戌为火库，金入火库受制，主妒忌伤害。', severity: 'medium', source: '《三命通会》卷七' },
};

/** 六破效应表
 * ★B339 出处校勘：原标《渊海子平》，但语料本 yuanhai_ziping.txt 检不出六破组表（无实锚），
 * 降为「通行口径，出处待考」。异文登记：语料《三命通会》破煞条为四组口径「卯与午丑与辰
 * 子与酉未与戌皆相破，惟寅申巳亥原破却三合故不取」（不含寅亥/巳申，二者同为六合）。
 * 通行六组口径行为保持不变（B65 版本歧义登记不擅改）。 */
const LIUPO_EFFECTS: Record<string, { effect: string; severity: XingSeverity; source: string }> = {
  '子酉': { effect: '子酉相破，破财伤身。破主破坏、破损之意。', severity: 'light', source: '通行六破口径（语料待考）' },
  '丑辰': { effect: '丑辰相破，暗耗暗损。', severity: 'light', source: '通行六破口径（语料待考）' },
  '寅亥': { effect: '寅亥相破（又为六合之一，力量减弱）。', severity: 'light', source: '通行六破口径（语料待考；三命通会四组异文不含）' },
  '卯午': { effect: '卯午相破，文书破损。', severity: 'light', source: '通行六破口径（语料待考）' },
  '巳申': { effect: '巳申相破（又为六合之一，破中带合）。', severity: 'light', source: '通行六破口径（语料待考；三命通会四组异文不含）' },
  '未戌': { effect: '未戌相破，家宅不安。', severity: 'light', source: '通行六破口径（语料待考）' },
};

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

interface PillarInfo {
  name: string;       // 年/月/日/时/大运/流年
  gan?: string;       // 天干（可选，用于伏吟反吟）
  zhi: string;        // 地支
  ganzhi?: string;    // 完整干支
}

/** 获取四柱地支列表 */
function getPillarBranches(chart: BaziChart): string[] {
  return [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
}

/** 获取四柱完整信息列表 */
function getPillarInfos(chart: BaziChart): PillarInfo[] {
  return [
    { name: '年', gan: chart.year.gan, zhi: chart.year.zhi, ganzhi: chart.year.ganzhi },
    { name: '月', gan: chart.month.gan, zhi: chart.month.zhi, ganzhi: chart.month.ganzhi },
    { name: '日', gan: chart.day.gan, zhi: chart.day.zhi, ganzhi: chart.day.ganzhi },
    { name: '时', gan: chart.hour.gan, zhi: chart.hour.zhi, ganzhi: chart.hour.ganzhi },
  ];
}

/** 扩展：加入大运/流年柱位 */
function getExtendedPillarInfos(
  chart: BaziChart,
  dayunGanzhi?: string,
  liunianGanzhi?: string,
): PillarInfo[] {
  const pillars = getPillarInfos(chart);
  if (dayunGanzhi && dayunGanzhi.length >= 2) {
    pillars.push({ name: '大运', gan: dayunGanzhi[0], zhi: dayunGanzhi[1], ganzhi: dayunGanzhi });
  }
  if (liunianGanzhi && liunianGanzhi.length >= 2) {
    pillars.push({ name: '流年', gan: liunianGanzhi[0], zhi: liunianGanzhi[1], ganzhi: liunianGanzhi });
  }
  return pillars;
}

// ═══════════════════════════════════════════
// 一、三刑检测
// ═══════════════════════════════════════════

/**
 * 检测无恩之刑（寅巳申三支齐见）
 */
function detectWuenXing(pillars: PillarInfo[]): XingHaiItem[] {
  const items: XingHaiItem[] = [];
  const zhiList = pillars.map(p => p.zhi);
  const found = WUEN_XING.filter(z => zhiList.includes(z));

  if (found.length === 3) {
    // 完整三刑
    const involvedPillars = pillars.filter(p => found.includes(p.zhi)).map(p => p.name);
    items.push({
      type: '三刑',
      subtype: '无恩之刑（寅巳申）',
      pillars: involvedPillars,
      dizhiList: [...found],
      severity: 'heavy',
      effect: '寅巳申三刑齐见，为无恩之刑。主人多忘恩负义，好勇斗狠，一生多灾多难。刑多主血光，官非牢狱。',
      source: '《三命通会》卷七·论三刑',
      mitigation: '逢合可解（寅亥合、巳申合等），或用神有力可减轻',
      score: -15,
    });
  } else if (found.length === 2) {
    // 半刑（两支互刑）
    const involvedPillars = pillars.filter(p => found.includes(p.zhi)).map(p => p.name);
    // 判断刑的方向
    let direction = '';
    if (found.includes('寅') && found.includes('巳')) direction = '寅刑巳';
    else if (found.includes('巳') && found.includes('申')) direction = '巳刑申';
    else if (found.includes('申') && found.includes('寅')) direction = '申刑寅';

    items.push({
      type: '三刑',
      subtype: `无恩之刑半刑（${direction}）`,
      pillars: involvedPillars,
      dizhiList: found,
      severity: 'medium',
      effect: `无恩之刑半刑，${direction}。主小灾小难，恩怨不明。`,
      source: '《三命通会》卷七',
      score: -6,
    });
  }

  return items;
}

/**
 * 检测恃势之刑（丑戌未三支齐见）
 */
function detectShishiXing(pillars: PillarInfo[]): XingHaiItem[] {
  const items: XingHaiItem[] = [];
  const zhiList = pillars.map(p => p.zhi);
  const found = SHISHI_XING.filter(z => zhiList.includes(z));

  if (found.length === 3) {
    const involvedPillars = pillars.filter(p => found.includes(p.zhi)).map(p => p.name);
    items.push({
      type: '三刑',
      subtype: '恃势之刑（丑戌未）',
      pillars: involvedPillars,
      dizhiList: [...found],
      severity: 'heavy',
      effect: '丑戌未三刑齐见，为恃势之刑。主人仗势凌人，恃才傲物，反招祸患。多主暗疾、慢性病。',
      source: '《三命通会》卷七·论三刑',
      mitigation: '逢合可解，或用神有力可减轻',
      score: -12,
    });
  } else if (found.length === 2) {
    const involvedPillars = pillars.filter(p => found.includes(p.zhi)).map(p => p.name);
    let direction = '';
    if (found.includes('丑') && found.includes('戌')) direction = '丑刑戌';
    else if (found.includes('戌') && found.includes('未')) direction = '戌刑未';
    else if (found.includes('未') && found.includes('丑')) direction = '未刑丑';

    items.push({
      type: '三刑',
      subtype: `恃势之刑半刑（${direction}）`,
      pillars: involvedPillars,
      dizhiList: found,
      severity: 'medium',
      effect: `恃势之刑半刑，${direction}。主暗耗暗损。`,
      source: '《三命通会》卷七',
      score: -5,
    });
  }

  return items;
}

/**
 * 检测无礼之刑（子卯互刑）
 */
function detectWuliXing(pillars: PillarInfo[]): XingHaiItem[] {
  const items: XingHaiItem[] = [];
  const zhiList = pillars.map(p => p.zhi);

  if (zhiList.includes('子') && zhiList.includes('卯')) {
    const involvedPillars = pillars.filter(p => p.zhi === '子' || p.zhi === '卯').map(p => p.name);
    items.push({
      type: '三刑',
      subtype: '无礼之刑（子卯）',
      pillars: involvedPillars,
      dizhiList: ['子', '卯'],
      severity: 'medium',
      effect: '子卯相刑为无礼之刑。主不知礼义，行为失当，色情之灾。男命多主婚姻不顺，女命多主感情纠葛。',
      source: '《三命通会》卷七·论三刑',
      mitigation: '逢合可解（子丑合、卯戌合）',
      score: -8,
    });
  }

  return items;
}

/**
 * 检测自刑（辰辰、午午、酉酉、亥亥）
 */
function detectZixing(pillars: PillarInfo[]): XingHaiItem[] {
  const items: XingHaiItem[] = [];
  const zhiCounts: Record<string, number> = {};

  for (const p of pillars) {
    zhiCounts[p.zhi] = (zhiCounts[p.zhi] || 0) + 1;
  }

  const ZIXING_EFFECTS: Record<string, string> = {
    '辰': '辰辰自刑，主自我折磨，忧郁寡欢。辰为水库，自刑则水气不通，主暗疾。',
    '午': '午午自刑，主性急暴躁，易冲动行事。午为火旺之地，自刑则火炎伤身，主心血之疾。',
    '酉': '酉酉自刑，主固执己见，不善变通。酉为金旺之地，自刑则金气过盛，主筋骨之疾。',
    '亥': '亥亥自刑，主自寻烦恼，多思多虑。亥为水旺之地，自刑则水泛木浮，主肾脏之疾。',
  };

  for (const zhi of ZIXING) {
    if ((zhiCounts[zhi] || 0) >= 2) {
      const involvedPillars = pillars.filter(p => p.zhi === zhi).map(p => p.name);
      items.push({
        type: '三刑',
        subtype: `自刑（${zhi}${zhi}）`,
        pillars: involvedPillars,
        dizhiList: [zhi, zhi],
        severity: 'medium',
        effect: ZIXING_EFFECTS[zhi] || `${zhi}${zhi}自刑`,
        source: '《三命通会》卷七',
        score: -6,
      });
    }
  }

  return items;
}

// ═══════════════════════════════════════════
// 二、六害检测
// ═══════════════════════════════════════════

function detectLiuhai(pillars: PillarInfo[]): XingHaiItem[] {
  const items: XingHaiItem[] = [];
  const zhiList = pillars.map(p => p.zhi);

  for (const [z1, z2] of LIUHAI) {
    if (zhiList.includes(z1) && zhiList.includes(z2)) {
      const involvedPillars = pillars.filter(p => p.zhi === z1 || p.zhi === z2).map(p => p.name);
      const key = z1 + z2;
      const info = LIUHAI_EFFECTS[key] || { effect: `${z1}${z2}相害`, severity: 'light' as XingSeverity, source: '《三命通会》' };
      items.push({
        type: '六害',
        subtype: `${z1}${z2}害`,
        pillars: involvedPillars,
        dizhiList: [z1, z2],
        severity: info.severity,
        effect: info.effect,
        source: info.source,
        score: info.severity === 'medium' ? -5 : -3,
      });
    }
  }

  return items;
}

// ═══════════════════════════════════════════
// 三、六破检测
// ═══════════════════════════════════════════

function detectLiupo(pillars: PillarInfo[]): XingHaiItem[] {
  const items: XingHaiItem[] = [];
  const zhiList = pillars.map(p => p.zhi);

  for (const [z1, z2] of LIUPO) {
    if (zhiList.includes(z1) && zhiList.includes(z2)) {
      const involvedPillars = pillars.filter(p => p.zhi === z1 || p.zhi === z2).map(p => p.name);
      const key = z1 + z2;
      const info = LIUPO_EFFECTS[key] || { effect: `${z1}${z2}相破`, severity: 'light' as XingSeverity, source: '《渊海子平》' };
      items.push({
        type: '六破',
        subtype: `${z1}${z2}破`,
        pillars: involvedPillars,
        dizhiList: [z1, z2],
        severity: info.severity,
        effect: info.effect,
        source: info.source,
        score: -3,
      });
    }
  }

  return items;
}

// ═══════════════════════════════════════════
// 四、伏吟/反吟检测
// ═══════════════════════════════════════════

/**
 * 伏吟：大运/流年干支与四柱某柱完全相同
 * 反吟：大运/流年干支与四柱某柱天克地冲
 */
function detectFuYinFanYin(
  chart: BaziChart,
  dayunGanzhi?: string,
  liunianGanzhi?: string,
): XingHaiItem[] {
  const items: XingHaiItem[] = [];
  const basePillars = getPillarInfos(chart);
  const extPillars: PillarInfo[] = [];

  if (dayunGanzhi && dayunGanzhi.length >= 2) {
    extPillars.push({ name: '大运', gan: dayunGanzhi[0], zhi: dayunGanzhi[1], ganzhi: dayunGanzhi });
  }
  if (liunianGanzhi && liunianGanzhi.length >= 2) {
    extPillars.push({ name: '流年', gan: liunianGanzhi[0], zhi: liunianGanzhi[1], ganzhi: liunianGanzhi });
  }

  // 地支冲表（用于反吟判定）
  const CHONG: Record<string, string> = {
    '子': '午', '午': '子', '丑': '未', '未': '丑',
    '寅': '申', '申': '寅', '卯': '酉', '酉': '卯',
    '辰': '戌', '戌': '辰', '巳': '亥', '亥': '巳',
  };

  // 天干克关系（五行相克）
  const KE_GAN: Record<string, string[]> = {
    '甲': ['戊', '己'], '乙': ['戊', '己'],
    '丙': ['庚', '辛'], '丁': ['庚', '辛'],
    '戊': ['壬', '癸'], '己': ['壬', '癸'],
    '庚': ['甲', '乙'], '辛': ['甲', '乙'],
    '壬': ['丙', '丁'], '癸': ['丙', '丁'],
  };

  for (const ext of extPillars) {
    for (const base of basePillars) {
      // 伏吟检测
      if (ext.ganzhi === base.ganzhi) {
        items.push({
          type: '伏吟',
          subtype: `${ext.name}与${base.name}柱伏吟`,
          pillars: [ext.name, base.name],
          dizhiList: [ext.zhi, base.zhi],
          ganzhiList: [ext.ganzhi!, base.ganzhi!],
          severity: 'medium',
          effect: `${ext.name}${ext.ganzhi}与${base.name}柱${base.ganzhi}伏吟。伏吟主忧虑呻吟、不安。伏吟日柱尤忌，主婚姻动荡。伏吟月柱不利兄弟。`,
          source: '《三命通会》',
          score: -7,
        });
      }

      // 反吟检测（天克地冲）
      if (ext.gan && base.gan) {
        const ganKe = KE_GAN[ext.gan]?.includes(base.gan) || KE_GAN[base.gan]?.includes(ext.gan);
        const zhiChong = CHONG[ext.zhi] === base.zhi;
        if (ganKe && zhiChong) {
          items.push({
            type: '反吟',
            subtype: `${ext.name}与${base.name}柱反吟`,
            pillars: [ext.name, base.name],
            dizhiList: [ext.zhi, base.zhi],
            ganzhiList: [ext.ganzhi!, base.ganzhi!],
            severity: 'heavy',
            effect: `${ext.name}${ext.ganzhi}与${base.name}柱${base.ganzhi}反吟（天克地冲）。反吟主动荡不安，破财损身。反吟日柱主夫妻离散。反吟年柱不利长辈。`,
            source: '《渊海子平》',
            score: -12,
          });
        }
      }
    }
  }

  return items;
}

// ═══════════════════════════════════════════
// 五、拱合检测（两支拱一干支）
// ═══════════════════════════════════════════

/** 三合局缺一支为拱合 */
function detectGongHe(pillars: PillarInfo[]): XingHaiItem[] {
  const items: XingHaiItem[] = [];
  const zhiList = pillars.map(p => p.zhi);

  const SANHE_CONFIGS = [
    { branches: ['申', '子', '辰'], element: '水', name: '申子辰拱水' },
    { branches: ['寅', '午', '戌'], element: '火', name: '寅午戌拱火' },
    { branches: ['巳', '酉', '丑'], element: '金', name: '巳酉丑拱金' },
    { branches: ['亥', '卯', '未'], element: '木', name: '亥卯未拱木' },
  ];

  for (const cfg of SANHE_CONFIGS) {
    const found = cfg.branches.filter(z => zhiList.includes(z));
    if (found.length === 2) {
      // ★B339 勘误：拱合 = 三合缺中神（帝旺支），缺首尾为半合非拱合。
      // 旧实现条件写反（missing !== branches[1] → 缺首尾才记录），导致
      // 申辰/寅戌/巳丑/亥未真拱局漏报、申子/寅午/酉丑/卯未半合误报。
      // 语料锚：《子平真诠》论拱合格式「拱戌之格，填实不利」（待拱字填实则破格，
      // 非「待其出现成局」）——effect 文案同步勘正。
      const missing = cfg.branches.find(z => !zhiList.includes(z));
      if (missing && missing === cfg.branches[1]) {
        const involvedPillars = pillars.filter(p => found.includes(p.zhi)).map(p => p.name);
        items.push({
          type: '拱合',
          subtype: `${cfg.name}（缺中神${missing}）`,
          pillars: involvedPillars,
          dizhiList: found,
          severity: 'light',
          effect: `${cfg.name}，${found.join('')}拱${cfg.element}局中神${missing}。拱合力轻于三合，行运逢${missing}填实则拱格破。`,
          source: '《子平真诠》（拱合格式：拱贵拱禄拱戌，填实不利）',
          score: -1,
        });
      }
    }
  }

  return items;
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 综合检测刑害破穿伏吟
 *
 * @param chart 八字排盘
 * @param dayunGanzhi 大运干支（可选，用于伏吟反吟检测）
 * @param liunianGanzhi 流年干支（可选，用于伏吟反吟检测）
 * @returns XingHaiResult 完整刑害判定结果
 */
export function analyzeXingHai(
  chart: BaziChart,
  dayunGanzhi?: string,
  liunianGanzhi?: string,
): XingHaiResult {
  const basePillars = getPillarInfos(chart);
  const extPillars = getExtendedPillarInfos(chart, dayunGanzhi, liunianGanzhi);

  const items: XingHaiItem[] = [];

  // 1. 三刑（用扩展柱位，含大运流年）
  items.push(...detectWuenXing(extPillars));
  items.push(...detectShishiXing(extPillars));
  items.push(...detectWuliXing(extPillars));
  items.push(...detectZixing(extPillars));

  // 2. 六害
  items.push(...detectLiuhai(extPillars));

  // 3. 六破
  items.push(...detectLiupo(extPillars));

  // 4. 伏吟/反吟（需要大运/流年参数）
  if (dayunGanzhi || liunianGanzhi) {
    items.push(...detectFuYinFanYin(chart, dayunGanzhi, liunianGanzhi));
  }

  // 5. 拱合
  items.push(...detectGongHe(basePillars));

  // 汇总
  const totalScore = items.reduce((sum, item) => sum + item.score, 0);
  const hasSelfPunish = items.some(i => i.subtype.includes('自刑'));
  const hasFullTriplePunish = items.some(
    i => i.type === '三刑' && i.severity === 'heavy',
  );
  const hasFanYin = items.some(i => i.type === '反吟');

  // 生成摘要
  const summaryLines: string[] = [];
  if (hasFullTriplePunish) summaryLines.push('三刑齐见，灾祸较重');
  if (hasSelfPunish) summaryLines.push('有自刑，主自我困扰');
  if (hasFanYin) summaryLines.push('有反吟，主动荡不安');
  const xingCount = items.filter(i => i.type === '三刑').length;
  const haiCount = items.filter(i => i.type === '六害').length;
  const poCount = items.filter(i => i.type === '六破').length;
  if (xingCount > 0) summaryLines.push(`${xingCount}处刑`);
  if (haiCount > 0) summaryLines.push(`${haiCount}处害`);
  if (poCount > 0) summaryLines.push(`${poCount}处破`);
  if (items.length === 0) summaryLines.push('无刑害破穿');

  return {
    items,
    totalScore,
    summary: summaryLines.join('，'),
    hasSelfPunish,
    hasFullTriplePunish,
    hasFanYin,
  };
}

/**
 * 获取刑害影响的神煞评分修正
 * 可集成到 bazi_scoring.ts 中
 */
export function getXingHaiScoreModifier(result: XingHaiResult): number {
  // 刑害总分上限为 -25（避免过度影响）
  return Math.max(-25, result.totalScore);
}

/**
 * 判断某种刑害是否影响特定十神
 */
/**
 * 刑害对十神的量化影响（查表）。
 *
 * @unwired 已知未接线（B4848）：刑害判据在 `analyzeXingHai` 主链内直接消费；这条按十神再查一次无读者。
 */
export function getXingHaiShishenImpact(
  chart: BaziChart,
  result: XingHaiResult,
): { pillar: string; shishen: string; impact: string }[] {
  const impacts: { pillar: string; shishen: string; impact: string }[] = [];

  for (const item of result.items) {
    for (const pillarName of item.pillars) {
      let pillarZhi = '';
      if (pillarName === '年') pillarZhi = chart.year.zhi;
      else if (pillarName === '月') pillarZhi = chart.month.zhi;
      else if (pillarName === '日') pillarZhi = chart.day.zhi;
      else if (pillarName === '时') pillarZhi = chart.hour.zhi;
      else continue;

      const cangs = ZHI_CANG_GAN[pillarZhi] || [];
      for (const cg of cangs) {
        const shishen = getTenGod(chart.day.gan, cg);
        impacts.push({
          pillar: pillarName,
          shishen,
          impact: `${item.type}(${item.subtype})伤及${pillarName}柱${shishen}，${shishen}力量受损`,
        });
      }
    }
  }

  return impacts;
}
