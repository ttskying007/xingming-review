/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极条文端到端显示验证测试
 *
 * 模拟完整数据流：
 *   processor.ts 构建 report → report.huangjiResult → NumerologySection 渲染条件
 *
 * 验证 matchedClauses 从引擎到前端的完整传递链路无丢失。
 */

import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 60000 });

describe('皇极条文端到端显示验证', () => {
  // ── Step 1: 模拟 processor.ts 构建 report.huangjiResult ──

  it('processor构建的huangjiResult应包含matchedClauses', async () => {
    // 模拟 runHuangji 的调用方式（与 processor.ts 第244行一致）
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');

    const birthDate = new Date(1990, 5, 15, 8, 30); // 1990-06-15 08:30
    const huangjiResult = calculateHuangji(
      {
        year: birthDate.getFullYear(),
        month: birthDate.getMonth() + 1,
        day: birthDate.getDate(),
        hour: birthDate.getHours(),
      },
      new Date().getFullYear(),
    );

    console.log('[e2e] Step1 - calculateHuangji完成');
    console.log(`[e2e]   natalGua: ${huangjiResult.natalGua}`);
    console.log(`[e2e]   annualGua: ${huangjiResult.annualGua}`);
    console.log(`[e2e]   matchedClauses exists: ${huangjiResult.matchedClauses !== undefined}`);
    console.log(`[e2e]   matchedClauses length: ${huangjiResult.matchedClauses?.length ?? 0}`);

    // 验证 huangjiResult 结构完整
    expect(huangjiResult).toBeDefined();
    expect(huangjiResult.natalGua).toBeTruthy();
    expect(huangjiResult.annualGua).toBeTruthy();
    expect(huangjiResult.matchedClauses).toBeDefined();
    expect(Array.isArray(huangjiResult.matchedClauses)).toBe(true);
    expect(huangjiResult.matchedClauses!.length).toBeGreaterThan(0);
  });

  // ── Step 2: 模拟 report 对象传递（processor.ts → ReportLayout.tsx） ──

  it('report.huangjiResult在传递过程中matchedClauses不丢失', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');

    const birthDate = new Date(1990, 5, 15, 8, 30);
    const huangjiResult = calculateHuangji(
      {
        year: birthDate.getFullYear(),
        month: birthDate.getMonth() + 1,
        day: birthDate.getDate(),
        hour: birthDate.getHours(),
      },
      new Date().getFullYear(),
    );

    // 模拟 processor.ts 组装 report（第394行）
    const report = {
      huangjiResult,
      // 其他字段省略
    };

    // 模拟 ReportLayout.tsx 解构（第110行）
    const extractedHuangjiResult = report.huangjiResult;

    console.log('[e2e] Step2 - report传递后解构');
    console.log(`[e2e]   extractedHuangjiResult exists: ${extractedHuangjiResult !== undefined}`);
    console.log(`[e2e]   matchedClauses length: ${extractedHuangjiResult?.matchedClauses?.length ?? 0}`);

    // 验证传递后数据完整
    expect(extractedHuangjiResult).toBeDefined();
    expect(extractedHuangjiResult.matchedClauses).toBeDefined();
    expect(extractedHuangjiResult.matchedClauses!.length).toBeGreaterThan(0);

    // 验证引用一致（未被深拷贝丢失）
    expect(extractedHuangjiResult.matchedClauses).toBe(huangjiResult.matchedClauses);
  });

  // ── Step 3: 模拟 NumerologySection → HuangjiColumn 渲染条件 ──

  it('HuangjiColumn渲染条件应正确触发条文显示', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');

    const birthDate = new Date(1990, 5, 15, 8, 30);
    const huangjiResult = calculateHuangji(
      {
        year: birthDate.getFullYear(),
        month: birthDate.getMonth() + 1,
        day: birthDate.getDate(),
        hour: birthDate.getHours(),
      },
      new Date().getFullYear(),
    );

    // 模拟 ReportLayout → NumerologySection props 传递
    const result = huangjiResult; // HuangjiColumn 的 props: result?: HuangjiResult

    console.log('[e2e] Step3 - HuangjiColumn渲染条件检查');

    // HuangjiColumn 第446行: if (!result) → 不应触发"暂无数据"
    expect(result).toBeTruthy();
    console.log(`[e2e]   result非空: ✓ (不会显示"暂无数据")`);

    // NumerologySection 第554行渲染条件:
    // {result.matchedClauses && result.matchedClauses.length > 0 && (...)}
    const shouldRenderClauses = result.matchedClauses && result.matchedClauses.length > 0;
    console.log(`[e2e]   matchedClauses truthy: ${!!result.matchedClauses}`);
    console.log(`[e2e]   matchedClauses.length > 0: ${(result.matchedClauses?.length ?? 0) > 0}`);
    console.log(`[e2e]   渲染条件结果: ${!!shouldRenderClauses}`);

    expect(shouldRenderClauses).toBeTruthy();

    // 验证 ClauseList 接收到的数据格式（第558-562行映射）
    const clauseListData = result.matchedClauses!.map((c) => ({
      id: c.clauseId,
      text: c.clauseText,
      extra: `${c.guaSource} · 置信${(c.confidence * 100).toFixed(0)}%`,
    }));

    console.log(`[e2e]   ClauseList接收 ${clauseListData.length} 条数据:`);
    for (const item of clauseListData) {
      console.log(`[e2e]     id=${item.id}, text="${item.text.substring(0, 25)}...", extra="${item.extra}"`);
    }

    expect(clauseListData.length).toBeGreaterThan(0);
    for (const item of clauseListData) {
      expect(item.id).toBeGreaterThanOrEqual(14001);
      expect(item.id).toBeLessThanOrEqual(20143);
      expect(item.text).toBeTruthy();
      expect(item.extra).toBeTruthy();
    }

    // 验证 contextReading 渲染（第564-570行）
    const contextReadings = result.matchedClauses!.slice(0, 3).map((c) => c.contextReading);
    console.log(`[e2e]   contextReading条数: ${contextReadings.length}`);
    for (let i = 0; i < contextReadings.length; i++) {
      console.log(`[e2e]     [${i}] "${contextReadings[i].substring(0, 40)}..."`);
      expect(contextReadings[i]).toBeTruthy();
      expect(contextReadings[i].length).toBeGreaterThan(10);
    }
  });

  // ── Step 4: 多算例端到端验证 ──

  it('多个不同出生数据的完整e2e链路均能显示条文', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');

    const testCases = [
      { label: '1984男', year: 1984, month: 2, day: 15, hour: 12 },
      { label: '1990女', year: 1990, month: 6, day: 15, hour: 8 },
      { label: '2000男', year: 2000, month: 1, day: 1, hour: 12 },
      { label: '1975女', year: 1975, month: 11, day: 20, hour: 4 },
      { label: '2010男', year: 2010, month: 8, day: 25, hour: 16 },
    ];

    let passCount = 0;
    for (const tc of testCases) {
      const birthDate = new Date(tc.year, tc.month - 1, tc.day, tc.hour, 0);
      const huangjiResult = calculateHuangji(
        {
          year: birthDate.getFullYear(),
          month: birthDate.getMonth() + 1,
          day: birthDate.getDate(),
          hour: birthDate.getHours(),
        },
        new Date().getFullYear(),
      );

      // 模拟完整链路
      const report = { huangjiResult };
      const result = report.huangjiResult;
      const shouldRender = result && result.matchedClauses && result.matchedClauses.length > 0;

      if (shouldRender) {
        passCount++;
        console.log(`[e2e] ${tc.label}: ✓ ${result.matchedClauses!.length}条 | IDs=[${result.matchedClauses!.map(m => m.clauseId).join(',')}]`);
      } else {
        console.log(`[e2e] ${tc.label}: ✗ matchedClauses=${JSON.stringify(result?.matchedClauses)}`);
      }

      expect(shouldRender, `${tc.label} 应显示条文`).toBeTruthy();
    }

    console.log(`[e2e] ${passCount}/${testCases.length} 个算例全部通过端到端验证`);
    expect(passCount).toBe(testCases.length);
  });

  // ── Step 5: 验证 runHuangji runner 输出 ──

  it('runHuangji runner输出与calculateHuangji一致包含matchedClauses', async () => {
    const { runHuangji } = await import('../../src/engine/runners/huangji_runner');

    const birthDate = new Date(1990, 5, 15, 8, 30);
    const runnerResult = runHuangji(birthDate);

    console.log('[e2e] Step5 - runHuangji runner输出');
    console.log(`[e2e]   huangjiResult exists: ${runnerResult.huangjiResult !== undefined}`);
    console.log(`[e2e]   matchedClauses length: ${runnerResult.huangjiResult?.matchedClauses?.length ?? 0}`);

    expect(runnerResult.huangjiResult).toBeDefined();
    expect(runnerResult.huangjiResult!.matchedClauses).toBeDefined();
    expect(runnerResult.huangjiResult!.matchedClauses!.length).toBeGreaterThan(0);

    const mc = runnerResult.huangjiResult!.matchedClauses!;
    console.log(`[e2e]   条文IDs: [${mc.map(m => m.clauseId).join(', ')}]`);
    for (const m of mc) {
      expect(m.clauseId).toBeGreaterThanOrEqual(14001);
      expect(m.clauseId).toBeLessThanOrEqual(20143);
      expect(m.clauseText.length).toBeGreaterThan(0);
    }
  });

  // ── Step 6: NumerologyPanel 数据消费验证 ──

  it('NumerologyPanel接收的huangjiResult包含完整的matchedClauses渲染数据', async () => {
    const { runHuangji } = await import('../../src/engine/runners/huangji_runner');

    const birthDate = new Date(1990, 5, 15, 8, 30);
    const { huangjiResult } = runHuangji(birthDate);

    console.log('[e2e] Step6 - NumerologyPanel数据消费验证');

    // NumerologyPanel 皇极列的渲染条件：
    // 1. huangjiResult 非空（第274行: !huangjiResult → EmptyColumn）
    expect(huangjiResult).toBeDefined();
    console.log(`[e2e]   huangjiResult非空: ✓`);

    // 2. matchedClauses 存在且非空（新增渲染块条件）
    const mc = huangjiResult!.matchedClauses;
    expect(mc).toBeDefined();
    expect(Array.isArray(mc)).toBe(true);
    expect(mc!.length).toBeGreaterThan(0);
    console.log(`[e2e]   matchedClauses.length=${mc!.length}: ✓`);

    // 3. 验证每条条文包含 NumerologyPanel 渲染所需的全部字段
    for (const clause of mc!) {
      // ClauseItem 需要: clauseId, clauseText, guaSource
      expect(clause.clauseId).toBeGreaterThanOrEqual(14001);
      expect(clause.clauseId).toBeLessThanOrEqual(20143);
      expect(clause.clauseText).toBeTruthy();
      expect(typeof clause.clauseText).toBe('string');
      expect(clause.guaSource).toBeTruthy();
      // 置信度显示需要: confidence
      expect(clause.confidence).toBeGreaterThan(0);
      expect(clause.confidence).toBeLessThanOrEqual(1);
      // contextReading 解读区
      expect(clause.contextReading).toBeTruthy();
      expect(typeof clause.contextReading).toBe('string');
      expect(clause.contextReading.length).toBeGreaterThan(10);
    }

    // 4. 模拟 NumerologyPanel 条文渲染输出
    const renderedClauses = mc!.map(clause => ({
      id: clause.clauseId,
      source: clause.guaSource,
      text: clause.clauseText,
      confidence: `${(clause.confidence * 100).toFixed(0)}%`,
      reading: clause.contextReading,
    }));

    console.log(`[e2e]   NumerologyPanel将渲染 ${renderedClauses.length} 条条文:`);
    for (const rc of renderedClauses) {
      console.log(`[e2e]     #${rc.id} | ${rc.source} | ${rc.confidence} | "${rc.text.substring(0, 20)}..."`);
    }

    expect(renderedClauses.length).toBeGreaterThan(0);
  });

  // ── Step 7: NumerologySection 渲染数据验证 ──

  it('NumerologySection接收的huangjiResult包含matchedClauses（报告视图）', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');

    const huangjiResult = calculateHuangji(
      { year: 1990, month: 6, day: 15, hour: 8 },
      new Date().getFullYear(),
    );

    console.log('[e2e] Step7 - NumerologySection渲染数据验证（报告视图）');

    // NumerologySection → HuangjiColumn props: result?: HuangjiResult
    const result = huangjiResult;

    // 第446行: if (!result) → 不触发"暂无数据"
    expect(result).toBeTruthy();
    console.log(`[e2e]   result非空: ✓`);

    // 第554行: result.matchedClauses && result.matchedClauses.length > 0
    const renderCondition = result.matchedClauses && result.matchedClauses.length > 0;
    expect(renderCondition).toBeTruthy();
    console.log(`[e2e]   渲染条件(matchedClauses.length>0): ✓`);

    // 第558行: ClauseList映射
    const clauseListItems = result.matchedClauses!.map(c => ({
      id: c.clauseId,
      text: c.clauseText,
      extra: `${c.guaSource} · 置信${(c.confidence * 100).toFixed(0)}%`,
    }));
    expect(clauseListItems.length).toBeGreaterThan(0);

    // 第564行: contextReading渲染
    const contextItems = result.matchedClauses!.slice(0, 3);
    expect(contextItems.length).toBeGreaterThan(0);
    for (const item of contextItems) {
      expect(item.contextReading).toBeTruthy();
    }

    console.log(`[e2e]   ClauseList: ${clauseListItems.length}条`);
    console.log(`[e2e]   contextReading: ${contextItems.length}条`);
    console.log(`[e2e]   第一条: #${clauseListItems[0].id} "${clauseListItems[0].text.substring(0, 25)}..."`);
  });

  // ── Step 8: NumerologyPanel 源码静态分析（回归保护） ──

  it('NumerologyPanel.tsx源码必须包含matchedClauses渲染逻辑（回归保护）', async () => {
    const fs = await import('fs');
    const path = await import('path');

    const panelPath = path.resolve(__dirname, '../../src/components/panels/NumerologyPanel.tsx');
    const sourceCode = fs.readFileSync(panelPath, 'utf-8');

    console.log('[e2e] Step8 - NumerologyPanel.tsx 源码静态分析');

    // 必须包含 matchedClauses 引用
    const hasMatchedClauses = sourceCode.includes('matchedClauses');
    console.log(`[e2e]   包含 matchedClauses 引用: ${hasMatchedClauses}`);
    expect(hasMatchedClauses, 'NumerologyPanel.tsx 必须引用 matchedClauses').toBe(true);

    // 必须包含 matchedClauses 长度判断（渲染条件）
    const hasLengthCheck = /matchedClauses.*\.length\s*>\s*0/.test(sourceCode);
    console.log(`[e2e]   包含 matchedClauses.length > 0 判断: ${hasLengthCheck}`);
    expect(hasLengthCheck, 'NumerologyPanel.tsx 必须包含 matchedClauses.length > 0 渲染条件').toBe(true);

    // 必须包含 clauseText 渲染
    const hasClauseText = sourceCode.includes('clauseText');
    console.log(`[e2e]   包含 clauseText 渲染: ${hasClauseText}`);
    expect(hasClauseText, 'NumerologyPanel.tsx 必须渲染 clauseText').toBe(true);

    // 必须包含 guaSource 渲染
    const hasGuaSource = sourceCode.includes('guaSource');
    console.log(`[e2e]   包含 guaSource 渲染: ${hasGuaSource}`);
    expect(hasGuaSource, 'NumerologyPanel.tsx 必须渲染 guaSource').toBe(true);

    // 必须包含 contextReading 渲染
    const hasContextReading = sourceCode.includes('contextReading');
    console.log(`[e2e]   包含 contextReading 渲染: ${hasContextReading}`);
    expect(hasContextReading, 'NumerologyPanel.tsx 必须渲染 contextReading').toBe(true);

    // 必须包含置信度显示
    const hasConfidence = sourceCode.includes('confidence');
    console.log(`[e2e]   包含 confidence 置信度显示: ${hasConfidence}`);
    expect(hasConfidence, 'NumerologyPanel.tsx 必须显示 confidence 置信度').toBe(true);
  });
});
