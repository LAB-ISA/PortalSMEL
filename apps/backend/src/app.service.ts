import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealthCheck() {
    return {
      service: 'festival-verao-back',
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
