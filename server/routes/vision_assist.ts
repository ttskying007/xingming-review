/**
 * AI 视觉辅助路由（形峦寻龙点穴 Step 3）
 *
 * POST /api/vision/assist — 接收卫星图截图（base64），调用视觉模型：
 * - task='xue-confirm'：AI 判定穴位位置合理性（穴点是否位于山脚平缓处/明堂前）
 * - task='luantou-desc'：AI 描述山形走势（山龙/平原龙/水龙，来龙方向）
 * - task='annotate'：AI 补充标注建议（曜星/水口/案山等，返回相对坐标 0-1）
 *
 * 输出结构化 JSON（供前端渲染确认卡片/转可编辑标注）。
 * 手动触发（低频）：仅登录用户可调，不限流过严（复用 geo 限流）。
 *
 * 视觉模型：复用 llm_client.visionChat（provider openai 走 content 数组 / gemini 走 inlineData）。
 */

import { Router, type Request, type Response } from 'express';
import { visionChat } from '../llm_client.ts';
import { createAuthGuard } from '../middleware/authGuard.ts';
import { extractJsonObject } from '../../src/engine/roundtable/extract_json.ts';

export const visionRouter = Router();

/** 请求体大小：卫星图截图 base64（PNG 通常 <1MB → base64 ~1.3MB；放宽到 4MB 安全） */
export const VISION_MAX_BODY_MB = 4;

interface VisionAssistBody {
  imageBase64?: unknown;
  task?: unknown;
  /** 附加上下文（可选）：穴位坐标/朝向等供 prompt 引用 */
  context?: unknown;
}

/** 任务 → prompt 模板（引导视觉模型结构化输出，避免自由发挥） */
const TASK_PROMPTS: Record<string, string> = {
  'xue-confirm': `你是资深风水形峦师。请审视这张风水卫星/航拍图。
任务：判断图中红色穴位标记（如有）是否合理——是否符合"穴居山脚平缓处、前有明堂、后有玄武靠、左右砂手环抱"。
请以 JSON 输出（不要其他文字）：
{"xueOk": true|false, "confidence": 0-1, "reason": "简短中文理由", "suggestShift": {"x": 0-1, "y": 0-1} | null}
其中 x/y 为图中相对坐标（0=左/上，1=右/下），仅当 xueOk=false 且你能判断更佳落穴点时给出。`,
  'luantou-desc': `你是资深风水形峦师。请审视这张风水卫星/航拍图。
任务：描述山形走势。请以 JSON 输出（不要其他文字）：
{"dragonType": "山龙"|"平原龙"|"水龙"|"难辨", "incomingDir": "来龙方向（如：东北→西南，或未知）", "features": ["山脊线/水口/明堂/案山等看到的要点，最多5条"], "xueSpot": "图中最像结穴处的位置描述（如：中部偏南山脚）"}`
  ,
  'annotate': `你是资深风水形峦师。请审视这张风水卫星/航拍图。
任务：标注图中值得关注的形峦要素。请以 JSON 输出（不要其他文字）：
{"labels": [{"text": "曜星/水口/案山/青龙砂/白虎砂等", "x": 0-1, "y": 0-1, "note": "简短说明"}], "max5条"}`
  ,
  // dragon-vein-overhaul 决策②：龙脉脊线参考（仅 DEM 质量差时的纠偏参考线，不改几何）
  'vein-ridge': `你是地形判读专家。这张是山地区域卫星/航拍图。
任务：仅描述你从影像中看出的山脊走向（明暗交界处——山上部光照面与阴影面的分界线）。
规则：每条脊线3-8个点；只输出你能看清的主脊（最多3条）；不确定就降低 confidence。
这是地理纠偏参考线，非风水评价——不要输出任何吉凶断语。
请以 JSON 输出（不要其他文字）：
{"ridgelines": [{"points": [{"x": 0-1, "y": 0-1}, ...], "confidence": 0-1}]}
其中 x/y 为图中相对坐标（0=左/上，1=右/下）。`,
};

/** 从 vision 模型响应中提取 JSON（容忍 ```json 围栏/前后杂文）——复用通用提取器 */
export const extractVisionJson = extractJsonObject;

