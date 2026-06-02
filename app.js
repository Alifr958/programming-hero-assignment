/**
 * Alif's QuizWeb - Application Controller
 */

// API Configuration
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

// Application State
const state = {
    apiKey: "",
    quiz: {
        topic: "",
        count: 10,
        difficulty: "Medium",
        enableTimer: true,
        showFeedback: true,
        questions: [], // generated questions
        currentIndex: 0,
        score: 0,
        userAnswers: [], // stores index of selected option or null
        startTime: null,
        endTime: null,
        timerInterval: null,
        timeLeft: 30
    }
};

// Loading Screen messages
const LOADING_MESSAGES = [
    "Consulting the digital oracle...",
    "Drafting challenging questions...",
    "Formulating ingenious wrong options...",
    "Polishing detailed explanations...",
    "Stitch-welding the knowledge modules...",
    "Double-checking quiz facts..."
];
let loadingMessageInterval = null;

// DOM Elements Cache
const elements = {
    btnChangeKey: document.getElementById("btn-change-key"),
    btnThemeToggle: document.getElementById("btn-theme-toggle"),
    iconSun: document.getElementById("icon-sun"),
    iconMoon: document.getElementById("icon-moon"),
    themeText: document.getElementById("theme-text"),
    
    // Screens
    screenApi: document.getElementById("screen-api"),
    screenSetup: document.getElementById("screen-setup"),
    screenLoading: document.getElementById("screen-loading"),
    screenQuiz: document.getElementById("screen-quiz"),
    screenResults: document.getElementById("screen-results"),
    
    // API Screen
    btnValidate: document.getElementById("btn-validate"),
    inputApiKey: document.getElementById("input-api-key"),
    btnToggleKey: document.getElementById("btn-toggle-key"),
    iconEye: document.getElementById("icon-eye"),
    iconEyeOff: document.getElementById("icon-eye-off"),
    
    // Setup Screen
    inputTopic: document.getElementById("input-topic"),
    suggestionChips: document.querySelectorAll(".suggestion-chip"),
    btnCounts: document.querySelectorAll(".btn-count"),
    diffRadios: document.getElementsByName("difficulty"),
    toggleTimer: document.getElementById("toggle-timer"),
    toggleFeedback: document.getElementById("toggle-feedback"),
    btnGenerate: document.getElementById("btn-generate"),
    
    // Loading Screen
    loadingMessage: document.getElementById("loading-message"),
    
    // Quiz Screen
    progressText: document.getElementById("quiz-progress-text"),
    scoreBadge: document.getElementById("quiz-score-badge"),
    progressBar: document.getElementById("quiz-progress-bar"),
    timerContainer: document.getElementById("timer-container"),
    timerBar: document.getElementById("timer-bar"),
    questionText: document.getElementById("question-text"),
    optionsContainer: document.getElementById("options-container"),
    feedbackExplanation: document.getElementById("feedback-explanation"),
    feedbackIcon: document.getElementById("feedback-icon"),
    feedbackTitle: document.getElementById("feedback-title"),
    feedbackText: document.getElementById("feedback-text"),
    btnNext: document.getElementById("btn-next"),
    
    // Results Screen
    scoreProgress: document.getElementById("score-wheel-progress"),
    resultsScore: document.getElementById("results-score"),
    resultsPercent: document.getElementById("results-percent"),
    statTopic: document.getElementById("stat-topic"),
    statTime: document.getElementById("stat-time"),
    statAccuracy: document.getElementById("stat-accuracy"),
    statDifficulty: document.getElementById("stat-difficulty"),
    resultsHeadline: document.getElementById("results-headline"),
    resultsMessage: document.getElementById("results-message"),
    reviewList: document.getElementById("review-list"),
    btnRestart: document.getElementById("btn-restart"),
    btnEditSettings: document.getElementById("btn-edit-settings"),
    
    // Toast
    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toast-message")
};

