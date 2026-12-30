import crypto from "node:crypto";

const generateRoomCode = () => {

    const characters =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

    let roomCode = "";

    for (let i = 0; i < 8; i++) {

        const index = crypto.randomInt(
            characters.length
        );

        roomCode += characters[index];
    }

    return roomCode;
};

export default generateRoomCode;