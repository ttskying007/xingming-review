/**
 * B3036 卷十二赋篇 7 格：《三命通会》卷十二（六合有功@394363 ~ 徳秀若助@441914）
 *
 * 语料结构（赋句+【注】，并列多命中全出——同 B3034/B3035 决策）：
 *  ① 六合有功权尊六部：四柱有刑冲克害破象本为凶论，得神挽合有力者即反为祥；
 *     年月成用大贵，日时成用次之。（挽合=冲支被六合合走）
 *  ② 三刑得用威镇三边：刑本不吉，得用者富贵聪明；无用者孤贫凶夭。
 *     何以为得用？三刑有气、日主刚强；无用反是。
 *  ③ 子午端门双拱岐防凭外正：子午二位正而不偏故曰端门；正拱=亥丑拱子/巳未拱午，
 *     外拱=申辰拱子/戌寅拱午；忌空亡克破为害。
 *  ④ 己寅生地十分秀气合乾坤：己寅生有力能合亥申（寅亥六合），亥乃干（天门）也申乃坤也；
 *     若无冲杂，申亥乃乘贵气才调出群。
 *  ⑤ 徳秀若助伤官握兵权而伏鈇钺：兼德秀言之，皆以伤官格为主。
 *     （伤官透+德秀贵人干透=助；德秀表同《论德秀贵人》通行版 j072/j073）
 *  ⑥ 食遇印多再刼冲天年必夭【此食格所忌】：食神格印多夺食+劫财透=夭（负向）。
 *  ⑦ 柱盛食神运财乡功名有准【此食格所喜】：食神盛+财透（运财乡=行运语义，natal 只判结构）。
 *
 * 重叠登记（不另立）：地全子午卯酉/柱列巳亥寅申=B3035 四冲得位（四旺/四生全同象，
 * 注义「看天干何如须成大格」更泛——B3035 注记已覆盖）；纯阳地户/独虎天门/学堂逢驿马/
 * 日主坐咸池/梁材就斵/贼地成家=bazi_shengke_zhihua.ts 在库；倒冲带印=倒冲禄马格
 * bazi_mingtong_geju13.ts 在库（丙午丁巳+注扩展辛亥癸亥/偏印/财食运=诚实登记细法）；
 * 岁德扶干/二德配官/财星德秀/伤官带煞刃=bazi_zhenbao_2.ts 在库；朝阳带印/鼠贵带食=
 * bazi_zhenbao_2/3.ts 在库；木火通明=bazi_jishan_pian4.ts 在库；六合/三刑主域=
 * comprehensive B1744 已有总论（本批为赋篇细法语境另立）。
 *
 * 诚实登记（不实装）：
 *  - 六合有功「年月成用大贵日时次之」的方位分级（挽合支位属年月/日时）→ 注记语带出不判级。
 *  - 三刑得用「有气」取日主月令生旺或印比透主判；岁运同段运级不做。
 *  - 子午端门「人必聪明奋立勋业」评语级不拆分。
 *  - 己寅生地「申亥乘贵气」贵人星繁衍细法（天乙/文昌叠加）不展开。
 *  - 食遇印多「再劫冲」的支冲维度（只判干枭劫，支冲另批）。
 */

import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Fu12Hit {
  grid: string;
  verdict: string;
  quote: string;
}

const GAN_WX: Readonly<Record<string, string>> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ganWx = (g: string): string => GAN_WX[g] ?? '';

const TIANGAN = '甲乙丙丁戊己庚辛壬癸';
const DIZHI = '子丑寅卯辰巳午未申酉戌亥';

const CHONG: Readonly<Record<string, string>> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};
/** 六合表 */
const LIUHE: Readonly<Record<string, string>> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯',
  辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午',
};
/** 日柱旬空表（甲子旬空戌亥等） */
const XUNKONG: Readonly<Record<string, string>> = {
  甲: '戌亥', 乙: '戌亥', 丙: '申酉', 丁: '申酉', 戊: '午未',
  己: '午未', 庚: '辰巳', 辛: '辰巳', 壬: '寅卯', 癸: '寅卯',
};
const YANG = '甲丙戊庚壬';

