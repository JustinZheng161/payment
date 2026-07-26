import { Request, Response, NextFunction } from 'express';
import { AdvancedEncryptionService } from '../encryption/advanced-encryption.service';
import { Logger } from '../logging/logger';

/**
 * 加密中间件 - 自动加密/解密API请求和响应
 */
export class EncryptionMiddleware {

  /**
   * 请求解密中间件
   * 自动解密加密的请求体
   */
  static decryptRequest() {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        // 检查是否为加密请求
        const encryptionHeader = req.headers['x-encrypted'] as string;
        const keyId = req.headers['x-key-id'] as string;

        if (encryptionHeader === 'true' && req.body) {
          Logger.info('检测到加密请求', {
            path: req.path,
            keyId: keyId
          });

          // 验证请求时间戳（防止重放攻击）
          const timestamp = req.headers['x-timestamp'] as string;
          if (timestamp) {
            const requestAge = Date.now() - parseInt(timestamp, 10);
            if (requestAge > 300000) { // 5分钟有效期
              Logger.security('请求已过期', {
                path: req.path,
                requestAge: requestAge
              });
              return res.status(401).json({
                success: false,
                error: '请求已过期，请重新发起请求',
                timestamp: Date.now(),
                requestId: req.headers['x-request-id'] || ''
              });
            }
          }

          // 验证请求签名
          const signature = req.headers['x-signature'] as string;
          if (signature) {
            const requestData = JSON.stringify(req.body);
            const isValid = AdvancedEncryptionService.verifyHMAC512(requestData, signature);

            if (!isValid) {
              Logger.security('请求签名验证失败', {
                path: req.path,
                ip: req.ip
              });
              return res.status(401).json({
                success: false,
                error: '请求签名验证失败',
                timestamp: Date.now(),
                requestId: req.headers['x-request-id'] || ''
              });
            }
          }

          // 解密请求体
          if (req.body.encryptedData) {
            try {
              const decryptedData = AdvancedEncryptionService.decryptPaymentRequest(req.body);
              req.body = decryptedData;
              Logger.info('请求解密成功', { path: req.path });
            } catch (error) {
              Logger.error('请求解密失败', error as Error, { path: req.path });
              return res.status(400).json({
                success: false,
                error: '请求解密失败：数据可能被篡改',
                timestamp: Date.now(),
                requestId: req.headers['x-request-id'] || ''
              });
            }
          }
        }

        next();
      } catch (error) {
        Logger.error('加密中间件错误', error as Error, { path: req.path });
        next(error);
      }
    };
  }

  /**
   * 响应加密中间件
   * 自动加密响应数据
   */
  static encryptResponse() {
    return (req: Request, res: Response, next: NextFunction) => {
      // 检查客户端是否请求加密响应
      const acceptEncryption = req.headers['x-accept-encryption'] as string;

      if (acceptEncryption === 'true') {
        // 保存原始res.json方法
        const originalJson = res.json.bind(res);

        // 重写res.json方法
        res.json = function(data: any) {
          try {
            // 加密响应数据
            const encryptedData = AdvancedEncryptionService.encryptAES256GCM(
              JSON.stringify(data),
              req.path
            );

            // 生成响应签名
            const signature = AdvancedEncryptionService.generateHMAC512(JSON.stringify(data));

            // 返回加密响应
            const encryptedResponse = {
              encrypted: true,
              data: encryptedData,
              signature: signature,
              timestamp: Date.now(),
              requestId: req.headers['x-request-id'] || ''
            };

            Logger.info('响应加密成功', { path: req.path });
            return originalJson(encryptedResponse);
          } catch (error) {
            Logger.error('响应加密失败', error as Error, { path: req.path });
            // 加密失败时返回原始数据
            return originalJson(data);
          }
        };
      }

      next();
    };
  }

  /**
   * 生成API密钥对
   */
  static generateApiKeyPair() {
    return (req: Request, res: Response) => {
      try {
        const { merchantId } = req.body;

        if (!merchantId) {
          return res.status(400).json({
            success: false,
            error: '商户ID是必填项',
            timestamp: Date.now(),
            requestId: req.headers['x-request-id'] || ''
          });
        }

        // 生成RSA密钥对
        const keyPair = AdvancedEncryptionService.generateRSAKeyPair();

        // 生成API密钥
        const apiKey = AdvancedEncryptionService.generateSecureToken(32);
        const apiSecret = AdvancedEncryptionService.generateSecureToken(64);

        // 计算密钥指纹
        const fingerprint = AdvancedEncryptionService.calculateFingerprint(apiKey);

        Logger.info('API密钥对已生成', {
          merchantId: merchantId,
          fingerprint: fingerprint
        });

        res.status(200).json({
          success: true,
          data: {
            merchantId: merchantId,
            apiKey: apiKey,
            apiSecret: apiSecret,
            publicKey: keyPair.publicKey,
            fingerprint: fingerprint,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() // 1年有效期
          },
          timestamp: Date.now(),
          requestId: req.headers['x-request-id'] || ''
        });
      } catch (error) {
        Logger.error('生成API密钥失败', error as Error);
        res.status(500).json({
          success: false,
          error: '生成API密钥失败',
          timestamp: Date.now(),
          requestId: req.headers['x-request-id'] || ''
        });
      }
    };
  }

  /**
   * 验证API密钥中间件
   */
  static verifyApiKey() {
    return (req: Request, res: Response, next: NextFunction) => {
      const apiKey = req.headers['x-api-key'] as string;
      const apiSecret = req.headers['x-api-secret'] as string;
      const timestamp = req.headers['x-timestamp'] as string;
      const signature = req.headers['x-signature'] as string;

      // 检查必要的认证头
      if (!apiKey || !apiSecret || !timestamp || !signature) {
        Logger.security('缺少API认证信息', {
          path: req.path,
          ip: req.ip
        });
        return res.status(401).json({
          success: false,
          error: '缺少必要的认证信息',
          timestamp: Date.now(),
          requestId: req.headers['x-request-id'] || ''
        });
      }

      // 验证时间戳（防止重放攻击）
      const requestAge = Date.now() - parseInt(timestamp, 10);
      if (requestAge > 300000) { // 5分钟有效期
        Logger.security('API请求已过期', {
          path: req.path,
          requestAge: requestAge
        });
        return res.status(401).json({
          success: false,
          error: '请求已过期，请重新发起请求',
          timestamp: Date.now(),
          requestId: req.headers['x-request-id'] || ''
        });
      }

      // 构建签名数据
      const method = req.method;
      const path = req.path;
      const body = req.body ? JSON.stringify(req.body) : '';
      const signData = `${method}:${path}:${timestamp}:${body}`;

      // 验证签名（在实际应用中，应该从数据库获取apiSecret）
      const expectedSignature = AdvancedEncryptionService.generateHMAC512(signData, apiSecret);

      if (!AdvancedEncryptionService.secureCompare(signature, expectedSignature)) {
        Logger.security('API签名验证失败', {
          path: req.path,
          ip: req.ip,
          providedSignature: signature.substring(0, 20) + '...'
        });
        return res.status(401).json({
          success: false,
          error: '签名验证失败',
          timestamp: Date.now(),
          requestId: req.headers['x-request-id'] || ''
        });
      }

      // 将API密钥信息添加到请求对象
      (req as any).apiKey = apiKey;
      (req as any).merchantId = req.headers['x-merchant-id'];

      Logger.info('API认证成功', {
        path: req.path,
        apiKey: apiKey.substring(0, 8) + '...'
      });

      next();
    };
  }

  /**
   * 生成请求签名
   */
  static generateRequestSignature(
    method: string,
    path: string,
    body: any,
    apiSecret: string
  ): { signature: string; timestamp: string } {
    const timestamp = Date.now().toString();
    const bodyString = body ? JSON.stringify(body) : '';
    const signData = `${method}:${path}:${timestamp}:${bodyString}`;
    const signature = AdvancedEncryptionService.generateHMAC512(signData, apiSecret);

    return { signature, timestamp };
  }
}