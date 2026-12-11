// Page numbers refer to the PDF viewer, including the cover.
(() => {
  const topics = [
    ["actions", "动作与搭配", "PDF 6"],
    ["policy", "政策与社会", "PDF 6"],
    ["economy", "经济与生产", "PDF 7"],
    ["structure", "拆句与修饰", "PDF 2–4"],
    ["long", "三道综合翻译", "PDF 5"],
    ["time", "时态与例句", "PDF 8–9"]
  ];
  const cards = [];
  function words(topic, page, rows) {
    rows.trim().split("\n").forEach(line => {
      const [zh, expressions, example, tip, sentenceZh] = line.split("|");
      const [en, ...aliases] = expressions.split(" / ");
      cards.push({ id: topic + "-" + (cards.length + 1), topic, page, zh, en, aliases, example, sentenceZh, sentenceEn: example.replace(/[\[\]]/g, ""), tip, kind: "词语", source: "讲义词条 · 配套例句" });
    });
  }
  words("actions", "6", `
重视|pay attention to / attach importance to|We [pay attention to] product quality.|pay attention to 强调关注，attach importance to 强调看重。两者的 to 都是介词。|我们重视产品质量。
高度重视|attach great importance to / pay great attention to|Many schools [attach great importance to] reading.|把 great 放在 importance 或 attention 前，to 后接名词或动名词。|许多学校高度重视阅读。
改善、增强或推进|improve / enhance / advance|These measures can [improve] air quality.|improve quality 改善质量，enhance competitiveness 增强竞争力，advance research 推进研究。|这些措施可以改善空气质量。
不断改善|continuously improve / constantly improve / consistently improve|We need to [continuously improve] public services.|副词修饰 improve。consistently 侧重一贯如此。|我们需要不断改善公共服务。
减少、降低|reduce / decrease|These buses help [reduce] air pollution.|reduce costs 降低成本。decrease 也可以作不及物动词。|这些公共汽车有助于减少空气污染。
发展、研发|develop|Local companies [develop] new products.|develop technology 研发技术，develop the economy 发展经济。|当地企业研发新产品。
大力发展|vigorously develop|Many regions [vigorously develop] clean energy.|vigorously 放在实义动词 develop 前。|许多地区大力发展清洁能源。
推广、促进|promote|These measures [promote] international cooperation.|promote bike sharing 推广共享单车，promote growth 促进增长。|这些措施促进国际合作。
引入、出台|introduce|The city plans to [introduce] new policies.|introduce a policy 表示出台政策。|这座城市计划出台新政策。
采取|take|We must [take] effective measures.|take measures to do sth. 采取措施做某事。|我们必须采取有效措施。
制定|formulate|Experts will [formulate] a plan.|formulate a policy 制定政策，注意与 implement 区分。|专家们将制定一项计划。
实施|implement / carry out|The city will [implement] the policy next year.|implement the plan 和 carry out the plan 都表示执行计划。|这座城市明年将实施这项政策。
参与|participate in / engage in|Students [participate in] research projects.|两个搭配都带介词 in。|学生们参与研究项目。
提倡、推崇|advocate|Many teachers [advocate] reading widely.|advocate 后可直接接名词或动名词。|许多教师提倡广泛阅读。
在……中发挥重要作用|play a significant role in|Small businesses [play a significant role in] the local economy.|role 前有 a，in 后接发挥作用的领域。|小企业在当地经济中发挥着重要作用。
对……有重大影响|have a great impact on|Transport costs [have a great impact on] trade.|impact 后搭配 on，注意冠词 a。|运输成本对贸易有重大影响。
在……中具有重要的战略地位|hold a significant strategic position in|These ports [hold a significant strategic position in] global trade.|position 是核心名词，strategic 表示“战略性的”。|这些港口在全球贸易中具有重要的战略地位。
对……作出重大贡献|make significant contributions to|These projects [make significant contributions to] environmental protection.|contributions 用复数，to 后接贡献的对象。|这些项目为环境保护作出了重大贡献。
对……有更深刻的认识|gain a deeper understanding of|Students can [gain a deeper understanding of] Chinese history.|a deeper understanding of 连在一起记。|学生们可以对中国历史有更深刻的认识。
为……提供宝贵经验|provide valuable experience for|Pilot projects [provide valuable experience for] other cities.|experience 表示积累的经验时通常不可数。|试点项目为其他城市提供了宝贵经验。
为……提供有力保障|provide strong guarantees for|These rules [provide strong guarantees for] fair competition.|guarantee 指保障，与 support 的“支撑”区分。|这些规则为公平竞争提供了有力保障。
为……提供有力支撑|provide strong support for|Local banks [provide strong support for] small companies.|support 在这个搭配中通常不可数。|当地银行为小企业提供了有力支撑。
`);
  words("policy", "6", `
中国政府|the Chinese government|In recent years, [the Chinese government] has introduced new policies.|Chinese 首字母大写，government 通常小写。|近年来，中国政府出台了新政策。
一系列措施|a series of measures / a series of initiatives|The city has taken [a series of measures] to reduce pollution.|用 take measures 表示采取措施。initiative 常指新举措。|这座城市已采取一系列措施来减少污染。
一系列政策|a series of policies|The government introduced [a series of policies] to support farmers.|policy 的复数是 policies。|政府出台了一系列政策来支持农民。
城乡地区|urban and rural areas / cities and countryside|Services have improved in [urban and rural areas].|urban 对应城市，rural 对应乡村。也可说 in cities and the countryside。|城乡地区的服务都有了改善。
国家现代化进程|the country's modernization process|Innovation has accelerated [the country's modernization process].|country's 表所有关系，modernization 是“现代化”。|创新加快了国家现代化进程。
国际合作|international cooperation|The project promotes [international cooperation].|cooperation 通常不可数。|这个项目促进国际合作。
政策引导|policy guidance|Local businesses need clear [policy guidance].|guidance 表示指导，通常不可数。|当地企业需要明确的政策引导。
社会保障体系|social security system|The country is improving its [social security system].|social security 作定语，一起修饰 system。|这个国家正在完善其社会保障体系。
中国梦|the Chinese Dream|They discussed [the Chinese Dream] in class.|按讲义记忆专名的大小写。|他们在课上讨论了中国梦。
`);
  words("economy", "7", `
年产量|annual production|The factory's [annual production] has doubled.|annual 表示每年的，也可以用 annual output 表示年产量。|这家工厂的年产量已经翻了一番。
进口量|import volume|The country's [import volume] increased last year.|import 是进口，volume 在这里指数量。|去年，该国的进口量有所增加。
出口量|export volume|The port's [export volume] rose last year.|export 是出口，和 import 对照记。|去年，这个港口的出口量上升了。
总量|total volume|The [total volume] of trade grew rapidly.|the total volume of trade 表示贸易总量。|贸易总量快速增长。
资金投入|financial investment|The project requires substantial [financial investment].|investment 表示投入或投资。|这个项目需要大量资金投入。
研发投入|research and development investment|The company increased its [research and development investment].|research and development 可缩写为 R&D。|这家公司增加了研发投入。
农业生产|agricultural production|Better tools have increased [agricultural production].|用形容词 agricultural 修饰 production。|更好的工具促进了农业增产。
农作物的产量和质量|yield and quality of crops|The new methods improve the [yield and quality of crops].|yield 和 quality 并列，共用 of crops。|这些新方法提高了农作物的产量和质量。
产品的竞争力|competitiveness of products|Innovation improves the [competitiveness of products].|competitiveness 是名词，competitive 是形容词。|创新提高了产品的竞争力。
国内经济发展|domestic economic development|These policies support [domestic economic development].|domestic 表示国内的，economic 修饰 development。|这些政策支持国内经济发展。
中国经济的快速发展|the rapid development of China's economy|Trade has contributed to [the rapid development of China's economy].|development 是中心词，rapid 描述速度。|贸易促进了中国经济的快速发展。
中国经济的高质量发展|the high-quality development of China's economy|Innovation supports [the high-quality development of China's economy].|high-quality 是复合形容词，作前置定语。|创新推动了中国经济的高质量发展。
民营企业|private enterprise|She works for a [private enterprise].|enterprise 表示一家企业时可数，复数是 enterprises。|她在一家民营企业工作。
国有企业|state-owned enterprise|He joined a [state-owned enterprise] last year.|state-owned 是带连字符的复合形容词。|他去年进入了一家国有企业工作。
`);

  function sentence(topic, page, zh, example, tip, source) {
    const en = example.replace(/\[|\]/g, "");
    cards.push({id: topic + "-" + (cards.length + 1), topic, page, zh, en, aliases: [], example, sentenceZh: zh, sentenceEn: en, tip, kind: topic === "structure" ? "句法" : "译句", source});
  }
  function structure(page, zh, example, tip) {
    sentence("structure", page, zh, example, tip, "讲义考点 · 配套示范");
  }
  structure("2", "近年来，这座城市改善了公共交通。", "In recent years, [the city has improved public transport].", "先写完整主干 the city has improved public transport，再补时间状语 in recent years。");
  structure("2", "杭州，这座浙江省的省会，以西湖闻名。", "Hangzhou, [the capital of Zhejiang Province], is famous for West Lake.", "两个逗号中间用名词短语作同位语，交代 Hangzhou 的身份。");
  structure("3", "这座城市出台了政策，并改善了公共服务。", "The city introduced policies and [improved] public services.", "and 连接同一主语的两个并列谓语 introduced 和 improved，时间一致。");
  structure("3", "一个可爱的女孩", "a [cute] girl", "形容词直接放在名词前。单数可数名词 girl 在这里需要 a。");
  structure("3", "这本书的作者", "the author [of] this book", "先写中心词 author，再用 of 引出所属。");
  structure("3", "科研资金", "funding [for] scientific research", "for 表示用途。funding 通常不可数。");
  structure("3", "有相关经验的人", "people [with] relevant experience", "with 表示具有某种特征，放在 people 后。");
  structure("3", "占据重要地位的传统节日（用定语从句）", "traditional festivals [that hold] an important place", "先写 festivals，再加 that 或 which 引导的从句。复数先行词对应 hold。");
  structure("4", "占据重要地位的传统节日（用分词短语）", "traditional festivals [holding] an important place", "节日主动占据地位，用现在分词 holding 作后置定语。");
  structure("3–4", "去年出台的政策", "the policies [introduced] last year", "政策是被出台的，用过去分词作后置定语。");
  structure("3–4", "一项支持民营企业的计划（表达目的）", "a plan [to support] private enterprises", "不定式作后置定语，说明制定计划的目的。");
  structure("4", "随着经济的发展，人们的生活有所改善。（用介词短语表示“随着”）", "[With] the development of the economy, people's lives have improved.", "with 后接名词短语。也可改写为 As the economy has developed，as 后接完整从句。");
  structure("4", "在许多城市中，公共交通正在改善。", "[In] many cities, public transport is improving.", "in + 地点名词表示“在……中”。");
  structure("4", "为了减少污染，这座城市推广清洁能源。", "[In order to] reduce pollution, the city promotes clean energy.", "in order to + 动词原形表达目的。for 后接名词，例如 for environmental protection。");
  structure("4", "通过改善公共交通，这座城市减轻了交通压力。", "The city reduced traffic pressure [by improving] public transport.", "by + 动名词表示手段。through 也可接名词，如 through international cooperation。");
  structure("4", "一些城市，例如杭州，推广共享单车。", "Some cities, [such as] Hangzhou, promote bike sharing.", "such as 和 like 可引出例子。including 强调列举范围里包含某项。");
  structure("4", "此外，这项政策还支持民营企业。", "[In addition], the policy supports private enterprises.", "in addition 可独立作句子状语；in addition to 后面须接名词或动名词。");
  structure("4", "根据报告，出口量有所增加。", "[According to] the report, export volume has increased.", "according to 引出信息来源。based on 表示以……为依据，如 a plan based on the report。");
  structure("4", "由于大雨，活动被推迟了。", "[Due to] heavy rain, the event was postponed.", "due to 后接名词。because 后接句子，如 because it rained heavily。");
  structure("4", "作为一名教师，她非常重视阅读。", "[As] a teacher, she attaches great importance to reading.", "as + 身份名词，表明她以什么身份做这件事。");

  function long(zh, example, tip) {
    sentence("long", "5", zh, example, tip, "讲义中文原题 · 补写参考译文");
  }
  long("近年来，中国政府高度重视民营经济的发展，出台了一系列政策支持民营企业。", "In recent years, the Chinese government [has attached great importance to] the development of the private economy and introduced a series of policies to support private enterprises.", "先找两个动作“重视、出台”，用 and 连接，让 attached 和 introduced 共用 has。末尾 to support 说明出台政策的目的。");
  long("中国还积极参与国际合作，为全球环境保护做出了重要贡献。", "China has also actively participated in international cooperation, [making significant contributions to] global environmental protection.", "第一层是 participate in international cooperation，第二层用 making… 表示结果。也可用 and has made significant contributions to 连接。");
  long("为了不断改善人们的生活环境，中国采取了一系列有效措施，包括大力发展清洁能源，改善公共交通，推广共享单车，实施垃圾分类。", "To continuously improve people's living environment, China has taken a series of effective measures, [including] vigorously developing clean energy, improving public transport, promoting bike sharing and implementing waste sorting.", "先写目的 To continuously improve…，再写主干 China has taken measures。including 后的四项都用 -ing，逐项检查是否漏译。");

  function tense(page, zh, example, tip) {
    sentence("time", page, zh, example, tip, "讲义双语例句");
  }
  tense("8", "我已经提交奖学金申请。", "I [have submitted] my application for the scholarship.", "“已经提交”强调现在有了结果，用 have + 过去分词。submit 的过去分词要双写 t。");
  tense("8", "政府正在采取措施减少空气污染。", "The government [is taking] measures to reduce air pollution.", "“正在”用 is taking。take measures to do 中的 to reduce 表示目的。");
  tense("8", "在线教育未来将发挥更重要的作用。", "Online education [will play] a more important role in the future.", "表达对未来的预测，用 will + 动词原形。");
  tense("8", "如今更多年轻人选择自主创业。", "Nowadays, more young people [choose] to start their own businesses.", "如今的一般趋势用一般现在时。people 是复数，谓语用 choose。nowadays 也可表达为 currently 或 at present。");
  tense("8", "近年来共享单车的普及缓解了交通压力。", "In recent years, the popularity of shared bicycles [has reduced] traffic pressure.", "in recent years 表示延续至今的一段时间。主语中心词是单数 popularity。");
  tense("8", "长期以来科学家在研究气候变化的影响。", "Scientists [have studied] the impact of climate change for a long time.", "for a long time 表示持续时长。本句用现在完成时，也可用 have been studying 突出持续过程。");
  tense("8", "几千年来中医被用于治疗疾病。", "Traditional Chinese medicine [has been used] to treat diseases for thousands of years.", "中医是“被使用”的。把现在完成时和被动语态合起来，用 has been + 过去分词。");
  tense("8–9", "自互联网普及以来网购人数迅速增加。", "The number of online shoppers [has increased] rapidly since the Internet became widely available.", "the number of 的中心词是 number。主句用 has increased，since 从句用 became 指出起点。");
  tense("9", "自古以来中国人就重视教育。", "Chinese people [have attached] great importance to education since ancient times.", "since ancient times 把古代与现在相连。主语 people 是复数。");
  tense("9", "改革开放以来中国高等教育大幅扩展。", "China's higher education [has expanded] greatly since the reform and opening-up.", "higher education 是单数概念。since + 起点，谓语用 has expanded。");
  tense("9", "截至去年年底，许多公司已采用远程办公。", "By the end of last year, many companies [had adopted] remote working.", "参照点是过去的去年年底。采用发生在该参照点之前，用过去完成时 had adopted。");
  tense("9", "在过去，人们主要依靠报纸获取新闻。", "In the past, people [relied] mainly on newspapers for news.", "这里描述过去的一般情况。rely 变过去式时去 y 加 -ied。");
  tense("9", "数千年前人们使用简单工具耕作。", "People [used] simple tools to farm thousands of years ago.", "ago 把动作放在已经结束的过去。to farm 说明使用工具的目的。");
  tense("9", "在古代，货物主要靠马运输。", "In ancient times, goods [were transported] mainly by horse.", "古代用过去时，货物被运输用被动，复数 goods 对应 were。");
  tense("9", "在中国古代，教育只对少数人开放。", "In ancient China, education [was available] only to a small number of people.", "过去情况用 was。available 是形容词，be available to 表示可供……获得。");
  tense("9", "在不久的将来，人工智能将改变我们的工作方式。", "Artificial intelligence [will change] the way we work in the near future.", "in the near future 指向将来。the way we work 表示“我们的工作方式”。");
  tense("9", "中国政府一直大力推行义务教育。", "The Chinese government [has been vigorously implementing] compulsory education.", "过去开始并持续至今的动作可用 has been doing。vigorously 修饰 implementing。");
  tense("9", "近年来，中国东北地区正在大力开发冰雪资源。", "In recent years, China's northeastern region [has been vigorously developing] ice and snow resources.", "近年来持续开展且仍在进行，用现在完成进行时。region 为单数。");
  tense("9", "在过去，人们发明了许多简单工具。", "In the past, people [invented] many simple tools.", "虽然中文有“了”，in the past 在这里限定了已结束的过去，用一般过去时。");
  tense("9", "如今，很多人已经意识到健康的重要性。", "Nowadays, many people [have realized] the importance of health.", "nowadays 交代背景，“已经意识到”强调现在的结果，所以本句用现在完成时。");


  // Keep the original card IDs stable so earlier review marks still refer to the same material.
  words("actions", "6", `
看重（用“赋予重要性”的搭配）|attach importance to|Teachers [attach importance to] practical skills.|attach + importance + to，后接所重视的事物。|教师们看重实践技能。
密切关注（用“注意力”的搭配）|pay great attention to|Parents [pay great attention to] school safety.|attention 后接 to。|家长们高度关注校园安全。
增强（如竞争力）|enhance|Better training can [enhance] competitiveness.|增强某种能力常用 enhance。|更好的培训能增强竞争力。
推进（如研究）|advance|These tools [advance] scientific research.|advance research 表示推进研究。|这些工具推动了科学研究。
不断改善（用表示反复、持续的副词）|constantly improve|They [constantly improve] their services.|constantly 强调持续或反复。|他们不断改进服务。
持续改善（用表示一贯性的副词）|consistently improve|These teams [consistently improve] product quality.|consistently 强调一贯、持续。|这些团队持续改善产品质量。
减少（如数量下降，用不及物动词）|decrease|Costs tend to [decrease] as production rises.|decrease 可直接表示数值下降。|随着产量上升，成本往往会下降。
执行（动词短语）|carry out|The teams will [carry out] the plan together.|carry out 相当于 implement。|这些团队将共同执行这项计划。
参与、从事（用表示投入其中的搭配）|engage in|Local residents [engage in] environmental protection.|engage in 后接活动。|当地居民参与环境保护。
`);
  words("policy", "6", `
一系列举措|a series of initiatives|The city launched [a series of initiatives] to support small businesses.|initiative 强调主动推出的新举措。|这座城市推出了一系列举措来支持小企业。
城市和乡村|cities and the countryside / cities and countryside|The policy benefits both [cities and the countryside].|表示乡村整体时常用 the countryside。|这项政策使城市和乡村都受益。
`);
  words("time", "8", `
目前（单个副词）|currently|Many students [currently] study online.|currently 可放在实义动词之前。|目前，许多学生在线学习。
目前（介词短语）|at present|The library is closed [at present].|at present 相当于 currently。|目前图书馆闭馆。
`);
  structure("3", "在这座城市的学校为学生提供午餐。", "Schools [in this city] provide lunch for students.", "in 表示学校所在的地点，介词短语紧跟 schools。");
  structure("3", "这个问题的答案很简单。", "The answer [to this question] is simple.", "answer 和 question 之间用介词 to。");
  structure("3", "来自乡村的学生参加了这个项目。", "Students [from the countryside] took part in the project.", "from 引出来源，介词短语修饰 students。");
  structure("4", "随着经济增长，当地企业正在创造更多就业机会。（用从句表示“随着”）", "[As the economy grows], local businesses are creating more jobs.", "as 后面接主语和谓语。");
  structure("4", "这座城市为环境保护预留了资金。", "The city set aside funds [for environmental protection].", "for 后接名词短语，说明用途。");
  structure("4", "通过国际合作，各国分享研究成果。", "Countries share research findings [through international cooperation].", "through 后接名词短语，表示途径。");
  structure("4", "像杭州这样的城市推广共享单车。（用一个介词举例）", "Cities [like Hangzhou] promote bike sharing.", "like 后接名词，用于举例。");
  structure("4", "这项计划以当地的研究结果为依据。", "The plan [is based on] local research findings.", "be based on 表示以……为依据。");
  structure("4", "由于雨下得很大，活动被推迟了。（用原因从句）", "The event was postponed [because it rained heavily].", "because 后面接完整句子，due to 后面接名词。");

  // The source uses short noun phrases to illustrate modifiers. Practise each in a full sentence too.
  const contexts = {
    "a cute girl": ["一个可爱的女孩打开了门。", "A cute girl opened the door."],
    "the author of this book": ["这本书的作者住在北京。", "The author of this book lives in Beijing."],
    "funding for scientific research": ["这所大学需要科研资金。", "The university needs funding for scientific research."],
    "people with relevant experience": ["我们正在寻找有相关经验的人。", "We are looking for people with relevant experience."],
    "traditional festivals that hold an important place": ["我们研究在当地生活中占据重要地位的传统节日。（用定语从句）", "We study traditional festivals that hold an important place in local life."],
    "traditional festivals holding an important place": ["展览介绍了在当地生活中占据重要地位的传统节日。（用分词短语）", "The exhibition presents traditional festivals holding an important place in local life."],
    "the policies introduced last year": ["去年出台的政策支持民营企业。", "The policies introduced last year support private enterprises."],
    "a plan to support private enterprises": ["政府公布了一项支持民营企业的计划。", "The government announced a plan to support private enterprises."]
  };
  for (const card of cards) {
    if (contexts[card.en]) [card.sentenceZh, card.sentenceEn] = contexts[card.en];
  }

  const groupDefinitions = [
    ["actions","重视与高度重视",[1,89,90,2],"pay attention to 强调把注意力放在哪里，attach importance to 强调认为某事重要。表达“高度”时，great 放在 attention 或 importance 前。"],
    ["actions","改善、增强与推进",[3,91,92,8],"改善空气质量用 improve air quality，增强竞争力用 enhance competitiveness，推进研究用 advance research，促进合作用 promote cooperation。"],
    ["actions","不断改善",[4,93,94],"continuously 强调持续的过程，constantly 常强调反复发生，consistently 强调长期保持一致。三个副词都可以修饰 improve。"],
    ["actions","减少与降低",[5,95],"reduce 常带宾语，如 reduce costs。decrease 可以带宾语，也可以由数值作主语，如 costs decrease。"],
    ["actions","发展与大力发展",[6,7],"develop 可表示发展产业或研发产品。加 vigorously 可以表达“大力”。"],
    ["actions","制定、出台与实施",[11,9,10,12,96],"制定计划用 formulate a plan，出台政策用 introduce a policy，采取措施用 take measures。实施计划可用 implement the plan 或 carry out the plan。"],
    ["actions","参与活动与合作",[13,97],"participate in 表示参加某项活动，engage in 也可表示持续从事某项工作。两个表达后面都接 in。"],
    ["actions","提倡某种做法",[14],"advocate 后可直接接名词或动名词，如 advocate reading。"],
    ["actions","作用、影响、地位与贡献",[15,16,17,18],"发挥作用和占据地位常接 in，产生影响接 on，作出贡献接 to。先分清中文要说的关系，再选介词。"],
    ["actions","加深认识",[19],"用 gain 表达“获得”，用 of 引出认识的对象。"],
    ["actions","提供经验、保障与支撑",[20,21,22],"三个搭配都用 provide … for。经验用 experience，保障用 guarantees，支撑用 support。"],
    ["policy","政策、措施与举措",[25,24,98,29],"政策是 policies，具体措施是 measures，主动发起的举措可用 initiatives。policy guidance 表示政策对行动的引导。"],
    ["policy","城市与乡村",[26,99],"urban and rural areas 用两个形容词修饰 areas，cities and the countryside 直接并列两个地点。"],
    ["policy","国家治理与发展",[23,30,27,31],"the Chinese government 指主体，social security system 指制度，modernization process 指进程，the Chinese Dream 指目标。"],
    ["policy","国际合作",[28],"international cooperation 通常作不可数名词。"],
    ["economy","进口量、出口量与总量",[33,34,35],"三个表达都用 volume。import 和 export 区分进出方向，total 表示合计。"],
    ["economy","生产、产量与质量",[32,38,39],"annual production 指年产量，agricultural production 指农业生产，yield and quality 则把农作物的产量和质量并列。"],
    ["economy","资金与研发投入",[36,37],"两个表达都用 investment，financial 强调资金，research and development 限定投入用途。"],
    ["economy","经济发展的范围、速度与质量",[41,42,43],"domestic 说明范围，rapid 描述发展速度，high-quality 描述发展质量。"],
    ["economy","民营企业与国有企业",[44,45],"private 和 state-owned 都修饰 enterprise，分别表示民营和国有。"],
    ["economy","产品竞争力",[40],"competitiveness 表示竞争力，of products 说明是谁的竞争力。"],
    ["structure","句子主干、并列与同位语",[46,48,47],"先找主语和谓语。主语有两个并列动作时可用 and，给人或地点补充身份时，可插入同位语。"],
    ["structure","名词的修饰语",[49,50,51,52,102,103,104],"单个形容词通常放在名词前。介词短语放在名词后，分别用 of 表所属、for 表用途、with 表具有、in 表地点、to 表对应、from 表来源。"],
    ["structure","定语从句与非谓语定语",[53,54,55,56],"that hold 和 holding 都可描述节日主动占据地位，introduced 描述政策被出台，to support 表示计划的目的。"],
    ["structure","随着……",[57,105],"with 后接名词短语，如 with the development of the economy，as 后接完整从句，如 as the economy grows。"],
    ["structure","在……中",[58],"in 后接表示地点或范围的名词。"],
    ["structure","为了……",[59,106],"in order to 后接动词原形，for 后接表示用途或目的的名词短语。"],
    ["structure","通过……",[60,107],"by improving public transport 用动名词说明做法，through international cooperation 用名词短语说明途径。"],
    ["structure","比如与举例",[61,108],"such as 和 like 都能在名词后引出例子，including 强调所列项目包含在前面的范围里。"],
    ["structure","此外",[62],"in addition 可以在句首引出补充信息。"],
    ["structure","根据与依据",[63,109],"according to the report 引出消息来源，be based on research findings 表示以研究结果为依据。"],
    ["structure","由于与因为",[64,110],"due to 后接名词短语，because 后接包含主语和谓语的从句。"],
    ["structure","作为……",[65],"as 后接身份名词，如 as a teacher。"],
    ["long","综合翻译",[66,67,68],"三句分别练习并列动作、分词表示结果，以及目的状语加并列举例。"],
    ["time","如今与目前",[72,100,101,88],"nowadays 常用于概括当今趋势，currently 和 at present 指目前的情况。句子强调“已经”产生的结果时，仍可用现在完成时。"],
    ["time","已经与近年来",[69,73],"have 或 has 加过去分词可表示动作对现在的影响。in recent years 可以引出延续到现在的一段时间。"],
    ["time","长期以来与自……以来",[74,75,76,77,78],"for 后接持续时长，since 后接起点或从句。关注主语单复数，以及动作是否需要被动语态。"],
    ["time","正在与一直在做",[70,85,86],"be doing 侧重现在正在进行，have 或 has been doing 还说明动作从过去持续到了现在。"],
    ["time","过去与古代",[80,87,81,82,83],"in the past、ago 和 in ancient times 都可以定位已经结束的过去。写“被运输”时，要保留过去时和被动语态。"],
    ["time","截至过去某时",[79],"by the end of last year 给出过去的参照点，此前已完成的动作用 had 加过去分词。"],
    ["time","未来与不久的将来",[71,84],"in the future 泛指将来，in the near future 把时间限定在不久以后。两条例句都用 will 加动词原形。"]
  ];
  const byId = new Map(cards.map(card => [card.id, card]));
  const groups = groupDefinitions.map(([topic, title, numbers, note]) => {
    const id = topic + "-" + numbers[0];
    const members = numbers.map(number => byId.get(topic + "-" + number));
    for (const card of members) card.group = id;
    return {id, topic, title, note, members};
  });
  window.translationReview = {topics, groups, cards:groups.flatMap(group => group.members)};
})();
