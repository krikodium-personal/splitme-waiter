import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Loader2, BellRing, X } from 'lucide-react';
import { supabase } from './supabase';
import LoginPage from './pages/LoginPage';
import OrdersPage from './pages/OrdersPage';
import { isPushSupported, syncPushSubscriptionToBackend } from './pushNotifications';
import { registerNativePush } from './nativePush';
import './skin.css';
import logoHorizontal from './assets/gustati-logo-horizontal.svg';
import type { Waiter } from './types';
import { APP_VERSION } from './version';
import { PushDiagnostics } from './components/PushDiagnostics';
import { WaiterNotificationsPanel } from './components/WaiterNotificationsPanel';

interface Restaurant {
  id: string;
  name: string;
}

interface Notification {
  id: string;
  type: 'batch';
  message: string;
  tableNumber: number;
  orderId: string;
  batchId: string;
  timestamp: Date;
  read: boolean;
}

const App: React.FC = () => {
  const [waiter, setWaiter] = useState<Waiter | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [waiterTableIds, setWaiterTableIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotificationsPanel, setShowNotificationsPanel] = useState(false);
  const [showPushDiagnostics, setShowPushDiagnostics] = useState(false);
  // Push listo = el dispositivo lo soporta, el permiso está concedido y hay una suscripción activa
  const [pushReady, setPushReady] = useState(false);
  const checkPushReady = useCallback(async () => {
    try {
      if (!isPushSupported() || Notification.permission !== 'granted') { setPushReady(false); return; }
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      setPushReady(!!sub);
    } catch { setPushReady(false); }
  }, []);
  useEffect(() => {
    checkPushReady();
    const onVisible = () => { if (document.visibilityState === 'visible') checkPushReady(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [checkPushReady]);
  // Al cerrar el panel de diagnóstico (donde se registra el push) se vuelve a evaluar
  useEffect(() => { if (!showPushDiagnostics) checkPushReady(); }, [showPushDiagnostics, checkPushReady]);
  const [blinkingTableIds, setBlinkingTableIds] = useState<Set<string>>(new Set());
  const [tableMenuData, setTableMenuData] = useState<{
    allTablesWithStatus: Array<{
      tableId: string;
      tableNumber: number;
      orderId: string | null;
      status: string;
      statusColorClass: string;
      hasOrder: boolean;
    }>;
    selectedOrderId: string | null;
    onTableClick: (orderId: string | null, tableId?: string) => void;
    tableStripRef: React.RefObject<HTMLDivElement | null>;
    isDraggingStrip: boolean;
    handlers: {
      onPointerDown: (e: React.PointerEvent) => void;
      onPointerMove: (e: React.PointerEvent) => void;
      onPointerUp: (e: React.PointerEvent) => void;
      onPointerLeave: () => void;
      onPointerCancel: (e: React.PointerEvent) => void;
    };
  } | null>(null);
  const navigate = useNavigate();

  // Cerrar paneles al hacer click fuera
  // Solicitar permisos de notificaciones del navegador al iniciar la app
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(permission => {
        console.log('[App] Permiso de notificaciones:', permission);
      });
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showNotificationsPanel && !target.closest('[data-batch-notifications-panel]') && !target.closest('[data-batch-notifications-button]')) {
        setShowNotificationsPanel(false);
      }
      if (showPushDiagnostics && !target.closest('[data-push-diagnostics]')) {
        setShowPushDiagnostics(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotificationsPanel, showPushDiagnostics]);


  const handleLoginSuccess = (w: Waiter, r: Restaurant) => {
    setWaiter(w);
    setRestaurant(r);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setWaiter(null);
    setRestaurant(null);
    setWaiterTableIds([]);
    setTableMenuData(null);
    navigate('/login');
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const { data: w } = await supabase
          .from('waiters')
          .select('id, restaurant_id, full_name, nickname, profile_photo_url')
          .eq('user_id', session.user.id)
          .maybeSingle();
        if (w) {
          setWaiter(w);
          const { data: r } = await supabase
            .from('restaurants')
            .select('id, name')
            .eq('id', w.restaurant_id)
            .single();
          if (r) setRestaurant(r);
        }
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setWaiter(null);
        setRestaurant(null);
        setWaiterTableIds([]);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // App nativa de iPhone: registrar el dispositivo para push (APNs) al iniciar sesión el mesero
  useEffect(() => {
    if (waiter?.id) registerNativePush(waiter.id).catch(() => {});
  }, [waiter?.id]);

  // Re-sincronizar suscripción push al volver a la app (workaround iOS/Safari: endpoints pueden volverse inconsistentes)
  useEffect(() => {
    if (!waiter?.id) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncPushSubscriptionToBackend(waiter.id);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [waiter?.id]);

  useEffect(() => {
    if (!waiter?.id) return;
    supabase
      .from('tables')
      .select('id')
      .eq('waiter_id', waiter.id)
      .then(({ data }) => {
        setWaiterTableIds((data || []).map((t: { id: string }) => t.id));
      });
  }, [waiter?.id]);

  // Escuchar mensajes del service worker cuando se hace click en una notificación
  useEffect(() => {
    if (!waiter) return;

    const handleMessage = (event: MessageEvent) => {
      console.log('[App] Mensaje recibido del SW:', event.data);
      if (event.data?.type === 'NOTIFICATION_CLICK') {
        const { orderId, batchId, tableNumber } = event.data.data || {};
        if (orderId) {
          console.log('[App] Notificación click recibida:', { orderId, batchId, tableNumber });
          // Guardar intención de navegar en localStorage (para que OrdersPage la ejecute cuando esté listo)
          const pendingNav = {
            orderId,
            batchId,
            tableNumber,
            timestamp: Date.now()
          };
          localStorage.setItem('pendingNavigation', JSON.stringify(pendingNav));
          console.log('[App] Navegación pendiente guardada:', pendingNav);
          
          // Marcar el batch como nuevo en localStorage
          if (batchId) {
            const newBatches = JSON.parse(localStorage.getItem('newBatches') || '[]');
            if (!newBatches.includes(batchId)) {
              newBatches.push(batchId);
              localStorage.setItem('newBatches', JSON.stringify(newBatches));
              console.log('[App] Batch marcado como nuevo:', batchId);
            }
          }
          
          // Intentar navegar inmediatamente si tableMenuData está disponible
          if (tableMenuData) {
            console.log('[App] Navegando inmediatamente desde notificación');
            tableMenuData.onTableClick(orderId);
            localStorage.removeItem('pendingNavigation');
          } else {
            console.log('[App] tableMenuData no disponible aún, navegación se ejecutará cuando OrdersPage esté listo');
          }
        }
      }
    };

    // Registrar listener tanto en navigator.serviceWorker como en window
    if (navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('message', handleMessage);
    }
    window.addEventListener('message', handleMessage);
    
    return () => {
      if (navigator.serviceWorker) {
        navigator.serviceWorker.removeEventListener('message', handleMessage);
      }
      window.removeEventListener('message', handleMessage);
    };
  }, [waiter, tableMenuData]);

  // Manejar parámetros de URL cuando se abre desde una notificación
  useEffect(() => {
    if (!waiter) return;

    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('orderId');
    const batchId = params.get('batchId');
    const tableNumber = params.get('tableNumber');

    if (orderId) {
      console.log('[App] URL params detectados:', { orderId, batchId, tableNumber });
      // Guardar intención de navegar en localStorage
      localStorage.setItem('pendingNavigation', JSON.stringify({
        orderId,
        batchId,
        tableNumber,
        timestamp: Date.now()
      }));
      // Marcar el batch como nuevo en localStorage
      if (batchId) {
        const newBatches = JSON.parse(localStorage.getItem('newBatches') || '[]');
        if (!newBatches.includes(batchId)) {
          newBatches.push(batchId);
          localStorage.setItem('newBatches', JSON.stringify(newBatches));
        }
      }
      // Limpiar URL params
      window.history.replaceState({}, '', '/waiter/');
      // Intentar navegar inmediatamente si tableMenuData está disponible
      if (tableMenuData) {
        console.log('[App] Navegando inmediatamente desde URL params');
        tableMenuData.onTableClick(orderId);
        localStorage.removeItem('pendingNavigation');
      }
    }
  }, [waiter, tableMenuData]);

  // Ejecutar navegación pendiente cuando tableMenuData esté disponible
  useEffect(() => {
    if (!tableMenuData) return;

    try {
      const pendingNav = localStorage.getItem('pendingNavigation');
      if (pendingNav) {
        const { orderId, timestamp } = JSON.parse(pendingNav);
        // Solo ejecutar si tiene menos de 30 segundos (evitar navegaciones muy antiguas)
        if (orderId && Date.now() - timestamp < 30000) {
          console.log('[App] Ejecutando navegación pendiente:', orderId);
          tableMenuData.onTableClick(orderId);
          localStorage.removeItem('pendingNavigation');
        } else {
          localStorage.removeItem('pendingNavigation');
        }
      }
    } catch (e) {
      console.error('[App] Error al leer navegación pendiente:', e);
      localStorage.removeItem('pendingNavigation');
    }
  }, [tableMenuData]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="animate-spin text-indigo-600" size={40} />
      </div>
    );
  }

  if (!waiter || !restaurant) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage onLoginSuccess={handleLoginSuccess} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <div className="gskin flex flex-col h-screen bg-gray-50 overflow-hidden">
      {/* Header y menú fijos en la parte superior */}
      <div className="flex-shrink-0 bg-white relative">
        <header className="border-b border-gray-100 px-4 py-4 flex items-center justify-between gap-2 shadow-sm bg-white relative z-30">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center overflow-hidden">
              {waiter.profile_photo_url ? (
                <img src={waiter.profile_photo_url} alt={waiter.nickname} className="w-full h-full object-cover" />
              ) : (
                <span className="text-indigo-600 font-black text-sm">{waiter.nickname?.[0] || '?'}</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900 truncate">{waiter.nickname || waiter.full_name}</p>
              <p className="text-[10px] text-slate-500 font-medium truncate">{restaurant.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isPushSupported() && (
              <button
                onClick={() => setShowPushDiagnostics(!showPushDiagnostics)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider ${pushReady ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'}`}
                title={pushReady ? 'Push activadas en este dispositivo' : 'Diagnóstico de push notifications'}
              >
                <BellRing size={14} />
                Push
              </button>
            )}
            <WaiterNotificationsPanel waiterId={waiter?.id ?? null} />
            <button
              onClick={() => setShowNotificationsPanel(!showNotificationsPanel)}
              data-batch-notifications-button
              className="relative w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-slate-600 hover:bg-gray-200 transition-colors"
              title="Envíos recibidos"
            >
              <Bell size={20} />
              {notifications.filter(n => !n.read).length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center px-1">
                  {notifications.filter(n => !n.read).length > 9 ? '9+' : notifications.filter(n => !n.read).length}
                </span>
              )}
            </button>
            <button
              onClick={handleLogout}
              className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors"
              title="Cerrar sesión"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        {/* Panel de notificaciones de envíos/batches */}
        {showNotificationsPanel && (
          <>
            <div
              className="fixed inset-0 bg-black/40 z-[49]"
              onClick={() => setShowNotificationsPanel(false)}
              aria-hidden="true"
            />
            <div data-batch-notifications-panel className="absolute top-full right-6 mt-2 w-[90vw] max-w-md bg-white rounded-2xl shadow-xl border border-gray-200 z-50 max-h-[60vh] overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Envíos recibidos</h3>
              <button
                onClick={() => {
                  // Marcar todas como leídas
                  setNotifications(prev => prev.map(n => ({ ...n, read: true })));
                }}
                className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:text-indigo-700"
              >
                Marcar todas como leídas
              </button>
            </div>
            <div className="overflow-y-auto flex-1">
              {notifications.length === 0 ? (
                <div className="px-5 py-8 text-center text-slate-400 text-sm">
                  No hay notificaciones
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {notifications.map((notification) => (
                    <button
                      key={notification.id}
                      onClick={() => {
                        // Marcar como leída y navegar a la mesa
                        setNotifications(prev => prev.map(n => 
                          n.id === notification.id ? { ...n, read: true } : n
                        ));
                        setShowNotificationsPanel(false);
                        // Navegar a la mesa si hay tableMenuData
                        if (tableMenuData && notification.orderId) {
                          tableMenuData.onTableClick(notification.orderId);
                        }
                      }}
                      className={`w-full px-5 py-4 text-left hover:bg-gray-50 transition-colors ${
                        !notification.read ? 'bg-indigo-50/30' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-black text-slate-900 mb-1 ${
                            !notification.read ? '' : 'opacity-70'
                          }`}>
                            {notification.message}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {notification.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        {!notification.read && (
                          <div className="w-2 h-2 bg-red-500 rounded-full shrink-0 mt-1.5" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          </>
        )}

        {/* Menú de mesas asignadas - siempre visible después del header */}
        {tableMenuData && tableMenuData.allTablesWithStatus.length > 0 && (
          <div className="bg-gray-50 border-b border-gray-100 shadow-sm">
            <div className="px-4 pb-1 pt-2">
              <div
                ref={tableMenuData.tableStripRef}
                role="region"
                aria-label="Mesas asignadas — arrastrar para ver más"
                className={`overflow-x-auto overflow-y-hidden pb-2 -mx-1 flex flex-nowrap gap-2 px-1 select-none touch-pan-x overscroll-x-contain [&::-webkit-scrollbar]:hidden ${tableMenuData.isDraggingStrip ? 'cursor-grabbing' : 'cursor-grab'}`}
                style={{ 
                  WebkitOverflowScrolling: 'touch', 
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none'
                }}
                onPointerDown={tableMenuData.handlers.onPointerDown}
                onPointerMove={tableMenuData.handlers.onPointerMove}
                onPointerUp={tableMenuData.handlers.onPointerUp}
                onPointerLeave={tableMenuData.handlers.onPointerLeave}
                onPointerCancel={tableMenuData.handlers.onPointerCancel}
              >
                {tableMenuData.allTablesWithStatus.map((tableInfo, index) => {
                  const isSelected = tableInfo.orderId === tableMenuData.selectedOrderId;
                  const isOcupada = (tableInfo.status && String(tableInfo.status).trim().toUpperCase()) === 'OCUPADA';
                  const canSelect = tableInfo.hasOrder || isOcupada;
                  const num = tableInfo.tableNumber ?? (tableInfo as { table_number?: number }).table_number;
                  const displayNumber = num != null ? String(num) : String(index + 1);
                  const displayStatus = (tableInfo.status && String(tableInfo.status).trim()) || 'LIBRE';
                  const isLibre = (tableInfo.status && String(tableInfo.status).trim().toLowerCase()) === 'libre';
                  const blue = '#c2561a';
                  // Paleta: combinación CLARA = mesa no seleccionada (fondo blanco, borde y texto azul)
                  //         combinación AZUL = mesa seleccionada (fondo azul, texto blanco)
                  //         LIBRE (sin acción) = stroke gris. OCUPADA (con acción) = stroke azul
                  const btnBg = isSelected ? blue : '#fff';
                  const btnBorder = isSelected ? blue : canSelect ? blue : '#9ca3af';
                  const numColor = isSelected ? '#fff' : blue;
                  const badgeBg = isSelected ? 'rgba(255,255,255,0.3)' : isLibre ? '#dcfce7' : '#fee2e2';
                  const badgeColor = isSelected ? '#fff' : isLibre ? '#166534' : '#b91c1c';
                  // LIBRE = sin acción → stroke gris. OCUPADA = con acción → stroke azul
                  const badgeBorder = isSelected ? 'rgba(255,255,255,0.5)' : isLibre ? '#9ca3af' : blue;
                  return (
                    <button
                      key={tableInfo.tableId}
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!canSelect) return;
                        tableMenuData.onTableClick(tableInfo.orderId ?? null, tableInfo.tableId);
                        setBlinkingTableIds(prev => {
                          const next = new Set(prev);
                          next.delete(tableInfo.tableId);
                          return next;
                        });
                      }}
                      disabled={!canSelect}
                      style={{
                        flexShrink: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 2,
                        padding: '7px 12px',
                        minWidth: 72,
                        borderRadius: 12,
                        border: `2px solid ${btnBorder}`,
                        background: btnBg,
                        cursor: canSelect ? 'pointer' : 'default',
                        color: numColor,
                      }}
                      className={blinkingTableIds.has(tableInfo.tableId) ? 'animate-pulse' : ''}
                    >
                      <span style={{ fontSize: 18, fontWeight: 800, lineHeight: 1 }}>{displayNumber}</span>
                      <span style={{ fontSize: 8, fontWeight: 800, letterSpacing: '0.1em', opacity: isSelected ? 0.95 : 0.85 }}>MESA</span>
                      <span
                        style={{
                          padding: '1px 7px',
                          borderRadius: 6,
                          fontSize: 9,
                          fontWeight: 800,
                          letterSpacing: '0.05em',
                          background: badgeBg,
                          color: badgeColor,
                          border: `1px solid ${badgeBorder}`,
                        }}
                      >
                        {displayStatus}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      <main className="flex-1 overflow-y-auto">
        <Routes>
          <Route
            path="/"
              element={
                <OrdersPage
                  restaurant={restaurant}
                  waiterTableIds={waiterTableIds}
                  onNewBatch={(data) => {
                    console.log('📬 Callback onNewBatch llamado con datos:', data);
                    
                    // Crear notificación
                    const notification: Notification = {
                      id: `${data.batchId}-${Date.now()}`,
                      type: 'batch',
                      message: `Nuevo envío recibido en Mesa ${data.tableNumber}`,
                      tableNumber: data.tableNumber,
                      orderId: data.orderId,
                      batchId: data.batchId,
                      timestamp: new Date(),
                      read: false
                    };
                    console.log('📝 Creando notificación:', notification);
                    setNotifications(prev => {
                      const updated = [notification, ...prev];
                      console.log('📋 Notificaciones actualizadas:', updated);
                      return updated;
                    });
                    
                    // Agregar animación de titilar a la mesa
                    console.log('✨ Agregando animación de titilar a mesa:', data.tableId);
                    setBlinkingTableIds(prev => {
                      const updated = new Set([...prev, data.tableId]);
                      console.log('💫 Mesas titilando:', Array.from(updated));
                      return updated;
                    });
                    setTimeout(() => {
                      setBlinkingTableIds(prev => {
                        const next = new Set(prev);
                        next.delete(data.tableId);
                        console.log('⏰ Deteniendo titilar para mesa:', data.tableId);
                        return next;
                      });
                    }, 5000); // Titilar por 5 segundos
                    
                    // Mostrar notificación push si está disponible
                    if ('Notification' in window) {
                      console.log('🔔 Permiso de notificaciones:', Notification.permission);
                      if (Notification.permission === 'granted') {
                        console.log('✅ Mostrando notificación push');
                        new Notification('Nuevo envío recibido', {
                          body: `Mesa ${data.tableNumber} tiene un nuevo envío`,
                          icon: '/icons/icon-192.png',
                          badge: '/icons/icon-192.png',
                          tag: `batch-${data.batchId}`,
                          requireInteraction: false
                        });
                      } else {
                        console.log('⚠️ Permiso de notificaciones no concedido:', Notification.permission);
                      }
                    } else {
                      console.log('❌ Notificaciones no soportadas en este navegador');
                    }
                  }}
                  onTableMenuData={setTableMenuData}
                />
              }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        
        {/* Panel de diagnóstico de push notifications */}
        {showPushDiagnostics && (
          <div data-push-diagnostics className="absolute inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowPushDiagnostics(false)}>
            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
                <h2 className="text-lg font-black text-slate-900">Diagnóstico de Push Notifications</h2>
                <button
                  onClick={() => setShowPushDiagnostics(false)}
                  className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
                >
                  <X size={18} className="text-slate-600" />
                </button>
              </div>
              <div className="p-6">
                <PushDiagnostics waiterId={waiter?.id} />
              </div>
            </div>
          </div>
        )}
        {/* Footer dentro del área que scrollea: no tapa el contenido */}
        {waiter && restaurant && (
          <footer className="px-6 pt-6 pb-8 flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-2 text-gray-400 text-[11px]">
              <span>Powered by</span>
              <img src={logoHorizontal} alt="Gustati" className="h-5" />
            </div>
            <p className="text-[10px] text-slate-400">v {APP_VERSION}</p>
          </footer>
        )}
      </main>
      
    </div>
  );
};

export default App;
