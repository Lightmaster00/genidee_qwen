# ⚡ GeniDée — Plateforme de maturation & standardisation de projets (MVP)

> **Passez d'une idée floue à un dossier de projet complet, arbitré et standardisé — prêt à être partagé à un humain ou injecté directement dans une IA.**

MVP du [cahier des charges](#) : un moteur de maturation qui transforme une idée brute en dossier structuré (schéma typé 3 couches), le challenge avec un sparring-partner IA, détecte les incohérences, génère les spécifications et exporte en Markdown IA-Ready / JSON / PDF.

---

## Démarrage

```bash
npm install
npm run seed     # compte + projets de démo (optionnel mais recommandé)
npm start        # → http://localhost:4000
```

### Comptes de démo

| Rôle | E-mail | Mot de passe | Plan |
|---|---|---|---|
| Porteur de projet | `demo@genidee.app` | `demo1234` | Business |
| Prestataire (agence) | `studio@genidee.app` | `studio1234` | Business |

Lien de partage démo : `http://localhost:4000/share/demo_share_saas`

### IA (optionnel)

Le MVP fonctionne **sans aucune clé API** : un moteur de règles + templates assure la détection de domaine, les challenges, les brouillons et la génération de specs. Pour activer l'IA réelle (n'importe quelle API compatible OpenAI : OpenAI, Groq, Ollama, LM Studio…) :

```bash
cp .env.example .env   # renseigner OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL
```

---

## Ce que le MVP couvre (vs cahier des charges)

| CDR | Implémentation MVP |
|---|---|
| **3.1 Noyau universel** | 15 champs typés en 5 piliers (Intention, Contraintes, Architecture, Risques, Réussite), communs à tous les domaines — `server/schema.js` |
| **3.2 Modules métiers** | 3 modules complets : 💻 Logiciel/SaaS (5 champs), 🎮 Jeu vidéo (6), 🔧 DIY/Objet (5) |
| **3.3 Provenance & maturité** | Chaque champ/bloc porte `VALIDÉ HUMAIN` / `COMPLÉTÉ IA` / `À ARBITRER` (recalculé à chaque sauvegarde) + verrouillage |
| **4.1 Initialisation fluide** | Saisie libre → détection automatique du domaine (mots-clés FR/EN) → arbre initialisé |
| **4.2 Maturation guidée** | 1-3 questions à la fois, jauges par pilier, sparring IA (button 🤖), 8 règles d'incohérence temps réel (ex : *multi temps réel + budget < 10 k€*) |
| **4.3 Complétion specs** | Génération de 3 blocs par domaine (user stories / modèle de données / découpage tech, GDD, BOM…) — template ou LLM — éditables + verrouillables, régénération en préservant les verrous |
| **4.4 Partage & exports** | Lien de partage (public / mot de passe / privé par e-mails, expiration), vue receveur commentables + validation de sections, exports **Markdown IA-Ready**, **JSON typé** (`genidee/1.0`), **PDF** |
| **4.5 Espace prestataire** | Liens d'accueil personnalisés (« Cadrez votre projet pour Studio Lumière »), questions obligatoires supplémentaires, tableau de bord des dossiers reçus avec score de maturité — plans Pro/Business |
| **7. Modèle éco** | Plan **Free** (3 projets, branding) / Pro / Business (gate par API `402`), Enterprise = V2 |
| **8. KPI** | Mesurables dès maintenant dans le JSON : taux de complétion (maturité), partage, boucle virale (CTA sur la page de partage), réception B2B |

## V2 (hors MVP, prêtes à brancher)

Modules Film/Musique/Événementiel · versioning & diff · connecteurs Linear/Jira/Notion/GitHub · templates sectoriels · SSO · base de données relationnelle (le stockage est isolé dans `server/storage.js` — bascule SQLite/Postgres en un fichier).

---

## Architecture

```
server/
  schema.js    ← LE standard : 3 couches (noyau universel / modules / provenance) — source unique de vérité
  engine.js    ← détection de domaine, maturité, questions, règles d'incohérence, marquage
  specs.js     ← génération de spécifications (templates + LLM)
  ai.js        ← orchestration IA : agent questionnement ≠ agent rédaction, structured outputs
  exports.js   ← rendus Markdown / JSON / PDF du même arbre de données
  storage.js   ← persistance JSON (bascule facile vers SQLite)
  auth.js      ← sessions cookies, plans
  index.js     ← API Express + vues publiques
  seed.js      ← démo
public/
  app.js       ← SPA : dashboard, éditeur de projet, espaces clients
  share.js     ← Vue Humaine (partage) : lecture + commentaires + validation
  go.html…     ← page publique d'accueil prestataire (rendue par la SPA)
```

**Principe directeur** : le cahier des charges est un **arbre de données typé** ; les vues Humaine, PDF, Markdown et JSON sont des **rendus** de ce même schéma. Aucune donnée n'est dupliquée entre les vues.

## API (extraits)

```
POST /api/projects                      créer (idée libre → détection domaine)
GET  /api/projects/:id                  détail + maturité + alertes + 3 prochaines questions
PUT  /api/projects/:id/fields           répondre au questionnement
POST /api/projects/:id/challenge        sparring IA (règles si pas de clé)
POST /api/projects/:id/fields/:fid/draft  brouillon IA pour un champ
POST /api/projects/:id/specs/generate   génération des specs
POST /api/projects/:id/share            lien public/password/privé + expiration
GET  /api/projects/:id/export?format=md|json|pdf
POST /api/intakes  ·  GET /api/intakes/:id    espace prestataire
GET  /api/shares/:token  (+ /comments, /sections)   vue receveur
```

## Limites connues du MVP (volontaires)

- Stockage JSON fichier : OK pour 1 instance / démo ; pas de multi-process.
- Auth SHA-256 salé + session cookie : pour la V2, bcrypt/argon2 + refresh tokens.
- Détection de domaine heuristique : à renforcer avec le LLM en V2 (l'accroc est déjà prêt dans `ai.js`).
- Pas de streaming des générations (les temps de génération sont < 5 s en local ; ajouter le SSE en V2 si LLM cloud).
- Un seul lien de partage par projet (suffisant MVP ; V2 : multi-liens).
