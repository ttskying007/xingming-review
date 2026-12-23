/**
 * B3035 卷六末小格批+化气辰字诗：《三命通会》卷六（极返格→四冲得位，偏移 206579~216300）
 *
 * 语料结构（顺序排列的并列格，多命中全出——同 B3034 决策）：
 *  ① 极返格：官多无官鬼多无鬼财多无财伤官伤尽四柱全有（二位见者非）；财多/官多/煞多行身旺运
 *     皆可发；煞化印局尤妙；财煞多身弱主孤刑疾夭。例：知府戊寅甲寅戊寅甲寅四柱纯煞+长生之火
 *     为印→运行南方以煞化印贵（煞多无煞=极返）。
 *  ② 四柱暗带（壶中子）：甲子年丙寅月暗带乙丑——正印/贵人/引进神/偏禄元=荣；甲子年壬戌月
 *     暗带癸亥——亡神/正空=辱；日时同论；夹煞持墓主凶死。
 *     B3305 补全：双向夹位（顺 diff2 / 逆 diff58，旧实现只判顺向故语料辱例恒不可达）、
 *     旬空改按日柱所在旬（旧按年干口径，甲子日/甲戌日同干不同空会误判）、
 *     十神+柱神煞判荣辱、夹煞/持墓成句（亡神仍非柱层可算，登记）。
 *  ③ 合化成局（化气辰字诗）：甲己化土见戊辰/乙庚金见庚辰/丙辛水见壬辰（不値天魁=戌）/
 *     丁壬木见甲辰/戊癸火见丙辰；三元归本；要旺气聚于时+兼得月气；运行化气旺乡。
 *  ④ 五行正印（五行逢库）：甲子生人得乙丑时/丙寅生人得甲戌时——无冲破空亡死绝+福神相助
 *     =五行入库上格；甲乙未丙丁戌四柱皆有=两府台辅之贵；落空亡亦吉。
 *  ⑤ 生死相聚：阳死阴生同柱对——庚辰辛巳/庚午辛巳/甲戌乙亥/甲子乙亥/壬寅癸卯/壬辰癸卯/
 *     丙申丁酉/丙戌丁酉（庚生巳辛死巳/甲生亥乙死亥/壬死卯癸生卯/丙死酉丁生酉）；
 *     「若金则金生木则木生贵贱不相入则否」=两柱五行须同类相生。
 *  ⑥ 四柱顺布：时次日日次月月次年先后不乱（四柱干支顺排不逆）。
 *  ⑦ 五行一旬：年月日时胎共出一旬（如甲子丙寅己巳庚午）带生旺六合无破败则吉；
 *     又年月日时胎各占一旬=五福集祥大格，须福神递互相乘无破败。
 *  ⑧ 贵人黄枢：戊己二字带辰戌丑未全（戊戌己未巳丑戊辰）——四镇之宫福自强；
 *     例明太祖戊辰壬戌丁丑丁未。
 *  ⑨ 四冲得位：寅申巳亥自生或互换生/子午卯酉自旺/辰戌丑未自墓；例甲申丙寅辛巳乙亥
 *     （语料「辛巳巳亥」=辛巳+乙亥，巳亥对）四位皆自生旺+胎五行足=词馆学堂封侯。
 *  ⑩ 福会相迎：十干所生及所克（甲生丙克戊=食神逢财）不犯他干仍带贵气，胎月日时遇之
 *     主衣食丰足官爵崇高；岁运遇之迁官进财。（OCR「福防相迎」=福会相迎）
 *
 * 诚实登记（不实装）：
 *  - 闻喜不喜/当忧不忧/源清流浊已在库（bazi_source_passages.ts/bazi_miaoxuan_geju.ts）。
 *  - 极返格「煞化印局」「行身旺运」运级触发（natal 层判结构）。
 *  - 五行一旬「五福集祥」需胎元参与四旬各占——探针口径先行，本批实装共出一旬正判。
 *  - 四冲得位「互换生」细法（甲申+丙寅互为长生互换）——本批 verbatim 自生正判+互换登记。
 */

