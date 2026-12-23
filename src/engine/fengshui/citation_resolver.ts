/**
 * 古籍引用解析器
 *
 * 将 SchoolResult.passages 中的条文ID或描述性引用字符串
 * 解析为 StructuredCitation 对象，包含完整的原文内容、章节和来源信息。
 */

import type { StructuredCitation, FengshuiSourceVerification } from './types.ts';
import type { FengshuiPassage } from './passages/types.ts';
// 阶段2 W4：经供给适配层取条文（支持 W5 鉴权下发/测试注入，默认同步全量）
import { getAllPassages, getPassagesBySource } from './passages/passage_provider.ts';

// id 索引惰性构建：避免模块加载时即遍历全量条文，且注入源变更后自动重建
let passageById: Map<string, FengshuiPassage> | null = null;
let indexedFrom: FengshuiPassage[] | null = null;

function getPassageById(): Map<string, FengshuiPassage> {
  const all = getAllPassages();
  if (!passageById || indexedFrom !== all) {
    passageById = new Map(all.map(p => [p.id, p]));
    indexedFrom = all;
  }
  return passageById;
}

function passageToCitation(
  passage: FengshuiPassage,
  schoolName?: string,
): StructuredCitation {
  const keywords = passage.keywords?.slice(0, 3).join('、') || '';
  const relevance = schoolName
    ? `${schoolName}分析引用《${passage.source}》${passage.chapter || ''}：${keywords}`
    : `引用《${passage.source}》${passage.chapter || ''}：${keywords}`;

  return {
    sourceBook: passage.source,
    chapter: passage.chapter,
    originalText: passage.text,
    modernExplanation: undefined,
    relevanceReason: relevance,
    sourceVerification: passage.sourceVerification as FengshuiSourceVerification,
  };
}

export function resolvePassagesToCitations(
  passageIds: string[],
  schoolName?: string,
): StructuredCitation[] {
  const citations: StructuredCitation[] = [];
  const seen = new Set<string>();

  for (const ref of passageIds) {
    if (!ref || typeof ref !== 'string') continue;

    const exactMatch = getPassageById().get(ref);
    if (exactMatch) {
      if (!seen.has(exactMatch.id)) {
        seen.add(exactMatch.id);
        citations.push(passageToCitation(exactMatch, schoolName));
      }
      continue;
    }

    const parts = ref.split('·');
    const bookName = parts[0].trim();
    const chapterHint = parts.length > 1 ? parts.slice(1).join('·').trim() : undefined;

    const bookPassages = getPassagesBySource()[bookName];
    if (bookPassages && bookPassages.length > 0) {
      let matched = false;
      if (chapterHint) {
        for (const passage of bookPassages) {
          if (passage.chapter && passage.chapter.includes(chapterHint)) {
            if (!seen.has(passage.id)) {
              seen.add(passage.id);
              citations.push(passageToCitation(passage, schoolName));
            }
            matched = true;
          }
        }
      }
      if (!matched) {
        const limit = Math.min(2, bookPassages.length);
        for (let i = 0; i < limit; i++) {
          const passage = bookPassages[i];
          if (!seen.has(passage.id)) {
            seen.add(passage.id);
            citations.push(passageToCitation(passage, schoolName));
          }
        }
      }
      continue;
    }

    citations.push({
      sourceBook: bookName,
      chapter: chapterHint,
      originalText: ref,
      relevanceReason: schoolName
        ? `${schoolName}分析引用《${bookName}》作为理论依据`
        : `引用《${bookName}》作为理论依据`,
      sourceVerification: 'inferred',
    });
  }

  return citations;
}

export function collectAllCitations(
  results: Array<{ passages?: string[]; schoolName?: string; structuredCitations?: StructuredCitation[] }>,
): StructuredCitation[] {
  const all: StructuredCitation[] = [];
  const seen = new Set<string>();

  for (const result of results) {
    if (result.structuredCitations && result.structuredCitations.length > 0) {
      for (const citation of result.structuredCitations) {
        const key = `${citation.sourceBook}:${citation.originalText}`;
        if (!seen.has(key)) {
          seen.add(key);
          all.push(citation);
        }
      }
      continue;
    }

    if (result.passages && result.passages.length > 0) {
      const citations = resolvePassagesToCitations(result.passages, result.schoolName);
      for (const citation of citations) {
        const key = `${citation.sourceBook}:${citation.originalText}`;
        if (!seen.has(key)) {
          seen.add(key);
          all.push(citation);
        }
      }
    }
  }

  return all;
}
