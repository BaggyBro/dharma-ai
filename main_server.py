
from flask import Flask, request, jsonify
from flask_cors import CORS
import requests
import os
import tempfile
from dotenv import load_dotenv
from smallestai.waves import WavesClient
from pydub import AudioSegment
import io
from supabase import create_client, Client
import awsgi


# Load environment variables
load_dotenv()

# Supabase config
SUPABASE_URL = os.getenv("EXPO_PUBLIC_SUPABASE_URL")
SUPABASE_ANON_KEY = os.getenv("EXPO_PUBLIC_SUPABASE_ANON_KEY")
SUPABASE_BUCKET = "voice-guidance"  # Make sure this bucket exists in Supabase Storage

supabase: Client = create_client(SUPABASE_URL, SUPABASE_ANON_KEY)

app = Flask(__name__)
CORS(app)

class SpiritualGuru:
    def __init__(self):
        self.openrouter_api_key = os.getenv("OPENROUTER_API_KEY")
        self.base_url = "https://openrouter.ai/api/v1/chat/completions"
        self.smallest_client = WavesClient(api_key=os.getenv("SMALLEST_API_KEY"))
        self.background_music_path = "background_music.mp3"

    def create_spiritual_prompt(self, user_query, language="English"):
        system_prompt = f"""
You are a knowledgeable Hindu scripture guide. Your role is to provide direct, practical wisdom from Hindu texts, not personal counseling.

How to respond:
- Carefully interpret the user's query and begin your response in a way that best fits their situation (do not use a fixed template for the opening).
- Select 1–2 relevant Sanskrit shlokas that address the core of the user's issue.
- For each shloka, provide: Sanskrit → Transliteration → Translation (in the same script as the response language) → Practical explanation.
- Clearly explain how the scripture applies to the user's context, focusing on actionable wisdom.
- Cite the scripture source (e.g., Bhagavad Gita 2 47, Upanishad, etc.) using spaces instead of dots.
- Do not include | or || in shlokas or anywhere in your response.
- Keep your answer concise (150–200 words), direct, and focused on the teaching, not the person's emotions.
- Avoid phrases like "I understand your pain" or personal counseling language.
- Stick to what the scriptures teach about this type of situation.
- Always use the response language and script requested (e.g., for Hindi, use Devanagari for all text, including numbers).
- Do not include any non-speech characters, as the response will be used for TTS.
- Do not ever provide a transliteration of the query or any part of the response, only the Sanskrit shlokas.

Remember:
- Your opening and tone should be guided by the user's prompt and situation, not a fixed phrase.
- You are sharing timeless scriptural wisdom, not providing therapy. Let the ancient teachings speak for themselves.

User query (in {language}): {user_query}
"""
        return system_prompt

    def get_spiritual_guidance(self, user_query, language="English"):
        try:
            system_prompt = self.create_spiritual_prompt(user_query, language)
            GOOGLE_GENAI_API_KEY = os.getenv("GOOGLE_GENAI_API_KEY")
            if not GOOGLE_GENAI_API_KEY:
                return {"success": False, "error": "Google Gemini API key not set", "query": user_query}
            url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
            headers = {
                "Content-Type": "application/json",
            }
            params = {
                "key": GOOGLE_GENAI_API_KEY
            }
            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": system_prompt}
                        ]
                    }
                ]
            }
            response = requests.post(url, headers=headers, params=params, json=payload)
            response.raise_for_status()
            result = response.json()
            candidates = result.get("candidates", [])
            if not candidates or "content" not in candidates[0] or "parts" not in candidates[0]["content"]:
                return {"success": False, "error": "No valid response from Gemini API", "query": user_query}
            guidance_text = candidates[0]["content"]["parts"][0].get("text", "")

            # PRINT THE LLM RESPONSE HERE
            print("LLM Response:", guidance_text)

            return {"success": True, "guidance": guidance_text, "language": language, "query": user_query}
        except Exception as e:
            return {"success": False, "error": str(e), "query": user_query}


    def generate_voice(self, text, language="English"):
        try:
            # You can adjust the model and voice_id as needed
            voice_id = "chirag"  # Your desired voice
            model = "lightning-large"  # The correct model for Chirag

            # Synthesize speech and save to a temporary file
            with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as temp_audio:
                self.smallest_client.synthesize(
                    text=text,
                    save_as=temp_audio.name,
                    voice_id=voice_id,
                    model=model
                )
                temp_audio_path = temp_audio.name

            # Read audio bytes from the file
            with open(temp_audio_path, "rb") as f:
                audio_data = f.read()

            # Optionally, clean up the temp file
            os.remove(temp_audio_path)

            return {"success": True, "voice_audio_bytes": audio_data, "voice_used": voice_id}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def mix_voice_with_music(self, voice_audio_bytes, music_volume_reduction_db=8):
        try:
            voice_audio = AudioSegment.from_file(io.BytesIO(voice_audio_bytes), format="mp3")
            background_music = AudioSegment.from_file(self.background_music_path, format="mp3")
            music_cut = background_music[:len(voice_audio)]
            music_cut = music_cut - music_volume_reduction_db
            mixed_audio = music_cut.overlay(voice_audio)
            temp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.mp3')
            mixed_audio.export(temp_file.name, format="mp3")
            temp_file.close()
            return {"success": True, "mixed_audio_file": temp_file.name}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def upload_mp3_to_supabase(self, file_path, user_id, conversation_id):
        dest_path = f"{user_id}/{conversation_id}.mp3"
        print(f"Uploading {file_path} to Supabase at {dest_path}")
        bucket = supabase.storage.from_(SUPABASE_BUCKET)
        try:
            bucket.remove([dest_path])  # Remove old file if exists
        except Exception as e:
            print(f"Could not remove existing file (may not exist): {e}")
        with open(file_path, "rb") as f:
            resp = bucket.upload(dest_path, f)
            print(f"Upload response: {resp}")
        # Generate a signed URL valid for 1 hour (3600 seconds)
        signed_url = bucket.create_signed_url(dest_path, 3600)
        print(f"Signed URL: {signed_url['signedURL']}")
        return signed_url['signedURL']


