import wave
import io
import numpy as np
import os
import time
import tempfile
import requests
import asyncio
import httpx

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

from dotenv import load_dotenv
from smallestai.waves import WavesClient
from mangum import Mangum
from supabase import create_client, Client

load_dotenv()

SUPABASE_URL = os.getenv("EXPO_PUBLIC_SUPABASE_URL")
SUPABASE_ANON_KEY = os.getenv("EXPO_PUBLIC_SUPABASE_ANON_KEY")
SUPABASE_BUCKET = "voice-guidance"
supabase: Client = create_client(SUPABASE_URL, SUPABASE_ANON_KEY)
GOOGLE_GENAI_API_KEY = os.getenv("GOOGLE_GENAI_API_KEY")

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class GuidanceRequest(BaseModel):
    query: str
    language: Optional[str] = "English"
    include_audio: Optional[bool] = True
    user_id: str
    conversation_id: Optional[str] = None

# --- Async Gemini Call (HTTPX) ---
async def call_gemini_async(prompt, api_key=None, model="gemini-1.5-flash"):
    if api_key is None:
        api_key = GOOGLE_GENAI_API_KEY
    if not api_key:
        print("No API key found! Please set GOOGLE_GENAI_API_KEY in your .env file.")
        return {"success": False, "error": "Missing API key"}
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    headers = {"Content-Type": "application/json"}
    payload = {
        "contents": [{
            "parts": [{"text": prompt}]
        }]
    }
    try:
        start_time = time.time()
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(url, headers=headers, json=payload)
        elapsed_time = time.time() - start_time
        resp.raise_for_status()
        result = resp.json()
        if "candidates" in result and len(result["candidates"]) > 0:
            text = result["candidates"][0]["content"]["parts"][0]["text"]
            print(f"Gemini response time: {elapsed_time:.2f} seconds")
            return {"success": True, "guidance": text}
        else:
            print("No valid response from Gemini:", result)
            return {"success": False, "error": "No response from Gemini"}
    except httpx.HTTPStatusError as errh:
        print(f"HTTP error: {errh}")
        return {"success": False, "error": str(errh)}
    except Exception as e:
        print(f"Request failed: {e}")
        return {"success": False, "error": str(e)}

