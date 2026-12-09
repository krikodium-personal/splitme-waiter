# Changelog

## [1.2.1] - 2026-12-09

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.2.0] - 2026-12-09

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.1.2] - 2026-12-09

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.1.1] - 2026-12-09

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.1.0] - 2026-12-09

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.30] - 2026-12-09

### Cambiado
- Se quitó el selector «Ingresar como» del inicio de sesión: ya no se lista a los meseros sin haber iniciado sesión.


## [1.0.29] - 2026-12-09

### Cambiado
- El selector de meseros del inicio de sesión ya no rellena la contraseña: se escribe siempre.


## [1.0.28] - 2026-12-09

### Corregido
- Los pagos de los comensales (efectivo y transferencia) ahora se ven en la app de meseros: monto, método y estado.
- «Marcar pagado» confirma el cobro y, con el saldo en $0, aparece «Cerrar mesa».


## [1.0.27] - 2026-03-17

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.26] - 2026-03-17

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.25] - 2026-03-03

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.24] - 2026-03-03

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.23] - 2026-03-03

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.22] - 2026-02-11

### Agregado
- VitePWA configurado: Service Worker ahora se registra correctamente

### Cambiado
- Registro Push: timeout 10s para evitar bloqueo si SW no está listo

### Corregido
- Botón "Registrar Push" ya no se queda en "REGISTRANDO..." indefinidamente


## [1.0.21] - 2026-02-11

### Agregado
- 

### Cambiado
- Diagnóstico Push: timeout de 5s para evitar carga infinita cuando Service Worker no está listo

### Corregido
- Panel de diagnóstico Push ya no se queda cargando indefinidamente


## [1.0.19] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.18] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.17] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.16] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.15] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.14] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.13] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.12] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.11] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.10] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.9] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.8] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.7] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.6] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.5] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.4] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.3] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.2] - 2026-02-10

### Agregado
- 

### Cambiado
- 

### Corregido
- 


## [1.0.1] - 2026-02-09

### Agregado
- Sistema de diagnóstico completo para push notifications
- Componente PushDiagnostics con verificación de 9 aspectos críticos
- Panel modal para diagnosticar problemas de push notifications
- Botones para registrar suscripción push y probar notificaciones locales
- Documentación PUSH-DIAGNOSTICS.md con guía de solución de problemas


Todas las modificaciones notables de este proyecto serán documentadas en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-1.0.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [1.0.0] - 2026-02-09

### Agregado
- Sistema de notificaciones push para nuevos batches
- Panel de notificaciones con lista de eventos recibidos
- Animación de titilar en botones de mesa cuando reciben nuevos batches
- Badge de notificaciones en el icono de campana con contador
- Footer con número de versión en la aplicación
- Ordenamiento de batches con los más recientes primero
- Cálculo correcto del número de envío basado en orden cronológico

### Cambiado
- Menú de mesas asignadas ahora es sticky y siempre visible
- Rediseño del header de BatchCard para mejor visualización en mobile
- Estilo mejorado del header "Total acumulado" con gradiente

### Corregido
- Error de cálculo de número de envío (ahora muestra el número correcto)
- Problemas de sintaxis en OrdersPage.tsx
