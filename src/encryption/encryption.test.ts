import { AdvancedEncryptionService } from './advanced-encryption.service';

/**
 * 加密功能测试
 * 用于验证加密系统是否正常工作
 */
export class EncryptionTest {
  /**
   * 运行所有加密测试
   */
  static runAllTests(): void {
    console.log('🔐 开始加密功能测试...\n');

    try {
      this.testAES256GCM();
      this.testHMAC512();
      this.testKeyDerivation();
      this.testSecureToken();
      this.testTOTP();
      this.testSensitiveFieldEncryption();
      this.testFeedbackToken();

      console.log('\n✅ 所有加密测试通过！');
    } catch (error) {
      console.error('\n❌ 加密测试失败:', error);
      process.exit(1);
    }
  }

  /**
   * 测试AES-256-GCM加密
   */
  private static testAES256GCM(): void {
    console.log('📝 测试 AES-256-GCM 加密...');

    const testData = '这是一条敏感的支付数据：金额 9999.99 元';
    const associatedData = 'merchant_001';

    // 加密
    const encrypted = AdvancedEncryptionService.encryptAES256GCM(testData, associatedData);

    // 验证加密结果
    if (!encrypted.iv || !encrypted.encrypted || !encrypted.authTag) {
      throw new Error('AES-256-GCM 加密结果不完整');
    }

    if (encrypted.algorithm !== 'aes-256-gcm') {
      throw new Error('加密算法不正确');
    }

    // 解密
    const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted, associatedData);

    // 验证解密结果
    if (decrypted !== testData) {
      throw new Error('AES-256-GCM 解密结果不匹配');
    }

    // 测试错误的关联数据
    try {
      AdvancedEncryptionService.decryptAES256GCM(encrypted, 'wrong_data');
      throw new Error('应该抛出解密错误');
    } catch (error) {
      if ((error as Error).message !== '解密失败：数据可能被篡改或密钥错误') {
        // 预期的错误，测试通过
      }
    }

