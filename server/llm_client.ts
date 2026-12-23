/**
 * P0 统一 LLM 客户端（需求 1：Gemini 接口 → 通用 LLM 接口，OpenAI 兼容格式）
 *
 * 设计要点：
 *  - provider = 'openai'：走 OpenAI 兼容 chat/completions 协议（fetch），
 *    baseUrl 可配即可对接任意兼容服务，常见示例：
 *      DeepSeek   https://api.deepseek.com/v1          model: deepseek-chat
 *      通义千问    https://dashscope.aliyuncs.com/compatible-mode/v1   model: qwen-plus
 *      Ollama     http://localhost:11434/v1            model: llama3.1（本地无 key，baseUrl 显式配置即可用）
 *      Moonshot   https://api.moonshot.cn/v1           model: moonshot-v1-8k
 *  - provider = 'gemini'：保留原有 @google/genai SDK 调用（可切换回退）。
 *  - 配置优先级：config.json `llm` 节点 > 环境变量（LLM_*）> 默认值；
 *    兼容旧配置：未配 llm 节点但配了 gemini.apiKey / GEMINI_API_KEY 时自动回退 gemini provider。
 *  - 无 key 时 configured=false，由调用方走规则模板/本地回复降级（行为不变）。
 *  - 重试：最多 3 次指数退避（复用批命 geminiService 经验），400/401/403/404/413 不重试
 *    （413 上下文超长为确定性错误，重试只会放大用户等待：历史退避 10s+20s+40s≈70s）；
 *    429 限流用指数+抖动退避（B424：共享池高峰固定 1.5s 撞不破拥堵窗口），
 *    并可选跨模型/端点故障转移（llm.failover429，默认关闭）。
 *  - 单次请求 60s 超时（AbortController，兼容旧 Node 环境）。
 */

import { GoogleGenAI } from "@google/genai";
import { loadConfig } from "./config_store.ts";

export type LLMProvider = "openai" | "gemini";

/** 解析后的 LLM 运行配置（已合并 config.json → env → 默认） */
export interface ResolvedLLMConfig {
  provider: LLMProvider;
  /** OpenAI 兼容 baseUrl（不含尾部斜杠；provider=gemini 时为空串） */
  baseUrl: string;
  apiKey: string;
  model: string;
  /** 是否可发起真实 AI 调用：有有效 key，或显式配置了 baseUrl（Ollama 本地无 key 场景） */
  configured: boolean;
}

/** 对话消息（OpenAI 风格 role；gemini 路径内部转换 assistant→model） */
export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMRequest {
  /** 系统提示词（openai → messages[0]；gemini → systemInstruction） */
  system?: string;
  /** 单轮用户提示（与 messages 二选一，优先 messages） */
  prompt?: string;
  /** 多轮对话消息（含历史；与 prompt 二选一） */
  messages?: LLMMessage[];
  temperature?: number;
  /** 覆盖默认模型（前端聊天可选模型时传入；缺省用配置/默认） */
  model?: string;
}

export class LLMError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "LLMError";
    this.status = status;
  }
}

const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 60_000;
/**
 * B1002：流式改为**停滞超时**而非总时长上限。
 * 由来（chat_log 日志驱动，`server/data/archive/chat_log-20260810.jsonl.gz`）：唯一两条聊天记录
 * **均为失败**——`error:"请求超时，请稍后重试。"`、`durationMs` 67.4s / 68.0s（≈ 60s 硬超时 + 开销），
 * 提问为长命理题（「大定的本命数推导…」「如何解释2011婚外情」）。总时长上限使**长而持续输出**的
 * 正常回答被误判为超时 ⇒ 用户 100% 拿不到答案。
 * 现口径：只要上游**持续有数据**即不中断（停滞阈值），另设宽松绝对上限防失控挂起。
 */
let STREAM_STALL_TIMEOUT_MS = 45_000; // 流式：无任何数据超过此值才判超时
let STREAM_MAX_DURATION_MS = 300_000; // 流式：绝对上限（防上游无限挂起）
/** 非流式单次请求预算（B1002 由 60s 提高至 120s：长命理回答常见 60-90s） */
let NONSTREAM_TIMEOUT_MS = 120_000;
/** 确定性错误（key 无效/服务不存在/上下文超长等），重试无意义 */
const PERMANENT_STATUS = [400, 401, 403, 404, 413];
/**
 * B3519：**换端点可能有用**的「凭证/配额」类状态——402（需付费/签到）、401/403（该端点 key 失效或被策略拦）。
 * 这些不是「请求本身错」，而是「这个上游对当前账号不可用」；已有备选端点时应当切换，
 * 而不是把上游原文直接抛给用户（实测 apinex 免费模型 402「Daily check-in required」、xkiro 付费模型 403）。
 */
const ENDPOINT_SWITCH_STATUS = [401, 402, 403, 404];
// 404 也归入「换端点」：实测备端点 xkiro 登记的 `deepseek/*` 在其站内全部 404（模型名不属于该站），
// 继续在该端点重试毫无意义；换下一个候选才有机会成功。真正的「请求本身错」仍是 400/413。
/** 429 限流退避：指数 + 抖动（B424：共享池高峰固定 1.5s×3 撞在同一拥堵窗口内；
 *  attempt=1 → ~2-3.5s，attempt=2 → ~4-5.5s，总等待 ≤ ~9s 不致卡死交互） */