const SHENG_WX: Readonly<Record<string, string>> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_WX: Readonly<Record<string, string>> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const BI_WX: Readonly<Record<string, string>> = { 木: '木', 火: '火', 土: '土', 金: '金', 水: '水' };

/** 德秀贵人通行表（j072/j073 同源）：月支组→[德干, 秀干] */
const DEXIU: Readonly<Record<string, { de: string[]; xiu: string[] }>> = {
  寅: { de: ['丙', '丁'], xiu: ['戊', '癸'] },
  午: { de: ['丙', '丁'], xiu: ['戊', '癸'] },
  戌: { de: ['丙', '丁'], xiu: ['戊', '癸'] },
  申: { de: ['壬', '癸'], xiu: ['戊', '己'] },
  子: { de: ['壬', '癸'], xiu: ['戊', '己'] },
  辰: { de: ['壬', '癸'], xiu: ['戊', '己'] },
  巳: { de: ['乙', '庚'], xiu: ['乙', '庚'] },
  酉: { de: ['乙', '庚'], xiu: ['乙', '庚'] },
  丑: { de: ['乙', '庚'], xiu: ['乙', '庚'] },
  亥: { de: ['丁', '壬'], xiu: ['丁', '壬'] },
  卯: { de: ['丁', '壬'], xiu: ['丁', '壬'] },
  未: { de: ['丁', '壬'], xiu: ['丁', '壬'] },
};

const allGans = (ps: PillarLite[]): string[] => ps.map((p) => p.gan).filter(Boolean);
const allZhis = (ps: PillarLite[]): string[] => ps.map((p) => p.zhi).filter(Boolean);

