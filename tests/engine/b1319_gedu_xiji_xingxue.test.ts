/**
 * B1319 永久测试：星学大成十二宫各度喜忌说登记
 * 语源：docs/gj/txt/xingxue_dacheng.txt @45002。
 */
import { describe, it, expect } from 'vitest';
import { XINGXUE_GEDU_XIJI, getDuxiEntry } from '../../src/engine/qizheng/qizheng_gedu_xiji_xingxue';

const PALACES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

describe('B1319 十二宫各度喜忌说登记', () => {
  it('十二宫全覆盖 41 条度段条款，锚句照录', () => {
    expect(XINGXUE_GEDU_XIJI).toHaveLength(41);
    expect(new Set(XINGXUE_GEDU_XIJI.map((e) => e.palace))).toEqual(new Set(PALACES));
    expect(getDuxiEntry('子', '女土', '初二度至十一度')?.quote).toContain('火罗为恩');
    expect(getDuxiEntry('亥', '室火', '')?.note).toContain('木正垣');
    expect(getDuxiEntry('戌', '娄金', '')?.quote).toContain('娄金火垣');
  });

  it('跨宫度段照录不归位：尾火见卯段/氐土见辰段/奎木见亥段', () => {
    expect(XINGXUE_GEDU_XIJI.some((e) => e.palace === '卯' && e.mansion === '尾火')).toBe(true);
    expect(XINGXUE_GEDU_XIJI.some((e) => e.palace === '辰' && e.mansion === '氐土')).toBe(true);
    expect(XINGXUE_GEDU_XIJI.some((e) => e.palace === '亥' && e.mansion === '奎木')).toBe(true);
  });

  it('存疑段照录不补：午宫宿名疑脱/胃土段重叠/璧=壁', () => {
    expect(getDuxiEntry('午', '星月', '')?.note).toContain('存疑');
    expect(getDuxiEntry('酉', '胃土', '十二度至十五度')?.note).toContain('不仲裁');
    expect(getDuxiEntry('亥', '壁水', '初度至九度')?.quote).toContain('璧');
  });

  it('B1322 命海主源校勘：防=會得证/心月异文/两源同文讹脱注记', () => {
    expect(getDuxiEntry('酉', '胃土', '初度至十三度')?.corroboration).toContain('會');
    expect(getDuxiEntry('卯', '星月', '初度至六度')?.corroboration).toContain('心月');
    expect(getDuxiEntry('午', '星月', '')?.corroboration).toContain('两源同文');
    expect(getDuxiEntry('巳', '翼火', '')?.corroboration).toContain('两源同文');
    expect(getDuxiEntry('寅', '尾火', '三度至十七度')?.corroboration).toContain('四度');
    expect(getDuxiEntry('亥', '壁水', '初度至九度')?.corroboration).toContain('不仲裁');
    // 无异文宫不填
    expect(getDuxiEntry('子', '女土', '初二度至十一度')?.corroboration).toBeUndefined();
  });

  it('纯标注（红线 3/4）：无 check/hit 字段', () => {
    for (const e of XINGXUE_GEDU_XIJI) {
      expect('check' in e).toBe(false);
      expect('hit' in e).toBe(false);
      expect(e.note.length).toBeGreaterThan(4);
    }
  });
});
