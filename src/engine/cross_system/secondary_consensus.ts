/**
 * B4480 —— 旁证（大定九域 / 奇门用神）目前**只展示、不参与判断** ⇒ "九系论证"仍是 5 系说话
 *
 * B4475 把两系以 `scoring:'not-scored'` 挂成旁证（不改分、不进一致性矩阵），这是刻意保守；
 * 但用户要的"论证"是"这些体系到底同不同意"，缺这一步，旁证只是装饰。
 *
 * 本批出一个**最小的、只降不升**的裁决（保守原则）：
 *   · 大定 `level: good/bad/mid` → 吉/凶/平；奇门无分级 → 不计票（只作说明）；
 *   · 与五系结论比较：
 *       5 系看吉（或 agreement=strong/moderate 且无凶向）而旁证出**凶** ⇒ 降一档并写原因；
 *       5 系看凶而旁证出**吉** ⇒ 同样降一档（分歧本身值得提示）；
 *       其余 ⇒ 保持，并标注"同向/无旁证"；
 *   · **只降不升**：旁证一致也**不**把 weak 抬成 moderate（避免"凭旁证加分"）。
 *
 * 输出 `advisoryConsensus`：`{ agreement, fiveSystem, secondaryVote, relation, note, advisory: true }`
 * —— 只是**标签**，不参与评分（`scoring` 仍由五系与既有权重决定）。
 */

export type SecondaryVerdict = 'ji' | 'ping' | 'xiong';

export type AgreementLevel = 'strong' | 'moderate' | 'weak' | 'conflict';

export interface AdvisoryConsensus {
  /** 裁决后的（只降不升）一致性标签 */
  agreement: AgreementLevel;
  /** 五系原始一致性（未受旁证影响） */
  fiveSystem: AgreementLevel;
  /** 旁证票数（大定九域各级计数；奇门不计票） */
  secondaryVote: { ji: number; ping: number; xiong: number };
  /** 旁证与五系的关系 */
  relation: 'aligned' | 'contradicted' | 'no-evidence';
  /** 一句话说明（可展示） */
  note: string;
  /** 明确的"仅供提示"标记 */
  advisory: true;
}

const DOWNGRADE: Record<AgreementLevel, AgreementLevel> = {
  strong: 'moderate',
  moderate: 'weak',
  weak: 'conflict',
  conflict: 'conflict',
};

/** 大定九域的 `level` → 总结（`mid` 记平；缺省不计票） */
export function secondaryVerdictOf(level?: string | null): SecondaryVerdict | null {
  const l = String(level ?? '').trim().toLowerCase();
  if (l === 'good') return 'ji';
  if (l === 'bad') return 'xiong';
  if (l === 'mid') return 'ping';
  return null;
}

/** 五系结论方向（用于与旁证比对）：strong/moderate 且非 conflict ⇒ 视为"偏吉"；conflict ⇒ 分歧 */
function fiveDirection(five: AgreementLevel): 'positive' | 'mixed' {
  return five === 'strong' || five === 'moderate' ? 'positive' : 'mixed';
}

/**
 * 组合：**只降不升**。
 * @param five 五系原始 agreement
 * @param levels 旁证条目的大定等级（`good`/`bad`/`mid`；奇门传 null）
 */
export function combineAdvisoryConsensus(five: AgreementLevel, levels: Array<string | null | undefined>): AdvisoryConsensus {
  const vote = { ji: 0, ping: 0, xiong: 0 };
  for (const lv of levels) {
    const v = secondaryVerdictOf(lv);
    if (v === 'ji') vote.ji += 1;
    else if (v === 'xiong') vote.xiong += 1;
    else if (v === 'ping') vote.ping += 1;
  }
  const voted = vote.ji + vote.ping + vote.xiong;
  if (voted === 0) {
    return {
      agreement: five, fiveSystem: five, secondaryVote: vote, relation: 'no-evidence',
      note: '无可用旁证（大定九域未命中/奇门事项不一致）——一致性沿用五系结论', advisory: true,
    };
  }

  const dir = fiveDirection(five);
  /**
   * 只在**方向相反**时算相左：五系偏吉（strong/moderate）而旁证以凶为主。
   * `five === 'conflict'` 时**无方向可比** —— 此时旁证说吉只是"站到某一侧"，不算矛盾（首版把它算成相左，语义错）。
   */
  const contradicted = dir === 'positive' && vote.xiong > vote.ji;
  if (!contradicted) {
    return {
      agreement: five, fiveSystem: five, secondaryVote: vote, relation: 'aligned',
      note: five === 'conflict'
        ? `旁证不构成新矛盾（吉${vote.ji}/平${vote.ping}/凶${vote.xiong}；五系本身分歧，旁证无法裁决）——一致性沿用五系结论`
        : `旁证与五系同向（吉${vote.ji}/平${vote.ping}/凶${vote.xiong}）——一致性沿用五系结论`, advisory: true,
    };
  }

  const next = DOWNGRADE[five];
  return {
    agreement: next, fiveSystem: five, secondaryVote: vote, relation: 'contradicted',
    note: `旁证与五系方向相左（吉${vote.ji}/平${vote.ping}/凶${vote.xiong}）⇒ 标签由 ${five} 降为 ${next}（仅提示，不改分）`,
    advisory: true,
  };
}
