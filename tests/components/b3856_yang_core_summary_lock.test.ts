/**
 * B3856 — 阳宅面板「宅盘速览」：把决策级字段从"通用表格"里提出来
 *
 * B3843 的三态审计：阳宅 19 个流派共 **74 个 `details` 字段**，60 个只有通用表格。
 * 其中用户最先要看的四项恰好都在里面：**坐向 / 宅卦(`bazhai.houseGua`) / 命卦(`bazhai.mingGua`) /
 * 河洛卦线(`heluo.sittingGua → facingGua`)** —— 面板里此前连"宅卦""坐向"字样都搜不到。
 *
 * 边界（重要）：本卡**不做任何计算**，只做"取哪几个字段 + 缺了怎么显示"，
 * 避免前端与引擎两套口径（引擎 `bazhai` 已经算好 `houseGua/mingGua`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildYangCoreSummary, formatOrientation } from '../../src/components/panels/yang/yang_core_summary';

const PANEL = fs.readFileSync('src/components/panels/yang/YangResultsPanel.tsx', 'utf8');

describe('B3856 宅盘速览', () => {
  it('锁1：四项都从既有 details 取（bazhai/heluo），不在前端重算', () => {
    const items = buildYangCoreSummary({
      sitting: '子',
      facing: '午',
      degree: 180,
      results: [
        { school: 'bazhai', details: { houseGua: '坎宅', mingGua: '震命', birthYear: 1990, gender: '男' } },
        { school: 'heluo', details: { sittingGua: '坎', facingGua: '离' } },
      ],
    });
    expect(items.map((i) => i.key)).toEqual(['orientation', 'houseGua', 'mingGua', 'heluo']);
    expect(items[0].value).toBe('坐子 向午（180°）');
    expect(items[1].value).toBe('坎宅');
    expect(items[2].value).toBe('震命');
    expect(items[3].value).toBe('坎（坐） → 离（向）');
  });

  it('锁2b：度数取整到 0.1°（实机曾渲染出 `12.62298583984375°`）', () => {
    expect(formatOrientation('癸', '丁', 12.62298583984375)).toBe('坐癸 向丁（12.6°）');
    expect(formatOrientation('子', '午', 180)).toBe('坐子 向午（180°）');
    expect(formatOrientation('子', '午', 359.96)).toBe('坐子 向午（360°）');
    expect(formatOrientation('子', '午', Number.NaN)).toBe('坐子 向午');
  });

  it('锁2：缺值不许写 `null°` / `未知`（宁可不显示）', () => {
    expect(formatOrientation('子', '午', null)).toBe('坐子 向午');
    expect(formatOrientation('子', '午', '')).toBe('坐子 向午');
    expect(formatOrientation('', '', null)).toBe('');
    const items = buildYangCoreSummary({
      sitting: '子',
      facing: '午',
      results: [{ school: 'bazhai', details: { houseGua: '未知', mingGua: '未知' } }],
    });
    expect(items.map((i) => i.key)).toEqual(['orientation']); // 不渲染"宅卦：未知"
  });

  it('锁3：流派结果缺失时只显示坐向（不崩、不占位）', () => {
    const items = buildYangCoreSummary({ sitting: '卯', facing: '酉', results: null });
    expect(items).toHaveLength(1);
    expect(items[0].key).toBe('orientation');
    expect(buildYangCoreSummary({ results: [] })).toEqual([]);
  });

  it('锁4：面板接线（data-testid + 只取 details，不引入新计算）', () => {
    expect(PANEL).toContain("import { buildYangCoreSummary } from './yang_core_summary';");
    expect(PANEL).toContain('data-testid="yang-core-summary"');
    expect(PANEL).toContain('🧭 宅盘速览');
    expect(PANEL).toContain('results: (report?.results ?? []).map((r) => ({ school: r.school, details: r.details as Record<string, unknown> | undefined }))');
  });
});
