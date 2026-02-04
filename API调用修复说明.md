# API调用参数修复说明

## 问题描述

系统启动后出现"响应数据验证失败"错误:

```
ERROR: 响应数据验证失败
Error: 响应数据验证失败
at PollingService.executePoll
```

## 问题原因

1. **错误的captcha参数值**: 代码中传递`captcha: null`,但API实际需要`captcha: 'skip'`
2. **不必要的domain参数**: 当domain为null时,不应该发送这个参数

## 实际API行为

通过PowerShell测试发现:

```powershell
# 正确的API调用
$body = @{captcha='skip'} | ConvertTo-Json
Invoke-RestMethod -Uri 'https://api.tempmail.lol/v2/inbox/create' -Method Post -Body $body -ContentType 'application/json'

# 返回结果
address                    token
-------                    -----
vincenz2c6cf@kp.hush2u.com 23bmhrvbtxauw0l0ywe5ww8knrr9jgnjt9x55b
```

API返回的字段:
- `address`: 邮箱地址(不是email)
- `token`: 访问令牌

## 修复方案

### 1. 修改PollingService.ts

**位置**: `src/services/PollingService.ts` 第70行左右

**修改前**:
```typescript
const data = await this.apiClient.createInbox({
  captcha: null,
  domain: null,
});
```

**修改后**:
```typescript
const data = await this.apiClient.createInbox({
  captcha: 'skip',
  domain: null,
});
```

### 2. 修改APIClient.ts

**位置**: `src/services/APIClient.ts` 第40行左右

**修改前**:
```typescript
const response = await fetch(this.apiUrl, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    captcha: params.captcha,
    domain: params.domain,
  }),
  signal: controller.signal,
});
```

**修改后**:
```typescript
// 只在domain有值时才包含domain参数
const requestBody: any = {
  captcha: params.captcha,
};
if (params.domain) {
  requestBody.domain = params.domain;
}

const response = await fetch(this.apiUrl, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(requestBody),
  signal: controller.signal,
});
```

## 验证修复

1. 重新构建项目:
```bash
npm run build
```

2. 启动Web服务:
```bash
npm run start:web
```

3. 在Web界面点击"开始轮询"

4. 观察日志,应该看到成功的轮询结果而不是错误

## 预期结果

修复后,系统应该能够:
- 成功调用API
- 获取临时邮箱地址和token
- 保存到数据库
- 在Web界面显示结果

## 相关文件

- `src/services/PollingService.ts` - 轮询服务
- `src/services/APIClient.ts` - API客户端
- `src/services/ResponseProcessor.ts` - 响应处理器(已正确处理address字段)

## 注意事项

1. API的captcha参数必须是字符串'skip',不能是null
2. domain参数是可选的,不传时API会自动分配域名
3. API返回的是address字段,不是email字段(这个已经在之前修复)

## 测试建议

建议测试以下场景:
1. 正常轮询 - 应该成功获取邮箱
2. 连续轮询 - 应该每次都获取新的邮箱
3. 错误恢复 - 网络错误后应该能继续轮询
4. 数据库保存 - 所有邮箱应该正确保存到数据库

## 更新日期

2026-02-04
