import { Platform, AppState, Alert } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';

const DEFAULT_CHANNEL_ID = 'weshoppy-general';
const DEFAULT_CHANNEL_NAME = 'WeShoppy';
const registeredChannels = new Set();
let handlerConfigured = false;
let lastHandledResponseId = null;

/**
 * Détecte si l'application tourne dans le conteneur générique Expo Go.
 */
export function isRunningInExpoGo() {
  return (
    Constants?.executionEnvironment === ExecutionEnvironment?.StoreClient ||
    Constants?.appOwnership === 'expo'
  );
}

/**
 * Configure le comportement d'affichage en premier plan (idempotent).
 */
export function ensureNotificationHandler() {
  if (handlerConfigured) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  } catch {
    // Ignoré si le module natif n'est pas encore initialisé
  }
}

/**
 * Crée ou met à jour un canal Android (idempotent par session).
 */
export async function ensureAndroidChannel(
  channelId = DEFAULT_CHANNEL_ID,
  channelName = DEFAULT_CHANNEL_NAME,
  importance = Notifications.AndroidImportance.HIGH
) {
  if (Platform.OS !== 'android' || !channelId) return;
  const cacheKey = `${channelId}:${channelName}`;
  if (registeredChannels.has(cacheKey)) return;

  try {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: channelName,
      importance,
      sound: 'default',
    });
    registeredChannels.add(cacheKey);
  } catch {
    // Ignoré si non supporté dans l'environnement courant
  }
}

/**
 * Vérifie et demande la permission système de notifications si nécessaire.
 */
export async function ensureNotificationPermission({
  channelId = DEFAULT_CHANNEL_ID,
  channelName = DEFAULT_CHANNEL_NAME,
} = {}) {
  try {
    ensureNotificationHandler();
    await ensureAndroidChannel(channelId, channelName);

    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;

    const requested = await Notifications.requestPermissionsAsync();
    return Boolean(requested.granted);
  } catch {
    return false;
  }
}

/**
 * Normalise le payload `data` pour éviter tout type non sérialisable sur Android.
 */
function sanitizeNotificationData(data = {}, triggerMs) {
  const clean = { _triggerAtMs: triggerMs };
  if (!data || typeof data !== 'object') return clean;

  Object.entries(data).forEach(([key, val]) => {
    if (val === undefined || val === null) return;
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      clean[key] = val;
    } else {
      clean[key] = String(val);
    }
  });
  return clean;
}

/**
 * Programme une notification locale unique à une date donnée.
 */
export async function scheduleLocalNotification({
  id,
  title,
  body,
  triggerDate,
  channelId = DEFAULT_CHANNEL_ID,
  channelName = DEFAULT_CHANNEL_NAME,
  data = {},
}) {
  if (!id || !title || !(triggerDate instanceof Date)) return false;
  const triggerMs = triggerDate.getTime();
  if (Number.isNaN(triggerMs) || triggerMs <= Date.now()) return false;

  try {
    const granted = await ensureNotificationPermission({ channelId, channelName });
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      identifier: String(id),
      content: {
        title: String(title),
        body: body ? String(body) : '',
        sound: 'default',
        data: sanitizeNotificationData(data, triggerMs),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes?.DATE || 'date',
        date: triggerMs,
        ...(Platform.OS === 'android' ? { channelId } : {}),
      },
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * Annule une notification précise par son identifiant.
 */
export async function cancelLocalNotification(id) {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(String(id));
  } catch {
    // Déjà déclenchée ou inexistante
  }
}

/**
 * Annule toutes les notifications programmées dont l'identifiant commence par `prefix`.
 */
export async function cancelNotificationsByPrefix(prefix) {
  if (!prefix) return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
      if (item.identifier?.startsWith(prefix)) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }
  } catch {
    // Ignoré
  }
}

/**
 * Synchronise un ensemble de notifications appartenant à un même domaine (`prefix`).
 */
