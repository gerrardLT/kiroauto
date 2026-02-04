# 设计文档: 临时邮箱API轮询系统

## 概述

本系统实现一个可配置的轮询服务,用于定期调用临时邮箱API (https://api.tempmail.lol/v2/inbox/create)。系统采用模块化设计,将API调用、轮询控制、错误处理和响应处理分离为独立组件,确保高内聚低耦合。

核心功能包括:
- 可配置间隔的定时轮询机制
- 健壮的错误处理和重试策略
- 灵活的启动/停止控制
- 结构化的响应数据处理
- 完善的日志记录和监控

## 架构

系统采用分层架构设计:

```
┌─────────────────────────────────────────┐
│         用户接口层                        │
│    (PollingController API)              │
└─────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────┐
│         业务逻辑层                        │
│  ┌──────────────┐  ┌─────────────────┐ │
│  │PollingService│  │IntervalManager  │ │
│  └──────────────┘  └─────────────────┘ │
└─────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────┐
│         服务层                           │
│  ┌──────────┐  ┌──────────────────────┐│
│  │APIClient │  │ResponseProcessor     ││
│  └──────────┘  └──────────────────────┘│
│  ┌──────────┐  ┌──────────────────────┐│
│  │ErrorHandler│ │Logger               ││
│  └──────────┘  └──────────────────────┘│
└─────────────────────────────────────────┘
```

### 架构说明

1. **用户接口层**: 提供简单的API供外部调用,封装复杂的内部逻辑
2. **业务逻辑层**: 实现核心轮询逻辑和间隔管理
3. **服务层**: 提供可复用的基础服务组件

## 组件和接口

### 1. PollingController (轮询控制器)

**职责**: 提供轮询的启动、停止和状态查询接口

**接口**:
```typescript
interface PollingController {
  // 启动轮询
  start(): void
  
  // 停止轮询
  stop(): void
  
  // 查询轮询状态
  isRunning(): boolean
  
  // 获取轮询统计信息
  getStats(): PollingStats
}

interface PollingStats {
  startTime: Date | null
  totalCalls: number
  successfulCalls: number
  failedCalls: number
  lastCallTime: Date | null
  lastError: Error | null
}
```

**状态管理**:
- `STOPPED`: 轮询未运行
- `RUNNING`: 轮询正在运行
- `STOPPING`: 正在停止轮询

### 2. PollingService (轮询服务)

**职责**: 实现核心轮询逻辑,协调各个组件

**接口**:
```typescript
interface PollingService {
  // 执行单次轮询
  executePoll(): Promise<void>
  
  // 启动定时轮询
  startPolling(interval: number): void
  
  // 停止轮询
  stopPolling(): void
  
  // 注册响应回调
  onResponse(callback: ResponseCallback): void
  
  // 注册错误回调
  onError(callback: ErrorCallback): void
}

type ResponseCallback = (data: TempMailResponse) => void
type ErrorCallback = (error: Error) => void
```

**实现细节**:
- 使用 `setInterval` 实现定时轮询
- 维护定时器引用以便清理
- 在每次轮询前检查上一次是否完成(防止重叠)
- 使用回调模式通知外部响应和错误

### 3. APIClient (API客户端)

**职责**: 封装HTTP请求逻辑,处理与临时邮箱API的通信

**接口**:
```typescript
interface APIClient {
  // 创建临时邮箱
  createInbox(params: CreateInboxParams): Promise<TempMailResponse>
}

interface CreateInboxParams {
  captcha: string | null
  domain: string | null
}

interface TempMailResponse {
  email: string
  token: string
  // 其他API返回的字段
}
```

**实现细节**:
- 使用 `fetch` API 或 `axios` 发送HTTP请求
- 设置合理的超时时间(例如 10秒)
- 验证响应状态码为 201
- 解析JSON响应体
- 抛出明确的错误类型

### 4. IntervalManager (间隔管理器)

**职责**: 管理和验证轮询间隔配置

**接口**:
```typescript
interface IntervalManager {
  // 获取当前间隔(毫秒)
  getInterval(): number
  
  // 设置新的间隔
  setInterval(seconds: number): void
  
  // 验证间隔值
  validateInterval(seconds: number): boolean
}
```

**配置规则**:
- 默认间隔: 60秒
- 最小间隔: 1秒
- 最大间隔: 3600秒(1小时)
- 间隔单位: 秒(内部转换为毫秒)

### 5. ErrorHandler (错误处理器)

**职责**: 统一处理各类错误,实现重试和告警策略

**接口**:
```typescript
interface ErrorHandler {
  // 处理错误
  handleError(error: Error, context: ErrorContext): void
  
  // 判断是否应该重试
  shouldRetry(error: Error): boolean
  
  // 获取连续失败次数
  getConsecutiveFailures(): number
  
  // 重置失败计数
  resetFailures(): void
}

interface ErrorContext {
  operation: string
  timestamp: Date
  attemptNumber: number
}
```

**错误分类**:
- **网络错误**: 连接超时、DNS解析失败等
- **HTTP错误**: 4xx、5xx状态码
- **解析错误**: JSON解析失败
- **配置错误**: 无效的配置参数

**错误处理策略**:
- 网络错误: 记录日志,继续下一次轮询
- HTTP 4xx: 记录日志,不重试
- HTTP 5xx: 记录日志,继续轮询
- 连续失败阈值: 10次
- 达到阈值后: 记录严重错误日志,但继续轮询

### 6. ResponseProcessor (响应处理器)

**职责**: 解析和验证API响应数据

**接口**:
```typescript
interface ResponseProcessor {
  // 处理响应
  process(response: Response): Promise<TempMailResponse>
  
  // 验证响应数据
  validate(data: any): boolean
  
  // 提取关键字段
  extract(data: any): TempMailResponse
}
```

**处理流程**:
1. 验证HTTP状态码
2. 解析JSON响应体
3. 验证必需字段存在
4. 提取并返回结构化数据

**必需字段**:
- `email`: 邮箱地址
- `token`: 访问令牌

### 7. Logger (日志记录器)

**职责**: 提供统一的日志记录接口

**接口**:
```typescript
interface Logger {
  debug(message: string, meta?: any): void
  info(message: string, meta?: any): void
  warn(message: string, meta?: any): void
  error(message: string, error?: Error, meta?: any): void
}
```

**日志级别**:
- `DEBUG`: 详细的调试信息
- `INFO`: 一般信息(启动、停止、成功调用)
- `WARN`: 警告信息(单次失败)
- `ERROR`: 错误信息(严重问题)

## 数据模型

### TempMailResponse (临时邮箱响应)

```typescript
interface TempMailResponse {
  email: string          // 临时邮箱地址
  token: string          // 访问令牌
  createdAt?: Date       // 创建时间(可选)
  expiresAt?: Date       // 过期时间(可选)
}
```

### PollingConfig (轮询配置)

```typescript
interface PollingConfig {
  interval: number              // 轮询间隔(秒)
  maxConsecutiveFailures: number // 最大连续失败次数
  requestTimeout: number        // 请求超时时间(毫秒)
  onResponse?: ResponseCallback // 响应回调
  onError?: ErrorCallback       // 错误回调
  logLevel?: LogLevel          // 日志级别
}
```

### ErrorInfo (错误信息)

```typescript
interface ErrorInfo {
  type: ErrorType
  message: string
  timestamp: Date
  context: ErrorContext
  originalError?: Error
}

enum ErrorType {
  NETWORK = 'NETWORK',
  HTTP = 'HTTP',
  PARSE = 'PARSE',
  CONFIG = 'CONFIG',
  UNKNOWN = 'UNKNOWN'
}
```

## 正确性属性

*属性是一个特征或行为,应该在系统的所有有效执行中保持为真——本质上是关于系统应该做什么的形式化陈述。属性作为人类可读规范和机器可验证正确性保证之间的桥梁。*


### 属性 1: API请求格式正确性
*对于任意*API调用,请求应该使用POST方法发送到正确的URL,并且请求体应该包含captcha和domain参数
**验证需求: 1.1, 1.2**

### 属性 2: 状态码验证
*对于任意*API响应,只有状态码为201的响应应该被接受,其他状态码应该抛出异常
**验证需求: 1.3, 1.5**

### 属性 3: 响应数据提取
*对于任意*成功的API响应,应该能够提取出email和token字段并返回结构化数据
**验证需求: 1.4**

### 属性 4: 轮询间隔一致性
*对于任意*配置的轮询间隔,两次连续API调用之间的实际时间差应该接近配置的间隔值(允许合理误差)
**验证需求: 2.2, 2.3**

### 属性 5: 轮询独立性
*对于任意*轮询迭代,一次调用的失败或成功不应该影响下一次调用的执行
**验证需求: 2.5**

### 属性 6: 启动幂等性
*对于任意*已经运行的轮询服务,多次调用start()方法应该被拒绝,不会创建多个轮询实例
**验证需求: 3.3**

### 属性 7: 停止后资源清理
*对于任意*运行中的轮询服务,调用stop()后应该取消所有定时器,不再有新的API调用发生
**验证需求: 3.5, 8.1**

### 属性 8: 状态查询准确性
*对于任意*时刻,isRunning()方法返回的状态应该准确反映轮询服务的实际运行状态
**验证需求: 3.6**

### 属性 9: 间隔配置验证
*对于任意*提供的间隔值,只有正数应该被接受,零和负数应该抛出配置错误异常
**验证需求: 4.2, 4.3**

### 属性 10: 间隔单位转换
*对于任意*以秒为单位提供的间隔值,内部应该正确转换为毫秒(乘以1000)
**验证需求: 4.5**

### 属性 11: 错误日志记录
*对于任意*发生的错误,错误处理器应该记录包含错误类型、消息、时间戳和上下文的日志条目
**验证需求: 5.1, 5.3**

### 属性 12: 错误后继续轮询
*对于任意*非致命错误(网络错误、HTTP错误),轮询应该继续执行,不应该停止
**验证需求: 5.2**

### 属性 13: 连续失败告警
*对于任意*连续失败序列,当失败次数达到配置的阈值时,应该触发告警通知
**验证需求: 5.4**

### 属性 14: 错误类型分类
*对于任意*错误,应该被正确分类为网络错误、HTTP错误、解析错误或配置错误之一
**验证需求: 5.6**

### 属性 15: JSON解析正确性
*对于任意*有效的JSON响应体,响应处理器应该能够成功解析并提取数据
**验证需求: 6.1**

### 属性 16: 必需字段验证
*对于任意*响应数据,如果缺少email或token字段,应该抛出验证错误
**验证需求: 6.4**

### 属性 17: 响应回调触发
*对于任意*成功处理的响应,如果注册了回调函数,该回调应该被调用并传入响应数据
**验证需求: 6.5**

### 属性 18: 操作日志完整性
*对于任意*API调用操作,应该记录请求时间戳、响应状态和耗时信息
**验证需求: 7.2, 7.3**

### 属性 19: 日志级别过滤
*对于任意*配置的日志级别,只有等于或高于该级别的日志应该被输出
**验证需求: 7.6**

### 属性 20: 并发请求限制
*对于任意*时刻,系统中同时进行的API请求数量不应该超过1
**验证需求: 8.3**

### 属性 21: 解析错误处理
*对于任意*无效的JSON响应,响应处理器应该抛出解析错误异常而不是崩溃
**验证需求: 6.3**

## 错误处理

### 错误分类和处理策略

| 错误类型 | 示例 | 处理策略 | 是否重试 | 是否停止轮询 |
|---------|------|---------|---------|------------|
| 网络错误 | 连接超时、DNS失败 | 记录WARN日志 | 否 | 否 |
| HTTP 4xx | 400、401、404 | 记录ERROR日志 | 否 | 否 |
| HTTP 5xx | 500、502、503 | 记录WARN日志 | 否 | 否 |
| 解析错误 | 无效JSON | 记录ERROR日志 | 否 | 否 |
| 配置错误 | 无效间隔值 | 抛出异常 | 否 | 是 |
| 连续失败 | 超过阈值 | 记录ERROR日志,触发告警 | 否 | 否 |

### 错误恢复机制

1. **单次失败**: 记录日志,继续下一次轮询
2. **连续失败**: 累计失败次数,达到阈值后告警
3. **致命错误**: 停止轮询,通知用户
4. **成功后重置**: 任何成功调用后重置失败计数器

### 超时配置

- **请求超时**: 10秒
- **连接超时**: 5秒
- **读取超时**: 5秒

### 错误信息格式

```typescript
{
  type: 'NETWORK' | 'HTTP' | 'PARSE' | 'CONFIG',
  message: '错误描述',
  timestamp: '2024-01-01T00:00:00Z',
  context: {
    operation: 'createInbox',
    attemptNumber: 1
  },
  originalError: Error对象
}
```

## 测试策略

### 双重测试方法

本系统采用单元测试和基于属性的测试相结合的方法:

- **单元测试**: 验证特定示例、边缘情况和错误条件
- **属性测试**: 验证跨所有输入的通用属性
- 两者互补,共同提供全面覆盖

### 单元测试重点

单元测试应该专注于:
- 具体示例(如默认间隔值为60秒)
- 组件之间的集成点
- 边缘情况(如空响应、超大间隔)
- 错误条件(如网络断开、无效JSON)

避免编写过多单元测试 - 属性测试已经覆盖了大量输入场景。

### 基于属性的测试

**测试库选择**: 根据实现语言选择:
- TypeScript/JavaScript: fast-check
- Python: Hypothesis
- Java: jqwik
- Go: gopter

**配置要求**:
- 每个属性测试最少运行100次迭代
- 每个测试必须引用设计文档中的属性
- 标签格式: `Feature: tempmail-polling, Property {number}: {property_text}`

**属性测试示例**:

```typescript
// Feature: tempmail-polling, Property 4: 轮询间隔一致性
test('polling interval consistency', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: 60 }), // 随机间隔
      async (interval) => {
        const service = new PollingService({ interval })
        const callTimes: number[] = []
        
        service.onResponse(() => {
          callTimes.push(Date.now())
        })
        
        service.start()
        await sleep((interval * 2 + 1) * 1000)
        service.stop()
        
        // 验证间隔
        for (let i = 1; i < callTimes.length; i++) {
          const actualInterval = callTimes[i] - callTimes[i-1]
          const expectedInterval = interval * 1000
          const tolerance = 100 // 100ms误差
          
          expect(actualInterval).toBeGreaterThanOrEqual(expectedInterval - tolerance)
          expect(actualInterval).toBeLessThanOrEqual(expectedInterval + tolerance)
        }
      }
    ),
    { numRuns: 100 }
  )
})
```

### 测试覆盖目标

- 代码覆盖率: > 80%
- 属性覆盖率: 100% (所有21个属性都有对应测试)
- 错误路径覆盖: > 90%

### 集成测试

除了单元测试和属性测试,还需要集成测试验证:
- 完整的轮询生命周期(启动→运行→停止)
- 与真实API的交互(使用测试环境)
- 多个组件协同工作
- 长时间运行的稳定性

### Mock和Stub策略

- **API调用**: 使用Mock避免真实网络请求
- **定时器**: 使用fake timers加速测试
- **日志**: 使用spy验证日志调用
- **回调**: 使用mock函数验证调用

## 实现注意事项

### 性能考虑

1. **避免内存泄漏**: 确保停止时清理所有定时器和事件监听器
2. **请求节流**: 确保不会同时发起多个请求
3. **响应缓存**: 考虑缓存最近的响应(可选)

### 安全考虑

1. **敏感信息**: 不要在日志中记录完整的token
2. **HTTPS**: 确保使用HTTPS协议
3. **超时保护**: 设置合理的超时避免无限等待

### 可扩展性

1. **插件化回调**: 支持注册多个响应处理器
2. **自定义错误处理**: 允许用户提供自定义错误处理策略
3. **配置灵活性**: 所有关键参数都应该可配置

### 监控和可观测性

1. **指标收集**: 记录成功率、平均响应时间、错误率
2. **健康检查**: 提供健康状态查询接口
3. **调试模式**: 支持详细的调试日志输出