const rateLimitBackoff = (attempt: number) => 2000 * attempt + Math.random() * 1500;
/** 故障转移开启时的全局尝试上限（3 次主候选 + 最多 3 次备选） */
const MAX_TOTAL_ATTEMPTS = 6;

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** 指数退避：attempt=1 → ~2s，attempt=2 → ~4s（比旧 10s/20s 温和，减少用户等待感知） */
const backoff = (attempt: number) => Math.pow(2, attempt) * 1000 + Math.random() * 500;

/**
 * B3519：baseUrl 归一化——非本机地址的 `http://` 一律升级为 `https://`。
 * 实测事故：config.json 里 `endpoints[].baseUrl` 写成 `http://api.xkiro.com/v1`，
 * 直连得到 Cloudflare 的 **301 HTML**（不是 JSON），整条 AI 链路直接失败；
 * 而同一地址 https 完全正常。这属于「配置笔误触发全链路不可用」，在客户端做一次归一化兜住。
 */
export function normalizeBaseUrl(raw: string): string {
  const url = String(raw ?? "").trim().replace(/\/+$/, "");
  if (!/^http:\/\//i.test(url)) return url;
  try {
    const host = new URL(url).hostname;
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".local")) return url;
  } catch {
    return url;
  }
  return url.replace(/^http:\/\//i, "https://");
}

/**
 * B3544：记住「上次成功的端点」，在 TTL 内优先尝试，避免每次请求都先去撞已知不可用的主端点。
 *
 * 实据：B3543 巡检（2026-10-23）——主端点 apinex 免费模型 402「需每日签到」、ExperientialLabs 401（无 key），
 * 唯一可用是 xkiro/mistralai-14b。而每次 `chatLLM` 都从主端点开始试，先在 402 上浪费 1–3 秒，
 * 多次重试叠加后单次解读实测 11.5s / 70s。记住可用端点后，稳态请求直接命中。
 *
 * 边界：TTL（默认 10 分钟，可配 `LLM_PREFER_TTL_MS`）到期后重新从主端点试一次（防上游恢复后仍走弱模型）；
 * 记住的端点失败时仍走完整候选链（不影响可用性）。
 */
let preferredEndpoint: { baseUrl: string; model: string; at: number } | null = null;
const PREFER_TTL_MS = (() => {
  const n = Number(process.env.LLM_PREFER_TTL_MS || 600000);
  return Number.isFinite(n) && n > 0 ? n : 600000;
})();
function noteSuccess(config: ResolvedLLMConfig): void {
  preferredEndpoint = { baseUrl: config.baseUrl, model: config.model, at: Date.now() };
}
function preferredCandidate(): ResolvedLLMConfig | null {
  if (!preferredEndpoint) return null;
  if (Date.now() - preferredEndpoint.at > PREFER_TTL_MS) { preferredEndpoint = null; return null; }
  const llm = loadConfig().llm ?? {};
  for (const e of llm.endpoints ?? []) {
    if (String(e.baseUrl ?? '').replace(/\/+$/, '') !== preferredEndpoint.baseUrl) continue;
    if (!(e.models ?? []).includes(preferredEndpoint.model)) continue;
    return resolveLLMConfig(preferredEndpoint.model);
  }
  return null;
}
/** 测试/运维：清空「上次成功端点」记忆 */
export function clearPreferredEndpointForTest(): void { preferredEndpoint = null; }

/** 判定限流错误（429：指数退避换短固定延迟） */
function isRateLimited(err: unknown): boolean {
  return (err as LLMError)?.status === 429;
}
/** B3519：该端点对本账号不可用（凭证/付费策略）→ 有备选就换端点 */
function isEndpointBlocked(err: unknown): boolean {
  const st = (err as LLMError)?.status;
  return !!st && ENDPOINT_SWITCH_STATUS.includes(st);
}

/**
 * 解析 LLM 运行配置（每次现读，config.json 改动即时生效）。
 * 优先级：loadConfig().llm 节点 > 环境变量 LLM_PROVIDER/LLM_BASE_URL/LLM_API_KEY/LLM_MODEL > 默认。
 * 兼容回退：llm 节点未配置 provider 但存在 gemini.apiKey / GEMINI_API_KEY → 自动使用 gemini。
 *
 * B387 多端点路由：传入 model 且命中 llm.endpoints 某端点 models 清单 → 整体改用该端点
 * baseUrl/apiKey（apiKey 缺省回落主 key；空=无 key 调用，同 Ollama 语义）。
 */
