import { useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthContext } from "./auth-context";

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setError(null);
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (newSession?.user) {
        setTimeout(() => fetchRole(newSession.user.id), 0);
      } else {
        setIsAdmin(false);
      }
    });

    supabase.auth
      .getSession()
      .then(({ data: { session: s }, error: sessionError }) => {
        if (sessionError) throw sessionError;
        setSession(s);
        setUser(s?.user ?? null);
        if (s?.user) return fetchRole(s.user.id);
      })
      .catch((authError: unknown) => {
        const message = authError instanceof Error ? authError.message : "Could not initialize authentication";
        console.error("Auth initialization failed", authError);
        setError(message);
        setSession(null);
        setUser(null);
        setIsAdmin(false);
      })
      .finally(() => setLoading(false));

    return () => subscription.unsubscribe();
  }, []);

  const fetchRole = async (userId: string) => {
    const { data, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) {
      console.error("Could not fetch user role", roleError);
    }
    setIsAdmin(!!data);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, user, isAdmin, loading, error, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