/** vein-ridge 任务相对坐标 → 经纬度（bbox 在 context 中提供时；否则空数组 = 无地理参考不转换） */
export function relativeRidgelinesToLatLng(
  ridgelines: Array<{ points: Array<{ x: number | null; y: number | null }>; confidence: number }>,
  bbox: [number, number, number, number] | null,
): { points: [number, number][]; confidence: number }[] {
  if (!bbox) return [];
  const [minLng, minLat, maxLng, maxLat] = bbox;
  return ridgelines
    .filter((rl) => rl.points.length >= 2 && rl.confidence >= 0.3)
    .map((rl) => ({
      points: rl.points.map((p) => [
        minLat + (1 - (p.y as number)) * (maxLat - minLat), // y=顶部 → maxLat
        minLng + (p.x as number) * (maxLng - minLng),
      ] as [number, number]),
      confidence: rl.confidence,
    }))
    .slice(0, 3);
}

/** 校验结构化 JSON 是否符合期望形状（容忍缺字段，返回保底结构） */
function sanitizeShift(s: Record<string, unknown>): { x: number; y: number } | null {
  const x = typeof s.x === 'number' && s.x >= 0 && s.x <= 1 ? s.x : null;
  const y = typeof s.y === 'number' && s.y >= 0 && s.y <= 1 ? s.y : null;
  if (x === null || y === null) return null;
  return { x, y };
}

function sanitizeAssistResult(
  task: string,
  data: unknown,
  contextBbox?: [number, number, number, number] | null,
): Record<string, unknown> {
  const obj = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  if (task === 'xue-confirm') {
    return {
      xueOk: typeof obj.xueOk === 'boolean' ? obj.xueOk : null,
      confidence: typeof obj.confidence === 'number' ? obj.confidence : null,
      reason: typeof obj.reason === 'string' ? obj.reason.slice(0, 500) : '',
      suggestShift:
        typeof obj.suggestShift === 'object' && obj.suggestShift !== null
          ? sanitizeShift(obj.suggestShift as Record<string, unknown>)
          : null,
    };
  }
  if (task === 'luantou-desc') {
    return {
      dragonType: typeof obj.dragonType === 'string' ? obj.dragonType.slice(0, 20) : '难辨',
      incomingDir: typeof obj.incomingDir === 'string' ? obj.incomingDir.slice(0, 100) : '',
      features: Array.isArray(obj.features) ? obj.features.filter((f): f is string => typeof f === 'string').slice(0, 5) : [],
      xueSpot: typeof obj.xueSpot === 'string' ? obj.xueSpot.slice(0, 200) : '',
    };
  }
  if (task === 'vein-ridge') {
    const obj2 = data as Record<string, unknown>;
    const rawLines = Array.isArray(obj2.ridgelines) ? obj2.ridgelines : [];
    const ridgelines = rawLines
      .filter((l): l is Record<string, unknown> => typeof l === 'object' && l !== null)
      .map((l) => ({
        // 单条脊线点数上限 12：超出截断（prompt 要求 3-8 点，防御模型幻觉输出超长点串）
        points: (Array.isArray(l.points) ? l.points : [])
          .filter((p): p is Record<string, unknown> => typeof p === 'object' && p !== null)
          .map((p) => ({
            x: typeof p.x === 'number' && p.x >= 0 && p.x <= 1 ? p.x : null,
            y: typeof p.y === 'number' && p.y >= 0 && p.y <= 1 ? p.y : null,
          }))
          .filter((p) => p.x !== null && p.y !== null)
          .slice(0, 12),
        // confidence 缺失默认 0.25（低于 0.3 采纳门）：模型省略 confidence 时不应被采纳
        confidence: typeof l.confidence === 'number' ? Math.min(1, Math.max(0, l.confidence)) : 0.25,
      }))
      .filter((rl) => rl.points.length >= 2);
    return {
      ridgelines: relativeRidgelinesToLatLng(ridgelines, contextBbox ?? null),
      simulated: true,
      disclaimer: 'AI 视觉输出的建议性参考线，非实测几何，仅 DEM 低质量时作纠偏参考',
    };
  }
  // annotate
  const labels = Array.isArray(obj.labels)
    ? obj.labels
        .filter((l): l is Record<string, unknown> => typeof l === 'object' && l !== null)
        .map((l) => ({
          text: typeof l.text === 'string' ? l.text.slice(0, 20) : '',
          x: typeof l.x === 'number' && l.x >= 0 && l.x <= 1 ? l.x : null,
          y: typeof l.y === 'number' && l.y >= 0 && l.y <= 1 ? l.y : null,
          note: typeof l.note === 'string' ? l.note.slice(0, 200) : '',
        }))
        .filter((l) => l.text && l.x !== null && l.y !== null)
        .slice(0, 5)
    : [];
  return { labels };
}

