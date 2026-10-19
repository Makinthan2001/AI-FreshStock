import { Injectable } from '@nestjs/common';

@Injectable()
export class HealthService {
  getLiveness() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'ai-freshstock-backend',
    };
  }

  getReadiness() {
    // In Phase 1, ready returns basic system status; Phase 2 will check database connectivity
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'ai-freshstock-backend',
      checks: {
        system: 'healthy',
      },
    };
  }
}
