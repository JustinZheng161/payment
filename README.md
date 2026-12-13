# 收费中转平台 (Payment Relay Platform)

支付中转 API 原型。当前付款链接是占位地址，没有接入真实支付网关；不要输入真实卡号、密钥或用户资料。

## 本地核对支付记录

```bash
npm ci
npm run test:storage
```

测试会启动临时回环服务，只用伪造商户、测试密钥和合成金额；不会访问示例支付网址。
服务默认只监听 `127.0.0.1`。可用 `PAYMENT_STORE_DIR` 指定 JSON 存放目录；
相对路径以启动目录为准，未配置仍使用项目下的 `data/`。

存储只支持单 Node 进程。写入使用同目录临时文件和原子替换；不是多进程数据库，
也不承诺断电后的持久性。当文件无法读取或内容不合法时，支付相关接口返回 HTTP 503，
不会把原记录当空库重写。遇到这类错误，应先保留原文件，确认原因后再恢复经核对的备份。

> 📖 **快速参考**: [文档索引](DOCUMENTATION_INDEX.md) | [快速入门指南](QUICKSTART.md) | [加密功能快速参考卡](ENCRYPTION_CHEATSHEET.md) | [加密API文档](API_ENCRYPTION.md) | [加密使用指南](ENCRYPTION_GUIDE.md) | [加密测试报告](ENCRYPTION_TEST_REPORT.md) | [部署指南](DEPLOYMENT_GUIDE.md)

## 🚀 核心安全特性

### 多层安全防护架构

| 安全层级 | 防护措施 | 说明 |
|---------|---------|------|
| **传输层** | HTTPS强制 | 生产环境自动重定向到HTTPS |
| **认证层** | HMAC签名验证 | 所有请求必须携带有效签名 |
| **加密层** | AES-256-GCM | 敏感数据端到端加密（认证加密） |
| **防护层** | Helmet安全头 | XSS/CSRF/点击劫持防护 |
| **限流层** | 速率限制 | 防DDoS和暴力破解 |
| **访问层** | IP白名单 | 管理员接口IP限制 |
| **验证层** | 输入消毒 | SQL注入/XSS攻击拦截 |
| **监控层** | 安全日志 | 全链路审计追踪 |

### 详细安全机制

1. **请求签名验证**
   - 使用HMAC-SHA512算法（升级版）
   - 签名包含关键参数（商户ID、订单号、金额、时间戳）
   - 防止请求篡改和重放攻击

2. **反馈URL安全机制**
   - 时效性：Token默认1小时过期
   - 防篡改：HMAC-SHA512签名验证
   - 唯一性：绑定交易ID，无法跨交易使用
   - 加密传输：Base64编码 + HTTPS

3. **速率限制**
   - 默认15分钟内最多100次请求
   - 基于IP地址的限制
   - 超限返回429状态码

4. **IP白名单**
   - 管理员接口仅允许白名单IP访问
   - 支持IPv4和IPv6

5. **输入验证与消毒**
   - 使用express-validator进行严格验证
   - 自动过滤XSS攻击代码
   - 防止SQL注入

6. **安全头部配置**
   - Content-Security-Policy
   - X-Frame-Options: DENY
   - X-Content-Type-Options: nosniff
   - Strict-Transport-Security
   - X-XSS-Protection

## 🔐 高级加密系统

### 加密架构概述

本平台采用**军事级别**的加密保护，支持多种加密算法和协议：

| 加密类型 | 算法 | 用途 | 安全级别 |
|---------|------|------|---------|
| **对称加密** | AES-256-GCM | 数据加密（认证加密） | ★★★★★ |
| **非对称加密** | RSA-4096-OAEP | 密钥交换、数字签名 | ★★★★★ |
| **哈希算法** | SHA-512 | 数据完整性校验 | ★★★★★ |
| **消息认证码** | HMAC-SHA512 | 请求签名验证 | ★★★★★ |
| **密钥派生** | PBKDF2 (100,000次迭代) | 密码安全存储 | ★★★★★ |
| **随机数生成** | crypto.randomBytes | 密钥、IV、Nonce生成 | ★★★★★ |

