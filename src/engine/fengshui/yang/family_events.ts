/**
 * 家庭成员命卦适配 + 动土/装修事件推算引擎（W3）
 *
 * 1. 逐成员计算八宅命卦（东四/西四），与宅卦比对输出适配房间建议
 * 2. 动土/装修/修造/搬迁事件按年三煞、太岁、岁破、流年五黄、
 *    戊己都天杀与开工日飞星（riri_feixing）比对方位宜忌
 */

import { calculateBazhai, type Direction8 } from './bazhai_residential';
import type { FamilyMember } from './residential_layout_engine';
import { analyzeDayHourFeixing, analyzeDutianSha, PALACE_NAMES } from './riri_feixing';

// ═══════════════════════════════════════
// 通用：属相 / 干支 / 方位
// ═══════════════════════════════════════

export const ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'] as const;

/** 生肖年份纯工具（B2985 抽离至 src/utils/zodiac.ts——UI 层零引擎依赖；此处转发保持引擎侧契约） */
export { zodiacOfYear } from '../../../utils/zodiac_cn';
import { zodiacOfYear as _zodiacOfYearImpl } from '../../../utils/zodiac_cn';
const _zodiacOfYear = _zodiacOfYearImpl;

const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

/** 出生年 → 属相（1984 甲子鼠年基准；B2985 实现抽至 utils/zodiac.ts，此处转发保持引擎内调用点） */
const zodiacOfYear = _zodiacOfYear;

/** 八方位标准名（与 bazhai Direction8 一致） */
const DIRS8: Direction8[] = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

/** 方位名归一化："正北"→"北"，其余原样 */
function normDir(dir: string): string {
  return dir.replace(/^正/, '');
}

/** 九宫（PALACE_NAMES 序）→ 八方位，中宫为 null */
const PALACE_TO_DIR: Record<string, string | null> = {
  '巽': '东南', '离': '南', '坤': '西南', '震': '东',
  '中': null, '兑': '西', '艮': '东北', '坎': '北', '乾': '西北',
};

// ═══════════════════════════════════════
// 1. 逐成员命卦适配
// ═══════════════════════════════════════

export interface MemberGuaAnalysis {
  role: string;
  birthYear: number;
  gender: 'male' | 'female';
  zodiac: string;
  /**
   * B4578：`undecided` = 资料不全（缺出生年/性别）**逐条列出并说明**，
   * 而不是被 `filter()` 静默丢掉 —— 用户录了属相却在"家庭成员命卦"里看不到这个人，
   * 会以为系统漏了，实际是"缺年份判不了命卦"。
   */
  status: 'resolved' | 'undecided';
  /** 未判定原因（仅 undecided） */
  reason?: string;
  /** 命卦（坎离震巽乾坤艮兑）—— undecided 时为空串 */
  personalGua: string;
  /** 东四命 / 西四命 —— undecided 时为空串 */
  personalType: string;
  /** 宅命是否相配 —— undecided 时为 false（不判，UI 按 status 显示"未判定"） */
  isMatched: boolean;
  /** 该成员的吉方（按八宅得分降序） */
  auspiciousDirections: Direction8[];
  /** 适配房间建议文本 */
  suggestion: string;
}

/**
 * 逐成员计算命卦并与宅卦比对（复用 calculateBazhai 的 birthYear/gender 通道）
 *
 * @param sitting 宅坐山（决定宅卦）
 * @param members 成员列表（含户主）
 */
