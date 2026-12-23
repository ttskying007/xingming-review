/**
 * 正五行择日（zhengwuxing）
 *
 * 扶山补龙相主、二十四山正五行、生克制化避三煞/太岁。
 * 是择日的基础流派，融合了多种传统方法。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import {
  createBaseCandidate, getDayPillar, getHourPillar,
  isSanSha, isSuiPo, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2, isTianShe,
  isWuMu, isSiFei, isWangWang, isGuiJi, isTianZei, isXueZhi,
  GAN_WUXING, ZHI_WUXING, LIU_HE, LIU_CHONG, SAN_HE,
} from './utils';
import { recommendHoursForEvent } from './event_hours';
import { solarMonthJianOf } from './jianchu';
import { BUJIANG_DAY_TABLE } from '../common/bujiang_table'; // B3098：阴阳不将吉日（B988 单源表迁 engine-common 免拉 engine-bazi）
import { getUtcFromLocal, getJulianDayFromUtc, sunApparentLongitudeDeg } from '../astro_ephemeris';

/**
 * 四离四绝日（B3094 实装，zr_xj_015《协纪辨方书·义例》逐字：「冬至夏至春分秋分前一日为四离，
 * 立春立夏立秋立冬前一日为四绝，百事忌用」）。
 * 判据：明日太阳黄经达二至二分（90/180/270/0°）→今日四离；明日达四立（315/45/135/225°）→今日四绝。
 * 黄经用 astro_ephemeris 高精度解算（与 B2545 solarMonthJianOf 同口径）；异常时降级不标记（诚实化：宁缺勿误）。
 */
const LIJUE_TERMS: Record<number, '四离' | '四绝'> = {
  0: '四离', 90: '四离', 180: '四离', 270: '四离',
  315: '四绝', 45: '四绝', 135: '四绝', 225: '四绝',
};
/** 本地时区某日 12:00 太阳视黄经（B2545 同口径：getUtcFromLocal→JD→λ） */
function sunLongitudeAt(year: number, month: number, day: number): number {
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} 12:00`;
  const jd = getJulianDayFromUtc(getUtcFromLocal(iso, 'Asia/Shanghai'));
  return ((sunApparentLongitudeDeg(jd) % 360) + 360) % 360;
}

/** JD（含小数）→ Unix ms（UTC） */
function jdToUnixMs(jd: number): number {
  return Math.round((jd - 2440587.5) * 86400000);
}

/** 在 (今日 12:00, 后日 12:00) 48h 窗内二分求太阳黄经首次到达 deg 的 JD；未交节返回 null */
function bisectCrossing(year: number, month: number, day: number, deg: number): number | null {
  const at = (y: number, m: number, d: number, hour: number) => {
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} ${String(hour).padStart(2, '0')}:00`;
    return getJulianDayFromUtc(getUtcFromLocal(iso, 'Asia/Shanghai'));
  };
  const norm = (x: number) => ((x % 360) + 360) % 360;
  // 区间端点取「交节点按最短角距归位后的差」
  const rel = (jd: number) => {
    let d = norm(deg) - norm(sunApparentLongitudeDeg(jd));
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d; // >0 未到达，<0 已越过
  };
  let lo = at(year, month, day, 12);
  let hi = at(year, month, day + 2, 12);
  if (rel(lo) <= 0 || rel(hi) > 0) {
    // 交节点不在本窗（窗前已过或窗后未到）——lo 已越过或 hi 未到达
    if (rel(lo) <= 0) return null;      // 今日正午已越过 → 交节在今日或更早
    return null;                         // 后日正午未到 → 交节在窗后
  }
  // 黄经日行 ~1°，48h 窗内 lo 未到、hi 已越过 → 恰一次交节，二分 30 次（<1e-7 天精度）
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (rel(mid) > 0) lo = mid; else hi = mid;
  }
  return hi;
}

export function isSiLiJue(year: number, month: number, day: number): '四离' | '四绝' | null {
  try {
    // 日级判定：今日是四离/四绝 ⇔ 交节时刻 ∈ [明日 00:00, 后日 00:00)（明日全天）。
    // 直接解交节时刻：在 (今日 12:00, 后日 12:00) 黄经单调区间内二分求 λ=deg 的 JD（日行 ~1°，
    // 48h 窗内至多一个交节点），再判交节本地时刻是否落于明日全天。
    // 教训：正午采样夹逼会在「交节紧贴今日/明日正午」时歧义（2026-03-20 春分 14:46 实测）。
    for (const [degS, kind] of Object.entries(LIJUE_TERMS)) {
      const deg = Number(degS);
      const crossJD = bisectCrossing(year, month, day, deg);
      if (crossJD === null) continue;
      // 交节 UTC ms 是否 ∈ [明日本地 00:00, 后日本地 00:00)——同一 UTC 纪元尺度直比
      // （本地 00:00 的 UTC 纪元 ms = new Date(y,m-1,d).getTime()；勿再 +8h 双重偏移，B3094 实测教训）
      const tmr = new Date(year, month - 1, day + 1).getTime();
      const crossMs = jdToUnixMs(crossJD);
      if (crossMs >= tmr && crossMs < tmr + 86400000) return kind;
    }
    return null;
  } catch {
    return null; // 黄经解算不适用（year<1583）降级不标记——宁缺勿误
  }
}

