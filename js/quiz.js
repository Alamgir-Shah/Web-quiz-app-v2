// ==========================================
// 0. 12-THEME CONTROLLER, TIME CALCULATOR & KEYBOARD SHORTCUTS
// ==========================================
const QUIZ_THEMES = {
    "cyber-cyan": "Cyber Cyan",
    "emerald-mint": "Emerald Mint",
    "royal-purple": "Royal Purple",
    "crimson-sunset": "Crimson Sunset",
    "golden-amber": "Golden Amber",
    "midnight-blue": "Midnight Blue",
    "neon-pink": "Neon Pink",
    "arctic-light": "Arctic Light",
    "forest-jade": "Forest Jade",
    "solar-orange": "Solar Orange",
    "oceanic-teal": "Oceanic Teal",
    "obsidian-rose": "Obsidian Rose"
};

let selectedQuizMcqCount = 10;

function applyQuizTheme(themeKey) {
    const validKey = QUIZ_THEMES[themeKey] ? themeKey : "cyber-cyan";
    document.documentElement.setAttribute("data-theme", validKey);
    localStorage.setItem("quiz_app_theme", validKey);

    const labelEl = document.getElementById("current-theme-label");
    if (labelEl) {
        labelEl.textContent = `🎨 Theme: ${QUIZ_THEMES[validKey]}`;
    }

    document.querySelectorAll(".theme-option").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.theme === validKey);
    });
}

