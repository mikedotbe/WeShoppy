import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Alert,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from 'firebase/auth';
import { auth } from '../../firebaseConfig';

export default function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  const handleAuth = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      Alert.alert('Champs requis', 'Entre ton adresse email et un mot de passe.');
      return;
    }

    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(auth, cleanEmail, password);
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (error) {
      let message = error.message;
      if (error.code === 'auth/invalid-credential') {
        message = 'Email ou mot de passe incorrect.';
      } else if (error.code === 'auth/weak-password') {
        message = 'Le mot de passe doit contenir au moins 6 caractères.';
      } else if (error.code === 'auth/email-already-in-use') {
        message = 'Cet email possède déjà un compte.';
      }
      Alert.alert('Connexion impossible', message);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
      <View style={styles.card}>
        <Ionicons name="cart" size={54} color="#10B981" style={{ alignSelf: 'center' }} />
        <Text style={styles.title}>WeShoppy</Text>
        <Text style={styles.subtitle}>
          {isRegistering
            ? 'Crée ton compte pour synchroniser tes listes'
            : 'Connecte-toi pour accéder à tes listes partagées'}
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Adresse email"
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Mot de passe (6 caractères min.)"
          placeholderTextColor="#94A3B8"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity style={styles.btn} onPress={handleAuth}>
          <Text style={styles.btnText}>
            {isRegistering ? 'Créer mon compte' : 'Se connecter'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setIsRegistering(!isRegistering)}
          style={styles.switchBtn}
        >
          <Text style={styles.switchText}>
            {isRegistering
              ? 'Déjà un compte ? Se connecter'
              : 'Pas encore de compte ? Créer un compte'}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    padding: 24,
  },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 24 },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0F172A',
    textAlign: 'center',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 20,
    marginTop: 4,
  },
  input: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 12,
  },
  btn: {
    backgroundColor: '#10B981',
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  btnText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  switchBtn: { marginTop: 16, alignItems: 'center' },
  switchText: { color: '#0F172A', fontSize: 14, fontWeight: '600' },
});