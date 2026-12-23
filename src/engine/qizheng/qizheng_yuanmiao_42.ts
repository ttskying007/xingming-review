// B1881 《张果星宗·元妙经解·四十二详论》注记引擎（本命盘可判十一线）
// 语料：docs/gj/txt/zhangguo_xingzong.txt【元妙经解、四十二详论】段（76371~81841）。
// 体系说明：元妙经解四十二详论为星命层格局/星性判语集；本批实装本命盘可判 11 线，
// 限运类（避蛇履虎/值雪加冰/体用屈伸/背对迎关/钓起飞来/横冲直撞等流年限运线）
// 与「躔泄居嗔」部分怒宫形讹词照录不实装（诚实登记）。
// 注记级（不出评分格，canScore=false，developer_note 模式——伪规则红线遵守）。
// 对拍：失时得令↔qizheng_guanxing_mifa 昼夜口径；不一元辰禄刃↔TenGanHuaYao；
//       身空害卸六甲空↔bazi_kongwang XUN_KONGWANG；登殿入庙度级正庙表为度级口径，
//       与 qizheng_miao_table 宫级入庙表不混装（各自忠实转录）。

import type { AstroChart } from '../types';

export interface YuanmiaoNote {
  rule: string;       // 详论条目名（如「登殿入庙」）
  verdict: string;    // 判语
  quote: string;      // 原文关键句（截录）
}

// 元妙经解「七政并旺」：日午月未水巳申金辰酉火卯戌木寅亥土子丑
const QIZHENG_BINGWANG: Record<string, string[]> = {
  '太阳': ['午'], '太阴': ['未'], '水星': ['巳', '申'], '金星': ['辰', '酉'],
  '火星': ['卯', '戌'], '木星': ['寅', '亥'], '土星': ['子', '丑'],
};

// 「失时得令」：失时=春土夏金秋木冬火；得令=春木夏火秋金冬水
const SHI_SEASON: Record<string, string[]> = { '土星': ['春'], '金星': ['夏'], '木星': ['秋'], '火星': ['冬'] };
const DE_SEASON: Record<string, string[]> = { '木星': ['春'], '火星': ['夏'], '金星': ['秋'], '水星': ['冬'] };

// 「不一元辰」年干禄刃异读（原文直录；禄刃与 TenGanHuaYao 对拍标注）
// 甲：火是禄又是刃 / 辛：火为刃 / 丙戊：日是刃 / 丁：月为刃 / 己：月是身又是刃又作禄
// 戊：土为禄主又科名 / 庚：水禄元金刃 / 壬：计为禄主 / 癸：罗为禄用 / 乙：日文昌天厨
const YUANCHEN_GAN: Record<string, string[]> = {
  '甲': ['火是禄又是刃'], '乙': ['日乃文昌天厨'], '丙': ['日是刃，父宜早丧，见木取贵'],
  '丁': ['月为刃'], '戊': ['土为禄主又科名；日是刃'], '己': ['月是身又是刃又作禄用'],
  '庚': ['水为禄元，金为刃星'], '辛': ['专以火为刃'], '壬': ['计本恶而为禄主'],
  '癸': ['罗本凶亦为禄用'],
};

// 「登殿入庙」度级正庙表（元妙经解原文度数；宫=宿位，度为宿内度域）
export const YUANMIAO_ZHENGMIAO: Array<{ star: string; mansion: string; deg: [number, number] }> = [
  { star: '太阳', mansion: '奎', deg: [8, 13] }, { star: '太阴', mansion: '娄', deg: [8, 13] },
  { star: '木星', mansion: '角', deg: [1, 30] }, { star: '火星', mansion: '心', deg: [2, 3] },
  { star: '火星', mansion: '房', deg: [4, 4] }, { star: '土星', mansion: '斗', deg: [15, 21] },
  { star: '金星', mansion: '亢', deg: [5, 9] }, { star: '水星', mansion: '翼', deg: [8, 13] },
  { star: '紫气', mansion: '奎', deg: [11, 15] }, { star: '月孛', mansion: '星', deg: [3, 5] },
  { star: '计都', mansion: '轸', deg: [13, 16] },
];

