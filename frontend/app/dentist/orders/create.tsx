import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView,
  TextInput,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

interface OrderForm {
  patientName: string;
  patientAge: string;
  caseType: string;
  toothNumbers: string;
  shadeGuide: string;
  instructions: string;
  dueDate: string;
  selectedLab: string;
  images: string[];
}

export default function CreateOrderScreen() {
  const router = useRouter();
  const [form, setForm] = useState<OrderForm>({
    patientName: '',
    patientAge: '',
    caseType: '',
    toothNumbers: '',
    shadeGuide: '',
    instructions: '',
    dueDate: '',
    selectedLab: '',
    images: [],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);

  const caseTypes = [
    'Crown', 'Bridge', 'Veneer', 'Inlay/Onlay', 'Denture', 'Partial Denture', 'Implant Crown', 'Other'
  ];

  const shadeGuides = [
    'A1', 'A2', 'A3', 'A3.5', 'A4', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'C3', 'C4', 'D2', 'D3', 'D4'
  ];

  const mockLabs = [
    { id: '1', name: 'Premium Dental Lab' },
    { id: '2', name: 'Digital Smile Lab' },
    { id: '3', name: 'Orthodontic Solutions' },
  ];

  const updateForm = (field: keyof OrderForm, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (permissionResult.granted === false) {
      Alert.alert('Permission Required', 'Please allow access to your photo library');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
      setForm(prev => ({
        ...prev,
        images: [...prev.images, base64Image]
      }));
    }
  };

  const removeImage = (index: number) => {
    setForm(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1:
        return form.patientName.trim() !== '' && form.patientAge.trim() !== '';
      case 2:
        return form.caseType !== '' && form.toothNumbers.trim() !== '';
      case 3:
        return form.selectedLab !== '';
      default:
        return true;
    }
  };

  const nextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => prev + 1);
    } else {
      Alert.alert('Missing Information', 'Please fill in all required fields');
    }
  };

  const prevStep = () => {
    setCurrentStep(prev => prev - 1);
  };

  const submitOrder = async () => {
    if (!validateStep(currentStep)) {
      Alert.alert('Missing Information', 'Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      Alert.alert(
        'Order Placed Successfully!',
        `Order for ${form.patientName} has been sent to ${form.selectedLab}`,
        [
          {
            text: 'View Orders',
            onPress: () => router.replace('/dentist/orders'),
          },
          {
            text: 'Create Another',
            onPress: () => {
              setForm({
                patientName: '',
                patientAge: '',
                caseType: '',
                toothNumbers: '',
                shadeGuide: '',
                instructions: '',
                dueDate: '',
                selectedLab: '',
                images: [],
              });
              setCurrentStep(1);
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to place order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStepIndicator = () => (
    <View style={styles.stepIndicator}>
      {[1, 2, 3, 4].map((step) => (
        <View key={step} style={styles.stepContainer}>
          <View style={[
            styles.stepCircle,
            currentStep >= step ? styles.stepCircleActive : styles.stepCircleInactive
          ]}>
            <Text style={[
              styles.stepText,
              currentStep >= step ? styles.stepTextActive : styles.stepTextInactive
            ]}>
              {step}
            </Text>
          </View>
          {step < 4 && <View style={styles.stepLine} />}
        </View>
      ))}
    </View>
  );

  const renderStep1 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Patient Information</Text>
      
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Patient Name *</Text>
        <TextInput
          style={styles.input}
          value={form.patientName}
          onChangeText={(value) => updateForm('patientName', value)}
          placeholder="Enter patient's full name"
        />
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Patient Age *</Text>
        <TextInput
          style={styles.input}
          value={form.patientAge}
          onChangeText={(value) => updateForm('patientAge', value)}
          placeholder="Enter patient's age"
          keyboardType="numeric"
        />
      </View>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Case Details</Text>
      
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Case Type *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.optionsScroll}>
          {caseTypes.map((type) => (
            <TouchableOpacity
              key={type}
              style={[
                styles.optionButton,
                form.caseType === type && styles.optionButtonSelected
              ]}
              onPress={() => updateForm('caseType', type)}
            >
              <Text style={[
                styles.optionText,
                form.caseType === type && styles.optionTextSelected
              ]}>
                {type}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Tooth Numbers *</Text>
        <TextInput
          style={styles.input}
          value={form.toothNumbers}
          onChangeText={(value) => updateForm('toothNumbers', value)}
          placeholder="e.g., 14, 15, 16"
        />
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Shade Guide</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.optionsScroll}>
          {shadeGuides.map((shade) => (
            <TouchableOpacity
              key={shade}
              style={[
                styles.shadeButton,
                form.shadeGuide === shade && styles.shadeButtonSelected
              ]}
              onPress={() => updateForm('shadeGuide', shade)}
            >
              <Text style={[
                styles.shadeText,
                form.shadeGuide === shade && styles.shadeTextSelected
              ]}>
                {shade}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Select Lab & Due Date</Text>
      
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Select Lab *</Text>
        {mockLabs.map((lab) => (
          <TouchableOpacity
            key={lab.id}
            style={[
              styles.labOption,
              form.selectedLab === lab.name && styles.labOptionSelected
            ]}
            onPress={() => updateForm('selectedLab', lab.name)}
          >
            <View style={styles.labOptionContent}>
              <Ionicons 
                name={form.selectedLab === lab.name ? 'radio-button-on' : 'radio-button-off'} 
                size={20} 
                color={form.selectedLab === lab.name ? '#2563eb' : '#9ca3af'} 
              />
              <Text style={[
                styles.labOptionText,
                form.selectedLab === lab.name && styles.labOptionTextSelected
              ]}>
                {lab.name}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Due Date</Text>
        <TextInput
          style={styles.input}
          value={form.dueDate}
          onChangeText={(value) => updateForm('dueDate', value)}
          placeholder="YYYY-MM-DD"
        />
      </View>
    </View>
  );

  const renderStep4 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Images & Instructions</Text>
      
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Clinical Images</Text>
        <TouchableOpacity style={styles.addImageButton} onPress={pickImage}>
          <Ionicons name="camera-outline" size={24} color="#2563eb" />
          <Text style={styles.addImageText}>Add Image</Text>
        </TouchableOpacity>
        
        {form.images.length > 0 && (
          <ScrollView horizontal style={styles.imagesContainer}>
            {form.images.map((image, index) => (
              <View key={index} style={styles.imageWrapper}>
                <Image source={{ uri: image }} style={styles.previewImage} />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={() => removeImage(index)}
                >
                  <Ionicons name="close" size={16} color="#ffffff" />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Special Instructions</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={form.instructions}
          onChangeText={(value) => updateForm('instructions', value)}
          placeholder="Any special instructions for the lab..."
          multiline
          numberOfLines={4}
        />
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
        <Text style={styles.headerTitle}>Create Order</Text>
        <View style={styles.placeholder} />
      </View>

      {renderStepIndicator()}

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}
          {currentStep === 4 && renderStep4()}
        </ScrollView>

        <View style={styles.footer}>
          {currentStep > 1 && (
            <TouchableOpacity style={styles.prevButton} onPress={prevStep}>
              <Text style={styles.prevButtonText}>Previous</Text>
            </TouchableOpacity>
          )}
          
          {currentStep < 4 ? (
            <TouchableOpacity style={styles.nextButton} onPress={nextStep}>
              <Text style={styles.nextButtonText}>Next</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]} 
              onPress={submitOrder}
              disabled={isSubmitting}
            >
              <Text style={styles.submitButtonText}>
                {isSubmitting ? 'Placing Order...' : 'Place Order'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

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
  placeholder: {
    width: 40,
  },
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  stepContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: '#2563eb',
  },
  stepCircleInactive: {
    backgroundColor: '#e5e7eb',
  },
  stepText: {
    fontSize: 14,
    fontWeight: '600',
  },
  stepTextActive: {
    color: '#ffffff',
  },
  stepTextInactive: {
    color: '#64748b',
  },
  stepLine: {
    width: 30,
    height: 2,
    backgroundColor: '#e5e7eb',
    marginHorizontal: 8,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  stepContent: {
    padding: 20,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 24,
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    backgroundColor: '#ffffff',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  optionsScroll: {
    marginTop: 8,
  },
  optionButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  optionButtonSelected: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  optionText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  optionTextSelected: {
    color: '#ffffff',
  },
  shadeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  shadeButtonSelected: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  shadeText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  shadeTextSelected: {
    color: '#ffffff',
  },
  labOption: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    backgroundColor: '#ffffff',
  },
  labOptionSelected: {
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff',
  },
  labOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  labOptionText: {
    fontSize: 16,
    color: '#1f2937',
    marginLeft: 12,
  },
  labOptionTextSelected: {
    color: '#2563eb',
    fontWeight: '500',
  },
  addImageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#2563eb',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 20,
    backgroundColor: '#ffffff',
  },
  addImageText: {
    fontSize: 16,
    color: '#2563eb',
    fontWeight: '500',
    marginLeft: 8,
  },
  imagesContainer: {
    marginTop: 16,
  },
  imageWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  previewImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
  },
  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  prevButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    alignItems: 'center',
    marginRight: 10,
  },
  prevButtonText: {
    fontSize: 16,
    color: '#64748b',
    fontWeight: '600',
  },
  nextButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    marginLeft: 10,
  },
  nextButtonText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
  },
  submitButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 8,
    backgroundColor: '#059669',
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  submitButtonText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
  },
});