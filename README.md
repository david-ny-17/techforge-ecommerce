<h1 align="center">⚡ TechForge</h1>

<p align="center">
  <b>E-commerce full stack de hardware y periféricos con un asistente de IA que arma tu PC.</b><br/>
  Catálogo, promociones y cupones, pagos con Stripe y un panel de administración completo.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Three.js-3D-000000?logo=threedotjs&logoColor=white" alt="Three.js" />
  <br/>
  <img src="https://img.shields.io/badge/Django-6.1-092E20?logo=django&logoColor=white" alt="Django" />
  <img src="https://img.shields.io/badge/Django_REST_Framework-3.18-A30000" alt="DRF" />
  <img src="https://img.shields.io/badge/JWT-Auth-000000?logo=jsonwebtokens&logoColor=white" alt="JWT" />
  <img src="https://img.shields.io/badge/Stripe-Pagos-635BFF?logo=stripe&logoColor=white" alt="Stripe" />
  <img src="https://img.shields.io/badge/Google_Gemini-IA-8E75B2?logo=googlegemini&logoColor=white" alt="Gemini" />
  <img src="https://img.shields.io/badge/estado-completo-brightgreen" alt="Estado" />
</p>

<p align="center">
  <img src="docs/screenshots/preview.gif" alt="Demo de TechForge" width="90%" />
</p>

---

## 📑 Tabla de contenidos

