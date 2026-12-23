/**
 * 风水古籍条文批量生成汇总
 * 自动生成 - 包含所有Phase生成的规则文件
 */
import { FengshuiPassage } from '../types';

import { genBazhaiMethodPassages } from './genBazhaiMethod';
import { genBedPassages } from './genBed';
import { genChangShengPassages } from './genChangSheng';
import { genChengmenPassages } from './genChengmen';
import { genChengmenMethodPassages } from './genChengmenMethod';
import { genChouYaoPassages } from './genChouYao';
import { genDizhi16Passages } from './genDizhi16';
import { genDoorRoadPassages } from './genDoorRoad';
import { genDragon72Passages } from './genDragon72';
import { genDragonAPassages } from './genDragonA';
import { genDragonDirPassages } from './genDragonDir';
import { genDualStarPassages } from './genDualStar';
import { genEight64Passages } from './genEight64';
import { genFacing24Passages } from './genFacing24';
import { genFacingAPassages } from './genFacingA';
import { genFenJin120Passages } from './genFenJin120';
import { genFenjinMethodPassages } from './genFenjinMethod';
import { genFloors30Passages } from './genFloors30';
import { genFlyDirPassages } from './genFlyDir';
import { genFlying81Passages } from './genFlying81';
import { genGua56Passages } from './genGua56';
import { genHetuLuoshuPassages } from './genHetuLuoshu';
import { genHuajiePassages } from './genHuajie';
import { genJieqi24Passages } from './genJieqi24';
import { genKaiMenPassages } from './genKaiMen';
import { genLingZhengPassages } from './genLingZheng';
import { genLingzhengMethodPassages } from './genLingzhengMethod';
import { genLongXuePassages } from './genLongXue';
import { genLuopanPassages } from './genLuopan';
import { genLuopanMethodPassages } from './genLuopanMethod';
import { genMingDirPassages } from './genMingDir';
import { genMingZhaiPassages } from './genMingZhai';
import { genNayin60Passages } from './genNayin60';
import { genNineStarPassages } from './genNineStar';
import { genOverallAPassages } from './genOverallA';
import { genRoomLayoutPassages } from './genRoomLayout';
import { genSandAPassages } from './genSandA';
import { genSandDirPassages } from './genSandDir';
import { genSanhe48Passages } from './genSanhe48';
import { genSanheMethodPassages } from './genSanheMethod';
import { genSanyuanPassages } from './genSanyuan';
import { genSha50Passages } from './genSha50';
import { genShoushanMethodPassages } from './genShoushanMethod';
import { genStovePassages } from './genStove';
import { genTaisuiPassages } from './genTaisui';
import { genTgHePassages } from './genTgHe';
import { genTiGuaPassages } from './genTiGua';
import { genTianXingPassages } from './genTianXing';
import { genWaterAPassages } from './genWaterA';
import { genWaterDirPassages } from './genWaterDir';
import { genWaterMouthPassages } from './genWaterMouth';
import { genWuxing45Passages } from './genWuxing45';
import { genXhtPairPassages } from './genXhtPair';
import { genXingjuPassages } from './genXingju';
import { genXingshiMethodPassages } from './genXingshiMethod';
import { genXiu28Passages } from './genXiu28';
import { genXuankongMethodPassages } from './genXuankongMethod';
import { genXueAPassages } from './genXueA';
import { genYangHouseAPassages } from './genYangHouseA';
import { genYangshaMethodPassages } from './genYangshaMethod';
import { genYangzhaiMethodPassages } from './genYangzhaiMethod';
import { genYearMonthPassages } from './genYearMonth';
import { genYueJianPassages } from './genYueJian';
import { genYun216Passages } from './genYun216';
import { genYunDetailPassages } from './genYunDetail';
import { genYzFullPassages } from './genYzFull';
import { genYzGejuPassages } from './genYzGeju';
import { genZeRiPassages } from './genZeRi';
import { genZeriMethodPassages } from './genZeriMethod';

