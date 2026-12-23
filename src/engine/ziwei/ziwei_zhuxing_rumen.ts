/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3113 紫微卷二诸星入门断·后段缺口实装（A 方向·古籍语证实装）
 *
 * 语证锚：《紫微斗数全书》卷二「诸星入门断」后段
 * （docs/gj/txt/ziwei_doushu_quanshu.txt L15994-17000 段内，B3113 逐条对拍）：
 *   ①「文耗居寅卯，谓之众水朝东。」（注解：文指文星，耗指破军，在寅卯宫，水木相生，为吉）
 *   ②「帝坐金车，则曰金舆捧栉；」（注解：紫微与三台八座同宫，出入车马随从众多）
 *   ③「福安文曜，谓之玉袖天香。」（注解：福德宫安文昌文曲，才华文艺，高贵气质）
 *   ④「太阳会文昌于官禄，皇殿朝班，富贵全美。」
 *   ⑤「太阴会文曲于妻宫，蟾宫折桂，文章令盛。」
 *   ⑥「耗居禄位，沿途乞食。」（注解：破军在福德或财帛宫，很容易破财）
 *   ⑦「贪会旺宫，终身鼠窃。」（注解：贪狼在旺宫，有偷窃的可能）
 *   ⑧「忌暗同居身命疾厄，沉困尪赢；」（注解：巨门化忌在身宫，命宫，疾厄宫，身体瘦弱，不健康）
 *   ⑨「刑杀同廉贞于官禄，枷扭难逃，」（注解：擎羊七杀廉贞在官禄宫，有牢狱之灾）
 *   ⑩「官符加刑杀于迁移，离乡遭配」——流年官符域 ziwei_dayun_enhanced B2655 已装（岁前十二神引动），不重复。
 *   ⑪「铃羊合于命宫遇白虎」——B2655/B2656 流年白虎域已装，不重复。
 *   ⑫「善福于空位，天竺生涯」——注解「天机的福德空宫」判据歧义（借宫口径两说），
 *      机判面不稳，诚实登记另评不装。
 *   ⑬「七杀临于身命加恶杀，必定死亡」——ziwei_gusui_readings B2999 寿夭诗已装（七杀临身终是夭），不重复。
 *
 * B3115 前段续片（L14674-15763 对拍补装 4 判，同模块并列）：
 *   ⑭「禄逢冲破，吉处藏凶。」（注解：禄指化禄禄存禄库，遇冲克破坏则吉处不吉）——静态面：
 *      禄存/生年化禄所在宫对宫（冲宫）有六煞之一→禄逢冲破注记（流年引动面
 *      ziwei_dayun_enhanced B2655 已装，不重复）。
 *   ⑮「日月最嫌反背，禄马最喜交驰」后半句（注解：禄存化禄和天马喜欢同宫或三方三合宫）——
 *      禄存（或化禄主星）与天马同宫→禄马交驰吉面（反背前半 ziwei_combinations 已装）。
 *   ⑯「贵入贵乡，逢者富贵。」（注解：贵气星曜处于得当宫位）——天魁天钺坐命宫宽松口径。
 *   ⑰「财居财位，遇者富奢。」（注解：主管财的星曜居于财帛宫）——武曲/天府坐财帛宫。
 *   诚实登记不装：命生强宫（生克制化义无结构化判据）/倘居空亡+若逢败地（十二长生败地
 *      败地口径两说）/星临庙旺后半句（与前句同义合并引用不另判）。
 *
 * B3116 中段收尾续片（紫微天府全依辅弼~帝遇凶徒段对拍，补装 3 判，总 16）：
 *   ⑱「日月守不如照合，荫福聚不怕凶危。」——太阳太阴同宫时注记（守不如照义；三方分守
 *      恒成立不须判）；荫福聚（机梁）会照面 ziwei_baizi_qianjin 已装不重复。
 *   ⑲「禄居奴仆，纵有官也奔驰。」——禄存/化禄/武曲在交友（奴仆）宫。
 *   ⑳「帝遇凶徒，虽获吉而无道。」——紫微与六煞同宫。
 *   诚实登记：中段其余句（紫微天府全依辅弼/辅弼夹帝/桃花犯主/君臣庆会/魁钺同行/禄文拱命/日月夹财/
 *      马头带箭/刑囚夹印/善荫朝纲/犯水桃花/风流彩杖/路上埋尸/水中作冢/堆金积玉/金舆捧栉/
 *      玉袖天香/皇殿朝班/蟾宫折桂）对拍均已在库，不重复；荫福聚会照面
 *      ziwei_baizi_qianjin 已装不重复。
 *
 * B3118 形性赋机判面（第232篇 L17764+，补 3 判，总 19；性情外貌描述性句不装）：
 *   ㉑「星论庙旺最怕空亡，杀落空亡竟无威力。」——七杀与截空/旬空/天空同宫。
 *   ㉒「命最嫌立于败位，财源却怕逢空亡。」——财帛宫与空亡曜同宫（败位口径两说沿用
 *      B3115 诚实登记；财空亡半句可机判）。
 *   ㉓「禄逢梁荫，抱私财益与他人。」——化禄/禄存与天梁同宫（天梁化禄乐善好施义）。
 *
 * B3119 星垣论机判面（第233篇 L17864+，补 3 判，总 22；五行生克义理句不装）：
 *   ㉔「亥水属文曲破军之要地，乃文明清高之士。」——文曲或破军在亥。
 *   ㉕「武曲居申而好生。」——武曲在申。
 *   ㉖「擎羊在酉而用杀。」——擎羊在酉。
 *   其余：破军在子=gusui_readings 已装；贪狼寅卯/武曲申=qiangxian 已装；
 *   五行生克义理句（水盛阳伤/木乃土栽培等）无结构化判据不装。
 *
 * B3120 发微论机判面（第235篇 L18170+ 白玉蟾曰，补 13 判，总 35；性理总述句不装）：
 *   ㉗身遇杀星（身宫六煞）→不但贫而且贱；㉘左右会紫府（紫/府宫同宫或三合会辅弼）→极品之尊；
 *   ㉙科权陷凶乡（化科/化权宫+六煞同宫）→功名蹭蹬；㉚紫微愧遇破军（同宫）→奸谋频设；
 *   ㉛红鸾逢贪狼（同宫）→淫奔大行；㉜七杀守夫妻→妻子不和；㉝巨门居兄弟→兄弟无义；
 *   ㉞刑杀守子女（天刑或七杀）→子难奉老；㉟羊陀守疾厄→眼目昏盲；㊱火铃到迁移→长途寂寞；
 *   ㊲官禄遇紫府→富而且贵；㊳田宅遇破军→先破后成；㊴福德遇空劫→奔走无力。
 *   诚实登记：四正吉星定为贵/三方杀拱少为奇（吉凶计数总述）；命逢紫微非特寿而且荣
 *   （独断句注解已提醒）；南斗主限必生男（子女性别判定伦理面不装）；
 *   命身相克（命身地支五行相克口径未定）不装。
 *
 * B3121 彀率机判面（第236篇，补 5 判，总 40；注解提醒句不装）：
 *   ㊵紫微在命辅弼同垣→其贵必矣（注解提醒辅弼丑未同宫时会破军负面，注记保留原句义）；
 *   ㊶财印夹命（武曲天相夹命）；㊷太阴合文曲于妻宫→翰林清异（注解提醒财宫更优，判从原文）；
 *   ㊸禄合守田财（化禄/禄存守田宅或财帛）→烂谷堆金；㊹财荫居迁移（武曲/天梁）→高商豪客（注解提醒句武断，注记保留）。
 *   已装查重：泛水桃花/日月夹财=dayun_enhanced；金舆捧栉（紫微+三台八座）；太阳会文昌
 *   于官禄=⑫句；天刑遇贪=风流彩杖已装；贪狼居子泛水桃花=dayun_enhanced 已装。
 *
 * B3122 太微赋机判面（第230篇，补 4 判，总 44；义理总述句不装）：
 *   ㊿「贪守空而财源不聚。」——贪狼与空亡曜同宫。
 *   ㊿「马遇空亡，终身奔走。」——天马与空亡曜同宫（gusui_readings 已录原文但无机判，本批补装）。
 *   ㊿「帝居动则列宿奔驰。」——紫微与天马同宫（注解：紫微不停运行而诸星随之）。
 *   ㊿「金星专司财库，最怕空亡。」——武曲与空亡曜同宫。
 *   已装查重：禄逢冲破/马遇空亡（gusui_readings 语录已录）/生逢败地/绝处逢生
 *   （dayun_enhanced 流年域）/辅弼夹帝/桃花犯主（gusui_readings）——均不重复；
 *   帝居动/贪守空/金星专司=太微赋第一节点全部机判点，本批收编。
 *
 * B3124 廉贞同垣段机判面（第188篇卷三廉贞节，补 4 判，总 48；生年干支格面另评）：
 *   ①「与擎羊陀同，是非日有。」——廉贞与擎羊或陀罗同宫；
 *   ②「破军火铃同，狗倖狼心。」——廉贞+破军同宫加火星或铃星（dayun 流年域破军廉贞火铃
 *     同度决起官非已装，本机判为本命静态面不重复）；
 *   ③「昌曲七杀立武功。」——廉贞与七杀同宫加昌曲（立武功面，注解=为他人工作/昌曲增聪）；
 *   ④「巳亥陷宫弃祖孤单，巧艺僧道军旅之流。」——廉贞贪狼同宫在巳或亥
 *     （安星律廉贞贪狼永不同宫——注解明言廉贞贪狼同宫在巳亥，语料自相矛盾，
 *     判据从语料原文廉贞或贪狼独守巳亥陷宫，注记保留矛盾诚实面）。
 *   诚实登记：六甲六丙生人干支格面（命坐寅申/子午卯酉横发横破）=生年干×宫位二维，
 *   注解自提醒「有失偏颇」不装；禄存同宫富贵/府相左右威权=泛吉面不装。
 *
 * 查重定谳（B3113）：
 * - 金舆扶驾（ziwei_patterns，《太微赋》紫微+辅弼）与「金舆捧栉」（紫微+三台八座同宫）
 *   条件星不同，不重复。
 * - 日丽中天/水澄桂萼（ziwei_classic_link）、禄文拱命/魁钺同行/犯水桃花/路上埋尸等
 *   （ziwei_gusui_readings）、风流彩杖/堆金积玉（ziwei_dayun_enhanced）、刑伤产室
 *   （ziwei_event_rules）均已在库。
 *
 * 判定口径设计（诚实化，纯注记级）：
 * - 众水朝东：破军+文昌同宫于寅/卯（dizhi 判）——文星（文昌）与耗星（破军）水木相生吉面。
 * - 金舆捧栉：紫微所在宫 miscStars 同含三台+八座。
 * - 玉袖天香：福德宫 auxStars 同含文昌+文曲。
 * - 皇殿朝班：官禄宫 mainStars 含太阳+auxStars 含文昌。
 * - 蟾宫折桂：夫妻宫 mainStars 含太阴+auxStars 含文曲。
 * - 沿途乞食：破军坐守财帛或福德（注解口径；原句「耗居禄位」正文歧义，从注解为判，
 *   注记标注正文歧义）。
 * - 终身鼠窃：贪狼坐命宫且 brightness 为庙/旺（「贪会旺宫」从命宫坐守严口径）。
 * - 沉困尪赢：命/身/疾厄任一宫 sihua 含化忌且该宫 mainStars 含巨门（「巨门化忌」注解口径；
 *   生年四化巨门化忌=年干丁/己/辛，宫级 sihua 已由 runner 落盘）。
 * - 枷扭难逃：官禄宫同含擎羊（shaStars）+七杀+廉贞（mainStars/auxStars/miscStars 任一）。
 */

