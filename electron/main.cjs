const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');

const DEFAULT_BASE_URL = process.env.MIMO_BASE_URL || 'https://token-plan-cn.xiaomimimo.com/v1';
const DEFAULT_MODEL = process.env.MIMO_MODEL || 'mimo-v2.5-pro';
const AUDIO_MODEL = process.env.MIMO_AUDIO_MODEL || 'mimo-v2.5';
const API_KEY_FILE = 'mimo-api-key.txt';

let win;
let SQL;
let db;
let dbPath;
let uploadDir;
let configDir;

const defaultRoles = [
  {
    id: 'frontend',
    name: '前端工程师',
    rounds: [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: '项目匹配度、前端栈、业务结果' },
      { id: 'assessment', name: '在线测评', type: 'screen', focus: '性格测评、逻辑题、岗位匹配' },
      { id: 'oa', name: '在线笔试 / OA', type: 'screen', focus: 'JS 基础、算法题、页面实现' },
      { id: 'coding', name: '技术一面', type: 'interview', focus: 'JS、框架原理、手写题、项目追问' },
      { id: 'system', name: '技术二面', type: 'interview', focus: '工程化、性能优化、前端架构' },
      { id: 'leader', name: '主管 / 交叉面', type: 'interview', focus: '业务理解、协作、复杂问题推进' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '动机、稳定性、薪资和入职节奏' }
    ]
  },
  {
    id: 'backend',
    name: '后端工程师',
    rounds: [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: '语言栈、项目复杂度、实习经历' },
      { id: 'assessment', name: '在线测评', type: 'screen', focus: '逻辑、性格、岗位匹配' },
      { id: 'oa', name: '在线笔试 / 机试', type: 'screen', focus: '算法、SQL、语言基础' },
      { id: 'coding', name: '技术一面', type: 'interview', focus: '语言基础、数据库、算法题' },
      { id: 'design', name: '系统设计', type: 'interview', focus: '高并发、缓存、消息队列、稳定性' },
      { id: 'leader', name: '主管 / 交叉面', type: 'interview', focus: '项目深度、排障、团队协作' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '团队匹配、城市、薪资' }
    ]
  },
  {
    id: 'algorithm',
    name: '算法工程师',
    rounds: [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: '论文、竞赛、项目落地和数学基础' },
      { id: 'oa', name: '在线笔试 / 算法题', type: 'screen', focus: '代码题、概率统计、机器学习基础' },
      { id: 'algo', name: '算法一面', type: 'interview', focus: '机器学习基础、代码题、项目建模' },
      { id: 'deep', name: '算法二面', type: 'interview', focus: '模型优化、实验设计、业务指标' },
      { id: 'business', name: '业务 / 交叉面', type: 'interview', focus: '指标拆解、落地收益、实验复盘' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '方向意愿、稳定性、沟通' }
    ]
  },
  {
    id: 'product',
    name: '产品经理',
    rounds: [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: '产品经历、行业理解、表达结构' },
      { id: 'assessment', name: '在线测评', type: 'screen', focus: '逻辑、性格、商业判断' },
      { id: 'case', name: '笔试 / Case', type: 'screen', focus: '需求拆解、竞品分析、产品方案' },
      { id: 'group', name: '群面 / 业务初面', type: 'interview', focus: '讨论推进、结构表达、用户视角' },
      { id: 'business', name: '业务面', type: 'interview', focus: '需求拆解、竞品分析、数据指标' },
      { id: 'leader', name: '负责人面', type: 'interview', focus: '推动力、取舍判断、跨团队协作' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '动机、地点、薪资' }
    ]
  }
];

function role(name, rounds) {
  const id = slug(name);
  return { id, name, rounds };
}

function slug(text) {
  const known = {
    前端工程师: 'frontend',
    后端工程师: 'backend',
    算法工程师: 'algorithm',
    产品经理: 'product',
    推荐算法: 'recommendation-algorithm',
    客户端工程师: 'client-engineer',
    数据分析: 'data-analysis',
    数据挖掘: 'data-mining',
    嵌入式工程师: 'embedded',
    'Android 工程师': 'android',
    软件开发: 'software-development',
    测试工程师: 'qa-engineer',
    解决方案工程师: 'solutions-engineer',
    增长产品: 'growth-product',
    运营: 'operations',
    'Java 工程师': 'java-engineer',
    测试开发: 'sdet',
    游戏客户端: 'game-client',
    服务端开发: 'server-development',
    游戏策划: 'game-planning',
    视觉设计: 'visual-design',
    内容运营: 'content-operations',
    数据科学: 'data-science'
  };
  if (known[text]) return known[text];
  const ascii = String(text).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (ascii) return ascii;
  return `custom-${Buffer.from(String(text)).toString('hex').slice(0, 16)}`;
}

