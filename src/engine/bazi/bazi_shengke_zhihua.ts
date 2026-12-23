/**
 * B2313 三命通会·论生尅制化批一（sanming_tonghui.txt @373786 起，段尾 ~@396400）
 * 12 判：先干之益/次位之损/支神前气/支神后宫/一将当关/众凶克主/咸池坐日/桃花带煞/
 * 驿马无缰/马头带箭/纯阳地户/独虎天门/学堂驿马（共 13 判，引语 11 条——先干次位共用一条）。
 * 口径：透干=年月时三干；频次=全盘干+支藏干；驿马/咸池表同 bazi_engine shensha 口径本地复刻；
 * 空亡=kongwangOfIdx60 单源；长生=getTwelveChangsheng 单源；刑冲合域简化为冲+六合+三合。
 * 诚实不装：象成一家/器完根基/八法关键/夺胎换骨/气盈物盈/调峻格孤/用神一字（综合活法域）、
 * 贼地成家（岁运争合）、母子夫妻（体用活法）、梁材就斵（留合活法）、独掉岁君（离祖玄断）、
 * 疾病玄断（双眼无瞳/大肠有病/土行湿地/火值炎天）、马后加鞭（复合活法）、荣而易枯（运依赖）。
 */
import { ZHI_CANG_GAN, getTenGod, getTwelveChangsheng } from './bazi_engine.ts';
import { kongwangOfIdx60 } from './bazi_kongwang.ts';

export interface ShengKePillar { gan: string; zhi: string }
export interface ShengKeNote { key: string; verse: string; quote: string; verdict: string }

