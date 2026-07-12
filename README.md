# DharmaAI

DharmaAI is an AI-powered spiritual guidance platform designed to bring ancient Hindu scriptural wisdom to seekers. The platform serves personalized guidance rooted in scriptures like the **Bhagavad Gita**, **Upanishads**, and **Vedas**, combined with high-quality AI-synthesized voice generation mixed with meditative background music.

---

## 🏗️ Architecture Overview

The DharmaAI ecosystem consists of:
1. **Frontend**: A React Native (Expo) mobile application.
2. **Backends**:
   - **FastAPI Backend (`server/`)**: Asynchronous microservice optimized for AWS Lambda, using NumPy/native wave operations for lightweight audio mixing.
   - **Flask Backend (`main_server.py`)**: Monolithic/legacy server utilizing `pydub` (requires `ffmpeg`) and Google Gemini.
3. **Database & Storage**:
   - **Supabase**: Handles authentication, user profiles, message logs, and audio storage.
   - **MongoDB Atlas**: Serves as a vector repository for scraped Sanskrit scriptures and verse embeddings.
4. **Scraping Pipeline (`database/`)**: Selenium & BeautifulSoup scraping scripts to fetch Sanskrit texts and generate embeddings.

```mermaid
graph TD
    App[Expo Mobile App] -->|POST /guidance| Backend[FastAPI / Flask Backend]
    App -->|Auth & Polling| Supabase[(Supabase DB & Storage)]
    Backend -->|Generate Content| Gemini[Google Gemini API]
    Backend -->|Text to Speech| Smallest[Smallest AI Waves API]
    Backend -->|Mix Audio| Audio[Audio Processing Engine]
    Backend -->|Upload WAV/MP3 & Update Status| Supabase
    Scraper[Selenium/BS4 Scraper] -->|Read Text| Website[Sanskrit Documents Website]
    Scraper -->|Multilingual Embeddings| ST[Sentence Transformers]
    Scraper -->|Store Verses| Mongo[(MongoDB Atlas)]
```

---

## 📱 Mobile Application (`app/`)

The frontend is a cross-platform mobile application built using **Expo 53** and **React Native 0.79**.

### User Journey & Onboarding Flow
- **Language Selection**: Users select their preferred language (English, Hindi, Tamil, Telugu, Malayalam). The setting is saved locally in `AsyncStorage` and determines font styling (e.g., using `NotoSerifDevanagari` for Hindi).
- **Authentication**: Managed via Supabase Auth (`AuthScreen.tsx`), persisting sessions locally.
- **Profile Customization**: Collects the user's name (`WelcomeNameScreen.tsx`) and updates the `user_profiles` table.
- **Onboarding Questionnaire**:
  - `DeityPreferenceScreen`: Captures personal deity preferences.
  - `SpiritualBackgroundScreen`: Records the seeker's familiarity with spiritual concepts.
  - `SpiritualGoalsScreen`: Determines what the seeker wants to achieve.
  - `ScriptureInterestScreen`: Checks interest levels in specific texts.
  - `LifeContextScreen`: Gathers information about current life concerns or obstacles.
- **Experience Visualizer (`VoiceMusicSampleScreen.tsx`)**: Plays a sample of voice guidance overlaid with background music (`output_mixed.mp3`) accompanied by an SVG-animated audio visualizer.
- **Subscription Selection**: Offers subscription options on the `SubscriptionScreen.tsx`.

### Conversational Interface (`HomeScreen.tsx`)
- Displays chat exchanges between the user and the Spiritual Guru.
- Sends user queries asynchronously to the backend service.
- Implements **polling logic**:
  - Inserts a message row in the Supabase `messages` table under a status of `pending`.
  - Sends a payload to the backend server with `user_id`, `query`, `language`, and `conversation_id`.
  - Polls the Supabase `messages` table every 2 seconds for a status change.
  - Once the status transitions to `complete`, it retrieves the signed URL for the mixed audio and plays it automatically using `expo-av`, updating the UI with the final guidance.
