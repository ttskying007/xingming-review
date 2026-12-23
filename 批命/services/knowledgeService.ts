/**
 * R4 知识库关键字识别前端服务（批命 App）
 *
 * 调用 GET /api/knowledge/identify?text=…（PROFILE_QUERY_TOKEN 鉴权，复用
 * customer-profile 同款 X-Profile-Token 头）。输入自由文本（可含姓名/昵称/手机/
 * 身份证号/邮箱/QQ/地址/车牌等一个或多个关键字），返回候选列表：
 *   候选 = 命主档案 或 其他人员（六亲/配偶）档案 + 命中字段 + 置信度。
 */

export interface KnowledgeCandidate {
  person: {
    id: string;
    identity: '命主' | '其他人员';
    /** 与命主关系：命主为空串；其他人员为 配偶/父/母/兄/子/女… */
    relation: string;
    name: string;
    profile: Record<string, string>;
  };
  matched: { dimension: string; keyword: string }[];
  confidence: number;
}

export interface KnowledgeIdentifyResult {
  ok: boolean;
  candidates: KnowledgeCandidate[];
  error?: string;
}

/** 关键字识别（text 可含多个关键字/上下文；token 为空则不带鉴权头，随服务端策略走） */
export async function identifyKnowledge(
  text: string,
  token: string,
  apiBase: string,
): Promise<KnowledgeIdentifyResult> {
  try {
    const res = await fetch(`${apiBase}/api/knowledge/identify?text=${encodeURIComponent(text)}`, {
      headers: token ? { 'X-Profile-Token': token } : {},
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, candidates: [], error: data?.error || `识别失败（HTTP ${res.status}）` };
    }
    return { ok: true, candidates: data?.candidates ?? [] };
  } catch {
    return { ok: false, candidates: [], error: '无法连接资料服务' };
  }
}
