/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI对话式命理解读引擎
 * 对标科技紫微AI咨询、天机命理对话功能
 */

// ============ 类型定义 ============

import type { KnownHistoryEvent } from "./types.ts";
import type { AuditTarget } from "./ai_audit/index.ts";
import {
  AUDIT_TARGET_NAMES,
  buildAuditLocalReplyPrompt,
  buildAuditSnapshotForTarget,
  buildAuditSystemPrompt,
  detectAuditTarget,
  generateAuditSuggestions,
  resolveInjectionLevel,
} from "./ai_audit/index.ts";

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  metadata?: {
    referencedEngines?: string[];
    confidence?: number;
    /** 审计目标（审计模式下由服务端 auditSummary.target 回填） */
    auditTarget?: string;
  };
}

/** 审计摘要（服务端 auditSummary 透传，供前端徽标展示） */
export interface AuditSummary {
  target: string;
  conflictsCount?: number;
  overallAgreement?: number;
}

export interface ChatContext {
  birthInfo: {
    name: string;
    birthDate: string;
    gender: string;
    birthPlace?: string;
  };
  analysisResult?: any;
  conversationHistory: ChatMessage[];
  /** 审计模式：开启后注入全量命盘快照并下发审计指令（反向校验排盘与结论） */
  auditMode?: boolean;
  /** 审计目标（服务端 detectAuditTarget 解析后回写，供 buildSystemPrompt 目标感知分支使用） */
  auditTarget?: AuditTarget;
  /** 已知事件/六亲信息：供审计模式下时辰反推与流年吻合度评估使用 */
  knownEvents?: KnownHistoryEvent[];
  /** 审计快照文本（客户端预构建，几 KB）：瘦身传输，服务端/本地降级优先复用，避免基于全量 report 二次构建 */
  auditSnapshot?: string;
  /** 知识库上下文（C2）：轻量 JSON 内置知识先行，回答时优先引用（qmind 知识库为二期选项） */
  knowledgeContext?: string;
}

export interface ChatRequest {
  message: string;
  context: ChatContext;
}

export interface ChatResponse {
  reply: string;
  suggestions: string[];
  referencedSources: string[];
}

// ============ 预设问题模板 ============

export const PRESET_QUESTIONS = [
  {
    category: '事业',
    questions: ['我适合什么行业？', '今年事业运势如何？', '何时适合创业？'],
  },
  {
    category: '感情',
    questions: ['我的正缘何时出现？', '今年桃花运如何？', '婚姻宫有什么特点？'],
  },
  {
    category: '财运',
    questions: ['我的财运格局如何？', '适合投资还是稳定收入？', '今年偏财运如何？'],
  },
  {
    category: '健康',
    questions: ['我需要注意哪些健康问题？', '今年健康运势？', '适合的养生方向？'],
  },
  {
    category: '学业',
    questions: ['我适合什么专业？', '考试运势如何？', '何时适合进修？'],
  },
  {
    category: '综合',
    questions: ['我的命格有什么特点？', '今年最需要注意什么？', '我的贵人方位在哪？'],
  },
];

// ============ 核心函数 ============

/**
 * 将引擎分析结果格式化为AI可用的上下文文本
 */