// Initial Load
document.addEventListener("DOMContentLoaded", () => {
    initApp();
    setupEventListeners();
});

// App Initialization
function initApp() {
    // Initialize Theme
    const savedTheme = localStorage.getItem("alif_quizweb_theme") || "dark";
    applyTheme(savedTheme);

    // Clear any previously stored key to ensure security and session-only keys
    localStorage.removeItem("alif_quizweb_api_key");
    localStorage.removeItem("quizspark_api_key"); // clean up old key if exists
    state.apiKey = "";
    elements.inputApiKey.value = "";
    elements.btnChangeKey.classList.add("hidden");
    
    // Always start on API Screen, then click proceed
    showScreen("screen-api");
}

// Apply Theme helper
function applyTheme(theme) {
    if (theme === "light") {
        document.body.classList.add("light-theme");
        elements.iconSun.classList.add("hidden");
        elements.iconMoon.classList.remove("hidden");
        elements.themeText.textContent = "Dark Mode";
    } else {
        document.body.classList.remove("light-theme");
        elements.iconSun.classList.remove("hidden");
        elements.iconMoon.classList.add("hidden");
        elements.themeText.textContent = "Light Mode";
    }
    localStorage.setItem("alif_quizweb_theme", theme);
}

// Setup Event Handlers
function setupEventListeners() {
    // Theme Toggle Handler
    elements.btnThemeToggle.addEventListener("click", () => {
        const isCurrentlyLight = document.body.classList.contains("light-theme");
        applyTheme(isCurrentlyLight ? "dark" : "light");
    });

    // Header API Key Control
    elements.btnChangeKey.addEventListener("click", () => {
        showScreen("screen-api");
    });

    // Toggle API Key Visibility
    elements.btnToggleKey.addEventListener("click", () => {
        const isPassword = elements.inputApiKey.type === "password";
        elements.inputApiKey.type = isPassword ? "text" : "password";
        if (isPassword) {
            elements.iconEye.classList.remove("hidden");
            elements.iconEyeOff.classList.add("hidden");
        } else {
            elements.iconEye.classList.add("hidden");
            elements.iconEyeOff.classList.remove("hidden");
        }
    });

    // Validate and proceed on API Key button click
    elements.btnValidate.addEventListener("click", async () => {
        const key = elements.inputApiKey.value.trim();
        if (!key) {
            showToast("Please enter an API Key first.", "error");
            return;
        }

        // Fast-path: if the key matches the active key in state, proceed immediately
        if (state.apiKey === key && key !== "") {
            showScreen("screen-setup");
            return;
        }

        showLoader(true, "Validating API Key with Gemini...");
        const isValid = await validateApiKey(key);
        showLoader(false);

        if (isValid) {
            state.apiKey = key;
            showToast("API Key validated successfully!", "success");
            elements.btnChangeKey.classList.remove("hidden");
            showScreen("screen-setup");
        } else {
            showToast("Invalid Gemini API key. Please check and try again.", "error");
        }
    });

    // Support submitting by pressing Enter key on the API input
    elements.inputApiKey.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            elements.btnValidate.click();
        }
    });

    // Suggestion Chips Click
    elements.suggestionChips.forEach(chip => {
        chip.addEventListener("click", () => {
            elements.suggestionChips.forEach(c => c.classList.remove("active"));
            chip.classList.add("active");
            elements.inputTopic.value = chip.textContent;
        });
    });

    // Deactivate suggestion chips if user types a custom topic
    elements.inputTopic.addEventListener("input", () => {
        elements.suggestionChips.forEach(c => c.classList.remove("active"));
    });

    // Number of Questions count select buttons
    elements.btnCounts.forEach(btn => {
        btn.addEventListener("click", () => {
            elements.btnCounts.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            state.quiz.count = parseInt(btn.dataset.count, 10);
        });
    });

    // Generate Quiz button click
    elements.btnGenerate.addEventListener("click", async () => {
        const topic = elements.inputTopic.value.trim();
        if (!topic) {
            showToast("Please enter or select a topic first.", "error");
            elements.inputTopic.focus();
            return;
        }
        
        state.quiz.topic = topic;
        
        // Grab Selected Difficulty
        let diff = "Medium";
        for (const radio of elements.diffRadios) {
            if (radio.checked) {
                diff = radio.value;
                break;
            }
        }
        state.quiz.difficulty = diff;
        state.quiz.enableTimer = elements.toggleTimer.checked;
        state.quiz.showFeedback = elements.toggleFeedback.checked;

        await startQuizGeneration();
    });

    // Quiz action: Next Question
    elements.btnNext.addEventListener("click", () => {
        goToNextQuestion();
    });

    // Results screen action: Restart same settings or back to settings
    elements.btnRestart.addEventListener("click", async () => {
        await startQuizGeneration();
    });

    elements.btnEditSettings.addEventListener("click", () => {
        showScreen("screen-setup");
    });
}

