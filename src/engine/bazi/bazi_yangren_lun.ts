// B1851 三命通会·论阳刃（总论增量）实装引擎
// 语料：docs/gj/txt/sanming_tonghui.txt L1746 起（论阳刃总论；
// 卷三 L660-666 刃头财等选格已由 bazi_yangren_ge.ts B1759 实装，
// 本文件为总论维度：本质/阴干刃变/刃分三/时刃为重/攒凶聚煞/解救）
// 语证引用严格取自语料原文（PUA 已按语义校正）。
// B1871：旬空表收敛单源（自 bazi_kongwang.ts import，原 KONGWANG_XUN/KW_PAIR_B1865 本地表删除）。
import { JIAZI60_KW, kongwangOfIdx60 } from './bazi_kongwang.ts';

export interface YangrenPillarLite { gan: string; zhi: string }
export interface YangrenResult {
  grid: string;
  verdict: string;
  quote: string;
}

// 禄前一位=阳刃：甲刃卯/丙戊刃午/庚刃酉/壬刃子
const YR_ZHI: Record<string, string> = {
  甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子',
};
const YANG_RI = ['甲', '丙', '戊', '庚', '壬'];

export function assessYangrenZong(
  ps: YangrenPillarLite[],
  dayGan: string,
): YangrenResult | null {
  const yr = YR_ZHI[dayGan];
  if (!yr) {
    // 阴干无刃（乙丁己辛癸）；乙见丙变刃（伤官合煞）
    if (dayGan === '乙' && ps.some(p => p.gan === '丙')) {
      return {
        grid: '*',
        verdict: '阴干刃变——惟见伤官与阳刃同祸故乙见丙亦谓之刃：以丙伤其庚官合辛煞尅其乙木，阴金尅阴木至毒，其祸与阳刃同',
        quote: '惟见伤官与阳刃同祸故乙见丙亦谓之刃以丙伤其庚官合辛煞尅其乙木阴金尅阴木至毒所以防与阳刃同',
      };
    }
    return null;
  }

  const yrZhiCount = ps.filter((p, i) => i !== 2 && p.zhi === yr).length;
  const yrGanJie = ps.some(p => p.gan === dayGan && false); // 劫财刃以干论：甲见乙
  const jieGan: Record<string, string> = { 甲: '乙', 丙: '丁', 戊: '己', 庚: '辛', 壬: '癸' };
  const jieTou = ps.filter((p, i) => i !== 2 && p.gan === jieGan[dayGan]).length > 0 || yrGanJie;
  const shiZhiYr = ps[3]?.zhi === yr; // 时上见刃（真刃，重于年月日）
  const shiGanJie = ps[3]?.gan === jieGan[dayGan];
  // B1859 天月徳/赦文解救（语料：若有天月徳及赦文解救止有浮灾亦无大咎）
  // 天德贵人（月支→德）：正丁二申三壬四辛五亥六甲七癸八寅九丙十乙冬巳腊庚
  const TIAN_DE: Record<string, string> = {
    寅: '丁', 卯: '申', 辰: '壬', 巳: '辛', 午: '亥', 未: '甲',
    申: '癸', 酉: '寅', 戌: '丙', 亥: '乙', 子: '巳', 丑: '庚',
  };
  // 月德贵人（三合局五行→阳干）：寅午戌丙/申子辰壬/亥卯未甲/巳酉丑庚
  const YUE_DE: Record<string, string> = {
    寅: '丙', 午: '丙', 戌: '丙', 申: '壬', 子: '壬', 辰: '壬',
    亥: '甲', 卯: '甲', 未: '甲', 巳: '庚', 酉: '庚', 丑: '庚',
  };
  // 赦文日（四季）：春戊寅/夏甲午/秋戊申/冬甲子（以月支季归）
  const SHE_WEN: Record<string, string> = {
    寅: '戊寅', 卯: '戊寅', 巳: '甲午', 午: '甲午',
    申: '戊申', 酉: '戊申', 亥: '甲子', 子: '甲子',
  };
  const monthZhiLocal = ps[1]?.zhi ?? '';
  const tianDe = TIAN_DE[monthZhiLocal];
  const yueDe = YUE_DE[monthZhiLocal];
  const sheWen = SHE_WEN[monthZhiLocal];
  const hasJieJiu =
    (tianDe && ps.some((p, i) => i !== 1 && i !== 2 && p.gan === tianDe)) ||
    (yueDe && ps.some((p, i) => i !== 1 && i !== 2 && p.gan === yueDe)) ||
    (sheWen && ps.some((p, i) => i !== 2 && (p.gan + p.zhi) === sheWen));

  // Y5 攒凶聚煞：刃+冲合岁君（此处以年支被刃支冲作静态近似）
  const chongMap: Record<string, string> = { 卯: '酉', 酉: '卯', 午: '子', 子: '午' };
  const chongOfYr = chongMap[yr];
  const yearZhi = ps[0]?.zhi;
  const nianChong = yearZhi === chongOfYr;

  // Y4 时刃为重（真刃线先于普通见刃）
  if (shiZhiYr || shiGanJie) {
    return {
      grid: '*',
      verdict: '时上真刃——独阳刃以时言重于年月日：刼财阳刃切忌时逢，命中既逢阳刃伤妻破财灾殃已胚胎，流年歳运再遇羊刃是谓并临灾殃立至',
      quote: '独阳刃以时言重于年月日也假令甲日生人时上见乙卯此是真刃命中既逄阳刃伤妻破财灾殃已胚胎矣流年歳运再遇羊刄是谓并临',
    };
  }

  // Y5 攒凶聚煞（刃冲年支）——B1859：天月徳/赦文解救分支
  if (yrZhiCount > 0 && nianChong) {
    if (hasJieJiu) {
      return {
        grid: '*',
        verdict: '阳刃冲合岁君——然有天月徳及赦文解救止有浮灾亦无大咎（月支' + monthZhiLocal + '德' + (tianDe ?? yueDe ?? '') + '或赦文' + (sheWen ?? '') + '在柱）',
        quote: '若命旺秉气深厚或有天月徳及赦文解救止有浮灾亦无大咎',
      };
    }
    return {
      grid: '*',
      verdict: '阳刃冲合岁君——阳刃凶煞来冲合岁君是谓攒凶聚煞勃然祸至；若命旺秉气深厚或有天月徳及赦文解救止有浮灾亦无大咎',
      quote: '若阳刃防煞来冲合岁君是谓攅防聚煞其祸难免经云阳刃冲合岁君勃然祸至此之谓也…若有天月徳及赦文解救止有浮灾亦无大咎',
    };
  }

  // Y3 刃分三（见刃基础线）
  if (yrZhiCount > 0 || jieTou) {
    return {
      grid: '*',
      verdict: '阳刃总论——禄前一位旺越其分故险（' + dayGan + '刃在' + yr + '）：刼财冲官合煞所以至凶；阳刃有三：刼财刃不利财官格，进禄刃大利归禄格，背禄刃大利去官留煞局',
      quote: '阳者阴阳之阳刃者刀刃之刃即禄前一位言旺越其分故险…有刼财刃甲见乙是也不利财官格有进禄刃甲见卯是也大利归禄格有背禄刃乙丙是也大利去官留煞局',
    };
  }
  return null;
}

