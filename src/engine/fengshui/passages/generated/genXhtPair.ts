/**
 * 先后天八卦配合规则
 * 自动生成 - Phase8
 */
import { FengshuiPassage } from '../types';
const src = (s: string) => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: 'verified_original' as const });

export const genXhtPairPassages: FengshuiPassage[] = [
  { id: 'GEN_XHTPAIR_001', text: '先天乾位配后天震位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天乾","后天震","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_0_3'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先乾后震', recommendation: '先天乾后天震论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_002', text: '先天乾位配后天艮位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天乾","后天艮","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_0_6'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先乾后艮', recommendation: '先天乾后天艮论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_003', text: '先天兑位配后天离位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天兑","后天离","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_1_2'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先兑后离', recommendation: '先天兑后天离论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_004', text: '先天兑位配后天坎位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天兑","后天坎","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_1_5'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先兑后坎', recommendation: '先天兑后天坎论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_005', text: '先天离位配后天兑位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天离","后天兑","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_2_1'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先离后兑', recommendation: '先天离后天兑论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_006', text: '先天离位配后天巽位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天离","后天巽","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_2_4'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先离后巽', recommendation: '先天离后天巽论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_007', text: '先天离位配后天坤位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天离","后天坤","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_2_7'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先离后坤', recommendation: '先天离后天坤论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_008', text: '先天震位配后天乾位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天震","后天乾","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_3_0'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先震后乾', recommendation: '先天震后天乾论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_009', text: '先天震位配后天艮位为先后天相配大吉。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天震","后天艮","相配"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_3_6'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先震后艮', recommendation: '先天震后天艮配' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_010', text: '先天巽位配后天离位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天巽","后天离","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_4_2'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先巽后离', recommendation: '先天巽后天离论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_011', text: '先天巽位配后天坎位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天巽","后天坎","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_4_5'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先巽后坎', recommendation: '先天巽后天坎论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_012', text: '先天坎位配后天兑位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天坎","后天兑","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_5_1'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先坎后兑', recommendation: '先天坎后天兑论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_013', text: '先天坎位配后天巽位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天坎","后天巽","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_5_4'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先坎后巽', recommendation: '先天坎后天巽论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_014', text: '先天坎位配后天坤位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天坎","后天坤","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_5_7'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先坎后坤', recommendation: '先天坎后天坤论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_015', text: '先天艮位配后天乾位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天艮","后天乾","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_6_0'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先艮后乾', recommendation: '先天艮后天乾论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_016', text: '先天艮位配后天震位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天艮","后天震","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_6_3'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先艮后震', recommendation: '先天艮后天震论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_017', text: '先天坤位配后天离位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天坤","后天离","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_7_2'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先坤后离', recommendation: '先天坤后天离论' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_XHTPAIR_018', text: '先天坤位配后天坎位论五行生克。先天定体后天定用体用合一为上。', ...src('天玉经'), chapter: '先后天', keywords: ["先天坤","后天坎","论克"], school: '玄空派·先后天',
    rule: { dimension: 'facing', condition: { type: 'feature_match', features: ['xht_7_5'] }, effect: { scoreDelta: 4, confidence: 0.75, aspect: '先坤后坎', recommendation: '先天坤后天坎论' }, applicableTo: ['yin','yang'] } },
];