export function resolveLLMConfig(model?: string): ResolvedLLMConfig {
  const cfg = loadConfig();
  const llm = cfg.llm ?? {};
  const env = process.env;

  // provider：config.json → env → 兼容回退（gemini key 存在时）→ 默认 openai
  const legacyGeminiKey = cfg.gemini?.apiKey || env.GEMINI_API_KEY || "";
  const provider: LLMProvider =
    llm.provider ?? (env.LLM_PROVIDER as LLMProvider | undefined)
    ?? (legacyGeminiKey ? "gemini" : "openai");

  if (provider === "gemini") {
    const apiKey = llm.apiKey ?? env.LLM_API_KEY ?? legacyGeminiKey;
    return {
      provider,
      baseUrl: "",
      apiKey,
      model: llm.model ?? env.LLM_MODEL ?? DEFAULT_GEMINI_MODEL,
      configured: !!(apiKey && apiKey !== "MY_GEMINI_API_KEY"),
    };
  }

  const baseUrl = (llm.baseUrl ?? env.LLM_BASE_URL ?? DEFAULT_OPENAI_BASE_URL).replace(/\/+$/, "");
  const apiKey = llm.apiKey ?? env.LLM_API_KEY ?? "";
  // 显式配置过 baseUrl（如本地 Ollama 无 key）也视为可调用
  const explicitBaseUrl = !!llm.baseUrl || !!env.LLM_BASE_URL;

  // B387 多端点路由：请求级 model 命中端点 models 清单 → 路由至该端点（未命中/无 model → 主端点）
  const targetModel = model ?? llm.model ?? env.LLM_MODEL;
  const endpoint = targetModel ? (llm.endpoints ?? []).find(e => e.models.includes(targetModel)) : undefined;
  if (endpoint?.baseUrl) {
    const epApiKey = endpoint.apiKey === undefined ? apiKey : endpoint.apiKey;
    return {
      provider: "openai",
      baseUrl: normalizeBaseUrl(endpoint.baseUrl),
      apiKey: epApiKey,
      model: targetModel!,
      // 端点显式登记 baseUrl 即视为可调用（免 key 接口同 Ollama 语义）
      configured: true,
    };
  }

  return {
    provider,
    baseUrl: normalizeBaseUrl(baseUrl),
    apiKey,
    model: llm.model ?? env.LLM_MODEL ?? DEFAULT_OPENAI_MODEL,
    configured: (!!apiKey && apiKey !== "MY_GEMINI_API_KEY") || explicitBaseUrl,
  };
}

/** 归一化请求消息：messages 优先，否则把 prompt 包装成单轮 user 消息 */
function buildMessages(req: LLMRequest): LLMMessage[] {
  const msgs = req.messages?.length ? [...req.messages] : [{ role: "user" as const, content: req.prompt ?? "" }];
  if (req.system && !msgs.some(m => m.role === "system")) {
    msgs.unshift({ role: "system", content: req.system });
  }
  return msgs.filter(m => m.content !== "");
}

/** 判定确定性错误（不重试） */
function isPermanent(err: unknown): boolean {
  const status = (err as LLMError)?.status;
  return !!status && PERMANENT_STATUS.includes(status);
}

/**
 * 视觉对话：发送图片+文字给视觉模型（OpenAI 兼容 provider 用 content 数组/image_url；gemini 用 inlineData）
 *
 * 与 chatLLM 独立——视觉消息格式不同（content 为数组而非字符串），且一般不需要重试/流式。
 * 图片格式支持：jpeg/png/webp/gif（base64 编码，不含 data URI 前缀调用方传入）。
 */
export async function visionChat(opts: {
  imageBase64: string;
  mimeType?: string;
  prompt: string;
  system?: string;
}): Promise<string> {
  const config = resolveLLMConfig();
  if (!config.configured) {
    throw new LLMError("LLM 未配置（无 API Key 且未显式指定 baseUrl）");
  }
  const mime = opts.mimeType ?? 'image/jpeg';
  if (config.provider === 'openai') {
    return openaiVisionOnce(config, opts.imageBase64, mime, opts.prompt, opts.system);
  }
  return geminiVisionOnce(config, opts.imageBase64, mime, opts.prompt, opts.system);
}

/**
 * 非流式对话补全：返回完整文本。
 * openai 路径按 OpenAI 兼容协议请求；gemini 路径走 @google/genai generateContent。
 */
export async function chatLLM(req: LLMRequest): Promise<string> {
  const call = (config: ResolvedLLMConfig, useConfigModel = false) => {
    if (!config.configured) {
      throw new LLMError("LLM 未配置（无 API Key 且未显式指定 baseUrl）");
    }
    // B424 修复：故障转移候选必须用候选自身 model。
    // openaiRequest/gemini 内部取 `req.model || config.model`；若沿用原 req.model，
    // 换模型候选会带着旧 model 发请求，同端点「换模型」故障转移实际不生效。
    const r = useConfigModel ? { ...req, model: config.model } : req;
    return config.provider === "openai" ? openaiChatOnce(config, r) : geminiChatOnce(config, r);
  };
  // B387：按请求级 model 路由端点（未传 model → 主端点，行为不变）
  const primary = resolveLLMConfig(req.model);
  // B3544：TTL 内「上次成功的端点」优先（避免稳定地为已知 402 的主端点付重试代价）
  const preferred = req.model ? null : preferredCandidate();
  const ordered = preferred ? [preferred, primary] : [primary];
  const fns: Array<() => Promise<string>> = ordered.map((c, i) => async () => {
    const out = await call(c, i > 0);
    noteSuccess(c);
    return out;
  });
  for (const c of buildFailoverCandidates(req.model)) {
    fns.push(async () => {
      const out = await call(c, true);
      noteSuccess(c);
      return out;
    });
  }
  return withRetry(fns);
}

