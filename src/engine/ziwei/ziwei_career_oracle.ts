// B1877 《紫微斗数全书》职业断诀三条（商贾/术艺/僧道）注记引擎
// 语料：docs/gj/txt/ziwei_doushu_quanshu.txt 四等诀后职业章
// （锚点「论人有无商贾之命」）：
// ①商贾：「贪月同殺会机梁，因财计利作经商。须知暮夜无眠睡，
//   湖海营营自走忙」「经商紫府遇擎羊，武曲迁移利市场。殺破
//   廉贞同左右，羊铃火宿远传扬」
// ②术艺：「寅申巳亥安命或辰戌丑未遇有贪狼，武曲在命化忌加
//   殺必作细巧艺术之人也」「破武未宫多巧艺，巳亥安命正相宜。
//   破军廉贞居卯酉，细巧之人定艺奇。天机天相命身中，帝令财
//   星入墓宫。天府若居迁移位，平生定是作奇工」
// ③僧道：「紫微居卯酉遇劫空者，命无主星又兼羊火劫空化忌者，
//   更看父母妻子三宫有殺者，方可断及。寅年申月巳日亥时，四
//   正殺凑化忌，男僧道，女尼姑」
// 注记级输出，与 ziwei_patterns 格级体系不重复、无评分。

import type { ZiweiChart } from './ziwei_engine';
import { getBrightness } from './ziwei_engine.ts';

export interface CareerNote {
  career: string;
  verdict: string;
  quote: string;
}

const SIX_SHA = ['擎羊', '陀罗', '火星', '铃星', '地劫', '地空'];

function dizhiOf(chart: ZiweiChart, palaceIdx: number): string {
  return chart.palaces[palaceIdx]?.dizhi ?? '';
}

function palaceOfStar(chart: ZiweiChart, star: string): number {
  return chart.palaces.findIndex(
    (p) => p.mainStars.includes(star) || p.auxStars.includes(star),
  );
}

function shaCountIn(chart: ZiweiChart, palaceIdx: number): number {
  const p = chart.palaces[palaceIdx];
  if (!p) return 0;
  return (
    p.shaStars.filter((s) => SIX_SHA.includes(s)).length +
    p.miscStars.filter((s) => SIX_SHA.includes(s)).length
  );
}

