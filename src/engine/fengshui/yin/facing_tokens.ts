/**
 * B1403：向法 token 生产（genFacingA 45 条中可判子集 26 token / 27 条，此前幽灵死规则零产出）
 *
 * 数据源与口径（developer_note）：
 *   ①组合对 7 条：sitting/facing 全等匹配（子午/壬丙/乾巽/艮坤鬼门/甲庚纯阳/卯酉日月/巳亥）
 *   ②形峦 4 条：facingMountain 存在→向得秀峰；nineStar.auspicious===false→向犯凶煞；
 *     无案朝砂+明堂开阔≥0.7→虚空向；玄武有靠（height>0）+明堂开阔≥0.6→坐实朝空
 *   ③犯煞：八干黄泉（向庚/丁忌坤来水、乙/丙忌巽、甲/癸忌艮、辛/壬忌乾）复用 checkHuangQuan；
 *     八煞黄泉（红囊经·论八煞黄泉断，向甲忌寅水等七向）复用 checkBaShaHuangQuan（B1425）
 *     （以向代坐查表，来水凶产、去水消煞反吉不产）
 *   ④水法：去水∈四库（辰戌丑未）→纳水归库；向方三合局宫∈长生/冠带/临官/帝旺→向乘生气
 *     （复用 SANHE_JU 坐山定局 + getStageForDirection 双山宫位）
 *   ⑤龙向：来龙二十四山卦 === 坐山卦 → 龙向同卦（MOUNTAIN_TO_GUA）
 *   ⑥分金：fenjinPrecision |offsetFromCenter|≤1.5° → 分金精准
 *   ⑦玄空盘（buildFlyingStarChart，非兼向）：向宫向星=当运→当运旺向/旺星到向；
 *     旺山星到向+旺向星到坐→上山下水；向宫山向双星=当运→双星到向；坐宫→双星到坐；
 *     向宫旺山星→山星下水；坐宫旺向星→向星上山；中宫令星→令星入囚；
 *     坐向对宫山星/向星互加=10→合十；全盘山向星同属 147/258/369 组→三般卦/父母三般卦
 *
 * 诚实不产（18 条）：void_line_facing（空亡线口径无数据，出卦≠空亡）、hidden_chant_facing/
 * reverse_hidden_chant（伏吟返吟全盘星象综合，与 period_tokens 同口径缺省）、city_gate_method
 * （向旁水无独立数据）、facing_dragon_water_match（龙水向三合复合条件）、receive_mountain_expel
 * （收山出煞旺衰综合）、through_ground_dragon（无透地六十龙数据）、main_needle_24/
 * middle_needle_dragon/seam_needle_water（罗盘三针泛论/无缝针数据）、twelve_stages_facing
 * （泛论条，宫位判定已由 facing_prosperous 覆盖）、assistant_star_method（辅星翻卦水法坐山口径
 * 非向）、seven_star_robbery（七星打劫秘法）、connected_pearls（连珠三般卦连续运星序）、
 * zero_spirit_method（正零神高低有水综合）、substitute_trigram（兼向替卦盘诚实缺省，同
 * period_tokens 口径）、flying_star_chart（排盘动作泛论）、chou_wei_water（丑未向+辛来丁去
 * 复合水法条件不硬凑）
 */
import type { TerrainFeature } from '../types';
import { buildFlyingStarChart } from '../yang/xuankong';
import { MOUNTAIN_TO_GUA } from '../yang/bazhai';
import { checkHuangQuan, checkBaShaHuangQuan, getStageForDirection } from './water_method';
import { directionOfShan } from './period_tokens';

/** 罗盘子集（与 YinLuopanInfo 结构兼容，避免环形依赖） */
export interface FacingTokenLuopan {
  sitting?: string;
  facing?: string;
  isJian?: boolean;
  fenjinPrecision?: { offsetFromCenter: number };
}

/** 二十四山组合对 → token（立向章 002-004/041/042/044/045） */
const PAIR_TOKENS: Array<[string, string, string]> = [
  ['子', '午', 'zi_wu_facing'],
  ['壬', '丙', 'ren_bing_facing'],
  ['乾', '巽', 'qian_xun_facing'],
  ['艮', '坤', 'gui_men_line'],
  ['甲', '庚', 'pure_yang_facing'],
  ['卯', '酉', 'mao_you_facing'],
  ['巳', '亥', 'si_hai_facing'],
];

/** 三合四大局旺相宫（长生/冠带/临官/帝旺） */
const PROSPEROUS_STAGES = new Set(['长生', '冠带', '临官', '帝旺']);
/** 四库（纳水归库） */
const STORAGE_MOUNTAINS = new Set(['辰', '戌', '丑', '未']);
/** 三般卦三组（1-4-7 / 2-5-8 / 3-6-9） */
const TRIGRAM_GROUPS: number[][] = [[1, 4, 7], [2, 5, 8], [3, 6, 9]];

