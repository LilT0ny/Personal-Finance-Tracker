import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface AuthContextType {
  user: { id: string; email: string } | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, data: DatosRegistro) => Promise<{ error: Error | null; confirmarCorreo?: boolean }>;
  signOut: () => Promise<void>;
  resetInactivityTimer: () => void;
}

// Datos con los que el trigger handle_new_user crea el perfil
export interface DatosRegistro {
  cedula: string;
  nombre: string;
  apellido_paterno: string;
  apellido_materno: string;
  telefono: string;
  fecha_nacimiento: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Tiempo de inactividad antes de cerrar sesión (30 minutos)
const INACTIVITY_TIMEOUT = 30 * 60 * 1000;

function limpiarUsuarioLocal() {
  localStorage.removeItem('usuario_id');
  localStorage.removeItem('usuario_email');
}

async function cerrarSesion() {
  // 'local': cierra este dispositivo aunque no haya red
  await supabase.auth.signOut({ scope: 'local' });
  limpiarUsuarioLocal();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastActivity, setLastActivity] = useState<number>(Date.now());

  // La sesión la maneja Supabase Auth. usuario_id en localStorage solo indica qué
  // filas pedir: quién puede leerlas lo decide RLS en la base.
  useEffect(() => {
    let activo = true;
    let turno = 0;

    const cargarPerfil = async (session: Session | null) => {
      const actual = ++turno;
      if (!session) {
        limpiarUsuarioLocal();
        setUser(null);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('usuarios')
        .select('id, email')
        .eq('auth_user_id', session.user.id)
        .maybeSingle();

      if (!activo || actual !== turno) return;

      if (error || !data) {
        console.error('No se pudo cargar el perfil:', error);
        limpiarUsuarioLocal();
        setUser(null);
      } else {
        localStorage.setItem('usuario_id', data.id);
        localStorage.setItem('usuario_email', data.email);
        setLastActivity(Date.now());
        setUser(prev => (prev?.id === data.id ? prev : { id: data.id, email: data.email }));
      }
      setLoading(false);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return;
      // supabase-js no permite esperar otra llamada suya dentro de este callback
      setTimeout(() => { if (activo) cargarPerfil(session); }, 0);
    });

    return () => {
      activo = false;
      subscription.unsubscribe();
    };
  }, []);

  // Función para cerrar sesión por inactividad
  const handleInactivitySignOut = useCallback(async () => {
    if (user) await cerrarSesion();
  }, [user]);

  const resetInactivityTimer = useCallback(() => {
    setLastActivity(Date.now());
  }, []);

  // Efecto para monitorear inactividad
  useEffect(() => {
    if (!user) return;

    const checkInactivity = () => {
      const now = Date.now();
      if (now - lastActivity > INACTIVITY_TIMEOUT) {
        handleInactivitySignOut();
      }
    };

    const interval = setInterval(checkInactivity, 60000);
    return () => clearInterval(interval);
  }, [user, lastActivity, handleInactivitySignOut]);

  // Escuchar eventos de actividad
  useEffect(() => {
    if (!user) return;

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    
    const handleActivity = () => {
      setLastActivity(Date.now());
    };

    events.forEach(event => {
      window.addEventListener(event, handleActivity);
    });

    return () => {
      events.forEach(event => {
        window.removeEventListener(event, handleActivity);
      });
    };
  }, [user]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.toLowerCase().trim(),
      password,
    });
    return { error };
  };

  const signUp = async (email: string, password: string, data: DatosRegistro) => {
    const { data: res, error } = await supabase.auth.signUp({
      email: email.toLowerCase().trim(),
      password,
      options: { data },
    });
    if (error) return { error };
    // Sin identidades, el correo ya estaba registrado
    if (res.user && res.user.identities?.length === 0) {
      return { error: new Error('user_already_exists') };
    }
    return { error: null, confirmarCorreo: !res.session };
  };

  const signOut = cerrarSesion;

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, resetInactivityTimer }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
