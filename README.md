# 临时邮箱API轮询系统

一个可配置的TypeScript轮询服务,用于定期调用临时邮箱API (https://api.tempmail.lol/v2/inbox/create)。

## 功能特性

- 可配置的轮询间隔
- 健壮的错误处理和重试策略
- 灵活的启动/停止控制
- 结构化的响应数据处理
- 完善的日志记录和监控
- 优雅的资源管理和关闭
- 全面的单元测试和属性测试覆盖
- Web可视化监控界面

## 快速开始

### Web界面(推荐)

```bash
npm install
npm run start:web
```

然后在浏览器中打开: http://localhost:3000

Web界面提供:
- 实时监控轮询状态
- 可视化统计数据
- 动态配置调整
- 邮箱列表展示
- 实时日志显示

### 命令行模式

```bash
npm install
npm start
```

## API使用

### 基本使用

```typescript
import { createPollingController, LogLevel } from 'tempmail-polling';

// 创建轮询控制器(60秒间隔)
const controller = createPollingController(60, LogLevel.INFO);

// 启动轮询
controller.start();

// 停止轮询
controller.stop();

// 获取统计信息
const stats = controller.getStats();
console.log(stats);
```

### 自定义配置

```typescript
import {
  PollingController,
  PollingService,
  APIClient,
  ResponseProcessor,
  IntervalManager,
  ErrorHandler,
  Logger,
  LogLevel,
} from 'tempmail-polling';

// 创建自定义组件
const logger = new Logger(LogLevel.DEBUG);
const apiClient = new APIClient();
const responseProcessor = new ResponseProcessor(logger);
const errorHandler = new ErrorHandler(logger, 5); // 最大连续失败5次
const intervalManager = new IntervalManager(30); // 30秒间隔

// 创建轮询服务
const pollingService = new PollingService(
  apiClient,
  responseProcessor,
  errorHandler,
  logger
);

// 注册回调
pollingService.onResponse((data) => {
  console.log('新邮箱:', data.email);
});

pollingService.onError((error) => {
  console.error('错误:', error.message);
});

// 创建控制器
const controller = new PollingController(pollingService, intervalManager);

// 启动
controller.start();
```

## API文档

### createPollingController(interval?, logLevel?)

创建轮询控制器的工厂函数。

参数:
- interval: 轮询间隔(秒),默认60秒
- logLevel: 日志级别,默认INFO

返回: PollingController实例

### PollingController

轮询控制器类,提供轮询的启动、停止和状态查询接口。

方法:
- start(): 启动轮询
- stop(): 停止轮询
- isRunning(): 查询轮询状态
- getStats(): 获取统计信息
- shutdown(): 优雅关闭

### PollingService

轮询服务类,实现核心轮询逻辑。

方法:
- executePoll(): 执行单次轮询
- startPolling(interval): 启动定时轮询
- stopPolling(): 停止轮询
- onResponse(callback): 注册响应回调
- onError(callback): 注册错误回调
- shutdown(): 优雅关闭

### APIClient

API客户端类,负责与临时邮箱API通信。

方法:
- createInbox(params): 创建临时邮箱

### IntervalManager

间隔管理器类,管理轮询时间间隔。

方法:
- getInterval(): 获取当前间隔(毫秒)
- setInterval(seconds): 设置新的间隔
- validateInterval(seconds): 验证间隔值

### ErrorHandler

错误处理器类,统一处理各类错误。

方法:
- handleError(error, context): 处理错误
- shouldRetry(error): 判断是否应该重试
- getConsecutiveFailures(): 获取连续失败次数
- resetFailures(): 重置失败计数

### ResponseProcessor

响应处理器类,解析和验证API响应数据。

方法:
- process(response): 处理响应
- validate(data): 验证响应数据
- extract(data): 提取关键字段

### Logger

日志记录器类,提供统一的日志记录接口。

方法:
- debug(message, meta?): 调试日志
- info(message, meta?): 信息日志
- warn(message, meta?): 警告日志
- error(message, error?, meta?): 错误日志

## 配置选项

### 轮询间隔

默认: 60秒
最小值: 1秒
最大值: 3600秒(1小时)

### 日志级别

- DEBUG: 详细的调试信息
- INFO: 一般信息
- WARN: 警告信息
- ERROR: 错误信息

### 错误处理

- 最大连续失败次数: 默认10次
- 请求超时: 10秒
- 连接超时: 5秒

## 错误处理策略

| 错误类型 | 处理策略 | 是否重试 | 是否停止轮询 |
|---------|---------|---------|------------|
| 网络错误 | 记录WARN日志 | 否 | 否 |
| HTTP 4xx | 记录ERROR日志 | 否 | 否 |
| HTTP 5xx | 记录WARN日志 | 否 | 否 |
| 解析错误 | 记录ERROR日志 | 否 | 否 |
| 配置错误 | 抛出异常 | 否 | 是 |
| 连续失败 | 记录ERROR日志,触发告警 | 否 | 否 |

## 开发

### 安装依赖

```bash
npm install
```

### 运行测试

```bash
npm test
```

### 构建

```bash
npm run build
```

### 代码检查

```bash
npm run lint
```

## 测试

项目包含全面的测试覆盖:

- 单元测试: 验证特定示例和边缘情况
- 属性测试: 验证跨所有输入的通用属性
- 集成测试: 验证多个组件协同工作
- 端到端测试: 验证完整的轮询生命周期

测试覆盖率目标: 大于80%

## 项目结构

```
src/
├── controllers/     # 轮询控制器
├── services/        # 核心服务(API客户端、错误处理等)
├── interfaces/      # TypeScript接口定义
├── types/          # 类型定义
├── errors/         # 自定义错误类
└── utils/          # 工具类(日志记录器)

public/             # Web界面静态文件
examples/           # 使用示例
dist/              # 编译输出
```

## 许可证

MIT

## 贡献

欢迎提交问题和拉取请求。

## 作者

临时邮箱API轮询系统开发团队
