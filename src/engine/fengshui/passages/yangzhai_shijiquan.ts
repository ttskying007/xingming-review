/**
 * 《阳宅十书十集全》补遗 — 宅形吉凶歌·水池方位歌
 *
 * 十集全本独有的白话宅形歌诀（现库《阳宅十书》343 条未覆盖部分）：
 * 水池方位吉凶、宅基左右长短、宅周坟林四角之断。
 * 原文来源：本地扫描 174 页（补充资料_提取/阳宅十书十集全*.ocr.txt，
 * 与古今图书集成·堪舆部第675卷同源互校）。
 * 木刻竖排 OCR 列序有乱，条文按歌诀逐句校对整理，标 paraphrased。
 */
import { FengshuiPassage } from './types';

const source = '阳宅十书十集全';

export const yangzhaiShijiquanPassages: FengshuiPassage[] = [
  // ── 水池方位歌 ──
  {
    id: 'YZSJQ_001', text: '西北乾宫有水池，安身甚是不相宜。不逢喜事多悲泣，初虽富时终残疾。', source, chapter: '水池方位歌', sourceVerification: 'paraphrased', keywords: ['乾宫水池', '西北池', '先富后疾'], school: '阳宅派',
  },
  {
    id: 'YZSJQ_002', text: '辰巳有池塘，儿孙旺相家资盛。左水来射午宫，先富后终衰。此宅左右水长渠，久后儿孙福禄齐。', source, chapter: '水池方位歌', sourceVerification: 'paraphrased', keywords: ['辰巳池塘', '左右长渠', '午宫射水'], school: '阳宅派',
    // B1487：左右水长渠久后儿孙福禄齐——水环抱 produced token 正向（water 意图域口径 B1470）
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_embrace'] }, effect: { scoreDelta: 3, confidence: 0.65, aspect: '左右水长渠', recommendation: '此宅左右水长渠，久后儿孙福禄齐（阳宅十书十集全）' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'YZSJQ_003', text: '此屋西边有水池，人若居之最不宜。牛羊不旺人丁少，兴盛小数长有官防。', source, chapter: '水池方位歌', sourceVerification: 'paraphrased', keywords: ['西边水池', '人丁不旺', '官防'], school: '阳宅派',
  },
  // ── 宅形吉凶歌 ──
  {
    id: 'YZSJQ_004', text: '此宅右短左边长，假令左短有何妨，后边齐整方圆吉，子孙兴旺田蚕旺，家道富贵出英豪。', source, chapter: '宅形吉凶歌', sourceVerification: 'paraphrased', keywords: ['左右长短', '后边方圆', '宅基形状'], school: '阳宅派',
  },
  {
    id: 'YZSJQ_005', text: '中央正面四面高，修中计有何妨，修造安庄终迪吉，庶人居之出贤良。后有山可安庄，家财盛旺子孙昌。', source, chapter: '宅形吉凶歌', sourceVerification: 'paraphrased', keywords: ['四面高中央', '后有山', '安庄'], school: '阳宅派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ['house_back_mountain'] }, effect: { scoreDelta: 2, confidence: 0.65, aspect: '后山安庄', recommendation: '宅后有山为靠，四势环卫中央而居，家宅安稳人财两旺' }, applicableTo: ['yang'] },
  },
  {
    id: 'YZSJQ_006', text: '此宅前后有坟林，凡事未通不遂心，家财破散终无吉，家中常被鬼贼侵。左边孤坟莫施工，此地安庄甚是凶，疾病缠身终不吉。', source, chapter: '宅形吉凶歌', sourceVerification: 'paraphrased', keywords: ['宅畔坟林', '孤坟', '阴煞侵宅'], school: '阳宅派',
  },
  {
    id: 'YZSJQ_007', text: '此宅四角有林桑，祸起之时不可当。若遇明师重改造，免教后辈受灾殃。', source, chapter: '宅形吉凶歌', sourceVerification: 'paraphrased', keywords: ['四角林桑', '改造', '宅周树木'], school: '阳宅派',
  },
  {
    id: 'YZSJQ_008', text: '东北丘坟在艮方，成家立计有何妨。前面宽此地修造，人口百事先成后来难。此宅东有大山，又孤又寡又寒，顺遭口舌多灾。', source, chapter: '宅形吉凶歌', sourceVerification: 'paraphrased', keywords: ['艮方丘坟', '东有大山', '孤寡口舌'], school: '阳宅派',
  },
];
