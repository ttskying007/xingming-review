/**
 * B2409：渊海子平《孤鸾煞》@20728 2 判（女命诗诀/阴命赋/女命总断歌性别域不装）
 *  - guLuan 孤鸾日煞：日柱∈{甲寅,辛亥,丙午,戊午,壬子} →『木虎孀无婿，金猪岂有郎；赤黄马独卧，黑鼠守空房』主女寡而男孤
 *  - yinCuoYangCha 阴错阳差日：日柱∈12 日 →「阴错阳差，不利嫁娶」（语证：外有阴错阳差、孤鸞之日，不利嫁娶）
 * 诚实不装：时中併冲难为夫嗣（性别域）；官杀财运夫星得地（运依赖）；财官伤官运行（运依赖）；女命诗诀八首/神趣八法/阴命赋全段（性别类域，引擎无性别参数）。
 */
export interface GuLuanYHNote { verse: string; verdict: string; quote: string }

const GU_LUAN = new Set(['甲寅', '辛亥', '丙午', '戊午', '壬子']);
const YIN_CUO = new Set(['丙子', '丁丑', '戊寅', '辛卯', '壬辰', '癸巳', '丙午', '丁未', '戊申', '辛酉', '壬戌', '癸亥']);

export function assessYuanhaiGuLuan(pillars: Array<{ gan: string; zhi: string }>): GuLuanYHNote[] {
  const out: GuLuanYHNote[] = [];
  const dz = pillars[2].gan + pillars[2].zhi;
  if (GU_LUAN.has(dz)) out.push({ verse: '孤鸾日煞', verdict: '木虎孀无婿，金猪岂有郎；赤黄马独卧，黑鼠守空房。主女寡而男孤。', quote: '主女寡而男孤' });
  if (YIN_CUO.has(dz)) out.push({ verse: '阴错阳差', verdict: '阴错阳差之日，不利嫁娶。', quote: '不利嫁娶' });
  return out;
}
