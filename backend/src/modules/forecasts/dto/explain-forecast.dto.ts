import { IsNotEmpty, IsUUID } from 'class-validator';

export class ExplainForecastDto {
  @IsUUID()
  @IsNotEmpty()
  productId!: string;
}
