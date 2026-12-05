# Galería Pública de Arte Matemático (Astro + p5.js + Firebase)

Galería estática de arte matemático generativo preparada para **GitHub Pages** (`output: 'static'`). Cualquier visitante puede explorar las figuras publicadas, buscar por nombre, filtrar por categoría, copiar el código `p5.js` completo y ejecutar vistas previas animadas en un `iframe` aislado sin registrarse. Únicamente el propietario autenticado puede administrar figuras, borradores y categorías desde `/admin/`.

---

## 1. Arquitectura y decisiones clave

- **Frontend estático**: Astro (`output: 'static'`), sin SSR ni endpoints privados en GitHub Pages. Toda la lectura en tiempo real y autenticación ocurre en el navegador mediante el SDK web de Firebase.
- **Vistas previas aisladas**: Cada sketch se ejecuta únicamente bajo demanda dentro de `public/preview-sandbox.html` en un `<iframe sandbox="allow-scripts">` (sin `allow-same-origin`, sin `allow-popups`, sin `allow-top-navigation`). Carga una copia local fija de `p5.js` (`public/vendor/p5.min.js`) y recibe el código por `postMessage` validado con token aleatorio y `event.source`, cargándolo mediante `Blob` (`text/javascript`) para preservar `</script>` y cualquier carácter especial sin usar `eval` ni `new Function` en la aplicación principal.
  - **Límite de recursos**: El aislamiento protege la página principal, los datos y la sesión, pero **no garantiza detener automáticamente** cualquier sketch que entre en un bucle infinito o consuma CPU/memoria excesivos en el navegador del visitante.
- **Miniaturas estáticas (Plan Spark gratuito)**:
  - **Aviso de facturación**: *Cloud Storage for Firebase* requiere activar el plan **Blaze** (pago por uso con tarjeta vinculada, aunque cuente con cuota gratuita). Por defecto este proyecto **no usa Firebase Storage** para seguir siendo 100% compatible con el plan gratuito Spark.
  - Las miniaturas se versionan como archivos estáticos en `public/thumbnails/` (por ejemplo `thumbnails/mariposa-polar.svg`). Desde `/admin/` puedes capturar una imagen PNG del canvas cuando el sketch lo permita, descargarla, guardarla en `public/thumbnails/` y hacer un nuevo despliegue.
  - Si en el futuro decides activar Blaze y usar Storage, se incluye `storage.rules.optional.example` como plantilla de referencia.

---

## 2. Configuración paso a paso de Firebase

