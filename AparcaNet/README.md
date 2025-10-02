# Sistema de Parqueadero (Reto 11 2025)

Aplicación web responsiva con Bootstrap 5 para gestionar entradas y salidas de vehículos, calcular cobros por hora y generar factura en PDF. Incluye backend PHP con PDO listo para conectar a MySQL.

## Características
- Frontend claro y accesible con Bootstrap 5.
- Formulario de entrada y salida, tabla de vehículos activos y búsqueda.
- Cálculo automático por hora (redondeo hacia arriba, mínimo 1 hora).
- Generación de factura en PDF (jsPDF + html2canvas).
- Persistencia local (LocalStorage) y endpoints PHP listos para BD.
- Buenas prácticas de rendimiento (defer, CDN con SRI, sin imágenes pesadas).

## Estructura
```
/ (raíz del proyecto)
├─ index.html
├─ assets/
│  ├─ css/styles.css
│  └─ js/app.js
├─ api/
│  ├─ config.php        (credenciales BD)
│  ├─ db.php            (conexión PDO)
│  └─ parking.php       (endpoints entry, exit, list)
└─ database/
   └─ schema.sql        (tablas MySQL, enfoque de una sola tabla `aparcanet`)
```

## Requisitos
- XAMPP/WAMP con PHP 8+ y MySQL.
- Navegador moderno.

## Configuración de base de datos
1. Importa `database/schema.sql` en MySQL:
   - phpMyAdmin → Importar → seleccionar archivo.
   - O por consola: `mysql -u root -p < database/schema.sql`.
2. Copia y ajusta `api/config.php` con tus credenciales:
   - host, port, name, user, pass.
   - Tarifa por hora en `app.rate_per_hour` (por defecto 3000).

## Endpoints API
- `POST api/parking.php?action=entry`
  - Body JSON: `{ id, nombre, documento, contacto, placa, tipo, entradaHora }`
- `POST api/parking.php?action=exit`
  - Body JSON: `{ placa, salidaHora }`
- `GET  api/parking.php?action=list`

### Nota de modelo de datos (enfoque de una tabla)
- La tabla `aparcanet` almacena los vehículos ACTIVOS dentro del parqueadero.
- Al generar factura (salida), el registro se ELIMINA de `aparcanet`.
- Esto simplifica la vista de "Activos" (siempre es el estado actual). Si quieres histórico, podemos agregar otra tabla para auditoría.

El frontend funciona sin BD usando LocalStorage y realiza sincronización "mejor esfuerzo". Al estar el backend activo, los registros se guardan en MySQL.

## Métricas Lighthouse (>90)
- Usa `defer` en scripts (ya aplicado).
- Minimiza recursos de terceros (sólo Bootstrap e iconos con SRI).
- Evita imágenes pesadas (no se usan por defecto).
- Usa caché/CDN (ya aplicado) y compresión en servidor (Gzip/Brotli).
- Define `meta viewport` y `theme-color` (ya aplicado).
- Verifica contraste de colores (Bootstrap por defecto cumple).

## Personalización
- Cambia la tarifa por hora en `assets/js/app.js` (`RATE_PER_HOUR`) y/o en `api/config.php` (servidor).
- Ajusta los tipos de vehículo en `index.html` (`select#tipo`).
- Agrega autenticación y control de cupos si lo requieres.

## Despliegue local
- Coloca el proyecto en `htdocs` (XAMPP) y navega a `http://localhost/AparcaNet/`.

## Licencia
MIT