// B1855 建禄逐干细目（语料 L1754 建禄段后半）
// 每干：细目判定（含宜时/火土成立/水多泛滥等）+语证
const JIANLU_DETAIL: Record<string, (ps: YangrenPillarLite[]) => string | null> = {
  甲: (ps) => {
    // 乙卯未字多→无祖财尅妻孤贫虚诈；宜壬申时
    const bad = ps.filter((p, i) => i !== 2 && (p.gan === '乙' || p.zhi === '卯' || p.zhi === '未')).length;
    if (bad >= 2) return '甲日寅月柱中乙卯未字多主无祖财尅妻一世孤贫作事虚诈为人大模様';
    if (ps[3]?.gan === '壬' && ps[3]?.zhi === '申') return '甲日寅月宜壬申时——是见煞取贵然亦不可太多，歳运再逢煞地主夭折';
    return null;
  },
  乙: (ps) => {
    const hasCaiguan = ps.some((p, i) => i !== 2 && ['庚', '辛', '巳', '酉', '丑', '申', '戊', '午', '辰', '戌'].includes(p.gan) || i !== 2 && ['巳', '酉', '丑', '申', '午', '辰', '戌'].includes(p.zhi));
    const hasYinJu = ps.filter((p, i) => i !== 2 && ['壬', '癸', '亥', '子'].includes(p.gan) || i !== 2 && ['申', '子', '辰', '亥'].includes(p.zhi)).length;
    if (hasCaiguan) return '乙日卯月柱有庚辛巳酉丑申及戊午辰戌等字财官多则贵';
    if (hasYinJu >= 2) return '乙日卯月壬癸申子辰亥水印成局亦佳更运逢之尤妙';
    return null;
  },
  丙: (ps) => {
    const shuijin = ps.filter((p, i) => i !== 2 && ['壬', '癸', '庚', '辛', '子', '亥', '申', '酉'].includes(p.gan) || i !== 2 && ['子', '亥', '申', '酉', '辰'].includes(p.zhi)).length;
    if (shuijin >= 2) return '丙生巳月嵗时干支水金成局运歴财官旺地亦主富贵';
    return null;
  },
  丁: (ps) => {
    const caiguan = ps.filter((p, i) => i !== 2 && ['庚', '辛', '壬', '癸', '巳', '酉', '丑', '亥', '申', '子', '辰'].includes(p.gan) || i !== 2 && ['巳', '酉', '丑', '亥', '申', '子', '辰'].includes(p.zhi)).length;
    if (caiguan >= 2) return '丁生午月柱有巳酉丑庚辛壬癸亥申子辰运临财官旺地亦发——用煞或印以多为贵（金败水絶财官俱背顺运尅妻逆运尅三妻）';
    return null;
  },
  戊: (ps) => {
    const hasShui = ps.some((p, i) => i !== 2 && ['壬', '癸', '亥', '子', '申', '辰'].includes(p.gan) || i !== 2 && ['亥', '子', '申', '辰'].includes(p.zhi));
    if (!hasShui) return '戊日巳月年日时无水主尅妻无祖业子多不肖——柱中多有官则吉如见偏官主尊贵；歳月火多及印绶虽无财官主吉';
    return null;
  },
  己: (ps) => {
    if (ps[3]?.gan === '乙' && ps[3]?.zhi === '丑') return '己日午月宜乙丑时——是见煞取贵然亦不可太多歳运再逢煞地主夭折';
    return null;
  },
  庚: (ps) => {
    const huoju = ps.filter((p, i) => i !== 2 && ['丙', '丁', '寅', '午', '戌'].includes(p.gan) || i !== 2 && ['巳', '午', '寅', '戌'].includes(p.zhi)).length;
    if (huoju >= 2) return '庚日申月防见丙丁巳午寅戌火局则有官以煞化官也官小亦不清显——怕壬癸亥子尅官不成（运至丙戌财尽）';
    const duocai = ps.filter((p, i) => i !== 2 && ['甲', '乙', '卯'].includes(p.gan) || i !== 2 && ['寅', '卯'].includes(p.zhi)).length;
    if (duocai >= 2) return '庚日申月年日时多带财好命（旬生近木余气畧无祖财）';
    if (ps[3]?.gan === '丙' && ps[3]?.zhi === '戌') return '庚日申月宜丙戌时——是见煞取贵然亦不可太多歳运再逢煞地主夭折';
    return null;
  },
  辛: (ps) => {
    if (ps.some((p) => p.gan === '辛' && p.zhi === '酉')) return '辛日酉月或见辛酉则为専禄——更有财官印食之神嵗运再逢尤好逆运南方则吉顺运北方百事无成（例：丙戌丁酉辛酉乙未月令建禄又是専禄日主夀止四十八壬寅运壬申年不禄——歳运冲且防伤官煞也建禄用财官伤去丙火故夭）';
    const muhuo = ps.filter((p, i) => i !== 2 && ['甲', '乙', '丙', '丁', '寅', '卯', '巳', '午'].includes(p.gan) || i !== 2 && ['寅', '卯', '巳', '午', '未'].includes(p.zhi)).length;
    if (muhuo >= 2) return '辛日酉月柱中带木火生旺又当富贵（无祖财分夺孤贫，原无财官又行生地其刼祸尤重）';
    if (ps[3]?.gan === '丁' && ps[3]?.zhi === '酉') return '辛日酉月宜丁酉时——是见煞取贵然亦不可太多歳运再逢煞地主夭折';
    return null;
  },
  壬: (ps) => {
    const huotu = ps.filter((p, i) => i !== 2 && ['丙', '丁', '戊', '己', '巳', '午', '未', '戌'].includes(p.gan) || i !== 2 && ['巳', '午', '未', '戌'].includes(p.zhi)).length;
    const shuiduo = ps.filter((p, i) => i !== 2 && ['壬', '癸', '亥', '子'].includes(p.gan) || i !== 2 && ['亥', '子', '申', '辰'].includes(p.zhi)).length;
    if (huotu >= 2) return '壬日亥月柱中多见火土主自成立有官（癸日子月同）——如见水多泛滥无成尅妻贫薄';
    if (shuiduo >= 3) return '壬日亥月水多泛滥无成尅妻贫薄';
    if (ps[3]?.gan === '戊' && ps[3]?.zhi === '申') return '壬日亥月宜戊申时——是见煞取贵然亦不可太多歳运再逢煞地主夭折';
    return null;
  },
  癸: (ps) => {
    const huotu = ps.filter((p, i) => i !== 2 && ['丙', '丁', '戊', '己', '巳', '午', '未', '戌'].includes(p.gan) || i !== 2 && ['巳', '午', '未', '戌'].includes(p.zhi)).length;
    if (huotu >= 2) return '癸日子月柱中多见火土主自成立有官——癸禄居子生冬月天干最喜透财官如行火土兴财禄水取堤防破贵元';
    if (ps[3]?.gan === '丁' && ps[3]?.zhi === '未') return '癸日子月宜巳未时——是见煞取贵然亦不可太多歳运再逢煞地主夭折';
    return null;
  },
};

