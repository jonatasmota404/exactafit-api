import { Body, Controller, Param, Put, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { DayLogsService } from './day-logs.service';
import { DayLogParamDto, PutDayLogDto } from './dto/put-day-log.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; email?: string };
}

@UseGuards(AuthGuard)
@Controller('day-logs')
export class DayLogsController {
  constructor(private readonly service: DayLogsService) {}

  @Put(':date')
  put(
    @Req() req: AuthenticatedRequest,
    @Param() params: DayLogParamDto,
    @Body() dto: PutDayLogDto,
  ) {
    return this.service.put(req.user.sub, params.date, dto);
  }
}
