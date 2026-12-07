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
import { detectDeviceLanguage, t } from '../i18n/translations';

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

let GoogleSignin = null;
try {
  GoogleSignin = require('@react-native-google-signin/google-signin').GoogleSignin;
} catch (e) {}

const GOOGLE_WEB_CLIENT_ID =
  '1027420491627-sj83dpvc8ji9k2fbsl754snd3vr4fv60.apps.googleusercontent.com';

export default function AuthScreen({
  isLinkingGuest = false,
  language = null,
  debugModeEnabled = false,
  onCancelLink = null,
}) {
  const activeLang = language || detectDeviceLanguage();
  const currentUser = auth.currentUser;
  const isDebugLinkingExistingAccount = Boolean(
    isLinkingGuest && currentUser && !currentUser.isAnonymous && debugModeEnabled
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (isDebugLinkingExistingAccount && currentUser?.email) {
      setEmail(currentUser.email.toLowerCase());
    }
  }, [isDebugLinkingExistingAccount, currentUser?.email]);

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
        t(activeLang, 'accountSavedTitle'),
        t(activeLang, 'accountSavedListsMsg')
      );
      if (onCancelLink) onCancelLink();
    } else {
      await signInWithCredential(auth, credential);
    }
  };

  // 1. Email Sign-In / Sign-Up / Debug Password Link on existing account
  const handleEmailAuth = async () => {
    const activeCurrentUser = auth.currentUser;
    const targetEmail = isDebugLinkingExistingAccount
      ? (activeCurrentUser?.email || email).trim().toLowerCase()
      : email.trim().toLowerCase();

    if (!targetEmail || !password) {
      Alert.alert(
        t(activeLang, 'requiredFieldsTitle'),
        t(activeLang, 'requiredFieldsMsg')
      );
      return;
    }

    setLoading(true);
    try {
      if (isDebugLinkingExistingAccount && activeCurrentUser && !activeCurrentUser.isAnonymous) {
        const cred = EmailAuthProvider.credential(targetEmail, password);
        await linkWithCredential(activeCurrentUser, cred);
        Alert.alert(
          t(activeLang, 'accountSavedTitle'),
          t(activeLang, 'accountSavedEmailMsg')
        );
        if (onCancelLink) onCancelLink();
      } else if (isLinkingGuest && activeCurrentUser?.isAnonymous) {
        const cred = EmailAuthProvider.credential(targetEmail, password);
        await linkWithCredential(activeCurrentUser, cred);
        Alert.alert(
          t(activeLang, 'accountSavedTitle'),
          t(activeLang, 'accountSavedEmailMsg')
        );
        if (onCancelLink) onCancelLink();
      } else if (isRegistering) {
        await createUserWithEmailAndPassword(auth, targetEmail, password);
      } else {
        await signInWithEmailAndPassword(auth, targetEmail, password);
      }
    } catch (error) {
      let message = error.message;
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
        message = t(activeLang, 'invalidCredentialsMsg');
      } else if (error.code === 'auth/weak-password') {
        message = t(activeLang, 'weakPasswordMsg');
      } else if (error.code === 'auth/email-already-in-use') {
        message = t(activeLang, 'emailAlreadyInUseMsg');
      }
      Alert.alert(t(activeLang, 'loginFailedTitle'), message);
    } finally {
      setLoading(false);
    }
  };

  // 2. Google Sign-In
  const handleGoogleSignIn = async () => {
    if (!GoogleSignin) {
      Alert.alert(
        t(activeLang, 'nativeBuildRequiredTitle'),
        t(activeLang, 'nativeBuildRequiredMsg')
      );
      return;
    }

    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      const idToken = response?.data?.idToken || response?.idToken;
      if (!idToken) throw new Error(t(activeLang, 'googleTokenNotFound'));

      const credential = GoogleAuthProvider.credential(idToken);
      await handleCredentialSuccessOrLink(credential);
    } catch (error) {
      if (error.code !== 'SIGN_IN_CANCELLED' && error.code !== '12501') {
        const message =
          error.code === 'auth/credential-already-in-use'
            ? t(activeLang, 'googleAccountInUseMsg')
            : error.message || t(activeLang, 'googleLoginFailedMsg');
        Alert.alert(t(activeLang, 'googleLoginFailedTitle'), message);
      }
    } finally {
      setLoading(false);
    }
  };

  // 3. Apple Sign-In (iOS only)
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
      if (!identityToken) throw new Error(t(activeLang, 'appleTokenNotFound'));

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
            ? t(activeLang, 'appleAccountInUseMsg')
            : error.message || t(activeLang, 'appleLoginFailedMsg');
        Alert.alert(t(activeLang, 'appleLoginFailedTitle'), message);
      }
    } finally {
      setLoading(false);
    }
  };

  // 4. Guest Mode (Anonymous)
  const handleGuestSignIn = async () => {
    setLoading(true);
    try {
      await signInAnonymously(auth);
    } catch (error) {
      Alert.alert(
        t(activeLang, 'loginFailedTitle'),
        t(activeLang, 'guestLoginFailedMsg')
      );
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
            {isLinkingGuest ? t(activeLang, 'authLinkTitle') : 'WeShoppy'}
          </Text>
          <Text style={styles.subtitle}>
            {isDebugLinkingExistingAccount
              ? `Debug: ${currentUser?.email || ''}`
              : isLinkingGuest
              ? t(activeLang, 'authLinkSubtitle')
              : isRegistering
              ? t(activeLang, 'authRegisterSubtitle')
              : t(activeLang, 'authLoginSubtitle')}
          </Text>

          {!isDebugLinkingExistingAccount && (
            <>
              {/* Google Button */}
              <TouchableOpacity
                style={styles.googleBtn}
                onPress={handleGoogleSignIn}
                disabled={loading}
              >
                <GoogleLogo size={20} />
                <Text style={styles.googleBtnText}>
                  {t(activeLang, 'continueWithGoogle')}
                </Text>
              </TouchableOpacity>

              {/* Apple Button (iOS only) */}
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
                <Text style={styles.dividerText}>{t(activeLang, 'orByEmail')}</Text>
                <View style={styles.dividerLine} />
              </View>

              <TextInput
                style={styles.input}
                placeholder={t(activeLang, 'emailPlaceholder')}
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </>
          )}

          <TextInput
            style={styles.input}
            placeholder={t(activeLang, 'passwordPlaceholder')}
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
                  ? t(activeLang, 'linkWithEmailBtn')
                  : isRegistering
                  ? t(activeLang, 'createAccountBtn')
                  : t(activeLang, 'loginBtn')}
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
                  ? t(activeLang, 'alreadyHaveAccount')
                  : t(activeLang, 'noAccountYet')}
              </Text>
            </TouchableOpacity>
          )}

          {/* Guest Mode Button (or Cancel when linking) */}
          {!isLinkingGuest ? (
            <TouchableOpacity
              style={styles.guestBtn}
              onPress={handleGuestSignIn}
              disabled={loading}
            >
              <Ionicons name="person-outline" size={16} color="#475569" />
              <Text style={styles.guestBtnText}>
                {t(activeLang, 'continueAsGuest')}
              </Text>
            </TouchableOpacity>
          ) : (
            onCancelLink && (
              <TouchableOpacity onPress={onCancelLink} style={styles.switchBtn}>
                <Text style={styles.switchText}>{t(activeLang, 'cancel')}</Text>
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