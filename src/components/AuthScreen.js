import React, { useState, useEffect } from 'react';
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
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';

function GoogleLogo({ size = 20 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </Svg>
  );
}
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signInWithCredential,
  linkWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
} from 'firebase/auth';
import { auth } from '../../firebaseConfig';

// Import sécurisé pour éviter un crash si lancé occasionnellement dans Expo Go
let GoogleSignin = null;
try {
  GoogleSignin = require('@react-native-google-signin/google-signin').GoogleSignin;
} catch (e) {}

// COLLE ICI TON WEB CLIENT ID (trouvé dans google-services.json sous client_type: 3)
const GOOGLE_WEB_CLIENT_ID = 'COLLE_TON_WEB_CLIENT_ID_ICI.apps.googleusercontent.com';

export default function AuthScreen({ isLinkingGuest = false, onCancelLink = null }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (GoogleSignin) {
      GoogleSignin.configure({
        webClientId: GOOGLE_WEB_CLIENT_ID,
      });
    }
    if (Platform.OS === 'ios') {
      AppleAuthentication.isAvailableAsync()
        .then(setAppleAvailable)
        .catch(() => setAppleAvailable(false));
    }
  }, []);

  const handleCredentialSuccessOrLink = async (credential) => {
    if (isLinkingGuest && auth.currentUser?.isAnonymous) {
      await linkWithCredential(auth.currentUser, credential);
      Alert.alert(
        'Compte sauvegardé !',
        'Tes listes, articles et cartes de fidélité sont désormais liés à ton compte.'
      );
      if (onCancelLink) onCancelLink();
    } else {
      await signInWithCredential(auth, credential);
    }
  };

  // 1. Connexion / Inscription par Email
  const handleEmailAuth = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      Alert.alert('Champs requis', 'Entre ton adresse email et un mot de passe.');
      return;
    }

    setLoading(true);
    try {
      if (isLinkingGuest && auth.currentUser?.isAnonymous) {
        const cred = EmailAuthProvider.credential(cleanEmail, password);
        await linkWithCredential(auth.currentUser, cred);
        Alert.alert(
          'Compte sauvegardé !',
          'Ton compte invité est maintenant lié à cet email.'
        );
        if (onCancelLink) onCancelLink();
      } else if (isRegistering) {
        await createUserWithEmailAndPassword(auth, cleanEmail, password);
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (error) {
      let message = error.message;
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
        message = 'Email ou mot de passe incorrect.';
      } else if (error.code === 'auth/weak-password') {
        message = 'Le mot de passe doit contenir au moins 6 caractères.';
      } else if (error.code === 'auth/email-already-in-use') {
        message = 'Cet email possède déjà un compte.';
      }
      Alert.alert('Connexion impossible', message);
    } finally {
      setLoading(false);
    }
  };

  // 2. Connexion Google (Gmail)
  const handleGoogleSignIn = async () => {
    if (!GoogleSignin) {
      Alert.alert(
        'Build natif requis',
        'La connexion Google fonctionne uniquement dans le package Android/iOS (hors Expo Go).'
      );
      return;
    }

    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      const idToken = response?.data?.idToken || response?.idToken;
      if (!idToken) throw new Error('Jeton Google introuvable.');

      const credential = GoogleAuthProvider.credential(idToken);
      await handleCredentialSuccessOrLink(credential);
    } catch (error) {
      if (error.code !== 'SIGN_IN_CANCELLED' && error.code !== '12501') {
        const message =
          error.code === 'auth/credential-already-in-use'
            ? 'Ce compte Google est déjà associé à un autre profil WeShoppy.'
            : error.message || 'Impossible de se connecter avec Google.';
        Alert.alert('Connexion Google impossible', message);
      }
    } finally {
      setLoading(false);
    }
  };

  // 3. Connexion Apple (uniquement sur iPhone / iPad)
  const handleAppleSignIn = async () => {
    setLoading(true);
    try {
      const rawNonce = Math.random().toString(36).substring(2, 18);
      const hashedNonce = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        rawNonce
      );

      const appleCredential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });

      const { identityToken } = appleCredential;
      if (!identityToken) throw new Error('Jeton Apple introuvable.');

      const provider = new OAuthProvider('apple.com');
      const credential = provider.credential({
        idToken: identityToken,
        rawNonce,
      });

      await handleCredentialSuccessOrLink(credential);
    } catch (error) {
      if (error.code !== 'ERR_REQUEST_CANCELED') {
        const message =
          error.code === 'auth/credential-already-in-use'
            ? 'Ce compte Apple est déjà associé à un autre profil WeShoppy.'
            : error.message || 'Impossible de se connecter avec Apple.';
        Alert.alert('Connexion Apple impossible', message);
      }
    } finally {
      setLoading(false);
    }
  };

  // 4. Mode Invité (Anonyme)
  const handleGuestSignIn = async () => {
    setLoading(true);
    try {
      await signInAnonymously(auth);
    } catch (error) {
      Alert.alert('Connexion impossible', 'Impossible de démarrer en mode invité.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Ionicons name="cart" size={54} color="#10B981" style={{ alignSelf: 'center' }} />
          <Text style={styles.title}>
            {isLinkingGuest ? 'Sauvegarder mon compte' : 'WeShoppy'}
          </Text>
          <Text style={styles.subtitle}>
            {isLinkingGuest
              ? 'Lie ton compte invité à Google, Apple ou un email pour ne jamais perdre tes listes'
              : isRegistering
              ? 'Crée ton compte pour synchroniser tes listes'
              : 'Connecte-toi pour accéder à tes listes partagées'}
          </Text>

          {/* Bouton Google */}
          <TouchableOpacity
            style={styles.googleBtn}
            onPress={handleGoogleSignIn}
            disabled={loading}
          >
            <GoogleLogo size={20} />
            <Text style={styles.googleBtnText}>Continuer avec Google</Text>
          </TouchableOpacity>

          {/* Bouton Apple (iOS uniquement) */}
          {Platform.OS === 'ios' && appleAvailable && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={12}
              style={styles.appleBtn}
              onPress={handleAppleSignIn}
            />
          )}

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>ou par email</Text>
            <View style={styles.dividerLine} />
          </View>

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

          <TouchableOpacity style={styles.btn} onPress={handleEmailAuth} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.btnText}>
                {isLinkingGuest
                  ? 'Lier avec cet email'
                  : isRegistering
                  ? 'Créer mon compte'
                  : 'Se connecter'}
              </Text>
            )}
          </TouchableOpacity>

          {!isLinkingGuest && (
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
          )}

          {/* Bouton Mode Invité (ou Annuler si en cours de liaison) */}
          {!isLinkingGuest ? (
            <TouchableOpacity
              style={styles.guestBtn}
              onPress={handleGuestSignIn}
              disabled={loading}
            >
              <Ionicons name="person-outline" size={16} color="#475569" />
              <Text style={styles.guestBtnText}>Continuer en mode invité</Text>
            </TouchableOpacity>
          ) : (
            onCancelLink && (
              <TouchableOpacity onPress={onCancelLink} style={styles.switchBtn}>
                <Text style={styles.switchText}>Annuler</Text>
              </TouchableOpacity>
            )
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  scrollContent: {
    flexGrow: 1,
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
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 10,
    marginBottom: 10,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  appleBtn: {
    width: '100%',
    height: 48,
    marginBottom: 10,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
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
  guestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  guestBtnText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
  },
});