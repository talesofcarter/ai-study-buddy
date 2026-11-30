# 📚 AI Study Buddy - PLP

An **AI-powered study assistant** that helps students learn smarter by generating explanations, summaries, and interactive responses using **Hugging Face's LLM API**.

🌐 **Live Demo**: [study-assistant-ai.vercel.app](https://study-assistant-ai.vercel.app)

## 👥 Contributors

- **Frontend**: [Itsshisia](https://github.com/Itsshisia)
- **Backend**: [talesofcarter](https://github.com/talesofcarter)

## 🚀 Features

- 🤖 **AI-Powered Q\&A** – Get instant answers and explanations.
- 📑 **Summarization** – Summarize long texts into key points.
- 🎯 **Study Guidance** – Personalized recommendations for learners.
- 🔒 **Secure Backend** – Flask backend with authentication & validation.
- 🛢️ **Database Support** – Store user sessions and data in **MySQL**.
- ⚡ **Scalable Deployment** – Served with **Gunicorn** for production.

## 🛠️ Tech Stack

### Backend

- [Flask](https://flask.palletsprojects.com/) – Python micro-framework
- [Gunicorn](https://gunicorn.org/) – WSGI HTTP server for production

### Database

- [MySQL](https://www.mysql.com/) – Relational database management system

### External APIs

- [Hugging Face LLM API](https://huggingface.co/docs/api-inference/index) – AI/LLM integration

## 📂 Project Structure

```
study-buddy/
├── apps/
│   ├── api/                 # FastAPI backend
│   └── web/                 # React + Vite frontend
├── package.json             # optional: one command to run both (see step 7)
└── .gitignore
```

```
apps/web/
├── .env.example             # new: VITE_API_BASE_URL (copy to .env.local)
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── main.tsx
    ├── App.tsx                          # changed: SessionProvider, async sign-in
    ├── index.css
    │
    ├── components/
    │   ├── archive/
    │   │   ├── ArchiveStatusNotice.tsx  # new: loading / error state for the archive
    │   │   ├── CardCount.tsx
    │   │   ├── CardRow.tsx
    │   │   ├── MasteryBar.tsx
    │   │   ├── RatingControl.tsx
    │   │   ├── SetCard.tsx
    │   │   └── SetTitle.tsx
    │   ├── brand/
    │   │   └── BrandMark.tsx
    │   ├── flashcards/
    │   │   ├── FlashcardStage.tsx
    │   │   ├── FlashcardView.tsx
    │   │   └── FlipButton.tsx
    │   ├── focus/
    │   │   ├── FocusMode.tsx
    │   │   └── FocusSummary.tsx
    │   ├── generator/
    │   │   ├── BackendStatusBadge.tsx
    │   │   ├── GenerationProgress.tsx
    │   │   ├── GenerationResult.tsx
    │   │   ├── GeneratorForm.tsx        # new: the inline form (replaces GeneratorDrawer)
    │   │   ├── SubjectPicker.tsx
    │   │   └── UsageNotice.tsx          # new: "2 left" dots + 24h lockout notice
    │   ├── layout/
    │   │   ├── SiteHeader.tsx
    │   │   ├── SiteMenu.tsx
    │   │   └── SyncWarning.tsx          # new: replaces StorageWarning
    │   ├── onboarding/
    │   │   └── OnboardingScreen.tsx     # changed: calls the backend login
    │   ├── screens/
    │   │   ├── ArchiveScreen.tsx        # changed: loading/error states
    │   │   ├── GeneratorScreen.tsx      # changed: inline form + lockout view
    │   │   ├── HomeScreen.tsx
    │   │   ├── PlaceholderScreen.tsx
    │   │   └── SetScreen.tsx            # changed: loading/error states
    │   └── ui/
    │       ├── Button.tsx
    │       ├── ConfirmDialog.tsx
    │       ├── EmptyState.tsx
    │       ├── ErrorNotice.tsx          # new: shared error box
    │       ├── FilterChips.tsx
    │       ├── Highlight.tsx
    │       ├── ProgressTrack.tsx
    │       ├── SearchField.tsx
    │       ├── SelectField.tsx
    │       ├── TextArea.tsx
    │       ├── TextField.tsx
    │       └── ThemeSwitch.tsx
    │
    ├── context/
    │   ├── ArchiveContext.ts            # changed: adds status, reload, addGenerated
    │   ├── ArchiveProvider.tsx          # changed: talks to the backend
    │   ├── SessionContext.ts            # new
    │   └── SessionProvider.tsx          # new: holds the sign-in token
    │
    ├── data/
    │   ├── difficulty.ts
    │   ├── navigation.ts
    │   ├── starterDeck.ts
    │   └── subjects.ts
    │
    ├── hooks/
    │   ├── useArchive.ts
    │   ├── useFocusSession.ts
    │   ├── useGenerator.ts              # changed: auth, usage, generate-and-save
    │   ├── useRetained.ts
    │   ├── useSession.ts                # new (replaces useUser.ts)
    │   ├── useStoredState.ts
    │   └── useTheme.ts
    │
    ├── lib/
    │   ├── api.ts                       # changed: auth header + all endpoints
    │   ├── archive.ts                   # changed: pure reducers + parsers only
    │   ├── archiveQuery.ts
    │   ├── cn.ts
    │   ├── dom.ts
    │   ├── format.ts                    # changed: countdown helpers
    │   ├── guards.ts
    │   ├── motion.ts
    │   ├── schemas.ts                   # changed: session schema replaces user schema
    │   ├── storage.ts
    │   └── validation.ts
    │
    └── types/
        └── index.ts                     # changed: Usage, Session, ProfileInput
```

```
apps/api/
├── app/
│   ├── __init__.py
│   ├── main.py              # app creation, CORS, error handlers, router wiring, /api/health
│   ├── deps.py              # current_user: reads the Bearer token, loads the caller
│   ├── models.py            # SQLAlchemy tables: User, StudySet, Flashcard
│   ├── schemas.py           # Pydantic request/response models (camelCase JSON)
│   ├── core/
│   │   ├── config.py        # settings loaded from .env
│   │   ├── security.py      # create/decode JWT
│   │   └── limiter.py       # per-IP rate limiter
│   ├── db/
│   │   ├── base.py          # declarative Base
│   │   ├── session.py       # async engine + session dependency (Neon-ready)
│   │   └── url.py           # converts Neon's URL into an asyncpg URL
│   ├── routers/
│   │   ├── auth.py          # POST /auth/login, GET /auth/me
│   │   ├── generate.py      # GET /usage, POST /generate
│   │   └── archive.py       # GET /archive, PATCH/DELETE /sets/{id}, /cards/{id}
│   └── services/
│       ├── llm.py           # notes → flashcard drafts (swap your provider here)
│       └── quota.py         # 3 uses, then a 24h lockout
├── alembic/
│   ├── env.py               # async migration runner (uses the direct Neon URL)
│   ├── script.py.mako
│   └── versions/
│       └── 0001_initial.py  # creates the three tables
├── alembic.ini
├── requirements.txt
├── .env.example             # copy to .env (never commit .env)
└── README.md
```

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Itsshisia/study-assistant-ai.git
cd study-assistant-ai
```

### 2. Create a Virtual Environment & Install Dependencies

```bash
python3 -m venv venv
source venv/bin/activate   # On Linux/Mac
venv\Scripts\activate      # On Windows

pip install -r requirements.txt
```

### 3. Set Up Environment Variables

Create a `.env` file in the root directory:

```ini
FLASK_ENV=development
DATABASE_URL=mysql://username:password@localhost:3306/study_assistant
HUGGINGFACE_API_KEY=your_huggingface_api_key
SECRET_KEY=your_secret_key
```

### 4. Run the Backend

```bash
flask run
```

Or with **Gunicorn** (for production):

```bash
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

## 🌐 Deployment

- **Frontend** is hosted on **Vercel** → [study-assistant-ai.vercel.app](https://study-assistant-ai.vercel.app)
- **Backend** runs on Flask + Gunicorn (can be deployed on Render, Railway, or any VPS).
- **Database**: MySQL (cloud-hosted or local).

## 🔒 Security Features

- ✅ Input validation & sanitization
- ✅ Environment variables for API keys & DB credentials
- ✅ Secure authentication (JWT/session management)
- ✅ Protected routes for sensitive data

## 🤝 Contributing

Contributions are welcome! To contribute:

1. Fork the repo
2. Create a new branch (`feature/your-feature`)
3. Commit your changes
4. Submit a pull request

## 📜 License

This project is licensed under the **MIT License**.
