import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { PaymentStatus } from '../types';
import { Logger } from '../logging/logger';

const statuses: ReadonlySet<string> = new Set(['pending', 'processing', 'completed', 'failed', 'refunded']);

export class PaymentStorageError extends Error {
  constructor() {
    super('Payment storage is temporarily unavailable');
    this.name = 'PaymentStorageError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function storedDate(value: unknown): Date {
  if (typeof value !== 'string' && !(value instanceof Date)) throw new PaymentStorageError();
  const date = new Date(value instanceof Date ? value.getTime() : value);
  if (!Number.isFinite(date.getTime())) throw new PaymentStorageError();
  return date;
}

function paymentFromRecord(id: string, value: unknown): PaymentStatus {
  if (!isRecord(value) || id !== value.transactionId || id.length === 0
      || typeof value.status !== 'string' || !statuses.has(value.status)
      || typeof value.amount !== 'number' || !Number.isFinite(value.amount) || value.amount <= 0
      || typeof value.currency !== 'string' || !value.currency
      || typeof value.merchantId !== 'string' || !value.merchantId
      || typeof value.orderId !== 'string' || !value.orderId
      || typeof value.feedbackUrl !== 'string' || !value.feedbackUrl
      || (value.metadata !== undefined && !isRecord(value.metadata))) {
    throw new PaymentStorageError();
  }
  return {
    transactionId: id,
    status: value.status as PaymentStatus['status'],
    amount: value.amount,
    currency: value.currency,
    merchantId: value.merchantId,
    orderId: value.orderId,
    feedbackUrl: value.feedbackUrl,
    createdAt: storedDate(value.createdAt),
    updatedAt: storedDate(value.updatedAt),
    ...(value.metadata === undefined ? {} : { metadata: value.metadata }),
  };
}

export class PaymentStorage {
  private static readonly dataDir = path.resolve(process.env.PAYMENT_STORE_DIR || path.resolve(__dirname, '../../data'));
  private static readonly filePath = path.join(this.dataDir, 'payments.json');
  private static initialized = false;

  static async init(): Promise<void> {
    if (this.initialized) return;
    try {
      fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
      try {
        // Only initialise a file that does not already exist. Do not reset a damaged file.
        fs.writeFileSync(this.filePath, '{}\n', { mode: 0o600, flag: 'wx' });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
      this.initialized = true;
    } catch {
      Logger.error('Payment storage initialization failed');
      throw new PaymentStorageError();
    }
  }

  private static readAll(): Map<string, PaymentStatus> {
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
      if (!isRecord(parsed)) throw new PaymentStorageError();
      return new Map(Object.entries(parsed).map(([id, value]) => [id, paymentFromRecord(id, value)]));
    } catch {
      Logger.error('Payment storage could not be read or validated');
      throw new PaymentStorageError();
    }
  }

  private static writeAll(data: Map<string, PaymentStatus>): void {
    const tempPath = this.filePath + '.' + randomUUID() + '.tmp';
    try {
      fs.writeFileSync(tempPath, JSON.stringify(Object.fromEntries(data), null, 2) + '\n',
        { mode: 0o600, flag: 'wx' });
      fs.renameSync(tempPath, this.filePath);
    } catch {
      // Best-effort cleanup: returning an error is preferable to claiming persistence.
      try { fs.rmSync(tempPath, { force: true }); } catch { /* retain the original error */ }
      Logger.error('Payment storage replacement failed');
      throw new PaymentStorageError();
    }
  }

  static async save(transactionId: string, payment: PaymentStatus): Promise<void> {
    await this.init();
    const all = this.readAll();
    all.set(transactionId, paymentFromRecord(transactionId, payment));
    this.writeAll(all);
  }

  static async get(transactionId: string): Promise<PaymentStatus | null> {
    await this.init();
    return this.readAll().get(transactionId) ?? null;
  }

  static async update(transactionId: string, payment: PaymentStatus): Promise<void> {
    await this.init();
    const all = this.readAll();
    if (!all.has(transactionId)) throw new Error('Payment not found');
    all.set(transactionId, paymentFromRecord(transactionId, payment));
    this.writeAll(all);
  }

  static async findByMerchant(merchantId: string): Promise<PaymentStatus[]> {
    await this.init();
    return [...this.readAll().values()].filter(payment => payment.merchantId === merchantId);
  }

  static async delete(transactionId: string): Promise<void> {
    await this.init();
    const all = this.readAll();
    if (all.delete(transactionId)) this.writeAll(all);
  }

  static async count(): Promise<number> {
    await this.init();
    return this.readAll().size;
  }
}
