import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Injectable,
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
import { dateString, idParam, monthString, round2 } from '../common/util';

export interface BillRow {
  id: number;
  tenancyId: number;
  tenantUserId: number;
  month: string;
  rentAmount: number;
  previousReading: number;
  currentReading: number;
  unitRate: number;
  otherCharges: number;
  otherNote: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: string;
}

export const BILL_SELECT = `
  SELECT b.*, t.userId AS tenantUserId, u.name AS tenantName, u.phone AS tenantPhone,
    r.roomNumber,
    COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.billId = b.id AND p.status = 'PENDING'), 0) AS pendingAmount
  FROM bills b
  JOIN tenancies t ON t.id = b.tenancyId
  JOIN users u ON u.id = t.userId
  JOIN rooms r ON r.id = t.roomId`;

@Injectable()
export class BillsService {
  constructor(private readonly db: DatabaseService) {}

  async find(id: number) {
    const bill = await this.db.get<BillRow & { pendingAmount: number }>(
      `${BILL_SELECT} WHERE b.id = ?`,
      id,
    );
    if (!bill) throw new NotFoundException('Bill not found');
    return bill;
  }

  /** Recalculates paidAmount and status from confirmed payments. */
  async refreshPaid(billId: number) {
    await this.db.run(
      `UPDATE bills SET
         paidAmount = COALESCE((SELECT SUM(amount) FROM payments WHERE billId = bills.id AND status = 'CONFIRMED'), 0)
       WHERE id = ?`,
      billId,
    );
    await this.db.run(
      `UPDATE bills SET status = CASE
         WHEN paidAmount >= totalAmount THEN 'PAID'
         WHEN paidAmount > 0 THEN 'PARTIAL'
         ELSE 'UNPAID' END
       WHERE id = ?`,
      billId,
    );
  }

  async settings() {
    const rows = await this.db.all<{ key: string; value: string }>(
      'SELECT key, value FROM settings',
    );
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return {
      unitRate: Number(map.electricityUnitRate ?? 0),
      dueDay: Math.min(28, Math.max(1, Number(map.billDueDay ?? 10))),
    };
  }

  async previousReading(tenancyId: number, month: string) {
    const last = await this.db.get<{ currentReading: number }>(
      'SELECT currentReading FROM bills WHERE tenancyId = ? AND month < ? ORDER BY month DESC LIMIT 1',
      tenancyId,
      month,
    );
    return last?.currentReading ?? 0;
  }
}

const createSchema = z.object({
  tenancyId: z.coerce.number().int().positive('Select a tenant'),
  month: monthString,
  previousReading: z.coerce.number().min(0).optional(),
  currentReading: z.coerce.number().min(0).default(0),
  unitRate: z.coerce.number().min(0).optional(),
  otherCharges: z.coerce.number().min(0).default(0),
  otherNote: z.string().trim().max(300).default(''),
  dueDate: dateString.optional(),
});

const updateSchema = createSchema
  .omit({ tenancyId: true, month: true })
  .extend({
    rentAmount: z.coerce.number().min(0).optional(),
  });

const generateSchema = z.object({ month: monthString });

function computeTotals(input: {
  rentAmount: number;
  previousReading: number;
  currentReading: number;
  unitRate: number;
  otherCharges: number;
}) {
  // A current reading of 0 means the meter has not been read yet.
  const units =
    input.currentReading > 0
      ? round2(input.currentReading - input.previousReading)
      : 0;
  if (units < 0) {
    throw new BadRequestException(
      'Current meter reading cannot be lower than the previous reading',
    );
  }
  const electricityAmount = round2(units * input.unitRate);
  const totalAmount = round2(
    input.rentAmount + electricityAmount + input.otherCharges,
  );
  return { units, electricityAmount, totalAmount };
}

