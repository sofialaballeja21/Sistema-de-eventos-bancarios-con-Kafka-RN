import { Controller, Post, Body } from '@nestjs/common';
import { KafkaService } from '../common/kafka.service';
import { randomUUID } from 'crypto';

@Controller('transactions')
export class ApiController {
  constructor(private readonly kafkaService: KafkaService) {}

  @Post()
  async createTransaction(@Body() transactionData: {
    fromAccount: string;
    toAccount: string;
    amount: number;
    currency: string;
    userId: string;
  }) {
    const transactionId = randomUUID();
    
    const event = {
      id: randomUUID(),
      type: 'txn.TransactionInitiated',
      version: 1,
      ts: Date.now(),
      transactionId,
      userId: transactionData.userId,
      payload: transactionData,
    };

    await this.kafkaService.sendMessage('txn.commands', transactionId, event);

    return {
      transactionId,
      status: 'initiated',
      message: 'Transacción iniciada, procesando...'
    };
  }
}