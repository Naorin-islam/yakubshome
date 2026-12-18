import { Body, Controller, Get, Put } from '@nestjs/common';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service';
import { Public, Roles } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';

/** Starter value from .env.example; it may be a stranger's number. */
const SAMPLE_PHONE = '01700000000';

interface PropertySettings {
  propertyName?: string;
  propertyAddress?: string;
  ownerPhone?: string;
  electricityUnitRate: number;
  billDueDay: number;
}

const settingsSchema = z.object({
  propertyName: z.string().trim().min(2).max(120),
  propertyAddress: z.string().trim().max(300).default(''),
  ownerPhone: z.string().trim().max(20).default(''),
  electricityUnitRate: z.coerce.number().min(0).max(1000),
  billDueDay: z.coerce.number().int().min(1).max(28),
});

@Controller()
export class SettingsController {
  constructor(private readonly db: DatabaseService) {}

  /** Name and contact details for the homepage and page headers. */
  @Public()
  @Get('property')
  async property() {
    const { propertyName, propertyAddress, ownerPhone } = await this.get();
    return {
      propertyName: propertyName ?? '',
      propertyAddress: propertyAddress ?? '',
      ownerPhone: ownerPhone === SAMPLE_PHONE ? '' : (ownerPhone ?? ''),
    };
  }

  @Get('settings')
  async get(): Promise<PropertySettings> {
    const rows = await this.db.all<{ key: string; value: string }>(
      'SELECT key, value FROM settings',
    );
    const map: Record<string, string | undefined> = Object.fromEntries(
      rows.map((r) => [r.key, r.value]),
    );
    return {
      ...map,
      electricityUnitRate: Number(map.electricityUnitRate ?? 0),
      billDueDay: Number(map.billDueDay ?? 10),
    };
  }

  @Roles('OWNER')
  @Put('settings')
  async update(
    @Body(new ZodPipe(settingsSchema)) body: z.infer<typeof settingsSchema>,
  ) {
    await this.db.transaction(async () => {
      for (const [key, value] of Object.entries(body)) {
        await this.db.run(
          'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
          key,
          String(value),
        );
      }
    });
    return this.get();
  }
}
