import { Module } from '@nestjs/common';
import { OrchestratorService } from './orchestrator.service';
import { KafkaService } from '../common/kafka.service';

@Module({
  providers: [OrchestratorService, KafkaService],
  
})
export class OrchestratorModule {}