const companies = [
  {
    id: 'bytedance',
    name: '字节跳动',
    industry: '内容平台 / AI / 商业化',
    city: '北京 / 上海 / 深圳 / 杭州',
    difficulty: 5,
    summary: '节奏快，强调业务理解、编码能力和开放问题拆解。',
    roles: [
      defaultRoles[0],
      defaultRoles[1],
      role('推荐算法', [
        { id: 'resume', name: '简历筛选', type: 'screen', focus: '推荐项目、数据规模、论文或竞赛' },
        { id: 'algo', name: '算法面', type: 'interview', focus: '召回/排序、特征工程、A/B 实验' },
        { id: 'business', name: '业务面', type: 'interview', focus: '指标拆解、内容生态、增长思路' },
        { id: 'hr', name: 'HR 面', type: 'hr', focus: '强度接受度、团队匹配、薪资' }
      ]),
      defaultRoles[3]
    ]
  },
  {
    id: 'tencent',
    name: '腾讯',
    industry: '社交 / 游戏 / 云',
    city: '深圳 / 上海 / 北京 / 成都',
    difficulty: 4,
    summary: '重视基础、项目沉淀和团队匹配，流程相对稳。',
    roles: [defaultRoles[0], defaultRoles[1], role('客户端工程师', [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: '客户端项目、性能优化、平台经验' },
      { id: 'tech', name: '专业面', type: 'interview', focus: '网络、线程、内存、崩溃排查' },
      { id: 'leader', name: '复面', type: 'interview', focus: '项目复杂度、协作、业务理解' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '团队匹配、城市和薪资' }
    ]), defaultRoles[3]]
  },
  {
    id: 'alibaba',
    name: '阿里巴巴',
    industry: '电商 / 云 / 本地生活',
    city: '杭州 / 北京 / 上海 / 广州',
    difficulty: 5,
    summary: '看重技术深度、业务 ownership 和复杂问题推进。',
    roles: [defaultRoles[1], defaultRoles[2], defaultRoles[3], role('数据分析', [
      { id: 'resume', name: '简历评估', type: 'screen', focus: 'SQL、指标体系、业务分析案例' },
      { id: 'case', name: '案例面', type: 'interview', focus: '漏斗分析、归因、实验设计' },
      { id: 'cross', name: '交叉面', type: 'interview', focus: '业务洞察、沟通推动、数据可信度' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '成长意愿、文化匹配、薪资' }
    ])]
  },
  {
    id: 'baidu',
    name: '百度',
    industry: '搜索 / AI / 自动驾驶',
    city: '北京 / 上海 / 深圳',
    difficulty: 4,
    summary: '技术导向强，算法与工程岗位都重视基础功。',
    roles: [defaultRoles[2], defaultRoles[1], defaultRoles[0], role('数据挖掘', defaultRoles[2].rounds)]
  },
  {
    id: 'meituan',
    name: '美团',
    industry: '本地生活 / 到店到家 / 平台',
    city: '北京 / 上海 / 成都 / 深圳',
    difficulty: 4,
    summary: '强调业务场景、数据意识和扎实的工程能力。',
    roles: [defaultRoles[1], role('数据分析', [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: 'SQL、业务指标、分析报告' },
      { id: 'case', name: '业务分析面', type: 'interview', focus: '外卖/到店场景、指标拆解、实验' },
      { id: 'leader', name: '负责人面', type: 'interview', focus: '结论推动、跨团队协作、取舍' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '稳定性、地点、薪酬' }
    ]), defaultRoles[3], defaultRoles[2]]
  },
  {
    id: 'xiaomi',
    name: '小米',
    industry: '手机 / IoT / 汽车',
    city: '北京 / 武汉 / 南京 / 上海',
    difficulty: 4,
    summary: '硬件与软件结合明显，项目真实性和动手能力很重要。',
    roles: [role('嵌入式工程师', [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: 'C/C++、硬件接口、项目真实性' },
      { id: 'tech1', name: '专业一面', type: 'interview', focus: '指针、RTOS、I2C/SPI、调试经验' },
      { id: 'tech2', name: '专业二面', type: 'interview', focus: '场景题、故障定位、跨端协作' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '职业规划、薪资、入职时间' }
    ]), role('Android 工程师', [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: 'Android 项目、性能和稳定性' },
      { id: 'tech1', name: '技术一面', type: 'interview', focus: '四大组件、线程、内存泄漏、源码' },
      { id: 'tech2', name: '技术二面', type: 'interview', focus: '启动优化、架构、业务场景' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '地点、薪资、团队意愿' }
    ]), defaultRoles[3]]
  },
  {
    id: 'huawei',
    name: '华为',
    industry: '通信 / 云 / 终端 / 汽车',
    city: '深圳 / 东莞 / 上海 / 西安 / 南京',
    difficulty: 5,
    summary: '流程规范，关注专业基础、抗压能力和长期发展。',
    roles: [role('软件开发', defaultRoles[1].rounds), role('测试工程师', [
      { id: 'test', name: '机试 / 测评', type: 'screen', focus: '编码能力、性格测评、综合测评' },
      { id: 'tech', name: '测试技术面', type: 'interview', focus: '测试设计、自动化、缺陷定位' },
      { id: 'manager', name: '主管面', type: 'interview', focus: '质量意识、抗压、协作' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '部门意向、地点、薪资' }
    ]), role('解决方案工程师', defaultRoles[3].rounds)]
  },
  {
    id: 'pinduoduo',
    name: '拼多多',
    industry: '电商 / 农业 / 跨境',
    city: '上海 / 广州 / 杭州',
    difficulty: 5,
    summary: '面试强度高，偏结果导向和高压场景表达。',
    roles: [defaultRoles[1], defaultRoles[2], role('增长产品', defaultRoles[3].rounds), role('运营', defaultRoles[3].rounds)]
  },
  {
    id: 'jd',
    name: '京东',
    industry: '电商 / 物流 / 科技',
    city: '北京 / 上海 / 成都 / 深圳',
    difficulty: 3,
    summary: '重视业务稳定性、工程实践和供应链场景理解。',
    roles: [role('Java 工程师', defaultRoles[1].rounds), defaultRoles[3], role('数据分析', defaultRoles[3].rounds), role('测试开发', defaultRoles[1].rounds)]
  },
  {
    id: 'netease',
    name: '网易',
    industry: '游戏 / 音乐 / 教育 / 传媒',
    city: '杭州 / 广州 / 上海 / 北京',
    difficulty: 4,
    summary: '岗位差异大，游戏岗位更关注作品、热爱和专业表达。',
    roles: [role('游戏客户端', defaultRoles[1].rounds), role('服务端开发', defaultRoles[1].rounds), role('游戏策划', defaultRoles[3].rounds), role('视觉设计', [
      { id: 'portfolio', name: '作品集筛选', type: 'screen', focus: '作品完整度、风格匹配、项目说明' },
      { id: 'design', name: '专业面', type: 'interview', focus: '设计思路、协作、视觉规范' },
      { id: 'leader', name: '负责人面', type: 'interview', focus: '审美判断、业务理解、迭代能力' },
      { id: 'hr', name: 'HR 面', type: 'hr', focus: '动机、薪资、团队匹配' }
    ])]
  },
  {
    id: 'kuaishou',
    name: '快手',
    industry: '短视频 / 直播 / 电商',
    city: '北京 / 杭州 / 深圳',
    difficulty: 4,
    summary: '业务变化快，推荐/增长/商业化岗位关注数据和实验意识。',
    roles: [role('推荐算法', defaultRoles[2].rounds), defaultRoles[1], defaultRoles[3], role('内容运营', defaultRoles[3].rounds)]
  },
  {
    id: 'shopee',
    name: 'Shopee',
    industry: '跨境电商 / 金融科技',
    city: '深圳 / 上海 / 新加坡',
    difficulty: 4,
    summary: '英文环境信号较重要，关注跨文化协作和工程质量。',
    roles: [defaultRoles[1], role('数据科学', defaultRoles[2].rounds), defaultRoles[3], role('运营', defaultRoles[3].rounds)]
  },
  {
    id: 'amazon',
    name: 'Amazon',
    industry: '电商 / 云计算',
    city: '北京 / 上海 / 深圳 / 全球',
    difficulty: 5,
    summary: '行为面和领导力原则很关键，技术岗重视编码与系统设计。',
    roles: [role('SDE', [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: '英文简历、岗位关键词、项目影响力' },
      { id: 'oa', name: 'OA 在线笔试', type: 'screen', focus: '两道编码题、调试、复杂度表达' },
      { id: 'phone', name: 'Phone Screen', type: 'interview', focus: '编码题、项目、LP 行为题' },
      { id: 'loop-coding', name: 'Loop 编码', type: 'interview', focus: '多轮算法、边界条件、沟通思路' },
      { id: 'loop-design', name: 'Loop 系统设计', type: 'interview', focus: '可扩展性、数据建模、故障兜底' },
      { id: 'bar', name: 'Bar Raiser', type: 'hr', focus: '领导力原则、长期潜力、文化匹配' }
    ]), role('Data Engineer', defaultRoles[1].rounds), defaultRoles[3], role('Solutions Architect', defaultRoles[3].rounds)]
  },
  {
    id: 'google',
    name: 'Google',
    industry: '搜索 / AI / 云 / 生态',
    city: '北京 / 上海 / 全球',
    difficulty: 5,
    summary: '高标准算法和系统设计，沟通清晰度同样重要。',
    roles: [role('Software Engineer', [
      { id: 'resume', name: '简历筛选', type: 'screen', focus: '项目影响力、英文简历、岗位匹配' },
      { id: 'phone', name: '技术电面', type: 'interview', focus: '算法、编码、复杂度分析' },
      { id: 'onsite', name: 'Virtual Onsite', type: 'interview', focus: '多轮算法、系统设计、行为题' },
      { id: 'team', name: 'Team Match', type: 'hr', focus: '团队匹配、项目方向、沟通协作' }
    ]), role('Research Scientist', defaultRoles[2].rounds), role('PM', defaultRoles[3].rounds), role('UX Designer', defaultRoles[3].rounds)]
  }
];