export function formatAnalysisForChat(analysisResult: any): string {
  if (!analysisResult) return '';

  const sections: string[] = [];

  // 八字信息
  if (analysisResult.astrometricData?.bazi) {
    const bazi = analysisResult.astrometricData.bazi;
    sections.push(`【八字四柱】年柱：${bazi.year || '—'}、月柱：${bazi.month || '—'}、日柱：${bazi.day || '—'}、时柱：${bazi.hour || '—'}`);
  }

  /**
   * **B5147** —— `ziweiChart` 存在但**内容不全**时，这里原来会直接 500。
   *
   * 实测（本机 `POST /api/chat`，context 带 `analysisResult.ziweiChart = {}`）：
   * `TypeError: Cannot read properties of undefined (reading 'undefined')`
   * —— 因为 `z.palaces[z.mingGong]` 等价于 `undefined[undefined]`。整条对话因此返回
   * 「服务内部错误（已记录）」。降级盘/裁剪盘/历史快照都可能给出这种"有 key、没内容"的报告，
   * 而**聊天不该因为盘面字段缺失而 500**（B3708b 已经为 `birthInfo` 缺失修过同一条）。
   * 现在逐项兜底：宫位数组/主星/四化/大限缺任何一个都只是少一行文字。
   */
  if (analysisResult.ziweiChart) {
    const z = analysisResult.ziweiChart as Record<string, any>;
    const palaces: any[] = Array.isArray(z.palaces) ? z.palaces : [];
    const mingPalace = palaces[z.mingGong as number];
    const mingStars = mingPalace?.mainStars?.length ? mingPalace.mainStars.join('、') : '空宫';
    const palaceSummary = palaces
      .map((p: any) => {
        const starText = (p?.mainStars ?? []).join('、') || '空宫';
        const sihuaText = (p?.sihua ?? []).length ? `〔${(p.sihua ?? []).join('/')}〕` : '';
        return `${p?.name ?? '—'}(${p?.dizhi ?? '—'})：${starText}${sihuaText}`;
      })
      .join('；');
    sections.push(`【紫微命盘】命宫主星：${mingStars}${palaceSummary ? `；各宫分布：${palaceSummary}` : ''}`);
    if (z.sihua) {
      sections.push(`【四化】化禄：${z.sihua.lu ?? '—'}、化权：${z.sihua.quan ?? '—'}、化科：${z.sihua.ke ?? '—'}、化忌：${z.sihua.ji ?? '—'}`);
    }

    // 当前大限
    try {
      const birthYear = new Date(analysisResult.inputData?.birthDateTime).getFullYear();
      const currentAge = new Date().getFullYear() - birthYear;
      const currentDaxian = z.daxian?.find((d: any) => currentAge >= d.startAge && currentAge <= d.endAge);
      if (currentDaxian) {
        const dp = z.palaces[currentDaxian.palace];
        sections.push(`【当前大限】${currentDaxian.startAge}-${currentDaxian.endAge}岁 ${dp?.name || ''}宫（${dp?.mainStars?.join('、') || '空宫'}）`);
      }
    } catch {}
  }

  // 八字五维评分
  if (analysisResult.baziScoring) {
    const b = analysisResult.baziScoring;
    sections.push(`【八字五维】日主旺衰：${b.wangshuaiScore}/100（${b.wangshuaiLevel}）、格局：${b.geJuName}、喜用神：${b.xiElements?.join('、') || '中和'}`);
  }

  // 铁板神数
  if (analysisResult.tiebanResult?.clauses?.length) {
    const clauses = analysisResult.tiebanResult.clauses
      .slice(0, 4)
      .map((c: any) => `[第${c.id}条] ${c.clause}`)
      .join('；');
    sections.push(`【铁板神数】${clauses}`);
  }

  // 邵子神数
  if (analysisResult.shaoziResult?.clauses?.length) {
    const clauses = analysisResult.shaoziResult.clauses
      .slice(0, 4)
      .map((c: any) => `[第${c.id}条] ${c.clause}`)
      .join('；');
    sections.push(`【邵子神数】${clauses}`);
  }

  // 皇极经世
  if (analysisResult.huangjiResult) {
    const h = analysisResult.huangjiResult;
    sections.push(`【皇极经世】值年卦：${h.annualGua}（卦气分：${h.guaEnergy}）`);
  }

  // 稳定性
  if (analysisResult.stability) {
    sections.push(`【盘相稳定性】${analysisResult.stability.stabilityScore}%`);
  }

  // 综合评定
  if (analysisResult.synthesisJudgement) {
    const s = analysisResult.synthesisJudgement;
    sections.push(`【综合评定】级别：${s.verdictGrade}、依据：${s.evidenceSummary}、谏言：${s.suggestedAction}`);
  }

  return sections.join('\n');
}

/**
 * 根据用户命盘数据构建系统提示词
 */
export function buildSystemPrompt(context: ChatContext): string {
  // B3708b：**没有命盘也要能聊**。`context` 只带 `{}`（新用户还没排盘就点开 AI 对话）时，
  // 旧实现直接 `birthInfo.name` → TypeError → 500「服务内部错误」。引擎本来就有
  // 「暂无排盘数据，请以通用命理知识作答」的降级分支，只是 birthInfo 这层没兜住。
  const { analysisResult } = context ?? {};
  // 类型上 birthInfo 是必填，但**运行时**可能没有（服务端 `POST /api/chat {context:{}}` 实测就这样）
  const birthInfo = ((context?.birthInfo ?? {}) as Partial<ChatContext['birthInfo']>);

  // 审计模式：委托审计提示词（角色 + 全量命盘快照 + 审计指令 + 输出规范）
  // 目标由服务端 detectAuditTarget 解析后回写（context.auditTarget），与审计分支行为保持一致，避免硬编码 general 导致目标分裂
  if (context.auditMode === true && analysisResult) {
    const target: AuditTarget = context.auditTarget || 'general';
    // 瘦身：客户端已预构建快照（几 KB 文本）时优先复用，避免基于全量 report 二次构建
    const snapshot = context.auditSnapshot ?? buildAuditSnapshotForTarget(analysisResult, target).snapshot;
    return buildAuditSystemPrompt(analysisResult, snapshot, target);
  }

  const analysisContext = analysisResult ? formatAnalysisForChat(analysisResult) : '（暂无排盘数据，请以通用命理知识作答）';

  return `你是"星命易学平台"AI命理顾问，一位精通中华传统命理学的专业学者。你精通紫微斗数、子平八字、铁板神数、邵子神数、皇极经世等多种命理体系，能够结合现代心理学和社会学视角，为用户提供专业、客观、有温度的命理咨询。

【用户基本信息】
姓名：${birthInfo.name || '未提供'}
性别：${birthInfo.gender || '未提供'}
出生日期：${birthInfo.birthDate || '未提供'}
出生地：${birthInfo.birthPlace || '未提供'}

【用户命盘数据】
${analysisContext}

${context.knowledgeContext ? `【知识库上下文】
${context.knowledgeContext}

` : ''}【回答规范】
1. 回答需专业、客观，避免绝对化断语（如"必定"、"绝对"），使用"倾向于"、"有此征兆"等表述
2. 结合命盘数据回答，引用具体的星曜、宫位、五行等依据
3. 对于健康、法律等专业问题，建议用户咨询专业人士
4. 不做生死预测、不做赌博/彩票预测
5. 鼓励积极面对人生，命理仅供参考
6. 回答简洁，控制在200字以内，除非用户要求详细分析
7. 如涉及具体年份运势，结合当前大限流年分析

【禁止事项】
- 禁止编造不存在的古籍条文
- 禁止做绝对化预测（如"一定会发财"）
- 禁止做医疗诊断
- 禁止预测赌博、彩票等投机结果`;
}