// ═══ B3096 上朔日 ═══
// 《协纪辨方书·义例·上朔》（堪舆经曰「上朔日忌宴会嫁娶远行上官」；历例曰「阳年以年干加寅
// 顺数至亥，阴年以年干加丑顺数至巳」）+ 日神按年取干支表（甲年癸亥/乙年己巳/丙年乙亥/
// 丁年辛巳/戊年丁亥/己年癸巳/庚年己亥/辛年乙巳/壬年辛亥/癸年丁巳）。
// 简式：阳年日干=(年干+9)%10 配亥支；阴年日干=(年干+4)%10 配巳支——与表逐字互验一致。
// 年干口径：(year-4)%10 公历年近似（与 isSuiPo 年支同口径，未按立春分界——择日域通行口径诚实注记）。
const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export function isShangShuo(year: number, dayPillar: { stem: string; branch: string }): boolean {
  const yearGanIdx = (((year - 4) % 10) + 10) % 10;
  const yang = yearGanIdx % 2 === 0; // 甲丙戊庚壬阳年
  const targetGan = GANS[yang ? (yearGanIdx + 9) % 10 : (yearGanIdx + 4) % 10];
  return dayPillar.stem === targetGan && dayPillar.branch === (yang ? '亥' : '巳');
}

// ═══ B3096 复日 ═══
// 《协纪辨方书·义例·复日》（天宝历曰「复日者为魁罡所系之辰也其日忌为凶事利为吉事」；
// 历例曰「复日者正七月甲庚二八月乙辛四十月丙壬五十一月丁癸三九六十二月戊巳日也」；
// 曹震圭曰「复者重见也为本建之辰与所遇之干同」）——历例逐月干表与月支本气干完全等价
// （寅甲/卯乙/辰戊/巳丙/午丁/未己/申庚/酉辛/戌戊/亥壬/子癸/丑己），单一表双源互证。
// 协纪按：「复日之忌固不可从而世俗相传已久，今定为鸣吠遇复日则忌、德赦六合遇复日则不忌，
// 庶存其名不害于义」→ **不扣分**，仅产出特征供引文触达（zr_xj_018/zr_xj_024）+ 注记诚实化。
const MONTH_JIAN_GAN: Record<string, string> = {
  寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙', 午: '丁', 未: '己',
  申: '庚', 酉: '辛', 戌: '戊', 亥: '壬', 子: '癸', 丑: '己',
};
export function isFuRi(dayStem: string, monthJian: string): boolean {
  return MONTH_JIAN_GAN[monthJian] === dayStem;
}

// ═══ B3098 阴阳不将日（择日域接线，B988 单源表迁 engine-common 后解禁）═══
// 《协纪·天宝历》「阴阳不将者乃堪舆家之吉辰…百事可用」；B988 已落 bazi 域柱层/计分库
// （BUJIANG_DAY_TABLE 单一来源）。择日域按同表判日柱干支 ∈ 当月不将组 → +8 分吉日
// （嫁娶首重，zr_xj_017「不将吉日为上」触达）。月支用节气月建（solarMonthJianOf，B2545 口径）。
export function isBuJiang(monthJian: string, dayPillar: { stem: string; branch: string }): boolean {
  return (BUJIANG_DAY_TABLE[monthJian] ?? []).includes(dayPillar.stem + dayPillar.branch);
}

// 二十四山正五行
const MOUNTAIN_WUXING: Record<string, string> = {
  '壬': '水', '子': '水', '癸': '水',
  '丑': '土', '艮': '土', '寅': '木',
  '甲': '木', '卯': '木', '乙': '木',
  '辰': '土', '巽': '木', '巳': '火',
  '丙': '火', '午': '火', '丁': '火',
  '未': '土', '坤': '土', '申': '金',
  '庚': '金', '酉': '金', '辛': '金',
  '戌': '土', '乾': '金', '亥': '水',
};