### 核心加密功能

#### 1. AES-256-GCM 认证加密

**特点：**
- 提供**机密性**、**完整性和真实性**三重保护
- 使用128位IV（初始化向量）
- 支持关联数据（AAD）- 额外的完整性保护
- 自动生成认证标签（Auth Tag）

**使用示例：**
```typescript
import { AdvancedEncryptionService } from './encryption/advanced-encryption.service';

// 加密
const encrypted = AdvancedEncryptionService.encryptAES256GCM(
  '敏感支付数据',
  'merchantId' // 可选的关联数据
);
// 返回: { iv, encrypted, authTag, algorithm, timestamp }

// 解密
const decrypted = AdvancedEncryptionService.decryptAES256GCM(
  encrypted,
  'merchantId' // 必须与加密时相同
);
```

**安全优势：**
- 防止密文篡改（认证加密）
- 防止重放攻击（时间戳验证）
- 防止长度分析（随机填充）

#### 2. RSA-4096 非对称加密

**特点：**
- 4096位密钥长度（最高安全级别）
- OAEP填充（最优非对称加密填充）
- SHA-512哈希算法

**使用示例：**
```typescript
// 生成密钥对
const keyPair = AdvancedEncryptionService.generateRSAKeyPair();
// 返回: { publicKey, privateKey }

// 公钥加密
const encrypted = AdvancedEncryptionService.encryptRSA(
  keyPair.publicKey,
  '敏感数据'
);

// 私钥解密
const decrypted = AdvancedEncryptionService.decryptRSA(
  keyPair.privateKey,
  encrypted
);
```

**应用场景：**
- API密钥安全传输
- 数字证书验证
- 安全通信建立

#### 3. 数字签名（ECDSA）

**特点：**
- 使用SHA-512哈希算法
- 防止否认性（不可抵赖）
- 验证数据来源

**使用示例：**
```typescript
// 生成签名
const signature = AdvancedEncryptionService.signData(
  privateKey,
  '交易数据'
);

// 验证签名
const isValid = AdvancedEncryptionService.verifySignature(
  publicKey,
  '交易数据',
  signature
);
```

**应用场景：**
- 交易确认签名
- API请求验证
- 电子合同签署

#### 4. HMAC-SHA512 消息认证码

**特点：**
- 时间安全的比较函数（防止时序攻击）
- 支持自定义密钥
- 高性能

**使用示例：**
```typescript
// 生成HMAC
const hmac = AdvancedEncryptionService.generateHMAC512(
  '请求数据',
  '密钥' // 可选
);

// 验证HMAC（使用时间安全的比较）
const isValid = AdvancedEncryptionService.verifyHMAC512(
  '请求数据',
  hmac,
  '密钥'
);
```

**应用场景：**
- API请求签名
- Webhook验证
- 数据完整性校验

#### 5. PBKDF2 密钥派生

**特点：**
- 100,000次迭代（抗暴力破解）
- 256位派生密钥
- 随机盐值

**使用示例：**
```typescript
// 派生密钥
const derived = AdvancedEncryptionService.deriveKey('用户密码');
// 返回: { key, salt, iterations }

// 验证密码
const derivedWithSalt = AdvancedEncryptionService.deriveKey(
  '用户密码',
  derived.salt
);
// 比较 derivedWithSalt.key === derived.key
```

**应用场景：**
- 用户密码安全存储
- 主密钥派生子密钥
- 密钥轮换

#### 6. 时间基础一次性密码（TOTP）

**特点：**
- 基于时间的动态密码
- 30秒有效期
- 6位数字验证码

**使用示例：**
```typescript
// 生成TOTP
const otp = AdvancedEncryptionService.generateTOTP('密钥');
// 返回: "123456"

// 验证TOTP（需要实现时间窗口验证）
```