const JL_MONTH: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

// B1851 建禄格（L1753 论建禄）

// ═══ B1863 禄忌线：破禄/闲禄/明暗合（语料 L517-548 论禄章）═══
const LU_ZHI_JL: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
const CHONG_LU: Record<string, string> = {
  寅: '申', 卯: '酉', 巳: '亥', 午: '子', 申: '寅', 酉: '卯', 亥: '巳', 子: '午',
};
const JIAZI60_B1863 = JIAZI60_KW;

export function assessLuJi(
  ps: YangrenPillarLite[],
  dayGan: string,
): YangrenResult | null {
  const lu = LU_ZHI_JL[dayGan];
  if (!lu) return null;
  const charIdx = JIAZI60_B1863.indexOf((ps[2]?.gan ?? dayGan) + (ps[2]?.zhi ?? ''));
  const idx = charIdx >= 0 ? Math.floor(charIdx / 2) : -1;
  // ① 破禄：禄支被柱支冲——气散不聚贵人停职剥官众人衣禄不足
  const chong = CHONG_LU[lu];
  if (chong && ps.some((p, i) => i !== 2 && p.zhi === chong)) {
    return {
      grid: '破禄',
      verdict: dayGan + '禄在' + lu + '——柱见' + chong + '冲禄谓之破禄气散不聚贵人停职剥官众人衣禄不足',
      quote: '凡命带禄最怕犯冲谓之破禄如甲以寅禄见申乙以卯禄见酉则气散不聚贵人停职剥官众人衣禄不足源髓歌云破印破财并破禄破马少曽为我福是嫌冲也',
    };
  }
  // ② 闲禄：禄支落空亡（日柱起旬）——虚名虚誉
  if (idx >= 0) {
    const first = Math.floor(idx / 10) * 10;
    const kw = kongwangOfIdx60(first).join('');
    if (kw && (kw[0] === lu || kw[1] === lu)) {
      return {
        grid: '闲禄',
        verdict: dayGan + '禄在' + lu + '——禄落空亡（' + kw + '空）谓之闲禄虚名虚誉资财聚散',
        quote: '最怕落空谓之闲禄如甲辰旬空寅卯却得寅为甲之禄古人云资财聚散禄居空胎里生时怕遇逢贫贱为奴多乞食飘飘身自从西东沈芝云禄入空亡何所知虚名虚誉足堪是嫌亡也',
      };
    }
  }
  // ③ 明合暗合：甲禄寅得亥=明合（柱见禄支+合支）/无寅得亥=暗合
  const heOf: Record<string, string> = { 寅: '亥', 卯: '戌', 巳: '申', 午: '未', 申: '巳', 酉: '辰', 亥: '寅', 子: '丑' };
  const hasLu = ps.some((p) => p.zhi === lu);
  const he = heOf[lu];
  if (he && ps.some((p) => p.zhi === he)) {
    const kind = hasLu ? '明合' : '暗合';
    return {
      grid: '禄' + kind,
      verdict: dayGan + '禄在' + lu + (hasLu ? '柱见禄支又得' + he : '无' + lu + '而得' + he) + '谓之' + kind + (kind === '明合' ? '虽非见禄亦曰见禄' : '虽非见禄亦曰见禄') + '多主傥来之福',
      quote: '合者禄之横如甲禄寅而得亥谓之明合无寅得亥谓之暗合虽非见禄亦曰见禄多主傥来之福',
    };
  }
  return null;
}


