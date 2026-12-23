/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B2999 紫微卷三定命章·孤克三看判定法 + 寿夭淫荡三诗 + 残疾破相二诗实装（A 方向·古籍语证实装）
 *
 * 语证锚：《紫微斗数全书》卷三定命章余段
 * （docs/gj/txt/ziwei_doushu_quanshu.txt L5626-5647，B1877 批次起逐段补录至本批清偿）：
 *   孤克章（L5626-5627，散文判定法，无诗）：
 *     「论人命内犯孤克者，如克妻克子克父母，内犯一二不为僧道亦作贫贱之人，
 *      第一看父母在庙旺地有无吉凶星辰。如在陷加煞化忌必主刑克，
 *      第二又看妻妾宫，三看子女宫，庙陷之地有无吉凶星辰。
 *      如在陷地加煞化忌，必鳏寡孤克论断可也。」
 *   寿夭淫荡诗三首（L5629-5637）：
 *     ①「贪狼入庙最高强，南极天同寿命长。北斗帝星无恶殺，绵绵老耄衍祯祥。」
 *     ②「七杀临身终是夭，贪狼入庙定位娼。若于三合相临照，也学韩君去窃香。」
 *     ③「身命两宫俱有殺，贪花恋酒祸犹深。平生二限来符会，得意之中却又沉。」
 *   残疾章（L5639-5642，先散文后诗）：
 *     「论定人残疾，先看命宫星落陷，加羊陀火铃劫空忌宿，又看疾厄宫星庙陷吉凶而断可也。」
 *     「命中羊陀殺守身，火铃坐照祸非轻。平生若不常年卧，也作陀腰曲背人。」
 *   破相章（L5644-5647）：
 *     「相貌之中逢殺曜，更加三合又逢刑。疾厄擎羊冲耗使，折伤肢体不和平。」
 *   B3000 命运格局族（L5648-5656，5 节 5 诗）：
 *     聪明「文曲天相破军星，计策偏多性更灵。更若三方昌曲会，一生巧艺有声名。」
 *     富足「太阴入庙有光辉，财入财乡分外奇。破耗凶星皆不犯，堆金积玉富豪儿。」
 *     贫贱「命中吉曜不来临，火忌羊陀四正侵。武曲廉贞巨破会，一生暴怒又身贫。」
 *     盗贼「命逢破耗与贪贞，七杀三方照及身。武曲更居迁移位，一生面背刺痕新。」
 *     驳杂「吉曜相扶凶曜临，百般巧艺不通亨。若逢身命逢恶曜，只做屠牛宰马人。」
 *   （原文节序：聪明/富足/贫贱/盗贼/驳杂；与 B2999 身体六亲族互补不重复）
 *
 * 异文对照（ziwei_quanshu_nvming_ruge.txt L52-60 通行本）：
 *   「南极星同寿命长」（通行本）vs「南极天同寿命长」（quanshu 全书本）——本引擎以 quanshu 全书
 *   本为准，tag 注记通行本异文。「贪狼入庙定位娼」通行本作「定为娼」、「若于」作「前示」、
 *   「祸犹深」作「祸尤深」、「却又沉」作「却又沈」（沈=沉古字）。判定语义无差，取全书本收录。
 *
 * 判定口径设计（诚实化）：
 * - 孤克三看：散文结构化判定法（非诗面）——逐看父母宫/夫妻宫/子女宫：
 *   ①宫内主星亮度（palace.brightness 取首主星）陷地（陷/不）
 *   ②加煞（擎羊/陀罗/火星/铃星/地劫/地空）
 *   ③化忌（宫位 sihua 含化忌）
 *   三者齐备=该宫「刑克」；命中二宫以上→「鳏寡孤克」总断（原文「内犯一二不为僧道亦作
 *   贫贱之人」——犯一二即有验，二宫以上刑克面显著，注记分档呈现）。
 *   空宫亮度为「空宫」不计入陷地（借对宫论未在原文口径，诚实保持不判）。
 * - 寿夭诗①贪狼入庙坐命+命无六煞→寿老祯祥面；「南极天同」句为异文歧义（通行本作
 *   「南极星同」），实测贪狼天同永不同宫（安星规律），天同不作判定条件只作原文收录。
 * - 寿夭诗②「七杀临身终是夭」：七杀在身宫（shenGong）或命宫+贪狼入庙三合相临照→
 *   夭/娼双面注记（韩君窃香=韩寿偷香典，淫佚面）。已有 ziwei_readings「七杀临身终是夭」
 *   单句引用（女命线），本处为诗面四句全文+三合贪狼条件，互证不重复。
 * - 寿夭诗③身命两宫俱有殺→贪花恋酒面；「二限来符会」=大小限流年符使会（大限/流年层
 *   不在本盘静态判定范围，诚实注明只作本盘星面）。
 * - 残疾：命宫主星陷（brightness 陷/不）+羊陀火铃劫空化忌≥1（散文条件）+疾厄宫庙陷
 *   吉凶并看→陀腰曲背面。
 * - 破相：相貌宫（父母宫古称相貌宫，全书十二宫别名）逢殺曜+三合逢刑（刑=擎羊）+
 *   疾厄宫擎羊/耗使（大耗/天使）→折伤肢体面。
 * - B3000 聪明：文曲/天相/破军三星任二同守身命+三方昌曲会→巧艺声名面（诗面归纳；
 *   三星全聚为罕见局，任二为宽松归纳口径诚实登记）。
 * - B3000 富足：太阴入庙坐命（或财帛宫得禄=「财入财乡」）+破耗（大耗/破军）不犯→
 *   堆金积玉；与 ziwei_patterns 女命太阴格互证不重复（彼为女命门控格级，此为通用诗面注记）。
 * - B3000 贫贱：命无吉曜（六吉三方四正不见）+火忌羊陀四正侵+武曲廉贞巨门破军会→
 *   暴怒身贫面（三条件齐备严口径）。
 * - B3000 盗贼：破军/大耗/贪狼/廉贞（破耗与贪贞）逢于命+七杀三方照身+武曲居迁移→
 *   面背刺痕面（三条件齐备严口径）。
 * - B3000 驳杂：吉曜相扶（三吉昌曲之一）与凶曜（六煞）并存身命三方→百般巧艺不通亨
 *   （吉凶交侵归纳；身命逢恶曜→屠牛宰马严注）。
 * - 全部纯注记级（无评分、不改 ziwei_patterns 格级），两面并陈不臆断。
 */

