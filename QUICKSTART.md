# ⚡ 快速入门指南

## 5分钟快速上手

本指南帮助您快速了解和使用收费中转平台的加密功能。

---

## 1. 安装和配置

### 安装依赖

```bash
npm install
```

### 配置环境变量

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑环境变量（修改以下关键配置）
```

**必须修改的配置：**
```env
ENCRYPTION_KEY=your-256-bit-encryption-key-here
HMAC_SECRET=your-hmac-secret-here
```

**生成安全密钥：**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 2. 运行加密测试

```bash
# 编译项目
npm run build

# 运行加密测试
npm run test:encryption
```

**预期输出：**
```
🔐 开始加密功能测试...
✅ 所有加密测试通过！
```

---

## 3. 基本使用示例

### 加密敏感数据

```typescript
import { AdvancedEncryptionService } from './encryption/advanced-encryption.service';

// 加密信用卡号
const encrypted = AdvancedEncryptionService.encryptSensitiveField('4111111111111111');
console.log('加密后:', encrypted);

// 解密
const decrypted = AdvancedEncryptionService.decryptSensitiveField(encrypted);
console.log('解密后:', decrypted);
```

### 生成请求签名

```typescript
// 构建签名数据
const signData = 'merchantId:orderId:amount:currency:timestamp';

// 生成签名
const signature = AdvancedEncryptionService.generateHMAC512(signData);
console.log('签名:', signature);

// 验证签名
const isValid = AdvancedEncryptionService.verifyHMAC512(signData, signature);
console.log('签名有效:', isValid);
```

### 生成安全令牌

```typescript
// 生成API密钥
const apiKey = AdvancedEncryptionService.generateSecureToken(32);
console.log('API密钥:', apiKey);

// 生成动态验证码
const otp = AdvancedEncryptionService.generateTOTP('JBSWY3DPEHPK3PXP');
console.log('动态验证码:', otp);
```

---

## 4. 启动服务

```bash
# 开发模式
npm run dev

# 生产模式
npm run build
npm run start
```

**访问健康检查：**
```bash
curl http://localhost:3000/api/health
```

---

## 5. API使用示例

### 发起支付请求

```bash
curl -X POST http://localhost:3000/api/payments \
  -H "Content-Type: application/json" \
  -d '{
    "merchantId": "M001",
    "orderId": "ORD001",
    "amount": 999.99,
    "currency": "CNY",
    "description": "商品购买",
    "customerEmail": "user@example.com",
    "callbackUrl": "https://example.com/callback",
    "timestamp": 1784904800,
    "signature": "hmac_signature"
  }'
```

### 查询支付状态

```bash
curl http://localhost:3000/api/payments/transaction-id/status
```

---

## 6. 加密功能速查

| 功能 | 代码 | 说明 |
|------|------|------|
| AES-256-GCM加密 | `encryptAES256GCM(data, aad)` | 认证加密 |
| AES-256-GCM解密 | `decryptAES256GCM(encrypted, aad)` | 解密验证 |
| HMAC签名 | `generateHMAC512(data, secret)` | 生成签名 |
| HMAC验证 | `verifyHMAC512(data, signature, secret)` | 验证签名 |
| 敏感字段加密 | `encryptSensitiveField(value)` | 自动填充 |
| 敏感字段解密 | `decryptSensitiveField(encrypted)` | 解密验证 |
| 安全令牌 | `generateSecureToken(length)` | 随机令牌 |
| TOTP生成 | `generateTOTP(secret)` | 动态验证码 |
| 密钥派生 | `deriveKey(password, salt)` | PBKDF2 |
| 反馈令牌 | `generateFeedbackToken(txnId, expiry)` | URL令牌 |

---

## 7. 安全检查清单

- [ ] 使用HTTPS
- [ ] 修改默认密钥
- [ ] 配置IP白名单
- [ ] 启用速率限制
- [ ] 验证所有签名
- [ ] 检查时间戳
- [ ] 记录安全日志
- [ ] 定期轮换密钥

---

## 8. 常见问题

### Q: 如何生成安全的密钥？
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Q: 如何验证签名？
```typescript
const isValid = AdvancedEncryptionService.verifyHMAC512(data, signature, secret);
```

### Q: 如何防止重放攻击？
- 使用时间戳验证（5分钟有效期）
- 使用一次性令牌
- 验证请求签名

### Q: 如何加密敏感数据？
```typescript
const encrypted = AdvancedEncryptionService.encryptSensitiveField(data);
```

---

## 9. 下一步

- 📖 阅读 [完整文档](README.md)
- 🔐 学习 [加密使用指南](ENCRYPTION_GUIDE.md)
- 🚀 查看 [部署指南](DEPLOYMENT_GUIDE.md)
- 📚 参考 [API文档](API_ENCRYPTION.md)

---

## 10. 获取帮助

- 查看 [故障排查](README.md#故障排查)
- 阅读 [加密测试报告](ENCRYPTION_TEST_REPORT.md)
- 参考 [快速参考卡](ENCRYPTION_CHEATSHEET.md)