(() => {
  'use strict';
  // Outer slipcase dimensions in metres, shared by the cabinet and the detail view.
  window.CET_BOX_SIZE = Object.freeze({ width: .220, height: .305, thickness: .040 });

  const sessions = [
    { id: '202506', year: '2025', month: '6', topics: ['玉米男孩 · 拥挤的地铁', '七英里桥跑步比赛 · 校外住宿'] },
    { id: '202512', year: '2025', month: '12', topics: ['引擎盖下的黑猫 · 教室座位', '餐厅的年龄规定 · 长寿者的习惯'] },
    { id: '202606', year: '2026', month: '6', topics: ['千美元外卖 · 博物馆之旅', '百岁老人卖房 · 电话订剧票'] }
  ];
  const contents = {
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
  const separator = ' · ';
  const papers = sessions.flatMap(({ id, year, month, topics }) => topics.map((topic, index) => {
    const number = index + 1;
    const paperId = id + '-' + number;
    const shortLabel = number === 1 ? '第一套' : '第二套';
    const date = year + ' 年 ' + month + ' 月';
    return {
      id: paperId, session: id, topic, contents: contents[paperId], shortLabel, label: date + separator + shortLabel,
      storage: 'cet4-listening-' + id.slice(0, 4) + '-' + id.slice(4) + '-' + number,
      audio: 'audio/cet4-' + paperId + '.mp3',
      files: paperId === '202506-2' ? ['listening-data.js', 'waveform.js'] : ['data/' + paperId + '.js']
    };
  }));

  window.CET_CATALOG = { sessions, papers };
})();