function formatTotalSeconds(totalSecs) {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m 00s`;
}

function updateQuizConfigTimeDisplay() {
    const countSelect = document.getElementById("quiz-mcq-count");
    const displayEl = document.getElementById("quiz-total-time-display");
    if (!countSelect || !displayEl) return;

    const count = Math.min(30, Math.max(5, parseInt(countSelect.value, 10) || 10));
    selectedQuizMcqCount = count;
    displayEl.textContent = `Total: ${formatTotalSeconds(count * 45)}`;
}

document.addEventListener("DOMContentLoaded", () => {
    const savedTheme = localStorage.getItem("quiz_app_theme") || "cyber-cyan";
    applyQuizTheme(savedTheme);

    const selectorBtn = document.getElementById("theme-selector-btn");
    const dropdownMenu = document.getElementById("theme-dropdown-menu");

    if (selectorBtn && dropdownMenu) {
        selectorBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const isOpen = dropdownMenu.classList.toggle("open");
            selectorBtn.setAttribute("aria-expanded", String(isOpen));
        });

        dropdownMenu.querySelectorAll(".theme-option").forEach(optBtn => {
            optBtn.addEventListener("click", () => {
                applyQuizTheme(optBtn.dataset.theme);
                dropdownMenu.classList.remove("open");
                selectorBtn.setAttribute("aria-expanded", "false");
            });
        });

        document.addEventListener("click", (e) => {
            if (!dropdownMenu.contains(e.target) && e.target !== selectorBtn) {
                dropdownMenu.classList.remove("open");
                selectorBtn.setAttribute("aria-expanded", "false");
            }
        });
    }

    const mcqCountSelect = document.getElementById("quiz-mcq-count");
    if (mcqCountSelect) {
        mcqCountSelect.addEventListener("change", updateQuizConfigTimeDisplay);
        updateQuizConfigTimeDisplay();
    }
});

document.addEventListener("keydown", (e) => {
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    const activeScreen = document.querySelector(".screen.active");
    if (!activeScreen) return;

    if (activeScreen.id === "screen-main") {
        if (e.key === "1") openSubjectSelect("quiz");
        else if (e.key === "2" && typeof openStudentAIGenerator === "function") openStudentAIGenerator();
        else if (e.key === "3") openHighScores();
        else if (e.key === "4") openAdminLogin();
        else if (e.key === "5") exitSystem();
    } else if (activeScreen.id === "screen-instructions") {
        if (e.key === "Enter") {
            e.preventDefault();
            confirmAndStartQuiz();
        }
    } else if (activeScreen.id === "screen-quiz") {
        const keyUpper = e.key.toUpperCase();
        if (["A", "B", "C", "D"].includes(keyUpper)) {
            const optBtn = document.getElementById(`opt-btn-${keyUpper}`);
            if (optBtn && !optBtn.disabled) {
                optBtn.click();
            }
        }
    }
});

// ==========================================
// 1. SUBJECT SELECTION & RETAKE CHECK
// ==========================================
function openSubjectSelect(flow) {
    currentFlow = flow;
    hideAlert("subject-alert");

    const nameBox = document.getElementById("student-name-box");
    const configPanel = document.getElementById("quiz-config-panel");
    const title = document.getElementById("subject-screen-title");
    const listDiv = document.getElementById("subject-buttons-list");
    listDiv.innerHTML = "";

    if (flow === "quiz") {
        title.textContent = "START QUIZ - SELECT SUBJECT";
        nameBox.style.display = "block";
        if (configPanel) configPanel.style.display = "block";
        const savedName = localStorage.getItem("cpp_quiz_student_name") || "";
        document.getElementById("student-name").value = savedName;
        updateQuizConfigTimeDisplay();
    } else {
        title.textContent = "SELECT SUBJECT";
        nameBox.style.display = "none";
        if (configPanel) configPanel.style.display = "none";
    }

    const options = flow === "quiz" ? [...SUBJECTS, "All Subjects"] : SUBJECTS;

    options.forEach((sub, idx) => {
        const btn = document.createElement("button");
        btn.className = "btn";
        const label = sub === "All Subjects" ? "All Subjects (Random Mix)" : sub;
        btn.innerHTML = `<span class="num">${idx + 1}.</span> ${escapeHTML(label)}`;
        btn.onclick = () => handleSubjectChoice(sub, btn);
        listDiv.appendChild(btn);
    });

    if (flow === "quiz") {
        const aiBtn = document.createElement("button");
        aiBtn.className = "btn menu-card-ai";
        aiBtn.innerHTML = `<span class="num">${options.length + 1}.</span> ✨ Quiz with AI`;
        aiBtn.onclick = () => {
            const typedName = document.getElementById("student-name").value.trim();
            if (typedName) {
                localStorage.setItem("cpp_quiz_student_name", typedName);
            }
            if (typeof openStudentAIGenerator === "function") {
                openStudentAIGenerator();
            }
        };
        listDiv.appendChild(aiBtn);
    }

    showScreen("screen-subject");
}
async function handleSubjectChoice(subject, clickedBtn) {
    if (currentFlow === "quiz") {
        const nameVal = document.getElementById("student-name").value.trim();
        if (!nameVal) {
            return showAlert("subject-alert", "[!] Please enter your name before selecting a subject!", "error");
        }

        const countSelect = document.getElementById("quiz-mcq-count");
        if (countSelect) {
            selectedQuizMcqCount = Math.min(30, Math.max(5, parseInt(countSelect.value, 10) || 10));
        }

        studentName = nameVal;
        localStorage.setItem("cpp_quiz_student_name", studentName);
        activeSubject = subject;
        hideAlert("subject-alert");

        const origHTML = clickedBtn.innerHTML;
        clickedBtn.disabled = true;
        clickedBtn.innerHTML = `<span class="num">...</span> Checking previous records...`;

        try {
            const { data, error } = await db
                .from("quiz_results")
                .select("*")
                .eq("user_token", USER_TOKEN)
                .eq("subject", subject)
                .limit(1);

            clickedBtn.disabled = false;
            clickedBtn.innerHTML = origHTML;

            if (error) throw error;

            if (data && data.length > 0) {
                openRetakeModal(data[0], subject);
            } else {
                isRetakeOverwrite = false;
                openInstructionsScreen(subject);
            }
        } catch (err) {
            clickedBtn.disabled = false;
            clickedBtn.innerHTML = origHTML;
            showAlert("subject-alert", "[!] Connection Error: Unable to check records. Please check your internet.", "error");
        }
    } else if (currentFlow === "admin-add") {
        activeSubject = subject;
        openAddQuestionForm(subject);
    } else if (currentFlow === "admin-view") {
        activeSubject = subject;
        await openViewQuestionsScreen(subject);
    } else if (currentFlow === "admin-delete") {
        activeSubject = subject;
        await openDeleteQuestionsScreen(subject);
    }
}

function openInstructionsScreen(subject) {
    pendingQuizSubject = subject;
    const count = Math.min(30, Math.max(5, selectedQuizMcqCount || 10));
    const totalTimeStr = formatTotalSeconds(count * 45);

    document.getElementById("inst-candidate-name").textContent = studentName;
    document.getElementById("inst-subject-name").textContent = subject === "All Subjects" ? "All Subjects (Random Mix)" : subject;

    const instCountEl = document.getElementById("inst-question-count");
    if (instCountEl) instCountEl.textContent = `${count} MCQs`;

    const instTimeEl = document.getElementById("inst-time-limit");
    if (instTimeEl) instTimeEl.textContent = `45s / MCQ (${totalTimeStr})`;

    showScreen("screen-instructions");
}

async function confirmAndStartQuiz() {
    const startBtn = document.getElementById("btn-confirm-start-quiz");
    startBtn.disabled = true;
    startBtn.innerHTML = "Starting...";
    await startQuizSession(pendingQuizSubject);
    startBtn.disabled = false;
    startBtn.innerHTML = "Start Quiz Now ▶";
}

function openRetakeModal(prevRecord, subject) {
    const infoDiv = document.getElementById("retake-prev-info");
    infoDiv.innerHTML = `
        <strong>Subject:</strong> ${escapeHTML(subject)}<br>
        <strong>Student Name:</strong> ${escapeHTML(prevRecord.student_name)}<br>
        <strong>Previous Marks:</strong> ${escapeHTML(prevRecord.marks)} (${escapeHTML(prevRecord.percentage)}) &bull; Grade: <strong>${escapeHTML(prevRecord.grade)}</strong><br>
        <strong>Attempted On:</strong> ${formatDateTime(prevRecord.created_at)}
    `;

    const confirmBtn = document.getElementById("btn-confirm-retake");
    confirmBtn.onclick = async () => {
        closeRetakeModal();
        isRetakeOverwrite = true;
        await startQuizSession(subject);
    };

    document.getElementById("retake-modal").classList.add("active");
}

function closeRetakeModal() {
    document.getElementById("retake-modal").classList.remove("active");
}

// ==========================================
// 2. QUIZ ENGINE & TIMER LOGIC
// ==========================================
function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

async function startQuizSession(subject) {
    const customAll = await fetchAllCustomQuestions();
    const desiredCount = Math.min(30, Math.max(5, selectedQuizMcqCount || 10));

    if (subject === "All Subjects") {
        let combinedPool = [];
        SUBJECTS.forEach(sub => {
            combinedPool = [
                ...combinedPool,
                ...DEFAULT_QUESTIONS[sub],
                ...customAll.filter(q => q.subject === sub)
            ];
        });
        quizQuestions = shuffleArray(combinedPool).slice(0, desiredCount);
    } else {
        const pool = [
            ...DEFAULT_QUESTIONS[subject],
            ...customAll.filter(q => q.subject === subject)
        ];
        quizQuestions = shuffleArray(pool).slice(0, desiredCount);
    }

    currentQIndex = 0;
    quizScore = 0;
    hideAlert("submit-alert");
    showScreen("screen-quiz");
    renderCurrentQuestion();
}

function quitActiveQuiz() {
    clearInterval(timerInterval);
    showScreen("screen-main");
}

function renderCurrentQuestion() {
    clearInterval(timerInterval);
    hideAlert("quiz-feedback");

    const q = quizQuestions[currentQIndex];
    document.getElementById("quiz-subject-title").textContent = `${activeSubject.toUpperCase()} QUIZ`;
    document.getElementById("quiz-q-counter").textContent = `Question ${currentQIndex + 1} of ${quizQuestions.length}`;
    document.getElementById("quiz-question-text").textContent = `Q${currentQIndex + 1}. ${q.text}`;

    const optContainer = document.getElementById("quiz-options-container");
    optContainer.innerHTML = "";

    const options = [
        { letter: "A", text: q.optA },
        { letter: "B", text: q.optB },
        { letter: "C", text: q.optC },
        { letter: "D", text: q.optD }
    ];

    options.forEach(opt => {
        const btn = document.createElement("button");
        btn.className = "option-btn";
        btn.id = `opt-btn-${opt.letter}`;
        btn.innerHTML = `<span class="opt-letter">${opt.letter})</span> <span>${escapeHTML(opt.text)}</span>`;
        btn.onclick = () => handleAnswerSubmit(opt.letter, false);
        optContainer.appendChild(btn);
    });

    startQuestionTimer();
}

function startQuestionTimer() {
    const LIMIT = 45;
    timeRemaining = LIMIT;
    updateTimerVisuals(timeRemaining, LIMIT);

    timerInterval = setInterval(() => {
        timeRemaining--;
        updateTimerVisuals(timeRemaining, LIMIT);

        if (timeRemaining <= 0) {
            clearInterval(timerInterval);
            handleAnswerSubmit("X", true);
        }
    }, 1000);
}

function updateTimerVisuals(rem, total) {
    const label = document.getElementById("timer-label");
    const bar = document.getElementById("timer-bar");
    const pct = Math.max(0, (rem / total) * 100);

    let color = "#00e676";
    if (rem <= 10) color = "#ff1744";
    else if (rem <= 20) color = "#fde047";

    label.style.color = color;
    label.textContent = `[ Time Left: ${rem < 10 ? "0" + rem : rem}s ]`;
    bar.style.width = pct + "%";
    bar.style.backgroundColor = color;
}
function handleAnswerSubmit(selectedLetter, isTimeUp) {
    clearInterval(timerInterval);
    const q = quizQuestions[currentQIndex];

    document.querySelectorAll(".option-btn").forEach(btn => btn.disabled = true);

    const correctBtn = document.getElementById(`opt-btn-${q.correct}`);
    if (correctBtn) correctBtn.classList.add("correct-ans");

    if (isTimeUp) {
        showAlert("quiz-feedback", `Time's Up! Marked as Wrong. Correct answer is: ${q.correct}`, "error");
    } else if (selectedLetter === q.correct) {
        quizScore++;
        showAlert("quiz-feedback", "Correct!", "success");
    } else {
        const wrongBtn = document.getElementById(`opt-btn-${selectedLetter}`);
        if (wrongBtn) wrongBtn.classList.add("wrong-ans");
        showAlert("quiz-feedback", `Wrong! Correct answer is: ${q.correct}`, "error");
    }

    setTimeout(() => {
        currentQIndex++;
        if (currentQIndex < quizQuestions.length) {
            renderCurrentQuestion();
        } else {
            const summaryPill = document.getElementById("submit-summary-pill");
            if (summaryPill) {
                summaryPill.textContent = `${studentName} • ${activeSubject} (${quizQuestions.length} MCQs)`;
            }
            showScreen("screen-submit");
        }
    }, 1300);
}

