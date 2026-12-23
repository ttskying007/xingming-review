// B1849 三命通会·论食神 实装引擎
// 语料：docs/gj/txt/sanming_tonghui.txt L1730~L1750（论食神主体+天厨禄/福星贵人/食神同窠/食神带合/専食合禄/専印合禄外格）
// 概念红线：食神=日干所生顺数第三位（同性相生）；食神一名夀星一名爵星；
// 大忌偏印倒食；食神只宜一位；食神重见变为伤官。
// 语证引用严格取自语料原文（PUA 字符已按语义校正为「曰/云」）。

export interface ShiShenPillarLite { gan: string; zhi: string }
export interface ShiShenResult {
  grid: string;
  verdict: string;
  quote: string;
}

const SG_SHISHEN: Record<string, string> = {
  甲: '丙', 乙: '丁', 丙: '戊', 丁: '己', 戊: '庚',
  己: '辛', 庚: '壬', 辛: '癸', 壬: '甲', 癸: '乙',
};
const SG_PIAN_YIN: Record<string, string> = {
  甲: '壬', 乙: '癸', 丙: '甲', 丁: '乙', 戊: '丙',
  己: '丁', 庚: '戊', 辛: '己', 壬: '庚', 癸: '辛',
};
const SG_QI_SHA: Record<string, string> = {
  甲: '庚', 乙: '辛', 丙: '壬', 丁: '癸', 戊: '甲',
  己: '乙', 庚: '丙', 辛: '丁', 壬: '戊', 癸: '己',
};
const SG_PIAN_CAI: Record<string, string> = {
  甲: '戊', 乙: '己', 丙: '庚', 丁: '辛', 戊: '壬',
  己: '癸', 庚: '甲', 辛: '乙', 壬: '丙', 癸: '丁',
};
const SG_ZHENG_YIN: Record<string, string> = {
  甲: '癸', 乙: '壬', 丙: '乙', 丁: '壬', 戊: '丁',
  己: '丙', 庚: '己', 辛: '戊', 壬: '癸', 癸: '庚',
};
// 食神禄地（天厨禄）：食神干之临官禄支
const LU_ZHI: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
// 食神生旺地（近似：食神干禄地+旺地）
const SS_WANG_ZHI: Record<string, string[]> = {
  甲: ['寅', '卯', '亥'], 乙: ['卯', '寅', '午'],
  丙: ['巳', '午', '寅'], 丁: ['午', '巳', '戌'],
  戊: ['巳', '午', '寅'], 己: ['午', '巳', '未'],
  庚: ['申', '酉', '巳'], 辛: ['酉', '申', '子'],
  壬: ['亥', '子', '申'], 癸: ['子', '亥', '卯'],
};
// 食神墓库：火墓戌/土墓辰/金墓丑/水墓辰/木墓未
const SS_MU: Record<string, string> = {
  甲: '未', 乙: '未', 丙: '戌', 丁: '戌', 戊: '辰',
  己: '辰', 庚: '丑', 辛: '丑', 壬: '辰', 癸: '辰',
};
const YANG_RI = ['甲', '丙', '戊', '庚', '壬'];

function ganOf(ps: ShiShenPillarLite[], gan: string): number {
  return ps.filter((p, i) => i !== 2 && p.gan === gan).length;
}

// 外格 1：専食合禄（戊日庚申时）
function zhuanShiHeLu(ps: ShiShenPillarLite[], dayGan: string): ShiShenResult | null {
  if (dayGan !== '戊') return null;
  if (ps[3]?.gan !== '庚' || ps[3]?.zhi !== '申') return null;
  const bad = ['甲', '丙', '卯', '寅'].some(k => ps.some(p => p.gan === k || p.zhi === k));
  if (bad) return null;
  return {
    grid: '専食合禄',
    verdict: '専食合禄格——戊以庚为食神庚禄在申食神健旺，庚能虚合卯中乙木为贵气；纯粹者贵，喜秋冬生日旺爱财星印绶，怕冲刑破害',
    quote: '庚申时逢戊日名食神干旺之方嵗月犯甲丙卯寅此乃遇而不遇…庚申二字合乙卯二字要无甲木伤戊土卯字填实寅字冲提丙字伤庚则庚申方能转合',
  };
}

