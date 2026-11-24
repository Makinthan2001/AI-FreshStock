import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { NotificationsService } from './notifications.service.js';
import { QueryNotificationsDto } from './dto/query-notifications.dto.js';

@Controller('notifications')
@Roles(Role.ADMIN)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Post('scan')
  @HttpCode(HttpStatus.OK)
  async scanAndGenerateAlerts() {
    return this.notificationsService.scanAndGenerateAlerts();
  }

  @Get()
  async getNotifications(@Query() query: QueryNotificationsDto) {
    return this.notificationsService.getNotifications(query);
  }

  @Patch(':id/read')
  async markAsRead(@Param('id', ParseUUIDPipe) id: string) {
    return this.notificationsService.markAsRead(id);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  async markAllAsRead() {
    return this.notificationsService.markAllAsRead();
  }

  @Delete(':id')
  async deleteNotification(@Param('id', ParseUUIDPipe) id: string) {
    return this.notificationsService.deleteNotification(id);
  }
}
