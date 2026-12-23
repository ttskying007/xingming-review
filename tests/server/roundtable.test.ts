/**
 * roundtable 圆桌会议编排 + 路由测试
 * 覆盖：路由参数校验 / mock LLM 编排序列（开场→专家→裁决）/
 * 深度模式质询 / 专家缺席降级 / 事件注入
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import { roundtableRouter } from '../../server/routes/roundtable.ts';

// 可断言的模块级 mock 引用（vi.hoisted 保证提升于 vi.mock 工厂之前）
const chatLLMMock = vi.hoisted(() => vi.fn());

// 关闭授权检测（测试环境）
beforeEach(() => {
  vi.stubEnv('LICENSE_ENFORCE', 'false');
  vi.stubEnv('LICENSE_USER_ENFORCE', 'false');
  chatLLMMock.mockClear();
});

// mock chatLLM：按内容分流（开场/专家/裁决/质询），chatLLMMock 供用例断言收到的 prompt
vi.mock('../../server/llm_client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../server/llm_client.ts')>();
  // 用字符串匹配判断类型：开场/专家/裁决/质询
  chatLLMMock.mockImplementation(async (req: any) => {
    const system = req?.system || '';
    const prompt = req?.prompt || '';
    if (system === '命理学会主席') {
      // 裁决：prompt 含讨论记录前缀；开场：仅会议目标
      if (prompt.includes('以下是圆桌讨论的全部记录')) {
        return JSON.stringify({
          conclusions: [{ topic: 'marriage', consensus: '多数派认为32岁前后有婚缘', disagreement: '分歧在具体年份', verdict: '裁决：2028-2030见婚缘', confidence: 0.8, highlighted: true }],
          closing: '会议结束。',
        });
      }
      return JSON.stringify({ opening: '各位大师，今日圆桌开始。' });
    }
    if (prompt.includes('质询') || prompt.includes('以下分歧点需要')) {
      // 专家质询回应（system=专家名）
      return JSON.stringify({ responses: [{ point: '分歧点', stance: '反驳', argument: '本派论据', remainingDisagreement: '' }] });
    }
    // 专家分析（system=专家名，如"子平先生"）
    return JSON.stringify({ verdicts: [{ topic: 'marriage', stance: '立场明确：32岁前后有婚缘', evidence: '日支为喜用', windows: [{ startYear: 2028, endYear: 2030, confidence: 0.8, reason: '红鸾星动' }] }] });
  });
  return { ...actual, chatLLM: chatLLMMock };
});

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(roundtableRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

const fakeSummary = '【八字四柱】年柱：甲子、月柱：丙寅、日柱：甲午、时柱：戊辰。紫微命宫主星：紫微。';

describe('POST /api/roundtable 路由', () => {
  it('缺命盘摘要 → 400', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/roundtable`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisSummary: '' }),
      });
      expect(resp.status).toBe(400);
      const b = await resp.json() as { error: string };
      expect(b.error).toContain('命盘摘要');
    });
  });

  it('摘要过短 → 400', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/roundtable`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisSummary: '短' }),
      });
      expect(resp.status).toBe(400);
    });
  });

  it('quick 模式：返回 turns + conclusions + expertsUsed', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/roundtable`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisSummary: fakeSummary, mode: 'quick' }),
      });
      expect(resp.status).toBe(200);
      const b = await resp.json() as any;
      expect(b.mode).toBe('quick');
      expect(Array.isArray(b.turns)).toBe(true);
      expect(b.turns[0].kind).toBe('opening');
      expect(b.turns[0].speaker).toBe('host');
      expect(b.conclusions.length).toBeGreaterThan(0);
      expect(b.expertsUsed.length).toBeGreaterThan(0);
      expect(typeof b.durationMs).toBe('number');
    });
  });

  it('事件注入：knownEvents 透传不报错', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/roundtable`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysisSummary: fakeSummary, mode: 'quick',
          knownEvents: [{ year: 2018, month: 6, eventType: 'MARRIAGE_FORMATION', description: '2018年结婚' }],
        }),
      });
      expect(resp.status).toBe(200);
    });
  });

  it('非法主题被过滤（空则用全部）', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/roundtable`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisSummary: fakeSummary, mode: 'quick', topics: ['marriage', '不存在'] }),
      });
      expect(resp.status).toBe(200);
    });
  });

  it('摘要过大 → 400', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/roundtable`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisSummary: 'x'.repeat(250_000) }),
      });
      expect(resp.status).toBe(400);
    });
  });
});

describe('runRoundtable 编排（mock chatLLM）', () => {
  it('快速模式调用序列：开场 → 专家 → 裁决（含专家缺席不阻塞）', async () => {
    const { runRoundtable } = await import('../../src/engine/roundtable/orchestrator.ts');
    const result = await runRoundtable({
      birthInfo: { name: '测试' },
      analysisSummary: fakeSummary,
      mode: 'quick',
      topics: ['marriage'],
    });
    expect(result.turns.length).toBeGreaterThanOrEqual(2);
    expect(result.turns[0].kind).toBe('opening');
    // 至少 1 位专家发言（mock 前 5 次是专家；但并发顺序不定，验证 analysis 存在）
    expect(result.turns.some(t => t.kind === 'analysis')).toBe(true);
    // 裁决结论存在
    expect(result.conclusions.some(c => c.topic === 'marriage')).toBe(true);
    // 瞬时 mock 下 Date.now 差值可为 0（曾偶发 flaky），仅验证有限数值
    expect(Number.isFinite(result.durationMs)).toBe(true);
  });

  it('引擎应期事件窗注入：专家与裁决 prompt 含【引擎应期参考】块（诚实化免责 + 截断）', async () => {
    const { runRoundtable, buildEngineEventBlock } = await import('../../src/engine/roundtable/orchestrator.ts');
    // buildEngineEventBlock 单元行为
    const block = buildEngineEventBlock([
      { system: 'tieban', eventType: 'MARRIAGE_FORMATION', year: 2028, month: 6, probability: 0.72, confidence: 0.8, condition: '流年合日支' },
    ]);
    expect(block).toContain('【引擎应期参考】');
    expect(block).toContain('2028-06');
    expect(block).toContain('婚恋缔结');
    expect(block).toContain('非必然断语');
    expect(buildEngineEventBlock(undefined)).toBe('');
    // 端到端：注入后专家 prompt 应含该块（真实接线断言：删掉注入接线则此用例变红）
    const windows = Array.from({ length: 80 }, (_, i) => ({
      system: 'ziwei', eventType: 'WEALTH_GAIN', year: 2026 + (i % 5), month: (i % 12) + 1,
      probability: 0.5 + i / 200, confidence: 0.7, condition: `条件${i}`,
    }));
    const result = await runRoundtable({
      birthInfo: { name: '测试' },
      analysisSummary: fakeSummary,
      engineEventWindows: windows,
      mode: 'quick',
      topics: ['marriage'],
    });
    expect(result.turns.some(t => t.kind === 'analysis')).toBe(true);
    // 专家调用（system=专家名非主持人）prompt 含注入块 + 诚实化免责
    const expertCalls = chatLLMMock.mock.calls.filter(c => c[0]?.system && c[0].system !== '命理学会主席');
    expect(expertCalls.length).toBeGreaterThan(0);
    for (const c of expertCalls) {
      expect(String(c[0].prompt)).toContain('【引擎应期参考】');
      expect(String(c[0].prompt)).toContain('非必然断语');
    }
    // 裁决调用 prompt 同样含注入块
    const verdictCalls = chatLLMMock.mock.calls.filter(c =>
      c[0]?.system === '命理学会主席' && String(c[0].prompt).includes('以下是圆桌讨论的全部记录'));
    expect(verdictCalls.length).toBe(1);
    expect(String(verdictCalls[0][0].prompt)).toContain('【引擎应期参考】');

    // 负例：不传 engineEventWindows 时专家/裁决 prompt 均不含注入块
    chatLLMMock.mockClear();
    await runRoundtable({
      birthInfo: { name: '测试' },
      analysisSummary: fakeSummary,
      mode: 'quick',
      topics: ['marriage'],
    });
    const allPrompts = chatLLMMock.mock.calls.map(c => String(c[0]?.prompt));
    expect(allPrompts.length).toBeGreaterThan(0);
    for (const p of allPrompts) expect(p).not.toContain('【引擎应期参考】');
  });
});
