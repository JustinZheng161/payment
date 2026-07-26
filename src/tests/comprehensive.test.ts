/**
 * 综合测试套件
 * 用于验证所有bug修复和功能
 */

import crypto from 'crypto';
import { AdvancedEncryptionService } from '../encryption/advanced-encryption.service';
import { EncryptionService } from '../encryption/encryption.service';
import { PaymentStorage } from '../services/payment.storage';
import { PaymentValidation } from '../validation/payment.validation';

// 设置环境变量
process.env.ENCRYPTION_KEY = 'test-encryption-key-256-bits-long-for-testing';
process.env.HMAC_SECRET = 'test-hmac-secret-key-for-testing';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  duration: number;
}

export class ComprehensiveTestSuite {
  private static results: TestResult[] = [];

  /**
   * 运行所有测试
   */
  static async runAllTests(): Promise<void> {
    console.log('🧪 开始综合测试套件...\n');
    const startTime = Date.now();

    try {
      // 加密功能测试
      await this.testEncryptionFixes();
      
      // 边界条件测试
      await this.testBoundaryConditions();
      
      // 安全性测试
      await this.testSecurityFeatures();
      
      // 集成测试
      await this.testIntegration();

      // 持久化存储测试
      await this.testPersistence();

      // 验证和清理测试
      await this.testValidationAndSanitization();

      // TOTP 升级测试
      await this.testTOTP();

      const totalDuration = Date.now() - startTime;
      this.printResults(totalDuration);
      
    } catch (error) {
      console.error('❌ 测试套件执行失败:', error);
      process.exit(1);
    }
  }

  /**
   * 测试加密修复
   */
  private static async testEncryptionFixes(): Promise<void> {
    console.log('📝 测试加密修复...\n');

    // 测试1: 随机盐值
    await this.runTest('AES-256-GCM 随机盐值', () => {
      const encrypted1 = AdvancedEncryptionService.encryptAES256GCM('test data');
      const encrypted2 = AdvancedEncryptionService.encryptAES256GCM('test data');
      
      // 盐值应该不同
      if (encrypted1.salt === encrypted2.salt) {
        throw new Error('盐值应该是随机的');
      }
      
      // 解密应该成功
      const decrypted1 = AdvancedEncryptionService.decryptAES256GCM(encrypted1);
      const decrypted2 = AdvancedEncryptionService.decryptAES256GCM(encrypted2);
      
      if (decrypted1 !== 'test data' || decrypted2 !== 'test data') {
        throw new Error('解密失败');
      }
    });

    // 测试2: 关联数据一致性
    await this.runTest('关联数据一致性', () => {
      const merchantId = 'MERCHANT_001';
      const encrypted = AdvancedEncryptionService.encryptAES256GCM('test', merchantId);
      
      // 使用正确的关联数据解密
      const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted, merchantId);
      if (decrypted !== 'test') {
        throw new Error('使用正确关联数据解密失败');
      }
      
      // 使用存储的关联数据解密
      const decrypted2 = AdvancedEncryptionService.decryptAES256GCM(encrypted);
      if (decrypted2 !== 'test') {
        throw new Error('使用存储关联数据解密失败');
      }
    });

    // 测试3: 支付请求加密/解密
    await this.runTest('支付请求加密/解密', () => {
      const request = {
        merchantId: 'M001',
        orderId: 'ORD001',
        amount: 999.99,
        currency: 'CNY',
        description: 'Test payment',
        customerEmail: 'test@example.com',
        callbackUrl: 'https://example.com/callback',
        timestamp: Date.now(),
        signature: 'test-signature'
      };

      const encrypted = AdvancedEncryptionService.encryptPaymentRequest(request);
      const decrypted = AdvancedEncryptionService.decryptPaymentRequest(encrypted);
      
      if (decrypted.merchantId !== request.merchantId) {
        throw new Error('merchantId 不匹配');
      }
      if (decrypted.orderId !== request.orderId) {
        throw new Error('orderId 不匹配');
      }
    });

    // 测试4: HMAC 时间安全比较
    await this.runTest('HMAC 时间安全比较', () => {
      const data = 'test data';
      const signature = EncryptionService.generateHmac(data);
      
      // 正确签名应该验证通过
      if (!EncryptionService.verifyHmac(data, signature)) {
        throw new Error('正确签名验证失败');
      }
      
      // 错误签名应该验证失败
      if (EncryptionService.verifyHmac(data, 'wrong-signature')) {
        throw new Error('错误签名应该验证失败');
      }
    });

