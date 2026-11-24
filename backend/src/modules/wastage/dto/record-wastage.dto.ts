import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
} from 'class-validator';
import { WastageReason } from '@prisma/client';

export class RecordWastageDto {
  @IsUUID()
  @IsNotEmpty()
  productId: string;

  @IsOptional()
  @IsUUID()
  batchId?: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantityKg: number;

  @IsEnum(WastageReason)
  reason: WastageReason;

  @IsOptional()
  @IsString()
  notes?: string;
}
