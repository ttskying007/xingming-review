/**
 * 禄命法（luming）
 *
 * 造命法：日课四柱视为人造八字，财官印食格局、扶山补龙相主。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { TIAN_GAN } from './types';
import { createBaseCandidate, getDayPillar, getHourPillar, GAN_WUXING, ZHI_WUXING, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2 } from './utils';
import { recommendHoursForEvent } from './event_hours';

export const lumingMethod: DateSelectionMethod = {
  id: 'luming',
  name: '禄命法',
  description: '造命法：日课四柱视为人造八字，财官印食格局，扶山补龙相主',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // 日干为日主，看其旺衰
    // B3955: 日主五行缺表 => 空串（旧写法按土判「得月令比助 +10」与财官）
    const dayWuxing = GAN_WUXING[dayPillar.stem] ?? '';

    // 月令对日主的生克——节气月五行按 B606 月建约定对齐（公历1月=丑月土、
    // 2月=寅月木…12月=子月水；与 huangdao/jianchu MONTH_JIAN 同约定）。
    // B659 修复：原表按自然季节硬映射（1→木…12→土），8/12 位错位（真 bug 26）。
    const monthWuxing: Record<number, string> = {
      1: '土', 2: '木', 3: '木', 4: '土', 5: '火', 6: '火',
      7: '土', 8: '金', 9: '金', 10: '土', 11: '水', 12: '水',
    };
    /**
     * B3866：**月份越界不许兜底成「土」**（B3863–B3865 同类）。
     * 原来 `monthWuxing[month] ?? '土'`：月份给 0/13/NaN 时月令恒为「土」，
     * 若日主也是土 ⇒ 判「得月令比助」**+10**（越界输入反而加分）。
     * 现在越界取空串：后面所有 `monthQi === …` 判定自然全部不成立（不加不减），也不影响合法月份。
     */
    const monthQiRaw = monthWuxing[month];
    const monthQi = monthQiRaw ?? '';
    const monthQiValid = !!monthQiRaw;

    if (monthQiValid && monthQi === dayWuxing) { score += 10; auspicious.push(`日主${dayPillar.stem}得月令比助`); }
    else if (monthQiValid && (
      (monthQi === '木' && dayWuxing === '火') || (monthQi === '火' && dayWuxing === '土') ||
      (monthQi === '土' && dayWuxing === '金') || (monthQi === '金' && dayWuxing === '水') ||
      (monthQi === '水' && dayWuxing === '木')
    )) { score += 15; auspicious.push(`日主得月令相生`); }

    // 财星（日所克者为财）
    // B3866：这两张表是**全函数**（五行 5 个全覆盖）⇒ 不需要兜底；去掉 `??` 也让棘轮不再把它算成风险点
    const caiWuxing: Record<string, string> = { '木': '土', '火': '金', '土': '水', '金': '木', '水': '火' };
    const cai = caiWuxing[dayWuxing];
    if (cai && monthQi === cai) { score += 8; auspicious.push(`月令为财星`); }

    // 官星（克日者为官）
    const guanWuxing: Record<string, string> = { '木': '金', '火': '水', '土': '木', '金': '火', '水': '土' };
    const guan = guanWuxing[dayWuxing];
    if (guan && monthQi === guan) { score += 8; auspicious.push(`月令为官星`); }

    // 天德/月德
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('天德日'); }
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('月德日'); }

    // ── 相主法（《选择宗镜·论相主》，辑存 docs/gj/extracts/zaoming_zongjing_xuanze_zongjing_xieli.txt）──
    // 「相主者何以四柱八字辅相主人之命也。从来皆论生年不论生日」——以年干为主，日课干支相之。
    // 「修造以宅长一人之命为主；〔葬〕以亡命为主，祭主止忌冲压」——安葬时 ownerBazi 即亡命。
    const ownerStem = ctx.ownerBazi.year.stem;
    const ownerBranch = ctx.ownerBazi.year.branch;
    // 五合表：甲己、乙庚、丙辛、丁壬、戊癸
    const GAN_HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
    // 官/财/印/煞：以命干（年干）为我，日课干为我之官（克我）/财（我克）/印（生我）/七煞（克我同性）
    const keWo: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };   // 克我者=官煞
    const woKe: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };   // 我克者=财
    const shengWo: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' }; // 生我者=印
    /**
     * B3866：**两侧各自兜底成「土」再比相等 ⇒ 缺数据被判「同五行」**（比肩 +10 / 劫财 −6 都会误判）。
     * 先判解析成功；任一缺失 ⇒ `wxResolved=false`，所有依赖"同五行/生克"的分支整体跳过。
     */
    const ownerWxRaw = GAN_WUXING[ownerStem];
    const dayWxRaw = GAN_WUXING[dayPillar.stem];
    // B3955: 既然 `wxResolved` 已守住全部同五行/生克分支，这里的兜底也改空串（B3949 同口径）
    const ownerWx = ownerWxRaw ?? '';
    const dayWx = dayWxRaw ?? '';
    const wxResolved = !!ownerWxRaw && !!dayWxRaw;
    const yinYangSame = TIAN_GAN.indexOf(ownerStem) % 2 === TIAN_GAN.indexOf(dayPillar.stem) % 2;

    if (GAN_HE[ownerStem] === dayPillar.stem) {
      if (keWo[ownerWx] === dayWx) {
        // 合官格：日课干五合命干且为命之官——贵格（杨筠松为乙亥俞侍御修宅用庚辰日：乙庚合官）
        score += 14; auspicious.push(`合官格：日干${dayPillar.stem}五合命干${ownerStem}且为命官（《选择宗镜·论相主》）`);
      } else if (woKe[ownerWx] === dayWx) {
        // 合财格：五合且为命之财——富格（曾文辿为壬命取四丁未：丁壬合财）
        score += 12; auspicious.push(`合财格：日干${dayPillar.stem}五合命干${ownerStem}且为命财（《选择宗镜·论相主》）`);
      } else {
        score += 6; auspicious.push(`日干${dayPillar.stem}与命干${ownerStem}五合相合`);
      }
    }
    // 比肩格：「比肩上吉，如己命见三己四己是也；劫财凶如己命多见戊字」
    if (dayPillar.stem === ownerStem) {
      score += 10; auspicious.push(`比肩格：日干${dayPillar.stem}与命干比和（《选择宗镜·论相主》）`);
    }
    // B2552：移除原「劫财（非合财）轻减」恒空死分支——外层已保证 woKe[ownerWx]===dayWx，
    // 内层 if (woKe[ownerWx] !== dayWx) 恒 false、score-=0 无行为；且「命克日」语义是财非劫，
    // 真正的劫财判定在下方「劫财凶」（同五行异性且非五合）。删除后行为零变化。
    // 劫财凶：日干与命干同五行异性且非五合（己命多见戊）
    if (wxResolved && dayWx === ownerWx && !yinYangSame && GAN_HE[ownerStem] !== dayPillar.stem && TIAN_GAN.indexOf(ownerStem) % 2 !== TIAN_GAN.indexOf(dayPillar.stem) % 2) {
      score -= 6; inauspicious.push(`劫财：日干${dayPillar.stem}与命干${ownerStem}同五行异性（《选择宗镜·论相主》）`);
    }
    // 印绶格：日干生命干（「一印绶格宜正印忌枭印」）
    if (shengWo[ownerWx] === dayWx) {
      const zhengYin = TIAN_GAN.indexOf(ownerStem) % 2 !== TIAN_GAN.indexOf(dayPillar.stem) % 2; // 异性为正印
      if (zhengYin) { score += 8; auspicious.push(`正印格：日干${dayPillar.stem}正生命干${ownerStem}`); }
      else { score += 3; auspicious.push(`枭印生日干${dayPillar.stem}（一二不忌，多见则忌）`); }
    }
    // 七煞克命：「七煞大能克命忌用」（乙卯命用辛年月大凶）
    if (keWo[ownerWx] === dayWx && yinYangSame && GAN_HE[ownerStem] !== dayPillar.stem) {
      score -= 18; inauspicious.push(`七煞克命：日干${dayPillar.stem}为命干${ownerStem}之七煞（《选择宗镜·论相主》）`);
    }
    // 禄到命：「命禄与命贵人」——年干禄支与日支同（乙禄到卯、庚禄居申）
    const GAN_LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
    if (GAN_LU[ownerStem] === dayPillar.branch) {
      score += 10; auspicious.push(`命聚禄格：日支${dayPillar.branch}为命干${ownerStem}之禄（《选择宗镜·论相主》）`);
    }
    // 冲克命凶：日支冲年支（「又一戊午年生人于丙子造〔葬〕是非不停皆冲生年也，故知生年为重」）
    const ZHI_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
    if (ZHI_CHONG[ownerBranch] === dayPillar.branch) {
      score -= 15; inauspicious.push(`冲命：日支${dayPillar.branch}冲命支${ownerBranch}（《选择宗镜·论相主》）`);
    }
    // 四长生格：年干长生在日支（壬生申、丙戊生寅）——「如壬生人用四申、丙生人用四寅」
    const GAN_CHANGSHENG: Record<string, string> = { 甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申', 乙: '午', 丁: '酉', 己: '酉', 辛: '子', 癸: '卯' };
    if (GAN_CHANGSHENG[ownerStem] === dayPillar.branch && GAN_LU[ownerStem] !== dayPillar.branch) {
      score += 8; auspicious.push(`四长生格：日支${dayPillar.branch}为命干${ownerStem}长生（《选择宗镜·论相主》）`);
    }

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score, reason }) => ({ branch, hour, timeRange, score, reason }));
    cand.overallAnalysis = `禄命法：日主${dayPillar.stem}${dayWuxing}，月令${monthQi}。${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}` : ''}`;
    return cand;
  },
};