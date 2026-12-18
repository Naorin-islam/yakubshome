import { Controller, Get } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { Roles } from '../common/auth';
import { currentMonth } from '../common/util';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly db: DatabaseService) {}

  @Roles('OWNER')
  @Get()
  async summary() {
    const month = currentMonth();

    const rooms = await this.db.get<Record<string, number>>(`
      SELECT COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'AVAILABLE') AS available,
        COUNT(*) FILTER (WHERE status = 'OCCUPIED') AS occupied,
        COUNT(*) FILTER (WHERE status = 'MAINTENANCE') AS maintenance
      FROM rooms`);

    const counts = await this.db.get<Record<string, number>>(`
      SELECT
        (SELECT COUNT(*) FROM tenancies WHERE status = 'ACTIVE') AS activeTenants,
        (SELECT COUNT(*) FROM applications WHERE status = 'PENDING') AS pendingApplications,
        (SELECT COUNT(*) FROM payments WHERE status = 'PENDING') AS pendingPayments,
        (SELECT COUNT(*) FROM maintenance_requests WHERE status IN ('OPEN','IN_PROGRESS')) AS openMaintenance,
        (SELECT COUNT(*) FROM bills WHERE status != 'PAID') AS unpaidBills,
        (SELECT COALESCE(SUM(totalAmount - paidAmount), 0) FROM bills WHERE status != 'PAID') AS totalDue,
        (SELECT COALESCE(SUM(monthlyRent), 0) FROM tenancies WHERE status = 'ACTIVE') AS expectedRent`);

    const thisMonth = await this.db.get<Record<string, number>>(
      `SELECT COALESCE(SUM(totalAmount), 0) AS billed, COALESCE(SUM(paidAmount), 0) AS collected
       FROM bills WHERE month = ?`,
      month,
    );

    const income = await this.db.all<{ month: string; amount: number }>(`
      SELECT to_char(m, 'YYYY-MM') AS month,
        COALESCE((SELECT SUM(amount) FROM payments p
          WHERE p.status = 'CONFIRMED' AND to_char(p.createdAt, 'YYYY-MM') = to_char(m, 'YYYY-MM')), 0) AS amount
      FROM generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') AS m
      ORDER BY m`);

    const recentPayments = await this.db.all(`
      SELECT p.id, p.amount, p.method, p.status, p.createdAt, u.name AS tenantName, r.roomNumber
      FROM payments p
      JOIN bills b ON b.id = p.billId
      JOIN tenancies t ON t.id = b.tenancyId
      JOIN rooms r ON r.id = t.roomId
      JOIN users u ON u.id = p.userId
      ORDER BY p.createdAt DESC LIMIT 6`);

    const overdueBills = await this.db.all(
      `SELECT b.id, b.month, b.totalAmount, b.paidAmount, b.dueDate, u.name AS tenantName, r.roomNumber
       FROM bills b
       JOIN tenancies t ON t.id = b.tenancyId
       JOIN users u ON u.id = t.userId
       JOIN rooms r ON r.id = t.roomId
       WHERE b.status != 'PAID' AND b.dueDate < to_char(now(), 'YYYY-MM-DD')
       ORDER BY b.dueDate LIMIT 6`,
    );

    return {
      month,
      rooms,
      ...counts,
      billedThisMonth: thisMonth?.billed ?? 0,
      collectedThisMonth: thisMonth?.collected ?? 0,
      income,
      recentPayments,
      overdueBills,
    };
  }
}