export function assessCareerOracle(chart: ZiweiChart): CareerNote[] {
  const notes: CareerNote[] = [];
  const ming = chart.mingGong;
  const shen = chart.shenGong;
  const mingDz = dizhiOf(chart, ming);
  const mingStars = [
    ...chart.palaces[ming].mainStars,
    ...chart.palaces[ming].auxStars,
  ];

  // ①商贾线 A：贪狼+月(太阴)+殺同会机梁（三方四正星系聚合）
  const sf = [ming, (ming + 4) % 12, (ming + 8) % 12, (ming + 6) % 12];
  const sfStars = new Set<string>();
  for (const idx of sf) {
    const p = chart.palaces[idx];
    for (const s of [...p.mainStars, ...p.auxStars]) sfStars.add(s);
  }
  const hasTan = sfStars.has('贪狼');
  const hasYue = sfStars.has('太阴');
  const hasSha1 = ['七杀', '破军'].some((s) => sfStars.has(s));
  const hasJiLiang = sfStars.has('天机') || sfStars.has('天梁');
  if (hasTan && hasYue && hasSha1 && hasJiLiang) {
    notes.push({
      career: '商贾',
      verdict: '贪月同殺会机梁——因财计利作经商，暮夜无眠，湖海营营',
      quote: '贪月同殺会机梁，因财计利作经商。须知暮夜无眠睡，湖海营营自走忙',
    });
  }
  // ①商贾线 B：紫府+擎羊同宫（经商）；武曲在迁移（利市场）
  const ziIdx = palaceOfStar(chart, '紫微');
  const fuIdx = palaceOfStar(chart, '天府');
  if (ziIdx >= 0 && ziIdx === fuIdx && shaCountIn(chart, ziIdx) > 0 &&
      chart.palaces[ziIdx].shaStars.includes('擎羊')) {
    notes.push({
      career: '商贾',
      verdict: '经商紫府遇擎羊——因财求利',
      quote: '经商紫府遇擎羊，武曲迁移利市场',
    });
  }
  const wuIdx = palaceOfStar(chart, '武曲');
  const qianYi = chart.palaces.findIndex((p) => p.name === '迁移');
  if (wuIdx >= 0 && wuIdx === qianYi) {
    notes.push({
      career: '商贾',
      verdict: '武曲在迁移——利市场经营',
      quote: '经商紫府遇擎羊，武曲迁移利市场',
    });
  }

  // ②术艺线 A：武曲在命化忌加殺（寅申巳亥命 或 辰戌丑未见贪狼）
  const mingSiHai = ['寅', '申', '巳', '亥'].includes(mingDz);
  const mingChenXu = ['辰', '戌', '丑', '未'].includes(mingDz) && sfStars.has('贪狼');
  const mingHasWu = mingStars.includes('武曲');
  const mingJi = chart.palaces[ming].sihua.includes('化忌');
  const mingSha = shaCountIn(chart, ming);
  if (mingHasWu && mingJi && mingSha > 0 && (mingSiHai || mingChenXu)) {
    notes.push({
      career: '术艺',
      verdict: '武曲在命化忌加殺——必作细巧艺术之人',
      quote: '寅申巳亥安命或辰戌丑未遇有贪狼，武曲在命化忌加殺必作细巧艺术之人也',
    });
  }
  // ②术艺线 B：破武未宫 / 破廉卯酉（细巧艺奇）
  const poIdx = palaceOfStar(chart, '破军');
  if (poIdx >= 0 && ming === poIdx) {
    const poDz = dizhiOf(chart, poIdx);
    const poStars = chart.palaces[poIdx].mainStars;
    if (poDz === '未' && poStars.includes('武曲')) {
      notes.push({
        career: '术艺',
        verdict: '破武未宫——多巧艺',
        quote: '破武未宫多巧艺，巳亥安命正相宜',
      });
    }
    if (['卯', '酉'].includes(poDz) && poStars.includes('廉贞')) {
      notes.push({
        career: '术艺',
        verdict: '破军廉贞居卯酉——细巧之人定艺奇',
        quote: '破军廉贞居卯酉，细巧之人定艺奇',
      });
    }
  }
  // ②术艺线 C：天机天相命身中 / 天府居迁移（奇工）
  const jiIdx = palaceOfStar(chart, '天机');
  const xiangIdx = palaceOfStar(chart, '天相');
  if (((jiIdx === ming || jiIdx === shen) && (xiangIdx === ming || xiangIdx === shen))) {
    notes.push({
      career: '术艺',
      verdict: '天机天相命身中——帝令财星入墓宫',
      quote: '天机天相命身中，帝令财星入墓宫',
    });
  }
  const tianfuIdx = palaceOfStar(chart, '天府');
  if (tianfuIdx >= 0 && tianfuIdx === qianYi) {
    notes.push({
      career: '术艺',
      verdict: '天府居迁移——平生定是作奇工',
      quote: '天府若居迁移位，平生定是作奇工',
    });
  }

  // ③僧道线 A：紫微居卯酉+劫空+命无主星+羊火化忌+父母妻子三宫有殺
  if (['卯', '酉'].includes(mingDz) && ziIdx === ming) {
    const hasJieKong =
      chart.palaces[ming].shaStars.some((s) => ['地劫', '地空'].includes(s)) ||
      chart.palaces[ming].miscStars.some((s) => ['地劫', '地空'].includes(s) || s === '劫空');
    const hasYangHuo =
      chart.palaces[ming].shaStars.some((s) => ['擎羊', '火星'].includes(s));
    const mingWuZhu = chart.palaces[ming].mainStars.filter((s) => s !== '紫微').length === 0;
    const fuMu = chart.palaces.findIndex((p) => p.name === '父母');
    const qiZi = chart.palaces.findIndex((p) => p.name === '子女');
    const sanGongSha =
      shaCountIn(chart, fuMu) > 0 && shaCountIn(chart, qiZi) > 0;
    if (hasJieKong && hasYangHuo && mingWuZhu && sanGongSha && mingJi) {
      notes.push({
        career: '僧道',
        verdict: '紫微居卯酉遇劫空、命无主星、羊火化忌、父母妻子三宫有殺——可断僧道',
        quote: '紫微居卯酉遇劫空者，命无主星又兼羊火劫空化忌者，更看父母妻子三宫有殺者，方可断及',
      });
    }
  }
  // ③僧道线 B：寅年申月巳日亥时四正殺凑化忌（男僧道女尼姑）——
  // 诚实差距：斗数盘无月日时干支四柱位，仅年支可核，登记不实装。

  // —— B2997 僧道诗曰三首（语证 ziwei_doushu_quanshu.txt L5623-5625，B1877 散文线只出
  //    判定行，诗面未拆；与散文线互补不重复——散文线条件更严，诗面为宽松星象归纳）——
  // 诗①「极居卯酉遇劫空，十人之命九为僧」：紫微居卯酉+劫空同宫（比散文线宽松：不要求
  //    命无主星/羊火化忌/三宫有殺——诗面归纳级；劫空同位恒并存见 ziwei_dayun_enhanced B2996 注）。
  // 诗②「命坐空乡定出家，文星相会实堪夸」：命宫无主星（借对宫论）且三方四正见昌曲
  //    （文星相会）——空乡+文星受荫清闲面。
  // 诗③「天机七杀破梁同，羽客僧流命所逢」：天机/七杀/破军/天梁四星任二在身命三方四正
  //    会聚，加太阳或紫微同会→伶仃孤克终局面（严口径：需 4 星会聚且见太阳/帝座）。
  const mingP27 = chart.palaces[ming];
  const mingAllStars27 = [...mingP27.mainStars, ...mingP27.auxStars];
  const mingSfStars27 = new Set(sfStars);
  for (const s of mingAllStars27) mingSfStars27.add(s);
  const jiekongInMing27 =
    mingP27.shaStars.some((s) => ['地劫', '地空'].includes(s)) ||
    mingP27.miscStars.some((s) => ['地劫', '地空'].includes(s));
  // 诗① 极居卯酉遇劫空
  if (['卯', '酉'].includes(mingDz) && mingAllStars27.includes('紫微') && jiekongInMing27) {
    notes.push({
      career: '僧道',
      verdict: '极居卯酉遇劫空——十人之命九为僧，道释岩泉有分清闲幽静（诗面归纳；散文严判另见散文线）',
      quote: '极居卯酉遇劫空，十人之命九为僧。道释岩泉皆有分，清闲幽静度平生',
    });
  }
  // 诗② 命坐空乡+文星相会
  const wenStars27 = mingSfStars27.has('文昌') || mingSfStars27.has('文曲');
  if (mingP27.mainStars.length === 0 && wenStars27) {
    notes.push({
      career: '僧道',
      verdict: '命坐空乡（无主星借对宫）而文星相会——受荫清闲福可嘉（诗面归纳）',
      quote: '命坐空乡定出家，文星相会实堪夸。若还文曲临身命，受荫清闲福可嘉',
    });
  }
  // 诗③ 天机七杀破梁同+太阳/帝座——羽客僧流
  const yukeSet27 = ['天机', '七杀', '破军', '天梁'].filter((s) => mingSfStars27.has(s));
  const yangOrDi27 = mingSfStars27.has('太阳') || mingSfStars27.has('紫微');
  if (yukeSet27.length >= 2 && yangOrDi27) {
    notes.push({
      career: '僧道',
      verdict: `${yukeSet27.join('、')}会身命${yangOrDi27 ? '更见' + (mingSfStars27.has('太阳') ? '太阳' : '帝座') : ''}——羽客僧流命所逢，伶仃孤克命方终（诗面归纳）`,
      quote: '天机七杀破梁同，羽客僧流命所逢。更若太阳兼帝座，伶仃孤克命方终',
    });
  }

  // —— B2997 术艺诗①「闲宫贪狼何生业，不是屠人须打铁」——闲宫（寅申巳亥四生/辰戌
  //    丑未四库）贪狼坐命+见殺（贪狼系自好游乐巧艺，加殺落偏门巧业——屠人打铁捕猎面；
  //    与散文线「武曲化忌加殺」互补：散文线严判正艺，诗面闲宫+殺归纳偏门巧业）。亮度
  //    陷地加殺→凶面措辞（贪狼陷宫失教化本义）。
  const isXianGong27 = ['寅', '申', '巳', '亥', '辰', '戌', '丑', '未'].includes(mingDz);
  const mingSha27 = mingP27.shaStars.filter((s) => SIX_SHA.includes(s)).length +
    mingP27.miscStars.filter((s) => SIX_SHA.includes(s)).length;
  const tanInMing27 = mingAllStars27.includes('贪狼');
  const tanBrightness27 = mingAllStars27.includes('贪狼')
    ? getBrightness('贪狼', ming)
    : '';
  if (isXianGong27 && tanInMing27 && mingSha27 > 0) {
    const xian27 = ['陷', '不'].includes(tanBrightness27);
    notes.push({
      career: '术艺',
      verdict: `闲宫贪狼坐命见殺${mingSha27}位${xian27 ? '（贪狼落陷，凶面尤甚）' : ''}——诸般巧艺更能精，性好游牧并捕猎（诗面归纳）`,
      quote: '闲宫贪狼何生业，不是屠人须打铁。诸般巧艺更能精，性好游牧并捕猎',
    });
  }

  return notes;
}