// 外格 2：専印合禄（六癸日庚申时）
function zhuanYinHeLu(ps: ShiShenPillarLite[], dayGan: string): ShiShenResult | null {
  if (dayGan !== '癸') return null;
  if (ps[3]?.gan !== '庚' || ps[3]?.zhi !== '申') return null;
  const bad = ['戊', '己', '午', '丙', '寅'].some(k => ps.some(p => p.gan === k || p.zhi === k));
  if (bad) return null;
  return {
    grid: '専印合禄',
    verdict: '専印合禄格——癸日见庚申时庚与戊同宫虚合巳中戊土癸日得官星，庚暗合乙木为爵星丙戊同宫为财三竒俱全；喜身旺印旺金水之运大发，忌入火乡',
    quote: '日干癸水时庚申生在秋冬富贵人大忌寅来冲贵气若生春夏惹灾迍…专印是逄癸日庚申暗合蛇宫财官隠隠在其中',
  };
}

// 外格 3：天厨禄（食神干支全见）
function tianChuLu(ps: ShiShenPillarLite[], dayGan: string): ShiShenResult | null {
  const ss = SG_SHISHEN[dayGan];
  const lu = LU_ZHI[ss];
  const hasGan = ps.some(p => p.gan === ss);
  const hasLu = ps.some(p => p.zhi === lu);
  if (!hasGan || !hasLu) return null;
  return {
    grid: '天厨禄',
    verdict: '天厨禄——食神位上就见禄（禄在' + lu + '），须干支全见方是；月令纯粹四柱顺食主福慧优游，更与财库相会主享父母财帛居官食禄丰厚',
    quote: '乃甲食丙丙禄在巳乃食神位上就见禄曰天厨禄须干支全见者方是若有丙无巳有巳无丙则非',
  };
}

// ═══ B1857 四外格（语料 L1736-1752）═══
// ①福星贵人：甲见丙寅丙子、乙见丁亥丁丑——遁本旬真食神，遇者非贵亦富
const FUXING_FOOD: Record<string, string[]> = {
  甲: ['丙寅', '丙子'],
  乙: ['丁亥', '丁丑'],
};
// ③食神带合：食神干遇合干——甲丙遇辛/己辛遇丙/乙遇丁壬/庚遇壬丁/丙遇戊癸/辛遇癸戊
const DAIHE: Record<string, string[]> = {
  甲: ['辛'], 乙: ['丁', '壬'], 丙: ['戊', '癸'], 丁: ['壬'],
  戊: ['癸'], 己: ['丙'], 庚: ['壬', '丁'], 辛: ['癸', '戊'],
  壬: ['丁'], 癸: ['戊'],
};
// ④墨池涌泉：日时干支对（主文贵）——辛巳得癸巳癸亥为正例
const MOCHI_PAIRS: Array<[string, string, string[]]> = [
  ['辛', '巳', ['癸巳', '癸亥']],
  ['丙', '寅', ['戊寅']],
  ['戊', '申', ['庚申']],
  ['己', '巳', ['辛亥']],
  ['庚', '午', ['壬申']],
  ['甲', '戌', ['丙寅']],
  ['壬', '辰', ['甲申']],
];
// 旬首表：六十甲子旬遁（判「本旬真食神」）
const XUN_FIRST: Record<string, string> = {
  甲子: '甲子', 甲戌: '甲戌', 甲申: '甲申', 甲午: '甲午', 甲辰: '甲辰', 甲寅: '甲寅',
};
const JIAZI60 = ['甲子', '乙丑', '丙寅', '丁卯', '戊辰', '己巳', '庚午', '辛未', '壬申', '癸酉',
  '甲戌', '乙亥', '丙子', '丁丑', '戊寅', '己卯', '庚辰', '辛巳', '壬午', '癸未',
  '甲申', '乙酉', '丙戌', '丁亥', '戊子', '己丑', '庚寅', '辛卯', '壬辰', '癸巳',
  '甲午', '乙未', '丙申', '丁酉', '戊戌', '己亥', '庚子', '辛丑', '壬寅', '癸卯',
  '甲辰', '乙巳', '丙午', '丁未', '戊申', '己酉', '庚戌', '辛亥', '壬子', '癸丑',
  '甲寅', '乙卯', '丙辰', '丁巳', '戊午', '己未', '庚申', '辛酉', '壬戌', '癸亥'];