/**
 * 生成推荐问题（基于命盘数据智能推荐）
 */
export function generateSuggestions(context: ChatContext): string[] {
  const { analysisResult } = context;

  // 审计模式：委托审计推荐问题生成器（通用池 + 动态智能池）
  if (context.auditMode === true && analysisResult) {
    return generateAuditSuggestions(analysisResult, { knownEvents: context.knownEvents });
  }

  const suggestions: string[] = [];

  if (!analysisResult) {
    return [
      '我的命格有什么特点？',
      '今年整体运势如何？',
      '我适合什么行业？',
      '我的感情运势怎样？',
    ];
  }

  // 根据命盘数据智能推荐
  // B5147：`ziweiChart` 有 key 但 `palaces` 缺失时要能跳过（同 formatAnalysisForChat 的现场）
  if (analysisResult.ziweiChart) {
    const z = analysisResult.ziweiChart as Record<string, any>;
    const palaces: any[] = Array.isArray(z.palaces) ? z.palaces : [];
    const mingPalace = palaces[z.mingGong as number];
    if (mingPalace?.mainStars?.length) {
      suggestions.push(`我的命宫主星${mingPalace.mainStars[0]}有什么含义？`);
    }
    // 找出化忌所在宫位
    const jiPalace = palaces.find((p: any) => p.sihua?.includes('化忌'));
    if (jiPalace) {
      suggestions.push(`化忌在${jiPalace.name}宫需要注意什么？`);
    }
  }

  if (analysisResult.baziScoring) {
    const b = analysisResult.baziScoring;
    if (b.xiElements?.length) {
      suggestions.push(`我的喜用神${b.xiElements[0]}如何运用？`);
    }
  }

  // 通用推荐
  const defaultSuggestions = [
    '今年事业运势如何？',
    '我的财运格局怎样？',
    '感情方面有什么需要注意的？',
    '今年健康运势如何？',
  ];

  // 补充至4-5条
  for (const s of defaultSuggestions) {
    if (suggestions.length >= 5) break;
    if (!suggestions.includes(s)) suggestions.push(s);
  }

  return suggestions.slice(0, 5);
}

/**
 * 发送聊天消息（前端调用）
 */
export async function sendChatMessage(request: ChatRequest): Promise<ChatResponse> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: request.message,
      context: request.context,
    }),
  });

  if (!response.ok) {
    // 非 JSON 错误体（外层反代 413/502 等常返回 HTML/纯文本）：json() 失败时
    // 降级用 statusText 组装错误，永不出现"未知错误"；同时留痕便于服务端排查
    let errorData: { error?: string } | null = null;
    try {
      errorData = await response.json();
    } catch {
      // 非 JSON 错误体：读原始文本截断留痕
      try {
        const raw = await response.text();
        if (raw) console.warn('[AI] chat 请求失败（非 JSON 错误体）', response.status, response.statusText, raw.slice(0, 200));
      } catch { /* 错误体读取失败不影响抛出 */ }
    }
    const errorText = errorData?.error || response.statusText || '请求失败';
    const e = new Error(errorText) as Error & { status?: number; statusText?: string };
    // 附带 status/statusText 供调用方按 413/404/401/403 展示针对性提示（服务端已透传真实码）
    e.status = response.status;
    e.statusText = response.statusText;
    if (!errorData) console.warn('[AI] chat 请求失败', response.status, response.statusText);
    throw e;
  }

  return response.json();
}

