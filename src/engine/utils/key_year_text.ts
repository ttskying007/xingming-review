/**
 * 关键年份交互分析文字生成工具
 * 将大运·流年交互的 description + combinedEffect 组合成一段完整文字
 */

export interface KeyYearInteractionInput {
  ganRelation: string;
  zhiRelation: string;
  combinedEffect?: string;
  score: number;
  scoreDelta: number;
  tenGod?: string;
  wangshuaiLevel?: string;
}

/**
 * 构建关键年份的大运·流年交互分析段落
 */
export function buildKeyYearInteractionText(input: KeyYearInteractionInput): string {
  const { ganRelation, zhiRelation, combinedEffect, score, scoreDelta, tenGod, wangshuaiLevel } = input;
  const level = wangshuaiLevel || '中和';
  const isUp = scoreDelta > 0;
  const isDown = scoreDelta < 0;

  const parts: string[] = [];

  // 1. 干支交互关系
  parts.push(
    `该年流年干支与大运干支形成天干${ganRelation}、地支${zhiRelation}的交互格局，` +
    `日主${level}，大运与流年${isUp ? '形成助力' : isDown ? '形成制约' : '力量均衡'}。`
  );

  // 2. combinedEffect 具体效果
  if (combinedEffect) {
    parts.push(`${combinedEffect}。`);
  }

  // 3. 评分变化与运势建议
  if (isUp) {
    parts.push(
      `整体来看，该年运势上扬（评分${score}分，较前年▲${Math.abs(scoreDelta)}），宜主动把握机遇，积极拓展事业与财运。`
    );
  } else if (isDown) {
    parts.push(
      `整体来看，该年运势承压（评分${score}分，较前年▼${Math.abs(scoreDelta)}），宜稳健守成，注重修养与人际协调。`
    );
  } else {
    parts.push(`该年运势平稳（评分${score}分），维持现状为宜。`);
  }

  // 4. 十神影响
  if (tenGod) {
    parts.push(`流年十神「${tenGod}」当值，进一步影响命局中相关宫位的吉凶走向。`);
  }

  return parts.join('');
}