import type { ZiweiChart } from './ziwei_engine.ts';

/** 诸星入门断注记（zhuxing 族，与 GukeZaboNote 同构便于前端复用渲染管线） */
export interface ZhuxingRumenNote {
  /** 断类：诸星入门断 */
  category: string;
  /** 判词（含触发细节与诚实口径） */
  verdict: string;
  /** 古籍原文（逐字收录） */
  quote: string;
}

function allStarsIn(chart: ZiweiChart, palaceIdx: number): string[] {
  const p = chart.palaces[palaceIdx];
  if (!p) return [];
  return [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars];
}

function palaceByDizhi(chart: ZiweiChart, dizhi: string): number {
  return chart.palaces.findIndex((p) => p.dizhi === dizhi);
}

function palaceByName(chart: ZiweiChart, name: string): number {
  return chart.palaces.findIndex((p) => p.name === name);
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** 六煞（禄逢冲破对宫口径） */
const SIX_SHA = ['擎羊', '陀罗', '火星', '铃星', '地劫', '地空'];

export function assessZhuxingRumen(chart: ZiweiChart): ZhuxingRumenNote[] {
  const notes: ZhuxingRumenNote[] = [];
  const ming = chart.mingGong;
  const shen = chart.shenGong;

  // ── ① 众水朝东（文耗居寅卯）─────────────────────────────────────
  for (const dz of ['寅', '卯']) {
    const idx = palaceByDizhi(chart, dz);
    if (idx < 0) continue;
    const stars = allStarsIn(chart, idx);
    if (stars.includes('破军') && stars.includes('文昌')) {
      notes.push({
        category: '诸星入门断',
        verdict: `${chart.palaces[idx].name}宫（${dz}）破军同文昌——文耗居寅卯，水木相生，谓之众水朝东（吉面）`,
        quote: '文耗居寅卯，谓之众水朝东',
      });
    }
  }

  // ── ② 金舆捧栉（帝坐金车）───────────────────────────────────────
  const ziweiIdx = chart.palaces.findIndex((p) => p.mainStars.includes('紫微'));
  if (ziweiIdx >= 0) {
    const misc = chart.palaces[ziweiIdx].miscStars;
    if (misc.includes('三台') && misc.includes('八座')) {
      notes.push({
        category: '诸星入门断',
        verdict: `${chart.palaces[ziweiIdx].name}宫紫微与三台八座同宫——帝坐金车，金舆捧栉，出入车马随从众多`,
        quote: '帝坐金车，则曰金舆捧栉',
      });
    }
  }

  // ── ③ 玉袖天香（福安文曜）───────────────────────────────────────
  const fudeIdx = palaceByName(chart, '福德');
  if (fudeIdx >= 0) {
    const aux = chart.palaces[fudeIdx].auxStars;
    if (aux.includes('文昌') && aux.includes('文曲')) {
      notes.push({
        category: '诸星入门断',
        verdict: '福德宫文昌文曲同守——福安文曜，玉袖天香，才华文艺，高贵气质',
        quote: '福安文曜，谓之玉袖天香',
      });
    }
  }

  // ── ④ 皇殿朝班（太阳会文昌于官禄）───────────────────────────────
  const guanluIdx = palaceByName(chart, '官禄');
  if (guanluIdx >= 0) {
    const p = chart.palaces[guanluIdx];
    if (p.mainStars.includes('太阳') && p.auxStars.includes('文昌')) {
      notes.push({
        category: '诸星入门断',
        verdict: '官禄宫太阳会文昌——皇殿朝班，富贵全美',
        quote: '太阳会文昌于官禄，皇殿朝班，富贵全美',
      });
    }
  }

  // ── ⑤ 蟾宫折桂（太阴会文曲于妻宫）───────────────────────────────
  const fuqiIdx = palaceByName(chart, '夫妻');
  if (fuqiIdx >= 0) {
    const p = chart.palaces[fuqiIdx];
    if (p.mainStars.includes('太阴') && p.auxStars.includes('文曲')) {
      notes.push({
        category: '诸星入门断',
        verdict: '夫妻宫太阴会文曲——蟾宫折桂，文章令盛',
        quote: '太阴会文曲于妻宫，蟾宫折桂，文章令盛',
      });
    }
  }

  // ── ⑥ 沿途乞食（耗居禄位；判从注解：破军在福德或财帛）───────────
  const caibaiIdx = palaceByName(chart, '财帛');
  for (const nm of ['财帛', '福德']) {
    const idx = palaceByName(chart, nm);
    if (idx >= 0 && chart.palaces[idx].mainStars.includes('破军')) {
      notes.push({
        category: '诸星入门断',
        verdict: `${nm}宫破军坐守——耗居禄位，沿途乞食（破财面；正文「禄位」歧义，判从注解福德/财帛口径）`,
        quote: '耗居禄位，沿途乞食',
      });
    }
  }

  // ── ⑦ 终身鼠窃（贪会旺宫）───────────────────────────────────────
  if (ming >= 0) {
    const mp = chart.palaces[ming];
    if (mp.mainStars.includes('贪狼') && ['庙', '旺'].includes(mp.brightness)) {
      notes.push({
        category: '诸星入门断',
        verdict: `贪狼坐命宫${mp.brightness}地——贪会旺宫，终身鼠窃（贪狼旺地机巧窃取面）`,
        quote: '贪会旺宫，终身鼠窃',
      });
    }
  }

  // ── ⑧ 沉困尪赢（忌暗同居身命疾厄）───────────────────────────────
  const shenEIdx = palaceByName(chart, '疾厄');
  for (const idx of [ming, shen, shenEIdx]) {
    if (idx == null || idx < 0) continue;
    const p = chart.palaces[idx];
    if (p.sihua.includes('化忌') && p.mainStars.includes('巨门')) {
      notes.push({
        category: '诸星入门断',
        verdict: `${p.name}宫巨门化忌——忌暗同居身命疾厄，沉困尪赢，身体瘦弱不健康`,
        quote: '忌暗同居身命疾厄，沉困尪赢',
      });
    }
  }

  // ── ⑨ 枷扭难逃（刑杀同廉贞于官禄）───────────────────────────────
  if (guanluIdx >= 0) {
    const p = chart.palaces[guanluIdx];
    const stars = allStarsIn(chart, guanluIdx);
    if (stars.includes('七杀') && stars.includes('廉贞') && p.shaStars.includes('擎羊')) {
      notes.push({
        category: '诸星入门断',
        verdict: '官禄宫擎羊七杀廉贞同聚——刑杀同廉贞于官禄，枷扭难逃（牢狱面，须配流年引动断验）',
        quote: '刑杀同廉贞于官禄，枷扭难逃',
      });
    }
  }

  // ── ⑭ 禄逢冲破，吉处藏凶（B3115 前段续片）──────────────────────
  // 静态面：禄存/生年化禄所在宫的对宫（六冲宫）有六煞之一→吉处藏凶
  const LU_POS = chart.palaces.findIndex((p) => p.auxStars.includes('禄存'));
  const MAIN_LU = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];
  const luHuaIdx = chart.palaces.findIndex((p) => p.mainStars.some((s) => MAIN_LU.includes(s)) && p.sihua.includes('化禄'));
  for (const li of [LU_POS, luHuaIdx]) {
    if (li == null || li < 0) continue;
    const chong = (li + 6) % 12;
    const cp = chart.palaces[chong];
    if (!cp) continue;
    const chongSha = [...cp.shaStars, ...cp.miscStars].filter((s) => SIX_SHA.includes(s));
    if (chongSha.length > 0) {
      notes.push({
        category: '诸星入门断',
        verdict: `${chart.palaces[li].name}宫禄地被对宫${chongSha.join('/')}冲破——禄逢冲破，吉处藏凶（破财之兆面；流年引动面另见流年域注记）`,
        quote: '禄逢冲破，吉处藏凶',
      });
    }
  }

  // ── ⑮ 禄马交驰（禄存与天马同宫或三方三合）──────────────────────
  const tianmaIdx = chart.palaces.findIndex((p) => p.auxStars.includes('天马'));
  if (tianmaIdx >= 0 && LU_POS >= 0) {
    const diff = Math.abs(tianmaIdx - LU_POS);
    const tonggong = tianmaIdx === LU_POS;
    const sanhe = diff === 4 || diff === 8; // 地支三合局宫差（注解口径：同宫或三方三合宫，对冲不在内）
    if (tonggong || sanhe) {
      notes.push({
        category: '诸星入门断',
        verdict: '禄存与天马同宫或三方三合会——禄马最喜交驰，名利双收吉面',
        quote: '日月最嫌反背，禄马最喜交驰',
      });
    }
  }

  // ── ⑯ 贵入贵乡（魁钺坐命宽松口径）──────────────────────────
  if (ming >= 0) {
    const mp2 = chart.palaces[ming];
    const gui = mp2.auxStars.filter((s) => s === '天魁' || s === '天钺');
    if (gui.length > 0) {
      notes.push({
        category: '诸星入门断',
        verdict: `${gui.join('、')}坐命宫——贵入贵乡，逢者富贵`,
        quote: '贵入贵乡，逢者富贵',
      });
    }
  }

  // ── ⑰ 财居财位（武曲天府坐财帛）──────────────────────────
  if (caibaiIdx >= 0) {
    const cp2 = chart.palaces[caibaiIdx];
    const caiXing = cp2.mainStars.filter((s) => s === '武曲' || s === '天府');
    if (caiXing.length > 0) {
      notes.push({
        category: '诸星入门断',
        verdict: `${caiXing.join('/')}坐守财帛宫——财居财位，遇者富奢`,
        quote: '财居财位，遇者富奢',
      });
    }
  }

  // ── ⑱ 日月守不如照合（太阳太阴同宫注记，B3116）──────────────
  for (const p of chart.palaces) {
    if (p.mainStars.includes('太阳') && p.mainStars.includes('太阴')) {
      notes.push({
        category: '诸星入门断',
        verdict: `${p.name}宫太阳太阴同宫——日月守不如照合（三方分守对照较同宫为优；守宫吉凶仍须配三方）`,
        quote: '日月守不如照合，荫福聚不怕凶危',
      });
      break;
    }
  }

  // ── ⑲ 禄居奴仆（禄存/化禄/武曲在交友宫，B3116）──────────────
  const jiaoyouIdx = palaceByName(chart, '交友');
  if (jiaoyouIdx >= 0) {
    const jp = chart.palaces[jiaoyouIdx];
    const luThings: string[] = [];
    if (jp.auxStars.includes('禄存')) luThings.push('禄存');
    if (jp.mainStars.some((s) => MAIN_LU.includes(s)) && jp.sihua.includes('化禄')) luThings.push('化禄');
    if (jp.mainStars.includes('武曲')) luThings.push('武曲');
    if (luThings.length > 0) {
      notes.push({
        category: '诸星入门断',
        verdict: `${luThings.join('/')}居交友（奴仆）宫——禄居奴仆，纵有官也奔驰（有官职亦亲力亲为）`,
        quote: '禄居奴仆，纵有官也奔驰',
      });
    }
  }

  // ── ⑳ 帝遇凶徒（紫微与六煞同宫，B3116）──────────────────────
  const ziweiIdx2 = chart.palaces.findIndex((p) => p.mainStars.includes('紫微'));
  if (ziweiIdx2 >= 0) {
    const zp = chart.palaces[ziweiIdx2];
    const evil = [...zp.shaStars, ...zp.miscStars].filter((s) => SIX_SHA.includes(s));
    if (evil.length > 0) {
      notes.push({
        category: '诸星入门断',
        verdict: `紫微与${evil.join('/')}同宫——帝遇凶徒，虽获吉而无道`,
        quote: '帝遇凶徒，虽获吉而无道',
      });
    }
  }

  // ── ㉑ 杀落空亡（形性赋，B3118）──────────────────────────────
  const KONG = ['截空', '旬空', '天空'];
  for (const p of chart.palaces) {
    if (p.mainStars.includes('七杀')) {
      const kw = [...p.auxStars, ...p.miscStars].filter((s) => KONG.includes(s));
      if (kw.length > 0) {
        notes.push({
          category: '形性赋',
          verdict: `七杀与${kw.join('/')}同宫——杀落空亡竟无威力（煞威大减，庙旺亦须重看）`,
          quote: '杀落空亡竟无威力',
        });
      }
    }
  }

  // ── ㉒ 财源怕逢空亡（形性赋，B3118；败位半句口径两说不装）──────
  if (caibaiIdx >= 0) {
    const cp3 = chart.palaces[caibaiIdx];
    const kw2 = [...cp3.auxStars, ...cp3.miscStars].filter((s) => KONG.includes(s));
    if (kw2.length > 0) {
      notes.push({
        category: '形性赋',
        verdict: `财帛宫与${kw2.join('/')}同宫——财源却怕逢空亡（财运反复，三心二意面）`,
        quote: '命最嫌立于败位，财源却怕逢空亡',
      });
    }
  }

  // ── ㉓ 禄逢梁荫（禄存/化禄与天梁同宫，B3118）───────────────
  for (const p of chart.palaces) {
    if (!p.mainStars.includes('天梁')) continue;
    const hasLu = p.auxStars.includes('禄存') || (p.mainStars.some((s) => MAIN_LU.includes(s)) && p.sihua.includes('化禄'));
    if (hasLu) {
      notes.push({
        category: '形性赋',
        verdict: '天梁与禄同宫——禄逢梁荫，抱私财益与他人（乐善好施面）',
        quote: '禄逢梁荫，抱私财益与他人',
      });
    }
  }

  // ── ㉔㉕㉖ 星垣论星宫得地面（B3119）──────────────────────
  const starAtZhi = (star: string, zhi: string): boolean => {
    const idx = palaceByDizhi(chart, zhi);
    if (idx < 0) return false;
    const p = chart.palaces[idx];
    return [...p.mainStars, ...p.auxStars, ...p.shaStars].includes(star);
  };
  if (starAtZhi('文曲', '亥') || starAtZhi('破军', '亥')) {
    notes.push({
      category: '星垣论',
      verdict: '文曲/破军居亥——亥水属文曲破军之要地，文明清高之士（天河水得地面）',
      quote: '亥水属文曲破军之要地',
    });
  }
  if (starAtZhi('武曲', '申')) {
    notes.push({
      category: '星垣论',
      verdict: '武曲居申——武曲居申而好生（西方太白得地面）',
      quote: '武曲居申而好生',
    });
  }
  if (starAtZhi('擎羊', '酉')) {
    notes.push({
      category: '星垣论',
      verdict: '擎羊居酉——擎羊在酉而用杀（金旺用杀面，宜善化解）',
      quote: '擎羊在酉而用杀',
    });
  }

  // ── ㉗-㊴ 发微论宫星组合面（B3120）──────────────────────
  const palaceAll = (idx: number): string[] => {
    if (idx < 0) return [];
    const p = chart.palaces[idx];
    return [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars];
  };
  const hasSha6 = (idx: number): string[] => palaceAll(idx).filter((s) => SIX_SHA.includes(s));

  // ㉗ 身遇杀星
  if (hasSha6(shen).length > 0) {
    notes.push({
      category: '发微论',
      verdict: '身宫遇六煞——身遇殺星不但贫而且贱（组合不佳时）',
      quote: '身遇殺星不但贫而且贱',
    });
  }

  // ㉘ 左右会紫府：紫微或天府所在宫同宫或三合（diff 4|8）会左辅/右弼
  const zwfIdx = chart.palaces.findIndex((p) => p.mainStars.includes('紫微') || p.mainStars.includes('天府'));
  if (zwfIdx >= 0) {
    const ok = [0, 4, 8, 12].map((d) => mod(zwfIdx + d, 12)).some((i) => {
      const a = palaceAll(i);
      return a.includes('左辅') || a.includes('右弼');
    });
    if (ok) {
      notes.push({
        category: '发微论',
        verdict: '紫府会左右辅弼——极品之尊',
        quote: '左右会于紫府，极品之尊',
      });
    }
  }

  // ㉙ 科权陷凶乡：化科/化权所在宫与六煞同宫
  for (const p of chart.palaces) {
    if ((p.sihua.includes('化科') || p.sihua.includes('化权')) && hasSha6(p.index).length > 0) {
      notes.push({
        category: '发微论',
        verdict: '化科/化权与凶星同宫——科权陷于凶乡，功名蹭蹬',
        quote: '科权陷于凶乡，功名蹭蹬',
      });
      break;
    }
  }

  // ㉚ 紫微愧遇破军（同宫）
  for (const p of chart.palaces) {
    if (p.mainStars.includes('紫微') && p.mainStars.includes('破军')) {
      notes.push({
        category: '发微论',
        verdict: '紫微与破军同宫——奸谋频设，紫微愧遇破军',
        quote: '奸谋频设，紫微愧遇破军',
      });
    }
  }

  // ㉛ 红鸾逢贪狼（同宫）
  for (const p of chart.palaces) {
    if (p.mainStars.includes('贪狼') && palaceAll(p.index).includes('红鸾')) {
      notes.push({
        category: '发微论',
        verdict: '红鸾与贪狼同宫——红鸾差逢贪宿，淫奔大行（品行不端面）',
        quote: '红鸾差逢贪宿',
      });
    }
  }

  // ㉜-㊴ 宫位组合批（发微论后段）：[宫名, quote（古籍原文）, verdict, 谓词]
  const palaceNotes: Array<[string, string, string, (i: number) => boolean]> = [
    ['夫妻', '杀临三位，定然妻子不和', '七杀守夫妻——杀临三位，定然妻子不和',
      (i) => palaceAll(i).includes('七杀')],
    ['兄弟', '巨到二宫，必是兄弟无义', '巨门居兄弟——巨到二宫，必是兄弟无义',
      (i) => palaceAll(i).includes('巨门')],
    ['子女', '刑杀守子宫，子难奉老', '天刑/七杀守子女——刑杀守子宫，子难奉老',
      (i) => { const a = palaceAll(i); return a.includes('天刑') || a.includes('七杀'); }],
    ['疾厄', '羊陀守疾厄，眼目昏盲', '擎羊/陀罗守疾厄——羊陀守疾厄，眼目昏盲',
      (i) => { const a = palaceAll(i); return a.includes('擎羊') || a.includes('陀罗'); }],
    ['迁移', '火铃到迁移，长途寂寞', '火星/铃星到迁移——火铃到迁移，长途寂寞',
      (i) => { const a = palaceAll(i); return a.includes('火星') || a.includes('铃星'); }],
    ['官禄', '官禄遇紫府，富而且贵', '官禄宫遇紫微天府——官禄遇紫府，富而且贵',
      (i) => { const a = palaceAll(i); return a.includes('紫微') || a.includes('天府'); }],
    ['田宅', '田宅遇破军，先破后成', '破军守田宅——田宅遇破军，先破后成',
      (i) => palaceAll(i).includes('破军')],
    ['福德', '福德遇空劫，奔走无力', '地空/地劫守福德——福德遇空劫，奔走无力',
      (i) => { const a = palaceAll(i); return a.includes('地空') || a.includes('地劫'); }],
  ];
  for (const [pname, quote, verdict, test] of palaceNotes) {
    const idx = palaceByName(chart, pname);
    if (idx >= 0 && test(idx)) {
      notes.push({
        category: '发微论',
        verdict,
        quote,
      });
    }
  }

  // ── ㊵-㊻ 彀率命盘格面（B3121，第236篇）─────────────────────
  // ㊵ 紫微坐命同宫有辅弼
  const mingP = chart.palaces[ming];
  if (mingP && mingP.mainStars.includes('紫微') && (palaceAll(ming).includes('左辅') || palaceAll(ming).includes('右弼'))) {
    notes.push({
      category: '彀率',
      verdict: '紫微坐命同宫有辅弼——其贵必矣',
      quote: '紫微在命辅弼同垣，其贵必矣',
    });
  }

  // ㊶ 财印夹命（相邻两宫夹命：财=武曲/印=天相）
  if (mingP) {
    const jia = [mod(ming + 11, 12), mod(ming + 1, 12)].map((i) => palaceAll(i));
    const hasCai = jia.some((a) => a.includes('武曲'));
    const hasYin = jia.some((a) => a.includes('天相'));
    if (hasCai && hasYin) {
      notes.push({
        category: '彀率',
        verdict: '武曲天相前后夹命——财印夹命',
        quote: '财印夹命',
      });
    }
  }

  // ㊷ 太阴合文曲于妻宫
  const fuqiIdx2 = palaceByName(chart, '夫妻');
  if (fuqiIdx2 >= 0) {
    const fq = chart.palaces[fuqiIdx2];
    if (fq.mainStars.includes('太阴') && palaceAll(fuqiIdx2).includes('文曲')) {
      notes.push({
        category: '彀率',
        verdict: '太阴文曲同在夫妻宫——翰林清异',
        quote: '太阴合文曲于妻宫，翰林清异',
      });
    }
  }

  // ㊸ 禄合守田财（化禄/禄存合守田宅或财帛）
  for (const pname of ['田宅', '财帛']) {
    const idx = palaceByName(chart, pname);
    if (idx >= 0) {
      const a = palaceAll(idx);
      const hasLuCun = a.includes('禄存');
      const p = chart.palaces[idx];
      const hasHuaLu = p.sihua.includes('化禄');
      if (hasLuCun || hasHuaLu) {
        notes.push({
          category: '彀率',
          verdict: `化禄/禄存守${pname}——禄合守田财为烂谷堆金（谷物丰厚年年有余面）`,
          quote: '禄合守田财为烂谷堆金',
        });
      }
    }
  }

  // ㊹ 财荫居迁移（武曲或天梁在迁移，注解口径）
  const qianyiIdx2 = palaceByName(chart, '迁移');
  if (qianyiIdx2 >= 0) {
    const a = palaceAll(qianyiIdx2);
    if (a.includes('武曲') || a.includes('天梁')) {
      notes.push({
        category: '彀率',
        verdict: '武曲/天梁在迁移——财荫居迁移为高商豪客（商旅客多面）',
        quote: '财荫居迁移为高商豪客',
      });
    }
  }

  // ── ㊵-㊶ 太微赋节点（B3122）────────────────────────────
  // ㊵ 贪守空而财源不聚（贪狼+空亡曜同宫）
  for (const p of chart.palaces) {
    if (!p.mainStars.includes('贪狼')) continue;
    const kw = [...p.auxStars, ...p.miscStars].filter((s) => KONG.includes(s));
    if (kw.length > 0) {
      notes.push({
        category: '太微赋',
        verdict: `贪狼与${kw.join('/')}同宫——贪守空而财源不聚（财源不稳定面）`,
        quote: '贪守空而财源不聚',
      });
    }
  }

  // ㊶ 金星专司财库最怕空亡（武曲+空亡曜同宫）
  for (const p of chart.palaces) {
    if (!p.mainStars.includes('武曲')) continue;
    const kw = [...p.auxStars, ...p.miscStars].filter((s) => KONG.includes(s));
    if (kw.length > 0) {
      notes.push({
        category: '太微赋',
        verdict: `武曲与${kw.join('/')}同宫——金星专司财库最怕空亡（财库虚空面）`,
        quote: '金星专司财库，最怕空亡',
      });
    }
  }

  // ㊷ 马遇空亡终身奔走（天马+空亡曜同宫）
  for (const p of chart.palaces) {
    if (!p.auxStars.includes('天马')) continue;
    const kw = [...p.auxStars, ...p.miscStars].filter((s) => KONG.includes(s));
    if (kw.length > 0) {
      notes.push({
        category: '太微赋',
        verdict: `天马与${kw.join('/')}同宫——马遇空亡终身奔走（一生多走动出差面）`,
        quote: '马遇空亡，终身奔走',
      });
    }
  }

  // ㊸ 帝居动则列宿奔驰（紫微+天马同宫）
  for (const p of chart.palaces) {
    if (p.mainStars.includes('紫微') && p.auxStars.includes('天马')) {
      notes.push({
        category: '太微赋',
        verdict: '紫微与天马同宫——帝居动则列宿奔驰（动中有贵，奔波中掌权面）',
        quote: '帝居动则列宿奔驰',
      });
    }
  }

  // ── 廉贞同垣段（B3124，卷三廉贞节）──────────────────────────
  // ① 与擎羊陀同是非日有（廉贞+擎羊或陀罗同宫）
  for (const p of chart.palaces) {
    if (!p.mainStars.includes('廉贞')) continue;
    const tuo = p.shaStars.filter((s) => s === '擎羊' || s === '陀罗');
    if (tuo.length > 0) {
      notes.push({
        category: '廉贞节',
        verdict: `廉贞与${tuo.join('/')}同宫——是非日有（是非之事较多面）`,
        quote: '与擎羊陀同，是非日有',
      });
    }
  }

  // ② 破军火铃同狗倖狼心（廉贞+破军+火星或铃星同宫）
  for (const p of chart.palaces) {
    if (!p.mainStars.includes('廉贞') || !p.mainStars.includes('破军')) continue;
    const huoling = p.shaStars.filter((s) => s === '火星' || s === '铃星');
    if (huoling.length > 0) {
      notes.push({
        category: '廉贞节',
        verdict: `廉贞破军与${huoling.join('/')}同宫——狗倖狼心（为人不善面）`,
        quote: '破军火铃同，狗倖狼心',
      });
    }
  }

  // ③ 昌曲七杀立武功（廉贞+七杀同宫加昌曲任一）
  for (const p of chart.palaces) {
    if (!p.mainStars.includes('廉贞') || !p.mainStars.includes('七杀')) continue;
    const cq = [...p.auxStars, ...p.miscStars].filter((s) => s === '文昌' || s === '文曲');
    if (cq.length > 0) {
      notes.push({
        category: '廉贞节',
        verdict: `廉贞七杀与${cq.join('/')}同宫——昌曲七杀立武功（立武功面，注解=为他人工作/昌曲增聪）`,
        quote: '昌曲七杀立武功',
      });
    }
  }

  // ④ 巳亥陷宫弃祖孤单（廉贞或贪狼独守巳亥——语料自相矛盾，判从原文义）
  for (const p of chart.palaces) {
    if (p.dizhi !== '巳' && p.dizhi !== '亥') continue;
    if (p.mainStars.includes('廉贞') || p.mainStars.includes('贪狼')) {
      notes.push({
        category: '廉贞节',
        verdict: '廉贞/贪狼守巳亥陷宫——弃祖孤单，巧艺僧道军旅之流（独自发展面；安星律廉贪永不同宫，语料原文矛盾注记）',
        quote: '巳亥陷宫弃祖孤单，巧艺僧道军旅之流',
      });
    }
  }

  // ── 卷二十四主星+辅煞化曜入男命吉凶诀首段机判面（B3155，语证《全书》卷二 wikisource 诸星分论——
  //    每星吉凶诀取「守命可机判句」装静态注记；女命诀 sex-specific 以 chart.gender 区分；
  //    出家域句（空门礼梵王/空门享福/僧与道/空门度岁终/为尼计等）登记不装）──
  const isFemale = chart.gender === 'female';
  const mp = chart.palaces[ming];
  const mingAll = [...mp.mainStars, ...mp.auxStars];
  const SANSHA = ['擎羊', '陀罗', '火星', '铃星'];
  const shaIn = (p: { mainStars: string[]; auxStars: string[]; shaStars: string[]; miscStars: string[] }) =>
    [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars].filter(
      (s) => SANSHA.includes(s) || s === '地空' || s === '地劫',
    );

  // ㊹ 紫微：火铃羊陀环伺守命（欺人孤独更刑伤）
  if (mp.mainStars.includes('紫微') && shaIn(mp).length >= 2) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '紫微守命火铃羊陀来相会，七杀同宫多不贵，欺人孤独更刑伤（杀星环伺帝座失威面）',
      quote: '火铃羊陀来相会，七杀同宫多不贵',
    });
  }
  // ㊺ 紫微：女命守身宫三方吉拱
  if (isFemale && mp.mainStars.includes('紫微')) {
    notes.push({
      category: '卷二女命吉凶诀',
      verdict: '紫微女命守身宫天府尊星同到宫，更得吉星同主照金冠封赠福滔滔（女命帝座得拱面）',
      quote: '紫微女命守身宫，天府尊星同到宫',
    });
  }
  // ㊻ 天机：化忌落闲宫（天机居巳亥陷地+化忌同宫或生年化忌）
  const jiIdx = chart.palaces.findIndex((p) => p.mainStars.includes('天机'));
  if (
    jiIdx >= 0 &&
    ['巳', '亥'].includes(chart.palaces[jiIdx].dizhi) &&
    (chart.palaces[jiIdx].miscStars.includes('化忌') || chart.sihua.ji === '天机')
  ) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '天机化忌落闲宫，纵有财官亦不荣，退尽家财兼寿夭，飘蓬僧道住山中（机忌闲宫飘荡面）',
      quote: '天机化忌落闲宫，纵有财官亦不荣',
    });
  }
  // ㊼ 天机：女命吉星扶
  if (isFemale && mp.mainStars.includes('天机')) {
    const jiFt = [...mp.auxStars, ...mp.miscStars].filter((s) =>
      ['左辅', '右弼', '文昌', '文曲', '天魁', '天钺'].includes(s),
    );
    if (jiFt.length > 0) {
      notes.push({
        category: '卷二女命吉凶诀',
        verdict: '天机女命吉星扶，作事操持过丈夫，权禄宫中逢守照荣膺诰命贵无伦（女命机星得辅面）',
        quote: '天机女命吉星扶，作事操持过丈夫',
      });
    }
  }
  // ㊼b 天机：女命与太阴同宫（机阴寅申同度女命面）
  if (isFemale && mp.mainStars.includes('天机') && mp.mainStars.includes('太阴')) {
    notes.push({
      category: '卷二女命吉凶诀',
      verdict: '天机星与太阴同，女命逢之淫巧容，为娼为妾主淫风（机阴女命情感波折面）',
      quote: '天机星与太阴同，女命逢之淫巧容',
    });
  }
  // ㊽ 太阳：命里逢阳+权禄两逢
  if (mp.mainStars.includes('太阳')) {
    const qLu =
      mingAll.includes('禄存') ||
      chart.sihua.lu === '太阳' ||
      mp.miscStars.includes('化权') ||
      chart.sihua.quan === '太阳';
    if (qLu) {
      notes.push({
        category: '卷二男命吉凶诀',
        verdict: '命里逢阳福寿浓，更兼权禄两相逢，魁昌左右来相凑富贵双全比石崇（日星得权禄面）',
        quote: '命里逢阳福寿浓，更兼权禄两相逢',
      });
    }
  }
  // ㊽b 太阳：日月丑未命中逢（日月同宫仅丑未）
  if (mp.mainStars.includes('太阳') && mp.mainStars.includes('太阴')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '日月丑未命中逢，三方无化福难丰，更有吉星终不美若逢杀凑一生穷（日月同宫两面看面）',
      quote: '日月丑未命中逢，三方无化福难丰',
    });
  }
  // ㊾ 太阳：失陷居反背+化忌（太阳陷宫子丑亥+化忌）
  const yangIdx = chart.palaces.findIndex((p) => p.mainStars.includes('太阳'));
  if (
    yangIdx >= 0 &&
    ['子', '丑', '亥'].includes(chart.palaces[yangIdx].dizhi) &&
    (chart.palaces[yangIdx].miscStars.includes('化忌') || chart.sihua.ji === '太阳')
  ) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '失陷太阳居反背，化忌逢之多蹇昧，又遭横事破家财命强化禄也无益（日星失辉化忌面）',
      quote: '失陷太阳居反背，化忌逢之多蹇昧',
    });
  }
  // ㊿ 武曲：守命化权/禄存临
  if (mp.mainStars.includes('武曲') && (chart.sihua.quan === '武曲' || mingAll.includes('禄存'))) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '武曲守命化为权，吉曜来临福寿全，志气峥嵘多出众超凡入圣向人前（财星得权面）',
      quote: '武曲守命化为权，吉曜来临福寿全',
    });
  }
  // ㊿b 武曲：守命+耗杀冲破
  if (mp.mainStars.includes('武曲') && (mingAll.includes('大耗') || shaIn(mp).length >= 2)) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '武曲之星守命宫，若加耗杀来冲破，任是财多毕竟空（财星逢耗破空面）',
      quote: '若加耗杀来冲破，任是财多毕竟空',
    });
  }
  // ㊿c 天同：坐命性温良（守命总断）
  if (mp.mainStars.includes('天同')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '天同坐命性温良，福禄悠悠寿更长，若是福人居庙旺定教食禄誉传扬（福星守命总断面）',
      quote: '天同坐命性温良，福禄悠悠寿更长',
    });
  }
  // ㊿d 廉贞：守命志气强（守命总断）
  if (mp.mainStars.includes('廉贞')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '廉贞守命亦非常，赋性巍巍志气强，格故鼎新官大贵为官清显姓名香（囚星守命总断面）',
      quote: '廉贞守命亦非常，赋性巍巍志气强',
    });
  }
  // ㊿e 廉贞：坐命落闲宫+贪破羊火忌凶凑
  if (
    mp.mainStars.includes('廉贞') &&
    (mp.mainStars.includes('贪狼') || mp.mainStars.includes('破军') || shaIn(mp).length >= 2)
  ) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '廉贞坐命落闲宫，贪破羊火忌相逢，纵有财官也不美平生何以得从容（囚星凶凑面）',
      quote: '廉贞坐命落闲宫，贪破羊火忌相逢',
    });
  }
  // ㊿f 天府：守命+权禄+魁昌辅相会（附凤攀龙）
  if (mp.mainStars.includes('天府')) {
    const tfLu =
      (mingAll.includes('禄存') || chart.sihua.lu === '天府') &&
      [...mp.auxStars, ...mp.miscStars].some((s) => ['天魁', '文昌', '左辅', '右弼'].includes(s));
    if (tfLu) {
      notes.push({
        category: '卷二男命吉凶诀',
        verdict: '天府之星守命宫，加之权禄喜相逢，魁昌左右来相会附凤攀龙上九重（库星得辅面）',
        quote: '天府之星守命宫，加之权禄喜相逢',
      });
    }
  }
  // ㊿g 天府：火铃羊陀三方会（奸诈劳碌）
  {
    const tfIdx = chart.palaces.findIndex((p) => p.mainStars.includes('天府'));
    if (tfIdx >= 0) {
      const sf3 = [(tfIdx + 4) % 12, (tfIdx + 8) % 12, (tfIdx + 6) % 12].map((i) => chart.palaces[i]);
      if (sf3.some((p) => p.shaStars.some((s) => SANSHA.includes(s)))) {
        notes.push({
          category: '卷二男命吉凶诀',
          verdict: '天府火铃羊陀三方会，为人奸诈多劳碌，空劫同垣不为佳（库星逢煞环伺面）',
          quote: '火铃羊陀三方会，为人奸诈多劳碌',
        });
      }
    }
  }
  // ㊿h 太阴：身命逢之+酉戌亥得地
  if (mp.mainStars.includes('太阴') && ['酉', '戌', '亥'].includes(mp.dizhi)) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '太阴原是水之精，身命逢之福自生，酉戌亥垣为得地光辉扬显姓名亨（月星得地面）',
      quote: '太阴原是水之精，身命逢之福自生',
    });
  }
  // ㊿i 太阴：寅上机昌曲月逢（机阴+昌曲反主面）
  if (
    mp.mainStars.includes('太阴') &&
    mp.mainStars.includes('天机') &&
    (mingAll.includes('文昌') || mingAll.includes('文曲'))
  ) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '寅上机昌曲月逢，纵然吉拱不丰隆，男为仆从女为妓（机阴逢昌曲反主面）',
      quote: '寅上机昌曲月逢，纵然吉拱不丰隆',
    });
  }
  // ㊿j 太阴：女命月会同阳（机阴女命吉面）
  if (isFemale && mp.mainStars.includes('太阴') && mp.mainStars.includes('天机')) {
    notes.push({
      category: '卷二女命吉凶诀',
      verdict: '月会同阳在命宫，三方吉拱必盈丰，不见凶杀来冲会富贵双全保到终（女命机阴得拱面）',
      quote: '月会同阳在命宫，三方吉拱必盈丰',
    });
  }
  // ㊿k 贪狼：四墓宫中+火星拱会（火贪守垣格面）
  if (mp.mainStars.includes('贪狼') && ['辰', '戌', '丑', '未'].includes(mp.dizhi) && mp.shaStars.includes('火星')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '四墓宫中福气浓，提兵指日立边功，火星拱会诚为贵名震诸夷定有封（贪火守垣格面）',
      quote: '四墓宫中福气浓，提兵指日立边功',
    });
  }
  // ㊿l 巨门：子午二宫逢（庙地总断）
  if (mp.mainStars.includes('巨门') && ['子', '午'].includes(mp.dizhi)) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '巨门子午二宫逢，局中得遇以为荣，三合化吉科权禄官高极品衣紫袍（暗星庙地总断面）',
      quote: '巨门子午二宫逢，局中得遇以为荣',
    });
  }
  // ㊿m 天相：照守身命（守命总断）
  if (mp.mainStars.includes('天相')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '天相星辰贵等伦，照守身命喜无垠，为官必主居元宰三合相逢福不轻（印星守命总断面）',
      quote: '天相星辰贵等伦，照守身命喜无垠',
    });
  }
  // ㊿n 天梁：形神稳重+左右昌曲会
  if (
    mp.mainStars.includes('天梁') &&
    [...mp.auxStars, ...mp.miscStars].some((s) => ['左辅', '右弼', '文昌', '文曲'].includes(s))
  ) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '天梁之曜数中强，形神稳重性温良，左右昌曲来会合管教富贵列朝纲（荫星得辅面）',
      quote: '天梁之曜数中强，形神稳重性温良',
    });
  }
  // ㊿o 七杀：寅申子午宫（庙地英雄）
  if (mp.mainStars.includes('七杀') && ['寅', '申', '子', '午'].includes(mp.dizhi)) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '七杀寅申子午宫，四夷拱手服英雄，魁钺左右文昌会科禄名高食万锺（杀星庙地总断面）',
      quote: '七杀寅申子午宫，四夷拱手服英雄',
    });
  }
  // ㊿p 破军：不喜在身宫+廉贞火羊陀会
  {
    const pjIdx = chart.palaces.findIndex((p) => p.mainStars.includes('破军'));
    if (pjIdx >= 0 && pjIdx === shen) {
      const pjP = chart.palaces[pjIdx];
      const bad = [...pjP.mainStars, ...pjP.shaStars].filter(
        (s) => s === '廉贞' || s === '火星' || s === '擎羊' || s === '陀罗',
      );
      if (bad.length > 0) {
        notes.push({
          category: '卷二男命吉凶诀',
          verdict: '破军不喜在身宫，廉贞火羊陀会凶，不见伤残定寿夭（破军身宫凶凑面）',
          quote: '破军不喜在身宫，廉贞火羊陀会凶',
        });
      }
    }
  }
  // ㊿q 文昌：坐命旺宫临（科星总断；文昌属辅星安主星宫 auxStars）
  if (mingAll.includes('文昌')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '文昌坐命旺宫临，志大财高抵万金，文艺精华心壮大须教平步上青云（科星守命总断面）',
      quote: '文昌坐命旺宫临，志大财高抵万金',
    });
  }
  // ㊿r 文曲：守命相貌堂堂（守命总断；文曲属辅星安主星宫 auxStars）
  if (mingAll.includes('文曲')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '文曲守命最为良，相貌堂堂志气昂，士庶逢之应福厚丈夫得此受金章（科星守命总断面）',
      quote: '文曲守命最为良，相貌堂堂志气昂',
    });
  }
  // ㊿s 禄存：人生若遇禄存星（守命总断）
  if (mingAll.includes('禄存')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '人生若遇禄存星，性格刚强百事成，官员迁兮昌曲会滔滔衣禄显门庭（禄星守命总断面）',
      quote: '人生若遇禄存星，性格刚强百事成',
    });
  }
  // ㊿t 擎羊：上将逢之+贵人守照
  if (
    mp.shaStars.includes('擎羊') &&
    [...mp.auxStars, ...mp.miscStars].some((s) => ['天魁', '天钺', '左辅', '右弼'].includes(s))
  ) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '禄前一位安擎羊，上将逢之福禄加，更得贵人相守照兵权万里壮皇家（羊星得贵面）',
      quote: '禄前一位安擎羊，上将逢之福禄加',
    });
  }
  // ㊿u 陀罗：命内坐中存+人生四墓
  if (mp.shaStars.includes('陀罗') && ['辰', '戌', '丑', '未'].includes(mp.dizhi)) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '陀罗命内坐中存，更喜人生四墓中，再得紫微昌府合财禄丰盈远播名（陀星四墓守命面）',
      quote: '陀罗命内坐中存，更喜人生四墓中',
    });
  }
  // ㊿v 火铃二曜：居庙地+贪狼紫府天府相会
  {
    const hlIdx = chart.palaces.findIndex((p) => p.shaStars.includes('火星') || p.shaStars.includes('铃星'));
    if (hlIdx >= 0) {
      const hp = chart.palaces[hlIdx];
      const meet = hp.mainStars.includes('贪狼') || hp.mainStars.includes('紫微') || hp.mainStars.includes('天府');
      if (meet && ['寅', '午', '戌', '申', '子', '辰'].includes(hp.dizhi)) {
        notes.push({
          category: '卷二男命吉凶诀',
          verdict: '火铃二曜居庙地，贪狼紫府宜相会，为人性急有威权镇压乡邦终有贵（火铃庙地得会面）',
          quote: '火铃二曜居庙地，贪狼紫府宜相会',
        });
      }
    }
  }
  // ㊿w 化权：权星最喜吉星扶（生年化权守命；化曜标记在 palace.sihua）
  if (mp.sihua.includes('化权')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '权星最喜吉星扶，事业轩昂胆气粗，更值巨门兼武曜三边镇守掌兵符（权星守命面）',
      quote: '权星最喜吉星扶，事业轩昂胆气粗',
    });
  }
  // ㊿x 化科：科星文宿最为奇（生年化科守命；化曜标记在 palace.sihua）
  if (mp.sihua.includes('化科')) {
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '科星文宿最为奇，包藏锦绣美文章，一跃禹门龙变化管教声达誉朝堂（科星守命面）',
      quote: '科星文宿最为奇，包藏锦绣美文章',
    });
  }
  // ㊿y 化忌：诸星化忌不宜逢（吉星助救两面；化曜标记在 palace.sihua）
  if (mp.sihua.includes('化忌')) {
    const hasJi = [...mp.auxStars, ...mp.miscStars].some((s) =>
      ['左辅', '右弼', '天魁', '天钺', '文昌', '文曲', '化禄'].includes(s),
    );
    notes.push({
      category: '卷二男命吉凶诀',
      verdict: '诸星化忌不宜逢，更会凶星愈肆凶' + (hasJi ? '，幸得吉星来助救纵然富贵亦减分' : '，纵然富贵不丰隆') + '（忌星守命两面看面）',
      quote: '诸星化忌不宜逢，更会凶星愈肆凶',
    });
  }
  // 诚实登记不装（出家域/描述性/判据存疑）：
  // 「紫微守命最为良二杀逢之寿不长羊陀火铃来相会只好空门礼梵王」后半出家域；
  // 「火铃羊陀三方会空劫同垣不为佳只宜空门享福人」「六亲相背子难招只好空门为尼计」出家域；
  // 「此命只宜僧与道空门出入得从容」「天机梁月来相会只好空门度岁终」「若在空门享福隆」
  // 「空门僧道可兴隆」「七杀居命落闲宫若不伤肢必损骨空门僧道可兴隆」「只宜僧道度平生」出家域；
  // 「武曲女命将星一宿最刚强衣禄滔滔终有破不然寿夭或凶亡」（女命寿夭描述句 B2999 面已覆盖）；
  // 「文昌女命遇廉贞陷地擎羊火忌星若不为娼终寿夭」（娼夭描述句机判面弱）；
  // 「铃二星女命火铃二曜最难当女命逢之必刑伤须防目下入泉乡」（目疾凶夭描述句）；
  // 「擎羊入庙身雄形粗破相气高」（外貌描述句）；「擎羊火金北斗浮星化气为忌」（安星总述句）。

  return notes;
}
