// Envelope base para todos los eventos
export interface EventEnvelope<T> {
  id: string;                    // UUID v4
  type: string;                  // ej: "txn.FundsReserved"
  version: number;               // 1
  ts: number;                    // epoch ms
  transactionId: string;         // clave de partición
  userId: string;
  payload: T;
  correlationId?: string;
}

// Payloads específicos para cada tipo de evento
export interface TransactionInitiatedPayload {
  fromAccount: string;
  toAccount: string;
  amount: number;
  currency: string;
  userId: string;
}

export interface FundsReservedPayload {
  ok: boolean;
  holdId?: string;
  amount: number;
}

export interface FraudCheckedPayload {
  risk: 'LOW' | 'HIGH';
}

export interface CommittedPayload {
  ledgerTxId: string;
}

export interface ReversedPayload {
  reason: string;
}

export interface NotifiedPayload {
  channels: string[];
}

// Tipos de eventos para mejor type safety
export type TransactionEvent = 
  | EventEnvelope<TransactionInitiatedPayload>
  | EventEnvelope<FundsReservedPayload>
  | EventEnvelope<FraudCheckedPayload>
  | EventEnvelope<CommittedPayload>
  | EventEnvelope<ReversedPayload>
  | EventEnvelope<NotifiedPayload>;