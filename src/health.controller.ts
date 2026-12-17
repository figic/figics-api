import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('health')
@Controller({ version: VERSION_NEUTRAL })
export class HealthController {
  @Get()
  root() {
    return {
      service: 'figics-api',
      api: '/v1',
      health: '/health',
      docs: '/api/docs',
    };
  }

  @Get('health')
  health() {
    return { status: 'ok', service: 'figics-api' };
  }
}