// ==========================================
// 3. RESULT CARD & SUPABASE SAVE / OVERWRITE
// ==========================================
function updateCircularScoreRing(percentage, grade, status) {
    const ringProgress = document.getElementById("res-ring-progress");
    const ringPercentEl = document.getElementById("res-ring-percent");
    const gradeBadgeEl = document.getElementById("res-grade-badge");
    const ringPanelEl = document.getElementById("result-ring-panel");

    const isPass = status === "PASS";
    const accentColor = isPass ? "var(--green)" : "var(--red)";

    if (ringPercentEl) {
        ringPercentEl.textContent = `${percentage}%`;
        ringPercentEl.style.color = accentColor;
    }

    if (ringProgress) {
        const circumference = 364.42;
        const offset = circumference - (percentage / 100) * circumference;
        ringProgress.style.stroke = accentColor;
        ringProgress.style.strokeDashoffset = offset;
    }

    if (gradeBadgeEl) {
        gradeBadgeEl.textContent = `GRADE: ${grade} (${status})`;
        gradeBadgeEl.classList.toggle("fail-badge", !isPass);
    }

    if (ringPanelEl) {
        ringPanelEl.classList.toggle("status-pass", isPass);
        ringPanelEl.classList.toggle("status-fail", !isPass);
    }
}

