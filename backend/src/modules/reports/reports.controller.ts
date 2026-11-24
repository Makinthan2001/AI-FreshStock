import {
  Controller,
  Get,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { ReportsService } from './reports.service.js';
import { QueryReportDto } from './dto/query-report.dto.js';

@Controller('reports')
@Roles(Role.ADMIN)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('sales')
  async getSalesReport(
    @Query() query: QueryReportDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    const result = await this.reportsService.getSalesReport(query, actorId, ipAddress, userAgent);

    if (result.isCsv) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      return res.send(result.csvData);
    }

    return res.json(result);
  }

  @Get('wastage')
  async getWastageReport(
    @Query() query: QueryReportDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    const result = await this.reportsService.getWastageReport(query, actorId, ipAddress, userAgent);

    if (result.isCsv) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      return res.send(result.csvData);
    }

    return res.json(result);
  }

  @Get('inventory')
  async getInventoryReport(
    @Query() query: QueryReportDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    const result = await this.reportsService.getInventoryReport(query, actorId, ipAddress, userAgent);

    if (result.isCsv) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      return res.send(result.csvData);
    }

    return res.json(result);
  }

  @Get('purchases')
  async getPurchasesReport(
    @Query() query: QueryReportDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    const result = await this.reportsService.getPurchasesReport(query, actorId, ipAddress, userAgent);

    if (result.isCsv) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      return res.send(result.csvData);
    }

    return res.json(result);
  }
}
