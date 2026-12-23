/**
 * B4512 —— 导出/报告模式补上「紫微流年叠宫 / 十二神 / 借星」与「八字三元年命」
 *
 * 由来：用户反馈「前端展示不够」——但**导出（PDF/报告模式）也是展示面**。
 * 面板上 B4502 加的四块，导出里原本一块都没有。
 * 判据：①复用面板同一批纯函数（不写第二套）；②真报告渲染出标题与内容；③无报告时不产空标题。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';
import { buildSectionBlocks } from '../../src/utils/report_section_content';

const SRC = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');

describe('B4512 导出：紫微流年叠宫/十二神/借星 + 三元年命', () => {
  it('① 复用面板纯函数（不另写一套），且四块标题都在源码里', () => {
    expect(SRC).toContain("from '../components/panels/ziwei/transit_overlay.ts'");
    expect(SRC).toContain('describeTransitOverlay(');
    expect(SRC).toContain('twelveGodRows(');
    expect(SRC).toContain('describeBorrowStar(');
    expect(SRC).toContain('流年/流月叠宫');
    expect(SRC).toContain('流曜落宫');
    expect(SRC).toContain('流年十二神落宫');
    expect(SRC).toContain('借星安宫');
    expect(SRC).toContain('三元年命');
  });

  it('② 真报告渲染：紫微段出现叠宫/十二神，八字段出现三元年命', () => {
    const report: any = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male');
    const def = (id: string, componentKey: string) => ({ id, title: id, category: 'mingli', componentKey, defaultEnabled: true, estimatedPages: 1 });
    // 与既有 `report_section_content.test.ts` 同款入参形状（mingli/yang/yin 三槽 + sections[].bodyHtml）
    const blocksOf = (key: string) => buildSectionBlocks({
      sections: [def(key, key)],
      mingli: { report },
      yang: { data: null },
      yin: { data: null },
    } as never).map((b: any) => String(b.bodyHtml ?? '')).join(String.fromCharCode(10));

    const ziwei = blocksOf('ziwei');
    expect(ziwei).toContain('流年/流月叠宫');
    expect(ziwei).toMatch(/十二神落宫|流曜落宫/);
    const bazi = blocksOf('bazi');
    expect(bazi).toContain('三元年命');
    expect(bazi).toMatch(/禄元|命元|身元/);
  });

  it('③ 反证：没有 ziweiTransit / sanyuan 时不硬造标题', () => {
    const bare: any = { ziweiChart: { palaces: [{ name: '命宫', dizhi: '寅', mainStars: ['紫微'], auxStars: [], shaStars: [], sihua: [], brightness: '庙' }] } };
    const blocks = buildSectionBlocks({
      sections: [{ id: 'ziwei', title: 'ziwei', category: 'mingli', componentKey: 'ziwei', defaultEnabled: true, estimatedPages: 1 }],
      mingli: { report: bare },
      yang: { data: null },
      yin: { data: null },
    } as never);
    const html = blocks.map((b: any) => String(b.html ?? '')).join('\n');
    expect(html).not.toContain('流年十二神落宫');
    expect(html).not.toContain('借星安宫');
  });
});