// Router for Screens
function showScreen(screenId) {
    const screens = [
        elements.screenApi,
        elements.screenSetup,
        elements.screenLoading,
        elements.screenQuiz,
        elements.screenResults
    ];
    
    screens.forEach(screen => {
        if (screen.id === screenId) {
            screen.classList.add("active");
        } else {
            screen.classList.remove("active");
        }
    });
}

// Show/Hide Inline Spinner (for API Verification)
function showLoader(show, text = "") {
    if (show) {
        elements.screenLoading.querySelector(".loading-title").textContent = text;
        showScreen("screen-loading");
    }
}

// Toast Notifications helper
function showToast(message, type = "error") {
    elements.toastMessage.textContent = message;
    elements.toast.className = `toast toast-${type}`;
    elements.toast.classList.remove("hidden");
    
    setTimeout(() => {
        elements.toast.classList.add("hidden");
    }, 4000);
}

// Validate Gemini API Key
async function validateApiKey(key) {
    try {
        const url = `${GEMINI_API_URL}?key=${key}`;
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                contents: [{ parts: [{ text: "Respond with the word: OK" }] }]
            })
        });
        
        return response.ok;
    } catch (e) {
        console.error("API Key Validation error:", e);
        return false;
    }
}

// Start Quiz Generation Flow
async function startQuizGeneration() {
    showScreen("screen-loading");
    elements.screenLoading.querySelector(".loading-title").textContent = "Generating Your Quiz...";
    
    // Cycle loading sub-messages
    let messageIdx = 0;
    elements.loadingMessage.textContent = LOADING_MESSAGES[messageIdx];
    loadingMessageInterval = setInterval(() => {
        messageIdx = (messageIdx + 1) % LOADING_MESSAGES.length;
        elements.loadingMessage.textContent = LOADING_MESSAGES[messageIdx];
    }, 2500);

    try {
        const questions = await fetchQuestionsFromGemini(
            state.apiKey,
            state.quiz.topic,
            state.quiz.count,
            state.quiz.difficulty
        );
        
        clearInterval(loadingMessageInterval);
        
        if (questions && questions.length > 0) {
            state.quiz.questions = questions;
            startQuizSession();
        } else {
            showScreen("screen-setup");
            showToast("Failed to generate quiz questions. Try a different topic.", "error");
        }
    } catch (e) {
        clearInterval(loadingMessageInterval);
        showScreen("screen-setup");
        showToast(e.message || "An unexpected error occurred during quiz generation.", "error");
    }
}

