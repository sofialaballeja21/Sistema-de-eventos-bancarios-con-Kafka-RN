import { Injectable, OnModuleInit } from '@nestjs/common';
import { KafkaService } from '../common/kafka.service';
import { randomUUID } from 'crypto';

@Injectable()
export class OrchestratorService implements OnModuleInit {
  constructor(private readonly kafkaService: KafkaService) {}

  async onModuleInit() {
    await this.startCommandConsumer();
  }

  private async startCommandConsumer() {
    const consumer = this.kafkaService.createConsumer('orchestrator-group');
    
    await consumer.connect();
    await consumer.subscribe({ topic: 'txn.commands', fromBeginning: true });

    await consumer.run({
      eachMessage: async ({ message }) => {
        if (!message.value) {
          console.log('Mensaje sin valor recibido en commands, ignorando...');
          return;
        }
        
        try {
          const event = JSON.parse(message.value.toString());
          await this.processCommand(event);
        } catch (error) {
          console.error('Error procesando comando:', error);
          await this.handleError(message, error);
        }
      },
    });
  }

  private async processCommand(event: any) {
    console.log('Procesando comando:', event.type);

    switch (event.type) {
      case 'txn.TransactionInitiated':
        await this.processTransactionInitiated(event);
        break;
      default:
        console.warn('Tipo de evento no manejado:', event.type);
    }
  }

  private async processTransactionInitiated(event: any) {
    const { transactionId, userId } = event;

    try {
      // 1. Reservar fondos
      const fundsReserved = await this.reserveFunds(event.payload);
      await this.emitEvent('txn.FundsReserved', transactionId, userId, fundsReserved);

      // 2. Chequear fraude
      const fraudChecked = await this.checkFraud(event.payload);
      await this.emitEvent('txn.FraudChecked', transactionId, userId, fraudChecked);

      // 3. Decidir commit o reversa basado en riesgo
      if (fraudChecked.risk === 'LOW') {
        const committed = await this.commitTransaction(event.payload);
        await this.emitEvent('txn.Committed', transactionId, userId, committed);
      } else {
        const reversed = await this.reverseTransaction('Riesgo alto detectado');
        await this.emitEvent('txn.Reversed', transactionId, userId, reversed);
      }

      // 4. Notificar resultado
      const notified = await this.sendNotification();
      await this.emitEvent('txn.Notified', transactionId, userId, notified);

    } catch (error) {
      console.error('Error en orquestación:', error);
      const reversed = await this.reverseTransaction(`Error: ${error.message}`);
      await this.emitEvent('txn.Reversed', transactionId, userId, reversed);
    }
  }

  // Simulaciones de servicios bancarios
  private async reserveFunds(payload: any) {
    await this.delay(500);
    return {
      ok: true,
      holdId: randomUUID(),
      amount: payload.amount
    };
  }

  private async checkFraud(payload: any) {
    await this.delay(800);
    const risk = Math.random() < 0.3 ? 'HIGH' : 'LOW';
    return { risk };
  }

  private async commitTransaction(payload: any) {
    await this.delay(300);
    return { ledgerTxId: randomUUID() };
  }

  private async reverseTransaction(reason: string) {
    await this.delay(200);
    return { reason };
  }

  private async sendNotification() {
    await this.delay(100);
    return { channels: ['email', 'sms'] };
  }

  private async emitEvent(type: string, transactionId: string, userId: string, payload: any) {
    const event = {
      id: randomUUID(),
      type,
      version: 1,
      ts: Date.now(),
      transactionId,
      userId,
      payload,
    };

    await this.kafkaService.sendMessage('txn.events', transactionId, event);
  }

  private async handleError(message: any, error: Error) {
    console.error('Enviando a DLQ:', error.message);
    
    const dlqEvent = {
      originalMessage: message.value ? message.value.toString() : 'Mensaje vacío',
      error: error.message,
      timestamp: new Date().toISOString(),
    };
    
    await this.kafkaService.sendMessage('txn.dlq', 'error', dlqEvent);
  }

  private delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}