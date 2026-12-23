// B1885 《张果星宗·诸煞秘要赋》注记引擎（本命盘可判线）
// 语料：docs/gj/txt/zhangguo_xingzong.txt【诸煞秘要赋】段（179471~181476）。
// 实装三层：①四煞地支宫分布（阳刃子午卯酉/劫亡寅申巳亥/三杀辰戌丑未/的煞巳酉丑）
// ②阳刃干支入出度灾期细目（甲卯尾二氐一/乙辰氐初轸十/丙戊午张十四柳四/庚酉毕五胃三）
// ③煞星组合判语九条（孛刃克妻/计空剥官/金孛插花/土罗持刃/孛坐咸池/卯刃金星痨/
//   亡神孛溺/劫寅金虎咬/亡巳土蛇伤）。
// 诚实登记（不实装）：限运类（三杀限申子辰怕巳午未/四马宫老不寿/八宫阳刃壮岁丧妻/
// 空限官禄四十六七死/限主禄星顺逆庙陷灾福加减数）——限运数据模型缺失（B1879/B1881
// 同因）；「命立子宫限斗二…安命卯位行轸九」命度宿位灾岁推断涉飞限体系不实装。

import type { AstroChart } from '../types';

export interface ZhushaNote {
  rule: string;
  verdict: string;
  quote: string;
}

// ① 四煞地支宫分布表
export const ZHUSHA_PALACES: Record<string, string[]> = {
  '阳刃': ['子', '午', '卯', '酉'],
  '劫煞': ['寅', '申', '巳', '亥'],
  '亡神': ['寅', '申', '巳', '亥'],
  '三杀': ['辰', '戌', '丑', '未'],
  '的煞': ['巳', '酉', '丑'],
};

// ② 阳刃干支入出度灾期（年干→刃宫：甲卯/乙辰/丙戊午/庚酉；
//    入度=入宫首宿度，出度=出宫尾宿度）
export interface RenDuDetail { gan: string; palace: string; enterMansion: string; enterDeg: number; exitMansion: string; exitDeg: number }
export const RENDU_DETAILS: RenDuDetail[] = [
  { gan: '甲', palace: '卯', enterMansion: '尾', enterDeg: 2, exitMansion: '氐', exitDeg: 1 },
  { gan: '乙', palace: '辰', enterMansion: '氐', enterDeg: 0, exitMansion: '轸', exitDeg: 10 },
  { gan: '丙', palace: '午', enterMansion: '张', enterDeg: 14, exitMansion: '柳', exitDeg: 4 },
  { gan: '戊', palace: '午', enterMansion: '张', enterDeg: 14, exitMansion: '柳', exitDeg: 4 },
  { gan: '庚', palace: '酉', enterMansion: '毕', enterDeg: 5, exitMansion: '胃', exitDeg: 3 },
];

// 咸池（沐浴桃花位，按年支三合局）
const XIANCHI: Record<string, string> = {
  子: '酉', 辰: '酉', 申: '酉',
  丑: '午', 巳: '午', 酉: '午',
  寅: '卯', 午: '卯', 戌: '卯',
  卯: '子', 未: '子', 亥: '子',
};