/**
 * 生成唯一消息ID
 */
export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// ============ 本地降级应答引擎（无 Gemini API Key 时离线可用） ============

export type ChatIntent =
  | 'career'   // 事业
  | 'love'     // 感情
  | 'wealth'   // 财运
  | 'health'   // 健康
  | 'study'    // 学业
  | 'perf'     // 构建/渲染性能（C2：读取 build_analyze_log / bundle_stats 摘要）
  | 'fate'     // 命格
  | 'overall'  // 综合运势
  | 'other';   // 其他

const INTENT_KEYWORDS: Record<Exclude<ChatIntent, 'other'>, string[]> = {
  career: ['事业', '工作', '行业', '创业', '升职', '求职', '职业', '官运', '职场'],
  love: ['感情', '婚姻', '桃花', '恋爱', '正缘', '伴侣', '配偶', '婚配', '姻缘'],
  wealth: ['财运', '赚钱', '投资', '偏财', '正财', '财富', '理财', '钱财'],
  health: ['健康', '身体', '疾病', '养生', '病痛', '伤病'],
  study: ['学业', '考试', '学习', '专业', '进修', '考研', '升学'],
  perf: ['性能', '帧率', 'fps', '卡顿', '加载速度', '加载慢', '打包', '体积', '构建', '耗时', '内存', '渲染', '优化'],
  fate: ['命格', '命盘', '格局', '五行', '喜用神', '忌神', '主星', '四化', '八字', '紫微'],
  overall: ['运势', '今年', '整体', '注意', '贵人', '方位', '如何', '怎么样'],
};

export function detectChatIntent(message: string): ChatIntent {
  for (const [intent, kws] of Object.entries(INTENT_KEYWORDS) as [Exclude<ChatIntent, 'other'>, string[]][]) {
    if (kws.some((kw) => message.includes(kw))) return intent;
  }
  return 'other';
}

/**
 * 审计意图关键词（消息命中任一即判定为审计诉求）。
 * 供服务端在 auditMode 未显式开启时自动切换审计分支。
 */
// 收窄原则：仅保留「审计动作词」与「审计领域词」，排除咨询高频歧义词
// （验证/矛盾/冲突/校验/核对/复核/神数/条文/时辰/算法 等在日常咨询中高频出现，
//  误触发会导致普通问答被审计快照分支劫持，前端表现为「答非所问」）。
const AUDIT_INTENT_KEYWORDS = [
  // 审计动作词：排盘参数校验 / 时辰反推 / 结论复核
  '审计', '检查排盘', '排盘参数', '反推', '推时辰', '考刻', '校正', '矫正', '校正时辰', '时辰校正',
  // 审计领域词：数理起点 / 交叉互验 / 流年对照
  '置信度', '同源', '互校', '条文互验', '数理起点', '流年对照', '复核结果', '吉凶结论',
  // R4 冲突裁决典型问法（复合词，避免劫持“哪个系统看财运更准”类咨询）
  '哪个系统排得对', '哪套体系更可信', '哪个系统更准', '谁更可信', '结论更可信',
];

/**
 * 检测消息是否含审计意图（关键词匹配）。
 * 命中返回 true，供服务端自动切换 auditMode 分支。
 */
export function detectAuditIntent(message: string): boolean {
  return AUDIT_INTENT_KEYWORDS.some((kw) => message.includes(kw));
}

/** 从排盘结果中提取命盘要素（仅提取真实存在的字段，缺失自动降级，不编造） */
interface ChartFacts {
  baziPillar: string;
  mingStars: string;
  huajiPalace: string;
  geJuName: string;
  wangshuai: string;
  xiElements: string;
  daxian: string;
  tiebanClause: string;
  shaoziClause: string;
  hasChart: boolean;
}

