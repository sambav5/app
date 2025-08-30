import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView,
  TextInput,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Lab {
  id: string;
  name: string;
  location: string;
  specialties: string[];
  rating: number;
  contact: string;
  description: string;
  isPreferred: boolean;
}

export default function LabsScreen() {
  const router = useRouter();
  const [labs, setLabs] = useState<Lab[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredLabs, setFilteredLabs] = useState<Lab[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadLabs();
  }, []);

  useEffect(() => {
    // Filter labs based on search query
    const filtered = labs.filter(lab => 
      lab.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lab.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lab.specialties.some(specialty => specialty.toLowerCase().includes(searchQuery.toLowerCase()))
    );
    setFilteredLabs(filtered);
  }, [searchQuery, labs]);

  const loadLabs = async () => {
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      
      const response = await fetch(`${BACKEND_URL}/api/dentist/labs`, {
        headers: {
          'Authorization': `Bearer ${userToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setLabs(data.labs || mockLabs);
      } else {
        // Use mock data for now
        setLabs(mockLabs);
      }
    } catch (error) {
      console.error('Error loading labs:', error);
      setLabs(mockLabs);
    } finally {
      setIsLoading(false);
    }
  };

  const togglePreferred = async (labId: string) => {
    const updatedLabs = labs.map(lab => 
      lab.id === labId ? { ...lab, isPreferred: !lab.isPreferred } : lab
    );
    setLabs(updatedLabs);
    
    // Here you would normally save to backend
    Alert.alert('Success', 'Lab preference updated');
  };

  const renderLab = (lab: Lab) => (
    <View key={lab.id} style={styles.labCard}>
      <View style={styles.labHeader}>
        <View style={styles.labInfo}>
          <Text style={styles.labName}>{lab.name}</Text>
          <Text style={styles.labLocation}>{lab.location}</Text>
        </View>
        <TouchableOpacity
          onPress={() => togglePreferred(lab.id)}
          style={styles.favoriteButton}
        >
          <Ionicons 
            name={lab.isPreferred ? 'heart' : 'heart-outline'} 
            size={24} 
            color={lab.isPreferred ? '#dc2626' : '#64748b'} 
          />
        </TouchableOpacity>
      </View>
      
      <Text style={styles.labDescription}>{lab.description}</Text>
      
      <View style={styles.specialtiesContainer}>
        {lab.specialties.map((specialty, index) => (
          <View key={index} style={styles.specialtyTag}>
            <Text style={styles.specialtyText}>{specialty}</Text>
          </View>
        ))}
      </View>
      
      <View style={styles.labFooter}>
        <View style={styles.ratingContainer}>
          <Ionicons name="star" size={16} color="#fbbf24" />
          <Text style={styles.ratingText}>{lab.rating.toFixed(1)}</Text>
        </View>
        <TouchableOpacity 
          style={styles.contactButton}
          onPress={() => Alert.alert('Contact Lab', `Call ${lab.contact}`)}
        >
          <Ionicons name="call-outline" size={16} color="#2563eb" />
          <Text style={styles.contactText}>Contact</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#1f2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dental Labs</Text>
        <TouchableOpacity 
          onPress={() => router.push('/dentist/labs/add')}
          style={styles.addButton}
        >
          <Ionicons name="add" size={24} color="#2563eb" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={20} color="#64748b" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search labs by name, location, or specialty"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Available Labs ({filteredLabs.length})</Text>
          <TouchableOpacity onPress={() => router.push('/dentist/labs/marketplace')}>
            <Text style={styles.browseMoreText}>Browse Marketplace →</Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading labs...</Text>
          </View>
        ) : filteredLabs.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="business-outline" size={48} color="#9ca3af" />
            <Text style={styles.emptyTitle}>No labs found</Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery ? 'Try adjusting your search' : 'Add your first lab to get started'}
            </Text>
            <TouchableOpacity 
              style={styles.addFirstLabButton}
              onPress={() => router.push('/dentist/labs/add')}
            >
              <Text style={styles.addFirstLabText}>Add New Lab</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.labsList}>
            {filteredLabs.map(renderLab)}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// Mock data for demonstration
const mockLabs: Lab[] = [
  {
    id: '1',
    name: 'Premium Dental Lab',
    location: 'New York, NY',
    specialties: ['Crowns', 'Bridges', 'Implants'],
    rating: 4.8,
    contact: '+1-555-0123',
    description: 'High-quality dental prosthetics with fast turnaround times',
    isPreferred: true,
  },
  {
    id: '2',
    name: 'Digital Smile Lab',
    location: 'Los Angeles, CA',
    specialties: ['Digital Dentistry', 'CAD/CAM', 'Veneers'],
    rating: 4.6,
    contact: '+1-555-0456',
    description: 'Cutting-edge digital dental solutions and custom work',
    isPreferred: false,
  },
  {
    id: '3',
    name: 'Orthodontic Solutions',
    location: 'Chicago, IL',
    specialties: ['Orthodontics', 'Clear Aligners', 'Retainers'],
    rating: 4.7,
    contact: '+1-555-0789',
    description: 'Specialized in orthodontic appliances and aligners',
    isPreferred: false,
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
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  addButton: {
    padding: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1f2937',
  },
  content: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  browseMoreText: {
    fontSize: 14,
    color: '#2563eb',
    fontWeight: '500',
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
    paddingHorizontal: 20,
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
    marginBottom: 24,
  },
  addFirstLabButton: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  addFirstLabText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  labsList: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  labCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  labHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  labInfo: {
    flex: 1,
  },
  labName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  labLocation: {
    fontSize: 14,
    color: '#64748b',
  },
  favoriteButton: {
    padding: 4,
  },
  labDescription: {
    fontSize: 14,
    color: '#4b5563',
    marginBottom: 16,
    lineHeight: 20,
  },
  specialtiesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  specialtyTag: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  specialtyText: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '500',
  },
  labFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 14,
    color: '#1f2937',
    fontWeight: '500',
    marginLeft: 4,
  },
  contactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2563eb',
  },
  contactText: {
    fontSize: 14,
    color: '#2563eb',
    fontWeight: '500',
    marginLeft: 4,
  },
});