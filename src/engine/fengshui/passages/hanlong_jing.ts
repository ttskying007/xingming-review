/**
 * 《撼龙经》缠护重数补则（B1427）— 唐杨筠松撰（钦定四库全书本，殆知阁底本逐字）
 *
 * 注：撼龙经主体 53 条 HLJ_* 已在 hanlongjing.ts 接通（guwendao 底本）；
 * 本文件为 B1427 缠护关锁/穿心出脉/开帐穿心三则补则（HNL_*，殆知阁
 * docs/gj/txt/hanlong_jing.txt 逐字切分），并入 bySource['撼龙经'] 同一池。
 * 与 dragon_vein_trace.ts countWrappingLayers 量化判定对应。
 */
import { FengshuiPassage } from './types';

const source = '撼龙经';
const sourceUrl = 'local:docs/gj/txt/hanlong_jing.txt';

export const hanlongJingPassages: FengshuiPassage[] = [
  {
    id: 'HNL_001',
    text: '寻龙千万看纒山一重纒是一重关关门若有千重锁定有王侯居此间',
    source, chapter: '撼龙经·缠护关锁', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['纒山', '缠护', '关锁', '重关'],
    school: 'xingjia',
    rule: {
      dimension: 'sand',
      condition: { type: 'keyword_present', keywords: ['chanhu_layers_2', 'chanhu_layers_3plus'] },
      effect: {
        scoreDelta: 6,
        confidence: 0.75,
        aspect: '砂手缠护关锁——两侧多重纒山关锁，真气不泄',
        recommendation: '两侧缠护重数由 countWrappingLayers 实测（撼龙经「一重纒是一重关」），两重以上按贵格加分。',
      },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'HNL_002',
    text: '贵龙多是穿心出富龙只从傍生上',
    source, chapter: '撼龙经·穿心出脉', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['穿心出', '贵龙', '傍生'],
    school: 'xingjia',
    rule: {
      dimension: 'dragon',
      condition: { type: 'keyword_present', keywords: ['kaizhang_center'] },
      effect: {
        scoreDelta: 5,
        confidence: 0.6,
        aspect: '龙身穿心出脉——中出为贵龙，傍出为富龙',
        recommendation: '开帐中抽（穿心）与傍出之辨随开帐档注入，主贵气加分；傍出只主富，不做贵格判定。',
      },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'HNL_003',
    text: '嶂中有线穿心行帐不穿心不入相帐幕多时贵亦多一重只是富豪様两帐两幕是真龙',
    source, chapter: '撼龙经·开帐穿心', sourceUrl,
    sourceVerification: 'verified_original',
    keywords: ['开帐', '穿心', '帐幕', '两帐两幕'],
    school: 'xingjia',
    rule: {
      dimension: 'dragon',
      condition: { type: 'keyword_present', keywords: ['dragon_kaizhang'] },
      effect: {
        scoreDelta: 4,
        confidence: 0.65,
        aspect: '开帐多幕贵气递增——帐不穿心不入相',
        recommendation: '帐幕层数多者贵气亦多，单幕仅富；穿心中行方入贵格（与 HNL_002 互补，不叠加判贵）。',
      },
      applicableTo: ['yin'],
    },
  },
];