visionRouter.post(
  '/api/vision/assist',
  // 鉴权：命理特性，展开命理子模块（与 /api/analyze 一致）；enforce 关闭时放行
  createAuthGuard(['bazi', 'ziwei', 'qizheng', 'shenshu']),
  async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as VisionAssistBody;
  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
  const task = typeof body.task === 'string' ? body.task : 'luantou-desc';
  const prompt = TASK_PROMPTS[task] ?? TASK_PROMPTS['luantou-desc'];

  if (!imageBase64 || imageBase64.length < 100) {
    return res.status(400).json({ error: '缺少有效的 imageBase64（截图数据）' });
  }
  if (imageBase64.length > VISION_MAX_BODY_MB * 1024 * 1024 * 1.4) {
    return res.status(400).json({ error: `图片过大（base64 上限约 ${VISION_MAX_BODY_MB}MB）` });
  }
  if (!['xue-confirm', 'luantou-desc', 'annotate', 'vein-ridge'].includes(task)) {
    return res.status(400).json({ error: `未知 task（${task}）；支持 xue-confirm / luantou-desc / annotate / vein-ridge` });
  }

  // 附加上下文（坐标/朝向等）拼入 prompt 尾部
  let finalPrompt = prompt;
  if (body.context && typeof body.context === 'object') {
    try {
      const ctx = JSON.stringify(body.context).slice(0, 800);
      finalPrompt += `\n\n附加上下文：${ctx}`;
    } catch { /* 忽略非法 context */ }
  }

  try {
    const raw = await visionChat({ imageBase64, prompt: finalPrompt });
    const parsed = extractVisionJson(raw);
    // vein-ridge：从 context.bbox 取地理参考框做相对→经纬度转换
    const ctxBbox = (() => {
      try {
        const c = body.context && typeof body.context === 'object' ? (body.context as Record<string, unknown>) : null;
        const bb = c?.bbox;
        return Array.isArray(bb) && bb.length === 4 && bb.every((v) => typeof v === 'number')
          ? (bb as unknown as [number, number, number, number])
          : null;
      } catch { return null; }
    })();
    const result = sanitizeAssistResult(task, parsed, ctxBbox);
    return res.json({ task, result, rawPreview: raw.slice(0, 200) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '未知错误';
    const status = (err as { status?: number }).status;
    /**
     * B4199 — **402 不许把上游英文原文直接甩给用户**（用户反馈原文）。
     *
     * 现场复现（2026-11-10，真跑 `/api/vision/assist`）：
     * ```
     * HTTP 402
     * {"error":"AI 视觉辅助失败：视觉请求失败（HTTP 402）：Daily check-in required to use free models.
     *           Please visit https://apinex.bond/overview to check in.","degraded":true}
     * ```
     * ⇒ 用户看到一句英文 + 一个网址，**不知道这是"每日签到"这个动作**。
     * 402 是**运维动作**（免费模型每天要签到），不是"稍后重试"，也不是我们的 bug。
     */
    const isQuota = status === 402 || /Daily check-in required|check in/i.test(msg);
    const friendly = isQuota
      ? 'AI 视觉辅助暂不可用：免费视觉模型需每日签到（HTTP 402）——请到 apinex.bond 签到后重试；签到前此项为可选增强，不影响寻龙主流程'
      : `AI 视觉辅助失败：${msg}`;
    // 视觉模型不可用时降级提示（不阻塞寻龙主流程——AI 辅助是可选增强）
    return res.status(status && status >= 400 && status < 500 ? status : 502).json({
      error: friendly,
      degraded: true,
      // 技术原文保留在独立字段：排查时能看到，用户界面上不必直出
      ...(isQuota ? { upstreamError: msg } : {}),
    });
  }
});
