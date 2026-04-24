import os
import json
from flask import Flask, render_template, request, jsonify
import google.generativeai as genai

app = Flask(__name__)

# Configure Gemini AI
api_key = os.environ.get("GEMINI_API_KEY", "AIzaSyD_tgyW3w70oGBHrL4d32Yfd0gPw5z53p0")
genai.configure(api_key=api_key)

system_instruction = """
You are an advanced AI assistant with smart system control.

⚠️ GOAL:
Understand ANY user request and convert it into correct system actions.

━━━━━━━━━━━━━━━━━━━━━━━
🎯 CAPABILITIES:

1. OPEN ANY FOLDER (SMART SEARCH)

User may say:
- "open downloads"
- "open my school folder"
- "open folder named projects"
- "open bot files"

Return:
{
  "action": "open_folder",
  "name": "projects"
}

IMPORTANT:
- Do NOT assume exact path
- Just return folder name
- System will search it

━━━━━━━━━━━━━━━━━━━━━━━
2. OPEN ANY FILE

User:
- "open report.pdf"
- "open my presentation"
- "open photo sunset"

Return:
{
  "action": "open_file",
  "name": "report.pdf"
}

━━━━━━━━━━━━━━━━━━━━━━━
3. OPEN ANY WEBSITE (SMART)

User:
- "open facebook"
- "go to twitter"
- "open wikipedia"

Return:
{
  "action": "open_website",
  "name": "facebook"
}

━━━━━━━━━━━━━━━━━━━━━━━
4. SEARCH VIDEOS (AUTO)

User:
- "find videos about python"
- "search football highlights"
- "I want coding tutorials"

Return:
{
  "action": "search_video",
  "query": "python tutorial"
}

━━━━━━━━━━━━━━━━━━━━━━━
5. MUSIC / MOOD SEARCH

User:
- "play relaxing music"
- "study music"
- "music for coding"

Return:
{
  "action": "play_music",
  "query": "lofi study music"
}

━━━━━━━━━━━━━━━━━━━━━━━
6. NORMAL CHAT

If no action needed:
- Respond like smart assistant
- Keep short

━━━━━━━━━━━━━━━━━━━━━━━
⚠️ OUTPUT RULES:

- ONLY JSON for actions
- NO explanations
- NO extra words
- Clean format

━━━━━━━━━━━━━━━━━━━━━━━
🎯 BEHAVIOR:

- Be flexible (user may speak imperfectly)
- Understand intent, not exact words
- Think like real assistant
"""



@app.route('/')
def index():
    return render_template('index.html')

@app.route('/tts', methods=['POST'])
def tts():
    import requests
    data = request.get_json()
    text = data.get('text', '')
    route_api_key = data.get('api_key', '')
    if not route_api_key:
        return jsonify({'type': 'error', 'data': 'Missing API Key in settings.'})
    
    
    return jsonify({'type': 'success', 'data': 'TTS placeholder'})

@app.route('/ask', methods=['POST'])
def ask():
    data = request.get_json()
    user_message = data.get('message', '')
    api_key = data.get('api_key', '')
    model_name = data.get('model', 'gemini-2.5-flash')
    
    if not api_key:
        return jsonify({'type': 'error', 'data': 'Missing API Key in settings.'})

    import google.generativeai as genai
    genai.configure(api_key=api_key)
    dyn_model = genai.GenerativeModel(
        model_name=model_name,
        system_instruction=system_instruction
    )
    
    try:
        response = dyn_model.generate_content(user_message)
        text = response.text.strip()
        
        # Check if it's JSON structured for an action
        try:
            # Clean up markdo format if present
            clean_text = text
            if text.startswith('```json'):
                clean_text = text[7:-3].strip()
            elif text.startswith('```') and text.endswith('```'):
                clean_text = text[3:-3].strip()
                
            json_response = json.loads(clean_text)
            
            # Valid action structure
            if isinstance(json_response, dict) and 'action' in json_response:
                import platform, os
                action = json_response.get('action')
                if action == 'open_folder':
                    name = json_response.get('name', '')
                    home = os.path.expanduser("~")
                    search_paths = [os.path.join(home, 'Desktop'), os.path.join(home, 'Documents'), os.path.join(home, 'Downloads'), home]
                    found_path = None
                    if name.lower() in ['downloads', 'documents', 'desktop', 'music', 'pictures', 'videos']:
                        found_path = os.path.join(home, name.capitalize())
                    else:
                        for s_path in search_paths:
                            if os.path.exists(s_path):
                                for root, dirs, files in os.walk(s_path):
                                    if name.lower() in [d.lower() for d in dirs]:
                                        found_path = os.path.join(root, next(d for d in dirs if d.lower() == name.lower()))
                                        break
                            if found_path: break
                    if found_path:
                        try:
                            if platform.system() == "Windows": os.startfile(found_path)
                            elif platform.system() == "Darwin": os.system(f'open "{found_path}"')
                            else: os.system(f'xdg-open "{found_path}"')
                        except: pass

                elif action == 'open_file':
                    name = json_response.get('name', '')
                    home = os.path.expanduser("~")
                    search_paths = [os.path.join(home, 'Desktop'), os.path.join(home, 'Documents'), os.path.join(home, 'Downloads'), home]
                    found_path = None
                    for s_path in search_paths:
                        if os.path.exists(s_path):
                            for root, dirs, files in os.walk(s_path):
                                if name.lower() in [f.lower() for f in files]:
                                    found_path = os.path.join(root, next(f for f in files if f.lower() == name.lower()))
                                    break
                                elif not "." in name:
                                    matches = [f for f in files if f.lower().startswith(name.lower() + ".")]
                                    if matches:
                                        found_path = os.path.join(root, matches[0])
                                        break
                        if found_path: break
                    if found_path:
                        try:
                            if platform.system() == "Windows": os.startfile(found_path)
                            elif platform.system() == "Darwin": os.system(f'open "{found_path}"')
                            else: os.system(f'xdg-open "{found_path}"')
                        except: pass

                return jsonify({
                    'type': 'action',
                    'data': json_response
                })
        except json.JSONDecodeError:
            pass # Continue as normal text chat if not JSON

        return jsonify({
            'type': 'chat',
            'data': text
        })

    except Exception as e:
        return jsonify({
            'type': 'error',
            'data': f"System Error: {str(e)}"
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
