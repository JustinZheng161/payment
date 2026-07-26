/**
 * 加密功能使用示例
 * 
 * 本示例展示如何使用收费中转平台的高级加密功能
 */

import { AdvancedEncryptionService } from '../src/encryption/advanced-encryption.service';

// 设置环境变量（实际使用时从.env文件读取）
process.env.ENCRYPTION_KEY = 'your-256-bit-encryption-key-here';
process.env.HMAC_SECRET = 'your-hmac-secret-here';

/**
 * 示例1: AES-256-GCM 加密/解密
 */
function example1_AES256GCM() {
  console.log('=== 示例1: AES-256-GCM 加密/解密 ===\n');

  // 敏感支付数据
  const paymentData = {
    cardNumber: '4111111111111111',
    cardHolder: 'Zhang San',
    expiryDate: '12/25',
    cvv: '123',
    amount: 9999.99,
    currency: 'CNY'
  };

  const plaintext = JSON.stringify(paymentData);
  const merchantId = 'MERCHANT_001';

  console.log('原始数据:', plaintext);

  // 加密（使用商户ID作为关联数据）
  const encrypted = AdvancedEncryptionService.encryptAES256GCM(plaintext, merchantId);
  console.log('\n加密结果:');
  console.log('  IV:', encrypted.iv);
  console.log('  密文:', encrypted.encrypted);
  console.log('  认证标签:', encrypted.authTag);
  console.log('  算法:', encrypted.algorithm);

  // 解密
  const decrypted = AdvancedEncryptionService.decryptAES256GCM(encrypted, merchantId);
  console.log('\n解密数据:', decrypted);

  // 验证数据完整性
  const parsed = JSON.parse(decrypted);
  console.log('\n验证结果:');
  console.log('  金额:', parsed.amount);
  console.log('  货币:', parsed.currency);
}

/**
 * 示例2: HMAC-SHA512 签名验证
 */
function example2_HMAC512() {
  console.log('\n\n=== 示例2: HMAC-SHA512 签名验证 ===\n');

  // 请求数据
  const requestData = {
    merchantId: 'M001',
    orderId: 'ORD20260724001',
    amount: 999.99,
    currency: 'CNY',
    timestamp: Math.floor(Date.now() / 1000)
  };

  // 构建签名字符串
  const signString = `${requestData.merchantId}:${requestData.orderId}:${requestData.amount}:${requestData.currency}:${requestData.timestamp}`;
  console.log('签名字符串:', signString);

  // 生成签名
  const signature = AdvancedEncryptionService.generateHMAC512(signString);
  console.log('\n生成的签名:', signature);

  // 验证签名
  const isValid = AdvancedEncryptionService.verifyHMAC512(signString, signature);
  console.log('\n签名验证结果:', isValid ? '✓ 有效' : '✗ 无效');

  // 测试篡改检测
  const tamperedSignString = signString.replace('999.99', '0.01');
  const isTamperedValid = AdvancedEncryptionService.verifyHMAC512(tamperedSignString, signature);
  console.log('篡改检测:', isTamperedValid ? '✗ 未检测到篡改' : '✓ 成功检测到篡改');
}

/**
 * 示例3: 敏感字段加密
 */
function example3_SensitiveFields() {
  console.log('\n\n=== 示例3: 敏感字段加密 ===\n');

  // 敏感数据
  const sensitiveData = [
    { type: '信用卡号', value: '4111111111111111' },
    { type: 'CVV', value: '123' },
    { type: '密码', value: 'MySecurePassword123!' },
    { type: '身份证号', value: '110101199001011234' }
  ];

  console.log('加密前:');
  sensitiveData.forEach(item => {
    console.log(`  ${item.type}: ${item.value}`);
  });

  // 加密所有敏感字段
  console.log('\n加密后:');
  const encryptedData = sensitiveData.map(item => {
    const encrypted = AdvancedEncryptionService.encryptSensitiveField(item.value);
    console.log(`  ${item.type}: ${encrypted.substring(0, 50)}...`);
    return { ...item, encrypted };
  });

  // 解密验证
  console.log('\n解密验证:');
  encryptedData.forEach(item => {
    const decrypted = AdvancedEncryptionService.decryptSensitiveField(item.encrypted);
    const isValid = decrypted === item.value;
    console.log(`  ${item.type}: ${isValid ? '✓ 成功' : '✗ 失败'}`);
  });
}

/**
 * 示例4: 生成安全令牌
 */
