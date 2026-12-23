import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { judgeWuxingChangsheng, assessLiShengWang } from '../../src/engine/qizheng/qizheng_guanxing_mifa';

/**
 * B3355 — 果老《观星要诀》第十五线「利生旺」实装
 *
 * 语证（zhangguo_xingzong L1136）：
 *  「凡身命度主要居长生之地，帝旺之宫，倘命立败宫，身度主飞入死绝不得地，贫贱的矣。」
 *  「宫身度主旺生乡，名利重重，坐庙堂；若见空亡临败地，贫穷、夭折、绝三纲。」
 *
 * 口径：命度主五行 → 十二长生（通行表，土长生申）判命宫支 / 身宫支：
 *  长生/临官/帝旺 → 吉注；沐浴（败）/病/死/绝 → 凶注；其余不注。
 * 诚实登记：土长生「申/寅」两说取申；「败地+空亡」叠加需空亡域联动（未做）。
 */

const SRC = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_guanxing_mifa.ts'), 'utf8');

describe('B3355 利生旺（观星要诀第 15 线）', () => {
  it('锁1：五行十二长生通行表——五行长生态与关键位', () => {
    expect(judgeWuxingChangsheng('木', '亥')).toBe('长生');
    expect(judgeWuxingChangsheng('木', '卯')).toBe('帝旺');
    expect(judgeWuxingChangsheng('木', '午')).toBe('死');
    expect(judgeWuxingChangsheng('火', '寅')).toBe('长生');
    expect(judgeWuxingChangsheng('金', '巳')).toBe('长生');
    expect(judgeWuxingChangsheng('水', '申')).toBe('长生');
    expect(judgeWuxingChangsheng('土', '申')).toBe('长生');
    expect(judgeWuxingChangsheng('木', '子')).toBe('沐浴'); // 败宫
    expect(judgeWuxingChangsheng('', '子')).toBeNull();
  });

  it('锁2：吉态——命宫长生 / 身宫帝旺 → 名利重重', () => {
    const r = assessLiShengWang('木', '亥', '卯');
    expect(r).toHaveLength(2);
    for (const n of r) {
      expect(n.rule).toBe('利生旺');
      expect(n.verdict).toContain('名利重重');
      expect(n.quote).toContain('长生之地');
    }
  });

  it('锁3：凶态——命立败宫 / 身入死绝 → 贫贱夭折之戒', () => {
    const bad = assessLiShengWang('木', '子', '午');
    expect(bad).toHaveLength(2);
    expect(bad[0].verdict).toContain('败宫');
    expect(bad[0].quote).toContain('命立败宫');
    expect(bad[1].verdict).toContain('死绝');
  });

  it('锁4：中性态不注（冠带/衰/墓/胎/养）', () => {
    // 木：冠带=丑、衰=辰、墓=未、胎=酉、养=戌（巳=病属凶态）
    for (const b of ['丑', '辰', '未', '酉', '戌']) {
      expect(assessLiShengWang('木', b, ''), b).toHaveLength(0);
    }
  });

  it('锁5：主引擎已接线且头注更新为 16 线（防文档/实现再次脱节）', () => {
    expect(SRC).toContain('assessLiShengWang(chart.mingDuRuler, chart.mingGongName, chart.shenGongName)');
    expect(SRC).toContain('扩到 **19 线**');
    expect(SRC).toContain('利生旺 / 逢死绝 / 考伏逆（17）');
    expect(SRC).toContain('利生旺 / 逢死绝 / 考伏逆（17）');
  });
});