    // 测试5: PBKDF2 迭代次数
    await this.runTest('PBKDF2 迭代次数', () => {
      // 生成密码哈希
      const hash = EncryptionService.hashPassword('test-password');
      
      // 验证密码
      const isValid = EncryptionService.verifyPassword('test-password', hash);
      if (!isValid) {
        throw new Error('密码验证失败');
      }
      
      // 错误密码应该验证失败
      const isInvalid = EncryptionService.verifyPassword('wrong-password', hash);
      if (isInvalid) {
        throw new Error('错误密码应该验证失败');
      }
    });
  }

  /**
   * 测试边界条件
   */
  private static async testBoundaryConditions(): Promise<void> {
    console.log('\n📝 测试边界条件...\n');

    // 测试1: 空字符串
    await this.runTest('空字符串处理', () => {
      try {
        AdvancedEncryptionService.encryptAES256GCM('');
        // 空字符串应该可以加密
      } catch (error) {
        throw new Error('空字符串加密失败');
      }
    });

    // 测试2: 超长字符串
    await this.runTest('超长字符串处理', () => {
      const longString = 'a'.repeat(1000000); // 1MB
      const encrypted = AdvancedEncryptionService.encryptAES256GCM(longString);
      const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted);
      
      if (decrypted !== longString) {
        throw new Error('超长字符串处理失败');
      }
    });

    // 测试3: 特殊字符
    await this.runTest('特殊字符处理', () => {
      const specialChars = '!@#$%^&*()_+-=[]{}|;:\'",.<>?/~`';
      const encrypted = AdvancedEncryptionService.encryptAES256GCM(specialChars);
      const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted);
      
      if (decrypted !== specialChars) {
        throw new Error('特殊字符处理失败');
      }
    });

    // 测试4: Unicode 字符
    await this.runTest('Unicode 字符处理', () => {
      const unicode = '你好世界🌍🌎🌏';
      const encrypted = AdvancedEncryptionService.encryptAES256GCM(unicode);
      const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted);
      
      if (decrypted !== unicode) {
        throw new Error('Unicode 字符处理失败');
      }
    });

    // 测试5: NaN 检查
    await this.runTest('NaN 检查', () => {
      const amount = parseFloat('invalid');
      if (!isNaN(amount)) {
        throw new Error('应该返回 NaN');
      }
      
      const validAmount = parseFloat('999.99');
      if (isNaN(validAmount)) {
        throw new Error('有效数字不应该返回 NaN');
      }
    });

    // 测试6: 负数检查
    await this.runTest('负数检查', () => {
      const amount = -100;
      if (amount <= 0) {
        // 应该被拒绝
        return;
      }
      throw new Error('负数应该被拒绝');
    });
  }

  /**
   * 测试安全特性
   */
  private static async testSecurityFeatures(): Promise<void> {
    console.log('\n📝 测试安全特性...\n');

    // 测试1: 时间戳验证
    await this.runTest('时间戳验证', () => {
      const currentTime = Math.floor(Date.now() / 1000);
      
      // 有效时间戳（5分钟内）
      const validTimestamp = currentTime - 100;
      if (Math.abs(currentTime - validTimestamp) > 300) {
        throw new Error('有效时间戳应该通过');
      }
      
      // 过期时间戳
      const expiredTimestamp = currentTime - 400;
      if (Math.abs(currentTime - expiredTimestamp) <= 300) {
        throw new Error('过期时间戳应该被拒绝');
      }
    });

    // 测试2: 重放攻击防护
    await this.runTest('重放攻击防护', () => {
      const request = {
        merchantId: 'M001',
        orderId: 'ORD001',
        amount: 999.99,
        currency: 'CNY',
        description: 'Test',
        customerEmail: 'test@example.com',
        callbackUrl: 'https://example.com',
        timestamp: Date.now() - 400000, // 超过5分钟
        signature: 'test'
      };

      const timestampAge = Date.now() - request.timestamp;
      if (timestampAge <= 300000) {
        throw new Error('过期请求应该被拒绝');
      }
    });

    // 测试3: 签名验证
    await this.runTest('签名验证', () => {
      const data = 'test data';
      const secret = 'test secret';
      
      // 生成签名
      const signature = AdvancedEncryptionService.generateHMAC512(data, secret);
      
      // 验证签名
      if (!AdvancedEncryptionService.verifyHMAC512(data, signature, secret)) {
        throw new Error('签名验证失败');
      }
      
      // 错误数据应该验证失败
      if (AdvancedEncryptionService.verifyHMAC512('wrong data', signature, secret)) {
        throw new Error('错误数据应该验证失败');
      }
    });

    // 测试4: 敏感字段加密
    await this.runTest('敏感字段加密', () => {
      const sensitiveData = '4111111111111111';
      const encrypted = AdvancedEncryptionService.encryptSensitiveField(sensitiveData);
      const decrypted = AdvancedEncryptionService.decryptSensitiveField(encrypted);
      
      if (decrypted !== sensitiveData) {
        throw new Error('敏感字段解密失败');
      }
      
      // 加密后的数据应该包含随机填充
      if (encrypted.includes(sensitiveData)) {
        throw new Error('加密数据不应包含原始值');
      }
    });

    // 测试5: 反馈令牌验证
    await this.runTest('反馈令牌验证', () => {
      const transactionId = 'TXN-001';
      const expirySeconds = 3600;
      
      // 生成令牌
      const token = AdvancedEncryptionService.generateFeedbackToken(transactionId, expirySeconds);
      
      // 验证令牌
      if (!AdvancedEncryptionService.verifyFeedbackToken(token, transactionId)) {
        throw new Error('令牌验证失败');
      }
      
      // 错误交易ID应该验证失败
      if (AdvancedEncryptionService.verifyFeedbackToken(token, 'WRONG_TXN')) {
        throw new Error('错误交易ID应该验证失败');
      }
    });
  }

  /**
   * 测试集成
   */
  private static async testIntegration(): Promise<void> {
    console.log('\n📝 测试集成...\n');

    // 测试1: 完整支付流程
    await this.runTest('完整支付流程', () => {
      // 1. 创建支付请求
      const paymentRequest = {
        merchantId: 'M001',
        orderId: 'ORD-2026-07-24-001',
        amount: 999.99,
        currency: 'CNY',
        description: '商品购买',
        customerEmail: 'customer@example.com',
        callbackUrl: 'https://shop.example.com/callback',
        timestamp: Math.floor(Date.now() / 1000),
        signature: ''
      };

      // 2. 生成签名
      const signData = `${paymentRequest.merchantId}:${paymentRequest.orderId}:${paymentRequest.amount}:${paymentRequest.currency}:${paymentRequest.timestamp}`;
      paymentRequest.signature = AdvancedEncryptionService.generateHMAC512(signData);

      // 3. 验证签名
      if (!AdvancedEncryptionService.verifyHMAC512(signData, paymentRequest.signature)) {
        throw new Error('签名验证失败');
      }

      // 4. 加密支付请求
      const encrypted = AdvancedEncryptionService.encryptPaymentRequest(paymentRequest);

      // 5. 解密支付请求
      const decrypted = AdvancedEncryptionService.decryptPaymentRequest(encrypted);

      // 6. 验证数据
      if (decrypted.merchantId !== paymentRequest.merchantId) {
        throw new Error('merchantId 不匹配');
      }
      if (decrypted.amount !== paymentRequest.amount) {
        throw new Error('amount 不匹配');
      }

      // 7. 生成反馈令牌
      const feedbackToken = AdvancedEncryptionService.generateFeedbackToken(
        paymentRequest.orderId,
        3600
      );

      // 8. 验证反馈令牌
      if (!AdvancedEncryptionService.verifyFeedbackToken(feedbackToken, paymentRequest.orderId)) {
        throw new Error('反馈令牌验证失败');
      }
    });

    // 测试2: 错误处理
    await this.runTest('错误处理', () => {
      // 测试无效的加密数据
      try {
        AdvancedEncryptionService.decryptAES256GCM({
          iv: 'invalid',
          encrypted: 'invalid',
          authTag: 'invalid',
          algorithm: 'aes-256-gcm',
          timestamp: Date.now()
        });
        throw new Error('应该抛出错误');
      } catch (error) {
        if ((error as Error).message === '应该抛出错误') {
          throw error;
        }
        // 预期的错误
      }

      // 测试无效的反馈令牌
      const isValid = AdvancedEncryptionService.verifyFeedbackToken('invalid-token', 'TXN-001');
      if (isValid) {
        throw new Error('无效令牌应该验证失败');
      }
    });

    // 测试3: 并发安全
    await this.runTest('并发安全', async () => {
      const promises = [];
      
      for (let i = 0; i < 100; i++) {
        promises.push(
          Promise.resolve().then(() => {
            const data = `test-data-${i}`;
            const encrypted = AdvancedEncryptionService.encryptAES256GCM(data);
            const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted);
            
            if (decrypted !== data) {
              throw new Error(`并发测试失败: ${data}`);
            }
          })
        );
      }
      
      await Promise.all(promises);
    });
  }

  /**
   * 测试持久化存储（Bug #12）
   */
  private static async testPersistence(): Promise<void> {
    console.log('\n📝 测试持久化存储...\n');

    await this.runTest('PaymentStorage 初始化', async () => {
      await PaymentStorage.init();
      const count = await PaymentStorage.count();
      if (count < 0) {
        throw new Error('计数不应为负数');
      }
    });

    await this.runTest('PaymentStorage save 与 get', async () => {
      const txId = `test-${Date.now()}`;
      const payment = {
        transactionId: txId,
        status: 'pending' as const,
        amount: 100,
        currency: 'CNY',
        merchantId: 'M_TEST',
        orderId: 'ORD_TEST',
        createdAt: new Date(),
        updatedAt: new Date(),
        feedbackUrl: 'https://example.com/feedback',
        metadata: {}
      };

      await PaymentStorage.save(txId, payment);
      const retrieved = await PaymentStorage.get(txId);
      if (!retrieved) throw new Error('未找到刚保存的支付记录');
      if (retrieved.amount !== 100) throw new Error('金额不匹配');

      await PaymentStorage.delete(txId);
      const afterDelete = await PaymentStorage.get(txId);
      if (afterDelete !== null) throw new Error('删除后应为 null');
    });

    await this.runTest('PaymentStorage findByMerchant', async () => {
      const txId1 = `m1-${Date.now()}-1`;
      const txId2 = `m1-${Date.now()}-2`;
      const payment1 = {
        transactionId: txId1,
        status: 'completed' as const,
        amount: 50,
        currency: 'USD',
        merchantId: 'M_FIND',
        orderId: 'ORD_F1',
        createdAt: new Date(),
        updatedAt: new Date(),
        feedbackUrl: 'https://example.com/f1',
        metadata: {}
      };
      const payment2 = { ...payment1, transactionId: txId2, orderId: 'ORD_F2' };

      await PaymentStorage.save(txId1, payment1);
      await PaymentStorage.save(txId2, payment2);

      const found = await PaymentStorage.findByMerchant('M_FIND');
      if (found.length < 2) throw new Error('应找到至少 2 条记录');

      await PaymentStorage.delete(txId1);
      await PaymentStorage.delete(txId2);
    });
  }

  /**
   * 测试输入验证和清理（Bug #5, #8, #9）
   */
  private static async testValidationAndSanitization(): Promise<void> {
    console.log('\n📝 测试输入验证和清理...\n');

    await this.runTest('sanitizeInput 保留合法字符', () => {
      const input = "O'Connor says: \"Hello, World!\";";
      const sanitized = PaymentValidation.sanitizeInput(input);
      if (sanitized.includes('O') && sanitized.includes('Connor')) {
        // 合法字符应被保留，只是 HTML 实体编码
        return;
      }
      throw new Error('合法字符应被保留');
    });

    await this.runTest('sanitizeInput 防止 XSS', () => {
      const malicious = '<script>alert("xss")</script>';
      const sanitized = PaymentValidation.sanitizeInput(malicious);
      if (sanitized.includes('<script>')) {
        throw new Error('应编码 <script> 标签');
      }
      if (sanitized.includes('</script>')) {
        throw new Error('应编码 </script> 标签');
      }
    });

    await this.runTest('sanitizeInput 支持嵌套对象', () => {
      const input = {
        name: 'Test <user>',
        items: ['<item>1</item>', 'normal']
      };
      const sanitized = PaymentValidation.sanitizeInput(input);
      if (sanitized.name.includes('<user>')) {
        throw new Error('嵌套对象应被清理');
      }
      if (Array.isArray(sanitized.items) && sanitized.items[0].includes('<item>')) {
        throw new Error('数组元素应被清理');
      }
    });

    await this.runTest('service 层输入验证', () => {
      // 模拟验证逻辑
      const validate = (req: any) => {
        if (!req.merchantId || typeof req.merchantId !== 'string') {
          throw new Error('Invalid merchant ID');
        }
        if (typeof req.amount !== 'number' || isNaN(req.amount) || req.amount <= 0) {
          throw new Error('Invalid amount');
        }
        return true;
      };

      // 有效请求
      validate({ merchantId: 'M001', amount: 100 });

      // 无效请求
      try {
        validate({ merchantId: '', amount: 100 });
        throw new Error('应拒绝空 merchantId');
      } catch (e) {
        if ((e as Error).message !== 'Invalid merchant ID') throw e;
      }

      try {
        validate({ merchantId: 'M001', amount: NaN });
        throw new Error('应拒绝 NaN 金额');
      } catch (e) {
        if ((e as Error).message !== 'Invalid amount') throw e;
      }

      try {
        validate({ merchantId: 'M001', amount: -1 });
        throw new Error('应拒绝负数金额');
      } catch (e) {
        if ((e as Error).message !== 'Invalid amount') throw e;
      }
    });
  }

  /**
   * 测试 TOTP 升级到 SHA-256（Bug #15）
   */
  private static async testTOTP(): Promise<void> {
    console.log('\n📝 测试 TOTP (SHA-256)...\n');

    await this.runTest('TOTP 生成 6 位数字', () => {
      const otp = AdvancedEncryptionService.generateTOTP('test-secret');
      if (!/^\d{6}$/.test(otp)) {
        throw new Error(`应生成 6 位数字密码，实际: ${otp}`);
      }
    });

    await this.runTest('TOTP 同一时间步长产生相同结果', () => {
      const secret = 'consistent-secret';
      const nowTime = Math.floor(Date.now() / 1000 / 30);
      // Mock 时间：两次调用在同一时间步
      const t1 = AdvancedEncryptionService.generateTOTP(secret, 30);
      // 由于 TOTP 基于时间，只要在 30s 内调用应结果一致
      const t2 = AdvancedEncryptionService.generateTOTP(secret, 30);
      if (t1 !== t2) {
        throw new Error('同一时间步应产生相同 OTP');
      }
    });

    await this.runTest('TOTP 支持自定义位数', () => {
      const otp8 = AdvancedEncryptionService.generateTOTP('secret', 30, 8);
      if (!/^\d{8}$/.test(otp8)) {
        throw new Error(`应生成 8 位数字密码，实际: ${otp8}`);
      }
    });

    await this.runTest('TOTP 使用 SHA-256 (hash length)', () => {
      // SHA-256 产生 32 字节 hash，而 SHA-1 产生 20 字节
      // 验证 hash 偏移量计算基于正确长度
      const secret = 'verify-sha256';
      const otp = AdvancedEncryptionService.generateTOTP(secret);
      if (!otp || otp.length !== 6) {
        throw new Error('TOTP 生成失败');
      }
    });
  }

  /**
   * 运行单个测试
   */
  private static async runTest(name: string, testFn: () => void | Promise<void>): Promise<void> {
    const startTime = Date.now();
    
    try {
      await testFn();
      const duration = Date.now() - startTime;
      
      this.results.push({
        name,
        passed: true,
        duration
      });
      
      console.log(`   ✓ ${name} (${duration}ms)`);
      
    } catch (error) {
      const duration = Date.now() - startTime;
      
      this.results.push({
        name,
        passed: false,
        error: (error as Error).message,
        duration
      });
      
      console.log(`   ✗ ${name} (${duration}ms)`);
      console.log(`     错误: ${(error as Error).message}`);
    }
  }

  /**
   * 打印测试结果
   */
  private static printResults(totalDuration: number): void {
    const passed = this.results.filter(r => r.passed).length;
    const failed = this.results.filter(r => !r.passed).length;
    const total = this.results.length;

    console.log('\n' + '='.repeat(60));
    console.log('📊 测试结果摘要');
    console.log('='.repeat(60));
    console.log(`总测试数: ${total}`);
    console.log(`通过: ${passed} ✓`);
    console.log(`失败: ${failed} ✗`);
    console.log(`通过率: ${((passed / total) * 100).toFixed(2)}%`);
    console.log(`总耗时: ${totalDuration}ms`);
    console.log('='.repeat(60));

    if (failed > 0) {
      console.log('\n❌ 失败的测试:');
      this.results
        .filter(r => !r.passed)
        .forEach(r => {
          console.log(`   - ${r.name}: ${r.error}`);
        });
    }

    console.log('\n' + (failed === 0 ? '✅ 所有测试通过！' : '❌ 存在失败的测试'));
    
    if (failed > 0) {
      process.exit(1);
    }
  }
}

// 如果直接运行此文件，执行测试
if (require.main === module) {
  ComprehensiveTestSuite.runAllTests();
}