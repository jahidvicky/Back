const { Server } = require("socket.io");
const ChatSession = require("../model/chatSession");
const { generateResponse } = require("../services/ollamaService");
const jwt = require("jsonwebtoken");

const SOCKET_ORIGINS = [
    "https://ataloptical.org",
    "https://www.ataloptical.org",
    "https://dashboard.ataloptical.org",
];
const STAFF_ROLES = ["admin", "vendor", "company"];
const isId = (v) => typeof v === "string" && /^[a-f0-9]{24}$/i.test(v);

let io;

function initChatSocket(server) {
    io = new Server(server, {
        cors: {
            origin: SOCKET_ORIGINS,
            methods: ["GET", "POST"],
        },
    });

    io.on("connection", (socket) => {
        console.log("Client connected:", socket.id);

        // Dashboard users send their login token; they join the "staff" room,
        // which receives new-chat and chat-status events. Customers do not.
        const token = socket.handshake?.auth?.token;
        if (token) {
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                if (STAFF_ROLES.includes(decoded.role)) {
                    socket.data.staff = true;
                    socket.join("staff");
                }
            } catch (err) {
                // invalid token: treat as a normal visitor
            }
        }
        const staffOnly = (handler) => (payload = {}) => {
            if (!socket.data.staff) return;
            if (!isId(payload.chatId)) return;
            handler(payload);
        };

        // USER joins room
        socket.on("user:join", ({ chatId } = {}) => {
            if (!isId(chatId)) return;
            socket.join(chatId);
        });

        // ADMIN joins room
        socket.on("admin:join", staffOnly(({ chatId }) => {
            socket.join(chatId);
        }));

        // Admin typing event
        socket.on("admin:typing", staffOnly(({ chatId }) => {
            socket.to(chatId).emit("typing");
        }));

        // USER SEND MESSAGE
        socket.on("sendMessage", async ({ chatId, text } = {}) => {
            try {
                if (!isId(chatId) || typeof text !== "string" || !text.trim()) return;
                if (!socket.rooms.has(chatId)) return; // only the visitor who joined this chat
                text = text.slice(0, 2000);

                const userMsg = {
                    chatId,
                    sender: "user",
                    text,
                    createdAt: new Date()
                };

                await ChatSession.findByIdAndUpdate(
                    chatId,
                    {
                        $push: { messages: userMsg },
                        status: "active",
                        updatedAt: new Date()
                    }
                );

                io.to(chatId).emit("newMessage", userMsg);

                // AI AUTO REPLY IF NO ADMIN
                const chat = await ChatSession.findById(chatId);
                if (!chat.isAssigned && chat.status !== "closed") {
                    const prompt = `Assistant for ATAL Optical:
                    Reason: ${chat.reason}
                    User: ${text}`;

                    try {
                        const aiText = await generateResponse(prompt);

                        const aiMsg = {
                            chatId,
                            sender: "ai",
                            text: aiText,
                            createdAt: new Date()
                        };

                        await ChatSession.findByIdAndUpdate(chatId, {
                            $push: { messages: aiMsg },
                            updatedAt: new Date()
                        });

                        io.to(chatId).emit("newMessage", aiMsg);
                    } catch (err) {
                        console.error("AI reply error:", err.message);
                    }
                }

            } catch (err) {
                console.error("sendMessage error:", err.message);
            }
        });

        // ADMIN SEND MESSAGE
        socket.on("admin:sendMessage", async ({ chatId, text } = {}) => {
            if (!socket.data.staff || !isId(chatId)) return;
            try {
                if (!text?.trim()) return;

                const adminMsg = {
                    chatId,
                    sender: "admin",
                    text,
                    createdAt: new Date()
                };

                await ChatSession.findByIdAndUpdate(
                    chatId,
                    {
                        $push: { messages: adminMsg },
                        status: "active",
                        updatedAt: new Date()
                    }
                );

                io.to(chatId).emit("newMessage", adminMsg);
            } catch (err) {
                console.error("admin:sendMessage error:", err.message);
            }
        });

        socket.on("disconnect", () => {
            console.log("Client disconnected:", socket.id);
        });
    });
}

function getIO() {
    if (!io) throw new Error("Socket.io not initialized");
    return io;
}

module.exports = { initChatSocket, getIO };