function example4_SecureTokens() {
  console.log('\n\n=== 示例4: 生成安全令牌 ===\n');

  // 生成不同长度的令牌
  const tokens = [
    { name: 'API密钥', length: 32 },
    { name: '会话令牌', length: 64 },
    { name: '刷新令牌', length: 128 }
  ];

  tokens.forEach(token => {
    const generated = AdvancedEncryptionService.generateSecureToken(token.length);
    console.log(`${token.name} (${token.length}字节):`);
    console.log(`  ${generated}`);
    console.log(`  长度: ${generated.length}字符\n`);
  });

  // 生成TOTP
  const secret = 'JBSWY3DPEHPK3PXP';
  const otp = AdvancedEncryptionService.generateTOTP(secret);
  console.log('动态验证码 (TOTP):');
  console.log(`  密钥: ${secret}`);
  console.log(`  验证码: ${otp}`);
  console.log('  有效期: 30秒');
}

/**
 * 示例5: 密钥派生
 */
function example5_KeyDerivation() {
  console.log('\n\n=== 示例5: PBKDF2 密钥派生 ===\n');

  const password = 'UserSecurePassword123!';

  // 派生密钥
  console.log('用户密码:', password);

  const derived = AdvancedEncryptionService.deriveKey(password);
  console.log('\n派生结果:');
  console.log('  密钥:', derived.key);
  console.log('  盐值:', derived.salt);
  console.log('  迭代次数:', derived.iterations);

  // 验证密码
  console.log('\n密码验证:');
  const derived2 = AdvancedEncryptionService.deriveKey(password, derived.salt);
  const isValid = derived.key === derived2.key;
  console.log('  验证结果:', isValid ? '✓ 密码正确' : '✗ 密码错误');

  // 错误密码验证
  const derived3 = AdvancedEncryptionService.deriveKey('WrongPassword', derived.salt);
  const isInvalid = derived.key === derived3.key;
  console.log('  错误密码:', isInvalid ? '✗ 未检测到错误' : '✓ 成功检测到错误密码');
}

/**
 * 示例6: 反馈令牌生成
 */
function example6_FeedbackTokens() {
  console.log('\n\n=== 示例6: 反馈令牌生成 ===\n');

  const transactionId = 'TXN-2026-07-24-001';
  const expirySeconds = 3600; // 1小时

  // 生成令牌
  const token = AdvancedEncryptionService.generateFeedbackToken(transactionId, expirySeconds);
  console.log('交易ID:', transactionId);
  console.log('有效期:', expirySeconds, '秒');
  console.log('\n生成的令牌:');
  console.log('  ', token);

  // 验证令牌
  const isValid = AdvancedEncryptionService.verifyFeedbackToken(token, transactionId);
  console.log('\n令牌验证:', isValid ? '✓ 有效' : '✗ 无效');

  // 错误交易ID验证
  const isInvalid = AdvancedEncryptionService.verifyFeedbackToken(token, 'WRONG_TXN');
  console.log('错误交易ID:', isInvalid ? '✗ 未检测到错误' : '✓ 成功检测到错误');
}

/**
 * 示例7: 数据完整性校验
 */
function example7_DataIntegrity() {
  console.log('\n\n=== 示例7: 数据完整性校验 ===\n');

  const originalData = JSON.stringify({
    orderId: 'ORD001',
    amount: 999.99,
    status: 'pending'
  });

  // 计算数据指纹
  const fingerprint = AdvancedEncryptionService.calculateFingerprint(originalData);
  console.log('原始数据:', originalData);
  console.log('\n数据指纹:', fingerprint);

  // 验证数据完整性
  const isValid = AdvancedEncryptionService.calculateFingerprint(originalData) === fingerprint;
  console.log('\n完整性验证:', isValid ? '✓ 数据完整' : '✗ 数据被篡改');

  // 模拟数据篡改
  const tamperedData = originalData.replace('999.99', '0.01');
  const tamperedFingerprint = AdvancedEncryptionService.calculateFingerprint(tamperedData);
  const isTampered = tamperedFingerprint === fingerprint;
  console.log('篡改检测:', isTampered ? '✗ 未检测到篡改' : '✓ 成功检测到篡改');
}

/**
 * 运行所有示例
 */
function runAllExamples() {
  console.log('🔐 收费中转平台加密功能示例\n');
  console.log('=' .repeat(50));

  example1_AES256GCM();
  example2_HMAC512();
  example3_SensitiveFields();
  example4_SecureTokens();
  example5_KeyDerivation();
  example6_FeedbackTokens();
  example7_DataIntegrity();

  console.log('\n' + '=' .repeat(50));
  console.log('\n✅ 所有示例运行完成！');
  console.log('\n💡 提示:');
  console.log('  - 在生产环境中，请使用强密码和安全的密钥');
  console.log('  - 定期轮换密钥以提高安全性');
  console.log('  - 使用HTTPS传输所有加密数据');
  console.log('  - 遵循PCI DSS安全标准');
}

// 运行示例
if (require.main === module) {
  runAllExamples();
}