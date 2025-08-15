const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Store active rooms
const rooms = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Create room
  socket.on('create-room', () => {
    const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    // Ensure room code is unique
    while (rooms.has(roomCode)) {
      roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    }
    
    rooms.set(roomCode, {
      host: socket.id,
      guest: null,
      hostReady: false,
      guestReady: false
    });
    
    socket.join(roomCode);
    socket.roomCode = roomCode;
    socket.role = 'host';
    
    socket.emit('room-created', { roomCode });
    console.log(`Room ${roomCode} created by ${socket.id}`);
  });

  // Join room
  socket.on('join-room', ({ roomCode }) => {
    const room = rooms.get(roomCode);
    
    if (!room) {
      socket.emit('room-error', { message: 'Room not found' });
      return;
    }
    
    if (room.guest) {
      socket.emit('room-error', { message: 'Room is full' });
      return;
    }
    
    room.guest = socket.id;
    socket.join(roomCode);
    socket.roomCode = roomCode;
    socket.role = 'guest';
    
    socket.emit('room-joined', { roomCode });
    socket.to(roomCode).emit('peer-joined');
    
    console.log(`${socket.id} joined room ${roomCode}`);
  });

  // WebRTC signaling
  socket.on('offer', ({ offer }) => {
    socket.to(socket.roomCode).emit('offer', { offer });
  });

  socket.on('answer', ({ answer }) => {
    socket.to(socket.roomCode).emit('answer', { answer });
  });

  socket.on('ice-candidate', ({ candidate }) => {
    socket.to(socket.roomCode).emit('ice-candidate', { candidate });
  });

  // User ready for video
  socket.on('ready', () => {
    const room = rooms.get(socket.roomCode);
    if (!room) return;

    if (socket.role === 'host') {
      room.hostReady = true;
    } else {
      room.guestReady = true;
    }

    socket.to(socket.roomCode).emit('peer-ready');
    
    // If both users are ready, start the connection process
    if (room.hostReady && room.guestReady) {
      io.to(room.host).emit('start-call');
    }
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    
    if (socket.roomCode) {
      const room = rooms.get(socket.roomCode);
      if (room) {
        socket.to(socket.roomCode).emit('peer-disconnected');
        
        if (socket.role === 'host') {
          // If host leaves, delete the room
          rooms.delete(socket.roomCode);
        } else {
          // If guest leaves, just remove them from room
          room.guest = null;
          room.guestReady = false;
        }
      }
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT} in your browser`);
});