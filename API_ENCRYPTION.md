# 🔐 加密API文档

## 概述

收费中转平台提供完整的加密API，用于保护敏感支付数据。所有加密操作都使用Node.js原生crypto模块，确保最高安全级别。

## 加密服务API

### AdvancedEncryptionService

#### 1. AES-256-GCM 认证加密

##### `encryptAES256GCM(plaintext: string, associatedData?: string): EncryptedData`

加密数据，提供机密性、完整性和真实性保护。

**参数：**
- `plaintext` (string): 要加密的明文数据
- `associatedData` (string, 可选): 关联数据（AAD），用于额外完整性保护

**返回值：**
```typescript
interface EncryptedData {
  iv: string;          // Base64编码的初始化向量
  encrypted: string;   // Base64编码的密文
  authTag: string;     // Base64编码的认证标签
  algorithm: string;   // 加密算法（aes-256-gcm）
  timestamp: number;   // 加密时间戳
}
```

**示例：**
```typescript
const encrypted = AdvancedEncryptionService.encryptAES256GCM(
  '敏感支付数据',
  'merchantId'
);
```

**安全特性：**
- 使用128位随机IV
- 支持关联数据（AAD）
- 自动生成认证标签
- 防止密文篡改

---

##### `decryptAES256GCM(encryptedData: EncryptedData, associatedData?: string): string`

解密数据并验证完整性。

**参数：**
- `encryptedData` (EncryptedData): 加密数据对象
- `associatedData` (string, 可选): 关联数据（必须与加密时相同）

**返回值：**
- `string`: 解密后的明文数据

**异常：**
- 如果数据被篡改或密钥错误，抛出错误

**示例：**
```typescript
const decrypted = AdvancedEncryptionService.decryptAES256GCM(
  encrypted,
  'merchantId'
);
```

---

#### 2. HMAC-SHA512 消息认证码

##### `generateHMAC512(data: string, secret?: string): string`

生成HMAC-SHA512签名。

**参数：**
- `data` (string): 要签名的数据
- `secret` (string, 可选): 签名密钥（默认使用环境变量HMAC_SECRET）

**返回值：**
- `string`: 十六进制编码的签名

**示例：**
```typescript
const signature = AdvancedEncryptionService.generateHMAC512(
  'merchantId:orderId:amount:currency:timestamp',
  'hmac-secret'
);
```

---

##### `verifyHMAC512(data: string, signature: string, secret?: string): boolean`

验证HMAC-SHA512签名。

**参数：**
- `data` (string): 原始数据
- `signature` (string): 要验证的签名
- `secret` (string, 可选): 签名密钥

**返回值：**
- `boolean`: 签名是否有效

**安全特性：**
- 使用时间安全的比较函数（防止时序攻击）
- 自动检查签名长度

**示例：**
```typescript
const isValid = AdvancedEncryptionService.verifyHMAC512(
  'merchantId:orderId:amount:currency:timestamp',
  signature,
  'hmac-secret'
);
```

---

#### 3. 敏感字段加密

##### `encryptSensitiveField(value: string): string`

加密敏感字段（如信用卡号、密码等）。

**参数：**
- `value` (string): 要加密的敏感数据

**返回值：**
- `string`: JSON格式的加密数据

**安全特性：**
- 自动添加随机填充（防止长度分析）
- 使用AES-256-GCM加密
- 包含完整性验证

**示例：**
```typescript
const encryptedCard = AdvancedEncryptionService.encryptSensitiveField(
  '4111111111111111'
);
```

---

##### `decryptSensitiveField(encryptedValue: string): string`

解密敏感字段。

**参数：**
- `encryptedValue` (string): JSON格式的加密数据

**返回值：**
- `string`: 解密后的原始数据

**异常：**
- 如果数据完整性验证失败，抛出错误

**示例：**
```typescript
const decryptedCard = AdvancedEncryptionService.decryptSensitiveField(
  encryptedCard
);
```

---

#### 4. 安全令牌生成

##### `generateSecureToken(length?: number): string`

生成加密安全的随机令牌。

**参数：**
- `length` (number, 可选): 令牌长度（字节），默认64

**返回值：**
- `string`: 十六进制编码的随机令牌