const sampleExperiences = [
  ['bytedance', 'frontend', 'coding', '前端一面：手写题之后开始深挖项目性能', '前端工程师', '先让介绍一个最熟项目，然后问首屏耗时怎么量化、图片懒加载边界、接口失败兜底。手写题是 Promise 并发控制和数组转树。感受是回答要带数据，不要只说“做了优化”。'],
  ['bytedance', 'algorithm', 'algo', '推荐算法面：召回排序全链路被问到实验指标', '推荐算法', '重点是推荐系统全链路，面试官追问负采样、特征穿越、AUC 和线上指标不一致怎么办。最后一道代码题是 TopK 高频词。'],
  ['xiaomi', 'embedded', 'tech1', '小米嵌入式：从串口调试聊到 RTOS', '嵌入式工程师', '问了 C 指针、volatile、I2C/SPI 区别、任务调度和一次真实排障。建议把项目里的日志、示波器截图、定位链路准备清楚。'],
  ['amazon', 'sde', 'loop-design', 'Amazon Loop：LP 行为题一定要 STAR', 'SDE', '每轮都有 Leadership Principles。技术题之外会追问冲突、失败、数据影响和复盘。准备故事时要能说清背景、动作、指标和反思。'],
  ['meituan', 'data-analysis', 'case', '美团数据分析：指标拆解比 SQL 更拉开差距', '数据分析', 'SQL 不算难，难点在“订单下降怎么排查”。我按用户、商家、供给、补贴、天气拆，面试官继续问实验怎么设计和异常指标如何归因。'],
  ['tencent', 'client-engineer', 'tech', '腾讯客户端：崩溃排查链路被问得很细', '客户端工程师', '从一次线上崩溃开始问，涉及日志埋点、符号化、内存泄漏、线程切换。项目经历最好准备问题发生前后对比。'],
  ['alibaba', 'backend', 'design', '阿里后端二面：秒杀系统从库存扣减问到降级', '后端工程师', '系统设计题是秒杀，追问缓存一致性、MQ 重试、幂等、防刷、热点 key。面试官很看重取舍和风险边界。'],
  ['netease', 'game-planning', 'case', '网易游戏策划：玩法拆解要能落到数值和留存', '游戏策划', '让我拆一个常玩的活动，问目标用户、核心循环、付费点和次日留存。作品集不是越花越好，最好能讲清设计目的。'],
  ['bytedance', 'frontend', 'oa', '平台提炼：字节前端 OA 先稳住基础题', '前端工程师', '高频信号是 JS 基础、异步、数组处理和简单算法。经验帖里普遍提到先把输入输出和边界跑通，再补复杂度说明，别一上来写炫技封装。'],
  ['bytedance', 'product', 'group', '平台提炼：字节产品群面看推进节奏', '产品经理', '讨论题常围绕内容、增长或商业化场景。有效打法是先定义目标和用户，再拉指标树，发言不要抢，但要能把发散讨论收回到方案取舍。'],
  ['tencent', 'backend', 'oa', '平台提炼：腾讯后端笔试 SQL 和算法都要刷', '后端工程师', '热门帖子里后端笔试常见链表、堆、SQL 聚合和事务隔离。面试阶段会追项目稳定性，最好准备一次完整的线上问题定位。'],
  ['alibaba', 'product', 'business', '平台提炼：阿里产品业务面很看 owner 感', '产品经理', '提炼多篇分享后，核心是业务目标、资源约束和推动路径。讲项目别只讲方案，要交代你如何拿到共识、验证数据、处理反对意见。'],
  ['baidu', 'algorithm', 'oa', '平台提炼：百度算法在线笔试偏基础但时间紧', '算法工程师', '常见组合是编程题加机器学习基础。复习重点放在树、动态规划、排序召回指标、过拟合处理，答题时把假设和复杂度写清。'],
  ['huawei', 'software-development', 'assessment', '平台提炼：华为综合测评别当走流程', '软件开发', '不少分享提到测评会影响后续节奏。技术准备之外，性格和价值观题要保持一致；机试更看稳定 AC 和代码风格。'],
  ['pinduoduo', 'backend', 'leader', '平台提炼：拼多多复面追问强度高', '后端工程师', '提炼后的共性是追项目到底：为什么这么设计、异常怎么兜底、结果怎么量化。回答要短、准、有数据，遇到压力追问先澄清再拆。'],
  ['google', 'software-engineer', 'phone', '平台提炼：Google 电面要边写边说', 'Software Engineer', '算法题不是只看答案，面试官会听思路、边界和复杂度。建议练习英文解释模板：先暴力、再优化、最后测试样例。'],
  ['bytedance', 'backend', 'design', '平台提炼：字节后端系统设计追到业务指标', '后端工程师', '多篇分享共同点是先算法再项目，二面会从缓存、消息队列、限流降级追到业务收益。不要只背八股，要能解释为什么这样设计、数据怎么变好。'],
  ['bytedance', 'recommendation-algorithm', 'business', '平台提炼：字节推荐算法业务面重实验闭环', '推荐算法', '常见追问是召回排序链路、特征穿越、A/B 指标和线上离线不一致。回答要把模型收益落到留存、时长、转化等业务指标。'],
  ['tencent', 'frontend', 'system', '平台提炼：腾讯前端二面偏工程化和稳定性', '前端工程师', '公开面经里高频出现组件设计、首屏优化、错误监控和跨端适配。项目复盘最好准备“问题-方案-指标-沉淀”，比单纯背 Vue/React 更有效。'],
  ['tencent', 'product', 'case', '平台提炼：腾讯产品 Case 要讲清用户和场景', '产品经理', '产品面常让拆社交、内容或工具型场景，重点看用户分层、指标定义和优先级判断。方案可以小，但逻辑链条要完整。'],
  ['alibaba', 'data-analysis', 'case', '平台提炼：阿里数据分析案例面看指标体系', '数据分析', '经验帖里常见漏斗、归因、AB 实验和 SQL。面试官会追问指标口径、异常排查顺序、结论如何推动业务，不要只给图表结论。'],
  ['alibaba', 'algorithm', 'deep', '平台提炼：阿里算法二面会问落地和取舍', '算法工程师', '除了模型基础，还会问特征选择、样本偏差、线上延迟和业务目标冲突。准备项目时要能说明为什么不用更复杂模型。'],
  ['baidu', 'data-mining', 'algo', '平台提炼：百度数据挖掘一面基础覆盖很杂', '数据挖掘', '公开分享里机器学习、统计、SQL、Python 和项目建模都可能被问到。建议把一个挖掘项目讲成数据来源、特征、模型、评估、上线五段。'],
  ['baidu', 'frontend', 'oa', '平台提炼：百度前端笔试和牛客真题风格接近', '前端工程师', '笔试偏基础和常规算法，一面会问 JS、浏览器、网络和项目。复习时把事件循环、缓存、跨域和手写题放在一起练。'],
  ['meituan', 'backend', 'design', '平台提炼：美团后端面试很爱业务场景题', '后端工程师', '本地生活场景会引出订单、库存、配送、优惠券等设计题。回答时先拆实体和状态流，再讲一致性、补偿、监控和降级。'],
  ['meituan', 'data-analysis', 'case', '平台提炼：美团数分 SQL 后面一定接业务解释', '数据分析', '多篇面经提到留存、转化、订单下滑和窗口函数。SQL 只是入口，关键是解释指标变化来源以及下一步验证动作。'],
  ['xiaomi', 'android', 'tech2', '平台提炼：小米 Android 二面追性能优化细节', 'Android 工程师', '常问启动优化、内存泄漏、线程、网络和架构分层。项目里如果做过性能治理，最好带监控口径、优化前后数据和失败尝试。'],
  ['xiaomi', 'product', 'business', '平台提炼：小米产品面偏硬件生态和用户场景', '产品经理', '产品问题常围绕 IoT、手机、车机联动和用户体验。回答要兼顾硬件限制、软件体验、生态协同和成本取舍。'],
  ['huawei', 'software-development', 'oa', '平台提炼：华为软件开发机试先保证通过率', '软件开发', '公开面经里流程常见机试、性格测评、技术面、主管面。机试不要卡复杂写法，稳定 AC、边界清晰、代码可读更重要。'],
  ['huawei', 'qa-engineer', 'manager', '平台提炼：华为测试主管面更看质量意识', '测试工程师', '技术面问测试设计、自动化和缺陷定位，主管面会看沟通、抗压和质量 owner 感。准备一个线上缺陷闭环案例很有用。'],
  ['pinduoduo', 'algorithm', 'algo', '平台提炼：拼多多算法一面节奏快问题密', '算法工程师', '常见体验是代码题、机器学习基础和项目连环追问。回答尽量短句直给，先讲结论，再补假设和实验数据。'],
  ['pinduoduo', 'operations', 'business', '平台提炼：拼多多运营面试重结果和执行', '运营', '运营岗位常问增长动作、活动复盘、用户分层和资源协调。面试官更在意你怎么快速试错、怎么判断动作有效。'],
  ['jd', 'java-engineer', 'coding', '平台提炼：京东 Java 一面基础覆盖很完整', 'Java 工程师', '常见问题集中在集合、JVM、线程池、MySQL 索引、Redis 和项目接口设计。供应链或交易项目要讲清稳定性和异常处理。'],
  ['jd', 'sdet', 'oa', '平台提炼：京东测开笔试兼顾代码和测试思维', '测试开发', '除了算法题，还会问接口测试、自动化框架、用例设计和缺陷定位。准备时把一个接口从需求到自动化落地讲顺。'],
  ['netease', 'game-client', 'coding', '平台提炼：网易游戏客户端看作品和底层基础', '游戏客户端', '面经里常问渲染、资源管理、网络同步、C++/Lua 基础和游戏项目。作品展示要说明你负责的模块和性能取舍。'],
  ['netease', 'visual-design', 'portfolio', '平台提炼：网易视觉设计作品集要讲业务目标', '视觉设计', '作品集筛选看完整度和风格匹配，专业面会追设计决策、迭代理由和协作方式。不要只展示图，要讲问题和结果。'],
  ['kuaishou', 'recommendation-algorithm', 'business', '平台提炼：快手推荐算法面看内容生态理解', '推荐算法', '高频追问是召回排序、冷启动、去重、多目标优化和实验。短视频业务里要能解释用户体验和商业目标的平衡。'],
  ['kuaishou', 'content-operations', 'case', '平台提炼：快手内容运营重案例拆解', '内容运营', '常让拆热点、创作者运营或内容治理。好的回答会给出目标人群、核心指标、执行节奏、风险控制和复盘方式。'],
  ['shopee', 'backend', 'coding', '平台提炼：Shopee 后端常有英文沟通和算法题', '后端工程师', '面试会关注代码质量、数据库、分布式基础和英文表达。准备一个英文项目介绍模板，能显著降低现场压力。'],
  ['shopee', 'data-science', 'deep', '平台提炼：Shopee 数据科学重实验和业务解释', '数据科学', '常见问题包括特征工程、模型评估、SQL、实验设计和跨文化沟通。不要只说模型指标，要说明业务动作怎么变。'],
  ['amazon', 'sde', 'oa', '平台提炼：Amazon OA 后还要准备 LP 故事', 'SDE', '公开流程通常包含 OA、Phone Screen 和 Loop。OA 刷题只是第一步，后续每轮都可能嵌入 Leadership Principles，故事库要提前准备。'],
  ['amazon', 'data-engineer', 'design', '平台提炼：Amazon Data Engineer 很看数据建模', 'Data Engineer', '常见考点是 SQL、ETL、数据质量、分区、调度和业务指标。系统设计要讲清数据延迟、容错、血缘和监控。'],
  ['google', 'research-scientist', 'deep', '平台提炼：Google Research Scientist 面试重研究深度', 'Research Scientist', '公开经验里会看论文贡献、实验设计、数学基础和代码能力。讲研究时要突出问题定义、创新点、负结果和可复现性。'],
  ['google', 'ux-designer', 'case', '平台提炼：Google UX 更看方法论和权衡', 'UX Designer', '作品集面会追用户研究、约束、设计取舍和影响指标。准备时把每个作品压缩成背景、洞察、方案、验证、反思五段。']
];

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'assets', 'app-icon.png');
  win = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1080,
    minHeight: 720,
    title: '面面俱到',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#f6f3ee',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) win.loadURL(devUrl);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

