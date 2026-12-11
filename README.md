# ConnectUS
Projet Open Innov de l'EPSI

Il s'agit d'un projet NestJS initialisé avec `nest new backend`

# Dévelopement

## Initialiser le projet
```bash
npm i 
```
## Démarrer l'application

Pour lancer le projet, executez :
```bash
npm start
```

## Variables d'environnement d'authentification

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `FRONT_ORIGIN` | `http://localhost:3000` | Origine du front : seule autorisée pour CORS/WebSocket, et seule acceptée (si `Origin` est présent) sur les requêtes `POST`/`PATCH`/`PUT`/`DELETE`. |
| `COOKIE_SECURE` | `false` | Attribut `Secure` du cookie de session (`true` en production, HTTPS). |
| `COOKIE_DOMAIN` | *(vide)* | Attribut `Domain` du cookie. Vide en développement ; en production `<domaine>` pour que le cookie posé via `app.` soit envoyé à `api.` (donc au handshake WebSocket). |
| `TRUST_PROXY` | `false` | Réglage `trust proxy` d'Express (`true`, un nombre de sauts, ou une liste) : nécessaire derrière un répartiteur pour que la limitation par IP voie l'IP réelle. |
| `SESSION_IDLE_MINUTES` | `120` | Inactivité maximale avant expiration (prolongée uniquement par `POST /auth/keepalive`). |
| `SESSION_ABSOLUTE_HOURS` | `24` | Plafond absolu de la session après la connexion. |

# Résumé des endpoints

> **Authentification.** L'appelant est identifié par une **session côté
> serveur** portée par le cookie `connectus_sid` (`httpOnly`, `SameSite=Lax`,
> `Path=/`, 24 h). Toute route exige une session valide, sauf `POST /auth/register`,
> `POST /auth/login`, `POST /auth/logout`, `GET /terms*` et `GET /` ; sans session
> valide : `401`. Le header `x-requesting-user-id` n'existe plus et est ignoré.
> Les paramètres `:id` / `:conversationId` sont des entiers.

## REST

### Application
| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/` | Message de santé (« Hello World »). |

### Utilisateurs (`/users`)
| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/users/search?firstName=&lastName=` | Recherche d'utilisateurs par prénom / nom. |
| `GET` | `/users/:id/card` | Carte (profil résumé) d'un utilisateur. |
| `GET` | `/users/:id` | Détail d'un utilisateur. |
| `POST` | `/users` | Création d'un utilisateur par un administrateur (session). Corps : `CreateUserDto`. Renvoie `{ id }`. |
| `DELETE` | `/users/:id` | Suppression d'un utilisateur par un administrateur (session). Supprime aussi ses sessions. |

`CreateUserDto` : `firstName`, `lastName`, `email`, `password` (en clair, haché
côté serveur avec argon2id), `statusInSchool`, `isAdmin`, et optionnels
`phoneNumber`, `photoUrl`, `rgpdPreferences`, `currentCourse`, `studentClass`
(requis si `statusInSchool = STUDENT`, interdit sinon). Un compte créé par un
administrateur n'a aucune acceptation de CGU (« en attente »).

### Authentification et session (`/auth`)
| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/auth/login` | Corps `{ email, password }`. `200 { id, firstName, lastName }` + cookie de session ; `401 « Identifiants invalides »` (même réponse pour un email inconnu) ; `400` corps invalide ; `429` + `Retry-After` au-delà de 5 échecs/minute par email ou par IP. |
| `POST` | `/auth/logout` | Supprime la session et efface le cookie. `204`, même sans session valide. |
| `POST` | `/auth/keepalive` | **Seule** route qui prolonge la session (+2 h depuis l'appel, sans dépasser 24 h après la connexion). `204` ; `401` sans session valide. |
| `GET` | `/auth/me` | Utilisateur courant `{ id, firstName, lastName, isAdmin }`. |

Une session expire après **2 h sans `keepalive`** et au plus tard **24 h** après
la connexion. Plusieurs sessions simultanées par compte sont autorisées. Le jeton
du cookie (256 bits) n'est jamais stocké en clair : seule son empreinte SHA-256
l'est (table `sessions`). Les requêtes `POST`/`PATCH`/`PUT`/`DELETE` dont
l'en-tête `Origin` est présent et différent de `FRONT_ORIGIN` reçoivent `403`
(protection CSRF ; les appels serveur à serveur n'ont pas d'`Origin`).

### Inscription (`/auth`)
| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/auth/register` | Inscription publique, sans authentification. Corps : `RegisterUserDto` (comme `CreateUserDto`, sans `isAdmin`, avec `acceptedTermsVersion` obligatoire = version courante des CGU). Renvoie `201 { id }`, `400` si la version n'est pas la courante, `409` si l'e-mail existe déjà. |

