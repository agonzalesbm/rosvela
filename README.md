# 🌹 Rosvela Shop

Catálogo minimalista de moda femenina con pedidos por WhatsApp.
HTML + CSS + JS vanilla · Supabase (DB, Storage, Auth) · sin build.

```
rosvela/
├── index.html          # Tienda
├── admin.html          # Panel admin (login + CRUD)
├── assets/hero.jpg
├── css/styles.css      # Design system + tienda
├── css/admin.css       # Panel admin
├── js/config.js        # ⚙️ Credenciales, WhatsApp, categorías
├── js/supabase.js      # Cliente + utilidades
├── js/shop.js
├── js/admin.js
└── supabase/setup.sql  # Script único de base de datos
```

---

## 1. Crear el proyecto en Supabase (≈10 min)

1. Entra a <https://supabase.com> → **Start your project** → inicia sesión con GitHub.
2. **New project**:
   - Name: `rosvela`
   - Database password: genera una y guárdala (no la usaremos en el front).
   - Region: **South America (São Paulo)** — la más cercana a Bolivia.
   - Plan: Free → **Create new project** (tarda ~2 min).

## 2. Crear tabla, permisos y bucket de imágenes

1. Menú izquierdo → **SQL Editor** → **New query**.
2. Copia y pega todo el contenido de [`supabase/setup.sql`](supabase/setup.sql).
3. Presiona **Run**. Debe decir *Success. No rows returned*.

Verifica:
- **Table Editor** → aparece la tabla `products`.
- **Storage** → aparece el bucket `products` (marcado como Public).

## 3. Crear el usuario admin y bloquear registros

1. **Authentication → Users → Add user → Create new user**
   - Email y contraseña de la dueña de la tienda.
   - ✅ Marca **Auto Confirm User**.
2. **Authentication → Sign In / Providers** (o *Settings*):
   - Desactiva **Allow new users to sign up**. 🔒

> ⚠️ Este paso es importante: si los registros quedan abiertos, cualquiera podría
> crearse una cuenta y editar productos.

## 4. Conectar el front

**Project Settings → API** (o *Data API* / *API Keys*), copia:
- **Project URL**
- **anon / public key**

Pégalos en [`js/config.js`](js/config.js):

```js
export const SUPABASE_URL = 'https://xxxx.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOi...';
```

> La `anon key` es pública por diseño; la seguridad la dan las políticas RLS del script.
> **Nunca** pegues la `service_role` key en el front.

## 5. Correr en local

Los módulos ES necesitan un servidor (no funciona abriendo el archivo con doble clic):

```bash
npx serve .
# o
python3 -m http.server 5173
```

- Tienda: <http://localhost:3000> (o :5173)
- Admin: <http://localhost:3000/admin.html>

## 6. Deploy (Netlify, ≈5 min)

**Opción rápida (arrastrar y soltar):**
1. <https://app.netlify.com/drop>
2. Arrastra la carpeta `rosvela/` → listo, te da una URL pública.

**Opción con GitHub (deploy automático en cada push):**
1. Sube el repo a GitHub.
2. Netlify → *Add new site → Import from Git* → elige el repo.
3. Build command: *(vacío)* · Publish directory: `.`

También funciona igual en Vercel o GitHub Pages.

---

## Uso del admin

- **Nuevo producto**: foto (se comprime automáticamente a WebP), nombre, precio, categoría, tallas, descripción.
- **Disponible / Agotado**: clic en el estado para cambiarlo sin borrar el producto.
- Los productos nuevos muestran la etiqueta **Nuevo** durante 14 días.
- Cada producto tiene link propio (`/#p=<id>`) que se incluye en el mensaje de WhatsApp.