// ═══ B1865 建禄煞并论五线（语料 L516 论禄章「与元辰并…」）═══
// 官符=年支+4（太岁十二神：太岁0太阳1丧门2太阴3官符4…）
const GUANFU_OFFSET = 4;
// 刼煞三合表（与 shensha_calc SANHE_TABLE.jiesha 同源）
const JIESHA_B1865: Record<string, string> = {
  申: '巳', 子: '巳', 辰: '巳',
  寅: '亥', 午: '亥', 戌: '亥',
  巳: '寅', 酉: '寅', 丑: '寅',
  亥: '申', 卯: '申', 未: '申',
};
// 旬空（B1871 单源：kongwangOfIdx60，原 KW_PAIR_B1865 删）
const JIAZI60_B1865 = JIAZI60_B1863;

export function assessJianLuShaBing(
  ps: YangrenPillarLite[],
  dayGan: string,
): string | null {
  const det = JIANLU_DETAIL[dayGan];
  if (!det) return null;
  const yearZhi = ps[0]?.zhi;
  if (!yearZhi) return null;
  const hits: string[] = [];
  const nonDay = (fn: (p: YangrenPillarLite, i: number) => boolean) =>
    ps.some((p, i) => i !== 2 && fn(p, i));
  // ① 元辰：阳男阴女年支冲后一位/阴男阳女冲前一位（与 shensha_calc
  //    yuanchen 同式；静态四柱缺 gender→两式任一命中即并论，诚实标注）
  const chongY: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const chong = chongY[yearZhi];
  if (chong) {
    const ci = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].indexOf(chong);
    const after = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(ci + 1) % 12];
    const before = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(ci + 11) % 12];
    if (nonDay((p) => p.zhi === after || p.zhi === before)) {
      hits.push('与元辰并——因摴蒱得财复因此败');
    }
  }
  // ② 官符：年支+4
  const gz = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][
    (['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].indexOf(yearZhi) + GUANFU_OFFSET) % 12
  ];
  if (gz && nonDay((p) => p.zhi === gz)) {
    hits.push('与官符并——因官门得财或多争讼');
  }
  // ③ 刼煞
  const js = JIESHA_B1865[yearZhi];
  if (js && nonDay((p) => p.zhi === js)) {
    hits.push('与刼煞并——好贱技小商不义横财');
  }
  // ④ 天中（日柱旬空）
  const cIdx = JIAZI60_B1865.indexOf((ps[2]?.gan ?? '') + (ps[2]?.zhi ?? ''));
  if (cIdx >= 0) {
    const first = Math.floor(cIdx / 2 / 10) * 10;
    const kwPair = kongwangOfIdx60(first);
    if (kwPair[0] && nonDay((p) => p.zhi === kwPair[0] || p.zhi === kwPair[1])) {
      hits.push('与天中并——多遗失破财');
    }
  }
  // ⑤ 禄鬼倒食：柱见克日干之干（七杀=禄鬼）或倒食干（枭=食神之偏）
  const QISHA: Record<string, string> = { 甲: '庚', 乙: '辛', 丙: '壬', 丁: '癸', 戊: '甲', 己: '乙', 庚: '丙', 辛: '丁', 壬: '戊', 癸: '己' };
  const SHIPIAN: Record<string, string> = { 甲: '丙', 乙: '丁', 丙: '戊', 丁: '己', 戊: '庚', 己: '辛', 庚: '壬', 辛: '癸', 壬: '甲', 癸: '乙' };
  const qg = QISHA[dayGan];
  const dg = SHIPIAN[dayGan];
  if (qg && nonDay((p) => p.gan === qg) && dg && nonDay((p) => p.gan === dg)) {
    hits.push('与禄鬼倒食并——多因賖贷牙侩得财至死不通惟财是念');
  }
  if (hits.length === 0) return null;
  return '【煞并论】' + hits.join('；') + '。（语料：与元辰并因摴蒱得财复因此败与官符并因官门得财或多争讼与刼煞并好贱技小商不义横财与天中并多遗失破财与禄鬼倒食并多因賖贷牙侩得财至死不通惟财是念之人）';
}

export function assessJianLu(
  ps: YangrenPillarLite[],
  dayGan: string,
  monthZhi: string,
): YangrenResult | null {
  if (JL_MONTH[dayGan] !== monthZhi) return null;
  const det = JIANLU_DETAIL[dayGan]?.(ps);
  const detTxt = det ? '【逐干细目】' + det + '。' : '';
  const shaTxt = assessJianLuShaBing(ps, dayGan) ?? '';
  return {
    grid: '建禄',
    verdict: '建禄格——' + dayGan + '日' + monthZhi + '月五行临官之位：月令建禄难招祖业必主平生见财不聚；身旺太过财官俱不得，宜时带偏官偏财或食神；若八字内外元有财官引旺得地亦贵，时逢财库运至财乡晚年大富。' + detTxt + '（独歩云月令建禄多无祖屋一见财官自然成福；百章歌云提纲建禄将何取须防年时多透露局中六格自分明莫泥提纲反为悮）' + shaTxt,
    quote: det ?? '建禄者乃甲日寅月乙日卯月五行临官之位是也…凡命月令建禄难招祖业必主平生见财不聚却病少夀长…若时逢财库运至财乡必主晚年大富',
  };
}
