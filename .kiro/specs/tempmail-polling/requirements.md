# 需求文档

## 简介

本系统实现对临时邮箱API的轮询调用功能，用于定期创建临时邮箱并处理响应数据。系统需要支持可配置的轮询间隔、错误处理和轮询控制机制。

## 术语表

- **Polling_Service**: 轮询服务，负责定期调用临时邮箱API
- **API_Client**: API客户端，负责发送HTTP请求到临时邮箱API
- **Error_Handler**: 错误处理器，负责处理API调用失败的情况
- **Polling_Controller**: 轮询控制器，负责启动和停止轮询操作
- **Response_Processor**: 响应处理器，负责处理API返回的数据
- **Interval_Manager**: 间隔管理器，负责管理轮询时间间隔

## 需求

### 需求 1: API调用

**用户故事:** 作为系统，我需要能够调用临时邮箱API，以便创建临时邮箱账户。

#### 验收标准

1. WHEN 发起API请求时，THE API_Client SHALL 向 https://api.tempmail.lol/v2/inbox/create 发送POST请求
2. WHEN 构建请求时，THE API_Client SHALL 在请求体中包含 captcha 和 domain 参数
3. WHEN 接收到响应时，THE API_Client SHALL 验证响应状态码为201
4. WHEN API返回成功响应时，THE API_Client SHALL 提取响应数据并返回给调用者
5. IF API返回非201状态码，THEN THE API_Client SHALL 抛出包含状态码和错误信息的异常

### 需求 2: 轮询机制

**用户故事:** 作为系统，我需要定期轮询API，以便持续获取新的临时邮箱。

#### 验收标准

1. WHEN 轮询启动时，THE Polling_Service SHALL 立即执行第一次API调用
2. WHILE 轮询处于活动状态，THE Polling_Service SHALL 按照配置的时间间隔重复调用API
3. WHEN 完成一次API调用后，THE Polling_Service SHALL 等待指定的时间间隔后再执行下一次调用
4. WHEN 轮询间隔时间到达时，THE Polling_Service SHALL 触发新的API调用
5. THE Polling_Service SHALL 在每次轮询迭代之间保持独立性

### 需求 3: 轮询控制

**用户故事:** 作为用户，我需要能够启动和停止轮询，以便控制系统的运行状态。

#### 验收标准

1. WHEN 调用启动方法时，THE Polling_Controller SHALL 开始轮询操作
2. WHEN 调用停止方法时，THE Polling_Controller SHALL 立即停止轮询操作
3. WHEN 轮询已经在运行时，THE Polling_Controller SHALL 拒绝重复启动请求
4. WHEN 轮询未运行时，THE Polling_Controller SHALL 拒绝停止请求
5. WHEN 停止轮询时，THE Polling_Controller SHALL 取消所有待执行的轮询任务
6. THE Polling_Controller SHALL 提供查询当前轮询状态的方法

### 需求 4: 间隔配置

**用户故事:** 作为用户，我需要能够配置轮询间隔，以便根据实际需求调整轮询频率。

#### 验收标准

1. WHEN 初始化系统时，THE Interval_Manager SHALL 接受轮询间隔配置参数
2. THE Interval_Manager SHALL 验证轮询间隔为正数
3. IF 提供的轮询间隔小于或等于0，THEN THE Interval_Manager SHALL 抛出配置错误异常
4. WHEN 未提供轮询间隔时，THE Interval_Manager SHALL 使用默认值60秒
5. THE Interval_Manager SHALL 支持以秒为单位的时间间隔配置

### 需求 5: 错误处理

**用户故事:** 作为系统，我需要妥善处理各种错误情况，以便保证系统的稳定性和可靠性。

#### 验收标准

1. WHEN API调用失败时，THE Error_Handler SHALL 记录错误详情
2. WHEN 网络错误发生时，THE Error_Handler SHALL 捕获异常并继续下一次轮询
3. WHEN API返回错误响应时，THE Error_Handler SHALL 记录响应状态码和错误消息
4. WHEN 连续失败次数超过阈值时，THE Error_Handler SHALL 触发告警通知
5. IF 发生致命错误，THEN THE Error_Handler SHALL 停止轮询并通知用户
6. THE Error_Handler SHALL 为每种错误类型提供不同的处理策略

### 需求 6: 响应处理

**用户故事:** 作为系统，我需要处理API返回的数据，以便将临时邮箱信息提供给后续流程。

#### 验收标准

1. WHEN 接收到API响应时，THE Response_Processor SHALL 解析JSON格式的响应体
2. WHEN 解析响应数据时，THE Response_Processor SHALL 提取邮箱地址、令牌等关键信息
3. WHEN 响应数据格式不正确时，THE Response_Processor SHALL 抛出解析错误异常
4. THE Response_Processor SHALL 验证响应数据包含必需的字段
5. WHEN 处理完响应后，THE Response_Processor SHALL 将数据传递给注册的回调函数或存储系统

### 需求 7: 日志记录

**用户故事:** 作为开发者，我需要详细的日志记录，以便监控系统运行状态和排查问题。

#### 验收标准

1. WHEN 轮询启动时，THE Polling_Service SHALL 记录启动时间和配置信息
2. WHEN 执行API调用时，THE Polling_Service SHALL 记录请求时间戳
3. WHEN 接收到响应时，THE Polling_Service SHALL 记录响应状态和耗时
4. WHEN 发生错误时，THE Polling_Service SHALL 记录错误级别日志和堆栈信息
5. WHEN 轮询停止时，THE Polling_Service SHALL 记录停止时间和运行统计信息
6. THE Polling_Service SHALL 支持不同的日志级别配置

### 需求 8: 资源管理

**用户故事:** 作为系统，我需要合理管理资源，以便避免内存泄漏和资源耗尽。

#### 验收标准

1. WHEN 轮询停止时，THE Polling_Service SHALL 释放所有占用的定时器资源
2. WHEN HTTP请求完成时，THE API_Client SHALL 关闭网络连接
3. THE Polling_Service SHALL 限制同时进行的API请求数量为1
4. WHEN 系统关闭时，THE Polling_Service SHALL 优雅地终止所有正在进行的操作
5. THE Polling_Service SHALL 避免创建不必要的对象实例