export const allGeneratedPassages: FengshuiPassage[] = [
  ...genBazhaiMethodPassages,
  ...genBedPassages,
  ...genChangShengPassages,
  ...genChengmenPassages,
  ...genChengmenMethodPassages,
  ...genChouYaoPassages,
  ...genDizhi16Passages,
  ...genDoorRoadPassages,
  ...genDragon72Passages,
  ...genDragonAPassages,
  ...genDragonDirPassages,
  ...genDualStarPassages,
  ...genEight64Passages,
  ...genFacing24Passages,
  ...genFacingAPassages,
  ...genFenJin120Passages,
  ...genFenjinMethodPassages,
  ...genFloors30Passages,
  ...genFlyDirPassages,
  ...genFlying81Passages,
  ...genGua56Passages,
  ...genHetuLuoshuPassages,
  ...genHuajiePassages,
  ...genJieqi24Passages,
  ...genKaiMenPassages,
  ...genLingZhengPassages,
  ...genLingzhengMethodPassages,
  ...genLongXuePassages,
  ...genLuopanPassages,
  ...genLuopanMethodPassages,
  ...genMingDirPassages,
  ...genMingZhaiPassages,
  ...genNayin60Passages,
  ...genNineStarPassages,
  ...genOverallAPassages,
  ...genRoomLayoutPassages,
  ...genSandAPassages,
  ...genSandDirPassages,
  ...genSanhe48Passages,
  ...genSanheMethodPassages,
  ...genSanyuanPassages,
  ...genSha50Passages,
  ...genShoushanMethodPassages,
  ...genStovePassages,
  ...genTaisuiPassages,
  ...genTgHePassages,
  ...genTiGuaPassages,
  ...genTianXingPassages,
  ...genWaterAPassages,
  ...genWaterDirPassages,
  ...genWaterMouthPassages,
  ...genWuxing45Passages,
  ...genXhtPairPassages,
  ...genXingjuPassages,
  ...genXingshiMethodPassages,
  ...genXiu28Passages,
  ...genXuankongMethodPassages,
  ...genXueAPassages,
  ...genYangHouseAPassages,
  ...genYangshaMethodPassages,
  ...genYangzhaiMethodPassages,
  ...genYearMonthPassages,
  ...genYueJianPassages,
  ...genYun216Passages,
  ...genYunDetailPassages,
  ...genYzFullPassages,
  ...genYzGejuPassages,
  ...genZeRiPassages,
  ...genZeriMethodPassages,
];

export { genBazhaiMethodPassages } from './genBazhaiMethod';
export { genBedPassages } from './genBed';
export { genChangShengPassages } from './genChangSheng';
export { genChengmenPassages } from './genChengmen';
export { genChengmenMethodPassages } from './genChengmenMethod';
export { genChouYaoPassages } from './genChouYao';
export { genDizhi16Passages } from './genDizhi16';
export { genDoorRoadPassages } from './genDoorRoad';
export { genDragon72Passages } from './genDragon72';
export { genDragonAPassages } from './genDragonA';
export { genDragonDirPassages } from './genDragonDir';
export { genDualStarPassages } from './genDualStar';
export { genEight64Passages } from './genEight64';
export { genFacing24Passages } from './genFacing24';
export { genFacingAPassages } from './genFacingA';
export { genFenJin120Passages } from './genFenJin120';
export { genFenjinMethodPassages } from './genFenjinMethod';
export { genFloors30Passages } from './genFloors30';
export { genFlyDirPassages } from './genFlyDir';
export { genFlying81Passages } from './genFlying81';
export { genGua56Passages } from './genGua56';
export { genHetuLuoshuPassages } from './genHetuLuoshu';
export { genHuajiePassages } from './genHuajie';
export { genJieqi24Passages } from './genJieqi24';
export { genKaiMenPassages } from './genKaiMen';
export { genLingZhengPassages } from './genLingZheng';
export { genLingzhengMethodPassages } from './genLingzhengMethod';
export { genLongXuePassages } from './genLongXue';
export { genLuopanPassages } from './genLuopan';
export { genLuopanMethodPassages } from './genLuopanMethod';
export { genMingDirPassages } from './genMingDir';
export { genMingZhaiPassages } from './genMingZhai';
export { genNayin60Passages } from './genNayin60';
export { genNineStarPassages } from './genNineStar';
export { genOverallAPassages } from './genOverallA';
export { genRoomLayoutPassages } from './genRoomLayout';
export { genSandAPassages } from './genSandA';
export { genSandDirPassages } from './genSandDir';
export { genSanhe48Passages } from './genSanhe48';
export { genSanheMethodPassages } from './genSanheMethod';
export { genSanyuanPassages } from './genSanyuan';
export { genSha50Passages } from './genSha50';
export { genShoushanMethodPassages } from './genShoushanMethod';
export { genStovePassages } from './genStove';
export { genTaisuiPassages } from './genTaisui';
export { genTgHePassages } from './genTgHe';
export { genTiGuaPassages } from './genTiGua';
export { genTianXingPassages } from './genTianXing';
export { genWaterAPassages } from './genWaterA';
export { genWaterDirPassages } from './genWaterDir';
export { genWaterMouthPassages } from './genWaterMouth';
export { genWuxing45Passages } from './genWuxing45';
export { genXhtPairPassages } from './genXhtPair';
export { genXingjuPassages } from './genXingju';
export { genXingshiMethodPassages } from './genXingshiMethod';
export { genXiu28Passages } from './genXiu28';
export { genXuankongMethodPassages } from './genXuankongMethod';
export { genXueAPassages } from './genXueA';
export { genYangHouseAPassages } from './genYangHouseA';
export { genYangshaMethodPassages } from './genYangshaMethod';
export { genYangzhaiMethodPassages } from './genYangzhaiMethod';
export { genYearMonthPassages } from './genYearMonth';
export { genYueJianPassages } from './genYueJian';
export { genYun216Passages } from './genYun216';
export { genYunDetailPassages } from './genYunDetail';
export { genYzFullPassages } from './genYzFull';
export { genYzGejuPassages } from './genYzGeju';
export { genZeRiPassages } from './genZeRi';
export { genZeriMethodPassages } from './genZeriMethod';