// ═══ B1867 年柱立格接口（语料命例轴系：以年干为元神）═══
// 语料（食神同窠章）三命例实为「年干立格」轴：韩魏公戊申庚申
// 庚辰庚辰——年干戊、月干庚=戊之食神、月支申=庚禄（食神坐禄
// =互换生旺带禄贵）；秦桧庚午己丑乙卯壬午——年干庚、时干壬=
// 庚之食神、时支午=年支午重现（同窠）；王崇古乙亥辛巳戊申庚申
// ——年干乙、食神丁/丙柱无（诚实不命中）。
// 本接口与日干轴 assessShiShenWaiGe 并行（语义不同不互抢）。
const LU_ZHI_NZ: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

export function assessNianZhuShiShen(
  ps: ShiShenPillarLite[],
): ShiShenResult | null {
  const yearP = ps[0];
  if (!yearP) return null;
  const nianGan = yearP.gan;
  const ss = SG_SHISHEN[nianGan];
  if (!ss) return null;
  const nianZhi = yearP.zhi;
  // 食神位=月/时柱（年柱自见无食义）
  for (const i of [1, 3] as const) {
    const p = ps[i];
    if (!p || p.gan !== ss) continue;
    const sitLu = p.zhi === LU_ZHI_NZ[ss];
    const tongKe = p.zhi === nianZhi;
    if (!sitLu && !tongKe) continue;
    const posName = i === 1 ? '月' : '时';
    const detail = sitLu
      ? ss + '坐' + LU_ZHI_NZ[ss] + '禄（' + posName + '柱）——互换生旺带禄贵者大贵'
      : ss + '见' + posName + '柱支' + p.zhi + '与年支' + nianZhi + '重现——十三位即同乃本家物';
    return {
      grid: '年柱食神格',
      verdict: '年干' + nianGan + '食' + ss + '——' + detail + '（年柱立格轴系，语料命例型）',
      quote: '食神同窠谓甲食丙甲子人见丙子之类十三位即同乃本家物也得此者不贵即富月不如日日不如时若互换生旺带禄贵者大贵如韩魏公戊申庚申庚辰庚辰宋秦桧庚午己丑乙卯壬午又明王崇古少保乙亥辛巳戊申庚申是也',
    };
  }
  return null;
}

// ═══ B1869 倒食本家（食神同窠章平行线，年柱轴）+ 重叠带倒食 ═══
// 语料：「如倒食本家甲子年见壬子时庚子年见戊子时亦贵但损子」
// ——倒食（偏印）坐本家（时支=年支重现）→「亦贵但损子」。
// 判据：时柱干=年干之偏印 且 时支=年支（镜像同窠：同窠是
// 食神坐本家，倒食本家是偏印坐本家）。
// 另句（壶中子）：「犯倒食在命多被人挠重叠带者在防儿则言
// 乏乳在老人则言缺食」——两柱及以上偏印=重叠带加重。
// 与 assessNianZhuShiShen 不互抢：食神干≠偏印干条件互斥。
export function assessDaoShiBenJia(
  ps: ShiShenPillarLite[],
): ShiShenResult | null {
  const yearP = ps[0];
  const hourP = ps[3];
  if (!yearP || !hourP) return null;
  const nianGan = yearP.gan;
  const py = SG_PIAN_YIN[nianGan];
  if (!py) return null;
  // ①倒食本家：时柱=偏印干+年支重现
  if (hourP.gan === py && hourP.zhi === yearP.zhi) {
    return {
      grid: '倒食本家',
      verdict: '倒食本家——年' + nianGan + yearP.zhi + '见' + py + yearP.zhi + '时，倒食坐本家亦贵但损子（同窠镜像：枭夺食被本家气驯化故贵，然枭终夺食故损子）',
      quote: '如倒食本家甲子年见壬子时庚子年见戊子时亦贵但损子',
    };
  }
  // ②重叠带倒食：四柱偏印干出现≥2（犯倒食在命+重叠带）
  const pyCount = ps.filter((p) => p.gan === py).length;
  if (pyCount >= 2) {
    return {
      grid: '重叠带倒食',
      verdict: '犯倒食在命多被人挠——重叠带者，在防儿则言乏乳，在老人则言缺食（四柱' + py + '见' + pyCount + '位）',
      quote: '犯倒食在命多被人挠重叠带者在防儿则言乏乳在老人则言缺食',
    };
  }
  return null;
}