/**
 * B424 429 故障转移候选（仅当 config.json llm.failover429=true 时启用；默认关闭行为不变）。
 * 候选顺序：同端点其他模型（云厂商并发限额按模型计，换模型可绕开）→ 其他端点首选模型 → 主端点默认模型；
 * 去重（同 baseUrl+model 不重复），排除主候选自身。导出仅供测试。
 */
export function buildFailoverCandidates(model?: string): ResolvedLLMConfig[] {
  const llm = loadConfig().llm ?? {};
  if (!llm.failover429) return [];
  const primary = resolveLLMConfig(model);
  const eps = llm.endpoints ?? [];
  const out: ResolvedLLMConfig[] = [];
  const isPrimary = (c: ResolvedLLMConfig) => c.baseUrl === primary.baseUrl && c.model === primary.model;
  const push = (c: ResolvedLLMConfig) => {
    if (c.configured && !isPrimary(c) && !out.some(o => o.baseUrl === c.baseUrl && o.model === c.model)) out.push(c);
  };
  const ep = model ? eps.find(e => e.models.includes(model)) : undefined;
  for (const m of ep?.models ?? []) {
    if (m !== model) push(resolveLLMConfig(m));
  }
  for (const e of eps) {
    if (e !== ep && e.models[0]) push(resolveLLMConfig(e.models[0]));
  }
  push(resolveLLMConfig());
  return out;
}

/** B1002 测试注入：覆盖流式停滞/绝对上限与非流式预算（生产默认 45s / 300s / 120s）。 */
export function setLlmTimeoutsForTest(opts: { stallMs?: number; maxMs?: number; nonStreamMs?: number }): void {
  if (opts.stallMs !== undefined) STREAM_STALL_TIMEOUT_MS = opts.stallMs;
  if (opts.maxMs !== undefined) STREAM_MAX_DURATION_MS = opts.maxMs;
  if (opts.nonStreamMs !== undefined) NONSTREAM_TIMEOUT_MS = opts.nonStreamMs;
}

/** 流式对话补全：逐增量 yield 文本（SSE 消费方转发）。首 chunk 前失败可重试，产出后失败不再重试防重复内容。 */
export async function* streamLLM(req: LLMRequest): AsyncGenerator<string> {
  // B387：按请求级 model 路由端点（未传 model → 主端点，行为不变）
  // B3545：B3544 只给 chatLLM 加了「记住上次成功端点」，**流式路径漏了**——而 AI 对话走的正是流式，
  // 等于聊天每次仍先撞已知 402 的主端点。这里补齐同一口径（TTL 内优先、失败回退原候选链）。
  const preferred = req.model ? null : preferredCandidate();
  let config = preferred ?? resolveLLMConfig(req.model);
  if (!config.configured) {
    throw new LLMError("LLM 未配置（无 API Key 且未显式指定 baseUrl）");
  }
  const candidates = [
    ...(preferred ? [resolveLLMConfig(req.model)] : []),   // 记忆端点优先时，主端点降为第一个备选
    ...buildFailoverCandidates(req.model),
  ];
  const maxTotal = MAX_ATTEMPTS + candidates.length; // 关闭故障转移时 = 3，行为不变
  let ci = 0;
  let total = 0;
  let attempt = 0;
  let useCfgModel = false; // B424 修复：切换候选后改用候选自身 model
  while (true) {
    let produced = false;
    try {
      const r = useCfgModel ? { ...req, model: config.model } : req;
      const gen = config.provider === "openai" ? openaiStreamOnce(config, r) : geminiStreamOnce(config, r);
      for await (const chunk of gen) {
        produced = true;
        yield chunk;
      }
      if (produced) noteSuccess(config);   // B3545：记住这次真正可用的端点
      return;
    } catch (err) {
      // B3545：**先看能不能换端点，再看是不是永久错误**——
      // 401/403/404 既在 PERMANENT_STATUS 里、又在 ENDPOINT_SWITCH_STATUS 里；
      // 原顺序会先被 isPermanent 抛掉，导致「该换端点」永远走不到（实测流式调用 401 直接失败，
      // 明明备端点可用）。正确语义：有候选就换；没候选才把永久错误抛给调用方。
      if (produced) throw err;
      const canSwitch = (isRateLimited(err) || isEndpointBlocked(err)) && ci < candidates.length;
      if (!canSwitch && isPermanent(err)) throw err;
      total++;
      if (total >= maxTotal) throw err;
      if (canSwitch) {
        // B424 429 跨模型/端点故障转移；B3519 扩到 401/402/403（该端点对本账号不可用）
        config = candidates[ci++];
        useCfgModel = true;
        attempt = 0;
        await sleep(800 + Math.random() * 700);
        continue;
      }
      attempt++;
      await sleep(isRateLimited(err) ? rateLimitBackoff(attempt) : backoff(attempt));
    }
  }
}