async function initDb() {
  configDir = app.getPath('userData');
  uploadDir = path.join(configDir, 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  dbPath = path.join(configDir, 'mianmianjudao.sqlite');
  const wasmPath = app.isPackaged
    ? path.join(process.resourcesPath, 'sql-wasm.wasm')
    : path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  SQL = await initSqlJs({ locateFile: () => wasmPath });
  db = fs.existsSync(dbPath) ? new SQL.Database(fs.readFileSync(dbPath)) : new SQL.Database();
  migrate();
  seed();
}

function persist() {
  fs.writeFileSync(dbPath, Buffer.from(db.export()));
}

function migrate() {
  db.run(`
    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      industry TEXT,
      city TEXT,
      difficulty INTEGER,
      hotRoles TEXT,
      summary TEXT,
      rounds TEXT,
      roles TEXT
    );
    CREATE TABLE IF NOT EXISTS experiences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      companyId TEXT NOT NULL,
      roleId TEXT,
      roundId TEXT NOT NULL,
      title TEXT NOT NULL,
      role TEXT,
      content TEXT,
      filePath TEXT,
      fileType TEXT,
      favorite INTEGER DEFAULT 0,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS active_processes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      companyId TEXT NOT NULL,
      roleId TEXT NOT NULL,
      roundId TEXT,
      status TEXT DEFAULT 'active',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(companyId, roleId)
    );
    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT,
      avatarPath TEXT,
      targetRole TEXT,
      targetCity TEXT,
      status TEXT,
      bg TEXT,
      skills TEXT,
      targetCompanies TEXT,
      resumePath TEXT,
      offerCount INTEGER DEFAULT 0,
      offerProofPath TEXT,
      updatedAt TEXT
    );
    CREATE TABLE IF NOT EXISTS interview_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      companyId TEXT,
      companyName TEXT,
      roleId TEXT,
      roleName TEXT,
      transcript TEXT,
      summary TEXT,
      passRate INTEGER DEFAULT 0,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT NOT NULL,
      role TEXT,
      city TEXT,
      baseSalary TEXT,
      bonus TEXT,
      stock TEXT,
      signingBonus TEXT,
      totalPackage TEXT,
      benefits TEXT,
      workHours TEXT,
      remotePolicy TEXT,
      growth TEXT,
      stability TEXT,
      team TEXT,
      commute TEXT,
      deadline TEXT,
      notes TEXT,
      aiAnalysis TEXT,
      matchScore INTEGER DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
  `);
  ensureColumn('companies', 'roles', 'TEXT');
  ensureColumn('experiences', 'roleId', 'TEXT');
  ensureColumn('active_processes', 'status', "TEXT DEFAULT 'active'");
  ensureColumn('profile', 'avatarPath', 'TEXT');
  ensureColumn('profile', 'offerCount', 'INTEGER DEFAULT 0');
  ensureColumn('profile', 'offerProofPath', 'TEXT');
  ensureColumn('interview_sessions', 'passRate', 'INTEGER DEFAULT 0');
  ensureColumn('offers', 'aiAnalysis', 'TEXT');
  ensureColumn('offers', 'matchScore', 'INTEGER DEFAULT 0');
  persist();
}

function ensureColumn(table, column, ddl) {
  const cols = rows(`PRAGMA table_info(${table})`).map((item) => item.name);
  if (!cols.includes(column)) db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
}

function seed() {
  const stmt = db.prepare(`
    INSERT INTO companies (id, name, industry, city, difficulty, hotRoles, summary, rounds, roles)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      industry = excluded.industry,
      city = excluded.city,
      difficulty = excluded.difficulty,
      hotRoles = excluded.hotRoles,
      summary = excluded.summary,
      roles = excluded.roles
  `);
  companies.forEach((c) => {
    const hotRoles = c.roles.map((item) => item.name);
    stmt.run([c.id, c.name, c.industry, c.city, c.difficulty, JSON.stringify(hotRoles), c.summary, JSON.stringify(c.roles[0].rounds), JSON.stringify(c.roles)]);
  });
  stmt.free();

  const now = new Date().toISOString();
  const expStmt = db.prepare('INSERT INTO experiences (companyId, roleId, roundId, title, role, content, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)');
  sampleExperiences.forEach((item) => {
    if (scalar('SELECT COUNT(*) FROM experiences WHERE title = ?', [item[3]]) === 0) {
      expStmt.run([...item, now]);
    }
  });
  expStmt.free();
  if (scalar('SELECT COUNT(*) FROM profile') === 0) {
    db.run(
      'INSERT INTO profile (id, name, targetRole, targetCity, status, bg, skills, targetCompanies, offerCount, updatedAt) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ['本地用户', '软件工程师', '北京 / 上海', '准备秋招', '计算机相关背景，正在补充项目和面试记录。', 'JavaScript, React, 数据结构', '字节跳动, 小米, Amazon', 0, new Date().toISOString()]
    );
  }
  persist();
}

function scalar(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const value = stmt.step() ? stmt.get()[0] : null;
  stmt.free();
  return value;
}

function rows(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const result = [];
  while (stmt.step()) result.push(stmt.getAsObject());
  stmt.free();
  return result;
}

function parseJson(value, fallback) {
  try {
    return JSON.parse(value || '');
  } catch {
    return fallback;
  }
}

function parseCompany(row) {
  const roles = parseJson(row.roles, null);
  const fallbackRounds = parseJson(row.rounds, []);
  const normalizedRoles = roles?.length ? roles : [{ id: 'general', name: '通用岗位', rounds: fallbackRounds }];
  return {
    ...row,
    roles: normalizedRoles,
    hotRoles: normalizedRoles.map((item) => item.name),
    rounds: normalizedRoles[0]?.rounds || []
  };
}

function gradeFor(profile, expCount) {
  const offerCount = Number(profile?.offerCount || 0);
  const filled = ['name', 'targetRole', 'targetCity', 'status', 'bg', 'skills', 'targetCompanies', 'resumePath', 'avatarPath'].filter((k) => profile?.[k]).length;
  const score = filled * 6 + expCount * 10 + offerCount * 28;
  const levels = [
    { level: 1, name: '求职村新手', min: 0, hint: '先把资料补齐，再攒第一篇面经。' },
    { level: 2, name: '简历打磨小能手', min: 30, hint: '有方向了，继续积累面经和目标公司。' },
    { level: 3, name: '八股冲浪选手', min: 65, hint: '准备节奏已成型，开始冲刺重点公司。' },
    { level: 4, name: '面经炼金术士', min: 105, hint: '信息、复盘和行动力都在线。' },
    { level: 5, name: 'Offer 玄学大师', min: 155, hint: '你已经开始反向调教面试流程了。' }
  ];
  const current = [...levels].reverse().find((item) => score >= item.min) || levels[0];
  const next = levels.find((item) => item.level === current.level + 1);
  return {
    ...current,
    score,
    nextScore: next?.min || current.min,
    maxLevel: levels.length,
    progress: next ? Math.min(100, Math.round(((score - current.min) / (next.min - current.min)) * 100)) : 100,
    requirements: [
      { label: '上传经验数量', value: expCount, target: current.level >= 5 ? expCount : Math.max(3, current.level * 3) },
      { label: '认证 Offer 数量', value: offerCount, target: current.level >= 5 ? offerCount : Math.max(1, current.level - 1) },
      { label: '求职资料完整度', value: filled, target: 9 }
    ],
    levels
  };
}

function getProfileWithStats() {
  const profile = rows('SELECT * FROM profile WHERE id = 1')[0] || {};
  const expCount = scalar('SELECT COUNT(*) FROM experiences');
  const favCount = scalar('SELECT COUNT(*) FROM experiences WHERE favorite = 1');
  const sessions = rows('SELECT * FROM interview_sessions ORDER BY createdAt DESC LIMIT 8');
  const avgPassRate = Math.round(Number(scalar('SELECT AVG(passRate) FROM interview_sessions') || 0));
  const interestRows = rows(`
    SELECT c.name, COUNT(e.id) AS count
    FROM experiences e JOIN companies c ON c.id = e.companyId
    GROUP BY c.id ORDER BY count DESC LIMIT 5
  `);
  return {
    ...profile,
    offerCount: Number(profile.offerCount || 0),
    expCount,
    favCount,
    interviewCount: Number(scalar('SELECT COUNT(*) FROM interview_sessions') || 0),
    avgPassRate,
    interviewSessions: sessions,
    interestCompanies: interestRows,
    grade: gradeFor(profile, expCount)
  };
}

function getApiKey() {
  const keyPath = path.join(configDir, API_KEY_FILE);
  const saved = fs.existsSync(keyPath) ? fs.readFileSync(keyPath, 'utf8').trim() : '';
  if (isUsableKey(saved)) return saved;
  const envKey = process.env.MIMO_API_KEY?.trim() || '';
  if (isUsableKey(envKey)) return envKey;
  return '';
}

function isUsableKey(key) {
  return /^(tp|sk)-/.test(key) && key.length > 24 && !key.includes('*');
}

function upsertCustomCompany(payload) {
  const name = (payload.companyName || '').trim();
  const roleName = (payload.roleName || payload.role || '通用岗位').trim();
  if (!name) return payload.companyId;
  const id = payload.companyId || slug(name);
  const existing = rows('SELECT * FROM companies WHERE id = ?', [id])[0];
  const roleId = payload.roleId || slug(roleName);
  const rounds = defaultRoles.find((item) => item.name === roleName)?.rounds || defaultRoles[1].rounds;
  if (existing) {
    const company = parseCompany(existing);
    if (!company.roles.some((item) => item.id === roleId || item.name === roleName)) {
      company.roles.push({ id: roleId, name: roleName, rounds });
      db.run('UPDATE companies SET roles = ?, hotRoles = ? WHERE id = ?', [JSON.stringify(company.roles), JSON.stringify(company.roles.map((item) => item.name)), id]);
    }
  } else {
    const roles = [{ id: roleId, name: roleName, rounds }];
    db.run(
      'INSERT INTO companies (id, name, industry, city, difficulty, hotRoles, summary, rounds, roles) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, name, '用户自定义', '待补充', 3, JSON.stringify([roleName]), '这是你上传面经时新建的公司，后续可以继续补充更多岗位和经验。', JSON.stringify(rounds), JSON.stringify(roles)]
    );
  }
  persist();
  return id;
}

ipcMain.handle('app:init', async () => ({
  uploadDir,
  model: DEFAULT_MODEL,
  baseUrl: DEFAULT_BASE_URL,
  hasApiKey: !!getApiKey()
}));

ipcMain.handle('settings:saveApiKey', async (_event, apiKey) => {
  const keyPath = path.join(configDir, API_KEY_FILE);
  fs.writeFileSync(keyPath, String(apiKey || '').trim(), 'utf8');
  return { ok: true, hasApiKey: !!getApiKey() };
});

ipcMain.handle('platform:openUrl', async (_event, url) => {
  const target = String(url || '').trim();
  if (!/^https?:\/\//i.test(target)) return { ok: false, error: '请输入 http 或 https 开头的链接' };
  await shell.openExternal(target);
  return { ok: true };
});

ipcMain.handle('companies:list', async () => rows('SELECT * FROM companies ORDER BY difficulty DESC, name ASC').map(parseCompany));

ipcMain.handle('experiences:list', async (_event, filters = {}) => {
  const params = [];
  let where = 'WHERE 1 = 1';
  if (filters.companyId) {
    where += ' AND e.companyId = ?';
    params.push(filters.companyId);
  }
  if (filters.roleId) {
    where += ' AND e.roleId = ?';
    params.push(filters.roleId);
  }
  if (filters.roundId) {
    where += ' AND e.roundId = ?';
    params.push(filters.roundId);
  }
  return rows(`
    SELECT e.*, c.name AS companyName, c.roles AS companyRoles
    FROM experiences e JOIN companies c ON c.id = e.companyId
    ${where}
    ORDER BY e.createdAt DESC
  `, params).map((row) => {
    const roles = parseJson(row.companyRoles, []);
    const roleInfo = roles.find((item) => item.id === row.roleId) || roles.find((item) => item.name === row.role);
    const round = roleInfo?.rounds?.find((item) => item.id === row.roundId);
    return { ...row, favorite: !!row.favorite, roleName: roleInfo?.name || row.role || '通用岗位', roundName: round?.name || row.roundId };
  });
});

ipcMain.handle('experiences:create', async (_event, payload) => {
  const companyId = upsertCustomCompany(payload);
  const company = parseCompany(rows('SELECT * FROM companies WHERE id = ?', [companyId])[0]);
  const roleName = payload.roleName || payload.role || company.roles[0]?.name || '通用岗位';
  const roleId = payload.roleId || company.roles.find((item) => item.name === roleName)?.id || slug(roleName);
  const roundId = payload.roundId || company.roles.find((item) => item.id === roleId)?.rounds?.[0]?.id || 'resume';
  upsertCustomCompany({ companyId, companyName: company.name, roleName, roleId });
  db.run(
    'INSERT INTO experiences (companyId, roleId, roundId, title, role, content, filePath, fileType, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [companyId, roleId, roundId, payload.title, roleName, payload.content || '', payload.filePath || '', payload.fileType || '', new Date().toISOString()]
  );
  persist();
  return { ok: true, companyId, roleId, roundId };
});

ipcMain.handle('experiences:favorite', async (_event, id) => {
  db.run('UPDATE experiences SET favorite = CASE favorite WHEN 1 THEN 0 ELSE 1 END WHERE id = ?', [id]);
  persist();
  return { ok: true };
});

function activeProcessRows() {
  return rows(`
    SELECT p.*, c.name AS companyName, c.summary AS companySummary, c.roles AS companyRoles
    FROM active_processes p JOIN companies c ON c.id = p.companyId
    WHERE p.status = 'active'
    ORDER BY p.updatedAt DESC
  `).map((row) => {
    const roles = parseJson(row.companyRoles, []);
    const role = roles.find((item) => item.id === row.roleId) || roles[0];
    const roundId = row.roundId || role?.rounds?.[0]?.id || '';
    const round = role?.rounds?.find((item) => item.id === roundId) || role?.rounds?.[0];
    return { ...row, role, roleName: role?.name || row.roleId, roundId, roundName: round?.name || roundId, companyRoles: roles };
  });
}

ipcMain.handle('processes:list', async () => activeProcessRows());

ipcMain.handle('processes:start', async (_event, payload = {}) => {
  const company = payload.companyId ? parseCompany(rows('SELECT * FROM companies WHERE id = ?', [payload.companyId])[0]) : null;
  const role = company?.roles?.find((item) => item.id === payload.roleId) || company?.roles?.[0];
  if (!company || !role) return { ok: false, error: '公司或岗位不存在' };
  const roundId = payload.roundId || role.rounds?.[0]?.id || '';
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO active_processes (companyId, roleId, roundId, status, createdAt, updatedAt)
     VALUES (?, ?, ?, 'active', ?, ?)
     ON CONFLICT(companyId, roleId) DO UPDATE SET roundId = excluded.roundId, status = 'active', updatedAt = excluded.updatedAt`,
    [company.id, role.id, roundId, now, now]
  );
  persist();
  return { ok: true, processes: activeProcessRows() };
});

ipcMain.handle('processes:updateRound', async (_event, payload = {}) => {
  db.run('UPDATE active_processes SET roundId = ?, updatedAt = ? WHERE id = ?', [payload.roundId || '', new Date().toISOString(), payload.id]);
  persist();
  return { ok: true, processes: activeProcessRows() };
});

ipcMain.handle('processes:remove', async (_event, id) => {
  db.run('UPDATE active_processes SET status = ?, updatedAt = ? WHERE id = ?', ['archived', new Date().toISOString(), id]);
  persist();
  return { ok: true, processes: activeProcessRows() };
});

ipcMain.handle('offers:list', async () => rows('SELECT * FROM offers ORDER BY updatedAt DESC'));

ipcMain.handle('offers:save', async (_event, offer = {}) => {
  const now = new Date().toISOString();
  const params = [
    offer.company || '',
    offer.role || '',
    offer.city || '',
    offer.baseSalary || '',
    offer.bonus || '',
    offer.stock || '',
    offer.signingBonus || '',
    offer.totalPackage || '',
    offer.benefits || '',
    offer.workHours || '',
    offer.remotePolicy || '',
    offer.growth || '',
    offer.stability || '',
    offer.team || '',
    offer.commute || '',
    offer.deadline || '',
    offer.notes || '',
    offer.aiAnalysis || '',
    Number(offer.matchScore || 0)
  ];
  if (offer.id) {
    db.run(
      `UPDATE offers SET company=?, role=?, city=?, baseSalary=?, bonus=?, stock=?, signingBonus=?, totalPackage=?,
       benefits=?, workHours=?, remotePolicy=?, growth=?, stability=?, team=?, commute=?, deadline=?, notes=?,
       aiAnalysis=?, matchScore=?, updatedAt=? WHERE id=?`,
      [...params, now, offer.id]
    );
  } else {
    db.run(
      `INSERT INTO offers (company, role, city, baseSalary, bonus, stock, signingBonus, totalPackage, benefits,
       workHours, remotePolicy, growth, stability, team, commute, deadline, notes, aiAnalysis, matchScore, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...params, now, now]
    );
  }
  persist();
  return { ok: true, offers: rows('SELECT * FROM offers ORDER BY updatedAt DESC') };
});