@Controller('bills')
export class BillsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly bills: BillsService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
    @Query('status') status?: string,
  ) {
    const where: string[] = [];
    const params: unknown[] = [];
    if (user.role === 'TENANT') {
      where.push('t.userId = ?');
      params.push(user.id);
    }
    if (month) {
      where.push('b.month = ?');
      params.push(month);
    }
    if (status) {
      where.push('b.status = ?');
      params.push(status);
    }
    return this.db.all(
      `${BILL_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY b.month DESC, r.roomNumber`,
      ...params,
    );
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodPipe(idParam)) id: number,
  ) {
    const bill = await this.bills.find(id);
    if (user.role === 'TENANT' && bill.tenantUserId !== user.id) {
      throw new ForbiddenException();
    }
    const payments = await this.db.all(
      'SELECT * FROM payments WHERE billId = ? ORDER BY createdAt DESC',
      id,
    );
    return { ...bill, payments };
  }

  @Roles('OWNER')
  @Post('generate')
  async generate(
    @Body(new ZodPipe(generateSchema)) body: z.infer<typeof generateSchema>,
  ) {
    const { unitRate, dueDay } = await this.bills.settings();
    const tenancies = await this.db.all<{ id: number; monthlyRent: number }>(
      `SELECT t.id, t.monthlyRent FROM tenancies t
       WHERE t.status = 'ACTIVE' AND substr(t.startDate, 1, 7) <= ?
         AND NOT EXISTS (SELECT 1 FROM bills b WHERE b.tenancyId = t.id AND b.month = ?)`,
      body.month,
      body.month,
    );
    const dueDate = `${body.month}-${String(dueDay).padStart(2, '0')}`;
    await this.db.transaction(async () => {
      for (const t of tenancies) {
        const previousReading = await this.bills.previousReading(
          t.id,
          body.month,
        );
        await this.db.run(
          `INSERT INTO bills (tenancyId, month, rentAmount, previousReading, currentReading, unitRate, totalAmount, dueDate)
           VALUES (?, ?, ?, ?, 0, ?, ?, ?)`,
          t.id,
          body.month,
          t.monthlyRent,
          previousReading,
          unitRate,
          t.monthlyRent,
          dueDate,
        );
      }
    });
    return { created: tenancies.length };
  }

  @Roles('OWNER')
  @Post()
  async create(
    @Body(new ZodPipe(createSchema)) body: z.infer<typeof createSchema>,
  ) {
    const tenancy = await this.db.get<{ monthlyRent: number; status: string }>(
      'SELECT monthlyRent, status FROM tenancies WHERE id = ?',
      body.tenancyId,
    );
    if (!tenancy) throw new NotFoundException('Tenant not found');
    if (
      await this.db.get(
        'SELECT id FROM bills WHERE tenancyId = ? AND month = ?',
        body.tenancyId,
        body.month,
      )
    ) {
      throw new BadRequestException(
        'A bill for this tenant and month already exists',
      );
    }
    const { unitRate, dueDay } = await this.bills.settings();
    const data = {
      rentAmount: tenancy.monthlyRent,
      previousReading:
        body.previousReading ??
        (await this.bills.previousReading(body.tenancyId, body.month)),
      currentReading: body.currentReading,
      unitRate: body.unitRate ?? unitRate,
      otherCharges: body.otherCharges,
    };
    const totals = computeTotals(data);
    const { id } = await this.db.run(
      `INSERT INTO bills (tenancyId, month, rentAmount, previousReading, currentReading, units, unitRate,
         electricityAmount, otherCharges, otherNote, totalAmount, dueDate)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      body.tenancyId,
      body.month,
      data.rentAmount,
      data.previousReading,
      data.currentReading,
      totals.units,
      data.unitRate,
      totals.electricityAmount,
      data.otherCharges,
      body.otherNote,
      totals.totalAmount,
      body.dueDate ?? `${body.month}-${String(dueDay).padStart(2, '0')}`,
    );
    return this.bills.find(id);
  }

  @Roles('OWNER')
  @Patch(':id')
  async update(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(updateSchema)) body: z.infer<typeof updateSchema>,
  ) {
    const bill = await this.bills.find(id);
    const data = {
      rentAmount: body.rentAmount ?? bill.rentAmount,
      previousReading: body.previousReading ?? bill.previousReading,
      currentReading: body.currentReading,
      unitRate: body.unitRate ?? bill.unitRate,
      otherCharges: body.otherCharges,
    };
    const totals = computeTotals(data);
    if (totals.totalAmount < bill.paidAmount) {
      throw new BadRequestException(
        'Bill total cannot be lower than the amount already paid',
      );
    }
    await this.db.run(
      `UPDATE bills SET rentAmount = ?, previousReading = ?, currentReading = ?, units = ?, unitRate = ?,
         electricityAmount = ?, otherCharges = ?, otherNote = ?, totalAmount = ?, dueDate = ?
       WHERE id = ?`,
      data.rentAmount,
      data.previousReading,
      data.currentReading,
      totals.units,
      data.unitRate,
      totals.electricityAmount,
      data.otherCharges,
      body.otherNote,
      totals.totalAmount,
      body.dueDate ?? bill.dueDate,
      id,
    );
    await this.bills.refreshPaid(id);
    return this.bills.find(id);
  }

  @Roles('OWNER')
  @Delete(':id')
  async remove(@Param('id', new ZodPipe(idParam)) id: number) {
    await this.bills.find(id);
    if (
      await this.db.get(
        "SELECT id FROM payments WHERE billId = ? AND status != 'REJECTED'",
        id,
      )
    ) {
      throw new BadRequestException(
        'This bill has payments and cannot be deleted',
      );
    }
    await this.db.run('DELETE FROM bills WHERE id = ?', id);
    return { success: true };
  }
}
