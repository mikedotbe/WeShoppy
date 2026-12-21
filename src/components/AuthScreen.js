import React, { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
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
import Svg, { Path } from 'react-native-svg';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithCredential,
  linkWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
} from 'firebase/auth';
import { auth } from '../../firebaseConfig';
import { detectDeviceLanguage, t } from '../i18n/translations';
import { isChristmasSeason } from '../utils/seasonalTheme';
import ChristmasSticker from './ChristmasSticker';

function WeShoppyLogo({ size = 84 }) {
  if (isChristmasSeason()) {
    return (
      <ChristmasSticker
        variant="mint"
        size={Math.round(size * 1.35)}
        style={{ alignSelf: 'center', marginBottom: 4 }}
      />
    );
  }

  return (
    <Svg
      width={size}
      height={Math.round(size * (575 / 665))}
      viewBox="180 225 665 575"
      style={{ alignSelf: 'center', marginBottom: 4 }}
    >
      <Path
        d="M207.61 238.33C209.79 238.33 211.97 238.33 214.15 238.33C221.02 238.82 227.74 241.63 234.43 242.97C248.68 245.82 262.84 248.88 277.1 251.73C282.56 252.83 287.89 254.97 293.35 256.06C301.78 257.75 314.63 257.73 320.26 265.61C324.33 271.3 327.63 285.08 329.35 292.06C331.65 301.38 335.71 310.36 338.35 319.53C339.8 324.54 341.03 329.73 343 334.59C343.08 335.07 342.58 335.56 342.72 336.03C342.86 336.5 343.78 336.73 343.82 337.3C343.95 339.06 343.28 337.02 342.92 339C343.68 339.1 344.43 339.2 345.18 339.31C347.96 348.35 350.73 357.4 353.51 366.45C353.12 367.27 352.72 368.1 352.33 368.92C352.67 369.54 353.01 370.17 353.35 370.79C354.05 371.91 354.76 373.03 355.46 374.16C377.87 445.04 400.28 515.93 422.69 586.81C451.53 586.97 480.36 587.12 509.19 587.28C515.46 581.02 519.03 572.87 524.19 565.8C534.48 551.7 543.75 536.85 554.05 522.73C558.67 516.39 562.23 509.21 567.17 503.12C570.39 505.73 572.18 509.94 574.68 513.37C578.26 518.28 581.64 523.24 584.97 528.34C594.27 542.54 603.89 556.75 613.9 570.48C617.87 575.91 620.92 582.06 625.15 587.28C644.17 587.28 663.18 587.28 682.2 587.28C689.84 587.28 700.23 589.22 706.95 584.91C714.17 580.29 715.82 572.23 718.38 564.54C722.53 552.09 726.38 539.61 730.54 527.14C742.09 492.47 753.22 457.68 764.79 422.98C768.51 411.8 772.27 400.54 776.01 389.32C777.68 384.29 778.42 378.65 781.02 373.99C781.13 372.93 781.25 371.86 781.36 370.79C770.75 370.64 760.14 370.48 749.53 370.32C749.29 367.53 751.81 365.94 751.72 363.28C751.69 362.61 751.04 362.1 750.93 361.44C753.17 359.29 753.77 358.24 752.76 355.24C752.85 354.97 752.95 354.7 753.04 354.43C753.96 353.65 754.89 352.87 755.81 352.09C756.77 346.41 759.63 341.36 759.82 335.72C777.52 334.88 795.4 335.56 813.12 335.54C816.32 335.54 827.39 334.55 829.73 335.91C830.38 336.29 830.23 337.01 830.5 337.59C829.7 344.38 825.67 350.37 824.05 356.94C819.98 373.45 813.55 389.39 808.15 405.57C793.33 450.05 779.04 494.79 764.2 539.29C761.14 548.49 758.51 557.78 755.43 567C754.15 570.85 752.08 574.65 751.11 578.57C747.96 591.32 742.33 603.96 731.27 612.03C714.88 623.99 703.53 622.82 684.07 622.82C671.29 622.82 658.51 622.82 645.73 622.82C637.31 622.82 628.89 622.82 620.48 622.82C615.7 622.82 610.62 623.28 605.98 622.35C593.36 604.11 580.73 585.88 568.11 567.64C563.27 570.06 559.22 578.99 555.92 583.51C549.88 591.79 543.83 600.24 538.21 608.82C535.16 613.49 532.35 618.49 528.83 622.82C504.83 622.82 480.83 622.82 456.83 622.82C444.9 622.82 430.05 621.12 418.66 623.93C412.12 625.54 401.3 640.94 396.04 646.2C393.37 648.86 389.34 652.47 388.27 656.19C385.53 665.68 393.76 674.01 403.2 674.1C406.63 676.21 422.78 675.01 427.84 675.01C448.72 675.03 469.61 675.04 490.49 675.01C570.12 674.91 649.8 675.93 729.42 675C736.39 675.65 742.64 681.22 743.56 688.28C743.55 691.39 743.54 694.51 743.53 697.63C738.56 714.78 722.51 707.71 709.79 710.25C710.2 716.46 714.26 720.99 714.55 728.49C714.55 732.85 714.54 737.22 714.54 741.58C714.38 746.34 712.56 750.02 710.9 754.38C704.14 772.11 686.3 783.63 667.7 784.74C665.21 784.74 662.72 784.74 660.22 784.74C635.35 783.23 614.52 762.96 613.36 737.84C613.36 735.97 613.36 734.1 613.37 732.23C613.68 724.83 615.08 717.57 619.08 711.19C616.17 708.93 611.93 709.79 608.32 709.79C600.53 709.79 592.74 709.79 584.94 709.79C553.15 709.79 521.35 709.79 489.56 709.79C489.06 713.47 491.75 717.04 492.65 720.72C493.46 723.96 493.69 727 493.93 730.36C493.93 733.48 493.93 736.59 493.93 739.71C492.21 764.28 471.2 783.28 447.01 784.74C444.51 784.74 442.02 784.74 439.53 784.74C416.99 783.38 396.36 765.71 392.8 742.96C391.75 736.28 392.53 728.12 393.88 721.65C394.75 717.47 398.48 714.01 397.91 709.79C393.15 708.02 387.96 707.71 383.12 705.87C368.65 700.35 353.44 685.75 352.44 669.57C352.45 664.28 352.46 658.98 352.47 653.68C353.11 636.41 368.13 626.15 377.37 613.49C381.48 607.85 387.54 604.87 388.06 597.07C388.38 592.36 381.66 576.17 379.85 570.74C377.96 565.06 376.26 559.13 374.82 553.32C373.11 546.36 370 539.72 368.28 532.75C366.52 525.64 362.9 518.94 361.15 511.82C359.66 505.81 357.02 500.06 355.54 494.06C353.58 486.14 350.01 478.59 348.05 470.68C343.17 450.87 334.82 431.91 329.94 412.11C326.69 398.97 320.44 386.55 317.19 373.42C314.8 363.74 310.81 354.42 308.43 344.78C307.38 340.53 305.15 336.52 304.1 332.27C301.83 323.08 298.69 314.18 295.69 305.15C294.54 301.7 294.14 297.5 292.53 294.28C290.51 290.24 275.47 288.77 270.9 287.85C252.31 284.14 233.97 278.83 215.38 275.11C206.33 273.3 194.91 271.33 193.48 259.97C193.48 257.17 193.48 254.36 193.48 251.56C194.35 244.63 200.88 239.29 207.61 238.33ZM448.72 335.85C455.11 335.15 461.61 335.54 468.05 335.52C480.83 335.48 493.61 335.52 506.39 335.52C544.73 335.49 583.07 335.57 621.41 335.52C636.69 335.5 651.96 335.59 667.24 335.51C672.16 335.49 682.61 334.34 686.51 336.66C673.85 375.93 661.19 415.21 648.53 454.49C639.96 441.86 631.39 429.24 622.82 416.61C627.72 401.5 632.63 386.38 637.53 371.26C634.97 369.53 630.25 370.35 627.02 370.35C618.61 370.35 610.19 370.36 601.78 370.36C578.4 370.35 555.02 370.36 531.64 370.35C522.13 370.34 506.5 368.87 497.76 370.79C498.02 371.93 498.27 373.07 498.52 374.21C503.17 388.66 507.82 403.1 512.47 417.55C503.9 429.55 495.32 441.55 486.75 453.55C474.07 414.32 461.39 375.08 448.72 335.85ZM651.81 717.29C651.34 716.88 650.87 716.47 650.4 716.06C649.16 717.3 647.91 718.55 646.66 719.79C646.5 720.86 646.33 721.92 646.17 722.99C642.79 729.19 641.27 735.42 644.01 742.36C648.55 753.83 666.14 761 676.02 751.87C676.52 752.2 677.02 752.52 677.52 752.85C679.31 751.12 681.1 749.39 682.89 747.66C682.51 747.16 682.13 746.65 681.76 746.15C686.67 737.5 686.52 731.56 681.76 722.95C682.14 722.46 682.52 721.97 682.9 721.48C680.36 719.9 679.09 718.64 677.52 716.09C677.05 716.46 676.58 716.83 676.1 717.2C675.49 717.06 674.87 716.93 674.25 716.8C672.72 714.12 669.83 713.8 666.77 713.46C666.3 712.88 665.83 712.29 665.37 711.71C663.13 711.79 660.85 713.21 660.52 713.22C658.76 713.3 660.78 712.72 658.82 712.31C656.25 714.22 653.55 714.21 651.81 717.29ZM455.33 751.87C455.83 752.19 456.33 752.51 456.83 752.83C458.61 751.1 460.39 749.38 462.16 747.66C461.79 747.19 461.41 746.73 461.03 746.26C466.26 740.1 466.39 728.95 461.03 722.82C460.88 721.81 460.72 720.8 460.57 719.79C458.88 719.43 457.93 718.01 456.83 716.05C456.36 716.43 455.89 716.81 455.42 717.19C452.14 715.35 449.65 713.58 445.6 713.13C433.36 711.79 421.91 722.47 421.94 734.57C421.99 749.98 442.52 763.28 455.33 751.87Z"
        fill="#0F172A"
        fillRule="evenodd"
        stroke="#0F172A"
        strokeWidth="0.25"
        strokeLinejoin="round"
      />
      <Path
        d="M755.67 334.66C756.28 335.17 756.88 335.68 757.49 336.19C756.01 342.27 754.52 348.35 753.04 354.43C752.95 354.7 752.85 354.97 752.76 355.24C750.97 360.58 749.17 365.92 747.38 371.26C727.24 432.82 707.11 494.39 686.97 555.95C681.46 558.4 662.13 556.83 655.08 556.83C651.55 556.83 646.31 557.91 643.11 556.24C641.23 555.26 639.84 552 638.72 550.28C635.17 544.81 631.72 539.21 627.93 533.91C612.83 512.77 599.12 490.64 584.19 469.39C580.64 464.33 571.85 448.21 567.64 445.6C561.93 450.69 553.98 465.21 549.2 472.18C536.54 490.65 523.99 509.23 511.57 527.87C506.95 534.8 502.31 541.71 497.54 548.54C495.33 551.71 493.9 555.88 490.02 556.75C481.3 556.75 472.57 556.75 463.84 556.76C458.7 556.62 453.55 556.49 448.41 556.35C428.15 494.65 407.89 432.94 387.62 371.24C377.79 371.28 367.95 371.31 358.11 371.35C355.99 369.92 354.98 368.46 353.51 366.45C350.73 357.4 347.96 348.35 345.18 339.31C345.18 338.1 345.18 336.9 345.18 335.7C352.16 333.52 361.09 335.13 368.45 335.05C376.85 334.96 385.3 335.31 393.7 335.05C400.38 334.84 407.18 334.54 413.81 335.33C433.91 396.09 454.02 456.85 474.13 517.61C477.39 515.92 479.66 511.34 481.67 508.25C486.31 501.12 491.09 494.01 495.94 487.02C509.73 467.11 522.8 446.73 536.66 426.87C541.22 420.34 545.3 413.25 550.34 407.09C561.88 407.07 573.41 407.05 584.94 407.03C610.04 443.89 635.13 480.75 660.22 517.61C663.68 516.74 665.04 508.69 665.94 505.33C667.42 499.8 669.75 494.49 671.55 489.09C673.55 483.08 675.17 476.91 677.22 470.86C687.34 441.09 697.39 411.1 706.73 380.94C709.66 371.5 712.94 362.25 716.05 352.89C717.98 347.07 719.13 340.09 722.41 334.97C733.5 334.87 744.58 334.77 755.67 334.66ZM455.42 717.19C457.29 719.07 459.16 720.95 461.03 722.82C466.39 728.95 466.26 740.1 461.03 746.26C459.13 748.13 457.23 750 455.33 751.87C442.52 763.28 421.99 749.98 421.94 734.57C421.91 722.47 433.36 711.79 445.6 713.13C449.65 713.58 452.14 715.35 455.42 717.19ZM666.77 713.46C669.83 713.8 672.72 714.12 674.25 716.8C674.87 716.93 675.49 717.06 676.1 717.2C677.99 719.11 679.87 721.03 681.76 722.95C686.52 731.56 686.67 737.5 681.76 746.15C679.84 748.05 677.93 749.96 676.02 751.87C666.14 761 648.55 753.83 644.01 742.36C641.27 735.42 642.79 729.19 646.17 722.99C648.05 721.09 649.93 719.19 651.81 717.29C656.9 715.47 661.52 714.49 666.77 713.46Z"
        fill="#11D38A"
        fillRule="evenodd"
        stroke="#11D38A"
        strokeWidth="0.25"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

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
  const [sendingReset, setSendingReset] = useState(false);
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

  const handleForgotPassword = async () => {
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert(
        activeLang === 'nl'
          ? 'E-mailadres vereist'
          : activeLang === 'en'
          ? 'Email required'
          : 'Adresse e-mail requise',
        activeLang === 'nl'
          ? 'Vul eerst je e-mailadres in om een herstellink te ontvangen.'
          : activeLang === 'en'
          ? 'Enter your email address first to receive a reset link.'
          : 'Saisis d’abord ton adresse e-mail dans le champ ci-dessus pour recevoir le lien.'
      );
      return;
    }

    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      Alert.alert(
        activeLang === 'nl'
          ? 'E-mail verzonden'
          : activeLang === 'en'
          ? 'Email sent'
          : 'E-mail envoyé',
        activeLang === 'nl'
          ? `Een link om je wachtwoord opnieuw in te stellen is verzonden naar ${cleanEmail} (controleer ook je spam).`
          : activeLang === 'en'
          ? `A password reset link has been sent to ${cleanEmail} (check your spam folder too).`
          : `Un lien de réinitialisation a été envoyé à ${cleanEmail} (pense à vérifier tes spams).`
      );
    } catch (err) {
      const isInvalidEmail = err?.code === 'auth/invalid-email';
      const isTooMany = err?.code === 'auth/too-many-requests';

      Alert.alert(
        activeLang === 'nl' ? 'Fout' : activeLang === 'en' ? 'Error' : 'Erreur',
        isInvalidEmail
          ? activeLang === 'nl'
            ? 'Ongeldig e-mailadres.'
            : activeLang === 'en'
            ? 'Invalid email address.'
            : 'Adresse e-mail invalide.'
          : isTooMany
          ? activeLang === 'nl'
            ? 'Te veel pogingen. Probeer het later opnieuw.'
            : activeLang === 'en'
            ? 'Too many attempts. Please try again later.'
            : 'Trop de tentatives. Réessaie dans quelques minutes.'
          : err?.message || 'Impossible d’envoyer l’e-mail de réinitialisation.'
      );
    } finally {
      setSendingReset(false);
    }
  };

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
          <WeShoppyLogo size={76} />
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

          {!isRegistering && !isLinkingGuest && (
            <TouchableOpacity
              style={styles.forgotPasswordBtn}
              activeOpacity={0.7}
              disabled={sendingReset || loading}
              onPress={handleForgotPassword}
            >
              <Text style={styles.forgotPasswordText}>
                {sendingReset
                  ? activeLang === 'nl'
                    ? 'Verzenden...'
                    : activeLang === 'en'
                    ? 'Sending...'
                    : 'Envoi en cours...'
                  : activeLang === 'nl'
                  ? 'Wachtwoord vergeten?'
                  : activeLang === 'en'
                  ? 'Forgot password?'
                  : 'Mot de passe oublié ?'}
              </Text>
            </TouchableOpacity>
          )}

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
  forgotPasswordBtn: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: 12,
    paddingVertical: 4,
  },
  forgotPasswordText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563EB',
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