- Features a slide-out sidebar to navigate past conversations or initialize a new chat session.

---

## ⚙️ Backend Services

DharmaAI includes two distinct python backends, both adaptable for AWS Lambda deployment.

### 1. FastAPI "Server" Server (`server/`)
A performant and modern asynchronous backend configured for containerized deployment.
- **Technologies**: FastAPI, Uvicorn, HTTPX, Mangum (ASGI adapter for AWS Lambda), NumPy, Supabase-py.
- **Guidance Generation**: Calls the Google Gemini API (`gemini-1.5-flash`) asynchronously. It fetches the last 5 messages from the database to retain conversational context.
- **Voice Synthesis**: Connects to the **Smallest AI Waves** API using the `chirag` voice and `lightning-large` model.
- **In-Memory Audio Processing**:
  - Avoids dependencies on external system libraries like `ffmpeg` or `pydub`.
  - Uses the native Python `wave` module and `numpy` to manipulate raw audio bytes.
  - Performs mono-conversion, resamples the background audio (`background_music.wav`) to match the synthesized speech sample rate, and overlays the waves mathematically: `0.8 * voice + 0.5 * attenuated_music`.
- **Supabase Integration**: Stores mixed audio files in the `voice-guidance` bucket as `.wav` files at path `{user_id}/{conversation_id}/{message_id}.wav` and updates the `messages` table with a `complete` status.

### 2. Flask Server (`main_server.py`)
A traditional WSGI application.
- **Technologies**: Flask, CORS, requests, `awsgi` (WSGI adapter for AWS Lambda), `pydub` library.
- **Guidance Generation**: Communicates with the Google Gemini API (`gemini-2.0-flash`).
- **Voice Synthesis**: Generates speech bytes via the Smallest AI Waves client.
- **Audio Processing**: Relies on `pydub` (which requires local binary installation of `ffmpeg` and `ffprobe`) to overlay the generated voice with `background_music.mp3` and export the result as an MP3 file.
- **Supabase Integration**: Uploads MP3 outputs to the `voice-guidance` bucket at `{user_id}/{conversation_id}.mp3` and tracks logs in the `user_conversations` table.

---

## 🗄️ Database & Scrapers (`database/`)

The scraping pipeline populates a vector database with scriptural verses to feed future search capabilities.

### Scraping Tools (`database/scripts/`)
- **`super_scraper.py` & `supa_scraper.py`**:
  - Headless Selenium (Firefox) and BeautifulSoup scrape Sanskrit documents from `sanskritdocuments.org`.
  - Extracts both the original Sanskrit script and the Romanized transliteration (toggled using the site's Aksharamukha text selection).
  - Splits documents into indexed verse chunks.
  - Uses `SentenceTransformer` (`distiluse-base-multilingual-cased-v2` or `all-MiniLM-L6-v2`) to produce high-dimensional multilingual embeddings.
  - Inserts verses, metadata (scripture name, verse number, chunk ID), and embeddings into a MongoDB Atlas cluster.
- **`main_scraper.py`**: Saves the scraped documents to a local file (`output.txt`) for testing.
- **`try.py`**: A minimal, command-line scraper to parse specific URLs and print out verse text.

---

## 🔑 Environment Variables Reference

Each microservice requires a `.env` file containing configuration keys:

### Frontend Mobile App (`app/.env`)
```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
EXPO_PUBLIC_FLASK_URL=your_backend_server_url
```

### FastAPI Server Backend (`server/.env`)
```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GOOGLE_GENAI_API_KEY=your_gemini_api_key
SMALLEST_API_KEY=your_smallest_ai_waves_api_key
```

### Flask Backend Server (`.env` in root)
```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GOOGLE_GENAI_API_KEY=your_gemini_api_key
SMALLEST_API_KEY=your_smallest_ai_waves_api_key
OPENROUTER_API_KEY=your_openrouter_key
```
