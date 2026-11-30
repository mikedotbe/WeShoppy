import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyCmFyKPdb4GqKYmEGcKZ6PmmkcHasy-uNs",
  authDomain: "weshoppy-9e13f.firebaseapp.com",
  projectId: "weshoppy-9e13f",
  storageBucket: "weshoppy-9e13f.firebasestorage.app",
  messagingSenderId: "1027420491627",
  appId: "1:1027420491627:web:9001355c74aeff728d462e",
  measurementId: "G-DPGBYJT9HX"
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);