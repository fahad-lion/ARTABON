import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { ArrowRight } from 'lucide-react';
import { CreateGameModal } from './components/CreateGameModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { HostRoomView } from './components/HostRoomView';
import { ParticipantRoomView } from './components/ParticipantRoomView';
import {
  auth,
  db,
  signInHostWithGoogle,
  signOutHost,
} from './lib/firebase';
import { deleteGameRoom, getHostGames } from './lib/gameService';
import { BLUEPRINT_LIMITS, type GameDoc } from './types/game';

function readRoomFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room')?.trim().toUpperCase();
  if (raw && BLUEPRINT_LIMITS.ROOM_CODE_PATTERN.test(raw)) return raw;
  return null;
}

function updateRoomUrl(roomCode: string | null) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (roomCode) {
    url.searchParams.set('room', roomCode);
  } else {
    url.searchParams.delete('room');
  }
  window.history.pushState({}, '', url.toString());
}

function ArtabonApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(() => readRoomFromUrl());
  const [activeGame, setActiveGame] = useState<GameDoc | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomNotFound, setRoomNotFound] = useState(false);
  const [roomError, setRoomError] = useState(false);
  const [forceParticipantView, setForceParticipantView] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [pendingCreateAfterAuth, setPendingCreateAfterAuth] = useState(false);

  const [hostGames, setHostGames] = useState<GameDoc[]>([]);
  const [loadingGames, setLoadingGames] = useState(false);

  // Firebase Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser?.isAnonymous ? null : nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Browser back/forward navigation support
  useEffect(() => {
    const onPop = () => {
      setActiveRoomCode(readRoomFromUrl());
      setForceParticipantView(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Open Create Modal automatically right after Google sign-in succeeds
  useEffect(() => {
    if (pendingCreateAfterAuth && user) {
      setPendingCreateAfterAuth(false);
      setShowCreateModal(true);
    }
  }, [pendingCreateAfterAuth, user]);

  // Load host's saved rooms when on home screen
  const refreshHostGames = useCallback(async () => {
    if (!authReady || !user) {
      setHostGames([]);
      return;
    }
    setLoadingGames(true);
    try {
      const items = await getHostGames();
      setHostGames(items);
    } catch {
      setHostGames([]);
    } finally {
      setLoadingGames(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    if (!activeRoomCode) {
      void refreshHostGames();
    }
  }, [activeRoomCode, refreshHostGames]);

  // Live listener for active room document
  useEffect(() => {
    if (!activeRoomCode) {
      setActiveGame(null);
      setRoomLoading(false);
      setRoomNotFound(false);
      return;
    }

    setRoomLoading(true);
    setActiveGame(null);
    setRoomError(false);
    setRoomNotFound(false);
    const unsub = onSnapshot(
      doc(db, 'games', activeRoomCode),
      (snap) => {
        if (snap.exists()) {
          setActiveGame(snap.data() as GameDoc);
          setRoomNotFound(false);
        } else {
          setActiveGame(null);
          setRoomNotFound(true);
        }
        setRoomLoading(false);
      },
      (err) => {
        setRoomLoading(false);
        console.error(err);
        setRoomError(true);
        setActiveGame(null);
      },
    );
    return unsub;
  }, [activeRoomCode]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInHostWithGoogle();
    } catch (err) {
      setAuthError('تعذّر تسجيل الدخول بحساب Google. تأكد من السماح بالنوافذ المنبثقة.');
      console.error(err);
    }
  };

  const handleCreateClick = async () => {
    setAuthError('');
    if (user) {
      setShowCreateModal(true);
      return;
    }
    setPendingCreateAfterAuth(true);
    try {
      await signInHostWithGoogle();
    } catch {
      setPendingCreateAfterAuth(false);
      setAuthError('يجب تسجيل الدخول بحساب Google لإنشاء مسابقة كمضيف.');
    }
  };

  const handleNavigateRoom = (code: string, asParticipant = false) => {
    setForceParticipantView(asParticipant);
    setActiveRoomCode(code);
    updateRoomUrl(code);
  };

  const handleBackHome = () => {
    setActiveRoomCode(null);
    setForceParticipantView(false);
    updateRoomUrl(null);
  };

  const handleDeleteRoom = async (code: string) => {
    await deleteGameRoom(code);
    await refreshHostGames();
  };

  const isHostOfActiveRoom = Boolean(
    authReady && user && activeGame && activeGame.hostUid === user.uid && !forceParticipantView,
  );

  // Loading room screen
  if (activeRoomCode && (roomLoading || !authReady || (activeGame && activeGame.roomCode !== activeRoomCode))) {
    return (
      <div className="min-h-screen bg-[#F4F6F4] flex items-center justify-center px-6">
        <p className="font-display font-semibold text-base text-[#0B3B2E]">
          جاري الاتصال بالغرفة {activeRoomCode}...
        </p>
      </div>
    );
  }

  // Room not found screen
  if (activeRoomCode && (roomNotFound || roomError)) {
    return (
      <div className="min-h-screen bg-[#F4F6F4] flex items-center justify-center px-6">
        <div className="max-w-md w-full bg-white border border-[#DCE3DF] rounded-2xl p-8 text-center">
          <h1 className="font-display font-bold text-2xl text-[#111C18] mb-2">
            {roomError ? "تعذّر الاتصال بالغرفة" : "لم يتم العثور على الغرفة"}
          </h1>
          <p className="text-sm text-[#52635C] mb-6 leading-relaxed">
            {roomError ? "تحقق من اتصال الإنترنت وإعدادات قاعدة البيانات، ثم حاول مرة أخرى." : `قد يكون رمز المسابقة (${activeRoomCode}) غير صحيح أو أن المضيف قام بحذفها.`}
          </p>
          <button
            type="button"
            onClick={handleBackHome}
            className="press-settle inline-flex items-center justify-center gap-2 bg-[#0D473A] hover:bg-[#0B3B2E] text-white font-semibold px-6 py-3 rounded-xl min-h-[48px] w-full cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            العودة إلى الرئيسية
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {activeRoomCode && activeGame ? (
        isHostOfActiveRoom ? (
          <HostRoomView
            key={activeRoomCode}
            game={activeGame}
            onBackHome={handleBackHome}
            onCreateNew={() => setShowCreateModal(true)}
          />
        ) : (
          <ParticipantRoomView
            key={activeRoomCode}
            game={activeGame}
            onBackHome={handleBackHome}
          />
        )
      ) : (
        <HomeView
          user={user}
          authReady={authReady}
          hostGames={hostGames}
          loadingGames={loadingGames}
          onCreateClick={handleCreateClick}
          onJoinCode={(code) => handleNavigateRoom(code, true)}
          onOpenHostRoom={(code) => handleNavigateRoom(code, false)}
          onDeleteRoom={handleDeleteRoom}
          onSignIn={handleSignIn}
          onSignOut={() => void signOutHost()}
          authError={authError}
        />
      )}

      {showCreateModal && (
        <CreateGameModal
          onClose={() => setShowCreateModal(false)}
          onCreated={(roomCode) => {
            setShowCreateModal(false);
            handleNavigateRoom(roomCode, false);
          }}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ArtabonApp />
    </ErrorBoundary>
  );
}
