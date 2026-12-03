import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentMethod } from '@prisma/client';

export class CreateRefundDto {
  @IsUUID('4', { message: 'saleId must be a valid UUID' })
  @IsNotEmpty()
  saleId!: string;

  @IsOptional()
  @IsUUID('4', { message: 'saleItemId must be a valid UUID' })
  saleItemId?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Refund amount must be greater than 0' })
  amount!: number;

  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Refund reason must be at least 5 characters' })
  @MaxLength(500)
  reason!: string;
}

export class RejectRefundDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class CompleteRefundDto {
  @IsEnum(PaymentMethod, {
    message: 'refundMethod must be CASH or SIMULATED',
  })
  @IsNotEmpty({ message: 'refundMethod is required' })
  refundMethod!: PaymentMethod;
}