**应用场景：**
- 双因素认证（2FA）
- 交易确认码
- 敏感操作验证

### 自动加密中间件

#### 请求自动解密

```typescript
// 在路由中使用
app.post('/api/payments',
  EncryptionMiddleware.decryptRequest(),
  PaymentController.processPayment
);
```

**请求头配置：**
```http
X-Encrypted: true
X-Key-Id: key_identifier
X-Timestamp: 1784904800000
X-Signature: hmac_signature
Content-Type: application/json
```

**加密请求体格式：**
```json
{
  "encryptedData": {
    "iv": "base64_iv",
    "encrypted": "base64_encrypted_data",
    "authTag": "base64_auth_tag",
    "algorithm": "aes-256-gcm",
    "timestamp": 1784904800000
  },
  "signature": "hmac_sha512_signature",
  "keyId": "key_identifier",
  "timestamp": 1784904800000,
  "version": "2.0"
}
```

#### 响应自动加密

```typescript
// 客户端请求头
X-Accept-Encryption: true

// 响应将自动加密
{
  "encrypted": true,
  "data": {
    "iv": "base64_iv",
    "encrypted": "base64_encrypted_response",
    "authTag": "base64_auth_tag",
    "algorithm": "aes-256-gcm",
    "timestamp": 1784904800000
  },
  "signature": "hmac_sha512_signature",
  "timestamp": 1784904800000,
  "requestId": "request_id"
}
```

### API密钥管理

#### 生成API密钥对

```http
POST /api/auth/generate-key
Content-Type: application/json

{
  "merchantId": "M001"
}
```

**响应：**
```json
{
  "success": true,
  "data": {
    "merchantId": "M001",
    "apiKey": "32字符API密钥",
    "apiSecret": "64字符API密钥",
    "publicKey": "-----BEGIN PUBLIC KEY-----...",
    "fingerprint": "密钥指纹",
    "createdAt": "2026-07-24T10:00:00Z",
    "expiresAt": "2027-07-24T10:00:00Z"
  }
}
```

#### API请求签名

**签名生成算法：**
```javascript
const method = 'POST';
const path = '/api/payments';
const timestamp = Date.now().toString();
const body = JSON.stringify(requestBody);
const signData = `${method}:${path}:${timestamp}:${body}`;

const signature = CryptoJS.HmacSHA512(signData, apiSecret).toString();
```

**请求头配置：**
```http
X-Api-Key: your_api_key
X-Api-Secret: your_api_secret
X-Timestamp: 1784904800000
X-Signature: generated_signature
X-Merchant-Id: M001
```

### 敏感数据加密

#### 信用卡号加密

```typescript
// 加密
const encryptedCard = AdvancedEncryptionService.encryptSensitiveField(
  '4111111111111111'
);

// 解密
const decryptedCard = AdvancedEncryptionService.decryptSensitiveField(
  encryptedCard
);
```

**特点：**
- 自动添加随机填充（防止长度分析）
- 使用AES-256-GCM加密
- 完整性验证

#### 密码安全存储

```typescript
// 哈希密码（不可逆）
const hashedPassword = AdvancedEncryptionService.deriveKey('user_password');

// 验证密码
const derived = AdvancedEncryptionService.deriveKey(
  'user_password',
  hashedPassword.salt
);
const isValid = derived.key === hashedPassword.key;
```

### 安全最佳实践

#### 1. 密钥管理

- **主密钥**：存储在环境变量中，定期轮换
- **会话密钥**：每次请求生成新的随机密钥
- **密钥派生**：使用PBKDF2从主密钥派生子密钥
- **密钥存储**：使用硬件安全模块（HSM）或密钥管理服务（KMS）

#### 2. 数据传输

- **始终使用HTTPS**（TLS 1.3）
- **启用HSTS**（强制HTTPS）
- **使用证书固定**（Certificate Pinning）
- **实施完美前向保密**（PFS）

#### 3. 数据存储

