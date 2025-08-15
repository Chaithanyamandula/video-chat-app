// public/script.js - UPDATED

const socket = io('/');
const videoGrid = document.getElementById('video-grid');
const myPeer = new Peer(undefined, {
    host: '/',
    port: '3001' // Make sure this port matches your PeerJS server port
});

const myVideo = document.createElement('video');
myVideo.muted = true; // Mute your own video to prevent feedback
const peers = {};

// This is the section we are updating
navigator.mediaDevices.getUserMedia({
    video: true,
    audio: true
}).then(stream => {
    // This code runs if the camera access is successful
    console.log("Successfully accessed camera and microphone.");
    addVideoStream(myVideo, stream);

    myPeer.on('call', call => {
        call.answer(stream);
        const video = document.createElement('video');
        call.on('stream', userVideoStream => {
            addVideoStream(video, userVideoStream);
        });
    });

    socket.on('user-connected', userId => {
        console.log("User connected: " + userId);
        setTimeout(() => {
            connectToNewUser(userId, stream);
        }, 1000);
    });
}).catch(err => {
    // This code runs if camera access fails
    console.error("Failed to get local stream", err);
    alert(`Error accessing camera/microphone: ${err.name}\n\nCheck browser permissions and ensure no other app is using the camera.`);
});
// End of updated section

socket.on('user-disconnected', userId => {
    if (peers[userId]) {
        peers[userId].close();
    }
});

myPeer.on('open', id => {
    document.getElementById('create-btn').addEventListener('click', () => {
        const roomId = Math.random().toString(36).substring(2, 8);
        alert(`Your room code is: ${roomId}`);
        socket.emit('join-room', roomId, id);
    });

    document.getElementById('join-btn').addEventListener('click', () => {
        const roomId = document.getElementById('room-id').value;
        if (roomId) {
            socket.emit('join-room', roomId, id);
        } else {
            alert("Please enter a room code.");
        }
    });
});

function connectToNewUser(userId, stream) {
    const call = myPeer.call(userId, stream);
    const video = document.createElement('video');
    call.on('stream', userVideoStream => {
        addVideoStream(video, userVideoStream);
    });
    call.on('close', () => {
        video.remove();
    });

    peers[userId] = call;
}

function addVideoStream(video, stream) {
    video.srcObject = stream;
    video.addEventListener('loadedmetadata', () => {
        video.play();
    });
    videoGrid.append(video);
}