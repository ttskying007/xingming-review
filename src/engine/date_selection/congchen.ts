/**
 * 丛辰法（congchen）
 *
 * 神煞法核心：建除十二神、太岁/三煞/天德/月德等神煞，
 * 以《协纪辨方书》为宗，吉凶神煞并见。
 *
 * 【B658 诚实化（红线4/红线3）】原「董公日子：每月初七、廿一为吉」系臆造
 * 简化（董公三十七真诀系逐月逐日体系，初七廿一无任何语料锚），已按伪规则
 * 归类移除计分——B904 语料已取得落盘（docs/gj/txt/donggong_zeji.txt，天玉宫/
 * zgjm.wiki/易师汇/文库/中华典藏五源），待逐月逐日表重建（先正月，逐月推进，
 * 缺格待取证不臆造）。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import {
  createBaseCandidate, getDayPillar, getHourPillar,
  isSanSha, isSuiPo, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2, isTianShe,
  LIU_CHONG, LIU_HAI, TIAN_GAN_HE,
} from './utils';
import { recommendHoursForEvent } from './event_hours';

// 建除十二神（按月支定）
function getJianChu(monthBranch: string, dayBranch: string): { name: string; isAuspicious: boolean } {
  const branches = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];
  const jianChuNames = ['建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭'];
  const monthIdx = branches.indexOf(monthBranch);
  const dayIdx = branches.indexOf(dayBranch);
  if (monthIdx === -1 || dayIdx === -1) return { name: '平', isAuspicious: true };
  const idx = (dayIdx - monthIdx + 12) % 12;
  const name = jianChuNames[idx];
  const isAuspicious = ['除', '定', '执', '危', '成', '开'].includes(name);
  return { name, isAuspicious };
}

export const congchenMethod: DateSelectionMethod = {
  id: 'congchen',
  name: '丛辰法',
  description: '《协纪辨方书》神煞法，建除十二神、天德月德等神煞综合评定（B658：董公日子臆造简化已移除；B904 语料已落盘待重建）',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    const yearBranch = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(year - 4) % 12];
    /**
     * B4551 —— **修一处 off-by-one（真 bug）**：`(month - 1 + 2) % 12` 把 3 月算成 **辰**，
     * 而 3 月（公历近似表：1 月=丑、2 月=寅、3 月=**卯**…）应是 **卯** ⇒ 整体错一个月。
     *
     * 与同目录 `isTianDeV2` / `isYueDeV2` 的月键约定对照（它们 1 月=丑月庚、2 月=寅月丁…）即可确认：
     * 正确近似式是 **`BRANCHES[month % 12]`**（1 月⇒丑(1)、2 月⇒寅(2)、12 月⇒子(0)）。
     *
     * 影响面（修正后会变分）：建除（`getJianChu`）、月破、以及 B4546 新补的月破判据。
     * 仍与 `jianchu.ts`/`huangdao.ts` 的**节气月建**（`solarMonthJianOf`）不同 —— 那是"近似 vs 精确"，
     * 在交节后 1–2 周内两法不同；本批只修 off-by-one，不引入第三种口径（差异仍登记在案）。
     */
    const monthBranch = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][month % 12];
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // 建除十二神
    const jc = getJianChu(monthBranch, dayPillar.branch);
    if (jc.isAuspicious) { score += 10; auspicious.push(`建除${jc.name}日（吉）`); }
    else { score -= 8; inauspicious.push(`建除${jc.name}日（凶）`); }

    // 天德
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 10; auspicious.push('天德日'); }
    // 月德
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 10; auspicious.push('月德日'); }
    // 天赦
    if (isTianShe(month, dayPillar.stem, dayPillar.branch)) { score += 15; auspicious.push('天赦日'); }

    // 天乙贵人
    const tianYiGuiRen: Record<string, string[]> = {
      '甲': ['丑', '未'], '乙': ['子', '申'], '丙': ['亥', '酉'], '丁': ['亥', '酉'],
      '戊': ['丑', '未'], '己': ['子', '申'], '庚': ['丑', '未'], '辛': ['午', '寅'],
      '壬': ['巳', '卯'], '癸': ['巳', '卯'],
    };
    const guiRen = tianYiGuiRen[dayPillar.stem] ?? [];
    if (guiRen.includes(dayPillar.branch)) { score += 10; auspicious.push('天乙贵人到日'); }

    /**
     * 三煞（B4543 修判据输入）：**年支三合定煞方，坐山落煞方才犯** —— 与"日支"无关。
     * 原文见 `classics/zeri_passages.ts` `zr_xj_012`（《协纪辨方书·义例·三煞》）：
     * 「申子辰年煞在南…三煞之方忌兴造动土」。
     */
    if (isSanSha(ctx.sitting, yearBranch)) { score -= 25; inauspicious.push('坐山落本年三煞方'); }
    /**
     * B4546 —— **月破**（`FATAL_STARS` 里有它，但**没有任何生产者**发出 ⇒ 该判据从未生效）。
     *
     * 原文 `zr_xj_011`（《协纪辨方书·义例·月破》）：「月破者，**月建所冲之日**也。与岁破义同，百事皆忌。」
     * ⇒ 判据：**日支 = 冲(月建支)**。
     * 月建口径与本方法其它神煞（天德/月德/建除）一致（公历月近似，见 B447 注释），避免方法内自相矛盾；
     * 精确节气月建见 `jianchu.ts` 的 `solarMonthJianOf()`（B2545）。
     */
    if (LIU_CHONG[monthBranch] === dayPillar.branch) {
      score -= 20;
      inauspicious.push('月破日（月建所冲）');
    }

    // 岁破
    // B4544：岁破是**方位**条件（坐山 = 太岁所冲之辰），不是日支
    if (isSuiPo(ctx.sitting, year)) { score -= 20; inauspicious.push('坐山犯岁破（正对太岁）'); }
    /**
     * B4550 —— **两条"无原文锚"的自定扣分，就地标注（不删、不改分，待裁定）**：
     *
     * `与年支六冲 −10` / `与年支六害 −8`：仓内已收录的岁神条目（`zr_xj_010` 岁破、
     * `zr_xj_011` 月破、`zr_xj_014` 太岁）都只讲「**方位**（坐向/修造之方）」，
     * **没有**「日辰与年支六冲/六害即忌」这一层；协纪义例的日辰冲忌主要按月建（月破）与四离四绝。
     * ⇒ 这两条属**实现者经验规则**（developer rule），非古籍条文。
     *
     * 处置：保留计分（不动用户可见结果），但**标注来源**并登记台账；若将来按红线 4 严格化，
     * 应改为 `developer_note`（不计分）或换成"日辰 vs 月建"的月害/月刑。
     */
    // 六冲（developer rule，无原文锚 —— 见上）
    if (LIU_CHONG[dayPillar.branch] === yearBranch) { score -= 10; inauspicious.push('与年支六冲（经验规则）'); }
    // 六害（developer rule，无原文锚）
    if (LIU_HAI[dayPillar.branch] === yearBranch) { score -= 8; inauspicious.push('与年支六害（经验规则）'); }

    // 董公日子：B658 已移除——原「每月初七、廿一为吉」系臆造简化无语料锚
 // （董公真诀系逐月逐日体系），按红线 4 不臆造、红线 3 伪规则不计分。
 // B904 语料已取得落盘（docs/gj/txt/donggong_zeji.txt），待逐月逐日表重建。

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    cand.overallAnalysis = `丛辰法：${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}。` : ''}综合神煞${score >= 60 ? '吉多凶少，可用' : '凶煞较多，慎用'}`;
    // 推荐时辰（共享评分：十二时辰神煞 + 事件时段约束 + 日干时干生克）
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score, reason }) => ({ branch, hour, timeRange, score, reason }));
    return cand;
  },
};