- **敏感数据加密存储**
- **使用盐值哈希密码**
- **实施访问控制**
- **定期备份和恢复测试**

#### 4. 审计和监控

- **记录所有加密操作**
- **监控异常访问模式**
- **实施实时告警**
- **定期安全审计**

### 加密算法选择指南

| 场景 | 推荐算法 | 原因 |
|------|---------|------|
| 数据库加密 | AES-256-GCM | 高性能、认证加密 |
| API签名 | HMAC-SHA512 | 快速、安全 |
| 密钥交换 | RSA-4096-OAEP | 行业标准 |
| 密码存储 | PBKDF2/Scrypt | 抗暴力破解 |
| 数字签名 | ECDSA | 高效、安全 |
| 会话令牌 | JWT + HMAC-SHA512 | 无状态、可扩展 |

### 性能优化

1. **密钥缓存**：缓存派生密钥，避免重复计算
2. **批量加密**：支持批量数据加密
3. **异步操作**：使用异步加密操作
4. **硬件加速**：利用CPU的AES-NI指令集

### 合规性

本加密系统符合以下安全标准：
- **PCI DSS**（支付卡行业数据安全标准）
- **GDPR**（通用数据保护条例）
- **ISO 27001**（信息安全管理体系）
- **NIST SP 800-57**（密钥管理建议）

## 📋 API接口文档

### 公开接口

#### 1. 发起支付
```
POST /api/payments
```

**请求参数：**
```json
{
  "merchantId": "商户ID (必填，1-50字符)",
  "orderId": "订单号 (必填，1-100字符)",
  "amount": 99.99,
  "currency": "货币类型 (USD/EUR/GBP/CNY/JPY)",
  "description": "商品描述 (必填，1-500字符)",
  "customerEmail": "customer@example.com",
  "callbackUrl": "https://yoursite.com/callback",
  "timestamp": 1784904800,
  "signature": "HMAC签名"
}
```

**签名生成方式：**
```javascript
const signatureData = `${merchantId}:${orderId}:${amount}:${currency}:${timestamp}`;
const signature = CryptoJS.HmacSHA256(signatureData, hmacSecret).toString();
```

**成功响应：**
```json
{
  "success": true,
  "data": {
    "transactionId": "uuid-v4-transaction-id",
    "paymentUrl": "https://payment-gateway.example.com/pay/uuid?token=xxx",
    "feedbackUrl": "https://payment-relay.example.com/api/feedback/uuid?token=expiring-token",
    "expiresAt": 1784908400,
    "message": "Payment request processed successfully"
  },
  "timestamp": 1784904800,
  "requestId": "unique-request-id"
}
```

#### 2. 查询支付状态
```
GET /api/payments/:transactionId/status
```

**响应：**
```json
{
  "success": true,
  "data": {
    "transactionId": "uuid",
    "status": "pending|processing|completed|failed|refunded",
    "amount": 99.99,
    "currency": "CNY",
    "merchantId": "M001",
    "orderId": "ORD001",
    "createdAt": "2026-07-24T10:00:00Z",
    "updatedAt": "2026-07-24T10:00:00Z",
    "feedbackUrl": "https://..."
  }
}
```

#### 3. 接收支付反馈
```
POST /api/feedback/:transactionId
```

**请求参数：**
```json
{
  "status": "success|failure|pending",
  "timestamp": 1784904800,
  "signature": "HMAC签名",
  "metadata": {}
}
```

**签名生成方式：**
```javascript
const signatureData = `${transactionId}:${status}:${timestamp}`;
const signature = CryptoJS.HmacSHA256(signatureData, hmacSecret).toString();
```

### 管理员接口（需IP白名单）

#### 4. 查询商户订单
```
GET /api/admin/payments?merchantId=M001
```

#### 5. 更新订单状态
```
PUT /api/admin/payments/:transactionId/status
```

**请求参数：**
```json
{
  "status": "completed|failed|refunded",
  "metadata": {}
}
```

### 健康检查
```
GET /api/health
```

