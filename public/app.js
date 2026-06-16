const socket = io();
let myName = "", mediaRecorder, audioChunks = [], typingTimeout;

const loginScreen = document.getElementById('login-screen'), chatScreen = document.getElementById('chat-screen');
const nameInput = document.getElementById('name-input'), joinBtn = document.getElementById('join-btn');
const partnerHeader = document.getElementById('partner-header'), chatBox = document.getElementById('chat-box');
const statusIndicator = document.getElementById('status-indicator'), msgInput = document.getElementById('msg-input');
const sendBtn = document.getElementById('send-btn'), recordBtn = document.getElementById('record-btn'), mediaInput = document.getElementById('media-input');

joinBtn.addEventListener('click', () => {
    myName = nameInput.value.trim();
    if (!myName) return alert("Please enter your name");
    loginScreen.classList.add('hidden');
    chatScreen.classList.remove('hidden');
    socket.emit('join-chat', myName);
});

socket.on('waiting', msg => partnerHeader.innerText = msg);
socket.on('chat-started', data => partnerHeader.innerText = `Chatting with: ${data.partner}`);
socket.on('partner-disconnected', () => partnerHeader.innerText = "Partner disconnected.");
socket.on('msg-receive', data => appendMessage(data.sender, data.type, data.content));

socket.on('partner-status', data => {
    if (data.status === 'typing') statusIndicator.innerText = "Partner is typing...";
    else if (data.status === 'recording') statusIndicator.innerText = "Partner is recording voice...";
    else statusIndicator.innerText = "";
});

sendBtn.addEventListener('click', () => {
    const text = msgInput.value.trim();
    if (!text) return;
    appendMessage("You", "text", text);
    socket.emit('msg-send', { type: 'text', content: text });
    msgInput.value = "";
    socket.emit('status-update', 'idle');
});

msgInput.addEventListener('input', () => {
    socket.emit('status-update', 'typing');
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => socket.emit('status-update', 'idle'), 2000);
});

mediaInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        const type = file.type.startsWith('image/') ? 'image' : 'video';
        appendMessage("You", type, reader.result);
        socket.emit('msg-send', { type, content: reader.result });
    };
    reader.readAsDataURL(file); // Encodes asset to string data for easy demo transmission
});

recordBtn.addEventListener('click', async () => {
    if (!mediaRecorder || mediaRecorder.state === "inactive") {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        socket.emit('status-update', 'recording');
        recordBtn.innerText = "Stop & Send Audio";
        
        mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
        mediaRecorder.onstop = () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            const reader = new FileReader();
            reader.onload = () => {
                appendMessage("You", "audio", reader.result);
                socket.emit('msg-send', { type: 'audio', content: reader.result });
                socket.emit('status-update', 'idle');
                recordBtn.innerText = "Hold to Record Voice";
            };
            reader.readAsDataURL(audioBlob);
        };
        mediaRecorder.start();
    } else {
        mediaRecorder.stop();
    }
});

function appendMessage(sender, type, content) {
    const div = document.createElement('div');
    div.style.marginBottom = "10px";
    let html = `<strong>${sender}:</strong> `;
    if (type === 'text') html += `<span>${content}</span>`;
    else if (type === 'image') html += `<br><img src="${content}" style="max-width:100%; border-radius:4px;">`;
    else if (type === 'video') html += `<br><video src="${content}" controls style="max-width:100%;"></video>`;
    else if (type === 'audio') html += `<br><audio src="${content}" controls></audio>`;
    div.innerHTML = html;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
}