ipcMain.handle('offers:analyze', async () => {
  try {
    const profile = getProfileWithStats();
    const offers = rows('SELECT * FROM offers ORDER BY updatedAt DESC');
    if (!offers.length) return { ok: false, content: '请先至少填写一个 offer。' };
    const prompt = `请结合用户个人情况，对以下 offer 做中文匹配度分析。输出要求：先给一个总排序表述，再按每个 offer 输出【匹配度分数0-100】【适合原因】【风险点】【谈判/决策建议】。保持分块 bullet，具体、克制，不要长篇鸡汤。\n\n用户档案：${JSON.stringify(profile)}\n\nOffer列表：${JSON.stringify(offers)}`;
    const content = await mimoChat([{ role: 'user', content: prompt }], 0.45);
    const scoreMatches = [...content.matchAll(/(?:匹配度|分数)[^\d]*(\d{1,3})/g)].map((m) => Math.max(0, Math.min(100, Number(m[1]))));
    offers.forEach((offer, index) => {
      db.run('UPDATE offers SET aiAnalysis = ?, matchScore = ?, updatedAt = ? WHERE id = ?', [
        content,
        scoreMatches[index] || offer.matchScore || 0,
        new Date().toISOString(),
        offer.id
      ]);
    });
    persist();
    return { ok: true, content, offers: rows('SELECT * FROM offers ORDER BY updatedAt DESC') };
  } catch (error) {
    return { ok: false, content: `Offer 分析失败：${error.message}` };
  }
});