export const zhengwuxingMethod: DateSelectionMethod = {
  id: 'zhengwuxing',
  name: '正五行',
  description: '扶山补龙相主、二十四山正五行、生克制化避三煞/太岁',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // B3868：两侧各自兜底成「土」⇒ 缺数据判「比和 +10 / 扶山 +15」。先判解析成功
    const sittingWuxingRaw = MOUNTAIN_WUXING[ctx.sitting];
    const dayStemWuxingRaw = GAN_WUXING[dayPillar.stem];
    // B3955: 兜底值也改空串（下面已用 `wxResolved` 守住全部加减分，留着"土"只会误导读者）
    const sittingWuxing = sittingWuxingRaw ?? '';
    const dayStemWuxing = dayStemWuxingRaw ?? '';
    const wxResolved = !!sittingWuxingRaw && !!dayStemWuxingRaw;
    // B3955: 日支五行缺表 => 空串（旧写法 `?? '土'` 会让未知支按土参与 补龙/通根 等加减分）
    const dayBranchWuxing = ZHI_WUXING[dayPillar.branch] ?? '';

    // 扶山：日干生扶坐山
    if (
      wxResolved && (
      (sittingWuxing === '木' && dayStemWuxing === '水') ||
      (sittingWuxing === '火' && dayStemWuxing === '木') ||
      (sittingWuxing === '土' && dayStemWuxing === '火') ||
      (sittingWuxing === '金' && dayStemWuxing === '土') ||
      (sittingWuxing === '水' && dayStemWuxing === '金')
      )
    ) {
      score += 15;
      auspicious.push(`日干${dayPillar.stem}${dayStemWuxing}生扶坐山${ctx.sitting}${sittingWuxing}`);
    }

    // 补龙：日主与坐山比和
    if (wxResolved && sittingWuxing === dayStemWuxing) {
      score += 10;
      auspicious.push(`日干${dayPillar.stem}与坐山${ctx.sitting}五行比和`);
    }

    // 三煞
    if (isSanSha(dayPillar.branch, ctx.sitting)) { score -= 25; inauspicious.push('三煞日'); }
    // 岁破
    if (isSuiPo(dayPillar.branch, year)) { score -= 20; inauspicious.push('岁破日'); }

    // 天德/月德/天赦/德合（B447：德合据考原月例补算，+8 低于德日本日 +10）
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 10; auspicious.push('天德日'); }
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 10; auspicious.push('月德日'); }
    if (isTianDeHe(dayPillar.stem, month)) { score += 8; auspicious.push('天德合日'); }
    if (isYueDeHe(dayPillar.stem, month)) { score += 8; auspicious.push('月德合日'); }
    if (isTianShe(month, dayPillar.stem, dayPillar.branch)) { score += 12; auspicious.push('天赦日'); }

    // B448：日凶神产出（历例四库逐字；FATAL_STARS 特征此前空转）
    if (isWuMu(dayPillar.stem, dayPillar.branch, month)) { score -= 12; inauspicious.push('五墓日'); }
    if (isSiFei(dayPillar.stem, dayPillar.branch, month)) { score -= 15; inauspicious.push('四废日'); }
    if (isWangWang(dayPillar.branch, month)) { score -= 8; inauspicious.push('往亡日'); }
    if (isGuiJi(dayPillar.branch, month)) { score -= 6; inauspicious.push('归忌日'); }
    if (isTianZei(dayPillar.branch, month)) { score -= 6; inauspicious.push('天贼日'); }
    if (isXueZhi(dayPillar.branch, month)) { score -= 4; inauspicious.push('血支日'); }
    // B3094：四离四绝日（zr_xj_015《协纪辨方书·义例》「冬至夏至春分秋分前一日为四离，
    // 立春立夏立秋立冬前一日为四绝，百事忌用」）——B448 日凶神同口径接入 FATAL 域
    const slijue = isSiLiJue(year, month, day);
    if (slijue) { score -= 10; inauspicious.push(`${slijue}日`); }
    // B3096：上朔日（zr_xj_016《协纪·义例》「阴阳俱尽之日，忌宴会嫁娶远行上官」）
    if (isShangShuo(year, dayPillar)) { score -= 6; inauspicious.push('上朔日'); }
    // B3096：复日（历例逐月干表=曹震圭本建干同构；协纪按存名不忌 → 零扣分纯特征/注记）
    if (isFuRi(dayPillar.stem, solarMonthJianOf(year, month, day))) {
      inauspicious.push('复日');
    }
    // B3098：阴阳不将日（B988 单源表；嫁娶上吉百事可用，zr_xj_017「不将吉日为上」触达）
    if (isBuJiang(solarMonthJianOf(year, month, day), dayPillar)) {
      score += 8;
      auspicious.push('阴阳不将日');
    }

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    // 推荐时辰（共享评分：十二时辰神煞 + 事件时段约束 + 日干时干生克）
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score, reason }) => ({ branch, hour, timeRange, score, reason }));
    cand.overallAnalysis = `正五行择日：坐山${ctx.sitting}${sittingWuxing}，日干${dayPillar.stem}${dayStemWuxing}。${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}。` : ''}${score >= 60 ? '扶山补龙有成，可用。' : '慎用。'}${inauspicious.includes('复日') ? '（复日：协纪按存名不害于义，凶事俗忌、遇德赦六合不忌）' : ''}`;
    return cand;
  },
};