/** B1857 外格群：墨池涌泉→福星贵人→食神同窠→食神带合（凤池语料无独立段，诚实不实装） */
export function assessShiShenWaiGe(
  ps: ShiShenPillarLite[],
  dayGan: string,
): ShiShenResult | null {
  // ④墨池涌泉：日柱（或时柱）干支 + 他柱干支对
  for (const [dg, dz, mates] of MOCHI_PAIRS) {
    if (dayGan !== dg) continue;
    const riZhi = ps[2]?.zhi;
    if (riZhi !== dz) continue;
    const hit = ps.some((p, i) => i !== 2 && mates.includes(p.gan + p.zhi));
    if (hit) {
      return {
        grid: '墨池涌泉',
        verdict: '墨池涌泉格主文贵——' + dg + dz + '得' + mates.join('、') + '（如陈朝议辛巳壬辰癸巳癸亥是也推此类' + dg + dz + '爱' + mates[0] + '）',
        quote: '墨池涌泉谓辛巳得癸巳癸亥如陈朝议辛巳壬辰癸巳癸亥是也推此类丙寅爱戊寅戊申爱庚申己巳爱辛亥庚午爱壬申甲戌爱丙寅壬辰爱甲申皆同此格主文贵',
      };
    }
  }
  // ①福星贵人：食神干支全见且在本旬（遁得本旬中真食神）
  const fx = FUXING_FOOD[dayGan];
  if (fx) {
    const dayPillar = ps[2]?.gan + ps[2]?.zhi;
    const xunKey = Object.keys(XUN_FIRST).find((k) => {
      const idx = JIAZI60.indexOf(dayPillar);
      const first = JIAZI60.indexOf(k);
      return idx >= 0 && idx >= first && idx < first + 10 && (idx - first) % 10 === idx - first;
    });
    const inXun = (target: string): boolean => {
      if (!xunKey) return false;
      const first = JIAZI60.indexOf(xunKey);
      const t = JIAZI60.indexOf(target);
      return t >= first && t < first + 10;
    };
    const hit = ps.some((p, i) => i !== 2 && fx.includes(p.gan + p.zhi) && inXun(p.gan + p.zhi));
    if (hit) {
      return {
        grid: '福星贵人',
        verdict: '福星贵人主享受自然遇者非贵亦富——' + dayGan + '人见' + fx.join('、') + '（遁得本旬中真食神）',
        quote: '福星贵人乃甲人见丙寅丙子乙人见丁亥丁丑遁得本旬中真食神主享受自然遇者非贵亦富余例',
      };
    }
  }
  // ②食神同窠（B1861 升级：年/日双基准+命例校验）：
  // 语料基准三型——①甲子人见丙子（年柱干支对）；②韩魏公
  // 戊申庚申庚辰庚辰（年干戊食庚+年支申重现于时支）；③秦桧
  // 庚午己丑乙卯壬午（年干庚食壬+年支午重现于时支）。
  // 本家支=年支（语料三命例均年支重现）；食神位=年柱或时柱
  // （月柱属月令格范畴）；互换生旺带禄贵=食神位坐自坐禄支
  // →判词升级「互换生旺带禄贵者大贵」。
  const ss = SG_SHISHEN[dayGan];
  if (ss) {
    const yearP = ps[0];
    const hourP = ps[3];
    const dayZhi = ps[2]?.zhi;
    const yearZhi = yearP?.zhi;
    const LU_ZHI_60: Record<string, string> = {
      甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
      己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
    };
    // 食神同窠位=「食神干+本家支」：本家支=日支（B1857 原语义）
    // 或年支（B1861 年柱基准）；位=年/日/时柱（月柱属月令格）。
    const tkAt = (p?: { gan: string; zhi: string }): boolean =>
      !!p && p.gan === ss && (p.zhi === dayZhi || p.zhi === yearZhi);
    const tkYear = tkAt(yearP);   // 年柱见（甲子人见丙子型）
    const tkHour = tkAt(hourP);   // 时柱见（月不如日日不如时）
    const tkDay = ps[2]?.gan === ss && (ps[2]?.zhi === dayZhi || ps[2]?.zhi === yearZhi);
    if (tkYear || tkHour || tkDay) {
      const luZhi = LU_ZHI_60[ss];
      const huHuan = (tkHour && hourP!.zhi === luZhi) || (tkYear && yearP!.zhi === luZhi) || (tkDay && ps[2]!.zhi === luZhi);
      return {
        grid: '食神同窠',
        verdict: '食神同窠谓' + dayGan + '食' + ss + '，' + dayGan + (yearP?.gan === dayGan ? yearZhi : '') + '人见' + ss + yearZhi + '之类十三位即同乃本家物也得此者不贵即富月不如日日不如时' + (huHuan ? '——互换生旺带禄贵者大贵' : '') + '（如倒食本家亦贵但损子）',
        quote: '食神同窠谓甲食丙甲子人见丙子之类十三位即同乃本家物也得此者不贵即富月不如日日不如时若互换生旺带禄贵者大贵如韩魏公戊申庚申庚辰庚辰宋秦桧庚午己丑乙卯壬午又明王崇古少保乙亥辛巳戊申庚申是也如倒食本家甲子年见壬子时庚子年见戊子时亦贵但损子',
      };
    }
  }
  // ③食神带合：食神透且带合干（主为官有权印）
  const he = DAIHE[dayGan];
  if (ss && he && ganOf(ps, ss) > 0) {
    const heGan = he.find((h) => ganOf(ps, h) > 0);
    if (heGan) {
      return {
        grid: '食神带合',
        verdict: '食神带合主为官有权印——' + dayGan + '人见' + ss + '有' + heGan + '合',
        quote: '食神带合谓甲人见丙有辛合巳人见辛有丙合乙见丁壬庚见壬丁丙见戊癸辛见癸戊之例主为官有权印',
      };
    }
  }
  return null;
}