function extractChartFacts(analysisResult: any): ChartFacts {
  const f: ChartFacts = {
    baziPillar: '', mingStars: '', huajiPalace: '', geJuName: '', wangshuai: '',
    xiElements: '', daxian: '', tiebanClause: '', shaoziClause: '', hasChart: false,
  };
  if (!analysisResult) return f;

  const bazi = analysisResult.astrometricData?.bazi;
  if (bazi) {
    f.baziPillar = `年柱${bazi.year || '—'} 月柱${bazi.month || '—'} 日柱${bazi.day || '—'} 时柱${bazi.hour || '—'}`;
    f.hasChart = true;
  }

  const z = analysisResult.ziweiChart;
  if (Array.isArray(z?.palaces)) {
    // B5147：统一走局部数组（`z.palaces[z.mingGong]` 在 palaces 缺失时是 `undefined[undefined]`）
    const palaces: any[] = z.palaces;
    const ming = palaces[z.mingGong as number];
    f.mingStars = ming?.mainStars?.length ? ming.mainStars.join('、') : '空宫';
    const ji = palaces.find((p: any) => p.sihua?.includes('化忌'));
    f.huajiPalace = ji ? `${ji.name}宫` : '';
    try {
      const birthYear = new Date(analysisResult.inputData?.birthDateTime).getFullYear();
      const age = new Date().getFullYear() - birthYear;
      const daxian = z.daxian?.find((d: any) => age >= d.startAge && age <= d.endAge);
      if (daxian) {
        const dp = z.palaces[daxian.palace];
        f.daxian = `${daxian.startAge}-${daxian.endAge}岁 ${dp?.name || ''}宫（${dp?.mainStars?.join('、') || '空宫'}）`;
      }
    } catch {}
    f.hasChart = true;
  }

  const b = analysisResult.baziScoring;
  if (b) {
    f.geJuName = b.geJuName || '';
    f.wangshuai = `${b.wangshuaiLevel || '中和'}（${b.wangshuaiScore ?? '—'}/100）`;
    f.xiElements = b.xiElements?.length ? b.xiElements.join('、') : '中和（无明显喜忌）';
    f.hasChart = true;
  }

  if (analysisResult.tiebanResult?.clauses?.length) {
    const c = analysisResult.tiebanResult.clauses[0];
    f.tiebanClause = `[第${c.id}条｜${c.domain || ''}] ${c.clause}`;
  }
  if (analysisResult.shaoziResult?.clauses?.length) {
    const c = analysisResult.shaoziResult.clauses[0];
    f.shaoziClause = `[第${c.id}条｜${c.category || ''}] ${c.clause}`;
  }
  return f;
}

const INTENT_LABEL: Record<ChatIntent, string> = {
  career: '事业', love: '感情', wealth: '财运', health: '健康',
  study: '学业', perf: '性能', fate: '命格', overall: '综合运势', other: '命盘',
};