ipcMain.handle('profile:get', async () => getProfileWithStats());

ipcMain.handle('profile:save', async (_event, profile) => {
  db.run(
    `INSERT INTO profile (id, name, avatarPath, targetRole, targetCity, status, bg, skills, targetCompanies, resumePath, offerCount, offerProofPath, updatedAt)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      avatarPath = excluded.avatarPath,
      targetRole = excluded.targetRole,
      targetCity = excluded.targetCity,
      status = excluded.status,
      bg = excluded.bg,
      skills = excluded.skills,
      targetCompanies = excluded.targetCompanies,
      resumePath = excluded.resumePath,
      offerCount = excluded.offerCount,
      offerProofPath = excluded.offerProofPath,
      updatedAt = excluded.updatedAt`,
    [
      profile.name || '',
      profile.avatarPath || '',
      profile.targetRole || '',
      profile.targetCity || '',
      profile.status || '',
      profile.bg || '',
      profile.skills || '',
      profile.targetCompanies || '',
      profile.resumePath || '',
      Number(profile.offerCount || 0),
      profile.offerProofPath || '',
      new Date().toISOString()
    ]
  );
  persist();
  return getProfileWithStats();
});

ipcMain.handle('files:upload', async (_event, options = {}) => {
  const result = await dialog.showOpenDialog(win, {
    title: options.title || '选择文件',
    properties: ['openFile'],
    filters: options.filters || [
      { name: 'Files', extensions: ['pdf', 'doc', 'docx', 'txt', 'mp3', 'wav', 'mp4', 'mov', 'm4a', 'png', 'jpg', 'jpeg'] }
    ]
  });
  if (result.canceled || !result.filePaths[0]) return null;
  const src = result.filePaths[0];
  const ext = path.extname(src);
  const safeName = `${Date.now()}-${Math.random().toString(16).slice(2)}${ext}`;
  const dest = path.join(uploadDir, safeName);
  fs.copyFileSync(src, dest);
  return { originalPath: src, path: dest, name: path.basename(src), type: ext.replace('.', '').toLowerCase() };
});

