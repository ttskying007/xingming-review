/**
 * B3063 继善篇批七（三命通会卷十·继善篇后半段 446845-461500 五判据）
 * 语证（通会本继善篇正文+原注）：
 * ①「甲乙若遇干宫会辰龙而必贵」（注：甲乙二字多逢干头地支见亥一位又得辰字名羣龙无首吉是刚能变柔入斯象主大贵）——B2049 真宝赋批四头注⑤挂账清偿
 * ②「调元賛化因三竒自旺而自生」（注：正官正印正财为三竒……入斯象大贵如谭论尚书庚辰甲申丁未丙午财官印俱旺）——B2053 真宝赋批三头注④挂账清偿
 * ③「蛇持劒兼金刃而贾复名髙」（注：壬癸日生柱中丙火多或寅午戌申子辰二局水属龟火属蛇名蛇持劒之象柱无金其劔不出）——B2049 真宝赋批四头注③挂账清偿；「柱会水火二局露金藏土为蛇持劒之形」注「即前蛇持劔兼金刃之义」同象
 * ④「透印绶而格得财官早歳镇邉隅之重任」（注：财官之格要歳时透印干为妙）——B2078 真宝赋批一头注⑧挂账清偿
 * ⑤「木神如逢壬癸得巳午以为佳」（注：甲乙日生人得壬癸印生扶支带巳午是有火气水火既济龙得飞腾之象云行雨施之功命值斯象位近清光）
 * 诚实不装（查重结论，B3063 对拍 34 缺口句全量盘点）：
 * ①丙日己丑时/六丙时临巳丑——bazi_liushi_rishiduan 六丙日己丑时段细粒度覆盖（不重装）
 * ②「干食神而时骑禄马」（庚日见壬午时辛日见癸巳时）——bazi_liushi_rishiduan 六庚日壬午时/六辛日癸巳时段覆盖
 * ③「庚遇壬癸坐煞印而周瑜位重」「虎啸风生」——B2049 zhenbao_4 已装
 * ④「月煞印而时伤官凤阁龙楼」——B2053 zhenbao_6 已装
 * ⑤「财宿叠逢得印生」（先财后印）——B2163 siyandu1 先财后印已装
 * ⑥「乙逢庚旺常存仁义之心」——乙庚化金 jinding_14（秀而不秀）域+乙妹妻庚 pian6 已装，仁义句为化气倾向注记不重装
 * ⑦「水入防而见金名为不绝」等卷十末段五行偏枯句群——五行偏党总论（原注「总言五行偏党无制化皆为不吉」）同象已广布（jinsheng/xiyuan 域）
 * ⑧既济未济/三正三偏——jinsheng_1 ⑥诚实不装沿例；特例命例句保守不装
 * ⑨「取用凭于生月」「发觉在于日时」「我生者岂若生我」「论用神论日主」「受命之不同」——方法论倾向句无结构判据
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';

export interface JishanPian7Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface JishanPian7Report {
  hits: JishanPian7Hit[];
  summary: string | null;
}

const Q1 = '甲乙若遇干宫会辰龙而必贵';
const Q2 = '调元賛化因三竒自旺而自生';
const Q3 = '蛇持劒兼金刃而贾复名髙';
const Q4 = '透印绶而格得财官早歳镇邉隅之重任';
const Q5 = '木神如逢壬癸得巳午以为佳';

export function assessJishanPian7(pillars: PillarLite[], dayGan: string): JishanPian7Report {
  const hits: JishanPian7Hit[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return { hits, summary: null };

  const tgs = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter((g) => g && g !== dayGan) as string[];
  const allGans = pillars.map((p) => p.gan);
  const allZhis = pillars.map((p) => p.zhi);
  const god = (g: string) => getTenGod(dayGan, g) || '';

  // ① 群龙无首：甲乙干头≥2（含日干）+支见亥+支见辰
  const jiayi = allGans.filter((g) => g === '甲' || g === '乙').length;
  if ((dayGan === '甲' || dayGan === '乙') && jiayi >= 2 && allZhis.includes('亥') && allZhis.includes('辰')) {
    hits.push({ rank: '群龙无首', verdict: `甲乙多逢干头${jiayi}位+支见亥辰——群龙无首，刚能变柔，主大贵`, quote: Q1 });
  }

  // ② 调元赞化：正官正印正财三奇全透且各通根（长生位以通根近似）
  const sanguGans = tgs.filter((g) => ['正官', '正印', '正财'].includes(god(g)));
  if (sanguGans.length === 3) {
    const tongGen = sanguGans.every((g) => pillars.some((p) => (ZHI_CANG_GAN[p.zhi] || []).includes(g)));
    if (tongGen) {
      hits.push({ rank: '调元赞化', verdict: `正官正印正财三奇全透${sanguGans.join('、')}且各通根——三奇自旺自生，入斯象大贵（长生位以通根近似）`, quote: Q2 });
    }
  }

  // ③ 蛇持剑：壬癸日+丙干多（≥2）或寅午戌/申子辰二局（支≥3 任一局）→柱无金=剑不出/有金=出剑名高
  if (dayGan === '壬' || dayGan === '癸') {
    const bingN = allGans.filter((g) => g === '丙').length;
    const yinwuxu = allZhis.filter((z) => ['寅', '午', '戌'].includes(z)).length;
    const shenzichen = allZhis.filter((z) => ['申', '子', '辰'].includes(z)).length;
    const hasJu = bingN >= 2 || yinwuxu >= 3 || shenzichen >= 3;
    if (hasJu) {
      const hasJin = allGans.some((g) => ['庚', '辛'].includes(g)) ||
        pillars.some((p) => (ZHI_CANG_GAN[p.zhi] || []).some((g) => ['庚', '辛'].includes(g)));
      if (hasJin) {
        hits.push({ rank: '蛇持剑出', verdict: '水属龟火属蛇为蛇持剑之象，柱露金刃——其剑出，贾复名高', quote: Q3 });
      } else {
        hits.push({ rank: '蛇持剑隐', verdict: '水属龟火属蛇为蛇持剑之象，柱无金其剑不出——象隐未显', quote: Q3 });
      }
    }
  }

  // ④ 透印绶格得财官：财官双透+岁或时透印
  const caiTou = tgs.find((g) => ['正财', '偏财'].includes(god(g)));
  const guanTou = tgs.find((g) => god(g) === '正官');
  const yinSuiShi = [pillars[0]?.gan, pillars[3]?.gan].filter((g) => g && ['正印', '偏印'].includes(god(g)));
  if (caiTou && guanTou && yinSuiShi.length > 0) {
    hits.push({ rank: '透印得财官', verdict: `财${caiTou}官${guanTou}双透而岁时透印${yinSuiShi.join('、')}——财官之格岁时透印为妙，早岁镇边隅之重任`, quote: Q4 });
  }

  // ⑤ 木神逢壬癸得巳午：甲乙日+壬癸透（印生扶）+支带巳或午
  if (dayGan === '甲' || dayGan === '乙') {
    const yinTou = tgs.find((g) => g === '壬' || g === '癸');
    const siwu = allZhis.filter((z) => z === '巳' || z === '午');
    if (yinTou && siwu.length > 0) {
      hits.push({ rank: '水火既济', verdict: `甲乙日得${yinTou}印生扶支带${siwu.join('、')}（有火气）——水火既济龙得飞腾，位近清光`, quote: Q5 });
    }
  }

  const summary = hits.length ? `继善篇批七：${hits.map((h) => h.rank).join('、')}` : null;
  return { hits, summary };
}
