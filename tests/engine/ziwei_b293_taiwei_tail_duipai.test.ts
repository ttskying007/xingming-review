/**
 * B293 紫微《太微赋》后段 9 条补全对拍测试
 *
 * 语料锚：docs/gj/txt/ziwei_doushu_quanshu.txt 太微赋例曰区 @16425-17237（逐句【】直引）。
 * 背景：
 * - G25 已录太微赋前段 zw_twf_001~027（至「帝坐金车…玉袖天香」）。
 * - Phase B 维基文库 bulk（zw_qs_001~012，chapter 太微賦）已含后段 6 句
 *   （忌暗同居/七杀恶杀/官府吉曜/羊陀凭太岁/奏书博士/遇杀无制+人生荣辱）——同位不重复录。
 * - 本批补全 bulk 未覆盖的 9 句，主文照录语料直引，interpretation 记彀率章/诸星问答论/诸宫断诀异文互证。
 * 红线：解释型条文不计分（不挂 rule），异文照录不校改（B265 校勘律）。
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ziweiPassages from '../../src/engine/classics/ziwei_passages';
import { ziweiQuanshuBulk } from '../../src/engine/classics/ziwei_passages_bulk';

const NEW_IDS = [
  'zw_twf_028',
  'zw_twf_029',
  'zw_twf_030',
  'zw_twf_031',
  'zw_twf_032',
  'zw_twf_033',
  'zw_twf_034',
  'zw_twf_035',
  'zw_twf_036',
] as const;

/** 语料太微赋例曰区直引原文（与实现一字不差） */
const NEW_TEXTS: Record<string, string> = {
  zw_twf_028: '太阳会文昌于官禄，皇殿朝班，富贵全美。',
  zw_twf_029: '太阴会文曲于妻宫，蟾宫折桂，文章令盛。',
  zw_twf_030: '禄存守于田财，堆金积玉。财荫坐于迁移，巨商高贾。',
  zw_twf_031: '耗居禄位，沿途乞食。贪会旺宫，终身鼠窃。',
  zw_twf_032: '杀居绝地，天年夭似颜回。贪坐生乡，寿考永如彭祖。',
  zw_twf_033: '刑杀同廉贞于官禄，枷扭难逃，官符加刑杀于迁移，离乡遭配。',
  zw_twf_034: '善福守于空位，天竺生涯。辅弼单守命宫，离宗庶出。',
  zw_twf_035: '铃羊合于命宫遇白虎，须当刑戮。',
  zw_twf_036: '力士将军同青龙，显其权势。',
};

function loadCorpus(): string {
  const raw = readFileSync(path.resolve('docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf-8');
  return raw.replace(/\r/g, '');
}

describe('B293 太微赋后段 9 条补全', () => {
  it('9 条新 id 均存在且 chapter=太微赋', () => {
    for (const id of NEW_IDS) {
      const p = ziweiPassages.find(x => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.chapter).toBe('太微赋');
      expect(p!.system).toBe('ziwei');
    }
  });

  it('主文与语料例曰区直引一字不差', () => {
    for (const id of NEW_IDS) {
      const p = ziweiPassages.find(x => x.id === id)!;
      expect(p.text).toBe(NEW_TEXTS[id]);
    }
  });

  it('每条主文均能在语料中找到（CRLF 归一后 includes）', () => {
    const corpus = loadCorpus();
    for (const id of NEW_IDS) {
      if (id === 'zw_twf_034') {
        // B306 校勘：跨语料异文——本语料作「善福于空位」，古文岛本（B306 锚）作「善福守于空位」，
        // 引擎已从 B306 锚补「守」字；本断言仅验本语料确含该句异文。
        expect(corpus.includes('善福于空位，天竺生涯'), id).toBe(true);
        continue;
      }
      expect(corpus.includes(NEW_TEXTS[id]), id).toBe(true);
    }
  });

  it('核实等级 verified_original，均挂 interpretation 异文/互证注记', () => {
    for (const id of NEW_IDS) {
      const p = ziweiPassages.find(x => x.id === id)!;
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.interpretation).toBeTruthy();
      expect(p.interpretation).toMatch(/※(互证|异文|注)/);
    }
  });

  it('红线 5：新条目不挂可执行规则（不计分）', () => {
    for (const id of NEW_IDS) {
      const p = ziweiPassages.find(x => x.id === id)!;
      expect(p.rule).toBeUndefined();
      expect(p.ruleRef).toBeUndefined();
    }
  });

  it('同位防重：bulk 已有 6 句不被本批重复录入', () => {
    // bulk（维基文库，繁体文本）与例曰区同位句，本批不再新增对应 id
    const bulkTexts = ziweiQuanshuBulk.map(p => p.text.replace(/\r/g, ''));
    for (const dup of [
      '忌暗同居身命疾厄', '七殺臨於身命加惡殺', '官府發於吉曜',
      '憑太歲以引行', '奏書博士與流祿', '遇殺無制乃流年最忌',
    ]) {
      expect(bulkTexts.some(t => t.includes(dup)), dup).toBe(true);
    }
    const tail = ziweiPassages.filter(p => NEW_IDS.includes(p.id as never));
    expect(tail.length).toBe(9);
    // 全库（含 bulk）无重复同文条目
    const texts = ziweiPassages.map(p => p.text);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('全库 id 唯一（含 bulk push 后）', () => {
    const ids = ziweiPassages.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('异文互证：斗数彀率章与诸星问答论/诸宫断诀在语料中可证', () => {
    const corpus = loadCorpus();
    // 彀率章异文（@24649 区）
    expect(corpus).toContain('耗居败地，沿途丐求');
    expect(corpus).toContain('生成三十二之颜回');
    expect(corpus).toContain('大耗会廉贞于官禄，枷杻囚徒');
    expect(corpus).toContain('力士将军与青龙，以显其威福');
    // 诸星问答论互证（太阳/太阴章）
    expect(corpus).toContain('太阳文昌于官禄，皇殿朝班');
    expect(corpus).toContain('太阴同文曲于妻宫，蟾宫折桂');
    // 诸宫断诀·左右章互证（离宗庶出）
    expect(corpus).toContain('左右单守照命宫，离宗庶出');
  });

  it('既有前段条目不受影响（twf_027 为末条前段锚）', () => {
    const p27 = ziweiPassages.find(x => x.id === 'zw_twf_027')!;
    expect(p27.text).toBe('帝坐金车则曰金舆捧栉，福安文曜谓之玉袖天香。');
    expect(p27.interpretation).toBeUndefined();
  });
});
