/**
 * B2367：渊海子平《论食神》@7575 位置关系 2 判（渊海版论食神·诗诀）
 *  - shiShaXianHou 食杀隔位：食神柱位在先 + 七杀柱位在后且不相邻（|差|≥2）→「食神居先杀居后，衣禄无亏富贵厚」
 *  - shiShenJinSha 食神近杀：食神与七杀柱位相邻（|差|=1）→「食神近杀却为殃，终日尘寰慢奔走」
 * 口径：柱位=食神/七杀首次出现柱（四柱序 [年,月,日,时]，干或支藏干均计入该柱）；互斥——近杀命中时不判隔位。
 * 查重：「食神有气胜财官」已装 shishen_dedi（四言独步同句）；「申时戊日食神奇」=合禄格外格已装 jinsheng 域；命例推演不装。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';

export interface ShiWeiNote { verse: string; verdict: string; quote: string }

export function assessShiShenWeiZhi(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): ShiWeiNote[] {
  const out: ShiWeiNote[] = [];
  const pos = (target: string): number => {
    for (let i = 0; i < 4; i++) {
      if (i === 2) continue;
      const g = pillars[i].gan;
      if (g && getTenGod(dayGan, g) === target) return i;
    }
    for (let i = 0; i < 4; i++) {
      for (const cg of ZHI_CANG_GAN[pillars[i].zhi] || []) {
        if (getTenGod(dayGan, cg) === target) return i;
      }
    }
    return -1;
  };
  const pShi = pos('食神');
  const pSha = pos('七杀');
  if (pShi < 0 || pSha < 0 || pShi === pSha) return out;
  const gap = Math.abs(pShi - pSha);
  if (gap === 1) {
    out.push({
      verse: '食神近杀',
      verdict: '食神与七杀紧贴相邻，食先制杀不及、杀反近身侵食，衣禄奔走之象。',
      quote: '食神近杀却为殃，终日尘寰慢奔走',
    });
  } else if (pShi < pSha && gap >= 2) {
    out.push({
      verse: '食杀隔位',
      verdict: '食神居先、七杀居后而隔位，食遥制杀有力，衣禄无亏富贵可期。',
      quote: '食神居先杀居后，衣禄无亏富贵厚',
    });
  }
  return out;
}
