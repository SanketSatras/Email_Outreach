import { Server } from 'socket.io';

let io = null;

export const initSocket = (httpServer, frontendUrl) => {
  io = new Server(httpServer, {
    cors: {
      origin: [frontendUrl || 'http://localhost:5173', 'http://localhost:5173'],
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    console.warn('[Socket.IO] Socket instance requested before initialization.');
  }
  return io;
};

export const emitEmailOpened = (payload) => {
  if (io) {
    io.emit('emailOpened', payload);
  }
};
