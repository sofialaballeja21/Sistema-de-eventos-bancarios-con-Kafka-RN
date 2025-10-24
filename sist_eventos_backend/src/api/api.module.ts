import { Module } from '@nestjs/common';
import { ApiController } from './api.controller';
import { KafkaService } from '../common/kafka.service';



@Module({
  controllers: [ApiController],
  providers: [KafkaService],
})
export class ApiModule {}
