import { RuleDefinition } from './types';
import { EXPANSION_RULES } from './expansion_rules';
import { CORE_RULES } from './core_rules';
import { STAR_PALACE_PASSAGE_RULES } from './star_palace_rules';
import { developerRules, VERIFIED_RULES } from './rule_data';

// Re-export data for direct access
export { developerRules, VERIFIED_RULES } from './rule_data';

export const RULE_BASE: RuleDefinition[] = [...developerRules, ...VERIFIED_RULES, ...EXPANSION_RULES, ...CORE_RULES, ...STAR_PALACE_PASSAGE_RULES];

/** 所有可评分规则（原200条 + 扩充300+条 + 果老14条核心观测 + 十一曜定格132条） */
export const ALL_SCORABLE_RULES: RuleDefinition[] = [...VERIFIED_RULES, ...EXPANSION_RULES, ...CORE_RULES, ...STAR_PALACE_PASSAGE_RULES];