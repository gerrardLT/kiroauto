# API字段说明

## 问题说明

临时邮箱API (https://api.tempmail.lol/v2/inbox/create) 返回的字段名称与预期不同。

## 实际API响应格式

```json
{
  "address": "katharine2af3f@1o.hush2u.com",
  "token": "2itdnrdakgfqthxourj3u8jcikdktcw2t9x0hr"
}
```

注意:
- 邮箱地址字段是 `address` 而不是 `email`
- Token字段是 `token` (正确)

## 已修复

系统已经更新以支持实际的API响应格式:

### ResponseProcessor.ts
- `validate()` 方法现在检查 `address` 字段
- `extract()` 方法优先使用 `address` 字段,兼容 `email` 字段

### APIClient.ts
- 解析响应时使用 `data.address || data.email`
- 确保向后兼容

## 测试API

使用PowerShell测试:

```powershell
$body = @{captcha=$null;domain=$null} | ConvertTo-Json
Invoke-RestMethod -Uri "https://api.tempmail.lol/v2/inbox/create" -Method Post -Body $body -ContentType "application/json"
```

响应示例:
```
address                      token
-------                      -----
katharine2af3f@1o.hush2u.com 2itdnrdakgfqthxourj3u8jcikdktcw2t9x0hr
```

## 现在可以正常使用

重新启动服务:

```bash
npm run start:web
```

系统现在可以正确解析API响应并保存到数据库了!
