/**
 * vision_assist AI 视觉辅助路由测试
 * 覆盖：extractVisionJson 解析（裸 JSON/围栏/杂文/非法）/
 * POST 端到端（mock visionChat → 结构化返回）/ 缺字段 400 / 未知 task 400 /
 * 视觉失败降级（degraded:true）
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import { visionRouter, extractVisionJson, relativeRidgelinesToLatLng } from '../../server/routes/vision_assist.ts';

// mock visionChat：默认成功返回 xue-confirm JSON
vi.mock('../../server/llm_client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../server/llm_client.ts')>();
  return {
    ...actual,
    visionChat: vi.fn().mockResolvedValue('```json\n{"xueOk":true,"confidence":0.85,"reason":"穴位位于山脚缓坡，前有明堂"}\n```'),
  };
});

/** 
 字面量（避免测试源码中出现裸换行） */
const BS_N = '\n';

// F6 鉴权隔离：测试环境关闭 LICENSE_ENFORCE/LICENSE_USER_ENFORCE（createAuthGuard 放行，
// 专注路由自身逻辑；鉴权行为本身由 authGuard 既有测试覆盖）
beforeAll(() => {
  vi.stubEnv('LICENSE_ENFORCE', 'false');
  vi.stubEnv('LICENSE_USER_ENFORCE', 'false');
});
afterAll(() => {
  vi.unstubAllEnvs();
});

/** 起临时 server 并返回 base URL */
async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use(visionRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

describe('extractVisionJson', () => {
  it('裸 JSON 解析', () => {
    expect(extractVisionJson('{"xueOk":true,"confidence":0.85}')).toEqual({ xueOk: true, confidence: 0.85 });
  });

  it('```json 围栏解析', () => {
    expect(extractVisionJson('```json\n{"xueOk":false,"confidence":0.3}\n```')).toEqual({ xueOk: false, confidence: 0.3 });
  });

  it('``` 无 json 标记', () => {
    expect(extractVisionJson('```\n{"xueOk":true}\n```')).toEqual({ xueOk: true });
  });

  it('前后杂文容忍', () => {
    expect(extractVisionJson('根据分析：\n```json\n{"xueOk":true}\n```\n(以上为AI判断)')).toEqual({ xueOk: true });
  });

  it('空/纯文字/非法 JSON 返回 null', () => {
    expect(extractVisionJson('')).toBeNull();
    expect(extractVisionJson('这只是一段文字')).toBeNull();
    expect(extractVisionJson('{invalid}')).toBeNull();
  });
});

describe('POST /api/vision/assist 端到端', () => {
  // 真实 1x1 PNG base64 96 字符 + 填充到 >100（路由要求长度≥100）
  const fakeImage = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='.padEnd(200, 'A');

  it('xue-confirm：mock visionChat 返回结构化结果', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/vision/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: fakeImage, task: 'xue-confirm' }),
      });
      expect(resp.status).toBe(200);
      const body = await resp.json() as { task: string; result: { xueOk: boolean; confidence: number; reason: string } };
      expect(body.task).toBe('xue-confirm');
      expect(body.result.xueOk).toBe(true);
      expect(body.result.confidence).toBe(0.85);
      expect(body.result.reason).toContain('明堂');
    });
  });

  it('luantou-desc task 正常（默认兜底）', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/vision/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: fakeImage }),
      });
      expect(resp.status).toBe(200);
      const body = await resp.json() as { task: string };
      expect(body.task).toBe('luantou-desc');
    });
  });

  it('缺 imageBase64 → 400', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/vision/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'xue-confirm' }),
      });
      expect(resp.status).toBe(400);
      const body = await resp.json() as { error: string };
      expect(body.error).toContain('imageBase64');
    });
  });

  it('未知 task → 400', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/vision/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: fakeImage, task: 'ocr' }),
      });
      expect(resp.status).toBe(400);
    });
  });

  it('图片过大 → 400 或 413（express.json limit 可能先触发）', async () => {
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/vision/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: 'x'.repeat(6_000_000), task: 'xue-confirm' }),
      });
      expect([400, 413]).toContain(resp.status);
    });
  });
});

