import { Module } from '@nestjs/common';
import { ApiModule } from './api/api.module';
import { OrchestratorModule } from './orchestrator/orchestrator.module';
import { GatewayModule } from './gateway/gateway.module';
@Module({
  imports: [ApiModule, OrchestratorModule, GatewayModule],
})
export class AppModule {}
