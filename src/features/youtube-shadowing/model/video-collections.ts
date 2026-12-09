import { z } from "zod";

/** Rounds of the CCTV host competition, in the order they were broadcast. */
export const hostCompetitionStageSchema = z.enum([
 "selfIntroduction",
 "guestHost",
 "hostDuel",
 "classicShow",
 "fieldReport",
 "artsFinal",
 "newsFinal",
]);
export type HostCompetitionStage = z.infer<typeof hostCompetitionStageSchema>;

export type ShadowingCollectionVideo = {
 videoId: string;
 stage: HostCompetitionStage;
 title: string;
 durationSeconds: number;
};

/**
 * Contestant clips of 《中央广播电视总台2019主持人大赛》 from the official
 * "CCTV中国中央电视台" channel playlist PL0eGJygpmOH7f0K66vy43QHa-JcuaBkze.
 * Read from the playlist page on 2026-12-09; every id answered YouTube's oEmbed endpoint
 * with that channel as author. Recaps and judges' banter in the playlist are left out.
 */
export const HOST_COMPETITION_VIDEOS: readonly ShadowingCollectionVideo[] = [
 {
  videoId: "1M3E_HsDATs",
  stage: "selfIntroduction",
  title: "新闻类王牌选手邹韵告诉你 记者和主持人有什么不一样",
  durationSeconds: 240,
 },
 {
  videoId: "sfjOCENVwMI",
  stage: "selfIntroduction",
  title: "开口即是满分作文？快来围观“神仙打架”",
  durationSeconds: 613,
 },
 {
  videoId: "Q1sGzGb7zn4",
  stage: "selfIntroduction",
  title: "龚凡：女程序猿的逆袭！ 现场代码作诗逗乐小撒",
  durationSeconds: 519,
 },
 {
  videoId: "2_5_pZnElms",
  stage: "selfIntroduction",
  title: "迟茜：腹有诗书气自华 古诗词信手拈来",
  durationSeconds: 434,
 },
 {
  videoId: "Jc_zDVQh4_A",
  stage: "selfIntroduction",
  title: "蔡紫： 这位32岁的妈妈征服全场 康辉说她有亲和力 董卿赞她有天真的气质",
  durationSeconds: 453,
 },
 {
  videoId: "kkDmRBQz_Ls",
  stage: "selfIntroduction",
  title: "心动！他是董卿口中“会脸红的男孩” 带着一个迟到了22年的温暖诺言来到了舞台",
  durationSeconds: 201,
 },
 {
  videoId: "JVBNXLPCSY0",
  stage: "selfIntroduction",
  title: "90后土家族美女用一句话打动董卿 来自湘西的她说“我曾经也是一个笨小孩”",
  durationSeconds: 208,
 },
 {
  videoId: "7w7lzyA6U_c",
  stage: "selfIntroduction",
  title: "感动！大姐手中三张又厚又硬的饼 让九年前初出茅庐的小记者记忆至今",
  durationSeconds: 209,
 },
 {
  videoId: "rbWmUeqgtlg",
  stage: "selfIntroduction",
  title: "有梦想谁都了不起！因为小撒走上主持路 如今终于以主持人的身份与偶像同台",
  durationSeconds: 199,
 },
 {
  videoId: "EbRqzWsLWhU",
  stage: "selfIntroduction",
  title: "太难了！她把2400年的编钟搬上舞台 请看刘熙烨用3分钟展示中华文化的彩衣",
  durationSeconds: 236,
 },
 {
  videoId: "d7X5WfACa7A",
  stage: "selfIntroduction",
  title: "这狗粮我吃了 荧幕前是搭档 荧幕后是夫妻！田靖华秀恩爱秀到主持人大赛 这位选手不简单",
  durationSeconds: 215,
 },
 {
  videoId: "bir4dwzZSJk",
  stage: "selfIntroduction",
  title: "用打动人心的方式讲述“一带一路” 她的自备稿件让董卿直呼“优秀”",
  durationSeconds: 214,
 },
 {
  videoId: "pGZyFr0zPRw",
  stage: "selfIntroduction",
  title: "李七月：她是《等着我》寻人团团长 “七月”温暖人心天地  让爱不再等待",
  durationSeconds: 478,
 },
 {
  videoId: "jocJ0VTZUoA",
  stage: "selfIntroduction",
  title: "张舒越：艺考第一名的学霸仙女 带来一场特别的“文艺晚会”",
  durationSeconds: 403,
 },
 {
  videoId: "GeHQ-MjSLsk",
  stage: "selfIntroduction",
  title: "崔爽：从外行到卫视新闻主播 她被董卿称赞：有文艺气质 很难得",
  durationSeconds: 415,
 },
 {
  videoId: "g_WiByfUaXc",
  stage: "selfIntroduction",
  title: "刘妙然：从业十年 康辉称她“符合我们心中对电视女主播的所有标准”",
  durationSeconds: 395,
 },
 {
  videoId: "YMHWgdqwR1o",
  stage: "selfIntroduction",
  title: "薛焱丹：勒是雾都！重庆妹子通过“棒棒”师傅的故事带你走进魔幻之都重庆",
  durationSeconds: 465,
 },
 {
  videoId: "qlr2fI3SUi4",
  stage: "selfIntroduction",
  title: "孟语凡：高颜值夫妻档的另一位上线 新闻主播挑战文艺类赛道",
  durationSeconds: 439,
 },
 {
  videoId: "AqGJ9SIsAUE",
  stage: "selfIntroduction",
  title: "韩雨菲：本场年龄最小的“妹妹”毫不怯场 用实力诠释“独一无二的青春”",
  durationSeconds: 425,
 },
 {
  videoId: "zFKK8Co_bgo",
  stage: "selfIntroduction",
  title: "张靓婧：集美貌与才华于一身 她在主持你童年看过的《走进大戏台》",
  durationSeconds: 404,
 },
 {
  videoId: "zXzbGMu9IDM",
  stage: "selfIntroduction",
  title: "赵璐：入行十年 新晋妈妈金句连连 为教育事业发声",
  durationSeconds: 444,
 },
 {
  videoId: "3BmQv_onTJo",
  stage: "selfIntroduction",
  title: "董星辰：比你优秀的人还比你努力 21岁保研人大 他展现了95后的幽默和新视野",
  durationSeconds: 471,
 },
 {
  videoId: "Ctfi2HtzFzs",
  stage: "selfIntroduction",
  title: "依利米努尔·艾麦尔江：这临场反应绝了！看“九字妹妹”黄金10秒",
  durationSeconds: 456,
 },
 {
  videoId: "HFiRieOeva8",
  stage: "selfIntroduction",
  title: "俞熙雯：95后苏州姑娘用3分钟带你领略最美俏江南",
  durationSeconds: 480,
 },
 {
  videoId: "6tghhaGXdw4",
  stage: "selfIntroduction",
  title: "许吉如：堪称完美 她在“开挂”的人生中勇敢做自己",
  durationSeconds: 430,
 },
 {
  videoId: "6NJOEPOay0g",
  stage: "selfIntroduction",
  title: "王帆：北大女博士也来参赛？祝福这位新婚燕尔的幸福女孩",
  durationSeconds: 426,
 },
 {
  videoId: "NIYCuNG1eDI",
  stage: "selfIntroduction",
  title: "姚菲菲：请备好纸巾 这个关于器官捐献的感人故事把康辉听哭了",
  durationSeconds: 428,
 },
 {
  videoId: "ErzVE0bo_mE",
  stage: "selfIntroduction",
  title: "冯硕：声控福利！魅力主播用票证看海南30年发展 令网友隔空表白",
  durationSeconds: 418,
 },
 {
  videoId: "gYfQsRkLA4I",
  stage: "selfIntroduction",
  title: "刘颢玥：零下30度拍长城 60层楼高悬崖速降 90后女记者5年走遍大江南北 讲述“行走”的故事",
  durationSeconds: 388,
 },
 {
  videoId: "GAN3uAskROw",
  stage: "selfIntroduction",
  title: "杨光：老哥挺稳 40岁的他第四次踏上舞台勇敢追梦",
  durationSeconds: 454,
 },
 {
  videoId: "c-gHx7g6Ivo",
  stage: "selfIntroduction",
  title: "吴姗姗：致敬初心！ 一群“面壁者”在茫茫戈壁守护敦煌数十载",
  durationSeconds: 413,
 },
 {
  videoId: "G9qfmiMU-0s",
  stage: "selfIntroduction",
  title: "王嘉宁：现场被cue 撒贝宁回应被骗录音事件",
  durationSeconds: 422,
 },
 {
  videoId: "r36EvnSr80A",
  stage: "selfIntroduction",
  title: "褚笑：中英法三语主持人 温柔讲述文艺故事",
  durationSeconds: 439,
 },
 {
  videoId: "gi_7tRLT0-U",
  stage: "selfIntroduction",
  title: "苗霖：看 他的眼睛里全是光！ 单田芳弟子评书风主持表现亮眼",
  durationSeconds: 502,
 },
 {
  videoId: "91uNIG0mn3s",
  stage: "selfIntroduction",
  title: "李爽：如果有平行时空 你最想对四年前的自己说什么？",
  durationSeconds: 433,
 },
 {
  videoId: "i--HQHmlQH8",
  stage: "selfIntroduction",
  title: "马惠娟：“台上一现 台下十年” 大武生的粉墨人生",
  durationSeconds: 424,
 },
 {
  videoId: "0CLKdB5x7ck",
  stage: "selfIntroduction",
  title: "刘慧凝：无问年龄 愿用热爱和岁月来场漫长博弈",
  durationSeconds: 382,
 },
 {
  videoId: "RoJvEETXtu4",
  stage: "selfIntroduction",
  title: "刘梦遥：10年吃遍5000家餐厅 她以语言盛宴馋疯小撒",
  durationSeconds: 469,
 },
 {
  videoId: "DFpK5v3MupU",
  stage: "selfIntroduction",
  title: "郭嘉宁：这波操作我服 全国首档单人辩论节目上线",
  durationSeconds: 432,
 },
 {
  videoId: "ymalESQ2Mes",
  stage: "selfIntroduction",
  title: "高凡：全村的希望 夜间情感主持人探索田园间“有趣的灵魂”",
  durationSeconds: 408,
 },
 {
  videoId: "_bozjz-hXrs",
  stage: "selfIntroduction",
  title: "田尹男：超乎年龄的老练！大四男生道出亲子教育的真谛",
  durationSeconds: 426,
 },
 {
  videoId: "gGH1ce3zpI8",
  stage: "guestHost",
  title: "代班主持？董卿出题！看李七月版《中国诗词大会》",
  durationSeconds: 448,
 },
 {
  videoId: "WKYhDJyJ7BE",
  stage: "guestHost",
  title: "代班主持？刘欣出题！看王嘉宁版《环球瞭望》",
  durationSeconds: 591,
 },
 {
  videoId: "Ff4gL6H135k",
  stage: "guestHost",
  title: "代班主持？尼格买提出题！看蔡紫版《开门大吉》",
  durationSeconds: 527,
 },
 {
  videoId: "UX8i21y6pAo",
  stage: "guestHost",
  title: "代班主持？朱迅出题！看李莎旻子主持《元宵晚会》",
  durationSeconds: 475,
 },
 {
  videoId: "09BUEipSPeU",
  stage: "guestHost",
  title: "代班主持？鲁健出题！看刘妙然版《中国舆论场》",
  durationSeconds: 508,
 },
 {
  videoId: "54s4YywTgys",
  stage: "guestHost",
  title: "代班主持？朱广权出题！看果欣禹版《共同关注》",
  durationSeconds: 493,
 },
 {
  videoId: "fKPqqE436vY",
  stage: "guestHost",
  title: "代班主持？高博出题！看“芝麻哥哥”刘洋版《欢乐中国人》",
  durationSeconds: 531,
 },
 {
  videoId: "c90OlGxewyM",
  stage: "guestHost",
  title: "代班主持？陈伟鸿出题！看郭嘉宁单人版《对话》",
  durationSeconds: 440,
 },
 {
  videoId: "68qJJYy2vQc",
  stage: "hostDuel",
  title: "请听题！撒贝宁 vs 尹颂《经典咏流传》",
  durationSeconds: 602,
 },
 {
  videoId: "6VPezQGoAiM",
  stage: "hostDuel",
  title: "请听题！朱广权 vs 白影《共同关注》",
  durationSeconds: 535,
 },
 {
  videoId: "vAIytS9bn3I",
  stage: "hostDuel",
  title: "请听题！董卿 vs 李爽 《朗读者》",
  durationSeconds: 504,
 },
 {
  videoId: "u24m1oPmyCI",
  stage: "hostDuel",
  title: "请听题！高博 vs 俞熙雯《网络春晚》",
  durationSeconds: 532,
 },
 {
  videoId: "ZfPXPTMR8Gg",
  stage: "hostDuel",
  title: "请听题！刘欣 vs 崔爽《环球瞭望》",
  durationSeconds: 475,
 },
 {
  videoId: "3HnWcDSLRuY",
  stage: "hostDuel",
  title: "请听题！尼格买提 vs 孟语凡 《五月的鲜花》",
  durationSeconds: 555,
 },
 {
  videoId: "yccPFcnA7-Y",
  stage: "hostDuel",
  title: "请听题！王宁 vs 田靖华《东方时空》",
  durationSeconds: 471,
 },
 {
  videoId: "x9TDlfmgPag",
  stage: "hostDuel",
  title: "请听题！敬一丹 vs 刘仲萌《感动中国》",
  durationSeconds: 476,
 },
 {
  videoId: "sY1P4_y1WT8",
  stage: "classicShow",
  title: "经典节目实战最后一期！邹韵《一年又一年》",
  durationSeconds: 513,
 },
 {
  videoId: "wbJ2WzSC6vE",
  stage: "classicShow",
  title: "经典节目实战最后一期！冯硕《感动中国》",
  durationSeconds: 513,
 },
 {
  videoId: "VRw79_5C7_Y",
  stage: "classicShow",
  title: "经典节目实战最后一期！王帆《中秋晚会》",
  durationSeconds: 552,
 },
 {
  videoId: "KBqmJGPy7kE",
  stage: "classicShow",
  title: "经典节目实战最后一期！龚凡《朗读者》",
  durationSeconds: 499,
 },
 {
  videoId: "in9gCOcuYYE",
  stage: "classicShow",
  title: "经典节目实战最后一期！刘熙烨《加油！向未来》",
  durationSeconds: 525,
 },
 {
  videoId: "7Ym_BcAcw4Y",
  stage: "classicShow",
  title: "经典节目实战最后一期！周瑜《新闻1+1》",
  durationSeconds: 514,
 },
 {
  videoId: "yauisBLayoY",
  stage: "classicShow",
  title: "经典节目实战最后一期！高凡《中国舆论场》",
  durationSeconds: 521,
 },
 {
  videoId: "THAFPvZpal4",
  stage: "fieldReport",
  title: "外景考核！龚凡掀开国庆阅兵 “最强BGM” 军乐团的神秘面纱",
  durationSeconds: 530,
 },
 {
  videoId: "l6Wnk2ExijM",
  stage: "fieldReport",
  title: "外景考核！李七月回访山村深处的步班邮差",
  durationSeconds: 502,
 },
 {
  videoId: "P_cMXAC8Wk8",
  stage: "fieldReport",
  title: "外景考核！小米回到塔克拉玛干——梦开始的地方",
  durationSeconds: 588,
 },
 {
  videoId: "ns1W9WQM128",
  stage: "fieldReport",
  title: "外景考核！蔡紫探寻中国古建筑的守护者",
  durationSeconds: 459,
 },
 {
  videoId: "UtK2WhnC_pM",
  stage: "fieldReport",
  title: "外景考核！李莎旻子探访山涧里孩子们的音乐之声",
  durationSeconds: 615,
 },
 {
  videoId: "geyzDp5C3TQ",
  stage: "fieldReport",
  title: "外景考核！张舒越领悟草原上乌兰牧骑的信仰",
  durationSeconds: 520,
 },
 {
  videoId: "wzrXw9cPQeM",
  stage: "fieldReport",
  title: "外景考核！王帆探访苏黎世的中国功夫一家人",
  durationSeconds: 604,
 },
 {
  videoId: "2s178bPtaIc",
  stage: "fieldReport",
  title: "外景考核！尹颂踏上红土地感受井冈山精神",
  durationSeconds: 510,
 },
 {
  videoId: "8cSEzPqtRUM",
  stage: "fieldReport",
  title: "外景考核！开场忘词？邹韵采访杂交水稻之父袁隆平",
  durationSeconds: 585,
 },
 {
  videoId: "rNnD4ozXpM8",
  stage: "fieldReport",
  title: "外景考核！高铁模拟舱初体验 王嘉宁致敬春运铁路人",
  durationSeconds: 577,
 },
 {
  videoId: "P4fcixI19So",
  stage: "fieldReport",
  title: "外景考核！家国边关情 冯硕探访西藏戍边军营",
  durationSeconds: 655,
 },
 {
  videoId: "15rHBNBHB5c",
  stage: "fieldReport",
  title: "外景考核！永远的纯真 田靖华用爱温暖心智障碍孩子",
  durationSeconds: 560,
 },
 {
  videoId: "_aYaiVi_Lu0",
  stage: "fieldReport",
  title: "外景考核！乘着绿皮车 姚轶滨带回大凉山的故事",
  durationSeconds: 592,
 },
 {
  videoId: "BeM1FDzW3wY",
  stage: "fieldReport",
  title: "外景考核！俯首甘为孺子牛 白影探寻迎丰村的109个梦想",
  durationSeconds: 531,
 },
 {
  videoId: "BJAgz083Q7Y",
  stage: "artsFinal",
  title: "文艺类总决赛 “小姐姐组”李七月 vs 蔡紫同台竞技",
  durationSeconds: 651,
 },
 {
  videoId: "jBcaO7_1WNY",
  stage: "artsFinal",
  title: "文艺类总决赛 尹颂 vs 蔡紫 巅峰对决",
  durationSeconds: 881,
 },
 {
  videoId: "eAMnxFCxvnU",
  stage: "artsFinal",
  title: "文艺类总决赛 选手身体突然不适 看张舒越如何救场",
  durationSeconds: 638,
 },
 {
  videoId: "3ve-unyKFXs",
  stage: "artsFinal",
  title: "文艺类总决赛 “养眼组” 尹颂 vs “九字妹妹”小米",
  durationSeconds: 618,
 },
 {
  videoId: "yOKyS1ANRP4",
  stage: "artsFinal",
  title: "文艺类总决赛 “人气组” 张舒越 vs 李莎旻子 同台竞技",
  durationSeconds: 669,
 },
 {
  videoId: "2U97V8cDa1M",
  stage: "artsFinal",
  title: "文艺类总决赛 嘉宾太紧张！看蔡紫如何应对",
  durationSeconds: 401,
 },
 {
  videoId: "weAERH4mftk",
  stage: "artsFinal",
  title: "文艺类总决赛 颁奖环节出问题 看尹颂如何处理",
  durationSeconds: 478,
 },
 {
  videoId: "fscrNQntCvA",
  stage: "newsFinal",
  title: "新闻类总决赛 邹韵 vs 王嘉宁 王者巅峰对决",
  durationSeconds: 1047,
 },
 {
  videoId: "Zp982WJSVGs",
  stage: "newsFinal",
  title: "新闻类总决赛 辩论Battle: 白影 vs 邹韵 “神仙姐姐打架”",
  durationSeconds: 728,
 },
 {
  videoId: "NFR_vEWSr5E",
  stage: "newsFinal",
  title: "新闻类总决赛 辩论Battle: 姚轶滨 vs 王嘉宁高手过招",
  durationSeconds: 775,
 },
 {
  videoId: "ZaSOwWXKq_A",
  stage: "newsFinal",
  title: "新闻类总决赛！最烧脑的看图说话 邹韵即兴论述",
  durationSeconds: 372,
 },
 {
  videoId: "i_u5ExaR7Ng",
  stage: "newsFinal",
  title: "新闻类总决赛！最烧脑的看图说话 王嘉宁 即兴论述",
  durationSeconds: 404,
 },
 {
  videoId: "KKU0Oaj6tyQ",
  stage: "newsFinal",
  title: "新闻类总决赛 辩论Battle: 田靖华 vs 冯硕 棋逢对手",
  durationSeconds: 869,
 },
 {
  videoId: "9kcO1-IMlOA",
  stage: "newsFinal",
  title: "新闻类总决赛！最烧脑的看图说话 田靖华 即兴论述",
  durationSeconds: 378,
 },
];

export function hostCompetitionVideosForStage(stage: HostCompetitionStage) {
 return HOST_COMPETITION_VIDEOS.filter((video) => video.stage === stage);
}