/**
 * B3696 — **AI 上游状态要能被看见**，而不是只在 500 之后才被发现。
 *
 * 由来（10-23 真实用户）：`LLM API 请求失败：HTTP 402（Daily check-in required to use free models…）`
 * —— 免费模型每天要手动签到，没签到期间所有 AI 功能都不可用；而这件事**只有用户点下去才知道**，
 * `/api/health` 一直显示"进程正常"。B3695 把错误码改对了（503 + 不需重试），
 * 但仍缺一个"现在 AI 到底能不能用"的只读状态。
 *
 * 这里记录最近一次成功/失败（成功会清掉失败标记），供 `/api/health.aiLlm` 读取：
 *   - `ready: false` 只在**最近一次调用失败且未恢复**时成立；
 *   - `reason` 用人话说明（账号需签到 / 限流 / 网络），并附 `status`；
 *   - **不联网、不含凭据、不判失败**（与 B3645/B3673 同口径：状态是观测，不是判据）。
 */
export interface LlmHealthSnapshot {
  configured: boolean;
  provider: string;
  model: string;
  ready: boolean;
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
  lastFailureStatus: number | null;
  lastFailureReason: string | null;
  /** B4203：视觉通道独立状态（与文本互不影响） */
  visionReady: boolean;
  visionLastSuccessAt: number | null;
  visionLastFailureAt: number | null;
  visionLastFailureStatus: number | null;
  visionLastFailureReason: string | null;
}

/**
 * B4203 — **按通道记**（`text` / `vision`），因为**两者的可用性不同**。
 *
 * 自我更正 B4201：那时为了"让视觉失败可见"，让视觉也写进**同一个**状态，
 * 结果实测发现 **文本 AI 完全可用（`/api/chat` 200 / 11.7s）而视觉 402**
 * ⇒ `ready` 变成 `false`，等于**误报"AI 全挂"**，`patrol:health` 也会跟着喊。
 *
 * 现在：
 * - `ready` = **文本通道**（主功能：AI 阐释/对话）的可用性 —— 保持既有语义，消费者不用改；
 * - `visionReady` = **视觉通道**（可选增强：AI 视觉辅助）的可用性。
 */
type LlmChannel = 'text' | 'vision';
let llmLastSuccessAt: number | null = null;
let llmLastFailureAt: number | null = null;
let llmLastFailureStatus: number | null = null;
let llmLastFailureReason: string | null = null;
let llmVisionSuccessAt: number | null = null;
let llmVisionFailureAt: number | null = null;
let llmVisionFailureStatus: number | null = null;
let llmVisionFailureReason: string | null = null;

function noteLlmSuccess(channel: LlmChannel = 'text'): void {
  if (channel === 'vision') {
    llmVisionSuccessAt = Date.now();
    llmVisionFailureAt = null; llmVisionFailureStatus = null; llmVisionFailureReason = null;
    return;
  }
  llmLastSuccessAt = Date.now();
  llmLastFailureAt = null;
  llmLastFailureStatus = null;
  llmLastFailureReason = null;
}

function noteLlmFailure(err: unknown, channel: LlmChannel = 'text'): void {
  const e = err as { status?: number; message?: string } | null | undefined;
  const at = Date.now();
  const st = typeof e?.status === 'number' ? e.status : null;
  const reason = st === 402 || st === 401 || st === 403
    ? `AI 上游账号侧未就绪（HTTP ${st}；免费模型通常需每日签到）`
    : st === 429
      ? 'AI 上游限流（HTTP 429）'
      : st && st >= 500
        ? `AI 上游异常（HTTP ${st}）`
        : /fetch failed|timeout|aborted|ECONNRESET/i.test(String(e?.message ?? ''))
          ? '与 AI 上游的连接失败'
          : String(e?.message ?? '未知错误').slice(0, 160);
  if (channel === 'vision') {
    llmVisionFailureAt = at; llmVisionFailureStatus = st; llmVisionFailureReason = reason;
    return;
  }
  llmLastFailureAt = at; llmLastFailureStatus = st; llmLastFailureReason = reason;
}

/** 测试用：清零 */
export function resetLlmHealthForTest(): void {
  llmLastSuccessAt = null;
  llmLastFailureAt = null;
  llmLastFailureStatus = null;
  llmLastFailureReason = null;
  // B4203：视觉通道的状态也是"health 的一部分"，reset 要 reset 全部（B4171 的教训）
  llmVisionSuccessAt = null;
  llmVisionFailureAt = null;
  llmVisionFailureStatus = null;
  llmVisionFailureReason = null;
}

/** 只读快照（`model` 可传当前请求模型；不传用配置默认） */
export function llmHealthSnapshot(model?: string): LlmHealthSnapshot {
  let config: { configured: boolean; provider: string; model: string } = { configured: false, provider: 'none', model: '' };
  try {
    const c = resolveLLMConfig(model);
    config = { configured: !!c.configured, provider: String(c.provider ?? 'none'), model: String(c.model ?? '') };
  } catch { /* 配置读不到就按"未配置"报，不抛 */ }
  const failed = llmLastFailureAt !== null && (llmLastSuccessAt === null || llmLastFailureAt >= llmLastSuccessAt);
  const visionFailed = llmVisionFailureAt !== null && (llmVisionSuccessAt === null || llmVisionFailureAt >= llmVisionSuccessAt);
  return {
    ...config,
    /** 文本通道（主功能：AI 阐释/对话） */
    ready: config.configured && !failed,
    lastSuccessAt: llmLastSuccessAt,
    lastFailureAt: llmLastFailureAt,
    lastFailureStatus: llmLastFailureStatus,
    lastFailureReason: failed ? llmLastFailureReason : null,
    /** B4203：视觉通道（可选增强：AI 视觉辅助）—— **独立于文本** */
    visionReady: config.configured && !visionFailed,
    visionLastSuccessAt: llmVisionSuccessAt,
    visionLastFailureAt: llmVisionFailureAt,
    visionLastFailureStatus: llmVisionFailureStatus,
    visionLastFailureReason: visionFailed ? llmVisionFailureReason : null,
  };
}