// 「住明匪贱」高明之地：卯明堂/午轩辕/戌武库
const MING_PLACES: Record<string, string> = { '卯': '明堂', '午': '轩辕', '戌': '武库' };

// 宫五行（不一元辰/四主咸屯用）
const PALACE_WUXING: Record<string, string> = {
  '子': '土', '丑': '土', '寅': '木', '亥': '木', '卯': '火', '戌': '火',
  '辰': '金', '酉': '金', '巳': '水', '申': '水', '午': '太阳', '未': '太阴',
};

// 纳音→五行
function nayinToWuxing(nayin: string): string {
  if (nayin.includes('金')) return '金';
  if (nayin.includes('木')) return '木';
  if (nayin.includes('水')) return '水';
  if (nayin.includes('火')) return '火';
  if (nayin.includes('土')) return '土';
  return '';
}

const SEASONS = ['春', '夏', '秋', '冬'] as const;
function seasonOf(zhi: string): string {
  // 寅正月（立春起）：寅卯辰春/巳午未夏/申酉戌秋/亥子丑冬
  if (['寅', '卯', '辰'].includes(zhi)) return '春';
  if (['巳', '午', '未'].includes(zhi)) return '夏';
  if (['申', '酉', '戌'].includes(zhi)) return '秋';
  return '冬';
}

const SANYAO = ['太阳', '太阴', '木星', '火星', '土星', '金星', '水星'];
const SIYU = ['紫气', '月孛', '罗睺', '计都'];

