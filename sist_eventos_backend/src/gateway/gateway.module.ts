import { Module } from '@nestjs/common';
import { GatewayGateway } from './gateway.gateway';
import { KafkaService } from '../common/kafka.service';

@Module({
  providers:[GatewayGateway, KafkaService]
})
export class GatewayModule {}