export function assessShiShen(
  ps: ShiShenPillarLite[],
  dayGan: string,
  monthZhi: string,
): ShiShenResult | null {
  const ss = SG_SHISHEN[dayGan];
  if (!ss) return null;
  const waige = zhuanShiHeLu(ps, dayGan) ?? zhuanYinHeLu(ps, dayGan) ?? tianChuLu(ps, dayGan);
  if (waige) return waige;

  const ssGanCount = ganOf(ps, ss);
  const py = SG_PIAN_YIN[dayGan];
  const pianYinTou = ganOf(ps, py) > 0;
  const qs = SG_QI_SHA[dayGan];
  const shaTou = ganOf(ps, qs) > 0;
  const pc = SG_PIAN_CAI[dayGan];
  const caiTou = ganOf(ps, pc) > 0;
  const zy = SG_ZHENG_YIN[dayGan];
  const zhengYinTou = ganOf(ps, zy) > 0;

  // 入口守卫：食神不透且月支非食神生旺地 → 不入论
  const wangZhi = SS_WANG_ZHI[dayGan] ?? [];
  if (ssGanCount === 0 && !wangZhi.includes(monthZhi)) return null;

  // T4 食多散气
  if (ssGanCount >= 2) {
    return {
      grid: '*',
      verdict: '食神重见变为伤官令人少子——一木叠逢火位名为散气之文，食神只宜一位不宜太多恐窃本元之气；食神多者宜行印运食少者不宜',
      quote: '食神只宜一位不宜太多恐窃本元之气经云一木叠逢火位名为散气之文是也食神多者宜行印运食少者不宜…食神重见变为伤官令人少子',
    };
  }

  // T1 倒食（枭神夺食）
  if (ssGanCount === 1 && pianYinTou) {
    return {
      grid: '*',
      verdict: '食神大忌偏印为倒食——主为人有始无终容貌欹邪身材小心性局促多欲无成；食神制煞逢枭不贫则夭；若逢倒食之神决主财多耗散',
      quote: '食神大忌偏印为倒食主为人有始无终容貌欹邪身材小心性局促多欲无成…元理赋云食神制煞逢枭不贫则夭',
    };
  }

  // T6 食神入墓
  const muZhi = SS_MU[dayGan];
  const ssZhi = ps.find(p => p.gan === ss)?.zhi;
  if (ssGanCount === 1 && ssZhi === muZhi) {
    return {
      grid: '*',
      verdict: '食神不可入墓即是伤官入墓住夀难延——大忌空亡更有官煞显露为太医师巫术数九流之士',
      quote: '食神重见变为伤官令人少子纵有或带破抝性又不可入墓即是伤官入墓住夀难延大忌空亡',
    };
  }

  // T5 食神制煞/生财
  if (ssGanCount === 1 && shaTou) {
    return {
      grid: '*',
      verdict: '食神制煞——凡命遇财煞之地食神旺相煞被食制不敢为祸财被食生充裕不竭；煞被食制化为权',
      quote: '其食神丙火能制伏庚煞使不得尅伤甲木能生戊财使为甲木所用凡命遇财煞之地食神旺相煞被食制不敢为祸财被食生充裕不竭',
    };
  }
  if (ssGanCount === 1 && caiTou && !shaTou) {
    return {
      grid: '*',
      verdict: '食神生财——甲生丙本为泄气丙生戊为甲偏财偏财是天禄自然之财不劳己之心力享见成福禄；柱中虽喜见财亦不宜多多则不清不过一富翁而已',
      quote: '甲生丙本为泄气丙生戊为甲偏财偏财是天禄自然之财不劳巳之心力享见成福禄',
    };
  }

  // T3 食神一位纯粹（暗合官印贵线）
  if (ssGanCount === 1 && !zhengYinTou) {
    const yang = YANG_RI.includes(dayGan);
    return {
      grid: '*',
      verdict: yang
        ? '食神纯粹——阳日食神暗合官星官印不要明显但得食神纯粹主贵而有禄富而有夀；食神生旺胜似财官'
        : '食神纯粹——隂日食神暗合正印官印不要明显但得食神纯粹主贵而有禄富而有夀；食神生旺胜似财官',
      quote: '阳日食神暗合官星隂日食神暗合正印官印不要明显但得食神纯粹主贵而有禄富而有夀食神只宜一位不宜太多',
    };
  }

  // T2 月令生旺
  return {
    grid: '*',
    verdict: '食神月令生旺——此格要日主食神俱生旺无冲破主人财厚食丰福量寛曰肌体肥大优游自足有子息有夀考；食神生旺胜似财官',
    quote: '此格要日主食神俱生旺无冲破主人财厚食丰福量寛曰肌体肥大优游自足有子息有夀考…食神生旺胜似财官是也',
  };
// B1857 四外格（食神带合/福星贵人/食神同窠/墨池涌泉）——
  // 语料定位为「食神成格后的加成描述」而非独立变格，
  // 故置于主纲（含 T2 月令生旺）之后作兜底；専食/専印/
  // 天厨禄仍为最优先变格（B1849 序不回退）。
  const jiaCheng = assessShiShenWaiGe(ps, dayGan);
  if (jiaCheng) return jiaCheng;
}
