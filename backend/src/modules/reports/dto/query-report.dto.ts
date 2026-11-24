import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { WastageReason } from '@prisma/client';

export class QueryReportDto {
  @IsOptional()
  @IsString()
  dateFrom?: string;

  @IsOptional()
  @IsString()
  dateTo?: string;

  @IsOptional()
  @IsString()
  format?: 'json' | 'csv' = 'json';

  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @IsOptional()
  @IsEnum(WastageReason)
  reason?: WastageReason;
}