// ═══════════════════════════════════════
// openai 兼容路径（fetch chat/completions）
// ═══════════════════════════════════════

/**
 * B4806 —— **上游返回非 JSON 时不许抛裸 `SyntaxError`**。
 *
 * 现场（`server_errors-2026-11-19`）：`Diagnosis Error: SyntaxError: Unexpected token '<', "<!DOCTYPE "… is not valid JSON`
 * —— 上游/代理回了一整页 HTML（502/Cloudflare 页），`resp.json()` 直接抛 ⇒ 日志里看起来像**我们的 bug**
 * （`verify:prod` 会把它算成真实错误；B4805 的"上游故障"分类也认不出来，因为它没有 `LLM API 请求失败` 字样）。
 *
 * 处置：先读文本再解析；解析失败 ⇒ 抛**带状态码 + content-type + 正文前 80 字**的 `LLMError`，
 * 文案带「上游返回非 JSON」，让分类与人工都能一眼看出是上游。
 */
export async function readJsonOrThrow(resp: Response, label = 'LLM'): Promise<any> {
  const status = resp.status;
  const ctype = resp.headers?.get?.('content-type') ?? '';
  /**
   * B4812c —— **真实 `Response` 一定有 `text()`**；只有测试里的"半个假对象"没有。
   * 这里保留一条退化路径（没有 text 就直接 json），避免为了兼容假对象而让生产代码绕路；
   * 代价是那种假对象拿不到"正文头"（够用：它们本来就是构造出来的合法 JSON）。
   */
  if (typeof (resp as any).text !== 'function') {
    return await (resp as any).json();
  }
  const raw = await resp.text();
  const head = raw.trim().slice(0, 80).replace(/\s+/g, ' ');
  try {
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    throw new LLMError(
      `${label} 上游返回非 JSON（HTTP ${status}${ctype ? `，${ctype}` : ''}）：${head || '(空响应)'}`,
      status,
    );
  }
}

async function openaiChatOnce(config: ResolvedLLMConfig, req: LLMRequest): Promise<string> {
  const { text, status } = await openaiRequest(config, req, false);
  if (status !== 200) {
    // B3696：记下"上游现在不可用"（health.aiLlm 会读），错误本身照旧抛
    const err = new LLMError(`LLM API 请求失败（HTTP ${status}）`, status);
    noteLlmFailure(err);
    throw err;
  }
  noteLlmSuccess();
  return text;
}

/** B4807：导出供测试直接驱动单次流式调用（不经过 3 次重试 + 端点故障转移，那要等 60s+） */
export async function* openaiStreamOnceForTest(config: ResolvedLLMConfig, req: LLMRequest): AsyncGenerator<string> {
  yield* openaiStreamOnce(config, req);
}

async function* openaiStreamOnce(config: ResolvedLLMConfig, req: LLMRequest): AsyncGenerator<string> {
  const { stream, status, text: errBody } = await openaiRequest(config, req, true);
  if (status !== 200) {
    // B4807：与非流式同口径 —— 带上上游正文（额度/限流/鉴权的原因都在里面）
    const detail = errBody ? `：${errBody}` : '';
    const err = new LLMError(`LLM API 请求失败（HTTP ${status}）${detail}`, status);
    noteLlmFailure(err);
    throw err;
  }
  if (!stream) throw new LLMError("LLM 服务未返回流式响应体");

  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  // B1002：停滞超时（有数据即续期）+ 宽松绝对上限（防上游 SSE 挂起时用户无限等待）
  const startedAt = Date.now();
  let lastDataAt = startedAt;
  /**
   * B4807 —— **HTTP 200 但返回的不是 SSE**（例如代理塞回一整页 HTML、或普通 JSON）时，
   * 旧实现把每一行都"当解析失败忽略" ⇒ 流**安静地什么都不产出**，调用方只看到"AI 返回空内容"。
   * 这里记三个量，结束时据此抛**可归因**的错误：
   *   - `rawHead`：收到的第一段原始文本（前 120 字，用于认出 `<!DOCTYPE`/`{"error"`）；
   *   - `sawDataLine`：是否出现过 `data:` 行；
   *   - `parsedCount`：成功 JSON.parse 的 `data:` 行数（≤0 且流结束 ⇒ 上游根本没给我们 SSE）。
   */
  let rawHead = "";
  let sawDataLine = false;
  let parsedCount = 0;
  try {
    while (true) {
      const now = Date.now();
      if (now - lastDataAt > STREAM_STALL_TIMEOUT_MS) {
        throw new LLMError(`LLM 流式响应停滞超时（${STREAM_STALL_TIMEOUT_MS / 1000}s 无数据）`);
      }
      if (now - startedAt > STREAM_MAX_DURATION_MS) {
        throw new LLMError(`LLM 流式响应超时（上限 ${STREAM_MAX_DURATION_MS / 1000}s）`);
      }
      const { done, value } = await reader.read();
      if (done) break;
      lastDataAt = Date.now(); // 收到数据即续期
      const chunk = decoder.decode(value, { stream: true });
      if (!rawHead) rawHead = chunk.trim().slice(0, 120).replace(/\s+/g, ' ');
      buffer += chunk;
      // 按行解析 SSE：`data: {json}` 直至 `data: [DONE]`
      let nl: number;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        sawDataLine = true;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") return;
        try {
          const json = JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] };
          parsedCount++;
          const delta = json.choices?.[0]?.delta?.content;
          if (delta) yield delta;
        } catch {
          // 忽略无法解析的中间行（keep-alive 注释等）
        }
      }
    }
    /**
     * B4807：流正常结束但**一条 JSON 都没解析出来** ⇒ 上游给的不是 SSE。
     * 抛"上游返回非 SSE/非 JSON"，让它与非流式的 `readJsonOrThrow` 同口径、也能被上游分类认出。
     */
    if (parsedCount === 0) {
      const err = new LLMError(
        `LLM 上游返回非 SSE/非 JSON（HTTP 200${sawDataLine ? '' : '，无 data: 行'}）：${rawHead || '(空响应)'}`,
        200,
      );
      noteLlmFailure(err);
      throw err;
    }
  } finally {
    reader.releaseLock();
  }
}