**示例：**
```typescript
// 生成64字节令牌（128个十六进制字符）
const token = AdvancedEncryptionService.generateSecureToken();

// 生成32字节令牌
const apiKey = AdvancedEncryptionService.generateSecureToken(32);
```

---

##### `generateTOTP(secret: string, timeStep?: number): string`

生成时间基础的一次性密码（TOTP）。

**参数：**
- `secret` (string): TOTP密钥
- `timeStep` (number, 可选): 时间步长（秒），默认30

**返回值：**
- `string`: 6位数字验证码

**示例：**
```typescript
const otp = AdvancedEncryptionService.generateTOTP('JBSWY3DPEHPK3PXP');
// 返回: "123456"
```

---

#### 5. 密钥派生

##### `deriveKey(password: string, salt?: string): DerivedKey`

使用PBKDF2派生密钥。

**参数：**
- `password` (string): 用户密码
- `salt` (string, 可选): 盐值（十六进制），默认自动生成

**返回值：**
```typescript
interface DerivedKey {
  key: string;        // 派生密钥（十六进制）
  salt: string;       // 盐值（十六进制）
  iterations: number; // 迭代次数
}
```

**安全特性：**
- 100,000次迭代（抗暴力破解）
- 256位派生密钥
- 随机盐值

**示例：**
```typescript
// 派生密钥
const derived = AdvancedEncryptionService.deriveKey('UserPassword123!');

// 使用相同盐值派生（用于密码验证）
const derived2 = AdvancedEncryptionService.deriveKey(
  'UserPassword123!',
  derived.salt
);
```

---

#### 6. 反馈令牌

##### `generateFeedbackToken(transactionId: string, expirySeconds: number): string`

生成安全的反馈URL令牌。

**参数：**
- `transactionId` (string): 交易ID
- `expirySeconds` (number): 有效期（秒）

**返回值：**
- `string`: Base64URL编码的令牌

**安全特性：**
- 包含时间戳
- 包含随机数（nonce）
- HMAC-SHA512签名
- 绑定交易ID

**示例：**
```typescript
const token = AdvancedEncryptionService.generateFeedbackToken(
  'TXN-2026-07-24-001',
  3600 // 1小时
);
```

---

##### `verifyFeedbackToken(token: string, transactionId: string): boolean`

验证反馈URL令牌。

**参数：**
- `token` (string): Base64URL编码的令牌
- `transactionId` (string): 交易ID

**返回值：**
- `boolean`: 令牌是否有效

**验证内容：**
- 签名验证
- 交易ID匹配
- 过期时间检查

**示例：**
```typescript
const isValid = AdvancedEncryptionService.verifyFeedbackToken(
  token,
  'TXN-2026-07-24-001'
);
```

---

#### 7. 支付请求加密

##### `encryptPaymentRequest(request: PaymentRequest): EncryptedPaymentRequest`

加密整个支付请求。

**参数：**
```typescript
interface PaymentRequest {
  merchantId: string;
  orderId: string;
  amount: number;
  currency: string;
  description: string;
  customerEmail: string;
  callbackUrl: string;
  timestamp: number;
  signature: string;
}
```

**返回值：**
```typescript
interface EncryptedPaymentRequest {
  encryptedData: EncryptedData;
  signature: string;
  keyId: string;
  timestamp: number;
  version: string;
}
```

**示例：**
```typescript
const encrypted = AdvancedEncryptionService.encryptPaymentRequest({
  merchantId: 'M001',
  orderId: 'ORD001',
  amount: 999.99,
  currency: 'CNY',
  description: '商品购买',
  customerEmail: 'user@example.com',
  callbackUrl: 'https://example.com/callback',
  timestamp: Date.now(),
  signature: 'hmac_signature'
});
```

---

##### `decryptPaymentRequest(encryptedRequest: EncryptedPaymentRequest): PaymentRequest`

解密并验证支付请求。

**参数：**
- `encryptedRequest` (EncryptedPaymentRequest): 加密的支付请求

**返回值：**
- `PaymentRequest`: 解密后的支付请求

**验证内容：**
- 签名验证
- 时间戳验证（5分钟有效期）

**异常：**
- 签名验证失败
- 请求已过期

**示例：**
```typescript
const decrypted = AdvancedEncryptionService.decryptPaymentRequest(encrypted);
```