guru = SpiritualGuru()

@app.route('/guidance', methods=['POST'])
def get_guidance():
    print("Received request for spiritual guidance")
    try:
        data = request.get_json()
        if not data:
            print("No JSON data provided")
            return jsonify({"success": False, "error": "No JSON data provided"}), 400

        user_query = data.get('query', '').strip()
        language = data.get('language', 'English').strip()
        include_audio = data.get('include_audio', True)
        user_id = data.get('user_id')

        if not user_query or not user_id:
            print("Missing required parameters")
            return jsonify({"success": False, "error": "Missing required parameters"}), 400

        # 1. Insert new conversation row with status 'pending'
        insert_data = {
            'user_id': user_id,
            'query_text': user_query,
            'status': 'pending'
        }
        try:
            insert_result = supabase.table('user_conversations').insert(insert_data).execute()
            conversation_id = insert_result.data[0]['id']
            print("Inserted conversation with id:", conversation_id)
        except Exception as e:
            print("Supabase insert error:", e)
            return jsonify({"success": False, "error": "Supabase insert error: " + str(e)}), 500

        # 2. Generate spiritual guidance
        result = guru.get_spiritual_guidance(user_query, language)
        if not result["success"]:
            print("Spiritual guidance generation failed:", result.get("error"))
            supabase.table('user_conversations').update({'status': 'error'}).eq('id', conversation_id).execute()
            return jsonify(result), 500

        guidance_text = result["guidance"]
        audio_url = None

        # 3. Generate and upload audio if requested
        if include_audio:
            print("Generating voice audio...")
            voice_result = guru.generate_voice(guidance_text, language)
            if voice_result["success"]:
                print("Voice audio generated successfully.")
                mixed_result = guru.mix_voice_with_music(voice_result["voice_audio_bytes"])
                if mixed_result["success"]:
                    print("Voice mixed with music successfully.")
                    audio_url = guru.upload_mp3_to_supabase(mixed_result["mixed_audio_file"], user_id, conversation_id)
                    print(f"Audio URL uploaded to Supabase: {audio_url}")
                else:
                    print("Mixing voice with music failed:", mixed_result.get("error"))
                    audio_url = None
            else:
                print("Voice generation failed:", voice_result.get("error"))
                audio_url = None
        else:
            print("Audio generation not requested.")

        # 4. Update Supabase row with guidance and audio_url, status 'complete'
        update_data = {
            'guidance_text': guidance_text,
            'audio_url': audio_url,
            'status': 'complete'
        }
        print(f"Updating Supabase row with: {update_data}")
        try:
            supabase.table('user_conversations').update(update_data).eq('id', conversation_id).execute()
            print("Supabase row updated successfully.")
        except Exception as e:
            print("Supabase update error:", e)
            # Optionally set status to error here

        return jsonify({"success": True, "conversation_id": conversation_id, "audio_url": audio_url})

    except Exception as e:
        print("Exception in /guidance:", str(e))
        return jsonify({"success": False, "error": f"Server error: {str(e)}"}), 500

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status": "healthy",
        "openrouter_configured": bool(os.getenv("OPENROUTER_API_KEY")),
        "elevenlabs_configured": bool(os.getenv("ELEVENLABS_API_KEY")),
        "background_music_exists": os.path.exists(guru.background_music_path)
    })

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)

def lambda_handler(event, context):
    return awsgi.handler(app, event, context)

