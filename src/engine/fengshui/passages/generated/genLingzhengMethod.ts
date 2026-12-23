/**
 * 玄空零正神方法论(含推算法实操断法)
 * 基于古籍方法论生成 — 含识别法/计算法/断法
 */
import { FengshuiPassage } from '../types';
const src = (s: string, v: 'verified_original'|'paraphrased'|'inferred' = 'paraphrased') => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: v });

export const genLingzhengMethodPassages: FengshuiPassage[] = [
  { id: 'GEN_LINGZHENGMETHOD_001', text: '【零正神推算法】正神即当运之方位，零神即当运对面之方位。推算法：以洛书九宫数定正神方位——一运正神在北（坎1），零神在南（离9）；二运正神在西南（坤2），零神在东北（艮8）；三运正神在东（震3），零神在西（兑7）；四运正神在东南（巽4），零神在西北（乾6）；六运正神在西北（乾6），零神在东南（巽4）；七运正神在西（兑7），零神在东（震3）；八运正神在东北（艮8），零神在西南（坤2）；九运正神在南（离9），零神在北（坎1）。据《沈氏玄空学》「正神正位装，拨水入零堂」。', ...src('沈氏玄空学','paraphrased'), chapter: '零正神法', keywords: ["零正神","推算法","正神方位","当运对面"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '零正神推算', recommendation: '正神=当运洛书数所在宫位，零神=对宫' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LINGZHENGMETHOD_002', text: '【零正神应用断法】核心法则：正神方宜见山（高实之物），零神方宜见水（低洼流动之物）。此为"山管人丁水管财"在玄空中的具体应用。识别法：第一确定当运（如2024-2043为九运）。第二查正神方（九运正神在南方）。第三查零神方（九运零神在北方）。第四实地察看：南方是否有山/高楼（吉），北方是否有水/道路/空地（吉）。若反之——正神方见水为"正神下水"主损丁；零神方见山为"零神上山"主损财。据《天玉经》「正神百步始成龙，水短便遭凶」。', ...src('天玉经','paraphrased'), chapter: '零正神应用', keywords: ["正神宜山","零神宜水","山管人丁水管财","正神下水"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '零正神应用', recommendation: '正神方见山旺丁见水损丁；零神方见水旺财见山损财' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LINGZHENGMETHOD_003', text: '【1运零正神实操】1运(1864-1883)正神在北方，零神在南方。实操断法：若宅之北方有高山或高楼，南方有河流或道路空地，为零正得位大吉格局，主丁财两旺。若北方有水池低地，南方有高山阻挡，为零正颠倒大凶格局，主损丁破财。识别法：以罗盘定宅之八方，目测各方高低虚实即可判断。据《沈氏玄空学》零正篇。', ...src('沈氏玄空学','inferred'), chapter: '1运零正', keywords: ["1运零正","正神北","零神南","山水配合"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '1运零正神', recommendation: '1运正神北宜山，零神南宜水' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LINGZHENGMETHOD_004', text: '【2运零正神实操】2运(1884-1903)正神在西南方，零神在东北方。实操断法：若宅之西南方有高山或高楼，东北方有河流或道路空地，为零正得位大吉格局，主丁财两旺。若西南方有水池低地，东北方有高山阻挡，为零正颠倒大凶格局，主损丁破财。识别法：以罗盘定宅之八方，目测各方高低虚实即可判断。据《沈氏玄空学》零正篇。', ...src('沈氏玄空学','inferred'), chapter: '2运零正', keywords: ["2运零正","正神西南","零神东北","山水配合"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '2运零正神', recommendation: '2运正神西南宜山，零神东北宜水' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LINGZHENGMETHOD_005', text: '【3运零正神实操】3运(1904-1923)正神在东方，零神在西方。实操断法：若宅之东方有高山或高楼，西方有河流或道路空地，为零正得位大吉格局，主丁财两旺。若东方有水池低地，西方有高山阻挡，为零正颠倒大凶格局，主损丁破财。识别法：以罗盘定宅之八方，目测各方高低虚实即可判断。据《沈氏玄空学》零正篇。', ...src('沈氏玄空学','inferred'), chapter: '3运零正', keywords: ["3运零正","正神东","零神西","山水配合"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '3运零正神', recommendation: '3运正神东宜山，零神西宜水' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LINGZHENGMETHOD_006', text: '【4运零正神实操】4运(1924-1943)正神在东南方，零神在西北方。实操断法：若宅之东南方有高山或高楼，西北方有河流或道路空地，为零正得位大吉格局，主丁财两旺。若东南方有水池低地，西北方有高山阻挡，为零正颠倒大凶格局，主损丁破财。识别法：以罗盘定宅之八方，目测各方高低虚实即可判断。据《沈氏玄空学》零正篇。', ...src('沈氏玄空学','inferred'), chapter: '4运零正', keywords: ["4运零正","正神东南","零神西北","山水配合"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '4运零正神', recommendation: '4运正神东南宜山，零神西北宜水' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LINGZHENGMETHOD_007', text: '【6运零正神实操】6运(1964-1983)正神在西北方，零神在东南方。实操断法：若宅之西北方有高山或高楼，东南方有河流或道路空地，为零正得位大吉格局，主丁财两旺。若西北方有水池低地，东南方有高山阻挡，为零正颠倒大凶格局，主损丁破财。识别法：以罗盘定宅之八方，目测各方高低虚实即可判断。据《沈氏玄空学》零正篇。', ...src('沈氏玄空学','inferred'), chapter: '6运零正', keywords: ["6运零正","正神西北","零神东南","山水配合"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '6运零正神', recommendation: '6运正神西北宜山，零神东南宜水' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LINGZHENGMETHOD_008', text: '【7运零正神实操】7运(1984-2003)正神在西方，零神在东方。实操断法：若宅之西方有高山或高楼，东方有河流或道路空地，为零正得位大吉格局，主丁财两旺。若西方有水池低地，东方有高山阻挡，为零正颠倒大凶格局，主损丁破财。识别法：以罗盘定宅之八方，目测各方高低虚实即可判断。据《沈氏玄空学》零正篇。', ...src('沈氏玄空学','inferred'), chapter: '7运零正', keywords: ["7运零正","正神西","零神东","山水配合"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '7运零正神', recommendation: '7运正神西宜山，零神东宜水' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LINGZHENGMETHOD_009', text: '【8运零正神实操】8运(2004-2023)正神在东北方，零神在西南方。实操断法：若宅之东北方有高山或高楼，西南方有河流或道路空地，为零正得位大吉格局，主丁财两旺。若东北方有水池低地，西南方有高山阻挡，为零正颠倒大凶格局，主损丁破财。识别法：以罗盘定宅之八方，目测各方高低虚实即可判断。据《沈氏玄空学》零正篇。', ...src('沈氏玄空学','inferred'), chapter: '8运零正', keywords: ["8运零正","正神东北","零神西南","山水配合"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '8运零正神', recommendation: '8运正神东北宜山，零神西南宜水' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_LINGZHENGMETHOD_010', text: '【9运零正神实操】9运(2024-2043)正神在南方，零神在北方。实操断法：若宅之南方有高山或高楼，北方有河流或道路空地，为零正得位大吉格局，主丁财两旺。若南方有水池低地，北方有高山阻挡，为零正颠倒大凶格局，主损丁破财。识别法：以罗盘定宅之八方，目测各方高低虚实即可判断。据《沈氏玄空学》零正篇。', ...src('沈氏玄空学','inferred'), chapter: '9运零正', keywords: ["9运零正","正神南","零神北","山水配合"], school: '玄空派·零正',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '9运零正神', recommendation: '9运正神南宜山，零神北宜水' }, applicableTo: ['yin','yang'] } },
];