---

#### 8. 数据完整性校验

##### `calculateFingerprint(data: string): string`

计算数据指纹（SHA-512 + 密钥）。

**参数：**
- `data` (string): 要计算指纹的数据

**返回值：**
- `string`: 十六进制编码的数据指纹

**示例：**
```typescript
const fingerprint = AdvancedEncryptionService.calculateFingerprint(
  JSON.stringify({ orderId: 'ORD001', amount: 999.99 })
);
```

---

##### `secureCompare(a: string, b: string): boolean`

安全比较两个字符串（防止时序攻击）。

**参数：**
- `a` (string): 第一个字符串
- `b` (string): 第二个字符串

**返回值：**
- `boolean`: 字符串是否相等

**示例：**
```typescript
const isEqual = AdvancedEncryptionService.secureCompare(
  signature1,
  signature2
);
```

---

## 加密中间件API

### EncryptionMiddleware

#### `decryptRequest()`

请求解密中间件，自动解密加密的请求体。

**使用：**
```typescript
app.post('/api/payments',
  EncryptionMiddleware.decryptRequest(),
  PaymentController.processPayment
);
```

**请求头：**
```http
X-Encrypted: true
X-Key-Id: key_identifier
X-Timestamp: 1784904800000
X-Signature: hmac_signature
```

---

#### `encryptResponse()`

响应加密中间件，自动加密响应数据。

**使用：**
```typescript
app.post('/api/payments',
  EncryptionMiddleware.decryptRequest(),
  EncryptionMiddleware.encryptResponse(),
  PaymentController.processPayment
);
```

**请求头：**
```http
X-Accept-Encryption: true
```

---

#### `verifyApiKey()`

API密钥验证中间件。

**使用：**
```typescript
app.post('/api/payments',
  EncryptionMiddleware.verifyApiKey(),
  PaymentController.processPayment
);
```

**请求头：**
```http
X-Api-Key: your_api_key
X-Api-Secret: your_api_secret
X-Timestamp: 1784904800000
X-Signature: generated_signature
X-Merchant-Id: M001
```

---

## 错误处理

### 常见错误

| 错误信息 | 原因 | 解决方案 |
|---------|------|---------|
| `解密失败：数据可能被篡改或密钥错误` | 数据被篡改或密钥不匹配 | 检查密钥和数据完整性 |
| `请求签名验证失败` | HMAC签名不匹配 | 检查签名算法和密钥 |
| `请求已过期` | 时间戳超过5分钟 | 重新发起请求 |
| `支付请求签名验证失败` | 支付请求签名无效 | 检查签名生成逻辑 |

### 错误处理示例

```typescript
try {
  const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted, aad);
} catch (error) {
  if (error.message.includes('解密失败')) {
    // 数据可能被篡改
    logger.error('数据完整性验证失败', {
      error: error.message,
      encryptedData: encrypted
    });
    
    // 返回错误响应
    res.status(400).json({
      success: false,
      error: '数据验证失败'
    });
  }
}
```

## 安全建议

1. **密钥管理**
   - 使用强密码（至少32字符）
   - 定期轮换密钥
   - 使用环境变量存储密钥
   - 考虑使用HSM或KMS

2. **数据传输**
   - 始终使用HTTPS
   - 验证所有请求签名
   - 检查时间戳防止重放攻击

3. **数据存储**
   - 敏感数据加密存储
   - 使用盐值哈希密码
   - 定期备份加密数据

4. **日志记录**
   - 记录所有加密操作
   - 监控异常访问模式
   - 实施实时告警

## 性能优化

1. **密钥缓存**
   - 缓存派生密钥，避免重复计算
   - 使用内存缓存（如Redis）

2. **批量处理**
   - 支持批量数据加密
   - 减少函数调用开销

3. **异步操作**
   - 使用异步加密操作
   - 避免阻塞事件循环

4. **硬件加速**
   - 利用CPU的AES-NI指令集
   - 使用Node.js原生crypto模块

## 更多资源

- [README.md](README.md) - 完整文档
- [ENCRYPTION_CHEATSHEET.md](ENCRYPTION_CHEATSHEET.md) - 快速参考卡
- [examples/encryption-example.ts](examples/encryption-example.ts) - 示例代码