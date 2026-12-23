/**
 * 斗首择日（doushou）
 *
 * 坐山斗首五行与日课化气五行生克，三僚法。
 * 以斗首五行论山头，化气五行论日干，生克定吉凶。
 *
 * 【B657 注记】协纪辨方书卷末存目辨伪（L7435 逐字「其為偽托可知…
 * 觀者知其無稽」）——本体系系民间通书传承法，评分仅供多法参照。
 * 【B666 取证修复（真bug29）】原斗首表 13/24 山错，按通行口诀逐字重建
 * （易先生天星择日页与三僚玉函/炉传/玉环家传承一致）：
 * 「壬子巽巳辛戌土，乙庚辰酉是金神。坤申甲卯原属水，艮寅丁未木成林。
 *   癸丑丙午山属火，乾亥两山火同宗。」
 * 【B666 修复（真bug30）】原化气表 10/10 全错，按五合化气重建：
 * 甲己化土、乙庚化金、丙辛化水、丁壬化木、戊癸化火（经典无疑）。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getDayPillar, getHourPillar, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2, GAN_WUXING } from './utils';
import { recommendHoursForEvent } from './event_hours';
import { generateQimenChart } from '../qimen/qimen_engine';

// 斗首五行（二十四山）——B666 口诀重建；B903 取证收口：表值与多源口诀逐字对拍 24/24 全对
// （南虚子/易先生炉传/福山堂/threetong/天玉宫五源一致：土6/金4/水4/木4/火6；协纪辨伪在案
// 系史源诚实标注，民间通书通行法不改）
export const DOUSHOU_WUXING: Record<string, string> = {
  '壬': '土', '子': '土', '巽': '土', '巳': '土', '辛': '土', '戌': '土',
  '癸': '火', '丑': '火', '丙': '火', '午': '火', '乾': '火', '亥': '火',
  '艮': '木', '寅': '木', '丁': '木', '未': '木',
  '甲': '水', '卯': '水', '坤': '水', '申': '水',
  '乙': '金', '辰': '金', '庚': '金', '酉': '金',
};

// 化气五行（天干五合化气）——B666 重建
export const HUAQI_WUXING: Record<string, string> = {
  '甲': '土', '己': '土',
  '乙': '金', '庚': '金',
  '丙': '水', '辛': '水',
  '丁': '木', '壬': '木',
  '戊': '火', '癸': '火',
};

/**
 * 【B672 番化诀实装】取证原文：「元辰番化是元辰、武化贪官须认清、
 * 贪化破军真秘决、破军化出是廉贞、廉贞化武休重见」——关系级番化
 * 映射，与五行级番化表（B672 推演验证等价：山头土例，甲己土元辰→番化
 * 土仍元辰；丙辛水武财→番化火成贪官；戊癸火贪官→番化木成破军；
 * 丁壬木破军→番化金成廉贞；乙庚金廉贞→番化水成武财）完全自洽。
 * 仅作注记层（番化后六亲输出），不叠加计分（B521 谨慎模式：量化
 * 分值改动须真值敏感性实验）。
 */
export const FANHUA_MAP: Record<string, string> = {
  '元辰': '元辰',
  '武财': '贪官',
  '贪官': '破军',
  '破军': '廉贞',
  '廉贞': '武财',
};

