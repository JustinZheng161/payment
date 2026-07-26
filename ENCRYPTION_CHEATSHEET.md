# 🔐 加密功能快速参考卡

## 常用加密操作

### 1. AES-256-GCM 加密/解密

```typescript
import { AdvancedEncryptionService } from './encryption/advanced-encryption.service';

// 加密
const encrypted = AdvancedEncryptionService.encryptAES256GCM(
  '敏感数据',
  'merchantId' // 可选：关联数据
);
// 返回: { iv, encrypted, authTag, algorithm, timestamp }

// 解密
const decrypted = AdvancedEncryptionService.decryptAES256GCM(
  encrypted,
  'merchantId' // 必须与加密时相同
);
```

### 2. HMAC-SHA512 签名

```typescript
// 生成签名
const signature = AdvancedEncryptionService.generateHMAC512(
  '请求数据',
  '密钥' // 可选
);

// 验证签名
const isValid = AdvancedEncryptionService.verifyHMAC512(
  '请求数据',
  signature,
  '密钥' // 可选
);
```

### 3. 敏感字段加密

```typescript
// 加密（自动添加随机填充）
const encrypted = AdvancedEncryptionService.encryptSensitiveField(
  '4111111111111111' // 信用卡号
);

// 解密
const decrypted = AdvancedEncryptionService.decryptSensitiveField(encrypted);
```

### 4. 安全令牌生成

```typescript
// 生成随机令牌（默认64字节）
const token = AdvancedEncryptionService.generateSecureToken();

// 生成指定长度令牌（32字节）
const apiKey = AdvancedEncryptionService.generateSecureToken(32);

// 生成动态验证码（TOTP）
const otp = AdvancedEncryptionService.generateTOTP('密钥');
```

### 5. 密码安全存储

```typescript
// 派生密钥（不可逆）
const derived = AdvancedEncryptionService.deriveKey('用户密码');
// 返回: { key, salt, iterations }

// 验证密码
const derived2 = AdvancedEncryptionService.deriveKey(
  '用户密码',
  derived.salt
);
const isValid = derived.key === derived2.key;
```

### 6. 反馈令牌

```typescript
// 生成令牌（1小时有效期）
const token = AdvancedEncryptionService.generateFeedbackToken(
  '交易ID',
  3600 // 秒
);

// 验证令牌
const isValid = AdvancedEncryptionService.verifyFeedbackToken(
  token,
  '交易ID'
);
```

### 7. 数据完整性校验

```typescript
// 计算数据指纹
const fingerprint = AdvancedEncryptionService.calculateFingerprint('数据');

// 验证数据完整性
const isValid = AdvancedEncryptionService.calculateFingerprint('数据') === fingerprint;
```

## 常用场景

### API请求签名

```typescript
// 客户端签名
const method = 'POST';
const path = '/api/payments';
const timestamp = Date.now().toString();
const body = JSON.stringify(requestBody);
const signData = `${method}:${path}:${timestamp}:${body}`;
const signature = AdvancedEncryptionService.generateHMAC512(signData, apiSecret);

// 请求头
headers: {
  'X-Api-Key': apiKey,
  'X-Timestamp': timestamp,
  'X-Signature': signature
}
```

### 支付数据加密

```typescript
// 加密支付请求
const encrypted = AdvancedEncryptionService.encryptPaymentRequest({
  merchantId: 'M001',
  orderId: 'ORD001',
  amount: 999.99,
  currency: 'CNY',
  timestamp: Date.now(),
  signature: 'hmac_signature'
});
```

### 信用卡信息加密

```typescript
// 加密信用卡号
const encryptedCard = AdvancedEncryptionService.encryptSensitiveField('4111111111111111');

// 加密CVV
const encryptedCvv = AdvancedEncryptionService.encryptSensitiveField('123');

// 存储到数据库
await db.update({
  cardNumber: encryptedCard,
  cvv: encryptedCvv
});
```

## 安全检查清单

- [ ] 使用HTTPS传输所有加密数据
- [ ] 定期轮换加密密钥
- [ ] 使用强密码和安全的密钥
- [ ] 验证所有请求签名
- [ ] 检查时间戳防止重放攻击
- [ ] 使用关联数据（AAD）增强安全性
- [ ] 记录所有加密操作日志
- [ ] 监控异常访问模式

## 算法选择指南

| 场景 | 推荐算法 | 原因 |
|------|---------|------|
| 数据加密 | AES-256-GCM | 高性能、认证加密 |
| 请求签名 | HMAC-SHA512 | 快速、安全 |
| 密码存储 | PBKDF2 | 抗暴力破解 |
| 密钥交换 | RSA-4096 | 行业标准 |
| 令牌生成 | crypto.randomBytes | 加密安全 |

## 错误处理

```typescript
try {
  const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted, aad);
} catch (error) {
  if (error.message.includes('解密失败')) {
    // 数据可能被篡改
    console.error('数据完整性验证失败');
  }
}
```

## 性能优化

1. **密钥缓存**：缓存派生密钥，避免重复计算
2. **批量处理**：支持批量数据加密
3. **异步操作**：使用异步加密操作
4. **硬件加速**：利用CPU的AES-NI指令集

## 常见问题

### Q: 为什么使用AES-256-GCM而不是AES-256-CBC？
A: GCM提供认证加密（AEAD），同时保证机密性、完整性和真实性，而CBC只提供机密性。

### Q: 为什么使用HMAC-SHA512而不是HMAC-SHA256？
A: SHA-512提供更高的安全性和性能（在64位系统上）。

### Q: 为什么使用PBKDF2而不是bcrypt？
A: PBKDF2是NIST推荐的标准，且Node.js原生支持。

### Q: 如何防止重放攻击？
A: 使用时间戳验证（5分钟有效期）和一次性令牌。

### Q: 如何安全存储加密密钥？
A: 使用环境变量、硬件安全模块（HSM）或密钥管理服务（KMS）。

## 更多资源

- [完整文档](README.md)
- [加密测试](src/encryption/encryption.test.ts)
- [示例代码](examples/encryption-example.ts)