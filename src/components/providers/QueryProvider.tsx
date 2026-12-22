"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import {
 createContext,
 startTransition,
 useContext,
 useEffect,
 useMemo,
 useRef,
 useState,
} from "react";

import { transitionAuthenticatedQueryOwner } from "@/lib/query/auth-owner-transition";
import { createClient } from "@/lib/supabase/client";
import { getClientSessionUser } from "@/lib/supabase/client-session";
import { noteTabsStore } from "@/stores/notes/note-tabs-store";

type BrowserSupabaseClient = ReturnType<typeof createClient>;

type ClientSessionContextValue = {
 supabase: BrowserSupabaseClient;
 user: User | null;
 userId: string | null;
 isResolved: boolean;
};

const ClientSessionContext = createContext<ClientSessionContextValue | null>(null);

function makeQueryClient() {
 return new QueryClient({
  defaultOptions: {
   queries: {
    staleTime: 60 * 1000,
    retry: 1,
   },
  },
 });
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
 const [supabase] = useState(() => createClient());
 const [client, setClient] = useState(makeQueryClient);
 const [ownerEpoch, setOwnerEpoch] = useState(0);
 const [sessionState, setSessionState] = useState<{ user: User | null; isResolved: boolean }>({
  user: null,
  isResolved: false,
 });
 const clientRef = useRef(client);
 const ownerRef = useRef<string | null | undefined>(undefined);

 useEffect(() => {
  let active = true;
  let authEventObserved = false;

  const applyUser = (user: User | null) => {
   if (!active) return;

   noteTabsStore.actions.setOwner(user?.id ?? null);

   const transition = transitionAuthenticatedQueryOwner({
    previousOwner: ownerRef.current,
    nextOwner: user?.id ?? null,
    client: clientRef.current,
    makeClient: makeQueryClient,
   });

   if (transition.rotated) {
    clientRef.current = transition.client;
    setClient(transition.client);
    setOwnerEpoch((current) => current + 1);
   }

   const isFirstResolution = ownerRef.current === undefined;
   ownerRef.current = transition.owner;
   const resolveSession = () => setSessionState({ user, isResolved: true });
   // The first session usually resolves while the page hydrates. As a transition it lets React keep
   // hydrating in small steps; an urgent context change would force the rest into one blocking task.
   if (isFirstResolution) startTransition(resolveSession);
   else resolveSession();
  };

  const loadWhatFailed = () => {
   void clientRef.current.refetchQueries(
    { type: "active", predicate: (query) => query.state.status === "error" },
    { cancelRefetch: false },
   );
  };

  const {
   data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
   // None to begin with is not always a sign-out; getClientSessionUser below looks closer.
   if (event === "INITIAL_SESSION" && !session) return;
   authEventObserved = true;
   applyUser(session?.user ?? null);
   if (event === "TOKEN_REFRESHED") loadWhatFailed();
  });

  void getClientSessionUser(supabase).then((user) => {
   if (!authEventObserved) applyUser(user);
  });

  // TanStack Query assumes that a page starts online, so one opened without a network never learns
  // from it that the connection is back.
  window.addEventListener("online", loadWhatFailed);

  return () => {
   active = false;
   subscription.unsubscribe();
   window.removeEventListener("online", loadWhatFailed);
  };
 }, [supabase]);

 const sessionValue = useMemo<ClientSessionContextValue>(
  () => ({
   supabase,
   user: sessionState.user,
   userId: sessionState.user?.id ?? null,
   isResolved: sessionState.isResolved,
  }),
  [sessionState, supabase],
 );

 return (
  <ClientSessionContext.Provider value={sessionValue}>
   <QueryClientProvider key={ownerEpoch} client={client}>
    {children}
   </QueryClientProvider>
  </ClientSessionContext.Provider>
 );
}

export function useOptionalClientSession() {
 return useContext(ClientSessionContext);
}

export function useClientSession() {
 const context = useContext(ClientSessionContext);
 if (!context) {
  throw new Error("useClientSession must be used inside QueryProvider.");
 }
 return context;
}
