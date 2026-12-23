/**
 * B4484 —— 紫微「夹照」修好了引擎，但**交互面板里看不到**（只在导出区）
 *
 * B4473 让 `ziweiJiazhao` 从恒空变成 12 宫全算（《全书》「合照不如夹」），
 * 但读者只有**导出 PDF** 时才看得到 —— 面板（`ZiweiPanel`）里没有这一块。
 * 这正是本仓反复记的那条：**"数据到了" ≠ "用户看见了"**（B3813/B4235）。
 *
 * 处置：面板在「格局识别」下方新增「夹照（前后两宫）」卡，显示**命宫**那条：
 * 前/后宫名、夹照分 vs 三方分、以谁为主、《全书》原文摘要；无数据时**明说**"本次报告未包含夹照分析"。
 *
 * 判据：①源码接线（读取 `report.ziweiJiazhao`、找 `palace === '命宫'`、两处 testid）；
 * ②**反证**：无数据分支必须存在（不许把"没算"显示成 0 分）；③展示内容含《全书》锚点句；
 * ④**真机渲染**（缺证据文件则 skip）：面板出现 `ziwei_jiazhao` 且文本含"夹照分/三方分"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = fs.readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf8');

describe('B4484 紫微面板补「夹照」块', () => {
  it('① 接线：读 report.ziweiJiazhao 并取命宫', () => {
    expect(PANEL).toContain('report.ziweiJiazhao');
    expect(PANEL).toContain("j.palace === '命宫'");
    expect(PANEL).toContain('data-testid="ziwei_jiazhao"');
    expect(PANEL).toContain('data-testid="ziwei_jiazhao_missing"');
  });

  it('② 反证：无数据分支存在（不许显示成 0 分）', () => {
    expect(PANEL).toContain('本次报告未包含夹照分析');
    // 有数据时也必须显示"夹照分/三方分"两个维度（不许只给一个总分）
    expect(PANEL).toContain('夹照分：');
    expect(PANEL).toContain('三方分：');
  });

  it('③ 展示内容含《全书》锚点句（论证可追溯）', () => {
    expect(PANEL).toContain('正照不如拱照，合照不如夹');
  });

  it('④ 真机渲染证据（缺文件则 skip）', () => {
    const p = 'docs/evidence/_tmp_b4484_ziwei_jiazhao_ui.json';
    if (!fs.existsSync(p)) return;
    const e = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(e.ok).toBe(true);
    expect(Number(e.found)).toBeGreaterThanOrEqual(1);
    expect(String(e.text)).toContain('夹照');
    expect(String(e.text)).toContain('三方分');
    expect(e.pageErrors).toEqual([]);
  });
});
