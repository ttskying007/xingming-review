import { describe, it, expect } from 'vitest';
import { organizeMiscStars, MISC_GROUP_LABELS } from '../../src/engine/ziwei/misc_star_presenter';

describe('organizeMiscStars', () => {
  it('杂曜分组：吉曜（恩光/红鸾）归吉组，凶曜（天刑/天哭）归凶组，地空归未知组（数据源无空亡定义）', () => {
    const groups = organizeMiscStars(['天刑', '天姚', '恩光', '红鸾', '地空', '天哭']);
    const ji = groups.find(g => g.group === 'ji')?.stars ?? [];
    const xiong = groups.find(g => g.group === 'xiong')?.stars ?? [];
    expect(ji).toEqual(expect.arrayContaining(['恩光', '红鸾']));
    expect(xiong).toEqual(expect.arrayContaining(['天刑', '天哭']));
    expect(groups.some(g => g.stars.includes('地空'))).toBe(true);
    expect(MISC_GROUP_LABELS[groups[0].group]).toBeTruthy();
  });

  it('未收录星名归入未知组且不崩溃（地空非空亡系，亦归未知）', () => {
    const groups = organizeMiscStars(['虚构星X', '地空']);
    const unknown = groups.find(g => g.group === 'unknown')?.stars ?? [];
    expect(unknown).toEqual(expect.arrayContaining(['虚构星X', '地空']));
  });

  it('空数组 → 空分组', () => {
    const groups = organizeMiscStars([]);
    expect(groups).toHaveLength(0);
  });
});
