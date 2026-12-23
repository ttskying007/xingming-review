
import { GoogleGenAI, Type, Chat, GenerateContentResponse } from "@google/genai";
import { LifeEvent, CandleData, TimeFrame, RelativeInfo, DestinyMeta, AnalysisStatus } from "../types.ts";
import { prompts } from "../prompts.ts";
import { normalizeCandles } from "../utils/candle_normalize.ts";
import { resolveModels, isModelUnavailableError } from "../utils/model_select.ts";
import { resolveApiKey } from "../utils/api_key.ts";

const getAIClient = () => {
  // B4290：本机用户密钥（localStorage）优先于构建期内联 key
  const resolved = resolveApiKey(process.env.GEMINI_API_KEY, typeof localStorage !== 'undefined' ? localStorage : null);
  if (!resolved.key) throw new Error("API_KEY environment variable is missing.");
  return new GoogleGenAI({ apiKey: resolved.key });
};

const extractJson = (str: string): any => {
  if (!str) return null;
  const match = str.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch (e) {
    return null;
  }
};

/**
 * B4277：模型名收进 `model_select`；"模型不可用"时**降级重试一次**（网络/限流不换模型）。
 */
const withModelFallback = async (
  ai: ReturnType<typeof getAIClient>,
  kind: 'prose' | 'flash',
  options: any, // eslint-disable-line @typescript-eslint/no-explicit-any
): Promise<any> => {
  const { primary, fallback } = resolveModels(kind);
  try {
    return await ai.models.generateContent({ ...options, model: primary });
  } catch (err) {
    if (!isModelUnavailableError(err) || fallback === primary) throw err;
    console.warn('[ai] 模型不可用，降级重试', { from: primary, to: fallback });
    return await ai.models.generateContent({ ...options, model: fallback });
  }
};

/** 流式版本（与上面同语义；降级时重新发起流） */
const withModelFallbackStream = async (
  ai: ReturnType<typeof getAIClient>,
  kind: 'prose' | 'flash',
  options: any, // eslint-disable-line @typescript-eslint/no-explicit-any
): Promise<any> => {
  const { primary, fallback } = resolveModels(kind);
  try {
    return await ai.models.generateContentStream({ ...options, model: primary });
  } catch (err) {
    if (!isModelUnavailableError(err) || fallback === primary) throw err;
    console.warn('[ai] 模型不可用（流式），降级重试', { from: primary, to: fallback });
    return await ai.models.generateContentStream({ ...options, model: fallback });
  }
};

const generateBlockWithRetry = async (
  ai: ReturnType<typeof getAIClient>,
  options: any,
  maxRetries = 3,
  onProgress?: (text: string) => void
): Promise<string> => {
  let attempt = 0;
  while (attempt < maxRetries) {
    let result = "";
    try {
      const stream = await withModelFallbackStream(ai, 'prose', options);
      let lastUpdate = 0;
      for await (const chunk of stream) {
        if (chunk.text) {
          result += chunk.text;
          if (onProgress) {
            const now = Date.now();
            if (now - lastUpdate > 300) {
              onProgress(result);
              lastUpdate = now;
            }
          }
        }
      }
      if (onProgress) {
        onProgress(result);
      }
      return result; // Successfully completed the stream
    } catch (e: any) {
      const errorMsg = e?.message || e?.toString() || '';
      // Exclude auth/client errors that won't succeed on retry
      // 413 上下文超长同为确定性错误：重试只会放大等待（旧退避 10s+20s+40s≈70s）
      if (
        e?.status === 400 || e?.status === 403 || e?.status === 404 || e?.status === 413 ||
        errorMsg.includes("API_KEY") || errorMsg.includes("Requested entity was not found")
      ) {
        throw e;
      }
      
      attempt++;
      console.warn(`[Gemini API] Error during generation/streaming: ${errorMsg}. Retrying attempt ${attempt}/${maxRetries}...`);
      if (attempt >= maxRetries) throw e;
      
      // 429 限流：短固定退避即可，指数放大徒增等待；其余指数退避温和化（attempt=1 → ~2s）
      const delay = e?.status === 429 ? 1500 : Math.pow(2, attempt) * 1000 + Math.random() * 500;
      await new Promise(res => setTimeout(res, delay));
    }
  }
  throw new Error("Max retries exceeded");
};

/**
 * 架构级分析引擎 V97.1 - 弹性并行分块架构
 * 针对提示词要求的 1-100 岁高密度推演（单年800字）进行专项优化
 */
