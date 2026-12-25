// ==========================================
// 1. SUBJECT SELECTION & RETAKE CHECK
// ==========================================
function openSubjectSelect(flow) {
    currentFlow = flow;
    hideAlert("subject-alert");

    const nameBox = document.getElementById("student-name-box");
    const title = document.getElementById("subject-screen-title");
    const listDiv = document.getElementById("subject-buttons-list");
    listDiv.innerHTML = "";

    if (flow === "quiz") {
        title.textContent = "START QUIZ - SELECT SUBJECT";
        nameBox.style.display = "block";
        const savedName = localStorage.getItem("cpp_quiz_student_name") || "";
        document.getElementById("student-name").value = savedName;
    } else {
        title.textContent = "SELECT SUBJECT";
        nameBox.style.display = "none";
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

    const backBtn = document.createElement("button");
    backBtn.className = "btn btn-danger";
    backBtn.innerHTML = `<span class="num">0.</span> Back`;
    backBtn.onclick = () => showScreen(flow === "quiz" ? "screen-main" : "screen-admin-panel");
    listDiv.appendChild(backBtn);

    showScreen("screen-subject");
}

async function handleSubjectChoice(subject, clickedBtn) {
    if (currentFlow === "quiz") {
        const nameVal = document.getElementById("student-name").value.trim();
        if (!nameVal) {
            return showAlert("subject-alert", "[!] Please enter your name before selecting a subject!", "error");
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
    document.getElementById("inst-candidate-name").textContent = studentName;
    document.getElementById("inst-subject-name").textContent = subject === "All Subjects" ? "All Subjects (Random Mix)" : subject;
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

    if (subject === "All Subjects") {
        quizQuestions = [];
        SUBJECTS.forEach(sub => {
            const pool = [
                ...DEFAULT_QUESTIONS[sub],
                ...customAll.filter(q => q.subject === sub)
            ];
            const randomPick = pool[Math.floor(Math.random() * pool.length)];
            quizQuestions.push(randomPick);
        });
        quizQuestions = shuffleArray(quizQuestions);
    } else {
        const pool = [
            ...DEFAULT_QUESTIONS[subject],
            ...customAll.filter(q => q.subject === subject)
        ];
        quizQuestions = shuffleArray(pool);
    }

    currentQIndex = 0;
    quizScore = 0;
    hideAlert("submit-alert");
    showScreen("screen-quiz");
    renderCurrentQuestion();
}

function renderCurrentQuestion() {
    clearInterval(timerInterval);
    hideAlert("quiz-feedback");

    const q = quizQuestions[currentQIndex];
    document.getElementById("quiz-subject-title").textContent = `-- ${activeSubject.toUpperCase()} QUIZ --`;
    document.getElementById("quiz-q-counter").textContent = `Question: ${currentQIndex + 1} of ${quizQuestions.length}`;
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
            showScreen("screen-submit");
        }
    }, 1300);
}

// ==========================================
// 3. RESULT CARD & SUPABASE SAVE / OVERWRITE
// ==========================================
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

        const scoreMsgEl = document.getElementById("res-score-msg");
        scoreMsgEl.className = "alert alert-success";
        scoreMsgEl.style.display = "block";
        scoreMsgEl.textContent = isRetakeOverwrite
            ? "[✓] Previous record replaced and your new data is saved!"
            : "[✓] Your data is saved!";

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