import type { PillarLite } from './bazi_wuxing_shidi.ts';
// B3305：暗带补全需要十神/十二长生/柱神煞/日柱旬空
import { getTenGod, getTwelveChangsheng, calculatePillarShensha } from './bazi_engine.ts';
import { kongwangOfIdx60 } from './bazi_kongwang.ts';

export interface XiaoGeHit {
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

/** 胎元：月干进一位、月支进三位（与 bazi_taigong.calcTaiyuan 同式） */
export function taiYuanOf(monthGan: string, monthZhi: string): string {
  const gi = (TIANGAN.indexOf(monthGan) + 1) % 10;
  const zi = (DIZHI.indexOf(monthZhi) + 3) % 12;
  return TIANGAN[gi] + DIZHI[zi];
}

/** 六十甲子序（甲子=0） */
function jiaziIdx(gz: string): number {
  const gi = TIANGAN.indexOf(gz[0]);
  const zi = DIZHI.indexOf(gz[1]);
  if (gi < 0 || zi < 0) return -1;
  // 甲子=0：序 = 满足 (n mod 10 = gi && n mod 12 = zi) 的 n
  for (let n = 0; n < 60; n++) {
    if (n % 10 === gi && n % 12 === zi) return n;
  }
  return -1;
}

const CHONG: Readonly<Record<string, string>> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

const KONGWANG_PAIR: Readonly<Record<string, string>> = {
  甲: '戌亥', 乙: '戌亥', 丙: '申酉', 丁: '申酉', 戊: '午未',
  己: '午未', 庚: '辰巳', 辛: '辰巳', 壬: '寅卯', 癸: '寅卯',
};

/** 长生位（阳干）/阴干生死相聚判据用 */
const SHENG_GAN: Readonly<Record<string, string>> = {
  甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申',
};
const SI_GAN: Readonly<Record<string, string>> = {
  乙: '午', 丁: '酉', 己: '午', 辛: '子', 癸: '卯',
};

/** 官煞/财/印五行 */
const GUAN_WX: Readonly<Record<string, string>> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
const CAI_WX: Readonly<Record<string, string>> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const YIN_WX: Readonly<Record<string, string>> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const SHENG_WX: Readonly<Record<string, string>> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

const allGans = (ps: PillarLite[]): string[] => ps.map((p) => p.gan).filter(Boolean);
const allZhis = (ps: PillarLite[]): string[] => ps.map((p) => p.zhi).filter(Boolean);

/** 卷六末小格批主入口：并列多命中全出 */
export function assessXiaoGeWei(ps: PillarLite[]): XiaoGeHit[] {
  const hits: XiaoGeHit[] = [];
  if (ps.length < 4 || !ps[2]?.gan) return hits;
  const dayGan = ps[2].gan;
  const dw = ganWx(dayGan);

  // ── ① 极返格：官多无官/鬼多无鬼/财多无财/伤官伤尽（四柱全有，二位非）
  {
    const guanWx = GUAN_WX[dw];
    const caiWx = CAI_WX[dw];
    // 官煞/财/伤官按他柱干（排除日干）计数——「四柱全有」语义=干上全见
    const otherGans = allGans(ps).filter((_, i) => i !== 2);
    const guanCount = otherGans.filter((g) => ganWx(g) === guanWx).length;
    const caiCount = otherGans.filter((g) => ganWx(g) === caiWx).length;
    const YANG = '甲丙戊庚壬';
    const isYin = !YANG.includes(dayGan);
    const SHANG_WX = SHENG_WX[dw];
    const shangCount = otherGans.filter((g) => ganWx(g) === SHANG_WX &&
      YANG.includes(g) !== YANG.includes(dayGan)).length;
    if (guanCount >= 3) {
      hits.push({
        grid: '极返格',
        verdict: `官多无官（${guanCount}位官煞透干四柱全有）：行身旺运亦可发官，烜赫`,
        quote: '此象乃官多无官鬼多无鬼财多无财伤官伤尽四柱全有者是也，二位见者非是',
      });
    }
    if (caiCount >= 3) {
      hits.push({
        grid: '极返格',
        verdict: `财多无财（${caiCount}位财透干）：财多行身旺运亦可发财`,
        quote: '财多行身旺运亦可发财……二位见者非是',
      });
    }
    if (shangCount >= 3) {
      hits.push({
        grid: '极返格',
        verdict: `伤官伤尽（${shangCount}位伤官透干无官）：伤官伤尽四柱全有`,
        quote: '伤官伤尽四柱全有者是也',
      });
    }
    // 煞多无煞：他干全煞（语料例戊寅甲寅戊寅甲寅四柱纯煞——四干全煞不含日干戊？
    // 例中四干=戊甲戊甲，煞对戊=甲乙木——四干全煞成立）
    const allPureSha = otherGans.length === 3 && otherGans.every((g) => ganWx(g) === guanWx);
    if (allPureSha) {
      hits.push({
        grid: '极返格',
        verdict: `四柱纯煞（${guanCount}位）煞多无煞为极返格：如知府戊寅甲寅戊寅甲寅皆有长生之火为印，运行南方火土旺地以煞化印宜贵`,
        quote: '此煞多无煞为极返格也',
      });
    }
  }

  // ── ② 四柱暗带（壶中子）——B3305 补全：双向夹位/日柱旬空/夹煞持墓/十神+神煞荣辱
  // 语料（docs/gj/txt/sanming_tonghui.txt 卷六）：「四柱之中逄暗带有荣有辱：如甲子年丙寅月
  // 暗带乙丑，为正印、为贵人、为引进神、为偏禄元，是以有荣；若甲子年壬戌月暗带癸亥，
  // 为亡神、为正空，是以有辱。日时同防（断），四柱暗带切于正带，即凭暗带以言贵贱吉防（凶）；
  // 若夹煞持墓决主防死（凶死）。」
  {
    const seq = ps.map((p) => jiaziIdx(p.gan + p.zhi));
    const pairNames = ['年月', '月日', '日时'];
    // 日柱旬空（B3305 修复：旧 B3035 以「年干」查 KONGWANG_PAIR，但旬空由日柱所在旬决定——
    // 甲子日空戌亥、甲戌日空申酉，同为甲干而旬空不同，旧法会误判/漏判）
    const dayIdx = seq[2];
    const kwBranches = dayIdx >= 0 ? kongwangOfIdx60(dayIdx) : ['', ''];
    const HONOR_GODS = new Set(['正印', '偏印', '正官', '正财', '偏财', '食神']);
    const SHAME_GODS = new Set(['七杀', '伤官']);
    const HONOR_SS = new Set(['天乙贵人', '禄神', '禄勋', '驿马']);
    const SHAME_SS = new Set(['羊刃', '劫煞', '劫杀']);
    for (let i = 0; i < 3; i++) {
      const a = seq[i];
      const b = seq[i + 1];
      if (a < 0 || b < 0) continue;
      const diff = (b - a + 60) % 60;
      // 顺行夹位（甲子0→丙寅2 夹乙丑1）与逆行夹位（甲子0→壬戌58 夹癸亥59）
      if (diff !== 2 && diff !== 58) continue;
      const mid = diff === 2 ? (a + 1) % 60 : (a - 1 + 60) % 60;
      const midGan = TIANGAN[mid % 10];
      const midZhi = DIZHI[mid % 12];
      const midGz = midGan + midZhi;

      const honors: string[] = [];
      const shames: string[] = [];
      const god = getTenGod(dayGan, midGan);
      if (HONOR_GODS.has(god)) honors.push(`为${god}`);
      if (SHAME_GODS.has(god)) shames.push(`为${god}（夹煞）`);
      const ss = calculatePillarShensha(
        midZhi, ps[0].zhi, ps[2].zhi, dayGan, ps[0].gan, ps[1].zhi,
      );
      const honorSs = [...new Set(ss.filter((x) => HONOR_SS.has(x)))];
      const shameSs = [...new Set(ss.filter((x) => SHAME_SS.has(x)))];
      if (honorSs.length > 0) honors.push(`带${honorSs.join('/')}`);
      if (shameSs.length > 0) shames.push(`带${shameSs.join('/')}`);
      const isKong = !!midZhi && kwBranches.includes(midZhi);
      if (isKong) shames.push('为正空（日柱旬空）');
      const holdsTomb = getTwelveChangsheng(dayGan, midZhi) === '墓';
      if (holdsTomb) shames.push('持墓（日主墓位）');

      if (honors.length === 0 && shames.length === 0) continue;
      const where = `${ps[i].gan}${ps[i].zhi}与${ps[i + 1].gan}${ps[i + 1].zhi}（${pairNames[i]}）`;
      if (shames.length > 0) {
        const shaTomb = (shameSs.length > 0 || shames.some((x) => x.includes('夹煞'))) && holdsTomb
          ? '；夹煞持墓（古籍：若夹煞持墓决主凶死——凶险之带，宜审）'
          : '';
        hits.push({
          grid: '四柱暗带',
          verdict: `${where}夹${midGz}——暗带${midGz}${shames.join('、')}是以有辱${shaTomb}`,
          quote: '若甲子年壬戌月暗带癸亥为亡神为正空是以有辱，日时同断',
        });
      } else {
        hits.push({
          grid: '四柱暗带',
          verdict: `${where}夹${midGz}——暗带${midGz}${honors.join('、')}是以有荣（引进神/偏禄元）`,
          quote: '四柱之中逢暗带有荣有辱，如甲子年丙寅月暗带乙丑为正印为贵人为引进神为偏禄元是以有荣',
        });
      }
    }
  }

  // ── ③ 合化成局（化气辰字诗）：日干五行+全局化象辰字
  {
    // 甲己化土见戊辰/乙庚金见庚辰/丙辛水见壬辰（不値天魁戌）/丁壬木见甲辰/戊癸火见丙辰
    const HUA: Readonly<Record<string, { he: string;辰: string; wu: string }>> = {
      甲: { he: '己', 辰: '戊辰', wu: '土' },
      己: { he: '甲', 辰: '戊辰', wu: '土' },
      乙: { he: '庚', 辰: '庚辰', wu: '金' },
      庚: { he: '乙', 辰: '庚辰', wu: '金' },
      丙: { he: '辛', 辰: '壬辰', wu: '水' },
      辛: { he: '丙', 辰: '壬辰', wu: '水' },
      丁: { he: '壬', 辰: '甲辰', wu: '木' },
      壬: { he: '丁', 辰: '甲辰', wu: '木' },
      戊: { he: '癸', 辰: '丙辰', wu: '火' },
      癸: { he: '戊', 辰: '丙辰', wu: '火' },
    };
    const h = HUA[dayGan];
    if (h && allGans(ps).includes(h.he)) {
      const hasChen = allGans(ps).some((g, i) => g + ps[i].zhi === h.辰);
      const noTianKui = !allZhis(ps).includes('戌');
      if (hasChen && noTianKui) {
        hits.push({
          grid: '合化成局',
          verdict: `${dayGan}${h.he}合化${h.wu}而${h.辰}辰字见+不値天魁（戌）：三元归本，是人世不世才`,
          quote: `甲己化土见戊辰三元归本期为真……${h.辰}来见，值者垂绅入朝堂`,
        });
      }
    }
  }

  // ── ④ 五行正印（五行逢库）：时柱纳音库+无冲破空亡
  {
    // 甲子生人得乙丑时（甲子金库丑）/丙寅生人得甲戌时（丙寅火库戌）
    const NAYIN_KU: Readonly<Record<string, string>> = {
      金: '丑', 火: '戌', 木: '未', 水: '辰', 土: '辰',
    };
    const dayPillar = dayGan + ps[2].zhi;
    const NAYIN: Readonly<Record<string, string>> = {
      甲子: '金', 乙丑: '金', 丙寅: '火', 甲戌: '火',
    };
    const dayNy = NAYIN[dayPillar];
    const hourZhi = ps[3].zhi;
    if (dayNy && hourZhi) {
      // 库位=纳音五行墓库：金库丑/火库戌
      const kuZhi = NAYIN_KU[dayNy];
      const hourGan = ps[3].gan;
      const hourWx = ganWx(hourGan);
      // 时柱为日柱纳音之库（时支=库位+时干生旺气）
      if (hourZhi === kuZhi) {
        const chong = allZhis(ps).some((z, i) => i < 3 && CHONG[z] === hourZhi);
        const kw = KONGWANG_PAIR[dayGan] ?? '';
        const kong = kw.includes(hourZhi);
        if (!chong) {
          hits.push({
            grid: '五行正印',
            verdict: `${dayPillar}生人得${hourGan}${hourZhi}时（${dayNy}库${hourZhi}）：${kong ? '落空亡亦吉' : '无冲破空亡死绝，五行入库取为上格'}`,
            quote: '甲子生人得乙丑时丙寅生人得甲戌时之类，若无冲破空亡死绝更有福神互为之助，五行入库取为上格',
          });
        }
      }
    }
  }

  // ── ⑤ 生死相聚：阳死阴生同柱对（verbatim 八对）
  {
    const PAIRS: string[][] = [
      ['庚辰', '辛巳'], ['庚午', '辛巳'], ['甲戌', '乙亥'], ['甲子', '乙亥'],
      ['壬寅', '癸卯'], ['壬辰', '癸卯'], ['丙申', '丁酉'], ['丙戌', '丁酉'],
    ];
    const p1 = ps[0].gan + ps[0].zhi;
    const p2 = ps[1].gan + ps[1].zhi;
    for (const [a, b] of PAIRS) {
      if ((p1 === a && p2 === b) || (p1 === b && p2 === a)) {
        hits.push({
          grid: '生死相聚',
          verdict: `${a}${b}阳死阴生相聚：如甘苦同受之意——不相离也`,
          quote: '庚辰辛巳庚午辛巳甲戌乙亥甲子乙亥壬寅癸卯壬辰癸卯丙申丁酉丙戌丁酉是阳死阴生，如甘苦同受之意',
        });
        break;
      }
    }
  }

  // ── ⑥ 四柱顺布：时次日日次月月次年（六十甲子序递增）
  {
    const seq = ps.map((p) => jiaziIdx(p.gan + p.zhi));
    if (seq.every((n) => n >= 0) && seq[0] < seq[1] && seq[1] < seq[2] && seq[2] < seq[3]) {
      hits.push({
        grid: '四柱顺布',
        verdict: '时次日日次月月次年先后不乱：四柱干支顺布',
        quote: '四柱顺布，谓时次日日次月月次年先后不乱是也',
      });
    }
  }

  // ── ⑦ 五行一旬：四柱共出一旬（同旬=甲子序同除10取整相同）
  {
    const seq = ps.map((p) => jiaziIdx(p.gan + p.zhi));
    if (seq.every((n) => n >= 0)) {
      const xuns = seq.map((n) => Math.floor(n / 10));
      const sameXun = xuns.every((x) => x === xuns[0]);
      if (sameXun) {
        hits.push({
          grid: '五行一旬',
          verdict: '年月日时共出一旬：带生旺六合无破败则吉（大衍虚一）',
          quote: '五行一旬，谓年月日时胎共出一旬，如甲子丙寅己巳庚午之类，带生旺六合无破败则吉',
        });
      }
    }
  }

  // ── ⑧ 贵人黄枢：戊己二字带辰戌丑未全
  {
    const gans = allGans(ps);
    const hasWuJi = gans.includes('戊') && gans.includes('己');
    const siKu = allZhis(ps);
    const kuFull = ['辰', '戌', '丑', '未'].every((z) => siKu.includes(z));
    if (hasWuJi && kuFull) {
      hits.push({
        grid: '贵人黄枢',
        verdict: '戊己二字带辰戌丑未全：四镇之宫福自强，不作公侯便作王（如明太祖戊辰壬戌丁丑丁未）',
        quote: '贵人黄枢，谓戊己二字而带辰戌丑未全……四镇之宫福自强，更看权煞在何方，数重贵禄兼生旺，不作公侯便作王',
      });
    }
  }

  // ── ⑨ 四冲得位：四柱四生（寅申巳亥各一）自生旺
  {
    const zhis = allZhis(ps);
    const siSheng = ['寅', '申', '巳', '亥'];
    const allSiSheng = siSheng.every((z) => zhis.includes(z));
    if (allSiSheng) {
      hits.push({
        grid: '四冲得位',
        verdict: '四柱寅申巳亥全（欲自生或互换生）：四位皆自生旺，词馆学堂所以封侯',
        quote: '四冲得位与四位纯全义不同，谓寅申巳亥欲自生或互换生……如甲申丙寅辛巳乙亥四位皆自生旺，加丁巳胎五行足又是词馆学堂所以封侯',
      });
    }
    const siWang = ['子', '午', '卯', '酉'];
    const allSiWang = siWang.every((z) => zhis.includes(z));
    if (allSiWang) {
      hits.push({
        grid: '四冲得位',
        verdict: '四柱子午卯酉全（欲自旺）：又为自旺四仲局，胎生元命故大贵',
        quote: '子午卯酉欲自旺……如辛卯庚子癸酉戊午乃胎生元命又为自旺四仲局',
      });
    }
    const siMu = ['辰', '戌', '丑', '未'];
    const allSiMu = siMu.every((z) => zhis.includes(z));
    if (allSiMu) {
      hits.push({
        grid: '四冲得位',
        verdict: '四柱辰戌丑未全（欲自墓）：四印秀局五行数足故大贵',
        quote: '辰戌丑未欲自墓方取……如乙丑癸未丙辰壬辰甲戌胎四印秀局五行数足故皆大贵',
      });
    }
  }

  // ── ⑩ 福会相迎：食神逢财不犯他干（甲生丙克戊）
  {
    const YANG = '甲丙戊庚壬';
    const shiWx = SHENG_WX[dw]; // 食神五行
    const caiWx = CAI_WX[dw];   // 财五行
    const shiGans = allGans(ps).filter((g) => ganWx(g) === shiWx && YANG.includes(g) === YANG.includes(dayGan));
    const caiGans = allGans(ps).filter((g) => ganWx(g) === caiWx);
    if (shiGans.length > 0 && caiGans.length > 0) {
      // 不犯他干：无枭神（偏印=印五行且与日干同阴阳）克夺食神
      const yinWx = YIN_WX[dw];
      const hasXiao = allGans(ps).some((g) => ganWx(g) === yinWx && YANG.includes(g) === YANG.includes(dayGan));
      if (!hasXiao) {
        hits.push({
          grid: '福会相迎',
          verdict: `${dayGan}干所生（食神）及所克（财）同见不犯他干：主衣食丰足官爵崇高，岁运遇之迁官进财`,
          quote: '福会相迎，此十干所生及所克，如甲生丙克戊之类乃食神逢财也，不犯他干仍带贵气',
        });
      }
    }
  }

  return hits;
}