export function produceFacingTokens(
  luopan: FacingTokenLuopan | null | undefined,
  tf?: Pick<TerrainFeature, 'facingMountain' | 'tableMountain' | 'mingTang' | 'waterEntry' | 'waterExit' | 'fourSymbols'> | null,
  dragonShan?: string,
  year: number = new Date().getFullYear(),
): string[] {
  const tokens: string[] = [];
  const push = (t: string): void => { if (!tokens.includes(t)) tokens.push(t); };
  const sitting = luopan?.sitting;
  const facing = luopan?.facing;

  // ①组合对
  if (sitting && facing) {
    for (const [s, f, tok] of PAIR_TOKENS) {
      if (sitting === s && facing === f) push(tok);
    }
  }

  // ②形峦
  if (tf?.facingMountain) push('peak_in_facing');
  if (tf?.facingMountain?.nineStar && tf.facingMountain.nineStar.auspicious === false) push('facing_evil_peak');
  if (!tf?.facingMountain && !tf?.tableMountain && (tf?.mingTang?.openness ?? 0) >= 0.7) push('empty_facing');
  if ((tf?.fourSymbols?.xuanwu?.height ?? 0) > 0 && (tf?.mingTang?.openness ?? 0) >= 0.6) push('solid_back_open_front');

  // ③八干黄泉（以向查表；来水凶产、去水消煞不产）+ 八煞黄泉（红囊经 HNJ_045，来去皆凶，B1425）
  if (facing && tf?.waterEntry?.direction) {
    try {
      if (checkHuangQuan(facing, tf.waterEntry.direction, '来水').isHuangQuan) push('yellow_spring');
      if (checkBaShaHuangQuan(facing, tf.waterEntry.direction).isBaSha) push('ba_sha_huangquan');
    } catch { /* 黄泉判定异常降级 */ }
  }

  // ④水法
  if (tf?.waterExit?.direction && STORAGE_MOUNTAINS.has(tf.waterExit.direction)) push('water_into_storage');
  if (sitting && facing) {
    const stage = getStageForDirection(facing, sitting);
    if (PROSPEROUS_STAGES.has(stage)) push('facing_prosperous');
  }

  // ⑤龙向同卦
  if (dragonShan && sitting && MOUNTAIN_TO_GUA[dragonShan] && MOUNTAIN_TO_GUA[sitting]
    && MOUNTAIN_TO_GUA[dragonShan] === MOUNTAIN_TO_GUA[sitting]) {
    push('facing_matches_dragon');
  }

  // ⑥分金精准
  const fp = luopan?.fenjinPrecision;
  if (fp && typeof fp.offsetFromCenter === 'number' && Math.abs(fp.offsetFromCenter) <= 1.5) push('precise_division');

  // ⑦玄空盘（非兼向、坐向齐全）
  if (sitting && facing && !luopan?.isJian) {
    try {
      const chart = buildFlyingStarChart(sitting, facing, year, false);
      const period = chart.period;
      const palaces = chart.palaces ?? [];
      const facingPalace = palaces.find(p => p.direction === directionOfShan(facing));
      const sittingPalace = palaces.find(p => p.direction === directionOfShan(sitting));
      const zhongPalace = palaces.find(p => p.direction === '中');
      if (facingPalace && sittingPalace && period >= 1 && period <= 9) {
        if (facingPalace.facingStar === period) {
          push('current_period_facing');
          push('prosperous_star_facing');
        }
        if (facingPalace.mountainStar === period && sittingPalace.facingStar === period) push('mountain_down_water_up');
        if (facingPalace.mountainStar === period && facingPalace.facingStar === period) push('double_star_facing');
        if (sittingPalace.mountainStar === period && sittingPalace.facingStar === period) push('double_star_sitting');
        if (facingPalace.mountainStar === period) push('mountain_star_in_water');
        if (sittingPalace.facingStar === period) push('facing_star_on_mountain');
        // 坐向对宫合十（山对山、向对向均=10）
        if (sittingPalace.mountainStar + facingPalace.mountainStar === 10
          && sittingPalace.facingStar + facingPalace.facingStar === 10) push('sum_to_ten');
      }
      if (zhongPalace && period >= 1 && period <= 9
        && (zhongPalace.mountainStar === period || zhongPalace.facingStar === period)) {
        push('imprisoned_star');
      }
      // 三般卦：九宫山向星齐备且同属一组
      if (palaces.length === 9 && palaces.every(p => p.mountainStar > 0 && p.facingStar > 0)) {
        for (const grp of TRIGRAM_GROUPS) {
          const gs = new Set(grp);
          if (palaces.every(p => gs.has(p.mountainStar) && gs.has(p.facingStar))) {
            push('three_trigram_harmony');
            push('parent_three_trigrams');
            break;
          }
        }
      }
    } catch { /* 排盘异常降级不阻塞 */ }
  }

  return tokens;
}