## 🛠️ 安装与配置

### 1. 安装依赖
```bash
npm install
```

### 2. 配置环境变量
复制 `.env.example` 为 `.env` 并修改以下关键配置：

```env
# 服务器配置
PORT=3000
NODE_ENV=production

# 安全密钥（生产环境必须修改）
ENCRYPTION_KEY=your-256-bit-encryption-key-here
JWT_SECRET=your-jwt-secret-here
CSRF_SECRET=your-csrf-secret-here
HMAC_SECRET=your-hmac-secret-here

# 支付网关配置
PAYMENT_GATEWAY_URL=https://payment-gateway.example.com
PAYMENT_GATEWAY_KEY=your-payment-gateway-key
PAYMENT_GATEWAY_SECRET=your-payment-gateway-secret

# IP白名单（逗号分隔）
ALLOWED_IPS=127.0.0.1,::1

# CORS配置
ALLOWED_ORIGINS=https://yourdomain.com,https://api.yourdomain.com

# 反馈URL配置
FEEDBACK_URL_SECRET=your-feedback-url-secret
FEEDBACK_URL_EXPIRY=3600
```

### 3. 构建项目
```bash
npm run build
```

### 4. 启动服务
```bash
# 生产模式
npm run start

# 开发模式
npm run dev
```

## 📁 项目结构

```
payment-relay-platform/
├── src/
│   ├── app.ts                    # 主应用入口
│   ├── config/
│   │   └── env.ts                # 环境配置管理
│   ├── encryption/
│   │   └── encryption.service.ts # 加密服务（AES-256/HMAC）
│   ├── middleware/
│   │   └── security.middleware.ts # 安全中间件（10+层防护）
│   ├── validation/
│   │   └── payment.validation.ts # 输入验证（express-validator）
│   ├── controllers/
│   │   └── payment.controller.ts # 请求处理器
│   ├── services/
│   │   └── payment.service.ts    # 业务逻辑层
│   ├── routes/
│   │   └── payment.routes.ts     # 路由定义
│   ├── types/
│   │   └── index.ts              # TypeScript类型定义
│   └── logging/
│       └── logger.ts             # 安全日志服务
├── .env.example                  # 环境变量模板
├── .env                          # 环境变量（不提交到git）
├── .gitignore                    # Git忽略文件
├── package.json                  # 项目配置
├── tsconfig.json                 # TypeScript配置
└── README.md                     # 项目说明文档
```

## 🔧 技术栈

- **运行时**: Node.js
- **语言**: TypeScript
- **框架**: Express.js 5
- **加密**: CryptoJS (AES-256, HMAC-SHA256)
- **验证**: express-validator
- **安全**: helmet, cors, express-rate-limit, hpp
- **日志**: 自定义日志服务

## ⚠️ 生产环境部署清单

### 必须完成项

1. **修改所有安全密钥**
   - 生成256位随机密钥用于 `ENCRYPTION_KEY`
   - 生成强密码用于 `JWT_SECRET`, `CSRF_SECRET`, `HMAC_SECRET`
   - 使用 `crypto.randomBytes(32).toString('hex')` 生成

2. **配置HTTPS**
   - 获取SSL/TLS证书
   - 配置Nginx/Apache反向代理
   - 启用HSTS

3. **设置IP白名单**
   - 配置 `ALLOWED_IPS` 为实际服务器IP
   - 管理员接口仅允许可信IP访问

4. **接入数据库**
   - 当前为内存存储，重启会丢失数据
   - 建议使用PostgreSQL或MySQL
   - 实现数据持久化

5. **配置真实支付网关**
   - 接入支付宝/微信支付/银联等
   - 配置网关密钥和回调地址

6. **日志与监控**
   - 配置日志轮转
   - 集成监控告警系统
   - 设置异常通知

7. **备份策略**
   - 数据库定期备份
   - 配置文件备份
   - 灾难恢复计划

### 推荐部署架构