### Paso 1: Crear el proyecto y la app web
1. Crea un proyecto en [Firebase Console](https://console.firebase.google.com/).
2. Activa **Cloud Firestore** (modo producción).
3. En **Project Settings → Your apps**, registra una **Web app** y copia los valores `apiKey`, `authDomain`, `projectId`, `appId` y `messagingSenderId`.
4. **Nunca** descargues ni subas al repositorio archivos de cuentas de servicio (`*serviceAccount*.json`), llaves privadas ni credenciales de Firebase Admin SDK.

### Paso 2: Crear tu cuenta de propietario manualmente y obtener su UID
1. Ve a **Firebase Console → Authentication → Sign-in method** y habilita el proveedor **Email/Password**.
2. Ve a **Firebase Console → Authentication → Users** y pulsa **Add user** para crear manualmente tu cuenta con correo y contraseña.
3. Copia el **User UID** generado para esa cuenta.
4. Pega ese UID en:
   - `firestore.rules` (reemplazando `'REEMPLAZAR_CON_UID_DEL_PROPIETARIO'` en `ownerUid()`).
   - Tu variable `PUBLIC_OWNER_UID` (en `.env` y en GitHub Actions).

> **Nota importante de seguridad sobre registro de cuentas:**  
> Esta aplicación **no muestra** registro público, inicio de sesión para visitantes ni recuperación de cuentas ajenas. Sin embargo, no mostrar un formulario en la interfaz **no impide por sí solo** que alguien llame directamente a la API pública de Firebase Auth usando la `apiKey` web para crear otra cuenta.  
> Por esa razón, la seguridad real **nunca depende de la UI**, del correo enviado desde el navegador ni de un campo `isAdmin`: **todas las lecturas de borradores y todas las escrituras están protegidas en `firestore.rules` comprobando `request.auth != null && request.auth.uid == ownerUid()`**. Ninguna otra cuenta puede escribir ni leer borradores aunque consiga autenticarse. Si deseas bloquear la creación de cuentas a nivel de servicio, deberás configurar y verificar una *Auth Blocking Function* compatible (requiere Identity Platform).

### Paso 3: Dominios autorizados en Firebase Authentication
Ve a **Firebase Console → Authentication → Settings → Authorized domains** y verifica que estén incluidos:
- `localhost` y `127.0.0.1` (para desarrollo local).
- `tu-usuario.github.io` (el dominio de tu sitio en GitHub Pages; no añadas rutas, solo el host).

### Paso 4: Publicar reglas e índices de Firestore
Con Firebase CLI autenticado (`npx firebase login` y `npx firebase use <tu-project-id>`):
```bash
npx firebase deploy --only firestore:rules,firestore:indexes
```

---

## 3. Modelo de datos y límites en `firestore.rules`

Las consultas públicas filtran explícitamente `published == true` (en `categories`) y `status == 'published'` (en `figures`), ya que las Security Rules **no actúan como filtros**.

### `categories/{categoryId}`
- `id` (`string`, igual a `categoryId`, 1–60 chars)
- `name` (`string`, 1–60 chars)
- `slug` (`string`, 1–60 chars)
- `order` (`int`, 0–10000)
- `published` (`bool`)
- `createdAt`, `updatedAt` (`timestamp`; `createdAt` es inmutable al actualizar)

### `figures/{figureId}`
- `id` (`string`, igual a `figureId`, 1–80 chars)
- `name` (`string`, 1–100 chars)
- `categoryId` (`string`, 1–60 chars; debe existir en `categories/`)
- `description` (`string`, 0–500 chars)
- `code` (`string`, 1–50,000 chars; mantiene el documento muy por debajo del límite de 1 MiB de Firestore)
- `thumbnailUrl` (`string`, 1–500 chars; **prohíbe explícitamente** esquemas `data:` para evitar base64 en Firestore)
- `status` (`'published' | 'draft'`)
- `createdAt`, `updatedAt` (`timestamp`; `createdAt` es inmutable al actualizar)

---

## 4. Desarrollo local

```bash
cp .env.example .env
# Rellena las variables PUBLIC_FIREBASE_* y PUBLIC_OWNER_UID en .env

npm install
npm run dev
```

- Galería pública: `http://localhost:4321/`
- Panel del propietario: `http://localhost:4321/admin/`

Si aún no configuras `.env`, la galería indicará claramente que falta la configuración de Firebase y ofrecerá un botón para ver los **ejemplos locales de demostración** sin simular persistencia ni guardados en la nube.

---

## 5. Pruebas (unitarias y Firebase Emulator Suite)

### Pruebas unitarias (validación, rutas base, protocolo sandbox)
```bash
npm run test:unit
```

### Pruebas de seguridad con Firebase Emulator Suite
Requiere Java instalado (para el emulador de Firestore). Ejecuta el emulador de Auth y Firestore y valida:
1. Un visitante anónimo puede leer figuras y categorías publicadas, pero **no** borradores ni escribir.
2. Otro usuario autenticado (`uid !== OWNER_UID`) tampoco puede leer borradores ni crear, editar o eliminar figuras/categorías.
3. Únicamente `OWNER_UID` puede administrar categorías y figuras (incluidos borradores) cumpliendo los tipos y límites del esquema.

```bash
npm run test:rules
```

---

## 6. Despliegue en GitHub Pages (`usuario.github.io/nombre-del-repositorio/`)

1. Sube este proyecto como raíz de tu repositorio en GitHub (si lo dejas dentro de una subcarpeta de un monorepo, ajusta `working-directory` y `path` en `.github/workflows/deploy.yml`).
2. En GitHub: **Settings → Pages → Source**, elige **GitHub Actions**.
3. En **Settings → Secrets and variables → Actions → Variables**, añade las variables públicas:
   - `PUBLIC_SITE_URL`: `https://tu-usuario.github.io`
   - `PUBLIC_BASE_PATH`: `/nombre-del-repositorio/`
   - `PUBLIC_FIREBASE_API_KEY`
   - `PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `PUBLIC_FIREBASE_PROJECT_ID`
   - `PUBLIC_FIREBASE_APP_ID`
   - `PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `PUBLIC_OWNER_UID`

> **Sobre la visibilidad de variables y repositorios:**  
> - Las variables `PUBLIC_*` se incrustan en el JavaScript compilado del navegador, incluso si se inyectan desde GitHub Actions. La configuración web de Firebase **no es una llave privada**; la protección real recae exclusivamente en Firebase Authentication + `firestore.rules`.  
> - GitHub Pages sirve contenido **público** aunque tu repositorio sea privado. Cualquiera puede cargar el HTML estático de `/admin/`, pero nadie sin tu cuenta autorizada podrá leer borradores ni modificar datos en Firestore.

