import crypto from 'crypto';
import { env } from '../config/env';

/**
 * 高级加密服务 - 使用Node.js原生crypto模块
 * 提供军事级别的加密保护
 */
export class AdvancedEncryptionService {
  // 加密算法配置
  private static readonly ALGORITHMS = {
    // 对称加密 - AES-256-GCM（认证加密，防篡改）
    SYMMETRIC: 'aes-256-gcm',
    // 非对称加密 - RSA-OAEP
    ASYMMETRIC: 'rsa',
    // 哈希算法 - SHA-512
    HASH: 'sha512',
    // 密钥派生 - PBKDF2
    KDF: 'pbkdf2',
    // 消息认证码 - HMAC-SHA512
    MAC: 'hmac-sha512'
  };

  // 密钥长度配置
  private static readonly KEY_LENGTHS = {
    AES_KEY: 32,        // 256位
    IV_LENGTH: 16,      // 128位
    SALT_LENGTH: 32,    // 256位
    RSA_KEY_SIZE: 4096, // 4096位RSA密钥
    TOKEN_LENGTH: 64,   // 512位令牌
    PBKDF2_ITERATIONS: 100000 // PBKDF2迭代次数
  };

  /**
   * AES-256-GCM 认证加密（最高安全级别）
   * 提供机密性、完整性和真实性保护
   */
  static encryptAES256GCM(plaintext: string, associatedData?: string): EncryptedData {
    // 生成随机IV和盐值
    const iv = crypto.randomBytes(this.KEY_LENGTHS.IV_LENGTH);
    const salt = crypto.randomBytes(this.KEY_LENGTHS.SALT_LENGTH);
    const key = crypto.scryptSync(env.encryptionKey, salt, this.KEY_LENGTHS.AES_KEY);

    // 创建加密器
    const cipher = crypto.createCipheriv(this.ALGORITHMS.SYMMETRIC, key, iv) as crypto.CipherGCM;

    // 添加关联数据（AAD）- 额外的完整性保护
    if (associatedData) {
      cipher.setAAD(Buffer.from(associatedData, 'utf8'));
    }

    // 加密数据
    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final()
    ]);

    // 获取认证标签（用于验证完整性）
    const authTag = cipher.getAuthTag();

    return {
      iv: iv.toString('base64'),
      encrypted: encrypted.toString('base64'),
      authTag: authTag.toString('base64'),
      salt: salt.toString('base64'),
      associatedData: associatedData,
      algorithm: this.ALGORITHMS.SYMMETRIC,
      timestamp: Date.now()
    };
  }

  /**
   * AES-256-GCM 解密并验证完整性
   */
  static decryptAES256GCM(encryptedData: EncryptedData, associatedData?: string): string {
    const iv = Buffer.from(encryptedData.iv, 'base64');
    const encrypted = Buffer.from(encryptedData.encrypted, 'base64');
    const authTag = Buffer.from(encryptedData.authTag, 'base64');
    const salt = Buffer.from(encryptedData.salt || '', 'base64');
    const key = crypto.scryptSync(env.encryptionKey, salt, this.KEY_LENGTHS.AES_KEY);

    // 创建解密器
    const decipher = crypto.createDecipheriv(this.ALGORITHMS.SYMMETRIC, key, iv) as crypto.DecipherGCM;
    decipher.setAuthTag(authTag);

    // 添加关联数据（AAD）- 使用加密时存储的关联数据
    const aad = associatedData || encryptedData.associatedData;
    if (aad) {
      decipher.setAAD(Buffer.from(aad, 'utf8'));
    }

    // 解密并验证
    try {
      const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final()
      ]);
      return decrypted.toString('utf8');
    } catch (error) {
      throw new Error('解密失败：数据可能被篡改或密钥错误');
    }
  }

  /**
   * 生成RSA-4096密钥对（用于非对称加密）
   */
  static generateRSAKeyPair(): RSAKeyPair {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: this.KEY_LENGTHS.RSA_KEY_SIZE,
      publicKeyEncoding: {
        type: 'spki',
        format: 'pem'
      },
      privateKeyEncoding: {
        type: 'pkcs8',
        format: 'pem'
      }
    });

    return { publicKey, privateKey };
  }

  /**
   * RSA-OAEP加密（用于密钥交换和敏感数据传输）
   */
  static encryptRSA(publicKey: string, data: string): string {
    const encrypted = crypto.publicEncrypt(
      {
        key: publicKey,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha512'
      },
      Buffer.from(data, 'utf8')
    );
    return encrypted.toString('base64');
  }

  /**
   * RSA-OAEP解密
   */
  static decryptRSA(privateKey: string, encryptedData: string): string {
    const decrypted = crypto.privateDecrypt(
      {
        key: privateKey,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha512'
      },
      Buffer.from(encryptedData, 'base64')
    );
    return decrypted.toString('utf8');
  }

  /**
   * 生成ECDSA数字签名（用于交易验证）
   */
  static signData(privateKey: string, data: string): string {
    const sign = crypto.createSign('SHA512');
    sign.update(data);
    sign.end();
    return sign.sign(privateKey, 'base64');
  }

  /**
   * 验证ECDSA数字签名
   */
  static verifySignature(publicKey: string, data: string, signature: string): boolean {
    const verify = crypto.createVerify('SHA512');
    verify.update(data);
    verify.end();
    return verify.verify(publicKey, signature, 'base64');
  }

  /**
   * PBKDF2密钥派生（安全存储密码）
   */
  static deriveKey(password: string, salt?: string): DerivedKey {
    const saltBuffer = salt ? Buffer.from(salt, 'hex') : crypto.randomBytes(this.KEY_LENGTHS.SALT_LENGTH);

    const derivedKey = crypto.pbkdf2Sync(
      password,
      saltBuffer,
      this.KEY_LENGTHS.PBKDF2_ITERATIONS,
      this.KEY_LENGTHS.AES_KEY,
      'sha512'
    );

    return {
      key: derivedKey.toString('hex'),
      salt: saltBuffer.toString('hex'),
      iterations: this.KEY_LENGTHS.PBKDF2_ITERATIONS
    };
  }

  /**
   * 安全哈希函数（SHA-512）
   */
  static hashSHA512(data: string): string {
    return crypto.createHash('sha512').update(data).digest('hex');
  }

  /**
   * HMAC-SHA512消息认证码（防篡改）
   */
  static generateHMAC512(data: string, secret?: string): string {
    const hmacSecret = secret || env.hmacSecret;
    return crypto.createHmac('sha512', hmacSecret).update(data).digest('hex');
  }

  /**
   * 验证HMAC-SHA512
   */
  static verifyHMAC512(data: string, signature: string, secret?: string): boolean {
    const expectedSignature = this.generateHMAC512(data, secret);

    // 确保两个签名长度相同
    if (expectedSignature.length !== signature.length) {
      return false;
    }

    // 使用时间安全的比较函数防止时序攻击
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'hex'),
      Buffer.from(signature, 'hex')
    );
  }

  /**
   * 生成加密安全的随机令牌
   */
  static generateSecureToken(length: number = this.KEY_LENGTHS.TOKEN_LENGTH): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * 生成一次性密码（OTP）
   */
  static generateOTP(length: number = 6): string {
    const digits = '0123456789';
    let otp = '';
    const randomBytes = crypto.randomBytes(length);

    for (let i = 0; i < length; i++) {
      otp += digits[randomBytes[i] % 10];
    }

    return otp;
  }

  /**
   * 生成时间基础的一次性密码（TOTP）
   * 使用 SHA-256 按 RFC 6238 标准生成
   */
  static generateTOTP(secret: string, timeStep: number = 30, digits: number = 6): string {
    const time = Math.floor(Date.now() / 1000 / timeStep);
    const timeBuffer = Buffer.alloc(8);
    timeBuffer.writeBigInt64BE(BigInt(time));

    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(timeBuffer);
    const hash = hmac.digest();

    const offset = hash[hash.length - 1] & 0x0f;
    const binary =
      ((hash[offset] & 0x7f) << 24) |
      ((hash[offset + 1] & 0xff) << 16) |
      ((hash[offset + 2] & 0xff) << 8) |
      (hash[offset + 3] & 0xff);

    const modulus = Math.pow(10, digits);
    const code = binary % modulus;

    return code.toString().padStart(digits, '0');
  }

  /**
   * 加密整个支付请求
   */
  static encryptPaymentRequest(request: PaymentRequest): EncryptedPaymentRequest {
    // 序列化请求
    const requestData = JSON.stringify(request);

    // 使用AES-256-GCM加密数据，使用 merchantId 作为关联数据
    const encryptedData = this.encryptAES256GCM(requestData, request.merchantId);

    // 使用HMAC签名确保完整性
    const signature = this.generateHMAC512(requestData);

    return {
      encryptedData,
      signature,
      merchantId: request.merchantId,
      keyId: this.hashSHA512(env.encryptionKey).substring(0, 16), // 密钥标识
      timestamp: Date.now(),
      version: '2.0'
    };
  }

  /**
   * 解密并验证支付请求
   */
  static decryptPaymentRequest(encryptedRequest: EncryptedPaymentRequest): PaymentRequest {
    // 解密数据 - 使用存储的 merchantId 作为关联数据
    const decryptedData = this.decryptAES256GCM(
      encryptedRequest.encryptedData,
      encryptedRequest.merchantId
    );

    // 验证签名
    const isValid = this.verifyHMAC512(decryptedData, encryptedRequest.signature);
    if (!isValid) {
      throw new Error('支付请求签名验证失败：数据可能被篡改');
    }

    // 验证时间戳（防止重放攻击）
    const timestampAge = Date.now() - encryptedRequest.timestamp;
    if (timestampAge > 300000) { // 5分钟有效期
      throw new Error('支付请求已过期');
    }

    return JSON.parse(decryptedData);
  }

  /**
   * 生成安全的反馈URL令牌
   */
  static generateFeedbackToken(transactionId: string, expirySeconds: number): string {
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = this.generateSecureToken(16);
    const data = `${transactionId}:${timestamp}:${expirySeconds}:${nonce}`;

    // 使用HMAC-SHA512签名
    const signature = this.generateHMAC512(data);

    // 组合并编码
    const tokenData = `${data}:${signature}`;
    return Buffer.from(tokenData).toString('base64url');
  }

  /**
   * 验证反馈URL令牌
   */
  static verifyFeedbackToken(token: string, transactionId: string): boolean {
    try {
      // 解码令牌
      const decoded = Buffer.from(token, 'base64url').toString('utf8');
      const parts = decoded.split(':');

      if (parts.length !== 5) return false;

      const [tokenTransactionId, timestamp, expirySeconds, nonce, signature] = parts;
      const data = `${tokenTransactionId}:${timestamp}:${expirySeconds}:${nonce}`;

      // 验证签名（使用时间安全的比较）
      if (!this.verifyHMAC512(data, signature)) return false;

      // 验证交易ID
      if (tokenTransactionId !== transactionId) return false;

      // 检查令牌是否过期
      const tokenTime = parseInt(timestamp, 10);
      const expiry = parseInt(expirySeconds, 10);
      const currentTime = Math.floor(Date.now() / 1000);

      return (currentTime - tokenTime) <= expiry;
    } catch (error) {
      return false;
    }
  }

  /**
   * 加密敏感字段（如信用卡号、密码等）
   */
  static encryptSensitiveField(value: string): string {
    // 添加随机填充防止长度分析
    const padding = this.generateSecureToken(8);
    const paddedValue = `${padding}:${value}:${padding}`;

    // 使用AES-256-GCM加密
    const encrypted = this.encryptAES256GCM(paddedValue);

    // 返回加密数据包
    return JSON.stringify(encrypted);
  }

  /**
   * 解密敏感字段
   */
  static decryptSensitiveField(encryptedValue: string): string {
    const encryptedData: EncryptedData = JSON.parse(encryptedValue);

    // 解密
    const decrypted = this.decryptAES256GCM(encryptedData);

    // 移除填充
    const parts = decrypted.split(':');
    if (parts.length !== 3 || parts[0] !== parts[2]) {
      throw new Error('数据完整性验证失败');
    }

    return parts[1];
  }

  /**
   * 生成密钥派生函数（KDF）用于密钥轮换
   */
  static deriveKeyFromMaster(masterKey: string, purpose: string, version: number): string {
    const data = `${purpose}:${version}:${Date.now()}`;
    const hmac = crypto.createHmac('sha512', masterKey);
    hmac.update(data);
    return hmac.digest('hex');
  }

  /**
   * 安全比较两个字符串（防止时序攻击）
   */
  static secureCompare(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  }

  /**
   * 生成加密强度的随机数（用于nonce、salt等）
   */
  static generateCryptographicRandom(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * 计算数据指纹（用于去重和完整性校验）
   */
  static calculateFingerprint(data: string): string {
    const hash = crypto.createHash('sha512');
    hash.update(data);
    hash.update(env.encryptionKey); // 添加密钥作为盐
    return hash.digest('hex');
  }
}

// 类型定义
interface EncryptedData {
  iv: string;
  encrypted: string;
  authTag: string;
  salt?: string;
  associatedData?: string;
  algorithm: string;
  timestamp: number;
}

interface RSAKeyPair {
  publicKey: string;
  privateKey: string;
}

interface DerivedKey {
  key: string;
  salt: string;
  iterations: number;
}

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
  [key: string]: any;
}

interface EncryptedPaymentRequest {
  encryptedData: EncryptedData;
  signature: string;
  merchantId: string;
  keyId: string;
  timestamp: number;
  version: string;
}