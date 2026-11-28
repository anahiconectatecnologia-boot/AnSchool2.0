'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import type { EducationLevel, ErrorCategory, ThemeMode } from '@/types/anschool';
import {
  defaultProgress,
  effectiveStreak,
  getProgress,
  resetAllData,
  saveProgress,
  touchStreak,
  type ProgressState
} from '@/lib/db';
import { buildDemoProgress } from '@/lib/demoPresets';
import { flushSyncQueue, setMemoryContext } from '@/lib/aiAdapter';
import { loadMemory, memoryToPrompt, seedDemoNotebooks } from '@/lib/notebooks';
import type { MemorySummary } from '@/types/notebook';
import type { StudentProfile } from '@/types/profile';

const THEME_KEY = 'anschool-theme';
const LEVEL_KEY = 'anschool-level';
const PROFILE_KEY = 'anschool-profile';

const THEMES: ThemeMode[] = ['pro-tech', 'pastel-study', 'libreta-clasica'];
const LEVELS: EducationLevel[] = ['primaria', 'secundaria', 'preparatoria', 'universidad'];

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  level: EducationLevel;

  setLevel: (level: EducationLevel) => void;
  profile: StudentProfile | null;
  profileLoaded: boolean;
  saveProfile: (profile: StudentProfile) => void;
  progress: ProgressState;
  streak: number;
  ready: boolean;
  addXp: (amount: number) => void;
  recordError: (category: ErrorCategory) => void;
  markLesson: (id: string) => void;
  loadDemoProgress: () => void;
  memory: MemorySummary | null;
  refreshMemory: () => Promise<void>;
  resetProgress: () => Promise<void>;
  lessonProgress: number;
  setLessonProgress: (value: number) => void;
  online: boolean;
  toast: string | null;
  notify: (message: string) => void;
  keysVersion: number;
  bumpKeys: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('pro-tech');
  const [level, setLevelState] = useState<EducationLevel>('secundaria');
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [progress, setProgress] = useState<ProgressState>(defaultProgress());
  const [ready, setReady] = useState(false);
  const [lessonProgress, setLessonProgress] = useState(0);
  const [online, setOnline] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [keysVersion, setKeysVersion] = useState(0);
  const [memory, setMemory] = useState<MemorySummary | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => {
    const storedTheme = readStorage(THEME_KEY) as ThemeMode | null;
    if (storedTheme && THEMES.includes(storedTheme)) {
      setThemeState(storedTheme);
      document.documentElement.setAttribute('data-theme', storedTheme);
    } else {
      document.documentElement.setAttribute('data-theme', 'pro-tech');
    }
    let loadedProfile: StudentProfile | null = null;
    try {
      const raw = readStorage(PROFILE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Partial<StudentProfile>) : null;
      if (parsed && parsed.level && LEVELS.includes(parsed.level)) {
        loadedProfile = {
          name: typeof parsed.name === 'string' ? parsed.name : '',
          gender: parsed.gender === 'mujer' || parsed.gender === 'hombre' ? parsed.gender : 'neutro',
          avatar: typeof parsed.avatar === 'string' ? parsed.avatar : '🦊',
          level: parsed.level,
          grade: typeof parsed.grade === 'string' ? parsed.grade : '',
          createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now()
        };
      }
    } catch {
      loadedProfile = null;
    }
    if (loadedProfile) {
      setProfile(loadedProfile);
      setLevelState(loadedProfile.level);
    } else {
      const storedLevel = readStorage(LEVEL_KEY) as EducationLevel | null;
      if (storedLevel && LEVELS.includes(storedLevel)) setLevelState(storedLevel);
    }
    setProfileLoaded(true);
    let cancelled = false;
    getProgress().then((p) => {
      if (cancelled) return;
      setProgress(p);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveProgress(progress);
  }, [progress, ready]);

  useEffect(() => {
    setOnline(navigator.onLine);
    const sync = async (announce: boolean) => {
      const synced = await flushSyncQueue();
      if (synced.length > 0) {
        window.dispatchEvent(new CustomEvent('anschool:synced', { detail: synced }));
        if (announce) {
          notify(`Conexión recuperada: ${synced.length} consulta(s) sincronizada(s) con la IA`);
        }
      }
    };
    const goOnline = () => {
      setOnline(true);
      void sync(true);
    };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    if (navigator.onLine) void sync(false);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [notify]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    document.documentElement.setAttribute('data-theme', next);
    writeStorage(THEME_KEY, next);
  }, []);

  const setLevel = useCallback((next: EducationLevel) => {
    setLevelState(next);
  }, []);

  const saveProfile = useCallback((next: StudentProfile) => {
    setProfile(next);
    setLevelState(next.level);
    writeStorage(PROFILE_KEY, JSON.stringify(next));
    writeStorage(LEVEL_KEY, next.level);
  }, []);

  const addXp = useCallback((amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    setProgress((p) => {
      const touched = touchStreak(p);
      return { ...touched, xp: touched.xp + Math.round(amount) };
    });
  }, []);

  const recordError = useCallback((category: ErrorCategory) => {
    setProgress((p) => {
      const touched = touchStreak(p);
      return { ...touched, radar: { ...touched.radar, [category]: (touched.radar[category] ?? 0) + 1 } };
    });
  }, []);

  const markLesson = useCallback((id: string) => {
    setProgress((p) => {
      const touched = touchStreak(p);
      if (touched.lessonsDone.includes(id)) return touched;
      return { ...touched, lessonsDone: [...touched.lessonsDone, id] };
    });
  }, []);

  const refreshMemory = useCallback(async () => {
    const m = await loadMemory();
    setMemory(m);
    setMemoryContext(memoryToPrompt(m));
  }, []);

  useEffect(() => {
    void refreshMemory();
  }, [refreshMemory]);

  const loadDemoProgress = useCallback(() => {
    setProgress(buildDemoProgress());
    void seedDemoNotebooks().then(refreshMemory);
  }, [refreshMemory]);

  const resetProgress = useCallback(async () => {
    await resetAllData();
    setProgress(defaultProgress());
    await refreshMemory();
  }, [refreshMemory]);

  const bumpKeys = useCallback(() => setKeysVersion((v) => v + 1), []);

  const streak = useMemo(() => effectiveStreak(progress), [progress]);

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      setTheme,
      level,
      setLevel,
      profile,
      profileLoaded,
      saveProfile,
      progress,
      streak,
      ready,
      addXp,
      recordError,
      markLesson,
      loadDemoProgress,
      memory,
      refreshMemory,
      resetProgress,
      lessonProgress,
      setLessonProgress,
      online,
      toast,
      notify,
      keysVersion,
      bumpKeys
    }),
    [
      theme,
      setTheme,
      level,
      setLevel,
      profile,
      profileLoaded,
      saveProfile,
      progress,
      streak,
      ready,
      addXp,
      recordError,
      markLesson,
      loadDemoProgress,
      memory,
      refreshMemory,
      resetProgress,
      lessonProgress,
      online,
      toast,
      notify,
      keysVersion,
      bumpKeys
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
