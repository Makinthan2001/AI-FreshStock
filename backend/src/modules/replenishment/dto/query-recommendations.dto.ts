import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { RecommendationStatus } from '@prisma/client';

export class QueryRecommendationsDto {
  @IsOptional()
  @IsEnum(RecommendationStatus, {
    message: 'status must be PENDING, APPROVED, REJECTED, or ORDERED',
  })
  status?: RecommendationStatus;

  @IsOptional()
  @IsUUID('4', { message: 'productId must be a valid UUID' })
  productId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;
}
