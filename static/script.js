const micBtn = document.getElementById('mic-btn');
const recordingStatus = document.getElementById('recording-status');
const chatbox = document.getElementById('chatbox');
const aiOrb = document.getElementById('ai-orb');

let isListening = false;
let synthesisVoice = null;

// Settings System Handling
const settingsModal = document.getElementById('settings-modal');
const settingsBtn = document.getElementById('settings-btn');
const saveSettingsBtn = document.getElementById('save-settings-btn');
const apiKeyInput = document.getElementById('api-key-input');
const modelInput = document.getElementById('model-input');

function loadSettings() {
    const apiKey = sessionStorage.getItem('gemini_api_key');
    const model = sessionStorage.getItem('gemini_model');

    if (apiKey && model) {
        settingsModal.classList.add('hidden');
        apiKeyInput.value = apiKey;
        modelInput.value = model;
    } else {
        settingsModal.classList.remove('hidden');
    }
}

settingsBtn.addEventListener('click', () => {
    settingsModal.classList.remove('hidden');
});

saveSettingsBtn.addEventListener('click', () => {
    const apiKey = apiKeyInput.value.trim();
    const model = modelInput.value.trim();

    if (apiKey && model) {
        sessionStorage.setItem('gemini_api_key', apiKey);
        sessionStorage.setItem('gemini_model', model);
        settingsModal.classList.add('hidden');
    } else {
        alert('Please fill out both fields.');
    }
});

loadSettings();

// Initialize Speech Recognition
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        isListening = true;
        micBtn.classList.add('active');
        recordingStatus.classList.remove('hidden');
        aiOrb.classList.add('listening');
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        addMessage(transcript, 'user');
        sendToServer(transcript);
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        stopListening();
        if (event.error !== 'no-speech') {
            addMessage('Error accessing microphone protocols: ' + event.error, 'ai');
            speakText("Error accessing microphone protocols.");
        }
    };

    recognition.onend = () => {
        stopListening();
    };
} else {
    addMessage('Speech Recognition API not supported. Please use Chrome.', 'ai');
    micBtn.style.display = 'none';
}

function startListening() {
    if (recognition && !isListening) {
        recognition.start();
    }
}

function stopListening() {
    isListening = false;
    micBtn.classList.remove('active');
    recordingStatus.classList.add('hidden');
    aiOrb.classList.remove('listening');
}

micBtn.addEventListener('click', () => {
    if (isListening) {
        recognition.stop();
    } else {
        startListening();
    }
});

function addMessage(text, sender) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message');
    msgDiv.classList.add(sender === 'user' ? 'user-message' : 'ai-message');
    msgDiv.textContent = text;
    chatbox.appendChild(msgDiv);
    chatbox.scrollTop = chatbox.scrollHeight;
}

function addActionMessage(text) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', 'action-message');
    msgDiv.textContent = text;
    chatbox.appendChild(msgDiv);
    chatbox.scrollTop = chatbox.scrollHeight;
}

async function sendToServer(message) {
    const apiKey = sessionStorage.getItem('gemini_api_key');
    const modelName = sessionStorage.getItem('gemini_model');

    if (!apiKey || !modelName) {
        addMessage('System error: API Key and Model must be configured in settings.', 'ai');
        settingsModal.classList.remove('hidden');
        return;
    }

    try {
        const response = await fetch('/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: message,
                api_key: apiKey,
                model: modelName
            })
        });

        const result = await response.json();

        if (result.type === 'action') {
            const actionData = result.data;
            if (actionData.action === 'open_website') {
                const searchName = actionData.name || actionData.url;
                addActionMessage(`EXECUTING PROTOCOL: Opening website ${searchName}`);
                speakText(`Opening ${searchName} sir.`);

                let url = searchName;
                if (url && !url.startsWith('http://') && !url.startsWith('https://')) {
                    // Search via google directly
                    url = `https://www.google.com/search?btnI=1&q=${encodeURIComponent(searchName)}`;
                }

                setTimeout(() => {
                    window.open(url, '_blank');
                }, 1500);
            } else if (actionData.action === 'open_folder') {
                const folderName = actionData.name || actionData.path;
                addActionMessage(`EXECUTING PROTOCOL: Searching and opening folder ${folderName}`);
                speakText(`Searching for folder ${folderName}, sir.`);
            } else if (actionData.action === 'open_file') {
                const fileName = actionData.name || actionData.filename;
                addActionMessage(`EXECUTING PROTOCOL: Searching and opening file ${fileName}`);
                speakText(`Searching for file ${fileName}, right away.`);
            } else if (actionData.action === 'play_music' || actionData.action === 'search_video') {
                addActionMessage(`EXECUTING PROTOCOL: Searching YouTube for ${actionData.query}`);
                speakText(`Searching YouTube for ${actionData.query}, sir.`);

                setTimeout(() => {
                    window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(actionData.query)}`, '_blank');
                }, 1500);
            }
        } else if (result.type === 'chat') {
            addMessage(result.data, 'ai');
            speakText(result.data);
        } else {
            addMessage('System error: ' + result.data, 'ai');
        }
    } catch (error) {
        addMessage('Network error communicating with mainframe.', 'ai');
    }
}

// Ensure voices are loaded for Speech Synthesis
let voices = [];
function populateVoices() {
    voices = speechSynthesis.getVoices();
    synthesisVoice = voices.find(voice =>
        voice.name.includes('Google UK English Male') ||
        voice.name.includes('Great Britain') ||
        voice.name.includes('Daniel') ||
        voice.lang === 'en-GB'
    );
}

populateVoices();
if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = populateVoices;
}

function speakText(text) {
    // Cancel any ongoing speech
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    if (synthesisVoice) {
        utterance.voice = synthesisVoice;
    }

    utterance.pitch = 0.9;
    utterance.rate = 1.05;

    // Add speaking animation to orb length of speech roughly
    aiOrb.classList.add('listening');
    utterance.onend = () => {
        if (!isListening) aiOrb.classList.remove('listening');
    };

    speechSynthesis.speak(utterance);
}
