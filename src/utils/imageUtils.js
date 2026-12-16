import * as ImageManipulator from 'expo-image-manipulator';

const DEFAULT_MAX_KB = 35;

export function estimateDataUrlKb(uri) {
  if (!uri || typeof uri !== 'string' || !uri.startsWith('data:image')) {
    return null;
  }
  return Math.round((uri.length / 1024) * 10) / 10;
}

export function isBase64DataImage(uri) {
  return typeof uri === 'string' && uri.startsWith('data:image/');
}

/**
 * Redimensionne et compresse une photo locale (Galerie / Caméra) en vignette carrée
 * JPEG Base64 légère (~15 à 25 Ko) pour stockage direct dans Firestore (plan Spark gratuit).
 */
export async function compressImageToThumbnailBase64(
  uri,
  { size = 240, compress = 0.55, maxKb = DEFAULT_MAX_KB } = {}
) {
  if (!uri || typeof uri !== 'string') return null;

  const firstPass = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: size, height: size } }],
    {
      compress,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    }
  );

  if (!firstPass.base64) {
    return firstPass.uri || null;
  }

  let dataUrl = `data:image/jpeg;base64,${firstPass.base64}`;
  const firstKb = estimateDataUrlKb(dataUrl);

  // Deuxième passe plus compacte si la photo est très détaillée (> maxKb)
  if (firstKb !== null && firstKb > maxKb) {
    const smallerSize = Math.min(200, size);
    const secondPass = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: smallerSize, height: smallerSize } }],
      {
        compress: Math.min(0.35, compress),
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      }
    );
    if (secondPass.base64) {
      dataUrl = `data:image/jpeg;base64,${secondPass.base64}`;
    }
  }

  return dataUrl;
}