describe('视觉失败降级', () => {
  it('visionChat 抛错 → 502 + degraded:true（不阻塞主流程）', async () => {
    const { visionChat } = await import('../../server/llm_client.ts');
    (visionChat as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('LLM API 请求失败（HTTP 500）'));
    const app = express();
    app.use(express.json());
    app.use(visionRouter);
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const addr = srv.address() as AddressInfo;
    try {
      const resp = await fetch(`http://127.0.0.1:${addr.port}/api/vision/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='.padEnd(200, 'A'), task: 'xue-confirm' }),
      });
      expect(resp.status).toBe(502);
      const body = await resp.json() as { error: string; degraded: boolean };
      expect(body.degraded).toBe(true);
      expect(body.error).toContain('AI 视觉辅助失败');
    } finally {
      await new Promise<void>(r => srv.close(() => r()));
    }
  });
});

describe('vein-ridge 任务（决策②：AI 影像辅助参考线）', () => {
  // 与上方 describe 相同的真实 1x1 PNG base64（fakeImage 定义在其局部作用域，此处复制定义）
  const fakeImage = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='.padEnd(200, 'A');
  const bbox: [number, number, number, number] = [116.0, 39.0, 116.1, 39.1];

  it('相对坐标转经纬度：y 翻转正确（y=0 → maxLat）、confidence 过滤、最多 3 条', () => {
    const out = relativeRidgelinesToLatLng([
      { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], confidence: 0.9 },
      { points: [{ x: 0.2, y: 0.2 }, { x: 0.5, y: 0.5 }, { x: 0.8, y: 0.8 }], confidence: 0.29 }, // 低置信被滤
      { points: [{ x: 0.5, y: 0.4 }], confidence: 0.9 }, // 单点被滤
    ], bbox);
    expect(out).toHaveLength(1);
    expect(out[0].points[0][0]).toBeCloseTo(39.1);   // y=0 顶部 → maxLat
    expect(out[0].points[0][1]).toBeCloseTo(116.0);
    expect(out[0].points[1][0]).toBeCloseTo(39.0);
    expect(out[0].points[1][1]).toBeCloseTo(116.1);
  });

  it('无 bbox 时返回空数组（无地理参考不转换）', () => {
    expect(relativeRidgelinesToLatLng([{ points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], confidence: 0.9 }], null)).toEqual([]);
  });

  it('>3 条脊线截断为前 3 条（P2 修复：防御模型超量输出）', () => {
    const line = { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], confidence: 0.9 };
    expect(relativeRidgelinesToLatLng(Array(5).fill(line), bbox)).toHaveLength(3);
  });

  it('>12 点单线截断为 12 点（P2 修复）', async () => {
    const { visionChat } = await import('../../server/llm_client.ts');
    const pts = Array.from({ length: 15 }, (_, i) => ({ x: i / 14, y: i / 14 }));
    (visionChat as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      '```json' + BS_N + '{"ridgelines": [{"points": ' + JSON.stringify(pts) + ', "confidence": 0.8}]}' + BS_N + '```',
    );
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/vision/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: fakeImage, task: 'vein-ridge', context: { bbox } }),
      });
      expect(resp.status).toBe(200);
      const body = await resp.json() as { result: { ridgelines: { points: [number, number][] }[] } };
      expect(body.result.ridgelines).toHaveLength(1);
      expect(body.result.ridgelines[0].points.length).toBe(12);
    });
  });

  it('confidence 缺失默认 0.25（低于 0.3 采纳门）→ 被过滤（P2 修复：缺省不应被采纳）', async () => {
    const { visionChat } = await import('../../server/llm_client.ts');
    (visionChat as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      '```json' + BS_N + '{"ridgelines": [{"points": [{"x":0.1,"y":0.2},{"x":0.9,"y":0.8}]}]}' + BS_N + '```',
    );
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/vision/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: fakeImage, task: 'vein-ridge', context: { bbox } }),
      });
      expect(resp.status).toBe(200);
      const body = await resp.json() as { result: { ridgelines: unknown[] } };
      expect(body.result.ridgelines).toHaveLength(0);
    });
  });

  it('端到端：mock 视觉返回 ridgelines JSON → result 带转换坐标 + simulated 标注', async () => {
    const { visionChat } = await import('../../server/llm_client.ts');
    (visionChat as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      '```json' + BS_N + '{"ridgelines": [{"points": [{"x":0.1,"y":0.2},{"x":0.5,"y":0.5},{"x":0.9,"y":0.8}], "confidence": 0.7}]}' + BS_N + '```',
    );
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/vision/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: fakeImage,
          task: 'vein-ridge',
          context: { bbox },
        }),
      });
      expect(resp.status).toBe(200);
      const body = await resp.json() as {
        task: string;
        result: { ridgelines: { points: [number, number][]; confidence: number; simulated?: boolean; disclaimer?: string }[] };
      };
      expect(body.task).toBe('vein-ridge');
      expect(body.result.ridgelines).toHaveLength(1);
      const rl = body.result.ridgelines[0];
      expect(rl.points.length).toBe(3);
      expect(rl.points[0][0]).toBeGreaterThan(bbox[1]); // 在 bbox 内
      expect(body.result.simulated).toBe(true); // simulated 在 result 顶层（诚实化标注）
      expect(typeof body.result.disclaimer).toBe('string');
    });
  });
});