import type { ZiweiChart } from './ziwei_engine.ts';

/** 孤克/杂断注记（guke/zabo 族，与 CareerNote 同构便于前端复用渲染管线） */
export interface GukeZaboNote {
  /** 断类：孤克/寿夭/残疾/破相 */
  category: string;
  /** 判词（含触发细节与诚实分档） */
  verdict: string;
  /** 古籍原文（逐字收录，异文随注） */
  quote: string;
}

/** 六煞（与 ziwei_career_oracle SIX_SHA 同口径） */
const SIX_SHA = ['擎羊', '陀罗', '火星', '铃星', '地劫', '地空'];

function shaCountIn(chart: ZiweiChart, palaceIdx: number): number {
  const p = chart.palaces[palaceIdx];
  if (!p) return 0;
  return (
    p.shaStars.filter((s) => SIX_SHA.includes(s)).length +
    p.miscStars.filter((s) => SIX_SHA.includes(s)).length
  );
}

function jiIn(chart: ZiweiChart, palaceIdx: number): boolean {
  return chart.palaces[palaceIdx]?.sihua.includes('化忌') ?? false;
}

function palaceByName(chart: ZiweiChart, name: string): number {
  return chart.palaces.findIndex((p) => p.name === name);
}

export function assessGukeZabo(chart: ZiweiChart): GukeZaboNote[] {
  const notes: GukeZaboNote[] = [];
  const ming = chart.mingGong;
  const shen = chart.shenGong;

  // ── 孤克三看判定法（散文结构化，L5626-5627）────────────────────────
  // 第一看父母宫：庙旺地有无吉凶星辰；陷地加煞化忌→必主刑克
  // 第二看妻妾宫（夫妻宫）／第三看子女宫：同口径→鳏寡孤克
  const sanKan: Array<{ name: string; idx: number; label: string }> = [
    { name: '父母', idx: palaceByName(chart, '父母'), label: '父母（第一看）' },
    { name: '夫妻', idx: palaceByName(chart, '夫妻'), label: '妻妾（第二看）' },
    { name: '子女', idx: palaceByName(chart, '子女'), label: '子女（第三看）' },
  ];
  const keHits: string[] = [];
  for (const k of sanKan) {
    if (k.idx < 0) continue;
    const p = chart.palaces[k.idx];
    const xian = p.mainStars.length > 0 && ['陷', '不'].includes(p.brightness);
    const hasSha = shaCountIn(chart, k.idx) > 0;
    const hasJi = jiIn(chart, k.idx);
    if (xian && hasSha && hasJi) {
      keHits.push(k.label);
      notes.push({
        category: '孤克',
        verdict: `${k.label}：主星${p.brightness}地加煞化忌——必主刑克（三看判定法单宫面）`,
        quote: '第一看父母在庙旺地有无吉凶星辰。如在陷加煞化忌必主刑克，第二又看妻妾宫，三看子女宫，庙陷之地有无吉凶星辰。如在陷地加煞化忌，必鳏寡孤克论断可也',
      });
    }
  }
  // 总断：内犯一二不为僧道亦作贫贱之人；二宫以上刑克面显著→鳏寡孤克
  if (keHits.length >= 2) {
    notes.push({
      category: '孤克',
      verdict: `孤克三看犯${keHits.length}宫（${keHits.join('、')}）——必鳏寡孤克论断（总断面；犯一二不为僧道亦作贫贱之人）`,
      quote: '论人命内犯孤克者，如克妻克子克父母，内犯一二不为僧道亦作贫贱之人',
    });
  }

  // ── 寿夭淫荡三诗（L5629-5637）────────────────────────────────────
  const mingP = chart.palaces[ming];
  const mingAll = [...mingP.mainStars, ...mingP.auxStars];
  const sf = [ming, (ming + 4) % 12, (ming + 8) % 12, (ming + 6) % 12];
  const sfStars = new Set<string>();
  const sfShaStars = new Set<string>();
  for (const idx of sf) {
    const p = chart.palaces[idx];
    if (!p) continue;
    for (const s of [...p.mainStars, ...p.auxStars]) sfStars.add(s);
    // 破相「三合又逢刑」：擎羊为殺星存 shaStars/miscStars，不在 main/aux（B2999 扫描实测修正）
    for (const s of [...p.shaStars, ...p.miscStars]) if (SIX_SHA.includes(s)) sfShaStars.add(s);
  }
  const mingSha = shaCountIn(chart, ming);

  // 诗① 贪狼入庙坐命+命无六煞→寿画面。诚实登记：「南极天同寿命长」为异文歧义句
  // （通行本作「南极星同」），安星表实测贪狼与天同永不同宫（1940-1950 扫描 0/3236 盘
  // 同宫），故天同不设为判定条件，只作原文收录；「北斗帝星无恶殺」=帝星（紫微）同会无煞
  // 则祯祥更显（紫贪同宫为安星规律，见 B2997 僧道诗①互证）。
  const tanInMing = mingAll.includes('贪狼');
  const tanMiao = tanInMing && mingP.mainStars.includes('贪狼') && mingP.brightness === '庙';
  if (tanMiao && mingSha === 0) {
    const diXing = mingAll.includes('紫微') ? '、北斗帝星同会无恶殺祯祥更显' : '';
    notes.push({
      category: '寿夭',
      verdict: `贪狼入庙坐命、命无六煞——绵绵老耄衍祯祥（寿画面${diXing}；「南极天同」句为异文歧义收录，贪狼天同永不同宫实测登记）`,
      quote: '贪狼入庙最高强，南极天同寿命长。北斗帝星无恶殺，绵绵老耄衍祯祥',
    });
  }

  // 诗② 七杀临身终是夭+贪狼入庙三合相临照→夭/娼双面（韩君窃香典）
  const qiShaOnBody =
    chart.palaces[shen].mainStars.includes('七杀') ||
    chart.palaces[ming].mainStars.includes('七杀');
  const tanIdx = chart.palaces.findIndex((p) => p.mainStars.includes('贪狼'));
  const tanSanfu = sfStars.has('贪狼') &&
    (tanInMing ? mingP.brightness === '庙' : tanIdx >= 0 && chart.palaces[tanIdx].brightness === '庙');
  if (qiShaOnBody && tanSanfu) {
    notes.push({
      category: '寿夭',
      verdict: '七杀临身命+贪狼入庙三合相临照——夭/娼双面（若于三合相临照，也学韩君去窃香；单句引用另见女命骨髓赋线互证）',
      quote: '七杀临身终是夭，贪狼入庙定位娼。若于三合相临照，也学韩君去窃香',
    });
  }

  // 诗③ 身命两宫俱有殺→贪花恋酒；二限符会（大限流年层）诚实注明只作本盘星面
  const shenSha = shaCountIn(chart, shen);
  if (ming === shen ? mingSha >= 1 : mingSha >= 1 && shenSha >= 1) {
    notes.push({
      category: '寿夭',
      verdict: `身命两宫俱有殺（命${mingSha}/身${shenSha}）——贪花恋酒祸犹深（本盘星面；「二限来符会」涉大限流年层，流年引动另见流年批算线）`,
      quote: '身命两宫俱有殺，贪花恋酒祸犹深。平生二限来符会，得意之中却又沉',
    });
  }

  // ── 残疾章（L5639-5642 散文+诗）──────────────────────────────────
  // 散文：先看命宫星落陷+羊陀火铃劫空忌宿，又看疾厄宫星庙陷吉凶
  const jiE = palaceByName(chart, '疾厄');
  const mingXian = mingP.mainStars.length > 0 && ['陷', '不'].includes(mingP.brightness);
  const mingCanSha = mingP.shaStars.filter((s) => ['擎羊', '陀罗', '火星', '铃星', '地劫', '地空'].includes(s)).length +
    mingP.miscStars.filter((s) => ['擎羊', '陀罗', '火星', '铃星', '地劫', '地空'].includes(s)).length;
  const jiEInfo = jiE >= 0
    ? `${chart.palaces[jiE].mainStars.length > 0 ? '主星' + chart.palaces[jiE].brightness : '空宫'}`
    : '无宫';
  if (mingXian && mingCanSha >= 1 && jiE >= 0) {
    notes.push({
      category: '残疾',
      verdict: `命宫主星${mingP.brightness}地加${mingCanSha}位羊陀火铃劫空${mingP.sihua.includes('化忌') ? '化忌' : ''}、疾厄${jiEInfo}并看——陀腰曲背面（残疾章散文+诗）`,
      quote: '先看命宫星落陷，加羊陀火铃劫空忌宿，又看疾厄宫星庙陷吉凶而断可也。命中羊陀殺守身，火铃坐照祸非轻。平生若不常年卧，也作陀腰曲背人',
    });
  }

  // ── 破相章（L5644-5647 诗）───────────────────────────────────────
  // 相貌宫=父母宫古称（全书十二宫别名）；三合逢刑=三方四正见擎羊（殺星层，B2999 实测修正：
  // 擎羊存 shaStars/miscStars 不在 main/aux）；疾厄擎羊/耗使（大耗/天使）
  const xiangMao = palaceByName(chart, '父母');
  const xiangSha = xiangMao >= 0 ? shaCountIn(chart, xiangMao) : 0;
  const sfXing = sfShaStars.has('擎羊');
  const jiEYangHuoShi = jiE >= 0 && (
    chart.palaces[jiE].shaStars.some((s) => ['擎羊'].includes(s)) ||
    chart.palaces[jiE].miscStars.some((s) => ['大耗', '天使'].includes(s))
  );
  if (xiangMao >= 0 && xiangSha > 0 && sfXing && jiEYangHuoShi) {
    notes.push({
      category: '破相',
      verdict: '相貌宫（父母宫古称）逢殺曜+三合逢刑（擎羊）+疾厄擎羊/耗使——折伤肢体不和平（破相诗；严口径三条件齐备）',
      quote: '相貌之中逢殺曜，更加三合又逢刑。疾厄擎羊冲耗使，折伤肢体不和平',
    });
  }

  // ── B3000 命运格局族（L5648-5656，聪明/富足/贫贱/盗贼/驳杂）────────
  const AUX_JI = ['文昌', '文曲', '左辅', '右弼', '天魁', '天钺'];
  const sfJiCount = [...sfStars].filter((s) => AUX_JI.includes(s)).length;

  // 聪明：文曲/天相/破军任二同守身命 + 三方昌曲会 → 巧艺声名
  {
    const bodyPal = new Set([ming, shen]);
    const sanXing = ['文曲', '天相', '破军'].filter((s) =>
      bodyPal.has(ming) && (
        chart.palaces[ming].mainStars.includes(s) || chart.palaces[shen].mainStars.includes(s)
      ),
    );
    const changQuSf = [...sfStars].filter((s) => ['文昌', '文曲'].includes(s));
    if (sanXing.length >= 2 && changQuSf.length >= 1) {
      notes.push({
        category: '聪明',
        verdict: `${sanXing.join('、')}同守身命+三方${changQuSf.join('、')}会——计策偏多性更灵，一生巧艺有声名（聪明诗；三星任二归纳口径）`,
        quote: '文曲天相破军星，计策偏多性更灵。更若三方昌曲会，一生巧艺有声名',
      });
    }
  }

  // 富足：太阴入庙坐命 或 财帛宫主星庙旺得禄（财入财乡）+ 破耗（大耗/破军）不犯命财 → 堆金积玉
  {
    const caiBao = palaceByName(chart, '财帛');
    const taiYinMiaoMing = chart.palaces[ming].mainStars.includes('太阴') && mingP.brightness === '庙';
    const caiP = caiBao >= 0 ? chart.palaces[caiBao] : undefined;
    const caiRuCaiXiang = !!caiP && caiP.mainStars.length > 0 && ['庙', '旺'].includes(caiP.brightness) &&
      (caiP.mainStars.includes('太阴') || caiP.mainStars.includes('武曲') || caiP.sihua.includes('化禄'));
    const poHaoFan =
      chart.palaces[ming].miscStars.includes('大耗') ||
      chart.palaces[ming].mainStars.includes('破军') ||
      (caiBao >= 0 && (chart.palaces[caiBao].miscStars.includes('大耗') || chart.palaces[caiBao].mainStars.includes('破军')));
    if ((taiYinMiaoMing || caiRuCaiXiang) && !poHaoFan) {
      notes.push({
        category: '富足',
        verdict: taiYinMiaoMing
          ? '太阴入庙坐命、破耗凶星不犯——堆金积玉富豪儿（富足诗；与女命骨髓赋太阴格互证，此为通用诗面）'
          : '财入财乡（财帛主星庙旺得禄）、破耗凶星不犯——堆金积玉富豪儿（富足诗）',
        quote: '太阴入庙有光辉，财入财乡分外奇。破耗凶星皆不犯，堆金积玉富豪儿',
      });
    }
  }

  // 贫贱：命无六吉 + 火忌羊陀四正侵（三方四正见火星/羊陀/化忌）+ 武廉巨破会 → 暴怒身贫
  {
    const huoJiYangTuoQin =
      sfShaStars.has('火星') || sfShaStars.has('擎羊') || sfShaStars.has('陀罗') ||
      sf.some((i) => jiIn(chart, i));
    const wuLianJuPoHui = sfStars.has('武曲') && sfStars.has('廉贞') &&
      (sfStars.has('巨门') || sfStars.has('破军'));
    if (sfJiCount === 0 && huoJiYangTuoQin && wuLianJuPoHui) {
      notes.push({
        category: '贫贱',
        verdict: '命中吉曜不临+火忌羊陀四正侵+武曲廉贞巨破会——一生暴怒又身贫（贫贱诗；三条件齐备严口径）',
        quote: '命中吉曜不来临，火忌羊陀四正侵。武曲廉贞巨破会，一生暴怒又身贫',
      });
    }
  }

  // 盗贼：破耗与贪贞（破军/大耗/贪狼/廉贞）逢命 + 七杀三方照身 + 武曲居迁移 → 面背刺痕
  {
    const mingAllStars3000 = [...mingP.mainStars, ...mingP.auxStars, ...mingP.shaStars, ...mingP.miscStars];
    const poHaoTanZhen = mingAllStars3000.some((s) => ['破军', '大耗', '贪狼', '廉贞'].includes(s));
    const qiShaSf = sfStars.has('七杀');
    const qianYi = palaceByName(chart, '迁移');
    const wuQuQianYi = qianYi >= 0 && chart.palaces[qianYi].mainStars.includes('武曲');
    if (poHaoTanZhen && qiShaSf && wuQuQianYi) {
      notes.push({
        category: '盗贼',
        verdict: '命逢破耗与贪贞+七杀三方照身+武曲居迁移——一生面背刺痕新（盗贼诗；三条件齐备严口径）',
        quote: '命逢破耗与贪贞，七杀三方照及身。武曲更居迁移位，一生面背刺痕新',
      });
    }
  }

  // 驳杂：吉曜相扶（三方见六吉）与凶曜临（三方见六煞）并存 → 巧艺不通亨；身命逢恶曜→屠牛宰马
  {
    const sfXiong = sfShaStars.size > 0;
    if (sfJiCount >= 1 && sfXiong) {
      const eYaoManPan = mingSha >= 2 || shaCountIn(chart, shen) >= 2;
      notes.push({
        category: '驳杂',
        verdict: eYaoManPan
          ? `吉曜相扶凶曜临（三方${sfJiCount}吉/${sfShaStars.size}煞）、身命恶曜丛集——只做屠牛宰马人（驳杂诗严注）`
          : `吉曜相扶凶曜临（三方${sfJiCount}吉/${sfShaStars.size}煞）——百般巧艺不通亨（驳杂诗；吉凶交侵归纳）`,
        quote: '吉曜相扶凶曜临，百般巧艺不通亨。若逢身命逢恶曜，只做屠牛宰马人',
      });
    }
  }

  return notes;
}
