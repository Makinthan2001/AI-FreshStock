import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { WastageService } from './wastage.service.js';
import { RecordWastageDto } from './dto/record-wastage.dto.js';
import { QueryWastageDto } from './dto/query-wastage.dto.js';

@Controller('wastage')
@Roles(Role.ADMIN)
export class WastageController {
  constructor(private readonly wastageService: WastageService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async recordWastage(
    @Body() dto: RecordWastageDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.wastageService.recordWastage(dto, actorId, ipAddress, userAgent);
  }

  @Get()
  async getWastageRecords(@Query() query: QueryWastageDto) {
    return this.wastageService.getWastageRecords(query);
  }

  @Get('summary')
  async getWastageSummary(
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.wastageService.getWastageSummary(dateFrom, dateTo);
  }
}
