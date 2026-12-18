import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { idParam, round2 } from '../common/util';
import { BillsService } from '../bills/bills.controller';

const paymentSchema = z
  .object({
    billId: z.coerce.number().int().positive('Select a bill'),
    amount: z.coerce.number().positive('Amount must be greater than zero'),
    method: z.enum(['CASH', 'BKASH', 'NAGAD', 'ROCKET', 'BANK']),
    transactionId: z.string().trim().max(100).default(''),
    note: z.string().trim().max(300).default(''),
  })
  .refine((p) => p.method === 'CASH' || p.transactionId.length >= 4, {
    message: 'Transaction ID is required for mobile and bank payments',
    path: ['transactionId'],
  });

const reviewSchema = z.object({ note: z.string().trim().max(300).optional() });

interface PaymentRow {
  id: number;
  billId: number;
  userId: number;
  status: string;
}

const SELECT = `
  SELECT p.*, u.name AS tenantName, u.phone AS tenantPhone, r.roomNumber,
    b.month, b.totalAmount AS billTotal, b.paidAmount AS billPaid
  FROM payments p
  JOIN bills b ON b.id = p.billId
  JOIN tenancies t ON t.id = b.tenancyId
  JOIN rooms r ON r.id = t.roomId
  JOIN users u ON u.id = p.userId`;

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly bills: BillsService,
  ) {}

  @Get()
  async list(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    const where: string[] = [];
    const params: unknown[] = [];
    if (user.role === 'TENANT') {
      where.push('p.userId = ?');
      params.push(user.id);
    }
    if (status) {
      where.push('p.status = ?');
      params.push(status);
    }
    return this.db.all(
      `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.createdAt DESC`,
      ...params,
    );
  }

  private async find(id: number) {
    const payment = await this.db.get<PaymentRow>(
      `${SELECT} WHERE p.id = ?`,
      id,
    );
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodPipe(idParam)) id: number,
  ) {
    const payment = await this.find(id);
    if (user.role === 'TENANT' && payment.userId !== user.id) {
      throw new ForbiddenException();
    }
    return payment;
  }

  private async checkAmount(billId: number, amount: number) {
    const bill = await this.bills.find(billId);
    const remaining = round2(
      bill.totalAmount - bill.paidAmount - bill.pendingAmount,
    );
    if (remaining <= 0) {
      throw new BadRequestException(
        'This bill is already paid or has payments waiting for confirmation',
      );
    }
    if (amount > remaining) {
      throw new BadRequestException(
        `Amount cannot exceed the remaining due of ৳${remaining}`,
      );
    }
    return bill;
  }

  /** Tenant submits a payment; the owner confirms it after checking. */
  @Roles('TENANT')
  @Post()
  async submit(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(paymentSchema)) body: z.infer<typeof paymentSchema>,
  ) {
    const bill = await this.bills.find(body.billId);
    if (bill.tenantUserId !== user.id) throw new ForbiddenException();
    await this.checkAmount(body.billId, body.amount);
    const { id } = await this.db.run(
      'INSERT INTO payments (billId, userId, amount, method, transactionId, note) VALUES (?, ?, ?, ?, ?, ?)',
      body.billId,
      user.id,
      body.amount,
      body.method,
      body.transactionId,
      body.note,
    );
    return this.find(id);
  }

  /** Owner records a payment received directly (already confirmed). */
  @Roles('OWNER')
  @Post('record')
  async record(
    @Body(new ZodPipe(paymentSchema)) body: z.infer<typeof paymentSchema>,
  ) {
    const bill = await this.checkAmount(body.billId, body.amount);
    const id = await this.db.transaction(async () => {
      const { id } = await this.db.run(
        "INSERT INTO payments (billId, userId, amount, method, transactionId, note, status, reviewedAt) VALUES (?, ?, ?, ?, ?, ?, 'CONFIRMED', now())",
        body.billId,
        bill.tenantUserId,
        body.amount,
        body.method,
        body.transactionId,
        body.note,
      );
      await this.bills.refreshPaid(body.billId);
      return id;
    });
    return this.find(id);
  }

  private async review(
    id: number,
    status: 'CONFIRMED' | 'REJECTED',
    note?: string,
  ) {
    const payment = await this.find(id);
    if (payment.status !== 'PENDING') {
      throw new BadRequestException('This payment was already reviewed');
    }
    await this.db.transaction(async () => {
      await this.db.run(
        'UPDATE payments SET status = ?, note = COALESCE(?, note), reviewedAt = now() WHERE id = ?',
        status,
        note,
        id,
      );
      await this.bills.refreshPaid(payment.billId);
    });
    return this.find(id);
  }

  @Roles('OWNER')
  @Patch(':id/confirm')
  confirm(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(reviewSchema)) body: z.infer<typeof reviewSchema>,
  ) {
    return this.review(id, 'CONFIRMED', body.note);
  }

  @Roles('OWNER')
  @Patch(':id/reject')
  reject(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(reviewSchema)) body: z.infer<typeof reviewSchema>,
  ) {
    return this.review(id, 'REJECTED', body.note);
  }
}
