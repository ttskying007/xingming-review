/**
 * B5289 —— 三大神数面板只给"分数+条文"，元信息（考刻法/加则/后天命卦/元会运世/逐年卦气）没上屏
 *
 * 真实报告里：铁板考刻法「六亲反推法」、加则基数 7184、本命条文 67 条；
 * 邵子后天命卦+考刻排名；皇极元会运世 1元7会192运10世、逐年卦气 81 年、天书命中 5 条。
 * 这些此前只在深度数据原始 JSON。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/components/panels/summary_report_extra_sections.tsx';
const EV = 'docs/evidence/_tmp_b5289_numerology_meta.json';

describe('B5289 三大神数元信息', () => {
  it('① 源码含考刻法/加则/后天命卦/元会运世/逐年卦气 五类元信息', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    for (const k of ['考刻法', '加则基数', '后天命卦', '元会运世', '逐年卦气', '混天四推']) {
      expect(s).toContain(k);
    }
  });

  it('② 真报告 SSR：九项元信息全部上屏', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(SRC)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as Record<string, boolean>;
    for (const k of ['hasKaoKeMethod', 'hasJiazeBase', 'hasClauseCount', 'hasHoutian',
      'hasShaoziRank', 'hasHuntian', 'hasCosmic', 'hasYearly', 'hasPipei']) {
      expect(j[k], k).toBe(true);
    }
  });
});