export function analyzeFamilyMembersGua(sitting: string, members: FamilyMember[]): MemberGuaAnalysis[] {
  return members
    .map((m) => {
      // B4578：资料不全的成员**保留在列表里**并明说原因（此前被 filter 静默丢弃）
      const y = Number(m?.birthYear);
      const okYear = Number.isFinite(y) && y >= 1900 && y <= 2100;
      const g = m?.gender;
      const okGender = g === 'male' || g === 'female';
      if (!okYear || !okGender) {
        const miss = [!okYear ? '出生年' : null, !okGender ? '性别' : null].filter(Boolean).join('/');
        return {
          role: m?.role ?? '家人',
          birthYear: okYear ? y : 0,
          gender: okGender ? (g as 'male' | 'female') : 'male',
          zodiac: m?.zodiac || (okYear ? zodiacOfYear(y) : ''),
          status: 'undecided' as const,
          reason: `资料不全（缺${miss}）：八宅命卦由出生年与性别决定，仅凭属相无法推算`,
          personalGua: '',
          personalType: '',
          isMatched: false,
          auspiciousDirections: [] as Direction8[],
          suggestion: '',
        };
      }
      const bazhai = calculateBazhai(sitting, m.birthYear, m.gender);
      const auspicious = bazhai.positions
        .filter(p => p.isAuspicious)
        .sort((a, b) => b.score - a.score)
        .map(p => p.direction);
      const best = auspicious.slice(0, 2).join('、');
      const suggestion = bazhai.isMatched
        ? `${m.role}为${bazhai.personalType}，与${bazhai.houseType}相配；卧室/书房宜取${best}方（${bazhai.positions.find(p => p.direction === auspicious[0])?.starName || '生气'}位）`
        : `${m.role}为${bazhai.personalType}，与${bazhai.houseType}不配；宜将卧床安于个人吉方${best}，床头朝吉向以补救`;
      return {
        role: m.role,
        birthYear: m.birthYear,
        gender: m.gender,
        zodiac: m.zodiac || zodiacOfYear(m.birthYear),
        status: 'resolved' as const,
        personalGua: bazhai.personalGua,
        personalType: bazhai.personalType,
        isMatched: bazhai.isMatched,
        auspiciousDirections: auspicious,
        suggestion,
      };
    });
}

// ═══════════════════════════════════════
// 2. 动土/装修事件推算
// ═══════════════════════════════════════

export type ConstructionEventType = '动土' | '装修' | '修造' | '搬迁';

export interface ConstructionEvent {
  id: string;
  type: ConstructionEventType;
  /** 起始日期 YYYY-MM-DD */
  startDate: string;
  /** 结束日期（可选） */
  endDate?: string;
  /** 施工/动作方位（八方位） */
  direction: string;
}

export interface EventAssessment {
  event: ConstructionEvent;
  /** 逐条宜忌结论 */
  verdicts: string[];
  /** safe 无冲犯 / caution 有需注意项 / danger 犯煞 */
  severity: 'safe' | 'caution' | 'danger';
  summary: string;
}

/** 流年五黄方位（洛书逐年逆行，2024 年五黄在正东；与 sha_markers_3d 同式） */
function wuHuangDirOfYear(year: number): string | null {
  const sequence = ['南', '北', '西南', '东', '东南', null, '西北', '西', '东北'];
  return sequence[((year - 2024) % 9 + 9) % 9];
}

/** 流年三煞方位（申子辰煞南、寅午戌煞北、亥卯未煞西、巳酉丑煞东） */
function sanShaDirOfYear(year: number): string {
  const b = ((year - 4) % 12 + 12) % 12;
  if ([0, 4, 8].includes(b)) return '南';
  if ([2, 6, 10].includes(b)) return '北';
  if ([3, 7, 11].includes(b)) return '西';
  return '东';
}

/** 流年太岁方位（按年支所在八方） */
function taiSuiDirOfYear(year: number): string {
  const b = ((year - 4) % 12 + 12) % 12;
  const dirs = ['北', '东北', '东北', '东', '东南', '东南', '南', '西南', '西南', '西', '西北', '西北'];
  return dirs[b];
}

/** 对冲方位 */
function oppositeDir(dir: string): string {
  const idx = DIRS8.indexOf(normDir(dir) as Direction8);
  return idx >= 0 ? DIRS8[(idx + 4) % 8] : dir;
}

/** 事件涉及的所有自然年（起止跨年逐年检） */
function eventYears(ev: ConstructionEvent): number[] {
  const y1 = new Date(ev.startDate).getFullYear();
  const y2 = ev.endDate ? new Date(ev.endDate).getFullYear() : y1;
  if (!Number.isFinite(y1)) return [];
  const years: number[] = [];
  for (let y = y1; y <= Math.min(y2, y1 + 3); y++) years.push(y);
  return years;
}

