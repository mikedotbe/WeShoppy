import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { PLAN_TYPES, canUseFeature } from '../constants/features';

export function useUserPlan(user, debugProOverride = null) {
  const [serverPlan, setServerPlan] = useState(PLAN_TYPES.FREE);
  const [proUntil, setProUntil] = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(true);

  useEffect(() => {
    // Mode invité ou déconnecté -> toujours Free
    if (!user || user.isAnonymous) {
      setServerPlan(PLAN_TYPES.FREE);
      setProUntil(null);
      setLoadingPlan(false);
      return;
    }

    setLoadingPlan(true);
    const userRef = doc(db, 'users', user.uid);

    const unsubscribe = onSnapshot(
      userRef,
      (snap) => {
        if (!snap.exists()) {
          setServerPlan(PLAN_TYPES.FREE);
          setProUntil(null);
          setLoadingPlan(false);
          return;
        }

        const data = snap.data() || {};
        const rawPlan = data.plan === PLAN_TYPES.PRO ? PLAN_TYPES.PRO : PLAN_TYPES.FREE;
        const expiryDate = data.proUntil?.toDate ? data.proUntil.toDate() : null;
        const isExpired = expiryDate ? expiryDate.getTime() < Date.now() : false;

        setServerPlan(isExpired ? PLAN_TYPES.FREE : rawPlan);
        setProUntil(expiryDate);
        setLoadingPlan(false);
      },
      () => {
        setServerPlan(PLAN_TYPES.FREE);
        setLoadingPlan(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid, user?.isAnonymous]);

  const isPro =
    typeof debugProOverride === 'boolean'
      ? debugProOverride
      : serverPlan === PLAN_TYPES.PRO;

  return {
    plan: isPro ? PLAN_TYPES.PRO : PLAN_TYPES.FREE,
    isPro,
    proUntil,
    loadingPlan,
    hasFeature: (featureKey) => canUseFeature(isPro, featureKey),
  };
}