/** 卷十二赋篇 7 格主入口：并列多命中全出 */
export function assessFu12Fupian(ps: PillarLite[]): Fu12Hit[] {
  const hits: Fu12Hit[] = [];
  if (ps.length < 4 || !ps[2]?.gan) return hits;
  const dayGan = ps[2].gan;
  const dw = ganWx(dayGan);
  const gans = allGans(ps);
  const zhis = allZhis(ps);
  const monthZhi = ps[1]?.zhi ?? '';

  // ── ① 六合有功：柱有六冲对+冲支被六合挽合（得神挽合有力即反为祥）
  {
    for (let i = 0; i < zhis.length; i++) {
      for (let j = i + 1; j < zhis.length; j++) {
        if (CHONG[zhis[i]] !== zhis[j]) continue;
        // 冲对成立（z i↔j）——找第三支与其中一支六合（挽合）
        for (let k = 0; k < zhis.length; k++) {
          if (k === i || k === j) continue;
          const he = LIUHE[zhis[i]];
          if (zhis[k] === he) {
            hits.push({
              grid: '六合有功',
              verdict: `${zhis[i]}${zhis[j]}相冲本为凶论，得${zhis[k]}六合挽合${zhis[i]}——破象得神挽合有力即反为祥，其福高远`,
              quote: '凡四柱中有刑冲克害破象本为凶论，得神挽合有力者即反为祥，其福高远，年月成用大贵，日时成用者次之',
            });
            break;
          }
          const he2 = LIUHE[zhis[j]];
          if (zhis[k] === he2) {
            hits.push({
              grid: '六合有功',
              verdict: `${zhis[i]}${zhis[j]}相冲本为凶论，得${zhis[k]}六合挽合${zhis[j]}——破象得神挽合有力即反为祥，其福高远`,
              quote: '凡四柱中有刑冲克害破象本为凶论，得神挽合有力者即反为祥，其福高远，年月成用大贵，日时成用者次之',
            });
            break;
          }
        }
        break; // 每冲对只记一次
      }
    }
  }

  // ── ② 三刑得用：三刑支全（寅巳申/丑戌未）+日主刚强（月令生扶或印比透）→富贵聪明；
  //     三刑全而日主无气→孤贫凶夭（负向）
  {
    const XING1 = ['寅', '巳', '申'];
    const XING2 = ['丑', '戌', '未'];
    for (const tri of [XING1, XING2]) {
      const allIn = tri.every((z) => zhis.includes(z));
      if (!allIn) continue;
      const monthWx = ganWx(ps[1]?.gan ?? '') || '';
      // 日主刚强：月支主气生扶日干（比劫/印）或印比干透≥2
      const MONTH_MAIN: Readonly<Record<string, string>> = {
        寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土',
        申: '金', 酉: '金', 戌: '土', 亥: '水', 子: '水', 丑: '土',
      };
      const mWx = MONTH_MAIN[monthZhi] ?? '';
      const supports = (g: string) => {
        const w = ganWx(g);
        return w === dw || w === YIN_WX[dw];
      };
      const yinBiCount = gans.filter(supports).length;
      const gangQiang = mWx === dw || mWx === YIN_WX[dw] || yinBiCount >= 3;
      if (gangQiang) {
        hits.push({
          grid: '三刑得用',
          verdict: `${tri.join('')}三刑全而日主刚强（月令${mWx}扶身/印比${yinBiCount}透）——三刑有气得用：富贵聪明`,
          quote: '刑本不吉，得用者富贵聪明，无用者孤贫凶夭，何以为得用？三刑有气日主刚强，无用反是',
        });
      } else {
        hits.push({
          grid: '三刑得用',
          verdict: `${tri.join('')}三刑全而日主无气——无用反是：孤贫凶夭（刑本不吉）`,
          quote: '刑本不吉……无用者孤贫凶夭，三刑有气日主刚强，无用反是',
        });
      }
      break; // 一次判定
    }
  }

  // ── ③ 子午端门：正拱亥丑拱子/巳未拱午；外拱申辰拱子/戌寅拱午；忌空亡克破
  {
    const GONGS: Array<{ zhen: string[]; wai: string[]; target: string }> = [
      { zhen: ['亥', '丑'], wai: ['申', '辰'], target: '子' },
      { zhen: ['巳', '未'], wai: ['戌', '寅'], target: '午' },
    ];
    for (const g of GONGS) {
      const hasTarget = zhis.includes(g.target);
      const zhenOk = g.zhen.every((z) => zhis.includes(z));
      const waiOk = g.wai.every((z) => zhis.includes(z));
      if (hasTarget || (!zhenOk && !waiOk)) continue;
      // 拱位不落日柱旬空
      const kong = XUNKONG[dayGan] ?? '';
      const kongBad = kong.includes(g.target);
      // 拱支不被冲（如亥丑拱子——亥被巳冲/丑被未冲则破）
      const chongBad = g.zhen.some((z) => zhis.includes(CHONG[z]));
      if (kongBad || chongBad) {
        hits.push({
          grid: '子午端门',
          verdict: `${g.zhen.join('')}${zhenOk ? '正拱' : '外拱'}${g.target}而${kongBad ? '拱位落空亡' : '拱支被冲破'}——忌空亡克破为害，拱力有损`,
          quote: '子午二位正而不偏故曰端门，若得夹拱无破损者更有力量，人必聪明奋立勋业，忌空亡克破为害',
        });
      } else {
        hits.push({
          grid: '子午端门',
          verdict: `${g.zhen.join('')}${zhenOk ? '正拱' : '外拱'}${g.target}（端门正而不偏）无空亡克破——更有力量，人必聪明奋立勋业`,
          quote: '子午二位正而不偏故曰端门，若得夹拱无破损者更有力量，人必聪明奋立勋业，正拱者亥丑拱子巳未拱午，外拱者申辰拱子戌寅拱午',
        });
      }
      break;
    }
  }

  // ── ④ 己寅生地：日柱己寅+他柱亥申齐（寅亥六合）+无冲杂
  {
    if (dayGan === '己' && ps[2].zhi === '寅') {
      const hasHai = zhis.includes('亥');
      const hasShen = zhis.includes('申');
      if (hasHai && hasShen) {
        // 无冲杂：申被寅冲本身（寅申冲？寅在日支）——语料「若无冲杂申亥乃乘贵气」=
        // 亥申不被他支冲（巳冲亥/寅冲申本有——判他支：他支有巳/寅则杂）
        const otherZhis = zhis.filter((z, i) => i !== 2);
        const za = otherZhis.includes('巳') || otherZhis.filter((z) => z === '寅').length > 0;
        hits.push({
          grid: '己寅生地',
          verdict: `日坐己寅有力能合亥（寅亥六合），柱见亥申——${za ? '有冲杂，贵气有损' : '无冲杂，申亥乘贵气才调出群（亥乃干申乃坤合乾坤）'}`,
          quote: '己寅生有力能合亥申，亥乃干也申乃坤也，若无冲杂申亥乃乘贵气才调出群',
        });
      }
    }
  }

  // ── ⑤ 德秀若助：伤官透+德秀贵人干透（伤官格为主）
  {
    const shangWx = SHENG_WX[dw];
    const shangGans = gans.filter((g, i) =>
      i !== 2 && ganWx(g) === shangWx && YANG.includes(g) !== YANG.includes(dayGan));
    const dx = DEXIU[monthZhi];
    if (shangGans.length > 0 && dx) {
      const deHit = dx.de.some((g) => gans.includes(g));
      const xiuHit = dx.xiu.some((g) => gans.includes(g));
      if (deHit || xiuHit) {
        hits.push({
          grid: '德秀若助',
          verdict: `伤官透${shangGans.join('')}+${monthZhi}月德秀贵人（德${dx.de.join('')}/秀${dx.xiu.join('')}）${deHit && xiuHit ? '德秀俱见' : deHit ? '德干透' : '秀干透'}相助——伤官握兵权而伏鈇钺`,
          quote: '德秀若助伤官握兵权而伏鈇钺，此又兼德秀言之，皆以伤官格为主',
        });
      }
    }
  }

  // ── ⑥ 食遇印多再劫冲（食格所忌·负向）：食神透+印透≥2+劫财透
  {
    const shiWx = SHENG_WX[dw];
    const shiGans = gans.filter((g, i) =>
      i !== 2 && ganWx(g) === shiWx && YANG.includes(g) === YANG.includes(dayGan));
    const yinWx = YIN_WX[dw];
    const yinCount = gans.filter((g) => ganWx(g) === yinWx).length;
    const jieGans = gans.filter((g, i) =>
      i !== 2 && ganWx(g) === BI_WX[dw] && YANG.includes(g) !== YANG.includes(dayGan));
    // 「印多」诚实从宽：四柱四干物理限（食+印×2+劫+日干=5 不可行）——印透≥1 即枭夺成立；
    // 「多」义（复见/重位）以 yinCount 记入注记，语义登记
    if (shiGans.length > 0 && yinCount >= 1 && jieGans.length > 0) {
      hits.push({
        grid: '食遇印多',
        verdict: `食神${shiGans.join('')}透而印${yinCount >= 2 ? yinCount + '透枭夺' : '透（枭）夺食'}+劫财${jieGans.join('')}再劫——食格所忌：天年必夭`,
        quote: '食遇印多再劫冲天年必夭，此食格所忌',
      });
    }
  }

  // ── ⑦ 柱盛食神（食格所喜）：食神透≥2+财透≥1
  {
    const shiWx = SHENG_WX[dw];
    const CAI_WX: Readonly<Record<string, string>> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
    const caiWx = CAI_WX[dw];
    const shiCount = gans.filter((g, i) =>
      i !== 2 && ganWx(g) === shiWx && YANG.includes(g) === YANG.includes(dayGan)).length;
    const caiGans = gans.filter((g, i) => i !== 2 && ganWx(g) === caiWx);
    if (shiCount >= 2 && caiGans.length > 0) {
      hits.push({
        grid: '柱盛食神',
        verdict: `食神${shiCount}透盛+财${caiGans.join('')}透——柱盛食神运财乡：功名有准（行运语义 natal 只判结构）`,
        quote: '柱盛食神运财乡功名有准，一云权臣，此食格所喜',
      });
    }
  }

  return hits;
}
