import fs from 'fs';
import path from 'path';
import { PaymentStatus } from '../types';
import { Logger } from '../logging/logger';

export class PaymentStorage {
  private static dataDir: string = path.resolve(__dirname, '../../data');
  private static filePath: string = path.join(this.dataDir, 'payments.json');
  private static initialized: boolean = false;

  static async init(): Promise<void> {
    if (this.initialized) return;

    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
      }

      if (!fs.existsSync(this.filePath)) {
        fs.writeFileSync(this.filePath, JSON.stringify({}, null, 2), { mode: 0o600 });
      }

      this.initialized = true;
      Logger.info('Payment storage initialized', { path: this.filePath });
    } catch (error) {
      Logger.error('Failed to initialize payment storage', error as Error);
    }
  }

  private static readAll(): Record<string, PaymentStatus> {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      return JSON.parse(raw) as Record<string, PaymentStatus>;
    } catch {
      return {};
    }
  }

  private static writeAll(data: Record<string, PaymentStatus>): void {
    const tmpPath = this.filePath + '.tmp';
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
  }

  static async save(transactionId: string, payment: PaymentStatus): Promise<void> {
    await this.init();
    const all = this.readAll();
    all[transactionId] = payment;
    this.writeAll(all);
  }

  static async get(transactionId: string): Promise<PaymentStatus | null> {
    await this.init();
    const all = this.readAll();
    return all[transactionId] || null;
  }

  static async update(transactionId: string, payment: PaymentStatus): Promise<void> {
    await this.init();
    const all = this.readAll();
    if (!all[transactionId]) {
      throw new Error('Payment not found');
    }
    all[transactionId] = payment;
    this.writeAll(all);
  }

  static async findByMerchant(merchantId: string): Promise<PaymentStatus[]> {
    await this.init();
    const all = this.readAll();
    return Object.values(all).filter(p => p.merchantId === merchantId);
  }

  static async delete(transactionId: string): Promise<void> {
    await this.init();
    const all = this.readAll();
    delete all[transactionId];
    this.writeAll(all);
  }

  static async count(): Promise<number> {
    await this.init();
    const all = this.readAll();
    return Object.keys(all).length;
  }
}