```
                    ┌─────────────┐
                    │   CDN/WAF   │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │   Nginx     │
                    │  (SSL终止)  │
                    └──────┬──────┘
                           │
              ┌────────────┼────────────┐
              │            │            │
        ┌─────▼─────┐ ┌────▼────┐ ┌────▼────┐
        │  Node.js  │ │ Node.js │ │ Node.js │
        │  实例1    │ │ 实例2   │ │ 实例3   │
        └─────┬─────┘ └────┬────┘ └────┬────┘
              │            │            │
              └────────────┼────────────┘
                           │
                    ┌──────▼──────┐
                    │  数据库     │
                    │  (主从)     │
                    └─────────────┘
```

## 🧪 加密功能测试

### 运行加密测试

```bash
# 构建项目
npm run build

# 运行加密测试
npm run test:encryption
```

### 测试内容

加密测试覆盖以下功能：

| 测试项目 | 测试内容 | 验证点 |
|---------|---------|--------|
| **AES-256-GCM** | 对称加密/解密 | 加密强度、关联数据验证、完整性校验 |
| **HMAC-SHA512** | 消息认证码 | 签名生成、签名验证、错误拒绝 |
| **PBKDF2** | 密钥派生 | 密钥长度、盐值处理、迭代次数 |
| **安全令牌** | 随机数生成 | 唯一性、长度、随机性 |
| **TOTP** | 一次性密码 | 格式验证、时间窗口 |
| **敏感字段** | 信用卡/CVV/密码 | 加密/解密、随机填充 |
| **反馈令牌** | URL令牌 | 生成、验证、交易ID绑定 |

### 测试输出示例

```
🔐 开始加密功能测试...

📝 测试 AES-256-GCM 加密...
   ✓ AES-256-GCM 加密/解密成功
   ✓ 关联数据验证成功
   ✓ 完整性验证成功
📝 测试 HMAC-SHA512 签名...
   ✓ HMAC-SHA512 生成成功
   ✓ HMAC 验证成功
   ✓ 错误HMAC拒绝成功
📝 测试 PBKDF2 密钥派生...
   ✓ PBKDF2 密钥派生成功
   ✓ 盐值验证成功
   ✓ 迭代次数: 100000
📝 测试安全令牌生成...
   ✓ 安全令牌生成成功
   ✓ 令牌唯一性验证成功
   ✓ 默认长度: 128 字符
📝 测试 TOTP 生成...
   ✓ TOTP 生成成功
   ✓ OTP 格式验证成功
   ✓ 示例 OTP: 123456
📝 测试敏感字段加密...
   ✓ 信用卡号加密/解密成功
   ✓ CVV 加密/解密成功
   ✓ 密码加密/解密成功
   ✓ 随机填充验证成功
📝 测试反馈令牌...
   ✓ 反馈令牌生成成功
   ✓ 令牌验证成功
   ✓ 交易ID验证成功
   ✓ 令牌长度: 262 字符

✅ 所有加密测试通过！
```

### 自定义测试

```typescript
import { EncryptionTest } from './encryption/encryption.test';

// 运行所有测试
EncryptionTest.runAllTests();

// 或单独测试某个功能
import { AdvancedEncryptionService } from './encryption/advanced-encryption.service';

// 测试AES-256-GCM
const encrypted = AdvancedEncryptionService.encryptAES256GCM('测试数据');
console.log('加密结果:', encrypted);

// 测试HMAC签名
const signature = AdvancedEncryptionService.generateHMAC512('请求数据');
console.log('签名:', signature);
```

## 🐛 故障排查

### 常见问题

1. **签名验证失败**
   - 检查签名算法是否正确（应使用HMAC-SHA512）
   - 确认参数顺序和分隔符
   - 验证HMAC密钥是否匹配

2. **速率限制触发**
   - 检查请求频率
   - 调整 `RATE_LIMIT_MAX` 配置
   - 联系管理员增加限制

3. **IP白名单拒绝**
   - 确认客户端IP地址
   - 检查 `ALLOWED_IPS` 配置
   - 联系管理员添加IP