async function mimoChat(messages, temperature = 0.7) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('未配置 MiMo API Key。请在 AI 面试页右上角粘贴有效 key，或设置环境变量 MIMO_API_KEY。');
  }
  const response = await fetch(`${DEFAULT_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ model: DEFAULT_MODEL, messages, temperature, max_tokens: 2048 })
  });
  if (!response.ok) {
    let text = await response.text();
    try {
      const parsed = JSON.parse(text);
      text = parsed.error?.message || parsed.message || text;
    } catch {
      // keep raw text
    }
    throw new Error(response.status === 401 ? `API Key 无效或已失效：${text}` : `MiMo API ${response.status}: ${text.slice(0, 300)}`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content || 'AI 暂时没有返回内容。';
}

function cleanInterviewerText(text) {
  return String(text || '')
    .replace(/\*\*?[^：:\n]{0,16}(模拟面试官|面试官|反馈|简要反馈|评价)[^：:\n]*[:：]\s*/gi, '')
    .replace(/#{1,6}\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/（?简要反馈点[\s\S]*$/i, '')
    .replace(/我会关注[\s\S]*$/i, '')
    .trim();
}

async function mimoAudio({ dataUrl, prompt }) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('未配置 MiMo API Key。请在 AI 面试页右上角粘贴有效 key，或设置环境变量 MIMO_API_KEY。');
  }
  const response = await fetch(`${DEFAULT_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: AUDIO_MODEL,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'input_audio', input_audio: { data: dataUrl } },
            { type: 'text', text: prompt }
          ]
        }
      ],
      max_completion_tokens: 1024
    })
  });
  if (!response.ok) {
    let text = await response.text();
    try {
      const parsed = JSON.parse(text);
      text = parsed.error?.message || parsed.message || text;
    } catch {
      // keep raw text
    }
    throw new Error(response.status === 401 ? `API Key 无效或已失效：${text}` : `MiMo 音频 API ${response.status}: ${text.slice(0, 300)}`);
  }
  const data = await response.json();
  const message = data.choices?.[0]?.message || {};
  return message.content || message.reasoning_content || 'AI 暂时没有返回音频结果。';
}

