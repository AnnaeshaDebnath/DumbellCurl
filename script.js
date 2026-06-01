const videoElement = document.getElementById('webcam');
const canvasElement = document.getElementById('output-canvas');
const canvasCtx = canvasElement.getContext('2d');

const scoreDisplay = document.getElementById('score');
const timerDisplay = document.getElementById('timer');
const startBtn = document.getElementById('start-btn');
const screenMsg = document.getElementById('screen-msg');

let score = 0;
let timeLeft = 120; // Updated countdown limit to 120 seconds
let gameActive = false;
let countdownInterval = null;

// Gym Repetition State Machine Tracker
let curlState = "down"; 

function resizeCanvas() {
    canvasElement.width = window.innerWidth;
    canvasElement.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Initialize MediaPipe Body Pose Tracking
const pose = new Pose({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
});

pose.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});

pose.onResults((results) => {
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

    if (results.poseLandmarks) {
        const landmarks = results.poseLandmarks;

        // Arm skeleton connections: Shoulder-Elbow, Elbow-Wrist
        const armConnections = [
            [11, 13], [13, 15],
            [12, 14], [14, 16]
        ];

        armConnections.forEach(([startIdx, endIdx]) => {
            const start = landmarks[startIdx];
            const end = landmarks[endIdx];
            
            if (start.visibility > 0.5 && end.visibility > 0.5) {
                canvasCtx.beginPath();
                canvasCtx.moveTo(start.x * canvasElement.width, start.y * canvasElement.height);
                canvasCtx.lineTo(end.x * canvasElement.width, end.y * canvasElement.height);
                canvasCtx.strokeStyle = '#00ffcc'; 
                canvasCtx.lineWidth = 6;
                canvasCtx.stroke();
            }
        });

        // Joint highlight points
        [13, 14, 15, 16].forEach(idx => {
            const joint = landmarks[idx];
            if (joint.visibility > 0.5) {
                canvasCtx.beginPath();
                canvasCtx.arc(joint.x * canvasElement.width, joint.y * canvasElement.height, 8, 0, 2 * Math.PI);
                canvasCtx.fillStyle = '#ff3e3e'; 
                canvasCtx.fill();
            }
        });

        if (!gameActive) return;

        // vertical lift evaluation tracking
        const leftWrist = landmarks[15];
        const rightWrist = landmarks[16];
        const leftElbow = landmarks[13];
        const rightElbow = landmarks[14];

        // Track whichever arm is cleaner inside the camera window
        const wrist = (leftWrist.visibility > rightWrist.visibility) ? leftWrist : rightWrist;
        const elbow = (leftWrist.visibility > rightWrist.visibility) ? leftElbow : rightElbow;

        if (wrist.visibility > 0.5 && elbow.visibility > 0.5) {
            const wristY = wrist.y;
            const elbowY = elbow.y;

            // Lifted Up: Wrist moves above the elbow line coordinate bounds
            if (wristY < (elbowY - 0.05)) {
                curlState = "up";
            } 
            // Dropped Down: Wrist returns below the elbow line
            else if (wristY > (elbowY + 0.05)) {
                if (curlState === "up") {
                    score++; 
                    scoreDisplay.textContent = score;
                    checkWinCondition();
                }
                curlState = "down";
            }
        }
    }
});

const camera = new Camera(videoElement, {
    onFrame: async () => {
        await pose.send({ image: videoElement });
    },
    width: 640,
    height: 480
});
camera.start();

// Game Control Handlers
startBtn.addEventListener('click', () => {
    score = 0;
    timeLeft = 120; // Reset tracking variable back to 120s on restart
    curlState = "down";
    scoreDisplay.textContent = score;
    timerDisplay.textContent = timeLeft;
    
    startBtn.disabled = true;
    showMessage("GO! ⚡", "#00ffcc");
    
    setTimeout(() => {
        screenMsg.style.display = 'none';
        gameActive = true;
        startTimer();
    }, 1000);
});

function startTimer() {
    countdownInterval = setInterval(() => {
        timeLeft--;
        timerDisplay.textContent = timeLeft;
        if (timeLeft <= 0) endGame(false);
    }, 1000);
}

function checkWinCondition() {
    if (score >= 67) endGame(true);
}

function endGame(isWin) {
    gameActive = false;
    clearInterval(countdownInterval);
    startBtn.disabled = false;

    if (isWin) {
        showMessage("CHALLENGE PASSED! 🤡👹", "#00ffcc");
    } else {
        showMessage("GAME OVER! ❌", "#ff3e3e");
    }
}

function showMessage(text, color) {
    screenMsg.textContent = text;
    screenMsg.style.color = color;
    screenMsg.style.display = 'block';
}