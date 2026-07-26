import crypto from 'crypto';
import CryptoJS from 'crypto-js';
import { env } from '../config/env';

export class EncryptionService {
  private static readonly key = env.encryptionKey;
  private static readonly hmacSecret = env.hmacSecret;

  /**
   * Encrypt data using AES-256-CBC
   */
  static encrypt(data: string): string {
    const iv = CryptoJS.lib.WordArray.random(16);
    const encrypted = CryptoJS.AES.encrypt(data, this.key, {
      iv: iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7
    });
    
    // Combine IV and encrypted data
    const combined = iv.concat(encrypted.ciphertext);
    return CryptoJS.enc.Base64.stringify(combined);
  }

  /**
   * Decrypt data using AES-256-CBC
   */
  static decrypt(encryptedData: string): string {
    const combined = CryptoJS.enc.Base64.parse(encryptedData);
    const iv = CryptoJS.lib.WordArray.create(combined.words.slice(0, 4));
    const ciphertext = CryptoJS.lib.WordArray.create(combined.words.slice(4));
    
    const cipherParams = CryptoJS.lib.CipherParams.create({
      ciphertext: ciphertext
    });
    
    const decrypted = CryptoJS.AES.decrypt(cipherParams, this.key, {
      iv: iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7
    });
    
    return decrypted.toString(CryptoJS.enc.Utf8);
  }

  /**
   * Generate HMAC signature for data integrity
   */
  static generateHmac(data: string): string {
    return CryptoJS.HmacSHA256(data, this.hmacSecret).toString();
  }

  /**
   * Verify HMAC signature (时间安全的比较)
   */
  static verifyHmac(data: string, signature: string): boolean {
    const expectedSignature = this.generateHmac(data);
    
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
   * Generate random token
   */
  static generateToken(length: number = 32): string {
    return CryptoJS.lib.WordArray.random(length).toString();
  }

  /**
   * Hash password using PBKDF2 (使用Node.js crypto模块，更可靠)
   */
  static hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return salt + ':' + hash;
  }

  /**
   * Verify password against hash
   */
  static verifyPassword(password: string, storedHash: string): boolean {
    const [salt, hash] = storedHash.split(':');
    const computedHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return computedHash === hash;
  }

  /**
   * Generate secure feedback URL token
   */
  static generateFeedbackToken(transactionId: string, expirySeconds: number): string {
    const timestamp = Math.floor(Date.now() / 1000);
    const data = `${transactionId}:${timestamp}:${expirySeconds}`;
    const signature = this.generateHmac(data);
    return `${data}:${signature}`;
  }

  /**
   * Verify feedback URL token
   */
  static verifyFeedbackToken(token: string, transactionId: string): boolean {
    const parts = token.split(':');
    if (parts.length !== 4) return false;
    
    const [tokenTransactionId, timestamp, expirySeconds, signature] = parts;
    const data = `${tokenTransactionId}:${timestamp}:${expirySeconds}`;
    
    // Verify signature
    if (!this.verifyHmac(data, signature)) return false;
    
    // Verify transaction ID
    if (tokenTransactionId !== transactionId) return false;
    
    // Check if token has expired
    const tokenTime = parseInt(timestamp, 10);
    const expiry = parseInt(expirySeconds, 10);
    const currentTime = Math.floor(Date.now() / 1000);
    
    return (currentTime - tokenTime) <= expiry;
  }
}