const INTENT_READING: Record<ChatIntent, (f: ChartFacts) => string> = {
  career: (f) =>
    `从命盘看，${f.mingStars ? `命宫主星${f.mingStars}，` : ''}${f.geJuName ? `八字格局为${f.geJuName}，日主${f.wangshuai}，` : ''}事业方向可优先考虑与喜用神「${f.xiElements}」五行相合的行业（如喜木则宜文教、设计、木植相关）。${f.huajiPalace ? `化忌在${f.huajiPalace}提示该领域易有压力与波折，宜稳中求进、提前规划，避免冒进。` : ''}${f.daxian ? `当前大限（${f.daxian}）是事业布局的关键周期，可结合大限主星特性顺势而为。` : ''}传统观点认为：流年逢喜用神透干、或命宫主星得吉化时，是争取晋升/转岗/创业的有利窗口。`,
  love: (f) =>
    `从感情角度解读：${f.mingStars ? `命宫主星${f.mingStars}的性格特质会影响您在亲密关系中的相处模式（如杀破狼系较主动直接、机月同梁系偏温和务实）。` : ''}${f.huajiPalace ? `化忌在${f.huajiPalace}，若落夫妻宫或福德宫，提示感情中需多沟通、少猜疑，避免因敏感多虑造成误会。` : ''}${f.xiElements ? `五行喜用「${f.xiElements}」也可作为择偶方向的参考（如喜火则对方性格热情开朗、喜水则聪慧灵活）。` : ''}婚姻宫（日支）与夫妻宫星曜的吉凶组合，传统上代表婚恋缘分深浅，具体可结合完整命盘细断。`,
  wealth: (f) =>
    `财运方面：${f.geJuName ? `格局为${f.geJuName}，` : ''}${f.xiElements ? `喜用神「${f.xiElements}」决定财富获取的顺逆——选择与喜用五行相合的行业与理财方式，通常事半功倍。` : ''}${f.huajiPalace ? `化忌在${f.huajiPalace}（若落财帛宫或田宅宫）提示该财位易有破耗，需注意控制风险、避免高杠杆投资。` : ''}建议：正财主稳定收入，偏财主机遇收益；传统命理认为「身强财旺可任财，身弱财旺反为忌」，您的日主${f.wangshuai}，据此量力而行即可。`,
  health: (f) =>
    `健康方面（仅供参考，不构成医疗建议）：${f.baziPillar ? `四柱五行中` : ''}${f.xiElements ? `喜用「${f.xiElements}」的脏腑方向通常较易养护，反之忌神所主脏腑需多加留意（如金主肺/大肠、木主肝胆、水主肾/膀胱、火主心/小肠、土主脾胃）。` : ''}${f.huajiPalace ? `化忌在${f.huajiPalace}所对应的宫位与身心压力相关，宜规律作息、劳逸结合。` : ''}若出现身体不适，请务必及时就医，以现代医学诊断为准。`,
  study: (f) =>
    `学业方面：${f.mingStars ? `命宫主星${f.mingStars}反映学习风格——（如天机/文曲倾向灵活思辨、紫微/天府偏重体系化学习）。` : ''}${f.geJuName ? `八字格局${f.geJuName}可参考选择专业方向：` : ''}${f.xiElements ? `喜用神「${f.xiElements}」对应的领域较易学有所成（如喜金宜理工/财经、喜木宜文教/设计、喜火宜传媒/能源、喜水宜贸易/智慧类、喜土宜土木/管理）。` : ''}考试运势可结合流年文昌、驿马等神煞综合判断，考前宜劳逸结合、稳定心态。`,
  perf: (f) =>
    `性能相关问题与命盘无直接关联，我会读取本地构建统计工件（docs/build_analyze_log.txt / bundle_stats.html）给出数据化分析；若工件缺失，将提示运行构建命令生成。`,
  fate: (f) =>
    `您的命格概览：${f.baziPillar ? `四柱为「${f.baziPillar}」。` : ''}${f.mingStars ? `紫微命宫主星为${f.mingStars}。` : ''}${f.geJuName ? `八字格局为${f.geJuName}，日主${f.wangshuai}。` : ''}${f.xiElements ? `喜用神为「${f.xiElements}」，这是您命局的调候关键，生活与决策中多顺应喜用方向可收事半功倍之效。` : ''}${f.huajiPalace ? `化忌落${f.huajiPalace}是命局中最需修心的课题所在。` : ''}综合来看，命格有${f.wangshuai ? `「${f.wangshuai}」` : ''}的旺衰特征，配合大运流年的进退，各阶段重心不同，宜顺势而为、扬长避短。`,
  overall: (f) =>
    `综合运势解读：${f.daxian ? `您当前处于${f.daxian}的大限周期，这是近十年的主要运势背景，事业、感情、财运均在大限宫位框架下流转。` : ''}${f.mingStars ? `命宫主星${f.mingStars}定下全局基调。` : ''}${f.geJuName ? `格局${f.geJuName}与日主${f.wangshuai}决定承载福禄的能力。` : ''}${f.xiElements ? `流年逢喜用「${f.xiElements}」旺相的年份，整体顺畅度较高，宜把握机会；逢忌神之年则宜守不宜攻。` : ''}${f.huajiPalace ? `特别留意化忌在${f.huajiPalace}的提示，提前防范即可大幅降低负面影响。` : ''}`,
  other: (f) =>
    `针对您的问题，结合命盘给出如下参考：${f.baziPillar ? `四柱「${f.baziPillar}」` : ''}${f.mingStars ? `、命宫主星${f.mingStars}` : ''}是判断的核心依据。${f.xiElements ? `喜用神「${f.xiElements}」可贯穿于择业、择居、择偶等人生大事的决策参考。` : ''}建议您提出更具体的问题（如事业、感情、财运、健康、学业等方向），我可以为您做针对性的解析。`,
};

/**
 * 本地降级应答：无 Gemini API Key 时基于命盘数据 + 规则模板生成回答
 */