export async function syncScopedNotifications({
  prefix,
  notifications = [],
  channelId = DEFAULT_CHANNEL_ID,
  channelName = DEFAULT_CHANNEL_NAME,
}) {
  if (!prefix) return;

  try {
    ensureNotificationHandler();
    const now = Date.now();
    const validItems = notifications.filter(
      (n) =>
        n &&
        n.id &&
        n.title &&
        n.triggerDate instanceof Date &&
        !Number.isNaN(n.triggerDate.getTime()) &&
        n.triggerDate.getTime() > now
    );

    const expectedMap = new Map(
      validItems.map((item) => [String(item.id), item])
    );

    const existingList = await Notifications.getAllScheduledNotificationsAsync();
    const existingById = new Map();

    for (const req of existingList) {
      if (!req.identifier?.startsWith(prefix)) continue;

      if (!expectedMap.has(req.identifier)) {
        await Notifications.cancelScheduledNotificationAsync(req.identifier);
      } else {
        existingById.set(req.identifier, req);
      }
    }

    if (validItems.length === 0) return;

    const granted = await ensureNotificationPermission({ channelId, channelName });
    if (!granted) return;

    for (const item of validItems) {
      const id = String(item.id);
      const targetMs = item.triggerDate.getTime();
      const existing = existingById.get(id);
      const prevMs =
        existing?.content?.data?._triggerAtMs ?? existing?.trigger?.value;
      const prevTitle = existing?.content?.title;
      const prevBody = existing?.content?.body;

      if (
        existing &&
        prevMs === targetMs &&
        prevTitle === item.title &&
        prevBody === (item.body || '')
      ) {
        continue;
      }

      await scheduleLocalNotification({
        id,
        title: item.title,
        body: item.body,
        triggerDate: item.triggerDate,
        channelId,
        channelName,
        data: item.data,
      });
    }
  } catch {
    // Échec silencieux si l'environnement ne supporte pas les notifications
  }
}

function extractResponseData(response) {
  const rawData = response?.notification?.request?.content?.data;
  if (!rawData) return {};
  if (typeof rawData === 'string') {
    try {
      return JSON.parse(rawData);
    } catch {
      return {};
    }
  }
  return typeof rawData === 'object' ? rawData : {};
}

/**
 * Écoute les interactions utilisateur (tap sur une notification système),
 * y compris lorsque l'app était fermée (cold start).
 */
export function subscribeNotificationTaps(onTap) {
  ensureNotificationHandler();

  const handleResponse = (response) => {
    try {
      const reqId = response?.notification?.request?.identifier;
      if (reqId && reqId === lastHandledResponseId) return;
      if (reqId) lastHandledResponseId = reqId;

      const data = extractResponseData(response);
      onTap?.(data, response);
    } catch {
      // Empêche tout crash natif/JS lors du traitement de l'intent
    }
  };

  Notifications.getLastNotificationResponseAsync?.()
    .then((initialResponse) => {
      if (initialResponse) {
        handleResponse(initialResponse);
      }
    })
    .catch(() => {});

  const subscription =
    Notifications.addNotificationResponseReceivedListener(handleResponse);

  return () => {
    try {
      subscription?.remove?.();
    } catch {
      // Ignoré
    }
  };
}

/**
 * Déclenche `onActive` chaque fois que l'application revient au premier plan
 * (utile après un redémarrage du téléphone ou une sortie de veille).
 */
export function subscribeAppActiveSync(onActive) {
  let prevState = AppState.currentState;
  const sub = AppState.addEventListener('change', (nextState) => {
    if (prevState !== 'active' && nextState === 'active') {
      onActive?.();
    }
    prevState = nextState;
  });
  return () => sub.remove();
}

/**
 * Programme une notification de test dans `delaySeconds` secondes
 * (simule via Alert sous Expo Go pour éviter le crash natif du conteneur).
 */
export async function scheduleTestNotification({
  title = 'Test notification WeShoppy',
  body = 'Les rappels système fonctionnent correctement.',
  delaySeconds = 5,
  channelId = DEFAULT_CHANNEL_ID,
  channelName = DEFAULT_CHANNEL_NAME,
  data = {},
} = {}) {
  if (isRunningInExpoGo()) {
    Alert.alert(
      `[Simulation Expo Go] ${title}`,
      `${body}\n\nDans un APK compilé, cette alerte s'affichera en notification système après ${delaySeconds} s.`
    );
    return true;
  }

  const triggerDate = new Date(Date.now() + Math.max(1, delaySeconds) * 1000);
  return scheduleLocalNotification({
    id: `debug-test-${Date.now()}`,
    title,
    body,
    triggerDate,
    channelId,
    channelName,
    data,
  });
}

/**
 * Retourne la liste des notifications actuellement programmées dans l'OS.
 */
export async function getScheduledNotificationsDebug() {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.map((req) => ({
      id: req.identifier,
      title: req.content?.title || '',
      triggerAtMs:
        req.content?.data?._triggerAtMs ??
        req.trigger?.value ??
        req.trigger?.date ??
        null,
    }));
  } catch {
    return [];
  }
}