- [Sobre el proyecto](#-sobre-el-proyecto)
- [Funcionalidades](#-funcionalidades)
- [Capturas de pantalla](#-capturas-de-pantalla)
- [Tecnologías](#-tecnologías)
- [Arquitectura](#-arquitectura)
- [Modelo de datos](#-modelo-de-datos)
- [Instalación](#-instalación)
- [Variables de entorno](#-variables-de-entorno)
- [Referencia de la API](#-referencia-de-la-api)
- [Estructura del proyecto](#-estructura-del-proyecto)
- [Estado del proyecto](#-estado-del-proyecto)
- [Autores](#-autores)

---

## 📌 Sobre el proyecto

**TechForge** es una tienda en línea de hardware de computadoras (procesadores, tarjetas gráficas, laptops, periféricos y más) con precios en **soles peruanos (S/)**.

Además del flujo clásico de una tienda (catálogo → carrito → pago), incluye un **Smart Builder**: un asistente conversacional con **Google Gemini** que, a partir de lo que necesitas y tu presupuesto, recomienda un armado de PC completo usando **solo productos reales del catálogo**, verificando compatibilidad (socket, tipo de RAM, consumo de la fuente, formato del gabinete) y respetando el límite de presupuesto.

El proyecto está dividido en dos aplicaciones:

| Carpeta | Descripción |
|---------|-------------|
| [`backend/`](backend) | API REST con Django + Django REST Framework |
| [`frontend/`](frontend) | SPA con React + TypeScript + Vite |

---

## ✨ Funcionalidades

### 🛍️ Tienda

- [x] Catálogo con **15 categorías** y más de **350 productos** de ejemplo (hardware 2024-2026)
- [x] Búsqueda, filtros y ordenamiento por precio efectivo
- [x] Detalle de producto con especificaciones técnicas
- [x] Carrito persistente con **sincronización de precios y stock** en tiempo real
- [x] Ofertas con **cuenta regresiva** y página dedicada de promociones
- [x] **Cupones** de descuento (porcentaje o monto fijo)
- [x] Checkout con **Stripe** (pagos en PEN)
- [x] Historial de pedidos del cliente
- [x] Registro, inicio de sesión (JWT), perfil y cambio de contraseña

### 🤖 Smart Builder (IA)

- [x] Chat con Gemini que arma PCs completas según uso y presupuesto
- [x] Recomienda únicamente productos del catálogo (con sus precios vigentes)
- [x] Validación de compatibilidad y de presupuesto en el servidor
- [x] Modificación de armados existentes ("cámbiame la tarjeta gráfica por una más barata")
- [x] Guardado de armados (**Mis armados**) y botón para agregar todo al carrito
- [x] Límite de uso por minuto para proteger la API

### 🧑‍💼 Panel de administración

- [x] **Dashboard** con KPIs, gráfico de ventas, productos más vendidos y alertas de stock bajo
- [x] Actividad en vivo de pedidos y nuevos clientes
- [x] CRUD de **productos** (con imagen), consulta de **pedidos** y **clientes**
- [x] Gestión de **promociones** y **cupones**
- [x] Acceso restringido a personal (`is_staff`) con cambio obligatorio de la contraseña inicial

### 🎨 Experiencia de usuario

- [x] Portada animada con escenas **3D** (React Three Fiber) y alternativa si el navegador no soporta WebGL
- [x] Diseño responsive con Tailwind CSS 4 y animaciones con Motion

### 🔒 Seguridad

- [x] Autenticación JWT (access de 1 día, refresh de 7 días)
- [x] Límite de intentos en el login y en la validación de cupones
- [x] El precio final se calcula **siempre en el servidor** (el frontend nunca decide cuánto se cobra)
- [x] Confirmación de pago verificando monto y moneda directamente con Stripe

---

## 🖼️ Capturas de pantalla

### Tienda

| Inicio | Catálogo | Detalle de producto |
|:------:|:--------:|:-------------------:|
| ![Inicio](docs/screenshots/home.png) | ![Catálogo](docs/screenshots/catalog.png) | ![Producto](docs/screenshots/product.png) |

| Ofertas | Carrito | Checkout |
|:-------:|:-------:|:--------:|
| ![Ofertas](docs/screenshots/offers.png) | ![Carrito](docs/screenshots/cart.png) | ![Checkout](docs/screenshots/checkout.png) |

### Smart Builder (IA)

| Conversación con el asistente | Armado recomendado |
|:-----------------------------:|:------------------:|
| ![Smart Builder](docs/screenshots/builder-chat.png) | ![Armado](docs/screenshots/builder-result.png) |

### Cuenta del cliente

| Login | Mis pedidos | Mis armados |
|:-----:|:-----------:|:-----------:|
| ![Login](docs/screenshots/login.png) | ![Pedidos](docs/screenshots/orders.png) | ![Armados](docs/screenshots/saved-builds.png) |

### Panel de administración

| Dashboard | Productos |
|:---------:|:---------:|
| ![Dashboard](docs/screenshots/admin-dashboard.png) | ![Productos](docs/screenshots/admin-products.png) |

| Pedidos | Promociones | Cupones |
|:-------:|:-----------:|:-------:|
| ![Pedidos](docs/screenshots/admin-orders.png) | ![Promociones](docs/screenshots/admin-promotions.png) | ![Cupones](docs/screenshots/admin-coupons.png) |

---

## 🛠️ Tecnologías

### Frontend

| Tecnología | Uso |
|------------|-----|
| React 19 + TypeScript | Interfaz y tipado |
| Vite | Servidor de desarrollo y build |
| React Router 7 | Enrutamiento y rutas protegidas |
| Tailwind CSS 4 + shadcn/ui + Radix | Estilos y componentes |
| Motion | Animaciones |
| React Three Fiber + Drei + Three.js | Escenas 3D de la portada |
| Recharts | Gráficos del panel de administración |
| Axios | Cliente HTTP |
| Stripe.js + React Stripe | Formulario de pago |

### Backend

| Tecnología | Uso |
|------------|-----|
| Django 6.1 + Django REST Framework | API REST |
| Simple JWT | Autenticación con tokens |
| django-filter | Filtros del catálogo |
| django-cors-headers | CORS con el frontend |
| Stripe (Python) | Cobros con PaymentIntents |
| Google Gen AI SDK (Gemini) | Asistente de armado de PCs |
| Pillow | Imágenes de productos |
| SQLite | Base de datos (desarrollo) |

---

## 🧩 Arquitectura

```mermaid
flowchart LR
    U([Usuario]) --> F[Frontend<br/>React + Vite]
    F -- "REST + JWT" --> B[Backend<br/>Django REST Framework]
    B --> DB[(SQLite)]
    B -- "PaymentIntent" --> S[Stripe]
    F -- "Stripe.js<br/>(clave pública)" --> S
    B -- "Prompt + catálogo" --> G[Google Gemini]
```

**Flujo de pago**

```mermaid
sequenceDiagram
    participant C as Cliente
    participant F as Frontend
    participant B as Backend
    participant S as Stripe

    C->>F: Finaliza la compra
    F->>B: POST /api/create-payment-intent/
    B->>B: Recalcula precios, promociones y cupón
    B->>S: Crea PaymentIntent (PEN)
    B-->>F: client_secret (pedido PENDING)
    F->>S: Confirma el pago con la tarjeta
    F->>B: POST /api/confirm-payment/
    B->>S: Verifica estado, monto y moneda
    B-->>F: Pedido PAID
```

---

## 🗄️ Modelo de datos

```mermaid
erDiagram
    CUSTOMUSER ||--o{ ORDER : realiza
    CUSTOMUSER ||--o{ SAVEDBUILD : guarda
    CATEGORY ||--o{ PRODUCT : contiene
    ORDER ||--|{ ORDERITEM : incluye
    PRODUCT ||--o{ ORDERITEM : "se vende en"
    COUPON ||--o{ ORDER : "se aplica a"
    SAVEDBUILD }o--o{ PRODUCT : "reúne"
    PROMOTION }o--o{ PRODUCT : "rebaja"
    PROMOTION }o--o{ CATEGORY : "rebaja"

    CUSTOMUSER {
        string email
        string phone
        string address
        string city
        bool must_change_password
    }
    PRODUCT {
        string name
        string slug
        decimal price
        int stock
        json specifications
        bool is_active
    }
    ORDER {
        decimal total
        string status "PENDING, PAID, FAILED"
        string payment_intent_id
        string coupon_code
        decimal discount_amount
    }
    ORDERITEM {
        int quantity
        decimal unit_price
        decimal list_price
    }
    PROMOTION {
        string name
        int discount_percent
        datetime starts_at
        datetime ends_at
    }
    COUPON {
        string code
        string discount_type "PERCENT, FIXED"
        decimal value
        decimal min_purchase
        int max_uses
    }
    SAVEDBUILD {
        string name
        string prompt
        decimal budget
    }
```

> **Reglas de precios:** el precio de lista (`Product.price`) nunca se modifica. El descuento se calcula al vuelo con las promociones vigentes (si un producto entra en varias, gana la de mayor descuento; no se suman) y después se aplica el cupón sobre el subtotal ya rebajado.

---

## 🚀 Instalación

### Requisitos previos

- **Python 3.12** o superior
- **Node.js 20.19** o superior (recomendado: 22 LTS)
- Una cuenta de [Stripe](https://dashboard.stripe.com/register) (modo de prueba)
- Una clave de API de [Google AI Studio](https://aistudio.google.com/apikey) (Gemini)

### 1. Clonar el repositorio

```bash
git clone https://github.com/david-ny-17/techforge-ecommerce.git
cd techforge-ecommerce
```

### 2. Backend (Django)

```bash
cd backend

# Crear y activar el entorno virtual
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS / Linux

# Instalar dependencias
pip install -r requirements.txt

# Configurar variables de entorno
copy .env.example .env         # Windows
# cp .env.example .env         # macOS / Linux
# → abre .env y completa GEMINI_API_KEY y STRIPE_SECRET_KEY

# Crear la base de datos y cargar el catálogo de ejemplo
python manage.py migrate
python manage.py seed_products

# Crear las cuentas de administrador del equipo
python manage.py seed_admins

# Levantar el servidor en http://localhost:8000
python manage.py runserver
```

<details>
<summary><b>Opciones del comando <code>seed_products</code></b></summary>

```bash
python manage.py seed_products --dry-run                  # solo valida, no escribe
python manage.py seed_products --reset                    # recrea los productos del catálogo
python manage.py seed_products --price-factor 3.6         # otro tipo de cambio USD → PEN
python manage.py seed_products --update-prices            # actualiza precios de productos existentes
```

El catálogo está escrito en dólares y el comando lo convierte a soles. Para ampliarlo basta con añadir un archivo `_catalog_XX_nombre.py` en `backend/store/management/commands/`: se detecta automáticamente.

</details>

Si prefieres crear tu propio administrador:

```bash
python manage.py createsuperuser
```

### 3. Frontend (React)

En **otra terminal**:

```bash
cd frontend

npm install

copy .env.example .env         # Windows
# cp .env.example .env         # macOS / Linux
# → abre .env y completa VITE_STRIPE_PUBLISHABLE_KEY

npm run dev
```

La aplicación queda disponible en **http://localhost:5173**.

### 4. Probar un pago

Con Stripe en modo de prueba puedes usar la tarjeta `4242 4242 4242 4242`, cualquier fecha futura y cualquier CVC.

### Scripts del frontend

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run build` | Compila TypeScript y genera el build de producción |
| `npm run preview` | Sirve localmente el build de producción |
| `npm run lint` | Revisa el código con ESLint |

---

## 🔐 Variables de entorno

> ⚠️ Nunca subas tus archivos `.env` al repositorio. Ya están ignorados en `.gitignore`; usa los archivos `.env.example` como plantilla.

### `backend/.env`

| Variable | Obligatoria | Descripción |
|----------|:-----------:|-------------|
| `DJANGO_DEBUG` | No | `True` en desarrollo. En producción `False` (o no definirla). |
| `DJANGO_SECRET_KEY` | En producción | Clave secreta de Django. Con `DEBUG=True` puede quedar vacía. |
| `DJANGO_ALLOWED_HOSTS` | No | Hosts permitidos, separados por comas. Por defecto `localhost,127.0.0.1`. |
| `DJANGO_CORS_ALLOWED_ORIGINS` | No | Orígenes del frontend permitidos. Por defecto `http://localhost:5173,http://127.0.0.1:5173`. |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | En producción con HTTPS | Por ejemplo `https://tu-dominio.com`. |
| `GEMINI_API_KEY` | Sí | Clave de Google AI Studio para el Smart Builder. |
| `GEMINI_MODEL` | No | Modelo de Gemini a usar (el valor por defecto está en `.env.example`). |
| `STRIPE_SECRET_KEY` | Sí | Clave secreta de Stripe en modo de prueba (`sk_test_...`). |

### `frontend/.env`

| Variable | Obligatoria | Descripción |
|----------|:-----------:|-------------|
| `VITE_STRIPE_PUBLISHABLE_KEY` | Sí | Clave pública de Stripe (`pk_test_...`). |

---

## 📡 Referencia de la API

Base URL en desarrollo: `http://localhost:8000/api/`

La autenticación usa el encabezado `Authorization: Bearer <access_token>`.

### Autenticación

| Método | Endpoint | Acceso | Descripción |
|:------:|----------|:------:|-------------|
| `POST` | `/auth/register/` | Público | Registrar un cliente |
| `POST` | `/auth/login/` | Público | Iniciar sesión (con límite de intentos) |
| `POST` | `/auth/refresh/` | Público | Renovar el token de acceso |
| `GET` `PUT` `PATCH` | `/auth/profile/` | 🔒 Usuario | Ver o editar el perfil |
| `POST` | `/auth/change-password/` | 🔒 Usuario | Cambiar la contraseña |

### Tienda

| Método | Endpoint | Acceso | Descripción |
|:------:|----------|:------:|-------------|
| `GET` | `/categories/` | Público | Listar categorías |
| `GET` | `/products/` | Público | Listar productos (paginado, con filtros, búsqueda y orden) |
| `GET` | `/products/{slug}/` | Público | Detalle de un producto |
| `GET` | `/promotions/` | Público | Promociones vigentes |
| `POST` | `/cart/quote/` | Público | Precios y stock vigentes de un carrito |
| `POST` | `/smart-builder/` | Público | Consulta al asistente de IA (10 por minuto) |

### Pedidos, pagos y armados

| Método | Endpoint | Acceso | Descripción |
|:------:|----------|:------:|-------------|
| `POST` | `/create-payment-intent/` | 🔒 Usuario | Crea el pedido pendiente y el PaymentIntent de Stripe |
| `POST` | `/confirm-payment/` | 🔒 Usuario | Verifica el pago con Stripe y marca el pedido como pagado |
| `GET` | `/orders/` | 🔒 Usuario | Historial de pedidos |
| `GET` `POST` `DELETE` | `/builds/` | 🔒 Usuario | Armados guardados |

### Administración (solo personal)

| Recurso | Endpoint | Operaciones |
|---------|----------|-------------|
| Dashboard | `/admin/dashboard/` | Consulta de KPIs, ventas y rankings |
| Productos | `/admin/products/` | Listar, crear, editar y eliminar |
| Pedidos | `/admin/orders/` | Consulta |
| Clientes | `/admin/customers/` | Consulta y gestión |
| Promociones | `/admin/promotions/` | Listar, crear, editar y eliminar |
| Cupones | `/admin/coupons/` | Listar, crear, editar y eliminar |

El panel de Django (`/admin/`) también está disponible para tareas de mantenimiento.

---

## 📁 Estructura del proyecto

```text
techforge-ecommerce/
├── backend/
│   ├── backend/                  # Configuración de Django (settings, urls)
│   ├── store/
│   │   ├── models.py             # Usuario, productos, pedidos, promociones, cupones...
│   │   ├── views.py              # Catálogo, carrito, pagos con Stripe, Smart Builder
│   │   ├── ai_service.py         # Integración con Gemini (prompt, validación, presupuesto)
│   │   ├── pricing.py            # Cálculo de precios con promociones
│   │   ├── coupons.py            # Validación y cálculo de cupones
│   │   ├── saved_builds.py       # Armados guardados
│   │   ├── admin_api.py          # API del panel (dashboard, productos, pedidos, clientes)
│   │   ├── admin_coupons_api.py
│   │   ├── admin_promotions_api.py
│   │   ├── permissions.py        # Permiso de administrador de la tienda
│   │   ├── migrations/
│   │   └── management/commands/  # seed_products, seed_admins y archivos de catálogo
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── pages/                # Home, Catalog, Cart, Checkout, SmartBuilder...
│   │   │   └── admin/            # Dashboard, productos, pedidos, clientes, promos, cupones
│   │   ├── components/           # UI reutilizable
│   │   │   ├── admin/            # Componentes del panel
│   │   │   ├── home/             # Escenas 3D y secciones de la portada
│   │   │   └── ui/               # Componentes base (shadcn/ui)
│   │   ├── context/              # AuthProvider y CartProvider
│   │   ├── services/             # Cliente de la API (axios)
│   │   ├── lib/                  # Utilidades y hooks
│   │   ├── types.ts              # Tipos compartidos
│   │   └── App.tsx               # Rutas de la aplicación
│   ├── package.json
│   └── .env.example
│
├── docs/
│   └── screenshots/              # Capturas usadas en este README
├── .gitignore
└── README.md
```

---

## ✅ Estado del proyecto

| Módulo | Estado |
|--------|:------:|
| Catálogo, filtros y detalle de producto | ✅ Completo |
| Carrito con sincronización de precios y stock | ✅ Completo |
| Autenticación JWT y perfil de usuario | ✅ Completo |
| Pagos con Stripe | ✅ Completo |
| Promociones y cupones | ✅ Completo |
| Smart Builder con Gemini | ✅ Completo |
| Armados guardados | ✅ Completo |
| Panel de administración | ✅ Completo |

---

## 👥 Autores

<!-- Completa con los integrantes del proyecto -->

| Nombre | GitHub |
|--------|--------|
| David Quispe Turpo | [@usuario](https://github.com/david-ny-17) |
| Joaquin Aguilar Albarracin | [@usuario](https://github.com/Joxquin) |
| Mirly Carrillo Lopez | [@usuario](https://github.com/mirlycarrillo-hash) |
| Ruth Surco Alvarez | [@usuario](https://github.com/RuthSurco) |
| Alejandro Alvarez Sayaverde | [@usuario](https://github.com/ALEDEROSEE) |

---

<p align="center">
  Innovación, potencia y tecnología en un solo lugar · <b>TechForge</b>
</p>