### Conditions d'utilisation (`/terms`)
| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/terms` | Version courante : `{ version, content }` (markdown). |
| `GET` | `/terms/versions` | `{ versions: ["v1", …], current }`. |
| `GET` | `/terms/:version` | Une version publiée (`404` si inconnue). |
| `POST` | `/terms/accept` | **Session requise.** Corps `{ version }` (format `v<entier>`) : le compte connecté accepte la version courante. `204` (idempotent), `400` si ce n'est pas la version courante ou si le format est invalide, `401` sans session. |
| `GET` | `/users/:id/terms-status` | **Session requise**, le compte lui-même ou un administrateur (`403` sinon, `404` si inconnu). `{ lastAcceptedVersion, currentVersion, upToDate }` ; `lastAcceptedVersion` suit l'ordre numérique (`v10` > `v9`), `null` sans acceptation. |

Les CGU sont des fichiers markdown **immuables** dans
`src/features/terms/content/vN.md` ; toute modification crée une nouvelle
version (voir le `README.md` de ce dossier).

### Conversations & messages (`/conversations`)
| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/conversations` | Crée (ou récupère) une conversation. Corps : `{ targetUserId }`. Renvoie `201` si créée, `200` sinon. |
| `GET` | `/conversations` | Liste les conversations de l'utilisateur appelant. |
| `GET` | `/conversations/:id/messages?limit=&before=` | Messages d'une conversation (pagination par `limit` / `before`). |
| `POST` | `/conversations/:id/messages` | Envoie un message. Corps : `{ content, responseToMessageId? }`. |

### Appels (`/conversations/:conversationId/calls`)
| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/conversations/:conversationId/calls?limit=&before=` | Historique des appels d'une conversation. |
| `GET` | `/conversations/:conversationId/calls/active` | Appel actif courant de la conversation. |

## WebSocket (Socket.IO)

Les namespaces `/chat` et `/call` authentifient la connexion par le **cookie de
session du handshake** (le client doit utiliser `withCredentials: true`) ;
`handshake.auth.userId` / `query.userId` sont **ignorés**. Une connexion sans
session valide, ou d'une origine différente de `FRONT_ORIGIN`, est refusée. La
session est revérifiée à **chaque événement** émis par le client : si elle est
expirée ou supprimée, le serveur émet `auth:expired`, déconnecte le socket et
n'exécute pas l'événement. Un socket qui ne fait qu'écouter n'est vérifié qu'à
son prochain événement émis.

### Namespace `/chat`
| Sens | Event | Payload |
| --- | --- | --- |
| → serveur | `send` | `{ conversationId, content, responseToMessageId? }` |
| ← client | `message:new` | Message diffusé à chaque participant |

### Namespace `/call`
| Sens | Event | Payload |
| --- | --- | --- |
| → serveur | `call:initiate` | `{ conversationId, type }` (`video` / `audio`) |
| → serveur | `call:accept` / `call:decline` / `call:hangup` / `call:join` | `{ callId }` |
| → serveur | `signal:offer` / `signal:answer` | `{ callId, sdp }` |
| → serveur | `signal:ice` | `{ callId, candidate }` |
| ← client | `call:incoming` | `{ callId, callerId, callerName, type, conversationId }` |
| ← client | `call:accepted` / `call:declined` / `call:joined` / `call:missed` | `{ callId, ... }` |
| ← client | `call:ended` | `{ callId, reason }` |
| ← client | `signal:offer` / `signal:answer` / `signal:ice` | Relais du pair |

> Minuteries : 30 s de sonnerie (→ `MISSED`), puis 5 min de fenêtre de reprise
> (→ `ENDED`).

### Comptes insérés
Les comptes du seed (`V5`, mot de passe `password`, haché en argon2id par `V15`)
peuvent se connecter ; Alice (`alice.martin@connectus.fr`) est administratrice.
**Ces migrations ne doivent pas s'exécuter sur une base de production.**

story telling

personnas (cahier des charges)
nom prenom ages (metier( etudiant))
besion et contraintes
outils utilisé aujourd'hui
comment on utiliserait l'application

oral de 10min (demonstration comprise)
7 d'oral + 3 de démo
problématique => commentcer l'oral avec une problématique (storie telling + personna)
solution => reponse problématique (3-4min)
bisness plan 1min-1min30
démo de l'appli

oral en juin

# Initialisation des hooks Git
Pour initialiser les hooks, exécutez la commande suivante :
```bash
git config core.hooksPath "git-hooks"
```