export function buildLocalReply(
  message: string,
  context: ChatContext,
): { reply: string; referencedSources: string[] } {
  // 审计分支：显式审计模式 或 消息触发审计意图 且 有排盘数据 → 离线审计回复
  if ((context.auditMode === true || detectAuditIntent(message)) && context.analysisResult) {
    const target = detectAuditTarget(message);
    // 瘦身：客户端已预构建快照（几 KB 文本）时优先复用，否则本地基于完整 report 构建
    const { snapshot, policy } = context.auditSnapshot
      ? { snapshot: context.auditSnapshot, policy: resolveInjectionLevel(target) }
      : buildAuditSnapshotForTarget(context.analysisResult, target, {
          knownEvents: context.knownEvents,
        });
        const cited: string[] = policy.serializers.map((key) =>
      ({ bazi: '子平八字', ziwei: '紫微斗数', qizheng: '七政四余', tieban: '铁板神数', shaozi: '邵子神数', huangji: '皇极经世', dading: '大定神数', cross: '跨系统验证', events: '事件证据', fengshui: '风水' } as Record<string, string>)[key],
    ).filter(Boolean);
    // 离线审计：抽取关键线索行 = 强信号线索（冲突/对照/事件/置信）优先 + 含具体数值的参数行补充
    // （黄经/宿度/条文编号/数理起点等是审计对照的事实源；若只保留冲突结论行，用户看不到任何具体数据）
    const CLUE_RE = /冲突|不一致|矛盾|吻合|置信|反推|仲裁|制化|互验|用户已知事件|流年|事件/;
    const KEY_VALUE_RE = /黄经|宿度|°|神煞|条文|\d+条|总数|FactSum|本命数|四柱|化禄|化忌/;
    const snapshotLines = snapshot
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const keyLines = [
      ...snapshotLines.filter((l) => CLUE_RE.test(l)),
      ...snapshotLines.filter((l) => !CLUE_RE.test(l) && KEY_VALUE_RE.test(l)),
    ].slice(0, 18);
    const eventsCount = Array.isArray(context.knownEvents) ? context.knownEvents.length : 0;
    const factsText = keyLines.length
      ? keyLines.map((l) => `· ${l}`).join('\n')
      : '（快照中未提取到冲突/对照线索，相关体系可能数据缺失）';
    return {
      // 正文复用 buildAuditLocalReplyPrompt（离线审计模板），头部保留审计元信息，避免内联模板重复实现
      reply: `【离线审计模式】
审计目标：${AUDIT_TARGET_NAMES[target]}（注入级别 ${policy.level}）
涉及体系：${cited.join('、') || '—'}
事件输入：${eventsCount ? `已注入 ${eventsCount} 条已知事件，可做流年/时辰对照` : '未注入（可在对话中补充「事件：2018年6月结婚」启用对照）'}

【关键审计线索】
${buildAuditLocalReplyPrompt(factsText)}`,
      referencedSources: [...new Set(cited)],
    };
  }

  // 性能意图（C2）：读取构建/打包统计工件摘要，无工件时降级提示
  if (detectChatIntent(message) === 'perf') {
    const perfSummary = readPerfArtifactsSync();
    return {
      reply: perfSummary
        ? `【构建性能分析】（依据本地统计工件）\n${perfSummary}`
        : '【性能分析】\n本地暂未找到构建性能统计工件（docs/build_analyze_log.txt / bundle_stats.html）。请先运行 `npm run build` 生成统计后再咨询；或配置 Gemini API Key 让我结合代码结构做人工分析。',
      referencedSources: ['构建性能'],
    };
  }

  const intent = detectChatIntent(message);
  const facts = extractChartFacts(context.analysisResult);

  if (!facts.hasChart) {
    return {
      reply: '您好，当前还未排盘，暂时无法结合您的命盘数据解读。建议先在「排盘」页面输入出生年月日时与出生地完成排盘，之后我就能基于四柱、紫微命盘、喜用神等为您做针对性解答。\n\n（当前为离线规则模式，未接入 Gemini API；如配置 API Key 将启用深度智能问答。）',
      referencedSources: [],
    };
  }

  const lines: string[] = ['【您的命盘摘要】'];
  if (facts.baziPillar) lines.push(`· 四柱：${facts.baziPillar}`);
  if (facts.mingStars) lines.push(`· 紫微命宫：${facts.mingStars}`);
  if (facts.geJuName) lines.push(`· 八字格局：${facts.geJuName}，日主${facts.wangshuai}`);
  if (facts.xiElements) lines.push(`· 喜用神：${facts.xiElements}`);
  if (facts.huajiPalace) lines.push(`· 化忌落：${facts.huajiPalace}（该领域是命局提示点）`);
  if (facts.daxian) lines.push(`· 当前大限：${facts.daxian}`);

  lines.push('', `【关于「${INTENT_LABEL[intent]}」的解读】`, INTENT_READING[intent](facts));

  const cited: string[] = [];
  if (facts.tiebanClause) {
    lines.push('', '· 铁板神数相关条文：' + facts.tiebanClause);
    cited.push('铁板神数');
  }
  if (facts.shaoziClause) {
    lines.push('', '· 邵子神数相关条文：' + facts.shaoziClause);
    cited.push('邵子神数');
  }
  if (facts.baziPillar) cited.push('子平八字');
  if (facts.mingStars) cited.push('紫微斗数');
  if (facts.geJuName) cited.push('七政四余');

  lines.push('', '（以上为离线规则模式解读，依据当前排盘数据生成，仅供参考；配置 Gemini API Key 后可获得更深度的智能问答。）');
  if (context.knowledgeContext) {
    const kb = context.knowledgeContext.slice(0, 600);
    lines.push('', `【知识库参考】（内置知识摘要，优先级低于命盘数据）\n${kb}${context.knowledgeContext.length > 600 ? '…' : ''}`);
    cited.push('内置知识库');
  }
  return { reply: lines.join('\n'), referencedSources: [...new Set(cited)] };
}

/**
 * 读取构建性能统计工件摘要（C2 perf 意图）。
 * Node 22.3+ 用 process.getBuiltinModule 免动态 import；浏览器环境（无 process）返回 '' 降级。
 */
