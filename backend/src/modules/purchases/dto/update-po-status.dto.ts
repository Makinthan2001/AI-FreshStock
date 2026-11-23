import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PurchaseOrderStatus } from '@prisma/client';

export class UpdatePoStatusDto {
  @IsEnum(PurchaseOrderStatus, {
    message: 'Status must be a valid PurchaseOrderStatus (DRAFT, ORDERED, CANCELLED)',
  })
  @IsNotEmpty()
  status!: PurchaseOrderStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

