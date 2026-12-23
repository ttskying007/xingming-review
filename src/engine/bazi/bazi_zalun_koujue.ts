/**
 * B2347：渊海子平《杂论口诀》（yuanhai_ziping.txt @26174 起）8 判
 *  ①伤官三位：月干伤官→父母不完 / 日支伤官→难为妻妾 / 时干伤官→子孙无传（年上伤官 B2341 子平举要歌已装不重复）
 *  ②明杀合去暗杀合来：透杀被五合干合去→和气春风；支藏杀而干见其合出字（简化引动判）→刑伤害己
 *  ③杂官有财：官杀均透+财透→吉；官杀均透而无财无印→凶
 *  ④劫刃多：比劫刃计（干+支藏）≥3 →刑父伤妻不聚财
 *  ⑤杀枭重：七杀+偏印齐透→走遍他乡
 *  ⑥辰戌多：支辰≥2→好斗；支戌≥2→好讼（辰戌魁罡域已装不重复）
 *  ⑦岁月贵贱：年月见财官印（干或支藏）→富贵家；年月干见伤官/劫财→贫贱家
 *  ⑧日时贫富：日支/时柱藏财官→先贫后富；日支/时干见伤官劫财→先富后贫
 * 口径：透干=[年干,月干,时干]；帮身/同类计含支藏；WUHE 五合表同 bazi_ziping_juyao。
 * 诚实不装（查重）：神趣八法（shenqu_bafa 已装）/六壬趋艮（patterns/shenfeng_ge2）/魁罡（comprehensive_report 域）/马落空亡（luoyi_2）/伤官用印（p0_passages/liushi_rishiduan）/性别庶出类/卜商庄子类/岁运类。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';
import { WUHE } from './bazi_ziping_juyao.ts';

export interface ZalunNote { verse: string; verdict: string; quote: string }

export function assessZalunKoujue(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): ZalunNote[] {
  const out: ZalunNote[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const god = (g: string) => getTenGod(dayGan, g) || '';
  const tgs = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter((g) => g && g !== dayGan) as string[];
  const allGans = pillars.flatMap((p, i) => (i === 2 ? [] : [p.gan]).concat(ZHI_CANG_GAN[p.zhi] || []));
  const zhis = pillars.map((p) => p.zhi);

  if (pillars[1]?.gan !== dayGan && god(pillars[1]?.gan) === '伤官') out.push({ verse: '月上伤官', verdict: '月干伤官——父母不完', quote: '月上伤官，父母不完' });
  const riZhiGans = ZHI_CANG_GAN[pillars[2]?.zhi] || [];
  if (riZhiGans.some((g) => g !== dayGan && god(g) === '伤官')) out.push({ verse: '日上伤官', verdict: '日支藏伤官——难为妻妾', quote: '日上伤官，难为妻妾' });
  if (pillars[3]?.gan !== dayGan && god(pillars[3]?.gan) === '伤官') out.push({ verse: '时上伤官', verdict: '时干伤官——子孙无传', quote: '时上伤官，子孙无传' });

  const shaTou = tgs.filter((g) => god(g) === '七杀');
  for (const sg of shaTou) {
    const peer = WUHE[sg];
    if (peer && tgs.includes(peer)) {
      out.push({ verse: '明杀合去', verdict: `${sg}杀透被${peer}合去——五行和气春风`, quote: '明杀合去，五行和气春风' });
      break;
    }
  }
  if (!out.some((n) => n.verse === '明杀合去')) {
    for (const p of pillars) {
      for (const hg of ZHI_CANG_GAN[p.zhi] || []) {
        if (hg !== dayGan && god(hg) === '七杀') {
          const peer = WUHE[hg];
          if (peer && tgs.includes(peer)) {
            out.push({ verse: '暗杀合来', verdict: `支藏${hg}杀而${peer}透干合引——刑伤害己`, quote: '暗杀合来，刑伤害己' });
            break;
          }
        }
      }
      if (out.some((n) => n.verse === '暗杀合来')) break;
    }
  }

  const guanTou = tgs.some((g) => god(g) === '正官');
  if (guanTou && shaTou.length) {
    const caiTou = tgs.some((g) => ['正财', '偏财'].includes(god(g)));
    const yinTou = tgs.some((g) => ['正印', '偏印'].includes(god(g)));
    out.push(caiTou
      ? { verse: '杂官有财', verdict: '官杀混杂而财透——有财者吉', quote: '官杀混杂，有财者吉；无财印者凶' }
      : (yinTou ? { verse: '杂官有印', verdict: '官杀混杂有印无财——凶中可解', quote: '官杀混杂，有财者吉；无财印者凶' }
        : { verse: '杂官无财印', verdict: '官杀混杂而无财印——凶', quote: '官杀混杂，有财者吉；无财印者凶' }));
  }

  const jie = allGans.filter((g) => g !== dayGan && ['劫财', '比肩'].includes(god(g))).length;
  const renGans = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' } as Record<string, string>;
  const renCnt = (dayGan && renGans[dayGan] && zhis.filter((z) => z === renGans[dayGan]).length) || 0;
  if (jie + renCnt >= 3) out.push({ verse: '劫刃多', verdict: `比劫刃计${jie + renCnt}次——刑父伤妻，不聚财`, quote: '柱有劫财比刃多者，刑父伤妻，不聚财也' });

  const xiaoTou = tgs.some((g) => god(g) === '偏印');
  if (shaTou.length && xiaoTou) out.push({ verse: '杀枭重', verdict: '七杀偏印齐透——走遍他乡之客', quote: '七杀梟重，走遍他乡之客' });

  const cnt2 = (z: string) => zhis.filter((x) => x === z).length;
  if (cnt2('辰') >= 2) out.push({ verse: '辰多好斗', verdict: `支见二辰——辰多好斗`, quote: '辰多好斗' });
  if (cnt2('戌') >= 2) out.push({ verse: '戌多好讼', verdict: `支见二戌——戌多好讼`, quote: '戌多好讼' });

  const ymGans = [pillars[0]?.gan, pillars[1]?.gan].concat(ZHI_CANG_GAN[pillars[0]?.zhi] || []).concat(ZHI_CANG_GAN[pillars[1]?.zhi] || []);
  const ymGui = ymGans.some((g) => g !== dayGan && ['正官', '七杀', '正财', '偏财', '正印', '偏印'].includes(god(g)));
  const ymJian = [pillars[0]?.gan, pillars[1]?.gan].some((g) => g && g !== dayGan && ['伤官', '劫财'].includes(god(g)));
  if (ymGui && !ymJian) out.push({ verse: '岁月富贵', verdict: '岁月见财官印——生于富贵之家', quote: '岁月财官印綬，生于富贵之家' });
  if (ymJian) out.push({ verse: '岁月贫贱', verdict: '岁月干见伤官劫财——生于贫贱之家', quote: '岁月伤官劫财，生于贫贱之家' });

  const scGui = (ZHI_CANG_GAN[pillars[2]?.zhi] || []).some((g) => g !== dayGan && ['正官', '七杀', '正财', '偏财'].includes(god(g)))
    || [pillars[3]?.gan].concat(ZHI_CANG_GAN[pillars[3]?.zhi] || []).some((g) => g && g !== dayGan && ['正官', '七杀', '正财', '偏财'].includes(god(g)));
  if (scGui) out.push({ verse: '日下时中财官', verdict: '日支/时柱藏财官——先贫后富', quote: '日下时中有财官，先贫后富' });
  const scJian = (ZHI_CANG_GAN[pillars[2]?.zhi] || []).some((g) => g !== dayGan && ['伤官', '劫财'].includes(god(g)))
    || (pillars[3]?.gan !== dayGan && ['伤官', '劫财'].includes(god(pillars[3]?.gan)));
  if (scJian) out.push({ verse: '日时伤劫', verdict: '日支/时干见伤官劫财——先富后贫，伤损子息', quote: '日时伤官劫财，先富后贫' });
  return out;
}
