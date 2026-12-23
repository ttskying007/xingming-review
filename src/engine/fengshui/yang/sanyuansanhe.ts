/**
 * B4144 — **「三元玄空 + 三合综合断」（`sanyuansanhe`）**：把两个已有流派的结果**并列 + 一致性判定**。
 *
 * 由来：`sanyuansanhe` 一直在 `FengshuiSchool` 类型与面板流派列表里，但**从未注册 plugin**
 * （B2466 起以"未实装"诚实占位）。用户选了它只会看到"该流派引擎未实装"。
 *
 * **实现边界（重要）**：本插件**不引入新权重、不发明综合算法** —— 只做三件事：
 *   ① 调用已有的 `sanhePlugin` 与 `xuankongPlugin`，把两者的分数/吉凶/建议**并列**；
 *   ② 判定两者在"吉凶方向"上是否**一致**（都≥60 / 都<60 / 一高一低）；
 *   ③ 综合分取**两者均值**并在 `details` 明示"这是均值，不是第三套判据"。
 *
 * 为什么均值可接受：这是"综合断"的字面含义（两派并列后的合看），
 * 且**没有引入任何新规则**；若两派冲突，则明确写"两派结论不一致，需人工取舍"，不强行给结论。
 */
import type { FengshuiSchoolPlugin, SchoolResult, YangHouseInput, YinHouseInput } from '../types';
import { sanhePlugin } from './sanhe';
import { xuankongPlugin } from './xuankong';

/** 一致性阈值：与项目里"60 分及格线"一致（不另设） */
const CONSISTENT_BAND = 60;

export const sanyuansanhePlugin: FengshuiSchoolPlugin = {
  school: 'sanyuansanhe',
  name: '三元玄空+三合综合断',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const a = sanhePlugin.analyze(input);
    const b = xuankongPlugin.analyze(input);

    const avg = Math.round(((a.score ?? 0) + (b.score ?? 0)) / 2);
    const bothOk = a.score >= CONSISTENT_BAND && b.score >= CONSISTENT_BAND;
    const bothBad = a.score < CONSISTENT_BAND && b.score < CONSISTENT_BAND;
    const agreement = bothOk ? '一致（两派皆可取）' : bothBad ? '一致（两派皆不佳）' : '不一致（需人工取舍）';

    const recommendations = [
      `三合派：${a.score} 分；三元玄空：${b.score} 分 ⇒ ${agreement}`,
      ...(agreement.startsWith('一致')
        ? []
        : [`两派结论冲突（${a.score} vs ${b.score}），综合分 ${avg} 仅为**均值**，请以两派各自依据为准`]),
    ];

    return {
      school: 'sanyuansanhe',
      schoolName: '三元玄空+三合综合断',
      score: avg,
      details: {
        /** 明确标注"这是并列后的均值"，避免被读成第三套判据 */
        method: 'parallel-average',
        note: '综合分为两派均值；冲突时不给单一结论（不发明第三种判据）',
        sanhe: { score: a.score, auspicious: a.auspicious, inauspicious: a.inauspicious },
        xuankong: { score: b.score, auspicious: b.auspicious, inauspicious: b.inauspicious },
        agreement,
        consistentBand: CONSISTENT_BAND,
      },
      auspicious: [...new Set([...(a.auspicious ?? []), ...(b.auspicious ?? [])])],
      inauspicious: [...new Set([...(a.inauspicious ?? []), ...(b.inauspicious ?? [])])],
      recommendations,
    };
  },
};