// Generate Questions via Gemini API Structured JSON
async function fetchQuestionsFromGemini(key, topic, count, difficulty) {
    const prompt = `Generate a multiple choice quiz about the topic: "${topic}".
Generate exactly ${count} questions.
Difficulty: ${difficulty}.

Return the quiz strictly formatted as a JSON array of objects. Each question object in the array must contain:
1. "question": string - The question text.
2. "options": array of exactly 4 strings - The four choices.
3. "correctAnswerIndex": integer (0, 1, 2, or 3) - The zero-based index of the correct answer.
4. "explanation": string - A brief explanation (1-2 sentences) of why the correct option is correct.

Ensure the questions are intellectually challenging, contextually correct, and formatted strictly in JSON matching the specified schema.`;

    const requestBody = {
        contents: [{
            parts: [{ text: prompt }]
        }],
        generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
                type: "ARRAY",
                items: {
                    type: "OBJECT",
                    properties: {
                        question: { type: "STRING" },
                        options: {
                            type: "ARRAY",
                            items: { type: "STRING" },
                            minItems: 4,
                            maxItems: 4
                        },
                        correctAnswerIndex: { type: "INTEGER" },
                        explanation: { type: "STRING" }
                    },
                    required: ["question", "options", "correctAnswerIndex", "explanation"]
                }
            }
        }
    };

    const url = `${GEMINI_API_URL}?key=${key}`;
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errMsg = errorData.error?.message || `HTTP ${response.status}`;
        throw new Error(`Gemini API Error: ${errMsg}`);
    }

    const data = await response.json();
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!generatedText) {
        throw new Error("Received an empty response from Gemini API.");
    }

    try {
        const quizData = JSON.parse(generatedText.trim());
        if (!Array.isArray(quizData)) {
            throw new Error("API did not return a valid list format.");
        }
        return quizData;
    } catch (e) {
        console.error("JSON parse error on Gemini content:", generatedText, e);
        throw new Error("Failed to parse the generated quiz data correctly. Please retry.");
    }
}

// Start Active Quiz Session
function startQuizSession() {
    state.quiz.currentIndex = 0;
    state.quiz.score = 0;
    state.quiz.userAnswers = [];
    state.quiz.startTime = new Date();
    
    elements.scoreBadge.textContent = `Score: 0`;
    
    showScreen("screen-quiz");
    renderCurrentQuestion();
}

// Display current question
function renderCurrentQuestion() {
    const currentQ = state.quiz.questions[state.quiz.currentIndex];
    
    // Clean states
    elements.feedbackExplanation.classList.add("hidden");
    elements.feedbackExplanation.classList.remove("is-correct", "is-incorrect");
    elements.btnNext.classList.add("hidden");
    elements.btnNext.disabled = true;

    // Timer display
    if (state.quiz.enableTimer) {
        elements.timerContainer.classList.remove("hidden");
        startTimer();
    } else {
        elements.timerContainer.classList.add("hidden");
    }

    // Set Text Values
    elements.progressText.textContent = `Question ${state.quiz.currentIndex + 1} of ${state.quiz.questions.length}`;
    elements.questionText.textContent = currentQ.question;
    
    // Hide score badge in Exam Mode (Immediate Feedback turned off)
    if (state.quiz.showFeedback) {
        elements.scoreBadge.classList.remove("hidden");
        elements.scoreBadge.textContent = `Score: ${state.quiz.score}`;
    } else {
        elements.scoreBadge.classList.add("hidden");
    }
    
    // Progress Bar
    const progressPercent = ((state.quiz.currentIndex) / state.quiz.questions.length) * 100;
    elements.progressBar.style.width = `${progressPercent}%`;

    // Options Rendering
    elements.optionsContainer.innerHTML = "";
    currentQ.options.forEach((option, idx) => {
        const letter = String.fromCharCode(65 + idx); // A, B, C, D
        
        const btn = document.createElement("button");
        btn.className = "option-item";
        btn.innerHTML = `
            <span class="option-letter">${letter}</span>
            <span class="option-text">${escapeHtml(option)}</span>
        `;
        
        btn.addEventListener("click", () => selectAnswer(idx));
        elements.optionsContainer.appendChild(btn);
    });
}

// Timer Logic
function startTimer() {
    clearInterval(state.quiz.timerInterval);
    state.quiz.timeLeft = 30;
    
    updateTimerUI();
    
    state.quiz.timerInterval = setInterval(() => {
        state.quiz.timeLeft--;
        updateTimerUI();
        
        if (state.quiz.timeLeft <= 0) {
            clearInterval(state.quiz.timerInterval);
            timeOutAnswer();
        }
    }, 1000);
}

