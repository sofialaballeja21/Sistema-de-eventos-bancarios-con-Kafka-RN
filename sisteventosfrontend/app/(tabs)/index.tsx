import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  FlatList, 
  StyleSheet, 
  ScrollView,
  Alert,
  ActivityIndicator
} from 'react-native';
import io from 'socket.io-client';

const API_BASE = 'http://192.168.1.9:3001';
const WS_URL = 'http://192.168.1.9:3001';

export default function BankSystemScreen() {
  const [socket, setSocket] = useState(null);
  const [transactionId, setTransactionId] = useState('');
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('Desconectado');
  
  const [form, setForm] = useState({
    fromAccount: 'ACC001',
    toAccount: 'ACC002',
    amount: '100.00',
    currency: 'USD',
    userId: 'user_' + Math.random().toString(36).substr(2, 9)
  });

  const eventsRef = useRef(events);

  useEffect(() => {
    eventsRef.current = events;
  }, [events]);

  useEffect(() => {
    initializeWebSocket();
    
    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, []);

  const initializeWebSocket = () => {
    try {
      const newSocket = io(WS_URL, {
        transports: ['websocket'],
        timeout: 10000
      });

      newSocket.on('connect', () => {
        console.log('✅ Conectado al WebSocket');
        setConnectionStatus('Conectado');
        
        // Suscribirse a eventos del usuario actual
        newSocket.emit('subscribe', { userId: form.userId });
      });

      newSocket.on('transactionEvent', (event) => {
        console.log('📨 Evento recibido:', event.type);
        
        setEvents(prev => {
          const newEvents = [event, ...prev];
          return newEvents;
        });
      });

      newSocket.on('disconnect', () => {
        console.log('❌ Desconectado del WebSocket');
        setConnectionStatus('Desconectado');
      });

      newSocket.on('connect_error', (error) => {
        console.log('❌ Error de conexión WebSocket:', error);
        setConnectionStatus('Error de conexión');
        
        // Reintentar conexión después de 5 segundos
        setTimeout(() => {
          initializeWebSocket();
        }, 5000);
      });

      setSocket(newSocket);
    } catch (error) {
      console.error('Error inicializando WebSocket:', error);
    }
  };

  const initiateTransaction = async () => {
    if (!form.fromAccount || !form.toAccount || !form.amount) {
      Alert.alert('Error', 'Por favor completa todos los campos');
      return;
    }

    setLoading(true);
    setTransactionId('');
    setEvents([]);

    try {
      const response = await fetch(`${API_BASE}/transactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...form,
          amount: parseFloat(form.amount)
        }),
      });

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const result = await response.json();
      setTransactionId(result.transactionId);
      
      console.log('✅ Transacción iniciada:', result.transactionId);
      
    } catch (error) {
      console.error('❌ Error iniciando transacción:', error);
      Alert.alert('Error', 'No se pudo iniciar la transacción. Verifica que el backend esté ejecutándose.');
    } finally {
      setLoading(false);
    }
  };

  const getEventColor = (type: string) => {
    const colors: { [key: string]: string } = {
      'txn.TransactionInitiated': '#007AFF',
      'txn.FundsReserved': '#34C759',
      'txn.FraudChecked': '#FF9500',
      'txn.Committed': '#5856D6',
      'txn.Reversed': '#FF3B30',
      'txn.Notified': '#AF52DE'
    };
    return colors[type] || '#8E8E93';
  };

  const getEventIcon = (type: string) => {
    const icons: { [key: string]: string } = {
      'txn.TransactionInitiated': '🔄',
      'txn.FundsReserved': '💰',
      'txn.FraudChecked': '🔍',
      'txn.Committed': '✅',
      'txn.Reversed': '↩️',
      'txn.Notified': '📢'
    };
    return icons[type] || '📝';
  };

  const renderEvent = ({ item, index }: { item: any; index: number }) => (
    <View style={[styles.eventItem, { borderLeftColor: getEventColor(item.type) }]}>
      <View style={styles.eventHeader}>
        <Text style={styles.eventIcon}>{getEventIcon(item.type)}</Text>
        <View style={styles.eventTitleContainer}>
          <Text style={styles.eventType}>{item.type.replace('txn.', '')}</Text>
          <Text style={styles.eventTime}>
            {new Date(item.ts).toLocaleTimeString()}
          </Text>
        </View>
      </View>
      <Text style={styles.eventPayload}>
        {JSON.stringify(item.payload, null, 2)}
      </Text>
    </View>
  );

  const updateFormField = (field: string, value: string) => {
    setForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>🏦 Sistema Bancario</Text>
        <View style={styles.connectionStatus}>
          <View style={[
            styles.statusDot, 
            { backgroundColor: connectionStatus === 'Conectado' ? '#34C759' : '#FF3B30' }
          ]} />
          <Text style={styles.statusText}>{connectionStatus}</Text>
        </View>
      </View>

      <ScrollView style={styles.content}>
        {/* Formulario de Transacción */}
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Nueva Transacción</Text>
          
          <View style={styles.formRow}>
            <Text style={styles.label}>User ID</Text>
            <TextInput
              style={styles.input}
              value={form.userId}
              onChangeText={(text) => updateFormField('userId', text)}
              placeholder="User ID"
            />
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>Desde Cuenta</Text>
            <TextInput
              style={styles.input}
              value={form.fromAccount}
              onChangeText={(text) => updateFormField('fromAccount', text)}
              placeholder="From Account"
            />
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>Hacia Cuenta</Text>
            <TextInput
              style={styles.input}
              value={form.toAccount}
              onChangeText={(text) => updateFormField('toAccount', text)}
              placeholder="To Account"
            />
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>Monto</Text>
            <TextInput
              style={styles.input}
              value={form.amount}
              onChangeText={(text) => updateFormField('amount', text)}
              placeholder="Amount"
              keyboardType="numeric"
            />
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>Moneda</Text>
            <TextInput
              style={styles.input}
              value={form.currency}
              onChangeText={(text) => updateFormField('currency', text)}
              placeholder="Currency"
            />
          </View>

          <TouchableOpacity 
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={initiateTransaction}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Iniciar Transacción</Text>
            )}
          </TouchableOpacity>

          {transactionId && (
            <View style={styles.transactionIdContainer}>
              <Text style={styles.transactionIdLabel}>ID de Transacción:</Text>
              <Text style={styles.transactionId}>{transactionId}</Text>
            </View>
          )}
        </View>

        {/* Timeline de Eventos */}
        <View style={styles.eventsSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Timeline en Tiempo Real</Text>
            <Text style={styles.eventCount}>{events.length} eventos</Text>
          </View>

          {events.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                Los eventos aparecerán aquí en tiempo real
              </Text>
            </View>
          ) : (
            <FlatList
              data={events}
              renderItem={renderEvent}
              keyExtractor={item => item.id}
              scrollEnabled={false}
              style={styles.eventsList}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000000',
  },
  connectionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  content: {
    flex: 1,
  },
  formSection: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#000000',
  },
  formRow: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
    color: '#000000',
  },
  input: {
    borderWidth: 1,
    borderColor: '#C6C6C8',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    backgroundColor: '#C6C6C8',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  transactionIdContainer: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#F2F2F7',
    borderRadius: 8,
  },
  transactionIdLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
    marginBottom: 4,
  },
  transactionId: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#000000',
  },
  eventsSection: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    marginTop: 0,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    minHeight: 300,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  eventCount: {
    fontSize: 14,
    color: '#8E8E93',
    fontWeight: '600',
  },
  eventsList: {
    maxHeight: 400,
  },
  eventItem: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginBottom: 8,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  eventHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  eventIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  eventTitleContainer: {
    flex: 1,
  },
  eventType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  eventTime: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  eventPayload: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#8E8E93',
    backgroundColor: '#F2F2F7',
    padding: 8,
    borderRadius: 4,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
  },
});