/** OpenAI 兼容请求统一入口：构建 fetch 并执行（120s 超时）；返回文本或可读流 + 状态码 */
async function openaiRequest(
  config: ResolvedLLMConfig,
  req: LLMRequest,
  stream: boolean,
): Promise<{ text: string; stream: ReadableStream<Uint8Array> | null; status: number }> {
  const url = `${config.baseUrl}/chat/completions`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  // Ollama 等本地服务可无 key：此时省略 Authorization 头
  if (config.apiKey) headers["Authorization"] = `Bearer ${config.apiKey}`;

  const controller = new AbortController();
  // B1002：非流式预算 120s（流式走停滞超时，不受此限）
  const timer = setTimeout(() => controller.abort(), stream ? REQUEST_TIMEOUT_MS : NONSTREAM_TIMEOUT_MS);
  let resp: Response;
  try {
    resp = await fetch(url, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: req.model || config.model,
        messages: buildMessages(req),
        temperature: req.temperature ?? 0.7,
        stream,
      }),
    });
  } catch (err) {
    if (controller.signal.aborted) throw new LLMError(`LLM 请求超时（${REQUEST_TIMEOUT_MS / 1000}s）`);
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (stream) {
    /**
     * B4807 —— **失败时也要把上游正文读出来**。
     *
     * 现状：流式分支只回 `{text:'', stream: resp.body, status}`，调用方拼的错是裸 `HTTP 402`，
     * 而**非流式**分支会带 `data.error.message`（例如"额度已用尽，请签到"）。同一个上游故障，
     * 流式调用（AI 聊天）拿到的信息比非流式少一层 ⇒ 用户与巡检都看不出原因。
     */
    if (!resp.ok) {
      const raw = await resp.text().catch(() => '');
      return { text: raw.trim().slice(0, 200).replace(/\s+/g, ' '), stream: null, status: resp.status };
    }
    return { text: "", stream: resp.body, status: resp.status };
  }
  const data = (await readJsonOrThrow(resp)) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
  if (!resp.ok) {
    const detail = data.error?.message ? `：${data.error.message}` : "";
    throw new LLMError(`LLM API 请求失败（HTTP ${resp.status}）${detail}`, resp.status);
  }
  return { text: data.choices?.[0]?.message?.content ?? "", stream: null, status: resp.status };
}