/**
 * 单事件宜忌推算：年三煞/太岁/岁破/五黄/戊己都天杀 + 开工日飞星五黄
 */
export function assessConstructionEvent(ev: ConstructionEvent): EventAssessment {
  const verdicts: string[] = [];
  // 0=safe 1=caution 2=danger（用数值级别避免闭包赋值被控制流缩窄）
  let severityLevel = 0;
  const dir = normDir(ev.direction);
  const isGroundWork = ev.type === '动土' || ev.type === '修造' || ev.type === '装修';
  const raise = (level: 'caution' | 'danger') => {
    severityLevel = Math.max(severityLevel, level === 'danger' ? 2 : 1);
  };

  for (const year of eventYears(ev)) {
    const zodiac = zodiacOfYear(year);
    // 三煞：忌坐忌动，向不忌
    const sanSha = sanShaDirOfYear(year);
    if (isGroundWork && dir === sanSha) {
      verdicts.push(`${year}年（${zodiac}年）三煞在${sanSha}方，此方${ev.type}犯三煞，主破财伤灾，大凶`);
      raise('danger');
    }
    // 太岁：可坐不可向，方位忌动土
    const taiSui = taiSuiDirOfYear(year);
    if (isGroundWork && dir === taiSui) {
      verdicts.push(`${year}年太岁在${taiSui}方，此方${ev.type}为"太岁头上动土"，大凶`);
      raise('danger');
    }
    // 岁破：太岁对冲方，修造大凶
    const suiPo = oppositeDir(taiSui);
    if (isGroundWork && dir === suiPo) {
      verdicts.push(`${year}年岁破在${suiPo}方（冲太岁），此方修造动作大凶`);
      raise('danger');
    }
    // 流年五黄：忌动土装修
    const wuHuang = wuHuangDirOfYear(year);
    if (isGroundWork && wuHuang && dir === wuHuang) {
      verdicts.push(`${year}年五黄廉贞飞临${wuHuang}方，此方${ev.type}犯五黄煞，主灾病，忌动`);
      raise('danger');
    }
    // 戊己都天杀（地支方位，文本提示）
    const yearGan = TIAN_GAN[((year - 4) % 10 + 10) % 10];
    const dutian = analyzeDutianSha(yearGan);
    if (isGroundWork && dutian.shaBranches.length >= 2) {
      verdicts.push(`${dutian.description}（若${ev.type}方位落在上述山头须避让或择吉化解）`);
      raise('caution');
    }
  }

  // 开工日飞星：日/时五黄飞临方位 vs 事件方位
  const startDay = new Date(ev.startDate);
  if (!Number.isNaN(startDay.getTime())) {
    const dayFx = analyzeDayHourFeixing(startDay);
    const dayWuhuangDir = dayFx.dayWuhuangPalace >= 0
      ? PALACE_TO_DIR[PALACE_NAMES[dayFx.dayWuhuangPalace]]
      : null;
    if (dayWuhuangDir && dayWuhuangDir === dir) {
      verdicts.push(`开工日 ${dayFx.date}（${dayFx.dayGanzhi}日）日五黄飞临${dayWuhuangDir}方，当日该方忌动土动工，宜改期`);
      raise(isGroundWork ? 'danger' : 'caution');
    }
  }

  if (verdicts.length === 0) {
    verdicts.push(`${ev.type}方位${dir}方未犯年三煞、太岁、岁破、五黄，方位可行（具体日课仍宜择吉）`);
  }
  const severity: EventAssessment['severity'] = severityLevel >= 2 ? 'danger' : severityLevel === 1 ? 'caution' : 'safe';
  const summary = severity === 'danger'
    ? `${ev.startDate} ${dir}方${ev.type}犯煞，建议改期或改方位`
    : severity === 'caution'
      ? `${ev.startDate} ${dir}方${ev.type}有需注意事项，宜择吉化解`
      : `${ev.startDate} ${dir}方${ev.type}方位无大碍`;

  return { event: ev, verdicts, severity, summary };
}

/** 批量评估 */
export function assessConstructionEvents(events: ConstructionEvent[]): EventAssessment[] {
  return events.map(assessConstructionEvent);
}