function updateTimerUI() {
    const percentage = (state.quiz.timeLeft / 30) * 100;
    elements.timerBar.style.width = `${percentage}%`;
    
    if (state.quiz.timeLeft <= 8) {
        elements.timerBar.classList.add("warning");
    } else {
        elements.timerBar.classList.remove("warning");
    }
}

// Select Answer Action
function selectAnswer(selectedIndex) {
    clearInterval(state.quiz.timerInterval);
    
    const currentQ = state.quiz.questions[state.quiz.currentIndex];
    const isCorrect = selectedIndex === currentQ.correctAnswerIndex;
    
    state.quiz.userAnswers.push(selectedIndex);
    
    if (isCorrect) {
        state.quiz.score++;
        if (state.quiz.showFeedback) {
            elements.scoreBadge.textContent = `Score: ${state.quiz.score}`;
        }
    }

    // Highlight choices
    const optionButtons = elements.optionsContainer.querySelectorAll(".option-item");
    optionButtons.forEach((btn, idx) => {
        btn.disabled = true;
        if (state.quiz.showFeedback) {
            if (idx === currentQ.correctAnswerIndex) {
                btn.classList.add("correct");
            } else if (idx === selectedIndex) {
                btn.classList.add("incorrect");
            }
        } else {
            if (idx === selectedIndex) {
                btn.classList.add("selected");
            }
        }
    });

    // Toggle immediate explanation if configured
    if (state.quiz.showFeedback) {
        elements.feedbackExplanation.classList.remove("hidden");
        
        if (isCorrect) {
            elements.feedbackExplanation.classList.add("is-correct");
            elements.feedbackIcon.textContent = "✨";
            elements.feedbackTitle.textContent = "Correct!";
        } else {
            elements.feedbackExplanation.classList.add("is-incorrect");
            elements.feedbackIcon.textContent = "❌";
            elements.feedbackTitle.textContent = "Incorrect";
        }
        elements.feedbackText.innerHTML = `<strong>Explanation:</strong> ${currentQ.explanation}`;
    }

    // Prepare next
    elements.btnNext.classList.remove("hidden");
    elements.btnNext.disabled = false;
}

// Handle time runout
function timeOutAnswer() {
    const currentQ = state.quiz.questions[state.quiz.currentIndex];
    state.quiz.userAnswers.push(null); // Indicates timeout

    // Disable all options and show correct answer (if feedback enabled)
    const optionButtons = elements.optionsContainer.querySelectorAll(".option-item");
    optionButtons.forEach((btn, idx) => {
        btn.disabled = true;
        if (state.quiz.showFeedback && idx === currentQ.correctAnswerIndex) {
            btn.classList.add("correct");
        }
    });

    if (state.quiz.showFeedback) {
        elements.feedbackExplanation.classList.remove("hidden");
        elements.feedbackExplanation.classList.add("is-incorrect");
        elements.feedbackIcon.textContent = "⏱️";
        elements.feedbackTitle.textContent = "Time's Up!";
        elements.feedbackText.innerHTML = `<strong>Explanation:</strong> ${currentQ.explanation}`;
    }

    elements.btnNext.classList.remove("hidden");
    elements.btnNext.disabled = false;
}

// Advance Quiz Screen or Finish
function goToNextQuestion() {
    state.quiz.currentIndex++;
    
    if (state.quiz.currentIndex < state.quiz.questions.length) {
        renderCurrentQuestion();
    } else {
        finishQuiz();
    }
}

