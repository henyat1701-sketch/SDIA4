import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import { SchoolConfig, UserProfile } from '../types/cbt';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  school: SchoolConfig | null;
  authReady: boolean;
  loadingProfile: boolean;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (nama: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshSchool: () => Promise<void>;
  updateOwnProfile: (patch: { nama: string; nomorInduk?: string; kelasId?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [school, setSchool] = useState<SchoolConfig | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const loadSchool = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const snap = await getDoc(doc(db, 'schools', 'config'));
      if (snap.exists()) {
        setSchool(snap.data() as SchoolConfig);
      } else {
        setSchool(null);
      }
    } catch {
      // ignore if school config not created yet
    }
  }, []);

  const ensureUserProfile = useCallback(async (user: User): Promise<UserProfile | null> => {
    const path = `users/${user.uid}`;
    try {
      const ref = doc(db, 'users', user.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }
      if (!user.emailVerified) {
        return null;
      }
      const normalizedEmail = (user.email || '').toLowerCase();
      const isBootAdmin = normalizedEmail === BOOTSTRAP_ADMIN_EMAIL;
      const newProfile = {
        uid: user.uid,
        nama: (user.displayName || normalizedEmail.split('@')[0] || 'Pengguna').slice(0, 120),
        email: normalizedEmail.slice(0, 160),
        role: isBootAdmin ? 'admin' : 'siswa',
        nomorInduk: '',
        kelasId: '',
        aktif: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, newProfile);
      const created = await getDoc(ref);
      return created.exists() ? (created.data() as UserProfile) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setProfile(null);
      return;
    }
    setLoadingProfile(true);
    try {
      const data = await ensureUserProfile(current);
      setProfile(data);
    } finally {
      setLoadingProfile(false);
    }
  }, [ensureUserProfile]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setLoadingProfile(true);
        try {
          const data = await ensureUserProfile(user);
          setProfile(data);
          await loadSchool();
        } catch (err) {
          console.error('Gagal memuat profil:', err);
          setProfile(null);
        } finally {
          setLoadingProfile(false);
          setAuthReady(true);
        }
      } else {
        setProfile(null);
        setSchool(null);
        setLoadingProfile(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, [ensureUserProfile, loadSchool]);

  const signInGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signUpEmail = async (nama: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (nama.trim()) {
      await updateProfile(cred.user, { displayName: nama.trim() });
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updateOwnProfile = async (patch: { nama: string; nomorInduk?: string; kelasId?: string }) => {
    if (!firebaseUser) return;
    const path = `users/${firebaseUser.uid}`;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        nama: patch.nama.trim().slice(0, 120),
        nomorInduk: (patch.nomorInduk || '').trim().slice(0, 40),
        kelasId: (patch.kelasId || '').trim().slice(0, 128),
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        school,
        authReady,
        loadingProfile,
        signInGoogle,
        signInEmail,
        signUpEmail,
        logout,
        refreshProfile,
        refreshSchool: loadSchool,
        updateOwnProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return ctx;
}