export const analyzeTechnicalTrendStream = async (
  candles: CandleData[], 
  meta: DestinyMeta,
  feedbackHistory: string[],
  onProgress: (chunk: string, status: AnalysisStatus) => void
): Promise<string> => {
  const ai = getAIClient();
  const pillarStr = (meta?.pillars || []).map((p: any) => `${p?.stem || ''}${p?.branch || ''}`).join(' ');
  const relativesStr = (meta?.relatives || []).map(r => `[${r.type}: 属${r.zodiac}, 备注:${r.notes || '无'}]`).join(', ');
  
  const cacheKey = `lifeKline_cache_${pillarStr}_${feedbackHistory.join('-')}`;
  const cachedDataStr = localStorage.getItem(cacheKey);
  let cachedData: any = null;
  if (cachedDataStr) {
    try {
      cachedData = JSON.parse(cachedDataStr);
    } catch(e) {}
  }

  let fullAnalysis = "";
  let calibrationResults = "";
  let currentStartAge = 1;

  if (cachedData && cachedData.fullAnalysis && cachedData.calibrationResults) {
    fullAnalysis = cachedData.fullAnalysis;
    calibrationResults = cachedData.calibrationResults;
    currentStartAge = cachedData.currentStartAge || 1;
    onProgress(fullAnalysis, AnalysisStatus.GENERATING_YEARS);
    console.log(`[Cache Hit] Resuming analysis from age ${currentStartAge}`);
  } else {
    // 第一阶段：时空初始化与考时定刻（锁定核心参数）
    onProgress("", AnalysisStatus.GENERATING_METADATA);
    
    const initPrompt = `
      【系统初始化指令】
      档案：性别 ${meta.gender}, 四柱 ${pillarStr}, 经度 ${meta.longitude || 120.0}。
      六亲背景：${relativesStr}
      婚姻状态：${meta.marriageStatus}
      反馈历史：${feedbackHistory.join(' | ')}

      请严格执行提示词中“第一章：考时定刻与算法初始化”的内容。
      务必输出：
      1. 六亲因果校准结论（M匹配度、锁定基准S_Base、考证描述）。
      2. 子平五维量化推导表与旺衰分。
      3. 紫微原局能量看板与宫位Base。
      
      注意：这是全案的灵魂，请确保数理逻辑无懈可击。
    `;

    calibrationResults = await generateBlockWithRetry(ai, {
      contents: initPrompt,
      config: {
        systemInstruction: prompts.PROMPT_ROLE + "\n" + prompts.PROMPT_LOGIC_DETAILED + "\n" + prompts.PROMPT_LOGIC_STEP_1 + "\n" + prompts.PROMPT_LOGIC_STEP_2,
        temperature: 0.3,
      }
    }, 5, (text) => onProgress(text, AnalysisStatus.GENERATING_METADATA));

    fullAnalysis += calibrationResults + "\n\n---\n\n";
    localStorage.setItem(cacheKey, JSON.stringify({ fullAnalysis, currentStartAge: 1, calibrationResults, savedAt: Date.now() }));
    onProgress(fullAnalysis, AnalysisStatus.GENERATING_YEARS);
  }

  // 第二阶段：分块高密度并行/串行推演
  const totalYears = 100;
  const chunkSize = 5; 
  
  for (let startAge = currentStartAge; startAge <= totalYears; startAge += chunkSize) {
    const endAge = Math.min(startAge + chunkSize - 1, totalYears);
    
    const yearPrompt = `
      【时空推演指令 - 块：${startAge}-${endAge}岁】
      已锁定初始化参数：
      ${calibrationResults.substring(0, 1000)}... (省略重复内容)

      指令：基于 V97.0 标准，执行第 ${startAge} 岁至第 ${endAge} 岁的【逐年深度推演】。
      
      【强制质量标准与绝对核心约束】：
      1. 由于采用了分段异步推进，你当前只需专注于这 ${endAge - startAge + 1} 年。严禁简化！严禁压缩篇幅！
      2. 每一年的推演都必须独立占据至少800字以上的长度！绝不允许使用“以此类推”、“同上”、“综上所述”等词汇敷衍。
      3. 对于指定的每一年（从 ${startAge} 到 ${endAge}），必须严格包含：趋势分析、双ID条文（铁板/邵子）、古籍引用（精准卷篇）、具体运程征象、风险规避与九维评分过程。
      4. 不允许重写架构设定，只允许沿着设定的时间线展开极为详细的逐年内容。
      
      严禁省略任何年份，准备就绪，请立即展开这 ${endAge - startAge + 1} 年的推演。
    `;

    if (startAge > 1 && startAge !== currentStartAge) {
      await new Promise(res => setTimeout(res, 5000));
    }

    const currentChunkResult = await generateBlockWithRetry(ai, {
      contents: yearPrompt,
      config: {
        systemInstruction: prompts.PROMPT_ROLE + "\n" + prompts.PROMPT_LOGIC_DETAILED + "\n" + prompts.PROMPT_LOGIC_STEP_1 + "\n" + prompts.PROMPT_LOGIC_STEP_2,
        temperature: 0.7,
        thinkingConfig: { thinkingBudget: 4096 } // Lower thought budget to avoid token dropoffs
      }
    }, 5, (text) => onProgress(fullAnalysis + text, AnalysisStatus.GENERATING_YEARS)); 
    
    fullAnalysis += currentChunkResult + "\n\n---\n\n";
    localStorage.setItem(cacheKey, JSON.stringify({ fullAnalysis, currentStartAge: startAge + chunkSize, calibrationResults, savedAt: Date.now() }));
    onProgress(fullAnalysis, AnalysisStatus.GENERATING_YEARS);
  }

  // 第三阶段：终局看板与处方封印
  onProgress(fullAnalysis, AnalysisStatus.COMPLETING);
  
  const finalPrompt = `
    【终局封印指令】
    基于前面的百年推演，请执行：
    1. 第三章：终局看板与生命全景量化（均分、巅峰年龄、核心断语）。
    2. 归元与脱运判定（V97.0标准计算过程）。
    3. 第四章：系统性传世改命药方（地灵篇、人伦篇）。
    4. 结语：四六骈文寄语（字数 > 1000）。
  `;

  const finalResult = await generateBlockWithRetry(ai, {
    contents: finalPrompt,
    config: {
      systemInstruction: prompts.PROMPT_ROLE + "\n" + prompts.PROMPT_LOGIC_DETAILED,
      temperature: 0.8,
    }
  }, 5, (text) => onProgress(fullAnalysis + "\n\n" + text, AnalysisStatus.COMPLETING));

  fullAnalysis += "\n\n" + finalResult;
  localStorage.removeItem(cacheKey); // 清除缓存，以便下次可以重新生成
  onProgress(fullAnalysis, AnalysisStatus.SUCCESS);
  
  return fullAnalysis;
};

