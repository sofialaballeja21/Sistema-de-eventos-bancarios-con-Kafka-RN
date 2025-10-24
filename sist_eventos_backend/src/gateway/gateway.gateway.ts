import { WebSocketGateway, WebSocketServer, OnGatewayInit, SubscribeMessage, OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { KafkaService } from '../common/kafka.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class GatewayGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private clientSubscriptions = new Map<string, Set<string>>();

  constructor(private readonly kafkaService: KafkaService) {}

  afterInit(server: Server) {
    console.log('WebSocket Gateway inicializado');
    this.startEventsConsumer();
  }

  private async startEventsConsumer() {
    const consumer = this.kafkaService.createConsumer('websocket-gateway-group');
    
    await consumer.connect();
    await consumer.subscribe({ topic: 'txn.events', fromBeginning: true });

    await consumer.run({
      eachMessage: async ({ message }) => {
        // ✅ CORREGIDO: Verificar si message.value existe
        if (!message.value) {
          console.log('Mensaje sin valor recibido, ignorando...');
          return;
        }
        
        try {
          const event = JSON.parse(message.value.toString());
          await this.broadcastToSubscribedClients(event);
        } catch (error) {
          console.error('Error parseando mensaje Kafka:', error);
        }
      },
    });
  }

  private async broadcastToSubscribedClients(event: any) {
    const { userId } = event;

    const userSockets = this.clientSubscriptions.get(userId);
    if (userSockets) {
      userSockets.forEach(socketId => {
        this.server.to(socketId).emit('transactionEvent', event);
      });
      console.log(`Evento ${event.type} broadcast a ${userSockets.size} clientes`);
    } else {
      console.log(`Evento ${event.type} - ningún cliente suscrito para userId: ${userId}`);
    }
  }

  @SubscribeMessage('subscribe')
  handleSubscribe(client: Socket, payload: { userId: string }) {
    const { userId } = payload;
    
    if (!this.clientSubscriptions.has(userId)) {
      this.clientSubscriptions.set(userId, new Set());
    }
    
    // Usar operador ! para asegurar que existe
    this.clientSubscriptions.get(userId)!.add(client.id);
    client.join(userId);
    
    console.log(`Cliente ${client.id} suscrito a userId: ${userId}`);
  }

  @SubscribeMessage('unsubscribe')
  handleUnsubscribe(client: Socket, payload: { userId: string }) {
    const { userId } = payload;
    
    const userSockets = this.clientSubscriptions.get(userId);
    if (userSockets) {
      userSockets.delete(client.id);
      if (userSockets.size === 0) {
        this.clientSubscriptions.delete(userId);
      }
    }
    
    client.leave(userId);
    console.log(`Cliente ${client.id} desuscrito de userId: ${userId}`);
  }

  handleConnection(client: Socket) {
    console.log(`Cliente conectado: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    for (const [userId, sockets] of this.clientSubscriptions.entries()) {
      if (sockets.has(client.id)) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.clientSubscriptions.delete(userId);
        }
      }
    }
    console.log(`Cliente desconectado: ${client.id}`);
  }
}