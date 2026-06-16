const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Tell Express to serve everything inside the "public" folder
app.use(express.static(path.join(__dirname, 'public')));

let waitingUser = null;

io.on('connection', (socket) => {
    socket.on('join-chat', (username) => {
        socket.username = username;

        // Pair the user with someone waiting, or put them in the queue
        if (waitingUser && waitingUser.id !== socket.id) {
            const roomName = `room-${waitingUser.id}-${socket.id}`;
            
            socket.join(roomName);
            waitingUser.join(roomName);

            socket.room = roomName;
            waitingUser.room = roomName;

            socket.emit('chat-started', { partner: waitingUser.username });
            waitingUser.emit('chat-started', { partner: socket.username });

            waitingUser = null; 
        } else {
            waitingUser = socket;
            socket.emit('waiting', 'Waiting for a partner to connect...');
        }
    });

    // Send messages directly to the other person in the room
    socket.on('msg-send', (data) => {
        if (socket.room) {
            socket.to(socket.room).emit('msg-receive', {
                sender: socket.username,
                type: data.type, 
                content: data.content
            });
        }
    });

    // Listen for status updates like 'typing' or 'recording'
    socket.on('status-update', (status) => {
        if (socket.room) {
            socket.to(socket.room).emit('partner-status', { status });
        }
    });

    socket.on('disconnect', () => {
        if (waitingUser === socket) waitingUser = null;
        if (socket.room) {
            socket.to(socket.room).emit('partner-disconnected');
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