/**
 * 快速生成趋势图表数据
 */
export const generateLifeCandles = async (
  inputData: string, 
  timeFrame: TimeFrame, 
  meta: DestinyMeta,
  feedback?: string
): Promise<{events: LifeEvent[], candles: CandleData[]}> => {
  const pillars = meta?.pillars || [];
  const pillarStr = pillars.map((p: any) => `${p?.stem || ''}${p?.branch || ''}`).join(' ');
  const lon = meta.longitude || 120.0;

  try {
    const ai = getAIClient();
    const response = await withModelFallback(ai, 'prose', {
      contents: `四柱档案：${pillarStr} | 经度：${lon} | 反馈：${feedback || '无'}`,
      config: {
        systemInstruction: prompts.PROMPT_ROLE + "\n任务：快速生成 100 年量化趋势数据用于图表展示。需严格对应子平大运起伏。",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              age: { type: Type.STRING },
              open: { type: Type.NUMBER },
              close: { type: Type.NUMBER },
              high: { type: Type.NUMBER },
              low: { type: Type.NUMBER },
              title: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: ["age", "open", "close", "high", "low", "title", "description"],
          },
        },
        temperature: 0.1,
      }
    });
    
    const rawData = extractJson(response.text || "") || [];
    // B4276：LLM 输出先归一化（类型/越界/几何自洽），并把"丢了几条、修了几条"打点上报
    const normalized = normalizeCandles(rawData);
    if (normalized.dropped || normalized.geometryFixed || normalized.clamped) {
      console.warn('[life-candles] 归一化修正', {
        dropped: normalized.dropped,
        geometryFixed: normalized.geometryFixed,
        clamped: normalized.clamped,
        total: Array.isArray(rawData) ? rawData.length : 0,
      });
    }
    const events: LifeEvent[] = [];
    const candles: CandleData[] = [];
    
    normalized.candles.forEach((item: any, idx: number) => {
      const id = `ev-${idx}-${Date.now()}`;
      events.push({
        id, 
        age: item.age, 
        score: item.close, 
        title: item.title, 
        description: item.description, 
        type: item.close >= item.open ? 'milestone' : 'setback'
      });
      candles.push({
        age: item.age, 
        open: item.open, 
        close: item.close, 
        high: item.high, 
        low: item.low, 
        volatility: Math.abs(item.high - item.low), 
        // 星标稀疏化：仅显著涨跌（距中值 50 偏离 ≥25）才挂事件，避免星标铺满全图失去关键事件语义；
        // events 数组保持完整（编年简表列表需全部事件）
        event: Math.abs(item.close - 50) >= 25 ? events[events.length - 1] : undefined
      });
    });
    
    return { events, candles };
  } catch (error) {
    console.error("Candle Gen Error:", error);
    return { events: [], candles: [] };
  }
};