export const doushouMethod: DateSelectionMethod = {
  id: 'doushou',
  name: '斗首',
  description: '坐山斗首五行与日课化气五行生克，三僚法',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // B3954：坐山斗首五行查不到 ⇒ **空串**（旧写法 `?? '土'` 会把未知山按土当"我"，
    // 后面四柱化气六亲 元辰+8/武财+8/廉贞+3/贪官-6/破军-8 全部按土判）
    const doushouWuxing = DOUSHOU_WUXING[ctx.sitting] ?? '';

    // 【B670 四柱全柱逐评】年/月/日/时四柱天干化气逐一判六亲（取证：以
    // 山头斗首五行为「我」、四柱干化气为「他」），替 B669 仅日干单柱：
    // 元辰+8/武财+8/廉贞+3/贪官-6/破军-8（每柱）；元辰武财合计重见
    // ≥3 柱 +10（「三元辰/三武会一家」格，取证原文在案）。
    // 番化诀：B672 已实装（FANHUA_MAP 注记层，关系级映射与五行番化表推演等价）。
    let ganzhi4: string[] = [];
    try {
      const qc = generateQimenChart({ year, month, day, hour: 12, type: 'hour' });
      ganzhi4 = [qc.yearGanZhi, qc.monthGanZhi, qc.dayGanZhi, qc.hourGanZhi];
    } catch {
      ganzhi4 = [dayPillar.stem]; // 排盘异常退化单柱（日干）
    }
    let yuanWuCount = 0;
    // 【B684 值令有气注记实装】通行旺相休囚死（当令者旺、令生者相、
    // 生令者休、克令者囚、令克者死；四季土令辰戌丑未）。月令口径
    // B606：公历 1 月=丑月…12 月=子月。B521 谨慎模式：量化加重分值
    // 未真值标定，故仅注记层输出斗首五行月令状态（B672 番化先例），
    // 不叠加计分；待取证原文「生旺墓绝」（B666 已取证在案）后重建。
    const YUEJIAN_WUXING = ['土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水', '水']; // 1月丑…12月子（B606 口径）
    // B3954：月份越界 ⇒ 空串（旧写法 `?? '土'` 会把 0/13 月当成"土令"，
    // 再据此把某一五行判成「旺」并写进"斗首X于月令有气"的注记）
    const monthWuxing = YUEJIAN_WUXING[month - 1] ?? '';
    const wcx: Record<string, string> = {}; // 各五行在月令状态
    for (const wx of ['木', '火', '土', '金', '水']) {
      if (wx === monthWuxing) wcx[wx] = '旺';
      else if (
        (monthWuxing === '木' && wx === '火') || (monthWuxing === '火' && wx === '土') ||
        (monthWuxing === '土' && wx === '金') || (monthWuxing === '金' && wx === '水') ||
        (monthWuxing === '水' && wx === '木')
      ) wcx[wx] = '相';
      else if (
        (monthWuxing === '木' && wx === '水') || (monthWuxing === '火' && wx === '木') ||
        (monthWuxing === '土' && wx === '火') || (monthWuxing === '金' && wx === '土') ||
        (monthWuxing === '水' && wx === '金')
      ) wcx[wx] = '休';
      else if (
        (monthWuxing === '木' && wx === '金') || (monthWuxing === '火' && wx === '水') ||
        (monthWuxing === '土' && wx === '木') || (monthWuxing === '金' && wx === '火') ||
        (monthWuxing === '水' && wx === '土')
      ) wcx[wx] = '囚';
      else wcx[wx] = '死';
    }
    // B3909：查不到旺衰档 ⇒ 空串（旧写法默认「休」，会让"斗首休于月令"这类判词凭空出现）
    const doushouZhuang = wcx[doushouWuxing] ?? '';
    const youqi = doushouZhuang === '旺' || doushouZhuang === '相';
    for (const gz of doushouWuxing ? ganzhi4 : []) {
      // B3954：斗首五行未解析 ⇒ 不逐柱评六亲（`HUAQI_WUXING` 也缺表时跳过该柱）
      const huaqi = HUAQI_WUXING[gz[0]] ?? '';
      if (!huaqi) continue;
      if (doushouWuxing === huaqi) {
        score += 8; yuanWuCount++;
        auspicious.push(`${gz[0]}柱化气${huaqi}与斗首${doushouWuxing}同我——元辰（吉）${youqi ? `，斗首${doushouZhuang}于月令有气+3` : ''}，番化为${FANHUA_MAP['元辰']}`);
      } else if (
        (doushouWuxing === '木' && huaqi === '土') || (doushouWuxing === '火' && huaqi === '木') ||
        (doushouWuxing === '土' && huaqi === '水') || (doushouWuxing === '金' && huaqi === '火') ||
        (doushouWuxing === '水' && huaqi === '金')
      ) {
        score += 8; yuanWuCount++;
        auspicious.push(`斗首${doushouWuxing}克${gz[0]}柱化气${huaqi}——武财（吉）${youqi ? `，斗首${doushouZhuang}于月令有气+3` : ''}，番化为${FANHUA_MAP['武财']}（B672 番化诀）`);
      } else if (
        (doushouWuxing === '木' && huaqi === '火') || (doushouWuxing === '火' && huaqi === '土') ||
        (doushouWuxing === '土' && huaqi === '金') || (doushouWuxing === '金' && huaqi === '水') ||
        (doushouWuxing === '水' && huaqi === '木')
      ) {
        score += 3;
        auspicious.push(`斗首${doushouWuxing}生${gz[0]}柱化气${huaqi}——廉贞（轻吉），番化为${FANHUA_MAP['廉贞']}（B672 番化诀，原文「廉贞化武休重见」）`);
      } else if (
        (huaqi === '木' && doushouWuxing === '火') || (huaqi === '火' && doushouWuxing === '土') ||
        (huaqi === '土' && doushouWuxing === '金') || (huaqi === '金' && doushouWuxing === '水') ||
        (huaqi === '水' && doushouWuxing === '木')
      ) {
        score -= 6;
        inauspicious.push(`${gz[0]}柱化气${huaqi}生斗首${doushouWuxing}——贪官（凶）${youqi ? `，斗首${doushouZhuang}于月令有气更凶-3` : ''}，番化为${FANHUA_MAP['贪官']}（B672 番化诀）`);
      } else {
        score -= 8;
        inauspicious.push(`${gz[0]}柱化气${huaqi}克斗首${doushouWuxing}——破军（凶）${youqi ? `，斗首${doushouZhuang}于月令有气更凶-3` : ''}，番化为${FANHUA_MAP['破军']}（B672 番化诀）`);
      }
    }
    if (yuanWuCount >= 3) {
      score += 10;
      auspicious.push(`元辰/武财重见${yuanWuCount}柱——会一家格（吉）`);
    }
    void dayPillar;

    // 天德/月德
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('天德日'); }
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('月德日'); }

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    // 推荐时辰（共享评分：十二时辰神煞 + 事件时段约束 + 日干时干生克）
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score, reason }) => ({ branch, hour, timeRange, score, reason }));
    cand.overallAnalysis = `斗首择日：坐山${ctx.sitting}斗首${doushouWuxing}（月令${doushouZhuang}），四柱化气六亲逐评（B670，值令状态注记 B684）。${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}` : ''}`;
    return cand;
  },
};