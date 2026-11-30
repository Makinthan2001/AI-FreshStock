import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { SimulationService } from './simulation.service.js';
import { RunSimulationDto } from './dto/run-simulation.dto.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';

@Controller('simulation')
export class SimulationController {
  constructor(private readonly simulationService: SimulationService) {}

  @Post('run')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async runSimulation(
    @Body() dto: RunSimulationDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    const userAgent = req.headers['user-agent'];
    return this.simulationService.runSimulation(
      dto,
      actorId,
      ipAddress,
      userAgent,
    );
  }

  @Get()
  @Roles(Role.ADMIN)
  async findAll() {
    return this.simulationService.findAll();
  }

  @Get('latest')
  @Roles(Role.ADMIN)
  async getLatest() {
    return this.simulationService.getLatest();
  }

  @Get(':id')
  @Roles(Role.ADMIN)
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.simulationService.findOne(id);
  }
}
