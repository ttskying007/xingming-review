// B3238 滴天髓阐微·十干性论（甲木参天～癸水至弱）机判注记
// 语料：docs/gj/txt/ditiansui_chanwei_clean.txt @7309-12440（原文+原注+任氏曰，OCR 陰陽=阴阳/胃之=畏之照录注记）。
// 判据面：日干定体 → 月支/柱干支查判。注记级（不评分），与 B3031 渊海干支体象（比兴诗域）不同判据结构（关系条件判）。
// 甄别：庚「得水而清得火而锐」泛总句、癸「不论庚辛」（反直觉须从化前提）、乙「夏如禾稼」四季修饰句——不装。

export interface GanXingNote {
  gan: string;
  verdict: string;
  quote: string;
  negative?: boolean;
}

const ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export function assessDitiansuiGanxing(pillars: Array<{ gan: string; zhi: string }>): GanXingNote[] {
  const notes: GanXingNote[] = [];
  if (pillars.length < 3) return notes;
  const dg = pillars[2].gan; // 日干
  const mz = pillars[1].zhi; // 月支
  const allGan = pillars.map((p) => p.gan);
  const allZhi = pillars.map((p) => p.zhi);
  const cnt = (arr: string[], x: string) => arr.filter((v) => v === x).length;
  const chong = (a: string, b: string) => (a === '子' && b === '午') || (a === '午' && b === '子') || (a === '丑' && b === '未') || (a === '未' && b === '丑') || (a === '寅' && b === '申') || (a === '申' && b === '寅') || (a === '卯' && b === '酉') || (a === '酉' && b === '卯') || (a === '辰' && b === '戌') || (a === '戌' && b === '辰') || (a === '巳' && b === '亥') || (a === '亥' && b === '巳');

  if (dg === '甲') {
    const spring = ['寅', '卯'].includes(mz);
    const autumn = ['申', '酉'].includes(mz);
    if (spring) {
      notes.push({ gan: '甲', verdict: `甲生${mz}月春不容金——衰金克旺木，木坚金缺`, quote: '春不容金', negative: true });
    }
    if (autumn) {
      notes.push({ gan: '甲', verdict: `甲生${mz}月秋不容土——秋土虚薄不能培根反遭倾陷`, quote: '秋不容土', negative: true });
    }
    const ywx = allZhi.filter((z) => ['寅', '午', '戌'].includes(z)).length;
    const szc = allZhi.filter((z) => ['申', '子', '辰'].includes(z)).length;
    if (ywx >= 3 && allZhi.includes('辰')) {
      notes.push({ gan: '甲', verdict: '寅午戌全而坐辰——火炽乘龙，湿土泄火生木植立千古', quote: '火炽乘龙' });
    } else if (szc >= 3 && allZhi.includes('寅')) {
      notes.push({ gan: '甲', verdict: '申子辰全而坐寅——水宕骑虎，木禄纳水不致浮泛', quote: '水宕骑虎' });
    } else if (ywx >= 3) {
      notes.push({ gan: '甲', verdict: '寅午戌全木被焚——宜坐辰（水库湿土泄火），无辰则泄气太过', quote: '寅午戌丙丁多见而坐辰则能归', negative: true });
    }
  }
  if (dg === '乙') {
    if (['丑', '未'].includes(mz) || pillars[2].zhi === '未' || pillars[2].zhi === '丑') {
      notes.push({ gan: '乙', verdict: '乙刲羊解牛——坐丑未能制柔土蟠根受气，坐丑未月为美', quote: '刲羊解牛' });
    }
    if (['申', '酉'].includes(mz) && (allGan.includes('丙') || allGan.includes('丁')) && !allGan.includes('壬') && !allGan.includes('癸')) {
      notes.push({ gan: '乙', verdict: '乙生申酉月怀丁抱丙——制化得宜不畏金强', quote: '怀丁抱丙跨凤乘猴' });
    }
    const hasBingDing = allGan.includes('丙') || allGan.includes('丁');
    if (['亥', '子'].includes(mz) && !hasBingDing && !allZhi.includes('戌') && !allZhi.includes('未')) {
      const extra = allZhi.includes('午') ? '，虽坐午亦难发生' : '';
      notes.push({ gan: '乙', verdict: `乙生${mz}月虚湿之地骑马亦忧——四柱无丙丁又无戌未燥土${extra}`, quote: '虚湿之地骑马亦忧', negative: true });
    }
    if (allGan.includes('甲') && allZhi.includes('寅')) {
      notes.push({ gan: '乙', verdict: '藤萝系甲（鸢萝系松柏）——弟从兄义春固得助秋亦合扶四季皆可', quote: '藤萝系甲可春可秋' });
    }
  }
  if (dg === '丙') {
    const ywx = allZhi.filter((z) => ['寅', '午', '戌'].includes(z)).length;
    if (ywx >= 3 && allGan.includes('甲')) {
      notes.push({ gan: '丙', verdict: '虎马犬乡甲来成灭——火势已过猛烈再见甲木转致焚灭', quote: '虎马犬乡甲木若来必当焚灭', negative: true });
    }
    if (allGan.includes('辛')) {
      notes.push({ gan: '丙', verdict: '丙逢辛反怯——合柔顺而寓和平（辛明作合暗化水相济）', quote: '逢辛反怯' });
    }
    if (cnt(allGan, '戊') + cnt(allGan, '己') >= 2) {
      notes.push({ gan: '丙', verdict: '丙见土众成慈——不凌下也成慈爱之德', quote: '土众成慈' });
    }
    if (cnt(allGan, '壬') + cnt(allGan, '癸') >= 2) {
      notes.push({ gan: '丙', verdict: '丙遇水猖显节——不援上也显忠节之风（遏其焰必要壬水）', quote: '水猖显节' });
    }
  }
  if (dg === '丁') {
    if (allGan.includes('甲') || allGan.includes('乙')) {
      notes.push({ gan: '丁', verdict: '丁干透甲乙——秋生不畏金（倚之不灭焰至无穷）', quote: '干透甲乙秋生不畏金' });
    }
    if (allZhi.includes('寅') || allZhi.includes('卯')) {
      notes.push({ gan: '丁', verdict: '丁支藏寅卯——冬产不忌水', quote: '支藏寅卯冬产不忌水' });
    }
    if (allGan.includes('壬') && !allGan.includes('戊')) {
      notes.push({ gan: '丁', verdict: '丁合壬而忠——外抚恤戊内暗化木使戊不敢抗壬', quote: '合壬而忠' });
    }
  }
  if (dg === '戊') {
    const chunQiu = ['寅', '申'].includes(mz) || pillars[2].zhi === '寅' || pillars[2].zhi === '申';
    if (chunQiu) {
      const hasChong = allZhi.some((a) => allZhi.some((b) => a !== b && chong(a, b)));
      if (hasChong) {
        notes.push({ gan: '戊', verdict: '戊在艮坤（寅申月/日）而柱见冲——冲则根动宜静', quote: '若在艮坤怕冲宜静', negative: true });
      }
    }
    if (['辰', '戌', '丑', '未'].includes(mz) && (allGan.includes('庚') || allGan.includes('辛') || allZhi.includes('申') || allZhi.includes('酉'))) {
      notes.push({ gan: '戊', verdict: '戊生四季月最喜庚申辛酉之金——秀气流行定为贵格（己土亦然）', quote: '最喜庚申辛酉之金秀气流行', positive: true } as GanXingNote);
    }
    if (['寅', '卯'].includes(mz)) {
      notes.push({ gan: '戊', verdict: '戊生春夏火旺宜水润之——燥则物枯', quote: '火旺宜水润之' });
    } else if (['亥', '子'].includes(mz)) {
      notes.push({ gan: '戊', verdict: '戊生秋冬水多宜火暖之——湿则物病', quote: '水多宜火暖之' });
    }
  }
  if (dg === '己') {
    if (allGan.includes('丁')) {
      notes.push({ gan: '己', verdict: '己见火少火晦——无根之火不能生湿土阴土敛火', quote: '火少火晦' });
    }
    if (allGan.includes('辛') || allZhi.includes('酉')) {
      notes.push({ gan: '己', verdict: '己见金多金光——湿土润金清莹可观', quote: '金多金光', positive: true } as GanXingNote);
    }
    notes.push({ gan: '己', verdict: '己土中正蓄藏——不愁木盛不畏水狂（柔土培养深土纳水）', quote: '不愁木盛不畏水狂', positive: true } as GanXingNote);
  }
  if (dg === '庚') {
    if (['寅', '卯', '巳', '午'].includes(mz)) {
      if (allZhi.includes('丑') || allZhi.includes('辰')) {
        notes.push({ gan: '庚', verdict: '庚生春夏遇丑辰湿土则生——气稍弱得湿土全其生', quote: '遇丑辰之湿土则生', positive: true } as GanXingNote);
      }
      if (allZhi.includes('未') || allZhi.includes('戌')) {
        notes.push({ gan: '庚', verdict: '庚生春夏逢未戌燥土则脆', quote: '逢未戌之燥土则脆', negative: true });
      }
    }
    if (allGan.includes('乙')) {
      notes.push({ gan: '庚', verdict: '庚与乙相合转觉有情——能赢甲兄输于乙妹', quote: '输于乙妹' });
    }
  }
  if (dg === '辛') {
    if (cnt(allGan, '戊') >= 1 && (allGan.includes('己') || allZhi.includes('戌'))) {
      notes.push({ gan: '辛', verdict: '辛畏土之叠——戊土太重涸水埋金', quote: '畏土之叠', negative: true });
    }
    if (cnt(allGan, '壬') + cnt(allGan, '癸') >= 1) {
      notes.push({ gan: '辛', verdict: '辛乐水之盈——壬水有余润土养金必秀', quote: '乐水之盈', positive: true } as GanXingNote);
    }
    if (['巳', '午', '未'].includes(mz) && allGan.includes('己')) {
      notes.push({ gan: '辛', verdict: '辛生九夏得己土——晦火而生金（热则喜母）', quote: '热则喜母' });
    }
    if (['亥', '子'].includes(mz) && allGan.includes('丁')) {
      notes.push({ gan: '辛', verdict: '辛生隆冬得丁火——敌寒而养金（寒则喜丁男女皆贵且顺）', quote: '寒则喜丁' });
    }
  }
  if (dg === '壬') {
    const szc = allZhi.filter((z) => ['申', '子', '辰'].includes(z)).length;
    if (szc >= 3 && allGan.includes('癸')) {
      if (allGan.includes('甲') || allGan.includes('乙') || allZhi.includes('寅') || allZhi.includes('卯')) {
        notes.push({ gan: '壬', verdict: '壬申子辰全透癸冲天奔地——须用木泄顺其气势不致冲奔', quote: '通根透癸冲天奔地' });
      } else {
        notes.push({ gan: '壬', verdict: '壬申子辰全透癸而无木泄——泛滥纵有戊己不能止流强制反激成水患', quote: '纵有戊己之土亦不能止其流', negative: true });
      }
    }
    if (['巳', '午', '未'].includes(mz)) {
      const others = [...allGan.slice(0, 2), ...allGan.slice(3)]; // 除日干外
      const hasHuoTu = others.some((g) => ['丙', '丁', '戊', '己'].includes(g));
      const hasJinShui = others.some((g) => ['庚', '辛', '壬', '癸'].includes(g));
      if (hasHuoTu && !hasJinShui) {
        notes.push({ gan: '壬', verdict: '壬生四五六月火土并旺无金水助——从火土调和润泽相济之功', quote: '从则相济' });
      }
    }
  }
  if (dg === '癸') {
    const maoYin = allGan.includes('甲') || allGan.includes('乙') || allZhi.includes('寅') || allZhi.includes('卯');
    if (maoYin && allZhi.includes('辰')) {
      notes.push({ gan: '癸', verdict: '癸得龙而运（逢辰）柱有甲乙寅卯运水气——生木制火润土养金定为贵格', quote: '得龙而运功化斯神', positive: true } as GanXingNote);
    }
    if (allGan.includes('戊') && (allGan.includes('丙') || allGan.includes('丁'))) {
      const jinWang = ['申', '酉', '亥', '子'].includes(mz);
      if (!jinWang) {
        notes.push({ gan: '癸', verdict: '癸合戊见火（丙丁透）不论衰旺皆能化火化象斯真', quote: '合戊见火化象斯真', positive: true } as GanXingNote);
      } else {
        notes.push({ gan: '癸', verdict: `癸${mz}月金水旺地——纵支遇辰龙干透丙丁亦难从化`, quote: '秋冬金水旺地纵使支遇辰龙干透丙丁亦难从化', negative: true });
      }
    }
  }
  return notes;
}