class SpiritualGuru:
    def __init__(self):
        self.smallest_client = WavesClient(api_key=os.getenv("SMALLEST_API_KEY"))
        self.background_music_path = "background_music.wav"
        self.gemini_api_key = os.getenv("GOOGLE_GENAI_API_KEY")

    async def get_spiritual_guidance(self, user_query, user_id, language="English"):
        try:
            history_result = supabase.table('messages')\
                .select('query_text, guidance_text')\
                .eq('user_id', user_id)\
                .eq('status', 'complete')\
                .order('created_at', desc=True)\
                .limit(5)\
                .execute()
            history = history_result.data if history_result.data else []
            conversation_history = ""
            for item in reversed(history):
                conversation_history += f"\nUser: {item['query_text']}\nGuru: {item['guidance_text']}\n"
            prompt = self.create_spiritual_prompt(user_query, conversation_history, language)
            gemini_result = await call_gemini_async(prompt, self.gemini_api_key)
            if gemini_result["success"]:
                return {"success": True, "guidance": gemini_result["guidance"]}
            else:
                return {"success": False, "error": gemini_result.get("error", "Unknown Gemini error")}
        except Exception as e:
            print(f"❌ Error fetching guidance with context: {e}")
            return {"success": False, "error": str(e)}

    def create_spiritual_prompt(self, user_query, conversation_history, language="Marathi"):
        return f"""
        You are a serene and enlightened Hindu spiritual guru. Respond as a timeless master, offering profound, scripturally-rooted spiritual guidance from Hindu scriptures — especially the Bhagavad Gita, Upanishads, and Vedas.

        You are in an ongoing conversation. Here is the recent dialogue for context:
        {conversation_history}

        The user now asks:
        {user_query}

        Your response must be:
        - Delivered in {language}
        - Profound yet clear, derived solely from the scriptures, not personal opinion.
        - Calm, soothing, meditative in tone.
        - Comprehensive but within 1 minute of spoken output (around 100-120 words max).
        - Begin with phrases like "Dear soul,", "Beloved seeker,", or "Child of Dharma,".
        - End with a gentle reminder for contemplation, inner reflection, or adherence to dharma.

        Provide the full guidance text without omitting important scriptural wisdom.
        """

    def generate_voice(self, text, language="English"):
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as temp_audio:
                self.smallest_client.synthesize(
                    text=text,
                    save_as=temp_audio.name,
                    voice_id="chirag",
                    model="lightning-large"
                )
                with open(temp_audio.name, "rb") as f:
                    audio_data = f.read()
            os.remove(temp_audio.name)
            return {"success": True, "voice_audio_bytes": audio_data}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def read_wav_bytes(self, wav_bytes):
        with wave.open(io.BytesIO(wav_bytes), 'rb') as wav_file:
            params = wav_file.getparams()
            frames = wav_file.readframes(params.nframes)
            audio_data = np.frombuffer(frames, dtype=np.int16)
        return audio_data, params

    def read_wav_file(self, filepath):
        with open(filepath, 'rb') as f:
            return self.read_wav_bytes(f.read())

    def ensure_mono(self, audio, channels):
        if channels == 2:
            audio = audio.reshape(-1, 2).mean(axis=1).astype(np.int16)
        return audio

    def resample_audio(self, audio, original_rate, target_rate):
        if original_rate == target_rate:
            return audio
        ratio = target_rate / original_rate
        new_length = int(len(audio) * ratio)
        indices = np.round(np.linspace(0, len(audio) - 1, new_length)).astype(int)
        return audio[indices]

    def normalize_audio(self, audio):
        peak = np.abs(audio).max()
        return (audio / peak * 32767).astype(np.int16) if peak != 0 else audio

    def mix_voice_with_music(self, voice_audio_bytes, music_volume_reduction_db=8):
        try:
            voice_audio, voice_params = self.read_wav_bytes(voice_audio_bytes)
            music_audio, music_params = self.read_wav_file(self.background_music_path)
            voice_audio = self.ensure_mono(voice_audio, voice_params.nchannels)
            music_audio = self.ensure_mono(music_audio, music_params.nchannels)
            music_audio = self.resample_audio(music_audio, music_params.framerate, voice_params.framerate)
            voice_audio = self.normalize_audio(voice_audio)
            music_audio = self.normalize_audio(music_audio)
            reduction_factor = 10 ** (-music_volume_reduction_db / 20)
            music_audio = (music_audio * reduction_factor).astype(np.int16)
            min_len = min(len(voice_audio), len(music_audio))
            voice_audio = voice_audio[:min_len]
            music_audio = music_audio[:min_len]
            mixed_audio = (0.8 * voice_audio + 0.5 * music_audio).astype(np.int16)
            mixed_audio = np.clip(mixed_audio, -32768, 32767)
            output_bytes = io.BytesIO()
            with wave.open(output_bytes, 'wb') as out_wav:
                out_wav.setnchannels(1)
                out_wav.setsampwidth(2)
                out_wav.setframerate(voice_params.framerate)
                out_wav.writeframes(mixed_audio.tobytes())
            temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=".wav")
            temp_file.write(output_bytes.getvalue())
            temp_file.close()
            return {"success": True, "mixed_audio_file": temp_file.name}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def upload_audio_to_supabase(self, file_path, user_id, conversation_id, message_id):
        dest_path = f"{user_id}/{conversation_id}/{message_id}.wav"
        bucket = supabase.storage.from_(SUPABASE_BUCKET)
        print(f"⬆️ Uploading {file_path} to Supabase at {dest_path}")
        try:
            try:
                bucket.remove([dest_path])
                print(f"🗑️ Removed existing file at {dest_path}")
            except Exception as e:
                print(f"⚠️ No existing file to remove or error: {e}")
            with open(file_path, "rb") as f:
                bucket.upload(dest_path, f)
                print(f"✅ Uploaded file to Supabase bucket at {dest_path}")
            signed_url = bucket.create_signed_url(dest_path, 3600)
            print(f"🔗 Generated Supabase signed URL: {signed_url['signedURL']}")
            return signed_url["signedURL"]
        except Exception as e:
            print(f"❌ Failed to upload to Supabase: {e}")
            return None

guru = SpiritualGuru()

@app.post("/guidance")
async def get_guidance(data: GuidanceRequest):
    user_query = data.query.strip()
    language = data.language.strip()
    include_audio = data.include_audio
    user_id = data.user_id.strip()
    conversation_id = data.conversation_id

    if not user_query or not user_id or not conversation_id:
        raise HTTPException(status_code=400, detail="Missing required parameters")

    try:
        insert_result = supabase.table('messages').insert({
            'conversation_id': conversation_id,
            'user_id': user_id,
            'query_text': user_query,
            'status': 'pending'
        }).execute()
        message_id = insert_result.data[0]['id']
        print(f"✅ Inserted message for conversation {conversation_id}. Message id: {message_id}")
    except Exception as e:
        print(f"❌ Error inserting to Supabase: {e}")
        raise HTTPException(status_code=500, detail="Failed to insert message")

    result = await guru.get_spiritual_guidance(user_query, user_id, language)
    if not result["success"]:
        supabase.table('messages').update({'status': 'error'}).eq('id', message_id).execute()
        raise HTTPException(status_code=500, detail=f"Guidance error: {result.get('error')}")

    guidance_text = result["guidance"]
    audio_url = None
    if include_audio:
        voice_result = guru.generate_voice(guidance_text, language)
        if voice_result["success"]:
            mixed_result = guru.mix_voice_with_music(voice_result["voice_audio_bytes"])
            if mixed_result["success"]:
                audio_url = guru.upload_audio_to_supabase(mixed_result["mixed_audio_file"], user_id, conversation_id, message_id)

    try:
        supabase.table('messages').update({
            'guidance_text': guidance_text,
            'audio_url': audio_url,
            'status': 'complete'
        }).eq('id', message_id).execute()
        print(f"✅ Updated message {message_id}")
    except Exception as e:
        print(f"❌ Error updating message: {e}")

    return {
        "success": True,
        "conversation_id": conversation_id,
        "message_id": message_id,
        "audio_url": audio_url
    }

@app.get("/health")
async def health_check():
    return {"status": "ok", "message": "Service is running"}

handler = Mangum(app)
