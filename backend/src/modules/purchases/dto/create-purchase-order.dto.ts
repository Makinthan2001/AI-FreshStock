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

export class CreatePurchaseOrderItemDto {
  @IsUUID('4', { message: 'productId must be a valid UUID' })
  @IsNotEmpty()
  productId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive({ message: 'Ordered quantity must be greater than 0' })
  orderedQtyKg!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Unit cost must be greater than 0' })
  unitCost!: number;
}

export class CreatePurchaseOrderDto {
  @IsUUID('4', { message: 'supplierId must be a valid UUID' })
  @IsNotEmpty()
  supplierId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsDateString({}, { message: 'expectedAt must be an ISO 8601 date string' })
  expectedAt?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Purchase order must contain at least one item' })
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseOrderItemDto)
  items!: CreatePurchaseOrderItemDto[];
}