function readPerfArtifactsSync(): string {
  try {
    const proc = (globalThis as any).process;
    if (!proc?.getBuiltinModule) return '';
    const fs = proc.getBuiltinModule('fs');
    const path = proc.getBuiltinModule('path');
    const base = path.resolve(proc.cwd(), 'docs');
    const lines: string[] = [];
    const logPath = path.join(base, 'build_analyze_log.txt');
    if (fs.existsSync(logPath)) {
      const rows = String(fs.readFileSync(logPath, 'utf8')).split('\n').map((l: string) => l.trim()).filter(Boolean);
      const keyRows = rows.filter((l: string) => /耗时|大小|体积|gzip|总大小|秒|MB|KB|chunk|完成|success|构建成功/.test(l)).slice(-15);
      lines.push(`【构建日志】${(keyRows.length ? keyRows : rows).slice(-10).join('\n')}`);
    }
    const htmlPath = path.join(base, 'bundle_stats.html');
    if (fs.existsSync(htmlPath)) {
      const html = String(fs.readFileSync(htmlPath, 'utf8'));
      const sizes = html.match(/[\d.]+ ?(MB|KB|B)(?=[^<]{0,40}(gzip|压缩|体积|大小))/g) || [];
      const big = html.match(/([\d.]+ ?MB)[^<]{0,60}/g)?.slice(0, 5) || [];
      lines.push(`【bundle_stats】${sizes.length ? `gzip 体积样本：${sizes.slice(0, 8).join('、')}` : '未解析到体积数据'}${big.length ? `；最大包：${big.slice(0, 3).join('；')}` : ''}`);
    }
    return lines.length ? lines.join('\n\n') : '';
  } catch {
    return '';
  }
}

// ============ 流式发送（SSE） ============

export interface StreamHandlers {
  onDelta: (delta: string) => void;
  signal?: AbortSignal;
}

export interface StreamChatResponse {
  reply: string;
  suggestions: string[];
  referencedSources: string[];
  mode: 'gemini' | 'local';
  /** 审计模式摘要（可选） */
  auditSummary?: AuditSummary;
}

/**
 * 流式发送聊天消息（前端调用，SSE 增量渲染打字机效果）
 */
export async function sendChatMessageStream(
  request: ChatRequest,
  handlers: StreamHandlers,
): Promise<StreamChatResponse> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: request.message, context: request.context, stream: true }),
    signal: handlers.signal,
  });

  if (!response.ok) {
    // 非 JSON 错误体（外层反代 413/502 等常返回 HTML/纯文本）：json() 失败时
    // 降级用 statusText 组装错误，永不出现"未知错误"；同时留痕便于服务端排查
    let errorData: { error?: string } | null = null;
    try {
      errorData = await response.json();
    } catch {
      // 非 JSON 错误体：读原始文本截断留痕
      try {
        const raw = await response.text();
        if (raw) console.warn('[AI] chat 请求失败（非 JSON 错误体）', response.status, response.statusText, raw.slice(0, 200));
      } catch { /* 错误体读取失败不影响抛出 */ }
    }
    const errorText = errorData?.error || response.statusText || '请求失败';
    const e = new Error(errorText) as Error & { status?: number; statusText?: string };
    // 附带 status/statusText 供调用方按 413/404/401/403 展示针对性提示（服务端已透传真实码）
    e.status = response.status;
    e.statusText = response.statusText;
    if (!errorData) console.warn('[AI] chat 请求失败', response.status, response.statusText);
    throw e;
  }

  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('text/event-stream')) {
    // 服务端未启用流式（兜底兼容）
    const data = await response.json();
    handlers.onDelta(data.reply || '');
    return {
      reply: data.reply || '',
      suggestions: data.suggestions || [],
      referencedSources: data.referencedSources || [],
      mode: data.mode === 'local' ? 'local' : 'gemini',
      auditSummary: data.auditSummary,
    };
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  let suggestions: string[] = [];
  let referencedSources: string[] = [];
  let mode: 'gemini' | 'local' = 'gemini';
  let auditSummary: AuditSummary | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data: ')) continue;
      let parsed: any;
      try {
        parsed = JSON.parse(trimmed.slice(6));
      } catch {
        continue;
      }
      // 服务端流中断错误：抛给调用方（handleSend catch 展示 ⚠️ 消息），避免截断回复被当完整结果；
      // 附带 status（服务端 SSE 错误事件已带），供调用方按 413/404 等展示针对性提示
      if (parsed.error) {
        const e = new Error(parsed.error) as Error & { status?: number };
        e.status = parsed.status;
        throw e;
      }
      if (parsed.delta) {
        full += parsed.delta;
        handlers.onDelta(parsed.delta);
      }
      if (parsed.mode) mode = parsed.mode;
      if (parsed.done) {
        suggestions = parsed.suggestions || [];
        referencedSources = parsed.referencedSources || [];
        auditSummary = parsed.auditSummary;
      }
    }
  }

  return { reply: full, suggestions, referencedSources, mode, auditSummary };
}
