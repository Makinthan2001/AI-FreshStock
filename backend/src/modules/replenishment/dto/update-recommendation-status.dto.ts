import { IsEnum, IsNotEmpty } from 'class-validator';
import { RecommendationStatus } from '@prisma/client';

export class UpdateRecommendationStatusDto {
  @IsNotEmpty()
  @IsEnum(RecommendationStatus, {
    message: 'status must be PENDING, APPROVED, REJECTED, or ORDERED',
  })
  status!: RecommendationStatus;
}
