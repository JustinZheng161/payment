import fs from 'fs';
import path from 'path';
import { env } from '../config/env';
import { LogEntry } from '../types';

export class Logger {
  private static logDirectory = path.dirname(env.logFile);

  /**
   * Ensure log directory exists
   */
  private static ensureLogDirectory(): void {
    if (!fs.existsSync(this.logDirectory)) {
      fs.mkdirSync(this.logDirectory, { recursive: true });
    }
  }

  /**
   * Format log entry for file output
   */
  private static formatLogEntry(entry: LogEntry): string {
    const timestamp = entry.timestamp.toISOString();
    const level = entry.level.toUpperCase().padEnd(5);
    const requestId = entry.requestId ? `[${entry.requestId}]` : '';
    const merchantId = entry.merchantId ? `[${entry.merchantId}]` : '';
    const ipAddress = entry.ipAddress ? `[${entry.ipAddress}]` : '';
    
    let message = `${timestamp} ${level} ${requestId}${merchantId}${ipAddress} ${entry.message}`;
    
    if (entry.metadata) {
      message += ` ${JSON.stringify(entry.metadata)}`;
    }
    
    return message;
  }

  /**
   * Write log entry to file
   */
  private static writeToFile(entry: LogEntry): void {
    try {
      this.ensureLogDirectory();
      const logEntry = this.formatLogEntry(entry) + '\n';
      fs.appendFileSync(env.logFile, logEntry);
    } catch (error) {
      console.error('Failed to write to log file:', error);
    }
  }

  /**
   * Log info message
   */
  static info(message: string, metadata?: Record<string, any>): void {
    const entry: LogEntry = {
      level: 'info',
      message,
      timestamp: new Date(),
      metadata
    };
    
    console.log(`[INFO] ${message}`, metadata || '');
    this.writeToFile(entry);
  }

  /**
   * Log warning message
   */
  static warn(message: string, metadata?: Record<string, any>): void {
    const entry: LogEntry = {
      level: 'warn',
      message,
      timestamp: new Date(),
      metadata
    };
    
    console.warn(`[WARN] ${message}`, metadata || '');
    this.writeToFile(entry);
  }

  /**
   * Log error message
   */
  static error(message: string, error?: Error, metadata?: Record<string, any>): void {
    const entry: LogEntry = {
      level: 'error',
      message,
      timestamp: new Date(),
      metadata: {
        ...metadata,
        error: error ? {
          name: error.name,
          message: error.message,
          stack: error.stack
        } : undefined
      }
    };
    
    console.error(`[ERROR] ${message}`, error || '', metadata || '');
    this.writeToFile(entry);
  }

  /**
   * Log debug message (only in development)
   */
  static debug(message: string, metadata?: Record<string, any>): void {
    if (env.nodeEnv === 'development') {
      const entry: LogEntry = {
        level: 'debug',
        message,
        timestamp: new Date(),
        metadata
      };
      
      console.debug(`[DEBUG] ${message}`, metadata || '');
      this.writeToFile(entry);
    }
  }

  /**
   * Log security event
   */
  static security(event: string, details: Record<string, any>): void {
    const entry: LogEntry = {
      level: 'warn',
      message: `SECURITY: ${event}`,
      timestamp: new Date(),
      metadata: {
        ...details,
        securityEvent: true
      }
    };
    
    console.warn(`[SECURITY] ${event}`, details);
    this.writeToFile(entry);
  }

  /**
   * Log payment transaction
   */
  static transaction(transactionId: string, action: string, details: Record<string, any>): void {
    const entry: LogEntry = {
      level: 'info',
      message: `TRANSACTION: ${action}`,
      timestamp: new Date(),
      metadata: {
        ...details,
        transactionId,
        transactionLog: true
      }
    };
    
    console.log(`[TRANSACTION] ${action}`, details);
    this.writeToFile(entry);
  }

  /**
   * Log API request
   */
  static apiRequest(requestId: string, method: string, url: string, ip: string, userAgent: string): void {
    const entry: LogEntry = {
      level: 'info',
      message: `API REQUEST: ${method} ${url}`,
      timestamp: new Date(),
      requestId,
      ipAddress: ip,
      metadata: {
        method,
        url,
        userAgent,
        apiRequest: true
      }
    };
    
    console.log(`[API] ${method} ${url} from ${ip}`);
    this.writeToFile(entry);
  }

  /**
   * Log API response
   */
  static apiResponse(requestId: string, statusCode: number, responseTime: number): void {
    const entry: LogEntry = {
      level: 'info',
      message: `API RESPONSE: ${statusCode} in ${responseTime}ms`,
      timestamp: new Date(),
      requestId,
      metadata: {
        statusCode,
        responseTime,
        apiResponse: true
      }
    };
    
    console.log(`[API] Response ${statusCode} in ${responseTime}ms`);
    this.writeToFile(entry);
  }
}