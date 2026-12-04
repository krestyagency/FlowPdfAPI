# FlowPDF

Plateforme SaaS complète de génération de documents PDF à partir de modèles HTML/CSS, de données JSON et d'une API REST sécurisée.

## Architecture

- **Frontend** : React 19, Vite, Tailwind CSS v4, TypeScript (`src/client/`)
- **Backend** : Node.js 22, Express 4, Zod, Drizzle ORM (`src/server/`, `server.ts`)
- **Base de données** : PostgreSQL 16 (`migrations/0001_initial.sql`, `src/server/db/schema.ts`)
- **Moteur PDF** :
  - **Production / Docker** : `puppeteer-core` avec Chromium headless (polices Noto/Freefont, marges, en-têtes/pieds de page, JavaScript désactivé, interception réseau anti-SSRF).
  - **Développement sans Chromium** : repli automatique vers `pdfkit` pour générer des binaires PDF valides sans dépendance système.
- **Sécurité** : hashage `scrypt` + sel aléatoire, jetons JWT HS256 (`jose`), clés API hashées en SHA-256, protection SSRF, assainissement HTML/CSS, limitation de débit (`rate limiting`) et purge automatique des fichiers temporaires.

## Installation locale

```bash
npm install
cp .env.example .env
```

Renseignez ensuite `DATABASE_URL` et `JWT_SECRET` dans `.env`.

### Option rapide avec Docker Compose (développement local)

```bash
docker compose up --build
```

L'application est accessible sur `http://localhost:3000`.

## Configuration `.env`

| Variable | Description | Exemple |
| :--- | :--- | :--- |
| `NODE_ENV` | Environnement (`development` / `production`) | `production` |
| `AUTH_REQUIRED` | `false` pour accéder au tableau de bord sans connexion pendant les tests, `true` pour réactiver l'authentification | `false` (puis `true` en prod finale) |
| `PORT` | Port d'écoute interne (le serveur écoute sur `0.0.0.0`) | `3000` |
| `DATABASE_URL` | Chaîne de connexion PostgreSQL | `postgresql://user:pass@host:5432/flowpdf` |
| `JWT_SECRET` | Secret aléatoire (>= 32 caractères) pour signer les JWT | *(générer avec `openssl rand -hex 32`)* |
| `APP_URL` | URL publique de l'interface web | `https://pdf.mondomaine.fr` |
| `API_URL` | URL publique de l'API v1 | `https://pdf.mondomaine.fr/api/v1` |
| `CORS_ORIGIN` | Origines CORS autorisées | `https://pdf.mondomaine.fr` |
| `STORAGE_PATH` | Répertoire de stockage temporaire des PDF | `/app/storage/pdfs` |
| `PDF_TTL_HOURS` | Durée de vie des PDF temporaires avant suppression | `24` |
| `PDF_ENGINE` | `auto`, `puppeteer` ou `pdfkit` | `auto` |

## Migrations PostgreSQL

Les migrations SQL se trouvent dans `migrations/` et s'exécutent automatiquement au démarrage lorsque `DATABASE_URL` est défini, ou manuellement :

```bash
npm run db:migrate
```

## Lancement en développement

```bash
npm run dev
```

## Tests et vérifications

```bash
npm run lint
npm test
npm run build
```

## Déploiement sur Dokploy depuis GitHub

Le projet cible **Node.js 22 LTS** (ou version LTS ultérieure) via `package.json` (`engines`), `.nvmrc`, `nixpacks.toml` et `Dockerfile` (`node:22-bookworm-slim`).

1. Poussez ce dépôt sur GitHub (vérifiez que `.env` n'est pas suivi).
2. Dans **Dokploy**, créez une base de données **PostgreSQL** dans votre projet et notez sa `DATABASE_URL` interne.
3. Créez une application (**Application -> GitHub**). Les deux modes de build fonctionnent :
   - **Dockerfile** *(recommandé)* : installe Node 22 Debian (`bookworm-slim`), Chromium Debian (`/usr/bin/chromium`, sans Snap) et les polices système.
   - **Nixpacks** : utilise `nixpacks.toml` (`nodejs_22` + `chromium`), `.nvmrc` et `engines.node >= 22`.
4. Configurez les variables d'environnement dans Dokploy :
   - `NODE_ENV=production`
   - `PORT=3000`
   - `DATABASE_URL=<URL interne PostgreSQL fournie par Dokploy>`
   - `JWT_SECRET=<chaîne aléatoire sécurisée >= 32 caractères>`
   - `APP_URL=https://votre-domaine.fr`
   - `API_URL=https://votre-domaine.fr/api/v1`
   - `CORS_ORIGIN=https://votre-domaine.fr`
   - `STORAGE_PATH=/app/storage/pdfs`
   - `PDF_ENGINE=auto`
5. Dans l'onglet **Domains**, associez votre domaine avec Traefik sur le **Container Port `3000`** (ne publiez pas de port hôte en conflit avec Traefik).
6. Ajoutez optionnellement un volume persistant monté sur `/app/storage` si vous souhaitez conserver les PDF temporaires entre redéploiements.
7. Déployez et vérifiez les sondes :
   - `GET https://votre-domaine.fr/health`
   - `GET https://votre-domaine.fr/health/db`

## Exemple d'appel à l'API (cURL & n8n)

Authentification par en-tête `Authorization: Bearer fpdf_live_VOTRE_TOKEN`. Seul le champ `html` est obligatoire.

### HTML TO PDF

```bash
curl -X POST "https://votre-domaine.fr/api/v1/pdfs/generate" -H "Authorization: Bearer VOTRE_TOKEN" -H "Content-Type: application/json" -d '{"html":"<h1>Test HTML TO PDF</h1>","title":"Document PDF","pageFormat":"A4","output":"binary"}'
```

### URL TO PDF

```bash
curl -X POST "https://votre-domaine.fr/api/v1/pdfs/generate" -H "Authorization: Bearer VOTRE_TOKEN" -H "Content-Type: application/json" -d '{"url":"https://example.com","title":"Document PDF","pageFormat":"A4","output":"binary"}'
```

### Configuration dans n8n (nœud HTTP Request)

- **Method** : `POST`
- **URL** : `https://votre-domaine.fr/api/v1/pdfs/generate`
- **Headers** :
  - `Authorization` : `Bearer fpdf_live_VOTRE_TOKEN`
  - `Content-Type` : `application/json`
- **Body (JSON — mode Expression)** *(après avoir importé le cURL `HTML TO PDF`)* :
  ```js
  {{ JSON.stringify({ html: $json.html, title: "Document PDF", pageFormat: "A4", output: "binary" }) }}
  ```
- Pour récupérer directement le fichier PDF dans n8n (`binary.data`), activez **Options → Response → Response Format: File** et **Put Output in Field: `data`**.

