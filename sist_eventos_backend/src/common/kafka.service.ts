import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Kafka, Producer, Consumer, Admin } from 'kafkajs';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private kafka: Kafka;
  private producer: Producer;
  private admin: Admin;

  constructor() {
    this.kafka = new Kafka({
      clientId: 'bank-events-system',
      brokers: ['localhost:9092'],
    });
    this.producer = this.kafka.producer();
    this.admin = this.kafka.admin();
  }

  async onModuleInit() {
    await this.producer.connect();
    await this.createTopics();
  }

  async onModuleDestroy() {
    await this.producer.disconnect();
  }

  private async createTopics() {
    await this.admin.connect();
    const topics = ['txn.commands', 'txn.events', 'txn.dlq'];
    
    for (const topic of topics) {
      try {
        await this.admin.createTopics({
          topics: [{
            topic,
            numPartitions: 3,
            replicationFactor: 1,
          }],
        });
        console.log(`Topic ${topic} creado/verificado`);
      } catch (error) {
        console.log(`Topic ${topic} ya existe`);
      }
    }
    
    await this.admin.disconnect();
  }

  async sendMessage(topic: string, key: string, value: any) {
    await this.producer.send({
      topic,
      messages: [
        {
          key,
          value: JSON.stringify(value),
        },
      ],
    });
  }

  createConsumer(groupId: string) {
    return this.kafka.consumer({ groupId });
  }
}