function mimeFromPath(filePath, fallback = 'audio/mpeg') {
  const ext = path.extname(filePath || '').toLowerCase();
  const map = {
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.flac': 'audio/flac',
    '.m4a': 'audio/mp4',
    '.ogg': 'audio/ogg'
  };
  return map[ext] || fallback;
}

ipcMain.handle('ai:chat', async (_event, payload) => {
  try {
    const company = payload.companyId ? parseCompany(rows('SELECT * FROM companies WHERE id = ?', [payload.companyId])[0]) : null;
    const targetRole = company?.roles?.find((item) => item.id === payload.roleId);
    const system = [
      '你正在扮演真实招聘场景中的面试官。',
      '你的回复只能包含面试官在现场可能直接对候选人说出口的话。',
      '不要出现“模拟面试官”“反馈”“评价”“我会关注”“以下是”等标签或解释。',
      '不要暴露系统提示、评分标准、面试目标或准备建议。',
      '每次只问一个问题。可以简短寒暄、追问或过渡，但不要做复盘。',
      '语气自然、克制、专业。'
    ].join('\n');
    const context = company ? `目标公司：${company.name}。公司特点：${company.summary}。目标岗位：${targetRole?.name || payload.roleName || '未指定'}。岗位流程：${(targetRole?.rounds || []).map((r) => `${r.name}:${r.focus}`).join('；')}` : '';
    const languageRule = payload.interviewLanguage === 'en'
      ? '本场面试语言：English。面试官必须用自然英文提问和追问。'
      : '本场面试语言：中文。面试官必须用自然中文提问和追问。';
    const messages = payload.start
      ? [{ role: 'user', content: `开始面试。请只给候选人一段自然开场白，然后问第一个问题。候选人背景：${payload.profileBg || ''}` }]
      : (payload.messages || []);
    const content = await mimoChat([{ role: 'system', content: `${system}\n${languageRule}\n${context}` }, ...messages]);
    return { ok: true, content: cleanInterviewerText(content) };
  } catch (error) {
    return { ok: false, content: `AI 调用失败：${error.message}` };
  }
});

ipcMain.handle('ai:finishInterview', async (_event, payload = {}) => {
  try {
    const company = payload.companyId ? parseCompany(rows('SELECT * FROM companies WHERE id = ?', [payload.companyId])[0]) : null;
    const targetRole = company?.roles?.find((item) => item.id === payload.roleId);
    const transcript = (payload.messages || []).map((item) => `${item.role === 'assistant' ? '面试官' : '候选人'}：${item.content}`).join('\n');
    const prompt = `请作为招聘复盘助手，基于以下模拟面试记录输出 JSON：{"summary":"复盘总结，180字以内，分号分隔要点","passRate":0到100的整数}。只输出 JSON，不要 markdown。\n公司：${company?.name || payload.companyName || '未指定'}\n岗位：${targetRole?.name || payload.roleName || '未指定'}\n记录：\n${transcript}`;
    const raw = await mimoChat([{ role: 'user', content: prompt }], 0.35);
    const match = raw.match(/\{[\s\S]*\}/);
    let parsed = { summary: raw.slice(0, 400), passRate: 55 };
    if (match) {
      try {
        parsed = { ...parsed, ...JSON.parse(match[0]) };
      } catch {
        // keep fallback
      }
    }
    const passRate = Math.max(0, Math.min(100, Number.parseInt(parsed.passRate, 10) || 55));
    const summary = String(parsed.summary || '').slice(0, 600);
    db.run(
      'INSERT INTO interview_sessions (companyId, companyName, roleId, roleName, transcript, summary, passRate, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [payload.companyId || '', company?.name || payload.companyName || '', payload.roleId || '', targetRole?.name || payload.roleName || '', transcript, summary, passRate, new Date().toISOString()]
    );
    persist();
    return { ok: true, summary, passRate };
  } catch (error) {
    return { ok: false, content: `面试复盘失败：${error.message}` };
  }
});

ipcMain.handle('ai:audio', async (_event, payload = {}) => {
  try {
    let dataUrl = payload.dataUrl;
    if (!dataUrl && payload.filePath) {
      const audio = fs.readFileSync(payload.filePath);
      dataUrl = `data:${mimeFromPath(payload.filePath, payload.mimeType)};base64,${audio.toString('base64')}`;
    }
    if (!dataUrl || !String(dataUrl).startsWith('data:')) {
      throw new Error('请先录音，或选择 MP3/WAV/FLAC/M4A/OGG 音频文件。');
    }
    const audioLanguage = payload.language === 'en' ? '英语' : '中文';
    const prompt = payload.mode === 'transcribe'
      ? `请把这段${audioLanguage}面试回答转写成文字。只输出转写内容，不要评价，不要加标题。`
      : `请分析这段${audioLanguage}面试语音回答。用中文分块 bullet 输出：回答结构、有效亮点、表达风险、可直接照着改的下一版回答。控制在 450 字内。`;
    return { ok: true, content: await mimoAudio({ dataUrl, prompt }) };
  } catch (error) {
    return { ok: false, content: `音频理解失败：${error.message}` };
  }
});

ipcMain.handle('ai:analyze', async () => {
  try {
    const profile = getProfileWithStats();
    const exps = rows('SELECT title, role, content FROM experiences ORDER BY createdAt DESC LIMIT 8');
    const prompt = `请基于以下求职档案和面经行为，为用户做中文求职分析。要求：只输出分块 bullet，不要长篇段落；分为【优势】【短板】【目标公司匹配】【推荐投递】【未来两周行动】；每块 2-3 条，每条不超过 35 字，总字数控制在 650 字内，具体可执行。\n\n档案：${JSON.stringify(profile)}\n\n近期面经：${JSON.stringify(exps)}`;
    return { ok: true, content: await mimoChat([{ role: 'user', content: prompt }], 0.5) };
  } catch (error) {
    return { ok: false, content: `AI 分析失败：${error.message}` };
  }
});

ipcMain.handle('ai:summarizeExperience', async (_event, payload = {}) => {
  try {
    const prompt = `请把下面来自面经分享平台的用户材料改写成适合“面面俱到”展示的原创结构化面经。要求：不要照抄原文句子；保留公司、岗位、轮次、问题类型、准备建议；输出 JSON，字段为 title、content。content 用中文自然段，控制在 220 字以内。\n\n来源平台：${payload.platform || '未知'}\n来源链接：${payload.url || '无'}\n原始材料：${payload.text || ''}`;
    const content = await mimoChat([{ role: 'user', content: prompt }], 0.35);
    const match = content.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return { ok: true, ...JSON.parse(match[0]) };
      } catch {
        // fall through to plain text
      }
    }
    return { ok: true, title: '平台面经提炼', content };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});

app.whenReady().then(async () => {
  await initDb();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
