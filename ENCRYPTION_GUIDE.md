# 🔐 加密功能使用指南

## 概述

本指南详细介绍如何在收费中转平台中使用加密功能，确保支付数据的安全性。

## 目录

1. [快速开始](#快速开始)
2. [加密算法详解](#加密算法详解)
3. [常见使用场景](#常见使用场景)
4. [安全最佳实践](#安全最佳实践)
5. [故障排查](#故障排查)

---

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env`，并配置以下加密相关变量：

```env
# 加密密钥（至少32字符）
ENCRYPTION_KEY=your-256-bit-encryption-key-here

# HMAC密钥
HMAC_SECRET=your-hmac-secret-here

# 反馈URL密钥
FEEDBACK_URL_SECRET=your-feedback-url-secret
```

### 3. 基本使用

```typescript
import { AdvancedEncryptionService } from './encryption/advanced-encryption.service';

// 加密数据
const encrypted = AdvancedEncryptionService.encryptAES256GCM('敏感数据');

// 解密数据
const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted);

// 生成签名
const signature = AdvancedEncryptionService.generateHMAC512('请求数据');

// 验证签名
const isValid = AdvancedEncryptionService.verifyHMAC512('请求数据', signature);
```

---

## 加密算法详解

### AES-256-GCM 认证加密

**特点：**
- 提供机密性、完整性和真实性三重保护
- 使用128位随机IV（初始化向量）
- 支持关联数据（AAD）
- 自动生成认证标签（Auth Tag）

**使用场景：**
- 加密敏感支付数据
- 加密用户个人信息
- 加密交易记录

**示例：**
```typescript
// 加密
const encrypted = AdvancedEncryptionService.encryptAES256GCM(
  JSON.stringify({
    cardNumber: '4111111111111111',
    amount: 999.99
  }),
  'merchantId' // 关联数据
);

// 解密
const decrypted = AdvancedEncryptionService.decryptAES256GCM(
  encrypted,
  'merchantId'
);
```

**安全优势：**
- 防止密文篡改（认证加密）
- 防止重放攻击（时间戳验证）
- 防止长度分析（随机填充）

---

### HMAC-SHA512 消息认证码

**特点：**
- 使用SHA-512哈希算法
- 时间安全的比较函数（防止时序攻击）
- 支持自定义密钥

**使用场景：**
- API请求签名
- Webhook验证
- 数据完整性校验

**示例：**
```typescript
// 构建签名字符串
const signString = `merchantId:orderId:amount:currency:timestamp`;

// 生成签名
const signature = AdvancedEncryptionService.generateHMAC512(
  signString,
  'hmac-secret'
);

// 验证签名
const isValid = AdvancedEncryptionService.verifyHMAC512(
  signString,
  signature,
  'hmac-secret'
);
```

**安全优势：**
- 防止请求篡改
- 防止重放攻击
- 防止时序攻击

---

### PBKDF2 密钥派生

**特点：**
- 100,000次迭代（抗暴力破解）
- 256位派生密钥
- 随机盐值

**使用场景：**
- 用户密码安全存储
- 主密钥派生子密钥
- 密钥轮换

**示例：**
```typescript
// 派生密钥
const derived = AdvancedEncryptionService.deriveKey('UserPassword123!');
// 返回: { key, salt, iterations }

// 验证密码
const derived2 = AdvancedEncryptionService.deriveKey(
  'UserPassword123!',
  derived.salt
);
const isValid = derived.key === derived2.key;
```

**安全优势：**
- 抗暴力破解
- 抗彩虹表攻击
- 支持密钥轮换

---

## 常见使用场景

### 场景1: API请求签名

**需求：** 防止API请求被篡改

**实现：**
```typescript
// 客户端
const method = 'POST';
const path = '/api/payments';
const timestamp = Date.now().toString();
const body = JSON.stringify(requestBody);
const signData = `${method}:${path}:${timestamp}:${body}`;
const signature = AdvancedEncryptionService.generateHMAC512(
  signData,
  apiSecret
);

// 请求头
headers: {
  'X-Api-Key': apiKey,
  'X-Timestamp': timestamp,
  'X-Signature': signature
}

// 服务器端验证
const signData = `${method}:${path}:${timestamp}:${body}`;
const isValid = AdvancedEncryptionService.verifyHMAC512(
  signData,
  signature,
  apiSecret
);
```

**安全检查：**
- 验证签名是否有效
- 检查时间戳是否过期（5分钟有效期）
- 验证API密钥是否有效

---

### 场景2: 敏感数据加密存储

**需求：** 安全存储信用卡号、CVV等敏感信息

**实现：**
```typescript
// 加密信用卡号
const encryptedCard = AdvancedEncryptionService.encryptSensitiveField(
  '4111111111111111'
);

// 加密CVV
const encryptedCvv = AdvancedEncryptionService.encryptSensitiveField('123');

// 存储到数据库
await db.update({
  cardNumber: encryptedCard,
  cvv: encryptedCvv
});

// 读取并解密
const card = await db.get({ id: cardId });
const decryptedCard = AdvancedEncryptionService.decryptSensitiveField(
  card.cardNumber
);
```

**安全优势：**
- 自动添加随机填充（防止长度分析）
- 使用AES-256-GCM加密
- 包含完整性验证

---

### 场景3: 支付请求加密

**需求：** 安全传输支付请求数据

**实现：**
```typescript
// 加密支付请求
const encryptedRequest = AdvancedEncryptionService.encryptPaymentRequest({
  merchantId: 'M001',
  orderId: 'ORD001',
  amount: 999.99,
  currency: 'CNY',
  timestamp: Date.now(),
  signature: 'hmac_signature'
});

// 发送到服务器
const response = await fetch('/api/payments', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Encrypted': 'true'
  },
  body: JSON.stringify(encryptedRequest)
});

// 服务器解密
const decryptedRequest = AdvancedEncryptionService.decryptPaymentRequest(
  encryptedRequest
);
```

**安全检查：**
- 验证签名是否有效
- 检查时间戳是否过期
- 验证数据完整性

---

### 场景4: 反馈URL令牌

**需求：** 生成安全的支付回调URL

**实现：**
```typescript
// 生成令牌（1小时有效期）
const token = AdvancedEncryptionService.generateFeedbackToken(
  'TXN-2026-07-24-001',
  3600
);

// 生成反馈URL
const feedbackUrl = `https://payment.example.com/api/feedback/TXN-2026-07-24-001?token=${token}`;

// 验证令牌
const isValid = AdvancedEncryptionService.verifyFeedbackToken(
  token,
  'TXN-2026-07-24-001'
);
```

**安全特性：**
- 包含时间戳
- 包含随机数（nonce）
- HMAC-SHA512签名
- 绑定交易ID

---

## 安全最佳实践

### 1. 密钥管理

**DO:**
- 使用强密码（至少32字符）
- 定期轮换密钥
- 使用环境变量存储密钥
- 考虑使用HSM或KMS

**DON'T:**
- 在代码中硬编码密钥
- 将密钥提交到版本控制
- 使用弱密码
- 共享密钥

**示例：**
```typescript
// ✅ 正确：使用环境变量
const encryptionKey = process.env.ENCRYPTION_KEY;

// ❌ 错误：硬编码密钥
const encryptionKey = 'my-secret-key';
```

---

### 2. 数据传输

**DO:**
- 始终使用HTTPS
- 验证所有请求签名
- 检查时间戳防止重放攻击
- 使用关联数据（AAD）

**DON'T:**
- 使用HTTP传输敏感数据
- 跳过签名验证
- 忽略时间戳检查

**示例：**
```typescript
// ✅ 正确：验证签名和时间戳
const isValid = AdvancedEncryptionService.verifyHMAC512(data, signature);
const isExpired = Date.now() - timestamp > 300000; // 5分钟

if (!isValid || isExpired) {
  throw new Error('请求无效');
}

// ❌ 错误：跳过验证
const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted);
```

---

### 3. 数据存储

**DO:**
- 敏感数据加密存储
- 使用盐值哈希密码
- 实施访问控制
- 定期备份加密数据

**DON'T:**
- 明文存储敏感数据
- 使用弱哈希算法
- 忽略访问控制

**示例：**
```typescript
// ✅ 正确：加密存储
const encrypted = AdvancedEncryptionService.encryptSensitiveField(data);
await db.update({ data: encrypted });

// ❌ 错误：明文存储
await db.update({ data: data });
```

---

### 4. 日志记录

**DO:**
- 记录所有加密操作
- 监控异常访问模式
- 实施实时告警
- 定期安全审计

**DON'T:**
- 记录敏感数据
- 忽略异常日志
- 缺少监控

**示例：**
```typescript
// ✅ 正确：记录操作日志
logger.info('加密操作', {
  operation: 'encrypt',
  dataLength: data.length,
  timestamp: Date.now()
});

// ❌ 错误：记录敏感数据
logger.info('加密数据', { data: data });
```

---

## 故障排查

### 问题1: 解密失败

**错误信息：** `解密失败：数据可能被篡改或密钥错误`

**可能原因：**
1. 密钥不匹配
2. 数据被篡改
3. 关联数据（AAD）不匹配

**解决方案：**
```typescript
// 检查密钥
console.log('加密密钥:', process.env.ENCRYPTION_KEY);

// 检查关联数据
console.log('加密时AAD:', aad);
console.log('解密时AAD:', aad);

// 检查数据完整性
console.log('加密数据:', encrypted);
```

---

### 问题2: HMAC验证失败

**错误信息：** `签名验证失败`

**可能原因：**
1. 密钥不匹配
2. 签名算法不正确
3. 数据被篡改

**解决方案：**
```typescript
// 检查密钥
console.log('HMAC密钥:', process.env.HMAC_SECRET);

// 检查签名算法
console.log('签名算法: HMAC-SHA512');

// 检查签名数据
console.log('签名数据:', signData);
console.log('生成的签名:', signature);
```

---

### 问题3: 请求过期

**错误信息：** `请求已过期`

**可能原因：**
1. 时间戳超过5分钟
2. 服务器时间不同步

**解决方案：**
```typescript
// 检查时间戳
const requestAge = Date.now() - timestamp;
console.log('请求年龄:', requestAge, 'ms');
console.log('有效期:', 300000, 'ms');

// 检查服务器时间
console.log('服务器时间:', new Date().toISOString());
```

---

### 问题4: 反馈令牌无效

**错误信息：** `反馈令牌验证失败`

**可能原因：**
1. 令牌已过期
2. 交易ID不匹配
3. 令牌被篡改

**解决方案：**
```typescript
// 检查令牌有效期
const tokenAge = Date.now() - tokenTimestamp;
console.log('令牌年龄:', tokenAge, 'ms');
console.log('有效期:', expirySeconds * 1000, 'ms');

// 检查交易ID
console.log('令牌交易ID:', tokenTransactionId);
console.log('验证交易ID:', transactionId);
```

---

## 性能优化

### 1. 密钥缓存

```typescript
// 缓存派生密钥
const keyCache = new Map();

function getDerivedKey(password: string, salt?: string) {
  const cacheKey = `${password}:${salt}`;
  
  if (keyCache.has(cacheKey)) {
    return keyCache.get(cacheKey);
  }
  
  const derived = AdvancedEncryptionService.deriveKey(password, salt);
  keyCache.set(cacheKey, derived);
  
  return derived;
}
```

### 2. 批量处理

```typescript
// 批量加密
function encryptBatch(items: string[]) {
  return items.map(item => 
    AdvancedEncryptionService.encryptSensitiveField(item)
  );
}
```

### 3. 异步操作

```typescript
// 使用Promise.all并行处理
async function encryptParallel(items: string[]) {
  return Promise.all(
    items.map(item => 
      Promise.resolve(AdvancedEncryptionService.encryptSensitiveField(item))
    )
  );
}
```

---

## 更多资源

- [README.md](README.md) - 完整文档
- [ENCRYPTION_CHEATSHEET.md](ENCRYPTION_CHEATSHEET.md) - 快速参考卡
- [API_ENCRYPTION.md](API_ENCRYPTION.md) - API文档
- [examples/encryption-example.ts](examples/encryption-example.ts) - 示例代码