async function finalizeAndShowResult() {
    const submitBtn = document.getElementById("btn-submit-quiz");
    const origText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = "Saving your result...";
    hideAlert("submit-alert");

    const total = quizQuestions.length;
    const percentage = total > 0 ? Math.round((quizScore / total) * 100) : 0;
    let grade = "F";
    let status = "FAIL";

    if (percentage >= 80) { grade = "A"; status = "PASS"; }
    else if (percentage >= 70) { grade = "B"; status = "PASS"; }
    else if (percentage >= 60) { grade = "C"; status = "PASS"; }
    else if (percentage >= 50) { grade = "D"; status = "PASS"; }

    const marksStr = `${quizScore} / ${total}`;
    const percentStr = `${percentage}%`;

    try {
        // Delete any previous record for this exact user_token + subject so only 1 record stays
        const { error: delError } = await db
            .from("quiz_results")
            .delete()
            .eq("user_token", USER_TOKEN)
            .eq("subject", activeSubject);

        if (delError) throw delError;

        // Insert the fresh record
        const { error: insError } = await db
            .from("quiz_results")
            .insert([{
                student_name: studentName,
                subject: activeSubject,
                marks: marksStr,
                percentage: percentStr,
                grade: grade,
                user_token: USER_TOKEN
            }]);

        if (insError) throw insError;

        document.getElementById("res-name").textContent = studentName;
        document.getElementById("res-subject").textContent = activeSubject;
        document.getElementById("res-marks").textContent = marksStr;
        document.getElementById("res-percent").textContent = percentStr;
        document.getElementById("res-grade").textContent = grade;

        const statusEl = document.getElementById("res-status");
        statusEl.textContent = status;
        statusEl.style.color = status === "PASS" ? "var(--green)" : "var(--red)";

        updateCircularScoreRing(percentage, grade, status);

        const scoreMsgEl = document.getElementById("res-score-msg");
        scoreMsgEl.className = "alert alert-success";
        scoreMsgEl.style.display = "block";
        scoreMsgEl.textContent = isRetakeOverwrite
            ? "[✓] Previous record replaced and your data is saved live to Leaderboard!"
            : "[✓] Your data is saved live to Leaderboard!";

        submitBtn.disabled = false;
        submitBtn.innerHTML = origText;
        showScreen("screen-result");
    } catch (err) {
        console.error("Save error:", err);
        submitBtn.disabled = false;
        submitBtn.innerHTML = origText;
        showAlert("submit-alert", "[!] Network Error: Could not save your result. Please check your internet and try again.", "error");
    }
}