const YIMA: Record<string, string> = { 申: '寅', 子: '寅', 辰: '寅', 寅: '申', 午: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
const TAOHUA: Record<string, string> = { 申: '酉', 子: '酉', 辰: '酉', 寅: '卯', 午: '卯', 戌: '卯', 巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const LIUHE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
const ZHI_IDX: Record<string, number> = { 子: 0, 丑: 1, 寅: 2, 卯: 3, 辰: 4, 巳: 5, 午: 6, 未: 7, 申: 8, 酉: 9, 戌: 10, 亥: 11 };
const YANG_ZHI = ['子', '寅', '辰', '午', '申', '戌'];
const SANHE_GROUP: Record<string, string> = { 申: 'A', 子: 'A', 辰: 'A', 寅: 'B', 午: 'B', 戌: 'B', 巳: 'C', 酉: 'C', 丑: 'C', 亥: 'D', 卯: 'D', 未: 'D' };

export function assessShengKeZhihua(pillars: ShengKePillar[], dayGan: string): ShengKeNote[] {
  const out: ShengKeNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  if (!dayGan) return out;
  const push = (key: string, verse: string, quote: string, verdict: string) => out.push({ key, verse, quote, verdict });
  const stems = [pillars[0], pillars[1], pillars[3]].map((p) => p.gan).filter((g) => g && g !== dayGan);
  const tou = (names: string[]): string[] => stems.map((g) => getTenGod(dayGan, g)).filter((t) => t && names.includes(t));
  const zhis = pillars.map((p) => p.zhi).filter(Boolean);
  const cnt = (names: string[]): number => {
    let n = 0;
    for (const p of pillars) {
      if (p.gan && p.gan !== dayGan && names.includes(getTenGod(dayGan, p.gan))) n++;
      const cg = ZHI_CANG_GAN[p.zhi] || [];
      for (const g of cg) if (g !== dayGan && names.includes(getTenGod(dayGan, g))) n++;
    }
    return n;
  };
  const dayIdx = ZHI_IDX[pillars[2].zhi];
  const ganIdx = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'].indexOf(dayGan);
  const kw = typeof dayIdx === 'number' && ganIdx >= 0 && (ganIdx % 2) === (dayIdx % 2)
    ? kongwangOfIdx60(((6 * ganIdx - 5 * dayIdx) % 60 + 60) % 60) : (['', ''] as [string, string]);
  const yima = [...new Set([YIMA[pillars[0].zhi], YIMA[pillars[2].zhi]].filter(Boolean))] as string[];
  // R1/R2 先干之益·次位之损（「日主最喜先干日主应嫌次位」）
  const yinTou = tou(['正印', '偏印']);
  const jieTou = tou(['劫财']);
  if (yinTou.length >= 1) push('xianGanYi', '先干之益', '日主最喜先干日主应嫌次位', `先干之益：${yinTou[0]}透资身，能合财资我、长发我气`);
  if (jieTou.length >= 1) push('ciWeiSun', '次位之损', '日主最喜先干日主应嫌次位', '次位之损：劫财透，能劫妻财、合煞损我、拦路作刃');
  // R3/R4 支神前气·后宫（「支神前气支神后宫」）
  const yIdx = ZHI_IDX[pillars[0].zhi];
  if (typeof yIdx === 'number') {
    let fwd = 0, back = 0;
    for (const z of [pillars[1].zhi, pillars[2].zhi, pillars[3].zhi]) {
      if (!(z in ZHI_IDX)) continue;
      const off = (ZHI_IDX[z] - yIdx + 12) % 12;
      if (off >= 1 && off <= 4) fwd++;
      if (off >= 7 && off <= 11) back++;
    }
    if (fwd >= 2) push('zhiQian', '支神前气', '支神前气支神后宫', '支神前气：迎前之气多，为人精神磊落');
    if (back >= 2) push('zhiHou', '支神后宫', '支神前气支神后宫', '支神后宫：作事悔屯，进退多端');
  }
  // R5 一将当关（「一将当关羣邪自服」）：官杀透≥2 且食伤透有制
  const shaTou = tou(['正官', '七杀']);
  const shiTou = tou(['食神', '伤官']);
  if (shaTou.length >= 2 && shiTou.length >= 1) push('jiangDangGuan', '一将当关', '一将当关羣邪自服', `一将当关：${shaTou.filter((v, i, a) => a.indexOf(v) === i).join('/')}透而${shiTou[0]}制之，煞自服而权成`);
  // R6 众凶克主（「众凶尅主只力难胜」）：官杀频次≥4 且印比劫无透
  const biTou = tou(['比肩', '劫财']);
  if (cnt(['正官', '七杀']) >= 4 && yinTou.length === 0 && biTou.length === 0) push('zhongXiong', '众凶克主', '众凶尅主只力难胜', '众凶克主：煞重身轻，孤独无助无当关可救之神（警示）');
  // R7 咸池坐日（「日主坐咸池江湖花酒」）
  const xianchi = TAOHUA[pillars[0].zhi];
  if (pillars[2].zhi && pillars[2].zhi === xianchi) {
    const riCang = ZHI_CANG_GAN[pillars[2].zhi] || [];
    const richCaiGuan = riCang.some((g) => ['正财', '偏财', '正官', '七杀'].includes(getTenGod(dayGan, g)));
    push('xianchiRi', '咸池坐日', '日主坐咸池江湖花酒', richCaiGuan ? '日坐咸池而财官同宫：反得标格清奇富贵安享，大忌刑合' : '日主坐咸池：花酒江湖之象，大忌刑合只喜空亡');
  }
  // R8 桃花带煞（「桃花带煞娼优隶卒之徒」）：桃花在日/时支+冲合≥2
  const taoHits = [pillars[2].zhi, pillars[3].zhi].filter((z) => z && (z === TAOHUA[pillars[0].zhi] || z === TAOHUA[pillars[2].zhi]));
  const chongHeCnt = (() => { let n = 0; for (const a of zhis) for (const b of zhis) if (a !== b && (CHONG[a] === b || LIUHE[a] === b)) n++; return n / 2; })();
  if (taoHits.length >= 1 && chongHeCnt >= 2) push('taoDaiSha', '桃花带煞', '桃花带煞娼优隶卒之徒', '桃花带煞：日时桃花而刑合交加（频次口径冲合计数≥2），不受礼义廉耻之教（警示）');
  // R9 驿马无缰（「驿马无缰南北东西之客」）：马在柱且全柱无三合六合系于马
  const maIn = yima.filter((m) => zhis.includes(m));
  const maBonded = maIn.some((m) => zhis.some((z) => z !== m && (LIUHE[z] === m || (SANHE_GROUP[z] && SANHE_GROUP[z] === SANHE_GROUP[m]))));
  if (maIn.length >= 1 && !maBonded) push('maWuJiang', '驿马无缰', '驿马无缰南北东西之客', '驿马无缰：马无合，南北东西无所不至，飘零之象');
  // R10 马头带箭（「马头带箭生于秦而死于楚」）：马在日/时且被冲
  const maArrow = maIn.filter((m) => [pillars[2].zhi, pillars[3].zhi].includes(m) && zhis.some((z) => z !== m && CHONG[z] === m));
  if (maArrow.length >= 1 && maBonded) push('maDaiJian', '马头带箭', '马头带箭生于秦而死于楚', '马头带箭：日时驿马带冲而有三合六合解（带箭有缰），劳碌奔竞四方');
  else if (maArrow.length >= 1) push('maDaiJian', '马头带箭', '马头带箭生于秦而死于楚', '马头带箭：日时驿马被冲，断缰之象，主他乡丧亡之危（警示）');
  // R11 纯阳地户（「纯阳地户包阴兵权显赫」）：四支全阳且不落旬空
  if (zhis.length === 4 && zhis.every((z) => YANG_ZHI.includes(z)) && !kw.some((k) => k && zhis.includes(k))) push('chunYang', '纯阳地户', '纯阳地户包阴兵权显赫', '纯阳地户：六阳支全暗拱六阴，二象相济，四柱无空亡，兵权显赫之象');
  // R12 独虎天门（「独虎天门带木台阁清高」）：岁月寅+时天门（戌亥）+木局
  const muZhi = zhis.filter((z) => ['寅', '卯', '未'].includes(z));
  if (['寅'].includes(pillars[0].zhi) || ['寅'].includes(pillars[1].zhi)) {
    if (['戌', '亥'].includes(pillars[3].zhi) && muZhi.length >= 2) push('duHu', '独虎天门', '独虎天门带木台阁清高', '独虎天门：岁月得寅而时见天门，卯未合木风从于虎，台阁清高');
  }
  // R13 学堂逢驿马（「学堂逢驿马山斗文章」）：日坐长生+马在柱
  if (typeof dayIdx === 'number' && getTwelveChangsheng(dayGan, pillars[2].zhi) === '长生' && maIn.length >= 1) push('xueTang', '学堂逢驿马', '学堂逢驿马山斗文章', '学堂逢驿马：身坐长生位为学堂更得驿马交驰，文章挺出尘');
  // ===== B2315 批二（论生尅制化后半段）=====
  const fullNames = ['正财', '偏财', '正官', '七杀', '正印', '偏印', '食神', '伤官'];
  // R14 党合双争（「党合双争妻财两义」）：比劫党众（透≥2 或频次≥3）且有财透
  const biJieCnt = cnt(['比肩', '劫财']);
  const biJieTouN = tou(['比肩', '劫财']).length;
  if ((biJieTouN >= 2 || biJieCnt >= 3) && tou(['正财', '偏财']).length >= 1) push('dangHeShuangZheng', '党合双争', '党合双争妻财两义', '党合双争：比劫党众而财星透干，众里争财、妻财两义之象（党合双争妻财两义）');
  // R15 我生我克情能退（「我生我尅情能退他尅他生气自归」）：食伤与财俱透，气自放出
  if (tou(['食神', '伤官']).length >= 1 && tou(['正财', '偏财']).length >= 1) push('woShengWoKe', '我生我克情能退', '我生我尅情能退他尅他生气自归', '我生我克：食伤与财星俱透，我生我克情能自退散，气脉流通于外（我生我尅情能退他尅他生气自归）');
  // R16 生克来往合主扶持（「生尅来往合主扶持」）：六合多组且日主得生扶
  let hePairs = 0;
  for (let a = 0; a < zhis.length; a++) for (let b = a + 1; b < zhis.length; b++) if (LIUHE[zhis[a]] === zhis[b]) hePairs++;
  if (hePairs >= 2 && (tou(['正印', '偏印']).length >= 1 || tou(['比肩', '劫财']).length >= 1)) push('shengKeLaiWang', '生克来往合主扶持', '生尅来往合主扶持', '生克来往：柱中六合两组以上且日主得印比透扶，合主扶持、进退有据（生尅来往合主扶持）');
  // R17 善恶繁难时分众寡（「善恶繁难时分众寡」）：恶众攒凶 / 善众聚福（频次口径）
  const eCnt = cnt(['七杀', '伤官', '劫财']);
  const sCnt = cnt(['正官', '正财', '偏财', '食神']);
  if (eCnt >= 4 && sCnt <= 1) push('shanEZhongGua', '善恶繁难时分众寡', '善恶繁难时分众寡', '善恶分众寡（频次口径，印不入吉计）：凶神攒聚（七杀/伤官/劫财计 ' + eCnt + ' 而吉神仅 ' + sCnt + '），攒凶聚煞之象（善恶繁难时分众寡）');
  else if (sCnt >= 5 && eCnt <= 1) push('shanEZhongGua', '善恶繁难时分众寡', '善恶繁难时分众寡', '善恶分众寡（频次口径）：吉神荟萃（吉神计 ' + sCnt + ' 而凶神仅 ' + eCnt + '），吉聚福集之象（善恶繁难时分众寡）');
  // R18 善恶冲神克则入生则通（「善恶冲神尅则入生则通」）：恶神（七杀/劫财藏支）被冲
  const eZhi = ['七杀', '劫财'];
  const chongEvil = zhis.some((z1, a) => zhis.some((z2, b) => b > a && CHONG[z1] === z2 && (ZHI_CANG_GAN[z1] || []).some((g) => g !== dayGan && eZhi.includes(getTenGod(dayGan, g))) || b > a && CHONG[z1] === z2 && (ZHI_CANG_GAN[z2] || []).some((g) => g !== dayGan && eZhi.includes(getTenGod(dayGan, g)))));
  if (chongEvil) push('chongShenKeRu', '善恶冲神克则入生则通', '善恶冲神尅则入生则通', '善恶冲神：藏恶神（七杀/劫财）之支被冲，克则入而恶受制，凶中有通（善恶冲神尅则入生则通）');
  // R19 局神无取清冷（「局神无取闲来一清冷」）：财官印食伤全无，唯比劫闲神
  if (tou(fullNames).length === 0 && cnt(fullNames) <= 2) push('juShenQingLeng', '局神无取清冷', '局神无取闲来一清冷', '局神无取：干上财官印食俱无而支藏贵气无几（频次≤2 近清冷口径），一派闲神比劫，局神无取清冷之象（局神无取闲来一清冷）');
  // R20 空亡消息贵气落空（「空亡消息数端岂止十干缺处」）：正官/正财透干坐旬空之支
  const kwHit = [0, 1, 3].filter((idx) => pillars[idx].zhi && kw.includes(pillars[idx].zhi) && (getTenGod(dayGan, pillars[idx].gan) === '正官' || getTenGod(dayGan, pillars[idx].gan) === '正财'));
  if (kwHit.length >= 1) push('kongWangGuiQi', '空亡消息', '空亡消息数端岂止十干缺处', '空亡消息：正官/正财透干而其支落旬空，贵气落空、真假宜细审（空亡消息数端岂止十干缺处）');
  // R21 官贵抑扶两立称停（「官贵抑扶两立称停一路镃基」）：官杀与食伤两立
  if (cnt(['正官', '七杀']) >= 1 && cnt(['食神', '伤官']) >= 1) push('guanGuiChengTing', '官贵抑扶两立称停', '官贵抑扶两立称停一路镃基', '官贵抑扶：官杀与食伤两立（频次口径 ' + cnt(['正官', '七杀']) + ' 对 ' + cnt(['食神', '伤官']) + '），一扶一抑称停之局（官贵抑扶两立称停一路镃基）');
  // R22 煞见官隐 / 官显煞藏（「煞见官隠以托情官显煞藏而立义」）
  const bShaTou = tou(['七杀']).length, bGuanTou = tou(['正官']).length;
  if (bShaTou >= 1 && bGuanTou === 0 && cnt(['正官']) >= 1) push('shaJianGuanYin', '煞见官隐', '煞见官隠以托情官显煞藏而立义', '煞见官隐：七杀透干而正官仅藏支，外有权谋、内怀奇计之象（煞见官隠以托情官显煞藏而立义）');
  else if (bGuanTou >= 1 && bShaTou === 0 && cnt(['七杀']) >= 1) push('shaJianGuanYin', '煞见官隐', '煞见官隠以托情官显煞藏而立义', '官显煞藏：正官透干而七杀仅藏支，外则义和谨节、内则性恶无情之辨（煞见官隠以托情官显煞藏而立义）');
  // R23 物皆妙意身不能任（「物皆妙意身不能任」）：财官众多而帮扶无几（帮扶口径：印比劫频次）
  const bangCnt = cnt(['正印', '偏印', '比肩', '劫财']);
  const cgCnt = cnt(['正财', '偏财', '正官', '七杀']);
  if (cgCnt >= 4 && bangCnt <= 1) push('shenBuRen', '物皆妙意身不能任', '物皆妙意身不能任', '物皆妙意身不能任（帮扶口径）：财官计 ' + cgCnt + ' 而印比劫仅 ' + bangCnt + '，贵气虽重身弱难任（物皆妙意身不能任）');
  // ===== B2317 批三（论生尅制化后段 @381500+）=====
  const JIN_SHEN = ['乙丑', '己巳', '癸酉'];
  const LU_OF_GAN: Record<string, string> = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
  const TIAN_YI: Record<string, string[]> = { '甲': ['丑', '未'], '戊': ['丑', '未'], '庚': ['丑', '未'], '乙': ['子', '申'], '己': ['子', '申'], '丙': ['亥', '酉'], '丁': ['亥', '酉'], '壬': ['卯', '巳'], '癸': ['卯', '巳'], '辛': ['午', '寅'] };
  const WX_OF_GAN: Record<string, string> = { '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土', '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水' };
  const WX_OF_ZHI: Record<string, string> = { '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火', '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水' };
  // R24 金神得势至凶（「金神得势至凶空亡遇冲必发」前半）：日/时坐金神而无火制
  const jsHit = [pillars[2], pillars[3]].some((p) => JIN_SHEN.includes(p.gan + p.zhi));
  const huofire = pillars.reduce((n, p) => n + (p.gan && WX_OF_GAN[p.gan] === '火' ? 1 : 0) + (p.zhi && WX_OF_ZHI[p.zhi] === '火' ? 1 : 0), 0);
  if (jsHit && huofire === 0) push('jinShenDuoShi', '金神得势', '金神得势至凶空亡遇冲必发', '金神得势：日/时坐金神（乙丑/己巳/癸酉）而全局无火制（干支主气口径），得势至暴为凶特甚（金神得势至凶空亡遇冲必发）');
  // R25 空亡遇冲必发（同句后半）：旬空之支在柱且其冲神亦在柱
  const kwIn = zhis.filter((z) => kw.includes(z));
  if (kwIn.some((z) => CHONG[z] && zhis.includes(CHONG[z]))) push('kongWangYuChong', '空亡遇冲必发', '金神得势至凶空亡遇冲必发', '空亡遇冲必发：旬空之支在柱本为弃物，遇冲神必起发即有用（金神得势至凶空亡遇冲必发）');
  // R26 鬼中逢鬼无去就（「鬼中逢鬼无去就冲而遇冲欠倚凭」前半）：七杀频次≥3 且无印透
  if (cnt(['七杀']) >= 3 && tou(['正印', '偏印']).length === 0) push('guiZhongFengGui', '鬼中逢鬼', '鬼中逢鬼无去就冲而遇冲欠倚凭', '鬼中逢鬼：七杀频次≥3 而印绶不透，杀重无化无去就之象（鬼中逢鬼无去就冲而遇冲欠倚凭）');
  // R27 二激双冲总不祥（「并吞重尅皆成祸二激双冲总不祥」后半）：冲对≥2
  let chongPairs = 0;
  for (let a = 0; a < zhis.length; a++) for (let b = a + 1; b < zhis.length; b++) if (CHONG[zhis[a]] === zhis[b]) chongPairs++;
  if (chongPairs >= 2) push('shuangChongBuXiang', '二激双冲', '并吞重尅皆成祸二激双冲总不祥', '二激双冲：柱中冲对两组以上（计 ' + chongPairs + '），二激双冲总不祥（并吞重尅皆成祸二激双冲总不祥）');
  // R28 伤官窃本以待时（「一神闲停左右伤官窃本以待时」）：伤官频次≥2
  if (cnt(['伤官']) >= 2) push('shangGuanQieBen', '伤官窃本', '一神闲停左右伤官窃本以待时', '伤官窃本：伤官频次≥2（频次口径 ' + cnt(['伤官']) + '），左右窃日主之气以待时（一神闲停左右伤官窃本以待时）');
  // R29 伤尽官星用禄 / 禄破用官（「伤尽官星方知用禄冲破禄位始得用官」）
  if (tou(['伤官']).length >= 1 && cnt(['正官', '七杀']) === 0) {
    const luZhi = LU_OF_GAN[dayGan];
    if (zhis.includes(luZhi) && CHONG[luZhi] && zhis.includes(CHONG[luZhi])) push('shangJinYongLu', '伤尽用禄禄破用官', '伤尽官星方知用禄冲破禄位始得用官', '禄破用官：伤尽官星而禄位被冲，冲破禄位始得用官（伤尽官星方知用禄冲破禄位始得用官）');
    else if (zhis.includes(luZhi)) push('shangJinYongLu', '伤尽用禄禄破用官', '伤尽官星方知用禄冲破禄位始得用官', '伤尽用禄：伤官透而官杀全无，日主禄支在柱，伤尽官星方知用禄（伤尽官星方知用禄冲破禄位始得用官）');
  }
  // R30 五行偏倚难济物（「五行务要均停偏倚难能济物四柱全宜匹配」前半）：单行主气占比≥75%
  const wxc: Record<string, number> = {};
  for (const p of pillars) { if (p.gan) wxc[WX_OF_GAN[p.gan]] = (wxc[WX_OF_GAN[p.gan]] || 0) + 1; if (p.zhi) wxc[WX_OF_ZHI[p.zhi]] = (wxc[WX_OF_ZHI[p.zhi]] || 0) + 1; }
  const wxMax = Object.entries(wxc).sort((a, b) => b[1] - a[1])[0];
  if (wxMax && wxMax[1] / 8 >= 0.75) push('wuXingPianYi', '五行偏倚', '五行务要均停偏倚难能济物四柱全宜匹配', '五行偏倚（干支主气口径）：' + wxMax[0] + ' 行计 ' + wxMax[1] + '/8 占七成五以上，偏倚难能济物（五行务要均停偏倚难能济物四柱全宜匹配）');
  // R31 贵气交通切观分夺（「用象契合要防妬争贵气交通切观分夺」）：财官透而比劫亦透
  if (tou(['正财', '偏财', '正官', '七杀']).length >= 1 && tou(['比肩', '劫财']).length >= 1) push('guiQiFenDuo', '贵气分夺', '用象契合要防妬争贵气交通切观分夺', '贵气分夺：财官透干而比劫同透，贵气交通切防妬争分夺（用象契合要防妬争贵气交通切观分夺）');
  // R32 财官只倚日辰（「财官只倚日辰亡刼须参太嵗」前半）：财官透干而其根唯日支藏
  const cgTouGans = [pillars[0], pillars[1], pillars[3]].map((p) => p.gan).filter((g) => g && ['正财', '偏财', '正官', '七杀'].includes(getTenGod(dayGan, g)));
  if (cgTouGans.length >= 1) {
    const otherRooted = [pillars[0].zhi, pillars[1].zhi, pillars[3].zhi].some((z) => (ZHI_CANG_GAN[z] || []).some((g) => g !== dayGan && ['正财', '偏财', '正官', '七杀'].includes(getTenGod(dayGan, g))));
    if (!otherRooted) push('caiGuanYiRi', '财官倚日辰', '财官只倚日辰亡刼须参太嵗', '财官只倚日辰：财官透干而禄根唯日支所藏，独倚日辰、余柱无气（财官只倚日辰亡刼须参太嵗）');
  }
  // R33 登金步玉（「登金歩玉贵人头上带官星负笈挑簦学堂馆中逢驿马」前半）：贵人坐支+官星透
  const tyZhi = TIAN_YI[dayGan] || [];
  if ((tyZhi.includes(pillars[0].zhi) || tyZhi.includes(pillars[2].zhi)) && tou(['正官']).length >= 1) push('dengJinBuYu', '登金步玉', '登金歩玉贵人头上带官星负笈挑簦学堂馆中逢驿马', '登金步玉（天乙昼贵口径）：贵人坐年/日支而官星透干，官星坐贵、登金步玉之贵（登金歩玉贵人头上带官星负笈挑簦学堂馆中逢驿马）');
  // ===== B2319 批四：气象篇（醉醒子撰 @391694-405692）R34-R46 =====
  // R34 过于寒薄（「过于寒薄和暖处终难奋发过于燥烈水激处反有凶灾」前半）：水≥4 而全无火（干支主气口径）
  if ((wxc['水'] || 0) >= 4 && !(wxc['火'] > 0)) push('guoYuHanBao', '过于寒薄', '过于寒薄和暖处终难奋发过于燥烈水激处反有凶灾', '过于寒薄：水行主气四见而全无火暖，寒薄之局和暖处终难奋发（过于寒薄和暖处终难奋发过于燥烈水激处反有凶灾）');
  // R35 过于燥烈（同句后半）：火≥4 而全无水
  if ((wxc['火'] || 0) >= 4 && !(wxc['水'] > 0)) push('guoYuZaoLie', '过于燥烈', '过于寒薄和暖处终难奋发过于燥烈水激处反有凶灾', '过于燥烈：火行主气四见而全无水润，燥烈之局水激处反有凶灾（过于寒薄和暖处终难奋发过于燥烈水激处反有凶灾）');
  // R36 过于执实（「过于执实事难显豁过于清冷思有凄凉」前半）：用官无财或用印无杀（用一而不通）
  if (tou(['正官']).length >= 1 && cnt(['正财', '偏财']) === 0) push('guoYuZhiShi', '过于执实', '过于执实事难显豁过于清冷思有凄凉', '过于执实（用官无财口径）：官星独用而全无财资，用一而不通、事难显豁（过于执实事难显豁过于清冷思有凄凉）');
  else if (tou(['正印', '偏印']).length >= 1 && cnt(['七杀']) === 0) push('guoYuZhiShi', '过于执实', '过于执实事难显豁过于清冷思有凄凉', '过于执实（用印无杀口径）：印星独用而全无杀生，用一而不通、事难显豁（过于执实事难显豁过于清冷思有凄凉）');
  // R37 过于清冷（同句后半）：金水合计主气≥5 而全无火
  if (((wxc['金'] || 0) + (wxc['水'] || 0)) >= 5 && !(wxc['火'] > 0)) push('guoYuQingLeng', '过于清冷', '过于执实事难显豁过于清冷思有凄凉', '过于清冷：金水主气五见而全无火暖，清冷之局思有凄凉（过于执实事难显豁过于清冷思有凄凉）');
  // R38 过于有情志无远达（「过于有情志无远达」）：支六合两对以上而财官印比劫透干全无（外无所见）
  if (hePairs >= 2 && tou(['正财', '偏财', '正官', '七杀', '正印', '偏印', '比肩', '劫财']).length === 0) push('guoYuYouQing', '过于有情', '过于有情志无远达', '过于有情：支合两对以上而财官印比透干全无、外无所见，情多牵迷志无远达（过于有情志无远达）');
  // R39 过于用力（「过于用力成亦多难」）：财与食伤全盘俱无（须用力扶持）
  if (cnt(['正财', '偏财']) === 0 && cnt(['食神', '伤官']) === 0) push('guoYuYongLi', '过于用力', '过于用力成亦多难', '过于用力：财与食伤全盘俱无，必求转助扶持、其成必难（过于用力成亦多难）');
  // R40 过于贵人（「过于贵人逢灾自愈过于恶煞遇福难享」前半）：天乙贵人坐支两见且财官有气无冲
  const tyCnt = zhis.filter((z) => tyZhi.includes(z)).length;
  const hasChongDui = zhis.some((z) => CHONG[z] && zhis.includes(CHONG[z]));
  if (tyCnt >= 2 && cnt(['正财', '偏财', '正官', '七杀']) >= 1 && !hasChongDui) push('guoYuGuiRen', '过于贵人', '过于贵人逢灾自愈过于恶煞遇福难享', '过于贵人：天乙贵人坐支两见且财官不逢刑破，虽居颠沛逢灾自愈（过于贵人逢灾自愈过于恶煞遇福难享）');
  // R41 一将当关（「一将当关羣邪自服」）：食神透干制众杀而印不透
  if (tou(['食神']).length >= 1 && cnt(['七杀']) >= 2 && tou(['正印', '偏印']).length === 0) push('yiJiangDangGuan', '一将当关', '一将当关羣邪自服', '一将当关：食神透干专制众杀，制煞为权羣邪自服（一将当关羣邪自服）');
  // R42 众凶尅主（「众凶尅主只力难胜」）：杀≥3 而食伤全无
  if (cnt(['七杀']) >= 3 && cnt(['食神', '伤官']) === 0) push('zhongXiongKeZhu', '众凶尅主', '众凶尅主只力难胜', '众凶尅主：七杀三见以上而食伤全无、只力难胜（众凶尅主只力难胜）');
  // R43 梁材就斵木多金缺（「梁材就斵木多金缺用难成」）：木≥4 而全无金
  if ((wxc['木'] || 0) >= 4 && !(wxc['金'] > 0)) push('muDuoJinQue', '木多金缺', '梁材就斵木多金缺用难成', '木多金缺：木行主气四见而全无金斵，梁材就斵而用难成（梁材就斵木多金缺用难成）');
  // R44 吉神相我（「吉神相我功求相吉之神」）：官印相生俱透
  if (tou(['正官']).length >= 1 && tou(['正印', '偏印']).length >= 1) push('jiShenXiangWo', '吉神相我', '吉神相我功求相吉之神', '吉神相我：官印相生俱透，功求相吉之神以成其福（吉神相我功求相吉之神）');
  // R45 凶物伤身（「凶物伤身解用伤凶之物」）：杀攻身而柱中有食制
  if (cnt(['七杀']) >= 2 && cnt(['食神']) >= 1) push('xiongWuShangShen', '凶物伤身', '凶物伤身解用伤凶之物', '凶物伤身：凶神尅身而柱中有食神解用，制伤之神彼自不暇及我（凶物伤身解用伤凶之物）');
  // ===== B3058 批五：气象篇余句 R47-R50（@402312 段「五行絶处」起四强机判句）=====
  // R47 五行绝处禄马扶身（「五行絶处禄马扶身四柱竒中比肩分福」）：日主五行绝位之支而藏印/财/官为我所用——凶处有福神相扶；比肩劫财透干=争官劫财分福无全美（注：木絶于申，申有壬水为印庚戊为财官）
  for (const z of zhis) {
    if (!(z in ZHI_IDX)) continue;
    if (getTwelveChangsheng(dayGan, z) !== '绝') continue;
    const you = (ZHI_CANG_GAN[z] || []).map((g) => getTenGod(dayGan, g)).filter((t) => t && ['正印', '偏印', '正财', '偏财', '正官', '七杀'].includes(t));
    if (you.length === 0) continue;
    push('jueChuLuMa', '五行绝处禄马扶身', '五行絶处禄马扶身四柱竒中比肩分福', biTou.length >= 1
      ? '五行绝处而绝位支藏禄马有用之物，惜比劫透干争官劫财——奇中比肩分福，无全美（五行絶处禄马扶身四柱竒中比肩分福）'
      : '五行绝处而绝位支藏印/财/官为我所用，凶处福神相扶必能扶身进福（五行絶处禄马扶身四柱竒中比肩分福）');
    break;
  }
  // R48 子多母病/母多子病（「子多母病如佃甫田母多子病如临深渊」）：子=食伤泄母=印；食伤众而印弱=子多母病（子能令母虚）；印众而食伤孤=母多子病（母氏众多阴聚妬生）
  const yinCnt = cnt(['正印', '偏印']);
  const shiShangCnt = cnt(['食神', '伤官']);
  if (shiShangCnt >= 3 && yinCnt >= 1 && shiShangCnt > yinCnt) push('ziDuoMuBing', '子多母病', '子多母病如佃甫田母多子病如临深渊', '子多母病：食伤众泄印气，子能令母虚，母病则子难抚育（子多母病如佃甫田母多子病如临深渊）');
  else if (yinCnt >= 3 && shiShangCnt <= 1 && yinCnt > shiShangCnt) push('muDuoZiBing', '母多子病', '子多母病如佃甫田母多子病如临深渊', '母多子病：印众姑息太过，母失所爱子何所倚（子多母病如佃甫田母多子病如临深渊）');
  // R49 飞龙离天三态（「飞龙离天随云入渊潜龙在渊随云上天」）：龙=辰天=亥云=壬。年亥月辰而岁月干头有壬=龙在天；龙在天而日时水旺=随云入渊；年亥时辰（无年月壬）=潜龙在渊（壬骑龙背格注记侧，bazi_patterns 格局侧已有）
  const nmNianYue = pillars[0].gan === '壬' || pillars[1].gan === '壬';
  if (pillars[0].zhi === '亥' && pillars[1].zhi === '辰' && nmNianYue) {
    const riShuiWang = ['壬', '癸'].includes(pillars[2].gan) || ['壬', '癸'].includes(pillars[3].gan) || pillars[2].zhi === '亥' || pillars[2].zhi === '子' || pillars[3].zhi === '亥' || pillars[3].zhi === '子';
    if (riShuiWang) push('suiYunRuYuan', '龙随云入渊', '飞龙离天随云入渊潜龙在渊随云上天', '飞龙离天随云入渊：龙云相得而日时水旺，龙随云入渊，文章盖世有塞有通（飞龙离天随云入渊潜龙在渊随云上天）');
    else push('feiLongLiTian', '飞龙离天', '飞龙离天随云入渊潜龙在渊随云上天', '飞龙离天：年见亥月建辰岁月干头有壬，龙得其云即飞（飞龙离天随云入渊潜龙在渊随云上天）');
  } else if (pillars[0].zhi === '亥' && pillars[3].zhi === '辰' && !nmNianYue) {
    push('qianLongZaiYuan', '潜龙在渊', '飞龙离天随云入渊潜龙在渊随云上天', '潜龙在渊：年见亥时见辰而日月防水，龙下潜于渊；干支刑冲破龙则不安（飞龙离天随云入渊潜龙在渊随云上天）');
  }
  // R50 大林龙出/长流龙归大海（「大林龙出值天河四库土全居九五/长流龙复归大海五湖水聚掌羣黎」）：大林龙=戊辰而柱纳音天河水（丙午/丁未）；长流龙=壬辰支得亥纳音大海水（壬戌/癸亥）（注：明太祖戊辰壬戌丁丑丁未/王阳明壬辰辛亥癸亥癸亥）
  for (const p of pillars) {
    if (!p.gan || !p.zhi) continue;
    const gz = p.gan + p.zhi;
    if (gz === '戊辰' && pillars.some((q) => q.gan && q.zhi && ['丙午', '丁未'].includes(q.gan + q.zhi))) push('daLinLong', '大林龙出', '大林龙出值天河四库土全居九五', '大林龙出：戊辰大林龙而柱纳音天河水，龙飞在天更全四库居九五之贵（大林龙出值天河四库土全居九五）');
    if (gz === '壬辰' && zhis.includes('亥') && pillars.some((q) => q.gan && q.zhi && ['壬戌', '癸亥'].includes(q.gan + q.zhi))) push('changLiuLong', '长流龙归大海', '长流龙复归大海五湖水聚掌羣黎', '长流龙归大海：壬辰龙值长流支得亥纳音大海水，五湖水聚掌群黎（长流龙复归大海五湖水聚掌羣黎）');
  }
  // ===== B3059 批六：憎爱赋句群（@410795-412230，全段无注、干支结构直判）R51-R56 =====
  // R51 日时居鬼库（「日时居鬼库之中忧多乐少」）：日支/时支藏干全是克我（官杀）且该支为克我五行之墓库（丑=金库未=木库辰=水库戌=火库——日主木见丑/未、火见辰/戌、土见辰?（土墓辰?避复用）简化：支藏官杀而支为他五行库）
  const KE_WO = { 木: '金', 金: '木', 水: '土', 火: '水', 土: '火' } as Record<string, string>;
  const KU_ZHI: Record<string, string[]> = { 金: ['丑'], 木: ['未'], 水: ['辰'], 火: ['戌'], 土: ['辰', '戌'] };
  const dayWx59 = WX_OF_GAN[dayGan] || '';
  const keWoWx = KE_WO[dayWx59] || '';
  for (const pi of [2, 3]) {
    const p = pillars[pi];
    if (!p?.zhi || !(p.zhi in ZHI_IDX)) continue;
    const cg = ZHI_CANG_GAN[p.zhi] || [];
    const hasSha = cg.some((g) => g !== dayGan && ['正官', '七杀'].includes(getTenGod(dayGan, g)));
    const isKu = (KU_ZHI[keWoWx] || []).includes(p.zhi);
    if (hasSha && isKu) { push('riShiGuiKu', '日时居鬼库', '日时居鬼库之中忧多乐少', '日时居鬼库：' + (pi === 2 ? '日' : '时') + '支坐官杀之库（' + p.zhi + '），鬼库之中忧多乐少（日时居鬼库之中忧多乐少）'); break; }
  }
  // R52 时干带禄朝元（「时干带禄朝元定主安然获福」）：时干与日干同（禄朝元=本气归时）
  if (pillars[3]?.gan === dayGan) push('shiGanDaiLu', '时干带禄朝元', '时干带禄朝元定主安然获福', '时干带禄朝元：时干与本干同气归元，安然获福（时干带禄朝元定主安然获福）');
  // R53 月衰时旺（「月衰时旺早岁丰肥」）：月支对日主为衰/病/死/绝而时柱印比帮扶
  const yueStage = getTwelveChangsheng(dayGan, pillars[1]?.zhi || '');
  if (yueStage === '衰') {
    const shiBypass = [pillars[3]?.gan, ...(ZHI_CANG_GAN[pillars[3]?.zhi] || [])].some((g) => g && g !== dayGan && ['比肩', '劫财', '正印', '偏印'].includes(getTenGod(dayGan, g)));
    if (shiBypass) push('yueShuaiShiWang', '月衰时旺', '月衰时旺早岁丰肥', '月衰时旺：月令' + yueStage + '而时柱印比帮扶，早岁丰肥（月衰时旺早岁丰肥）');
  }
  // R54 性情句群（「心高者魁罡为祸性顺者六合为祥/谋畧多因于壬癸威猛必本于丙丁/甲乙顺而仁慈大量庚辛亏而果断无刚」）：魁罡日=祸（辰戌齐）/日干五行党众=性情定性注记
  const dayGZ59 = dayGan + pillars[2]?.zhi;
  if (['庚辰', '庚戌', '壬辰', '戊戌'].includes(dayGZ59)) push('kuiGangWeiHuo', '魁罡为祸（性情）', '心高者魁罡为祸性顺者六合为祥', '魁罡为祸（性情侧）：日坐魁罡心高机巧，得辰戌冲战为祸机（心高者魁罡为祸性顺者六合为祥）');
  const liuHePairs59 = zhis.filter((z, i) => zhis.findIndex((q) => LIUHE[q] === z) < i).length;
  if (liuHePairs59 >= 2) push('liuHeWeiXiang', '性顺六合（性情）', '心高者魁罡为祸性顺者六合为祥', '性顺者六合为祥：支多六合性情柔顺（心高者魁罡为祸性顺者六合为祥）');
  if (['壬', '癸'].includes(dayGan) && (wxc['水'] || 0) >= 4) push('renGuiMouLue', '壬癸谋略（性情）', '谋畧多因于壬癸威猛必本于丙丁', '谋略多因于壬癸：日干壬癸水党众，机巧谋略之性（谋畧多因于壬癸威猛必本于丙丁）');
  else if (['丙', '丁'].includes(dayGan) && (wxc['火'] || 0) >= 4) push('bingDingWeiMeng', '丙丁威猛（性情）', '谋畧多因于壬癸威猛必本于丙丁', '威猛必本于丙丁：日干丙丁火党众，威猛之性（谋畧多因于壬癸威猛必本于丙丁）');
  else if (['甲', '乙'].includes(dayGan) && (wxc['木'] || 0) >= 4) push('jiaYiRenCi', '甲乙仁慈（性情）', '甲乙顺而仁慈大量庚辛亏而果断无刚', '甲乙顺而仁慈大量：日干甲乙木党众，仁慈之性（甲乙顺而仁慈大量庚辛亏而果断无刚）');
  // R55 穷途逢劫犯自刑（「穷途逢刼危疑必犯自刑」）：劫财透干而支自刑两见（辰辰午午酉酉亥亥）
  const ZIXING59 = ['辰', '午', '酉', '亥'];
  if (biTou.length >= 1) {
    for (const zx of ZIXING59) {
      if (zhis.filter((z) => z === zx).length >= 2) { push('qiongTuFengJie', '穷途逢劫犯自刑', '穷途逢刼危疑必犯自刑', '穷途逢劫：劫财透干而' + zx + '支自刑两见，危疑必犯自刑（穷途逢刼危疑必犯自刑）'); break; }
    }
  }
  // R56 生时旺气朝元（「生时旺气朝元必有晚福」）：年月柱藏干全无印比而时柱印比归聚（干1+支藏1 合计≥2）
  {
    const support59 = ['比肩', '劫财', '正印', '偏印'];
    const nySupport = [pillars[0], pillars[1]].some((p) => [p.gan, ...(ZHI_CANG_GAN[p.zhi] || [])].some((g) => g && g !== dayGan && support59.includes(getTenGod(dayGan, g))));
    const shiStrong59 = [pillars[3]?.gan, ...(ZHI_CANG_GAN[pillars[3]?.zhi] || [])].filter((g) => g && g !== dayGan && support59.includes(getTenGod(dayGan, g))).length >= 2;
    if (!nySupport && shiStrong59) push('shengShiWangQi', '生时旺气朝元', '生时旺气朝元必有晚福', '生时旺气朝元：年月无印比而时柱印比归聚，晚福有归（生时旺气朝元必有晚福）');
  }
  // R46 五行归聚成福/失垣流荡（「五行各得其所者归聚成福一局皆失其垣者流荡无依」，简化口径：干支主气五行齐缺）
  const missRows = ['金', '木', '水', '火', '土'].filter((x) => !(wxc[x] > 0)).length;
  if (missRows >= 2) push('shiYuanLiuDang', '一局失垣', '五行各得其所者归聚成福一局皆失其垣者流荡无依', '一局失垣（简化口径：干支主气五行缺二）：日主用神着落难凭，流荡无依（五行各得其所者归聚成福一局皆失其垣者流荡无依）');
  else if (missRows === 0) push('shiYuanLiuDang', '一局失垣', '五行各得其所者归聚成福一局皆失其垣者流荡无依', '五行归聚：五行主气俱全各得其所，归聚成福（五行各得其所者归聚成福一局皆失其垣者流荡无依）');
  return out;
}
