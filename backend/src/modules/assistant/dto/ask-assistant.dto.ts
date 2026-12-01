import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export enum AssistantScope {
  ALL = 'ALL',
  FORECAST = 'FORECAST',
  REPLENISHMENT = 'REPLENISHMENT',
  EXPIRY = 'EXPIRY',
  SIMULATION = 'SIMULATION',
}

export class AskAssistantDto {
  @IsString()
  @IsNotEmpty({ message: 'Question cannot be empty' })
  @MinLength(2, { message: 'Question must be at least 2 characters' })
  @MaxLength(600, { message: 'Question cannot exceed 600 characters' })
  question!: string;

  @IsOptional()
  @IsUUID('4', { message: 'productId must be a valid UUID' })
  productId?: string;

  @IsOptional()
  @IsEnum(AssistantScope, {
    message: 'scope must be ALL, FORECAST, REPLENISHMENT, EXPIRY, or SIMULATION',
  })
  scope?: AssistantScope = AssistantScope.ALL;
}