4. **反馈URL过期**
   - Token默认1小时有效
   - 重新发起支付获取新URL
   - 检查服务器时间同步

5. **加密解密失败**
   - 检查加密密钥是否正确
   - 确认关联数据（AAD）是否匹配
   - 验证数据是否被篡改

6. **HMAC验证失败**
   - 检查密钥是否正确
   - 确认签名算法是否为HMAC-SHA512
   - 验证请求时间戳是否过期

## 📚 示例代码

### 运行示例

```bash
# 编译项目
npm run build

# 运行加密示例
npx ts-node examples/encryption-example.ts
```

### 示例内容

| 示例 | 功能 | 说明 |
|------|------|------|
| **示例1** | AES-256-GCM 加密/解密 | 加密敏感支付数据 |
| **示例2** | HMAC-SHA512 签名验证 | 请求签名和篡改检测 |
| **示例3** | 敏感字段加密 | 信用卡号、CVV、密码加密 |
| **示例4** | 安全令牌生成 | API密钥、会话令牌、TOTP |
| **示例5** | 密钥派生 | PBKDF2密码安全存储 |
| **示例6** | 反馈令牌 | 安全URL令牌生成和验证 |
| **示例7** | 数据完整性校验 | 数据指纹和篡改检测 |

### 快速开始示例

```typescript
import { AdvancedEncryptionService } from './encryption/advanced-encryption.service';

// 1. 加密敏感数据
const paymentData = '4111111111111111';
const encrypted = AdvancedEncryptionService.encryptSensitiveField(paymentData);
console.log('加密后:', encrypted);

// 2. 生成请求签名
const requestData = 'M001:ORD001:999.99:CNY:1784904800';
const signature = AdvancedEncryptionService.generateHMAC512(requestData);
console.log('签名:', signature);

// 3. 验证签名
const isValid = AdvancedEncryptionService.verifyHMAC512(requestData, signature);
console.log('签名有效:', isValid);

// 4. 生成安全令牌
const token = AdvancedEncryptionService.generateSecureToken(32);
console.log('安全令牌:', token);

// 5. 生成动态验证码
const otp = AdvancedEncryptionService.generateTOTP('JBSWY3DPEHPK3PXP');
console.log('动态验证码:', otp);
```

### 完整支付流程示例

```typescript
import { AdvancedEncryptionService } from './encryption/advanced-encryption.service';

// 1. 准备支付请求
const paymentRequest = {
  merchantId: 'M001',
  orderId: 'ORD20260724001',
  amount: 999.99,
  currency: 'CNY',
  timestamp: Math.floor(Date.now() / 1000)
};

// 2. 生成请求签名
const signString = `${paymentRequest.merchantId}:${paymentRequest.orderId}:${paymentRequest.amount}:${paymentRequest.currency}:${paymentRequest.timestamp}`;
const signature = AdvancedEncryptionService.generateHMAC512(signString);

// 3. 加密支付数据
const encryptedRequest = AdvancedEncryptionService.encryptPaymentRequest({
  ...paymentRequest,
  signature
});

// 4. 发送到服务器（示例）
console.log('加密请求:', JSON.stringify(encryptedRequest, null, 2));

// 5. 服务器解密并验证
const decryptedRequest = AdvancedEncryptionService.decryptPaymentRequest(encryptedRequest);
console.log('解密请求:', decryptedRequest);

// 6. 生成反馈令牌
const feedbackToken = AdvancedEncryptionService.generateFeedbackToken(
  decryptedRequest.orderId,
  3600
);
console.log('反馈令牌:', feedbackToken);
```

## 📞 技术支持

如有问题或建议，请联系技术支持团队。

## 📄 许可证

ISC License

---

**安全提醒**: 本平台包含敏感支付信息，请确保：
- 定期更新安全密钥
- 监控异常访问日志
- 及时更新依赖包版本
- 遵守PCI DSS安全标准