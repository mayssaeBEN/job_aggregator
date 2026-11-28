import { 
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";

import { apiRequest } from "../api/client";

export type User = {
  id: string;
  email: string;
  name: string;
  location: string | null;
  role: "USER" | "ADMIN";
  createdAt: string;
  updatedAt: string;
};

type SessionResponse = {
  data: {
    user: User;
  };
};

type SessionContextValue = {
  user: User | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | undefined>(
  undefined,
);

export function SessionProvider({
  children,
}: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    setIsLoading(true);

    try {
      const response =
        await apiRequest<SessionResponse>("/auth/me");

      setUser(response.data.user);
    } catch {
      /*
       * Si /auth/me retourne une erreur 401,
       * cela signifie généralement que l’utilisateur
       * n’a pas de session valide.
       */
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await apiRequest<void>("/auth/logout", {
      method: "POST",
    });

    setUser(null);
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  return (
    <SessionContext.Provider
      value={{
        user,
        isLoading,
        setUser,
        refreshSession,
        logout,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error(
      "useSession doit être utilisé à l’intérieur de SessionProvider.",
    );
  }

  return context;
} 