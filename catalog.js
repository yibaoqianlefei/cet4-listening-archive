(() => {
  'use strict';
  // Outer slipcase dimensions in metres, shared by the cabinet and the detail view.
  window.CET_BOX_SIZE = Object.freeze({ width: .220, height: .305, thickness: .040 });

  const sessions = [
    { id: '202406', year: '2024', month: '6', topics: ['主街公寓失火 · 电视剧与原著','航班撞鸟 · 和孩子谈钱'] },
    { id: '202412', year: '2024', month: '12', topics: ['公交司机 · 小住宅','冬季取暖 · 现金与预算'] },
    { id: '202506', year: '2025', month: '6', topics: ['玉米男孩 · 拥挤的地铁', '七英里桥跑步比赛 · 校外住宿'] },
    { id: '202512', year: '2025', month: '12', topics: ['引擎盖下的黑猫 · 教室座位', '餐厅的年龄规定 · 长寿者的习惯'] },
    { id: '202606', year: '2026', month: '6', topics: ['千美元外卖 · 博物馆之旅', '百岁老人卖房 · 电话订剧票'] }
  ];
  const contents = {
  '202406-1': ['主街公寓失火','出生月份与心理健康','优秀警犬的克隆后代','先读《三体》还是先看剧','申请素食节摊位','野外露营留下了什么','亚马孙河的粉色海豚','年轻人何时算经济独立'],
  '202406-2': ['起飞后为什么返航','再次逃脱的毒蛇','电动自行车上路之后','怎样和孩子谈钱','好成绩该发奖金吗','为什么大家都说“我很忙”','极限运动与专注力','工作中的分歧有用吗'],
  '202412-1': ['一位服务了二十五年的公交司机','学校预算为什么上涨','苏格兰夜里的雷打雪','该不该刷信用卡换手机','小房子适合谁','孩子每天都需要活动','求职者为什么点开招聘邮件','狗会跟着家里的孩子行动吗'],
  '202412-2': ['冬季取暖账单','你吃得有自己想的那么健康吗','从深井里救出大象','改用现金之后','为儿子挑选运动项目','太空旅行的环境代价','照顾宠物怎样帮助孩子成长','把大学费用寄给申请人'],
  "202506-1": [
    "玉米男孩与南达科他州",
    "两名男子因盗窃邮件被捕",
    "快时尚与服装浪费",
    "拥挤的地铁与上班通勤",
    "约翰尼为什么做整形手术",
    "人类语言可能怎样起源",
    "炫耀财富和社会地位的影响",
    "人类早期的动物园"
  ],
  "202506-2": [
    "七英里桥跑步比赛",
    "英国宇航员转任太空大使",
    "威尔士超市的猫咪常客",
    "和家人商量搬到校外住",
    "给侄子挑礼物",
    "果酱实验与购物选择",
    "员工参与志愿服务",
    "让剩余食材重新上桌"
  ],
  "202512-1": [
    "藏在引擎盖下的黑猫",
    "特奥会春季赛事回归",
    "巧克力兔的版权纠纷",
    "为素食客人准备晚餐",
    "飞行、时差与恐飞",
    "怎样入行用户体验设计",
    "教室里的灵活座位",
    "英国校服鞋引发的争议"
  ],
  "202512-2": [
    "美国边境查获携带鸡蛋",
    "餐厅的新年龄规定",
    "澳洲郊区寻找成年蛇",
    "汉娜中了大奖之后",
    "为杰克选择学校",
    "分析型决策的利弊",
    "长寿者谈生活习惯",
    "坐在哪里会影响学习吗"
  ],
  "202606-1": [
    "六岁孩子点出千美元外卖",
    "游客怎样影响动物园里的动物",
    "丹佛暂停电动自行车补贴",
    "博物馆、老城区和西班牙阶梯",
    "在新工作中站稳脚跟",
    "消费者的情绪与营销",
    "人体摄入微塑料的来源",
    "养宠物与老年人的身心健康"
  ],
  "202606-2": [
    "百岁老人出售住了102年的家",
    "在海上漂流24天后获救",
    "丹佛学区为何计划关闭学校",
    "打电话订音乐剧《猫》的票",
    "关掉手机的一星期",
    "跳槽还能多涨多少工资",
    "为什么吃深加工食品容易吃多",
    "家务分工与个人偏好"
  ]
};
  const sixContents = {
    '202406-1': ['谈判桌上的最后一项修改','怎样找到夜空中的彗星','膳食指南该怎样谈超加工食品','限制也能催生创意','用五种动物理解冲突处理方式','为地球上的物种绘制基因图谱','“独立的自我”是一种错觉吗'],
    '202406-2': ['买搅拌机之前','一个小镇怎样吸引游客','会行走的微型机器人','早起和天生睡得少','我们知道自己的想法变了吗','母亲节消费背后的人口变化','室内植物真能净化空气吗'],
    '202412-1': ['一次年度绩效面谈','医学院的入学面试','为什么总是忘记密码','手机里的私人教练','不同社会共有的道德准则','颜色怎样影响味觉','收入、幸福与生活的意义'],
    '202412-2': ['毕业前要不要换专业','期末创业项目选什么','陪孩子看电视时多说说话','给自己的追求定方向','备考时怎样吃','人们为什么低估世界的进步','气味为什么能唤起往事'],
    '202506-1': ['电脑报修为什么拖了十天','学法律与做律师','年龄如何影响记忆','美国人怎样看待工作','婴儿能从努力中学到什么','怎样摆脱习惯性迟到','一座城市对陌生人友好吗'],
    '202506-2': ['两位候选人该选谁','时装设计师的亚洲灵感','流浪狗能看懂手势吗','冰箱各层该放什么','压力、骨折与老年健康','向厨师学安排工作','换个角度衡量进步'],
    '202512-1': ['外交官需要哪些本领','合同谈判该不该收工','两种说法冲突时怎样管理','外出吃饭还是自己做饭','托运行李为什么会丢','面对面交谈时看手机','开家庭旅馆要考虑什么'],
    '202512-2': ['校园食堂除了吃饭还能做什么','怎样管理年轻员工','菜单怎样影响素食选择','怎样隔绝室外空气污染','鱼能认出镜子里的自己吗','电子书还是纸质书','如何看待做过的决定'],
    '202606-1': ['职业晋升该从哪里入手','为小组汇报分工','化妆会怎样改变他人印象','改变习惯需要意志力吗','孕期海鲜建议为什么有争议','休一次长假还是分次休假','什么时候让汽车接管驾驶'],
    '202606-2': ['为结婚纪念日安排旅行','药剂师怎样帮患者按时用药','热情在不同文化中同样重要吗','自然界中的图案如何形成','让好习惯坚持下去','冥王星的大气雾霭','孩子的音乐口味如何形成']
  };
  const formats = [
    { level: 4, name: '四级', band: 'Band Four', sections: ['短篇新闻','长对话','听力短文'], english: ['News Reports','Long Conversations','Passages'] },
    { level: 6, name: '六级', band: 'Band Six', sections: ['长对话','听力篇章','讲座或讲话'], english: ['Long Conversations','Passages','Lectures or Talks'] }
  ];
  const separator = ' · ';
  const papers = formats.flatMap((format, shelf) => sessions.flatMap(({ id, year, month, topics }, sessionIndex) => topics.map((topic, index) => {
    const number = index + 1;
    const track = id + '-' + number;
    const six = format.level === 6;
    const paperId = six ? 'cet6-' + track : track;
    const titles = (six ? sixContents : contents)[track];
    const shortLabel = number === 1 ? '第一套' : '第二套';
    const date = year + ' 年 ' + month + ' 月';
    return {
      id: paperId, track, session: id, format, shelf, slot: sessionIndex * 2 + index,
      topic: six ? titles.slice(0,2).join(separator) : topic, contents: titles, shortLabel, label: date + separator + shortLabel,
      storage: 'cet' + format.level + '-listening-' + id.slice(0, 4) + '-' + id.slice(4) + '-' + number,
      audio: 'audio/cet' + format.level + '-' + track + '.mp3',
      files: paperId === '202506-2' ? ['listening-data.js', 'waveform.js'] : ['data/' + paperId + '.js']
    };
  })));

  const collection = { id:'collection', label:'收藏档案', contents:['词汇','句子'] };
  function lettering(item) {
    if (item === collection) return {
      imprint:'四六级听力', title:'收藏档案', subtitle:'词汇 · 句子', edition:'',
      spine:['收藏','','','档案'], code:'个人收藏', sheetTitle:'收藏档案',
      sheetLabel:'词汇 · 句子', sheetHeader:'LISTENING ARCHIVE', sections:['词汇','句子']
    };
    const year=item.session.slice(0,4), month=Number(item.session.slice(4))+'月';
    return {
      imprint:'大学英语'+item.format.name+'听力真题', title:item.format.name+'听力档案',
      subtitle:year+' 年 '+Number(item.session.slice(4))+' 月', edition:item.shortLabel,
      spine:[item.format.name,year,month,item.shortLabel], code:'CET-'+item.format.level+'  /  '+item.track,
      sheetTitle:'听力理解', sheetLabel:item.label, sheetHeader:'COLLEGE ENGLISH TEST · '+item.format.band.toUpperCase(),
      sections:item.format.english.map((name,i)=>'Section '+'ABC'[i]+'  ·  '+name)
    };
  }
  window.CET_CATALOG = { sessions, papers, formats, collection, lettering };
})();