export function assessYuanmiao42(chart: AstroChart): YuanmiaoNote[] {
  const notes: YuanmiaoNote[] = [];
  const stars = Object.values(chart.stars);
  const byName = (n: string) => stars.find((s) => s.name === n);
  const mingGong = chart.mingGongName;
  const mingDu = chart.mingDuName;

  // ── 1 登殿入庙：主星/命坐度级正庙 ──
  {
    const hits: string[] = [];
    for (const e of YUANMIAO_ZHENGMIAO) {
      const sp = byName(e.star);
      if (sp && sp.mansionName === e.mansion && sp.mansionDegree >= e.deg[0] && sp.mansionDegree <= e.deg[1]) {
        hits.push(`${e.star}正庙${e.mansion}${e.deg[0]}-${e.deg[1]}度`);
      }
    }
    if (hits.length) {
      notes.push({ rule: '登殿入庙', verdict: `${hits.join('、')}，如仕宦之在朝堂，上格之命`, quote: '凡星辰之登庙升殿入垣局者，如仕宦之在朝堂，乃上格之命也' });
    }
  }

  // ── 2 躔泄居嗔：泄气躔（土躔金/木躔火/水躔木/火躔土）──
  {
    const XIE: Array<[string, string]> = [['土星', '金星'], ['木星', '火星'], ['水星', '木星'], ['火星', '土星']];
    const hits: string[] = [];
    for (const [a, b] of XIE) {
      const sa = byName(a); const sb = byName(b);
      if (sa && sb && sa.palaceName === sb.palaceName) hits.push(`${a}躔${b}同宫`);
    }
    if (hits.length) {
      notes.push({ rule: '躔泄居嗔', verdict: `${hits.join('、')}，泄我之气耗散精神（我生之者）`, quote: '躔泄者，如土躔金，木躔火，水躔木，火躔土之类…泄者，言我生之者，泄我之气，耗散精神也' });
    }
  }

  // ── 3 失时得令：季节四政（月支定季）──
  {
    const bazi = chart.bazi as unknown as { month?: { zhi?: string } } | undefined;
    const monZhi = bazi?.month?.zhi;
    if (monZhi) {
      const season = seasonOf(monZhi);
      for (const [star, seasons] of Object.entries(SHI_SEASON)) {
        const sp = byName(star);
        if (sp && seasons.includes(season)) {
          notes.push({ rule: '失时得令', verdict: `${season}见${star}为失时，犹草木之逢冬`, quote: '失时得令…如春土、夏金、秋木、冬火…皆为失时' });
          break;
        }
      }
      for (const [star, seasons] of Object.entries(DE_SEASON)) {
        const sp = byName(star);
        if (sp && seasons.includes(season)) {
          notes.push({ rule: '失时得令', verdict: `${season}见${star}为得令，犹花木之遇春`, quote: '得令者，如春木、夏火、秋金、冬水…加为恩星得度，主大贵显也' });
          break;
        }
      }
    }
  }

  // ── 4 分出奴党：气孛罗计不与身主度主命主共躔 ──
  {
    const zhuNames = [chart.mingGongRuler, chart.mingDuRuler].filter(Boolean);
    const hits: string[] = [];
    for (const nu of SIYU) {
      const sn = byName(nu);
      if (!sn) continue;
      for (const zn of zhuNames) {
        const zs = stars.find((s) => s.name === zn || s.name.includes(zn));
        if (zs && zs.palaceName === sn.palaceName) hits.push(`${nu}与主星${zn}共躔${sn.palaceName}宫`);
      }
    }
    if (hits.length) {
      notes.push({ rule: '分出奴党', verdict: `${hits.join('、')}，小人犯主之象；主星旺奴星弱则无害`, quote: '气孛罗计乃五星之奴，不宜与身主度主及命主共躔，此则小人犯主之象也' });
    }
  }

  // ── 5 七政并旺 ──
  {
    const hits: string[] = [];
    for (const [star, palaces] of Object.entries(QIZHENG_BINGWANG)) {
      const sp = byName(star);
      if (sp && palaces.includes(sp.palaceName)) hits.push(`${star}居${sp.palaceName}`);
    }
    if (hits.length >= 3) {
      notes.push({ rule: '七政并旺', verdict: `${hits.join('、')}，各得其所，富贵之原`, quote: '日月五星各得其所，富贵之原，如日午月未，水居巳申…' });
    }
  }

  // ── 6 四主咸屯：身/命/度/寿（寿元主=年柱纳音五行）被恶曜伤夹居陷 ──
  {
    const bazi = chart.bazi as unknown as { year?: { nayin?: string } } | undefined;
    const nayinWx = bazi?.year?.nayin ? nayinToWuxing(bazi.year.nayin) : '';
    const evil = [...SIYU];
    const zhuList: Array<[string, string | null]> = [
      ['命主', chart.mingGongRuler || null], ['度主', chart.mingDuRuler || null], ['身主', '太阴'],
      ['寿元主', nayinWx ? SANYAO.find((n) => byName(n) && (
        (nayinWx === '金' && n === '金星') || (nayinWx === '木' && n === '木星') ||
        (nayinWx === '水' && n === '水星') || (nayinWx === '火' && n === '火星') ||
        (nayinWx === '土' && n === '土星'))) || null : null],
    ];
    const hits: string[] = [];
    for (const [label, zn] of zhuList) {
      if (!zn) continue;
      const zs = stars.find((s) => s.name === zn || s.name.includes(zn));
      if (!zs) continue;
      const injured = evil.some((en) => { const es = byName(en); return es && es.palaceName === zs.palaceName; });
      const weak = zs.brightness === '暗';
      if (injured || weak) hits.push(`${label}${zn}${injured ? '被四余伤' : ''}${injured && weak ? '且' : ''}${weak ? '居陷' : ''}`);
    }
    if (hits.length) {
      notes.push({ rule: '四主咸屯', verdict: `${hits.join('、')}，必主贫夭`, quote: '身主命主度主寿元主四主，被恶曜所伤、所夹或居陷弱、失经，必主贫夭' });
    }
  }

  // ── 7 不一元辰：年干禄刃异读（对拍 TenGanHuaYao 禄字段）──
  {
    const bazi = chart.bazi as unknown as { year?: { gan?: string } } | undefined;
    const yearGan = bazi?.year?.gan;
    if (yearGan && YUANCHEN_GAN[yearGan]) {
      notes.push({ rule: '不一元辰', verdict: `${yearGan}生人：${YUANCHEN_GAN[yearGan].join('；')}`, quote: '论星以本元为主，生年干支所属，贵贱吉凶星辰各有不同' });
    }
  }

  // ── 8 住明匪贱：身命主在卯/午/戌高明之地 ──
  {
    const hits: string[] = [];
    const zhuNames = [chart.mingGongRuler, chart.mingDuRuler].filter(Boolean);
    for (const zn of zhuNames) {
      const zs = stars.find((s) => s.name === zn || s.name.includes(zn));
      if (zs && MING_PLACES[zs.palaceName]) hits.push(`${zn}居${zs.palaceName}宫(${MING_PLACES[zs.palaceName]})`);
    }
    if (MING_PLACES[mingGong]) hits.push(`命坐${mingGong}宫(${MING_PLACES[mingGong]})`);
    if (hits.length) {
      notes.push({ rule: '住明匪贱', verdict: `${hits.join('、')}，不可作下贱命论`, quote: '明者，高明之地，如卯上谓之明堂，午上谓之轩辕，戌上谓之武库' });
    }
  }

  // ── 9 身空害卸：太阴坐六甲空（对拍 XUN_KONGWANG 旬空表）──
  {
    const bazi = chart.bazi as unknown as { day?: { ganzhi?: string } } | undefined;
    const moon = byName('太阴');
    const dayGz = bazi?.day?.ganzhi;
    if (moon && dayGz) {
      const kw = kongwangOfGz(dayGz);
      if (kw && kw.includes(moon.palaceName)) {
        notes.push({ rule: '身空害卸', verdict: `太阴坐${moon.palaceName}宫六甲空，空则杀神不害，太阴空而明万里`, quote: '太阴好静宜空，喜独行，或在六甲空，空则杀神不害' });
      }
    }
  }

  // ── 10 日月着明：昼从日夜从月、命近日月 ──
  {
    const sun = byName('太阳'); const moon = byName('太阴');
    if (sun && moon) {
      const nearStar = chart.isDaytime ? sun : moon;
      const near = nearStar.palaceName === mingGong || nearStar.mansionName === mingDu;
      if (near) {
        notes.push({ rule: '日月着明', verdict: `${chart.isDaytime ? '昼生从日' : '夜生从月'}，${nearStar.name}向命，身命官福近${nearStar.name}者贵`, quote: '昼生从日，夜生从月，必须日月分明…身命官福近太阳者贵' });
      }
    }
  }

  // ── 11 福官清健：官禄主入庙近日月无四余冲制 ──
  {
    const guanLu = stars.find((s) => s.palaceName && s.derivedHouse === '官禄');
    const ruler = guanLu ? guanLu.name : null;
    const rs = ruler ? byName(ruler) : null;
    if (rs) {
      const harmed = SIYU.some((en) => { const es = byName(en); return es && Math.abs(es.palaceIndex - rs.palaceIndex) === 6; });
      const nearMing = rs.palaceName === mingGong || Math.abs(rs.palaceIndex - (byName('太阳')?.palaceIndex ?? rs.palaceIndex)) <= 1;
      if (!harmed && nearMing) {
        notes.push({ rule: '福官清健', verdict: `官禄主${rs.name}清健近日月，为官有名有誉`, quote: '美莫美于福官…二星只要入庙归垣近太阳太阴，无凶煞冲制，方为发福' });
      }
    }
  }

  return notes;
}

// 日柱干支→旬空二支（六甲空，与 bazi_kongwang 同口径独立转录）
function kongwangOfGz(gz: string): [string, string] | null {
  const GAN = '甲乙丙丁戊己庚辛壬癸';
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const gi = GAN.indexOf(gz[0]); const zi = ZHI.indexOf(gz[1]);
  if (gi < 0 || zi < 0) return null;
  const xunStartZhi = (zi - gi + 12) % 12;
  // 旬首支：甲X（X=旬首支序）；空亡=旬首前二支
  const k1 = (xunStartZhi + 10) % 12; const k2 = (xunStartZhi + 11) % 12;
  return [ZHI[k1], ZHI[k2]];
}