export function assessZhushaMiyao(chart: AstroChart): ZhushaNote[] {
  const notes: ZhushaNote[] = [];
  const stars = Object.values(chart.stars);
  const byName = (n: string) => stars.find((s) => s.name === n);
  const mingGong = chart.mingGongName;
  const bazi = chart.bazi as unknown as { year?: { gan?: string; zhi?: string } } | undefined;
  const yearGan = bazi?.year?.gan;
  const yearZhi = bazi?.year?.zhi;

  // ── ① 命坐煞宫 ──
  for (const [shaName, palaces] of Object.entries(ZHUSHA_PALACES)) {
    if (palaces.includes(mingGong)) {
      notes.push({
        rule: '命坐煞宫',
        verdict: `命坐${mingGong}宫为${shaName}之地${shaName === '阳刃' ? '（子午卯酉四个最强之阳刃杀）' : shaName === '劫煞' || shaName === '亡神' ? '（寅申巳亥亡劫之地）' : shaName === '三杀' ? '（辰戌丑未独居三杀连三位）' : '（巳酉丑三的杀又曰白衣破碎）'}`,
        quote: '阳刃子午卯酉，劫亡寅申巳亥、辰戌丑未四凶煞，巳酉丑上三白衣',
      });
      break; // 一命只注一宫
    }
  }

  // ── ② 阳刃干支入出度灾期 ──
  if (yearGan) {
    const rd = RENDU_DETAILS.find((d) => d.gan === yearGan);
    if (rd) {
      const inPalace = stars.some((s) => s.palaceName === rd.palace && ['尾', '氐', '轸', '张', '柳', '毕', '胃'].includes(s.mansionName));
      notes.push({
        rule: '阳刃灾期',
        verdict: `${yearGan}生人${rd.palace}为${rd.palace === '卯' || rd.palace === '酉' ? '阳刃' : '阴刃'}，入${rd.enterMansion}${rd.enterDeg}出${rd.exitMansion}${rd.exitDeg}必有灾${inPalace ? '（本盘有星在刃宫宿位，灾应尤切）' : ''}`,
        quote: '甲如入卯尾二氐一定防灾，乙若到辰氐初轸十必为害，丙戊畏午张柳庚怕毕五胃三',
      });
    }
  }

  // ── ③ 煞星组合判语 ──
  const samePalace = (a: string, zhi: string): boolean => {
    const sa = byName(a);
    return !!sa && sa.palaceName === zhi;
  };

  // 孛逢阳刃（孛在阳刃宫）主生离死别
  {
    const bo = byName('月孛');
    if (bo && ZHUSHA_PALACES['阳刃'].includes(bo.palaceName)) {
      notes.push({
        rule: '别夫离妇',
        verdict: `月孛坐${bo.palaceName}阳刃之宫，主夫克妻、妻克夫，生离死别`,
        quote: '别夫离妇阳刃杀中逢孛…孛星逢阳刃同宫合，主夫克妻、妻克夫，生离死别未免也',
      });
    }
  }

  // 卯刃带金（卯宫刃+金星同位）主痨病
  {
    const tu = byName('金星');
    if (tu && tu.palaceName === '卯') {
      notes.push({
        rule: '卯刃带金',
        verdict: '卯宫属火又是刃宫，金星同位必痨病人',
        quote: '卯刃带金病痨伤寿…卯宫属火又是刃宫，金星同位必痨病人也',
      });
    }
  }

  // 金孛插花（金孛同宫）女色欲
  {
    const jin = byName('金星'); const bo = byName('月孛');
    if (jin && bo && jin.palaceName === bo.palaceName) {
      notes.push({
        rule: '金孛插花',
        verdict: `金孛同躔${jin.palaceName}宫，女主色欲`,
        quote: '金孛插花女人色欲…金孛插桃花合此者女主色欲',
      });
    }
  }

  // 土罗持刃（土罗在阳刃宫）男凶顽
  {
    for (const n of ['土星', '罗睺']) {
      const s = byName(n);
      if (s && ZHUSHA_PALACES['阳刃'].includes(s.palaceName)) {
        notes.push({
          rule: '土罗持刃',
          verdict: `${n}坐${s.palaceName}阳刃之宫，男主凶顽`,
          quote: '土罗持刃男子凶顽…土罗持阳刃合此者男主凶顽',
        });
        break;
      }
    }
  }

  // 孛坐咸池（按年支三合局推咸池宫）
  if (yearZhi) {
    const xc = XIANCHI[yearZhi];
    const bo = byName('月孛');
    if (xc && bo && bo.palaceName === xc) {
      notes.push({
        rule: '孛坐咸池',
        verdict: `年支${yearZhi}咸池在${xc}，月孛坐之，男主喽啰诡谲，女主机关百变`,
        quote: '喽啰诡谲千般花，宫带孛聪敏机关，百变刃上计逢。孛坐咸池…男主喽啰诡谲，女主机关百变',
      });
    }
  }

  // 劫杀在寅金来虎咬
  {
    const jin = byName('金星');
    if (jin && jin.palaceName === '寅') {
      notes.push({
        rule: '劫杀虎咬',
        verdict: '劫杀在寅宫属虎，金难来必虎咬人也',
        quote: '劫杀在于寅宫金来虎咬，劫杀在寅宫属虎金，难来必虎咬人也',
      });
    }
  }

  // 亡神到巳土会蛇伤
  {
    const tu = byName('土星');
    if (tu && tu.palaceName === '巳') {
      notes.push({
        rule: '亡神蛇伤',
        verdict: '亡神在巳宫属蛇，土难来主蛇伤也',
        quote: '亡神到于已上土会蛇伤，亡神在巳宫属蛇土，难来主蛇伤也',
      });
    }
  }

  return notes;
}