// Finish Quiz & Show Results Dashboard
function finishQuiz() {
    state.quiz.endTime = new Date();
    clearInterval(state.quiz.timerInterval);
    
    // Calculations
    const totalQuestions = state.quiz.questions.length;
    const score = state.quiz.score;
    const percent = Math.round((score / totalQuestions) * 100);
    
    // Time format
    const totalTimeMs = state.quiz.endTime - state.quiz.startTime;
    const minutes = Math.floor(totalTimeMs / 60000);
    const seconds = Math.floor((totalTimeMs % 60000) / 1000);
    const timeFormatted = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;

    // Render Main Stats
    elements.resultsScore.textContent = `${score}/${totalQuestions}`;
    elements.resultsPercent.textContent = `${percent}%`;
    elements.statTopic.textContent = state.quiz.topic;
    elements.statTime.textContent = timeFormatted;
    elements.statAccuracy.textContent = `${percent}%`;
    elements.statDifficulty.textContent = state.quiz.difficulty;

    // Progress Wheel Arc length (2 * PI * R) = 2 * 3.14159 * 40 ≈ 251.2
    const circumference = 251.2;
    const strokeDashoffset = circumference - (percent / 100) * circumference;
    elements.scoreProgress.style.strokeDashoffset = strokeDashoffset;

    // Motivational Banner text
    let headline = "Keep Learning!";
    let message = "Try another test to build your proficiency.";
    if (percent === 100) {
        headline = "Flawless Victory! 🏆";
        message = "You got a perfect score. You are a absolute subject expert.";
    } else if (percent >= 80) {
        headline = "Magnificent! ✨";
        message = "You have demonstrated excellent knowledge and skills.";
    } else if (percent >= 50) {
        headline = "Great Attempt! 👍";
        message = "You hold a good foundational understanding. Review gaps below.";
    }
    
    elements.resultsHeadline.textContent = headline;
    elements.resultsMessage.textContent = message;

    // Populate Detailed Review Accordion list
    renderReviewBreakdown();

    showScreen("screen-results");
}

// Populate Results detailed breakdown list
function renderReviewBreakdown() {
    elements.reviewList.innerHTML = "";
    
    state.quiz.questions.forEach((q, qIdx) => {
        const userSelection = state.quiz.userAnswers[qIdx];
        const isCorrect = userSelection === q.correctAnswerIndex;
        
        const item = document.createElement("div");
        item.className = "review-item";
        
        const badgeClass = isCorrect ? "correct" : "incorrect";
        const badgeLabel = userSelection === null ? "TIMEOUT" : (isCorrect ? "CORRECT" : "WRONG");
        
        item.innerHTML = `
            <div class="review-header">
                <span class="review-q-text">${qIdx + 1}. ${escapeHtml(q.question)}</span>
                <div style="display: flex; align-items: center; gap: 0.5rem;">
                    <span class="review-badge ${badgeClass}">${badgeLabel}</span>
                    <svg class="review-chevron" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                </div>
            </div>
            <div class="review-body">
                <div class="review-choices">
                    ${q.options.map((opt, oIdx) => {
                        let specClass = "";
                        let choiceIcon = "";
                        
                        if (oIdx === q.correctAnswerIndex) {
                            specClass = "correct-choice";
                            choiceIcon = "✓";
                        } else if (oIdx === userSelection) {
                            specClass = "selected-wrong";
                            choiceIcon = "✗";
                        }
                        
                        return `
                            <div class="review-choice ${specClass}">
                                <span><strong>${String.fromCharCode(65 + oIdx)}.</strong> ${escapeHtml(opt)}</span>
                                ${choiceIcon ? `<span style="font-weight: 700;">${choiceIcon}</span>` : ""}
                            </div>
                        `;
                    }).join("")}
                </div>
                <div class="review-explanation-text">
                    <strong>Explanation:</strong> ${escapeHtml(q.explanation)}
                </div>
            </div>
        `;

        // Toggle Accordion functionality
        item.querySelector(".review-header").addEventListener("click", () => {
            item.classList.toggle("open");
        });

        elements.reviewList.appendChild(item);
    });
}

// Utility function to escape HTML special chars to prevent XSS issues in questions
function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
