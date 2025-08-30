import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Message {
  id: string;
  text: string;
  timestamp: string;
  senderId: string;
  senderType: 'dentist' | 'lab';
  isRead: boolean;
  messageType: 'text' | 'image' | 'order_update';
  orderReference?: string;
}

export default function ChatScreen() {
  const router = useRouter();
  const { id, labName } = useLocalSearchParams<{ id: string; labName: string }>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isLabOnline, setIsLabOnline] = useState(true);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    loadMessages();
    // Set up polling for new messages
    const interval = setInterval(loadMessages, 3000); // Poll every 3 seconds
    return () => clearInterval(interval);
  }, [id]);

  useEffect(() => {
    // Scroll to bottom when new messages arrive
    scrollToBottom();
  }, [messages]);

  const loadMessages = async () => {
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      
      const response = await fetch(`${BACKEND_URL}/api/dentist/chat/${id}/messages`, {
        headers: {
          'Authorization': `Bearer ${userToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || mockMessages);
        setIsLabOnline(data.isLabOnline ?? true);
      } else {
        // Use mock data for now
        setMessages(mockMessages);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
      setMessages(mockMessages);
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim()) return;

    const messageText = newMessage.trim();
    setNewMessage('');
    setIsSending(true);

    try {
      const userToken = await AsyncStorage.getItem('userToken');
      
      const response = await fetch(`${BACKEND_URL}/api/dentist/chat/${id}/send`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${userToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: messageText,
          messageType: 'text',
        }),
      });

      if (response.ok) {
        // Optimistically add the message
        const newMsg: Message = {
          id: Date.now().toString(),
          text: messageText,
          timestamp: new Date().toISOString(),
          senderId: 'current-user',
          senderType: 'dentist',
          isRead: false,
          messageType: 'text',
        };
        setMessages(prev => [...prev, newMsg]);
        await loadMessages(); // Reload to get server confirmation
      } else {
        Alert.alert('Error', 'Failed to send message');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      Alert.alert('Error', 'Failed to send message');
    } finally {
      setIsSending(false);
    }
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const formatMessageTime = (timestamp: string) => {
    const messageTime = new Date(timestamp);
    return messageTime.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const formatDateHeader = (timestamp: string) => {
    const messageDate = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (messageDate.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (messageDate.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return messageDate.toLocaleDateString('en-US', { 
        weekday: 'long', 
        month: 'short', 
        day: 'numeric' 
      });
    }
  };

  const renderMessage = (message: Message, index: number) => {
    const isMyMessage = message.senderType === 'dentist';
    const showDateHeader = index === 0 || 
      new Date(messages[index - 1].timestamp).toDateString() !== new Date(message.timestamp).toDateString();

    return (
      <View key={message.id}>
        {showDateHeader && (
          <View style={styles.dateHeader}>
            <Text style={styles.dateHeaderText}>
              {formatDateHeader(message.timestamp)}
            </Text>
          </View>
        )}
        
        <View style={[
          styles.messageContainer,
          isMyMessage ? styles.myMessageContainer : styles.theirMessageContainer
        ]}>
          {message.orderReference && (
            <TouchableOpacity style={styles.orderReference}>
              <Ionicons name="receipt-outline" size={16} color="#2563eb" />
              <Text style={styles.orderReferenceText}>{message.orderReference}</Text>
            </TouchableOpacity>
          )}
          
          <View style={[
            styles.messageBubble,
            isMyMessage ? styles.myMessageBubble : styles.theirMessageBubble
          ]}>
            <Text style={[
              styles.messageText,
              isMyMessage ? styles.myMessageText : styles.theirMessageText
            ]}>
              {message.text}
            </Text>
          </View>
          
          <View style={[
            styles.messageFooter,
            isMyMessage ? styles.myMessageFooter : styles.theirMessageFooter
          ]}>
            <Text style={styles.messageTime}>
              {formatMessageTime(message.timestamp)}
            </Text>
            {isMyMessage && (
              <Ionicons 
                name={message.isRead ? "checkmark-done" : "checkmark"} 
                size={16} 
                color={message.isRead ? "#10b981" : "#9ca3af"} 
                style={styles.readStatus}
              />
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#1f2937" />
        </TouchableOpacity>
        
        <View style={styles.headerContent}>
          <View style={styles.labInfo}>
            <Text style={styles.labName}>{labName}</Text>
            <Text style={styles.onlineStatus}>
              {isLabOnline ? 'Online' : 'Last seen recently'}
            </Text>
          </View>
          <View style={[styles.onlineIndicator, { backgroundColor: isLabOnline ? '#10b981' : '#9ca3af' }]} />
        </View>
        
        <TouchableOpacity 
          style={styles.moreButton}
          onPress={() => Alert.alert('Options', 'More options coming soon')}
        >
          <Ionicons name="ellipsis-vertical" size={24} color="#64748b" />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView 
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
        >
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading messages...</Text>
            </View>
          ) : messages.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubble-outline" size={48} color="#9ca3af" />
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptySubtitle}>Start the conversation with {labName}</Text>
            </View>
          ) : (
            messages.map(renderMessage)
          )}
        </ScrollView>

        <View style={styles.inputContainer}>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.textInput}
              value={newMessage}
              onChangeText={setNewMessage}
              placeholder="Type a message..."
              multiline
              maxLength={500}
            />
            <TouchableOpacity 
              style={styles.attachButton}
              onPress={() => Alert.alert('Attach', 'Image attachment coming soon')}
            >
              <Ionicons name="attach" size={24} color="#64748b" />
            </TouchableOpacity>
          </View>
          
          <TouchableOpacity 
            style={[
              styles.sendButton,
              (!newMessage.trim() || isSending) && styles.sendButtonDisabled
            ]}
            onPress={sendMessage}
            disabled={!newMessage.trim() || isSending}
          >
            <Ionicons 
              name={isSending ? "hourglass" : "send"} 
              size={20} 
              color="#ffffff" 
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Mock messages for demonstration
const mockMessages: Message[] = [
  {
    id: '1',
    text: 'Hi! I have a question about the crown order for John Smith.',
    timestamp: '2024-01-15T10:00:00Z',
    senderId: 'dentist1',
    senderType: 'dentist',
    isRead: true,
    messageType: 'text',
    orderReference: '#ORD-001',
  },
  {
    id: '2',
    text: 'Hello! Sure, what would you like to know about the crown?',
    timestamp: '2024-01-15T10:05:00Z',
    senderId: 'lab1',
    senderType: 'lab',
    isRead: true,
    messageType: 'text',
  },
  {
    id: '3',
    text: 'The shade seems a bit off from what we discussed. Can you adjust it to match A2 more closely?',
    timestamp: '2024-01-15T10:10:00Z',
    senderId: 'dentist1',
    senderType: 'dentist',
    isRead: true,
    messageType: 'text',
  },
  {
    id: '4',
    text: 'Absolutely! I can adjust the shade. Would you like me to send you a photo before finalizing?',
    timestamp: '2024-01-15T10:15:00Z',
    senderId: 'lab1',
    senderType: 'lab',
    isRead: true,
    messageType: 'text',
  },
  {
    id: '5',
    text: 'That would be perfect. Thank you for the excellent service!',
    timestamp: '2024-01-15T10:20:00Z',
    senderId: 'dentist1',
    senderType: 'dentist',
    isRead: false,
    messageType: 'text',
  },
];

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  backButton: {
    padding: 8,
  },
  headerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labInfo: {
    alignItems: 'center',
    marginRight: 8,
  },
  labName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  onlineStatus: {
    fontSize: 12,
    color: '#64748b',
  },
  onlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  moreButton: {
    padding: 8,
  },
  keyboardView: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 20,
    paddingBottom: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 16,
    color: '#64748b',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  dateHeader: {
    alignItems: 'center',
    marginVertical: 20,
  },
  dateHeaderText: {
    fontSize: 12,
    color: '#9ca3af',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  messageContainer: {
    marginBottom: 16,
  },
  myMessageContainer: {
    alignItems: 'flex-end',
  },
  theirMessageContainer: {
    alignItems: 'flex-start',
  },
  orderReference: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  orderReferenceText: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '500',
    marginLeft: 4,
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
  },
  myMessageBubble: {
    backgroundColor: '#2563eb',
  },
  theirMessageBubble: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  myMessageText: {
    color: '#ffffff',
  },
  theirMessageText: {
    color: '#1f2937',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  myMessageFooter: {
    justifyContent: 'flex-end',
  },
  theirMessageFooter: {
    justifyContent: 'flex-start',
  },
  messageTime: {
    fontSize: 12,
    color: '#9ca3af',
  },
  readStatus: {
    marginLeft: 4,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#f3f4f6',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 12,
    maxHeight: 100,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: '#1f2937',
    maxHeight: 80,
  },
  attachButton: {
    padding: 4,
    marginLeft: 8,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
});