/** OpenAI 兼容视觉请求：content 数组 [text, image_url]（多模态标准协议） */
async function openaiVisionOnce(
  config: ResolvedLLMConfig,
  imageBase64: string,
  mimeType: string,
  prompt: string,
  system?: string,
): Promise<string> {
  const url = `${config.baseUrl}/chat/completions`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey) headers["Authorization"] = `Bearer ${config.apiKey}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const messages: Array<Record<string, unknown>> = [];
  if (system) messages.push({ role: "system", content: system });
  messages.push({
    role: "user",
    content: [
      { type: "text", text: prompt },
      { type: "image_url", image_url: { url: `data:${mimeType};base64,${imageBase64}` } },
    ],
  });
  try {
    const resp = await fetch(url, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({ model: config.model, messages, temperature: 0.2, stream: false }),
    });
    const data = (await readJsonOrThrow(resp)) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
    if (!resp.ok) {
      const detail = data.error?.message ? `：${data.error.message}` : "";
      const e = new LLMError(`视觉请求失败（HTTP ${resp.status}）${detail}`, resp.status);
      /**
       * B4201 — **视觉请求的失败必须记进 llm health**（用户反馈暴露）。
       *
       * 现场：`/api/health.aiLlm` 显示 `ready: true`，而 `/api/vision/assist` **实际 402**，
       * `lastFailureAt/Status/Reason` **全 null** —— 因为视觉路径（本函数）**从来没调 `noteLlmFailure`**
       * （文本路径 `openaiChatOnce` 是调了的）。
       * ⇒ "视觉模型今天签到没签到"这件事，`/api/health` 看不出来，只能靠用户报错。
       */
      noteLlmFailure(e, 'vision');
      throw e;
    }
    noteLlmSuccess('vision');
    return data.choices?.[0]?.message?.content ?? "";
  } catch (err) {
    if (controller.signal.aborted) {
      const e = new LLMError(`视觉请求超时（${REQUEST_TIMEOUT_MS / 1000}s）`);
      noteLlmFailure(e, 'vision');
      throw e;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Gemini 视觉请求：inlineData base64（Google GenAI 多模态标准协议） */
async function geminiVisionOnce(
  config: ResolvedLLMConfig,
  imageBase64: string,
  mimeType: string,
  prompt: string,
  system?: string,
): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey: config.apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
  const response = await ai.models.generateContent({
    model: config.model,
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          { inlineData: { mimeType, data: imageBase64 } },
        ],
      },
    ],
    config: {
      ...(system ? { systemInstruction: system } : {}),
      temperature: 0.2,
    },
  });
  return response.text || "";
}

// ═══════════════════════════════════════
// gemini 路径（@google/genai，原 server.ts 迁移）
// ═══════════════════════════════════════

function toGeminiContents(messages: LLMMessage[]): Array<{ role: string; parts: { text: string }[] }> {
  return messages
    .filter(m => m.role !== "system")
    .map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
}

async function geminiChatOnce(config: ResolvedLLMConfig, req: LLMRequest): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey: config.apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
  const messages = buildMessages(req);
  const response = await ai.models.generateContent({
    model: req.model || config.model,
    contents: toGeminiContents(messages),
    config: {
      ...(req.system ? { systemInstruction: req.system } : {}),
      ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
    },
  });
  return response.text || "";
}

async function* geminiStreamOnce(config: ResolvedLLMConfig, req: LLMRequest): AsyncGenerator<string> {
  const ai = new GoogleGenAI({
    apiKey: config.apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
  const messages = buildMessages(req);
  const streamResp = await ai.models.generateContentStream({
    model: req.model || config.model,
    contents: toGeminiContents(messages),
    config: {
      ...(req.system ? { systemInstruction: req.system } : {}),
      ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
    },
  });
  for await (const chunk of streamResp) {
    const text = chunk.text;
    if (text) yield text;
  }
}

// ═══════════════════════════════════════
// 重试
// ═══════════════════════════════════════

/**
 * 重试：fns[0] 为主候选，其余为 429 故障转移候选（B424，llm.failover429 开启时才非空）。
 * 非限流错误仍重试当前候选；429 先尝试切候选（短延迟），候选耗尽后指数+抖动退避。
 */
async function withRetry<T>(fns: Array<() => Promise<T>>): Promise<T> {
  const [primaryFn, ...failoverFns] = fns;
  // B424：开启故障转移时总调用次数真正受 MAX_TOTAL_ATTEMPTS 约束（3 次主候选 + 最多 3 次备选）；
  // 关闭时退回 MAX_ATTEMPTS（=3），与旧行为完全一致。
  const cap = failoverFns.length > 0 ? MAX_TOTAL_ATTEMPTS : MAX_ATTEMPTS;
  const queue = [...failoverFns];
  let attempt = 0;
  let total = 0;
  let lastErr: unknown;
  while (true) {
    try {
      total++;
      return await primaryFn();
    } catch (err) {
      lastErr = err;
      // B3545：同上——先判断「能否换端点」。否则 401/403/404 会被 isPermanent 先抛掉，
      // 让「换端点」成为不可达分支（实测流式 401 直接失败即是此因）。
      const canSwitch = (isRateLimited(err) || isEndpointBlocked(err)) && queue.length > 0 && total < cap;
      if (!canSwitch && isPermanent(err)) throw err;
      // B424：429 时逐个消费备选候选（每个候选独立一次机会，全部可达，不再静默截断）；
      // B3519：401/402/403/404（该端点对本账号不可用）同样消费候选——否则一个端点凭证/付费策略失效就整条链路失败。
      // 受总次数上限约束，避免重试放大。
      if (canSwitch) {
        const next = queue.shift()!;
        await sleep(800 + Math.random() * 700);
        try {
          total++;
          return await next();
        } catch (err2) {
          lastErr = err2;
          // 备选也因「端点不可用」失败时，继续消费下一个候选（而不是立刻抛给用户）
          if (isEndpointBlocked(err2) && queue.length > 0 && total < cap) {
            attempt--;   // 不把「换端点」计入主候选重试次数
            continue;
          }
          if (isPermanent(err2)) throw err2;
          // 候选也失败：回到主候选继续退避重试（落入下方常规重试）
        }
      }
      attempt++;
      if (attempt >= MAX_ATTEMPTS || total >= cap) throw lastErr;
      await sleep(isRateLimited(lastErr) ? rateLimitBackoff(attempt) : backoff(attempt));
    }
  }
}
