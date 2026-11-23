import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ReceiveDeliveryItemDto {
  @IsUUID('4', { message: 'purchaseOrderItemId must be a valid UUID' })
  @IsNotEmpty()
  purchaseOrderItemId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive({ message: 'Received quantity must be greater than 0' })
  receivedQtyKg!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Unit cost must be greater than 0' })
  unitCost?: number;

  @IsOptional()
  @IsDateString({}, { message: 'expiryDate must be an ISO 8601 date string' })
  expiryDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  batchNumber?: string;
}

export class ReceiveDeliveryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  receiveKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Delivery receipt must contain at least one item' })
  @ValidateNested({ each: true })
  @Type(() => ReceiveDeliveryItemDto)
  items!: ReceiveDeliveryItemDto[];
}