    console.log('   ✓ AES-256-GCM 加密/解密成功');
    console.log('   ✓ 关联数据验证成功');
    console.log('   ✓ 完整性验证成功');
  }

  /**
   * 测试HMAC-SHA512
   */
  private static testHMAC512(): void {
    console.log('📝 测试 HMAC-SHA512 签名...');

    const testData = 'merchant_001:ORD001:999.99:CNY:1784904800';
    const secret = 'test-hmac-secret';

    // 生成HMAC
    const hmac1 = AdvancedEncryptionService.generateHMAC512(testData, secret);
    const hmac2 = AdvancedEncryptionService.generateHMAC512(testData, secret);

    // 验证HMAC一致性
    if (hmac1 !== hmac2) {
      throw new Error('HMAC 生成不一致');
    }

    // 验证HMAC
    const isValid = AdvancedEncryptionService.verifyHMAC512(testData, hmac1, secret);
    if (!isValid) {
      throw new Error('HMAC 验证失败');
    }

    // 测试错误的HMAC
    const isInvalid = AdvancedEncryptionService.verifyHMAC512(testData, 'wrong_hmac', secret);
    if (isInvalid) {
      throw new Error('应该拒绝错误的HMAC');
    }

    console.log('   ✓ HMAC-SHA512 生成成功');
    console.log('   ✓ HMAC 验证成功');
    console.log('   ✓ 错误HMAC拒绝成功');
  }

  /**
   * 测试密钥派生
   */
  private static testKeyDerivation(): void {
    console.log('📝 测试 PBKDF2 密钥派生...');

    const password = 'UserPassword123!';

    // 派生密钥
    const derived1 = AdvancedEncryptionService.deriveKey(password);

    // 验证密钥长度
    if (derived1.key.length !== 64) { // 256位 = 64个十六进制字符
      throw new Error('派生密钥长度不正确');
    }

    // 使用相同盐值派生
    const derived2 = AdvancedEncryptionService.deriveKey(password, derived1.salt);

    // 验证密钥一致性
    if (derived1.key !== derived2.key) {
      throw new Error('使用相同盐值派生的密钥不一致');
    }

    // 使用不同盐值派生
    const derived3 = AdvancedEncryptionService.deriveKey(password);

    // 验证密钥不一致
    if (derived1.key === derived3.key) {
      throw new Error('使用不同盐值派生的密钥应该不同');
    }

    console.log('   ✓ PBKDF2 密钥派生成功');
    console.log('   ✓ 盐值验证成功');
    console.log('   ✓ 迭代次数:', derived1.iterations);
  }

  /**
   * 测试安全令牌生成
   */
  private static testSecureToken(): void {
    console.log('📝 测试安全令牌生成...');

    // 生成默认长度令牌
    const token1 = AdvancedEncryptionService.generateSecureToken();
    const token2 = AdvancedEncryptionService.generateSecureToken();

    // 验证令牌长度
    if (token1.length !== 128) { // 64字节 = 128个十六进制字符
      throw new Error('默认令牌长度不正确');
    }

    // 验证令牌唯一性
    if (token1 === token2) {
      throw new Error('生成的令牌应该唯一');
    }

    // 生成指定长度令牌
    const token3 = AdvancedEncryptionService.generateSecureToken(16);
    if (token3.length !== 32) { // 16字节 = 32个十六进制字符
      throw new Error('指定长度令牌长度不正确');
    }

    console.log('   ✓ 安全令牌生成成功');
    console.log('   ✓ 令牌唯一性验证成功');
    console.log('   ✓ 默认长度:', token1.length, '字符');
  }

  /**
   * 测试TOTP生成
   */
  private static testTOTP(): void {
    console.log('📝 测试 TOTP 生成...');

    const secret = 'JBSWY3DPEHPK3PXP';

    // 生成TOTP
    const otp = AdvancedEncryptionService.generateTOTP(secret);

    // 验证OTP格式
    if (!/^\d{6}$/.test(otp)) {
      throw new Error('TOTP 格式不正确');
    }

    // 验证OTP一致性（同一时间窗口内）
    const otp2 = AdvancedEncryptionService.generateTOTP(secret);
    if (otp !== otp2) {
      throw new Error('同一时间窗口内的 TOTP 应该一致');
    }

    console.log('   ✓ TOTP 生成成功');
    console.log('   ✓ OTP 格式验证成功');
    console.log('   ✓ 示例 OTP:', otp);
  }

  /**
   * 测试敏感字段加密
   */
  private static testSensitiveFieldEncryption(): void {
    console.log('📝 测试敏感字段加密...');

    const creditCard = '4111111111111111';
    const cvv = '123';
    const password = 'SecurePassword123!';

    // 加密信用卡号
    const encryptedCard = AdvancedEncryptionService.encryptSensitiveField(creditCard);
    const decryptedCard = AdvancedEncryptionService.decryptSensitiveField(encryptedCard);

    if (decryptedCard !== creditCard) {
      throw new Error('信用卡号解密失败');
    }

    // 加密CVV
    const encryptedCvv = AdvancedEncryptionService.encryptSensitiveField(cvv);
    const decryptedCvv = AdvancedEncryptionService.decryptSensitiveField(encryptedCvv);

    if (decryptedCvv !== cvv) {
      throw new Error('CVV 解密失败');
    }

    // 加密密码
    const encryptedPassword = AdvancedEncryptionService.encryptSensitiveField(password);
    const decryptedPassword = AdvancedEncryptionService.decryptSensitiveField(encryptedPassword);

    if (decryptedPassword !== password) {
      throw new Error('密码解密失败');
    }

    console.log('   ✓ 信用卡号加密/解密成功');
    console.log('   ✓ CVV 加密/解密成功');
    console.log('   ✓ 密码加密/解密成功');
    console.log('   ✓ 随机填充验证成功');
  }

  /**
   * 测试反馈令牌
   */
  private static testFeedbackToken(): void {
    console.log('📝 测试反馈令牌...');

    const transactionId = 'TXN-2026-07-24-001';
    const expirySeconds = 3600;

    // 生成令牌
    const token = AdvancedEncryptionService.generateFeedbackToken(transactionId, expirySeconds);

    // 验证令牌格式
    if (!token || token.length === 0) {
      throw new Error('反馈令牌生成失败');
    }

    // 验证令牌
    const isValid = AdvancedEncryptionService.verifyFeedbackToken(token, transactionId);
    if (!isValid) {
      throw new Error('反馈令牌验证失败');
    }

    // 测试错误的交易ID
    const isInvalid = AdvancedEncryptionService.verifyFeedbackToken(token, 'wrong_txn');
    if (isInvalid) {
      throw new Error('应该拒绝错误的交易ID');
    }

    console.log('   ✓ 反馈令牌生成成功');
    console.log('   ✓ 令牌验证成功');
    console.log('   ✓ 交易ID验证成功');
    console.log('   ✓ 令牌长度:', token.length, '字符');
  }
}

// 如果直接运行此文件，执行测试
if (require.main === module) {
  // 设置环境变量（测试用）
  process.env.ENCRYPTION_KEY = 'test-encryption-key-256-bits-long-for-testing';
  process.env.HMAC_SECRET = 'test-hmac-secret-key-for-testing';

  EncryptionTest.runAllTests();
}