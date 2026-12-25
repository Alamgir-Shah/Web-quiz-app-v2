// ==========================================
// 1. WEBHOOK CONFIGURATION & HOOK INTO SUBJECT MENU
// ==========================================
const WEBHOOK_URL = "https://hook.eu1.make.com/tj47thm58b7089n0zwi3hwftlm6bw34j";

let aiStudentDifficulty = "Easy";
let aiAdminGeneratedList = [];
let aiAdminEditingIndex = -1;

// Hook into existing openSubjectSelect without modifying js/quiz.js
const _origOpenSubjectSelect = openSubjectSelect;
openSubjectSelect = function(flow) {
    _origOpenSubjectSelect(flow);

    if (flow === "quiz") {
        const listDiv = document.getElementById("subject-buttons-list");
        const backBtn = listDiv.querySelector(".btn-danger");

        const aiBtn = document.createElement("button");
        aiBtn.className = "btn";
        aiBtn.innerHTML = `<span class="num">6.</span> ✨ Quiz with AI`;
        aiBtn.onclick = () => handleStudentAIQuizEntry();

        if (backBtn) {
            listDiv.insertBefore(aiBtn, backBtn);
        } else {
            listDiv.appendChild(aiBtn);
        }
    }
};

function handleStudentAIQuizEntry() {
    const nameVal = document.getElementById("student-name").value.trim();
    if (!nameVal) {
        return showAlert("subject-alert", "[!] Please enter your name before selecting Quiz with AI!", "error");
    }

    studentName = nameVal;
    localStorage.setItem("cpp_quiz_student_name", studentName);
    hideAlert("subject-alert");
    hideAlert("ai-student-alert");

    document.getElementById("ai-student-topic").value = "";
    selectAIDifficulty("student", "Easy");
    document.getElementById("ai-student-count").value = "10";
    showScreen("screen-ai-student");
}

function selectAIDifficulty(mode, level) {
    if (mode === "student") {
        aiStudentDifficulty = level;
        document.querySelectorAll("#ai-student-diff-group .ai-diff-pill").forEach(btn => {
            const diff = btn.getAttribute("data-diff");
            const isSelected = diff === level;
            btn.textContent = isSelected ? `✓ ${diff}` : diff;
            btn.style.borderColor = isSelected ? "var(--cyan)" : "var(--card-border)";
            btn.style.background = isSelected ? "#172554" : "#0f172a";
        });
    }
}

// ==========================================
// 2. WEBHOOK FETCH & NORMALIZATION HELPER
// ==========================================
async function fetchMCQsFromWebhook(payload) {
    if (!WEBHOOK_URL || WEBHOOK_URL === "PASTE_YOUR_MAKE_COM_WEBHOOK_URL_HERE") {
        throw new Error("WEBHOOK_NOT_SET");
    }

    const res = await fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });

    if (!res.ok) {
        throw new Error(`HTTP_${res.status}`);
    }

    const raw = await res.json();
    const list = Array.isArray(raw) ? raw : (raw.questions || raw.mcqs || raw.data || []);

    if (!Array.isArray(list) || list.length === 0) {
        throw new Error("INVALID_AI_RESPONSE");
    }

    return list.map(item => ({
        subject: payload.subject || payload.topic,
        text: String(item.question || item.text || item.question_text || "").trim(),
        optA: String(item.optA || item.opt_a || item.options?.A || "").trim(),
        optB: String(item.optB || item.opt_b || item.options?.B || "").trim(),
        optC: String(item.optC || item.opt_c || item.options?.C || "").trim(),
        optD: String(item.optD || item.opt_d || item.options?.D || "").trim(),
        correct: String(item.correct || item.correct_opt || item.answer || "A").trim().toUpperCase().charAt(0)
    }));
}
// ==========================================
// 3. STUDENT FEATURE: GENERATE & START AI QUIZ
// ==========================================
async function generateAndStartStudentAIQuiz() {
    const topic = document.getElementById("ai-student-topic").value.trim();
    const count = parseInt(document.getElementById("ai-student-count").value, 10) || 10;

    if (!topic) {
        return showAlert("ai-student-alert", "[!] Please enter a topic first!", "error");
    }

    hideAlert("ai-student-alert");
    const btn = document.getElementById("btn-generate-student-ai");
    const origHTML = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span style="display:inline-block; width:16px; height:16px; border:2px solid #0f172a; border-top-color:transparent; border-radius:50%; animation:spinAI 0.7s linear infinite;"></span> Generating ${count} AI Questions...`;

    injectAISpinnerStyle();

    try {
        const generated = await fetchMCQsFromWebhook({
            mode: "student",
            topic: topic,
            difficulty: aiStudentDifficulty,
            count: count
        });

        activeSubject = `AI: ${topic}`;
        isRetakeOverwrite = false;
        quizQuestions = generated;
        currentQIndex = 0;
        quizScore = 0;

        btn.disabled = false;
        btn.innerHTML = origHTML;

        hideAlert("submit-alert");
        showScreen("screen-quiz");
        renderCurrentQuestion();
    } catch (err) {
        btn.disabled = false;
        btn.innerHTML = origHTML;
        if (err.message === "WEBHOOK_NOT_SET") {
            showAlert("ai-student-alert", "[!] Please paste your Make.com Webhook URL inside js/ai-quiz.js first.", "error");
        } else {
            showAlert("ai-student-alert", "[!] Failed to generate AI quiz. Please check your internet or webhook connection.", "error");
        }
    }
}

function injectAISpinnerStyle() {
    if (document.getElementById("ai-spinner-style")) return;
    const style = document.createElement("style");
    style.id = "ai-spinner-style";
    style.textContent = `@keyframes spinAI { to { transform: rotate(360deg); } }`;
    document.head.appendChild(style);
}

// ==========================================
// 4. ADMIN FEATURE: AI QUESTION GENERATOR
// ==========================================
function openAdminAIGenerator() {
    hideAlert("ai-admin-alert");
    document.getElementById("ai-admin-topic").value = "";
    document.getElementById("ai-admin-difficulty").value = "Medium";
    document.getElementById("ai-admin-count").value = "10";
    document.getElementById("ai-admin-preview-section").style.display = "none";
    document.getElementById("ai-admin-preview-list").innerHTML = "";
    aiAdminGeneratedList = [];
    aiAdminEditingIndex = -1;
    showScreen("screen-ai-admin");
}

async function generateAdminAIMCQPreview() {
    const subject = document.getElementById("ai-admin-subject").value;
    const topic = document.getElementById("ai-admin-topic").value.trim();
    const difficulty = document.getElementById("ai-admin-difficulty").value;
    const count = parseInt(document.getElementById("ai-admin-count").value, 10) || 10;

    if (!topic) {
        return showAlert("ai-admin-alert", "[!] Error: Please enter a Topic Name before generating MCQs!", "error");
    }

    hideAlert("ai-admin-alert");
    injectAISpinnerStyle();

    const genBtn = document.getElementById("btn-generate-admin-ai");
    const regenBtn = document.getElementById("btn-regen-all-ai");
    const origGenText = genBtn.innerHTML;
    genBtn.disabled = true;
    regenBtn.disabled = true;
    genBtn.innerHTML = `<span style="display:inline-block; width:16px; height:16px; border:2px solid #0f172a; border-top-color:transparent; border-radius:50%; animation:spinAI 0.7s linear infinite;"></span> Generating ${count} MCQs with AI...`;

    try {
        const generated = await fetchMCQsFromWebhook({
            mode: "admin",
            subject: subject,
            topic: topic,
            difficulty: difficulty,
            count: count
        });

        aiAdminGeneratedList = generated.map(q => ({ ...q, subject: subject }));
        aiAdminEditingIndex = -1;

        genBtn.disabled = false;
        regenBtn.disabled = false;
        genBtn.innerHTML = origGenText;

        document.getElementById("ai-admin-preview-section").style.display = "block";
        renderAdminAIPreviewList();
    } catch (err) {
        genBtn.disabled = false;
        regenBtn.disabled = false;
        genBtn.innerHTML = origGenText;
        if (err.message === "WEBHOOK_NOT_SET") {
            showAlert("ai-admin-alert", "[!] Please paste your Make.com Webhook URL inside js/ai-quiz.js first.", "error");
        } else {
            showAlert("ai-admin-alert", "[!] Failed to generate MCQs. Check your internet or Make.com webhook.", "error");
        }
    }
}
// ==========================================
// 5. ADMIN INLINE EDIT, SINGLE REGEN, DELETE & SAVE
// ==========================================
function renderAdminAIPreviewList() {
    const container = document.getElementById("ai-admin-preview-list");
    const countSpan = document.getElementById("ai-admin-preview-count");
    countSpan.textContent = aiAdminGeneratedList.length;
    container.innerHTML = "";

    if (aiAdminGeneratedList.length === 0) {
        document.getElementById("ai-admin-preview-section").style.display = "none";
        return;
    }

    aiAdminGeneratedList.forEach((q, idx) => {
        const card = document.createElement("div");
        card.className = "q-item-box";
        card.id = `ai-preview-card-${idx}`;

        if (aiAdminEditingIndex === idx) {
            card.style.borderColor = "var(--cyan)";
            card.style.boxShadow = "0 0 12px rgba(56, 189, 248, 0.25)";
            card.innerHTML = `
                <div class="form-group">
                    <label style="color: var(--yellow);">Q${idx + 1}. [Editing Question]</label>
                    <textarea id="ai-inline-q-${idx}" style="min-height: 70px;">${escapeHTML(q.text)}</textarea>
                </div>
                <div class="form-group">
                    <label>Option A:</label>
                    <input type="text" id="ai-inline-a-${idx}" value="${escapeHTML(q.optA)}" style="${q.correct === "A" ? "border-color: var(--green);" : ""}">
                </div>
                <div class="form-group">
                    <label>Option B:</label>
                    <input type="text" id="ai-inline-b-${idx}" value="${escapeHTML(q.optB)}" style="${q.correct === "B" ? "border-color: var(--green);" : ""}">
                </div>
                <div class="form-group">
                    <label>Option C:</label>
                    <input type="text" id="ai-inline-c-${idx}" value="${escapeHTML(q.optC)}" style="${q.correct === "C" ? "border-color: var(--green);" : ""}">
                </div>
                <div class="form-group">
                    <label>Option D:</label>
                    <input type="text" id="ai-inline-d-${idx}" value="${escapeHTML(q.optD)}" style="${q.correct === "D" ? "border-color: var(--green);" : ""}">
                </div>
                <div class="form-group">
                    <label>Correct Option (A/B/C/D):</label>
                    <select id="ai-inline-corr-${idx}">
                        <option value="A" ${q.correct === "A" ? "selected" : ""}>A</option>
                        <option value="B" ${q.correct === "B" ? "selected" : ""}>B</option>
                        <option value="C" ${q.correct === "C" ? "selected" : ""}>C</option>
                        <option value="D" ${q.correct === "D" ? "selected" : ""}>D</option>
                    </select>
                </div>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <button type="button" class="btn btn-success btn-sm" onclick="saveInlineAIMCQ(${idx})">Done Editing ✓</button>
                    <button type="button" class="btn btn-danger btn-sm" onclick="cancelInlineAIMCQ()">Cancel</button>
                </div>
            `;
        } else {
            card.innerHTML = `
                <div class="flex-between" style="margin-bottom: 8px; align-items: flex-start;">
                    <h4 style="margin-bottom: 0; flex: 1;">Q${idx + 1}. ${escapeHTML(q.text)}</h4>
                    <div style="display: flex; gap: 6px; flex-shrink: 0;">
                        <button type="button" class="btn btn-sm" title="Edit MCQ" onclick="startInlineEditAIMCQ(${idx})">✏️ Edit</button>
                        <button type="button" class="btn btn-sm" id="btn-regen-single-${idx}" title="Regenerate Question" onclick="regenerateSingleAIMCQ(${idx})">🔄</button>
                        <button type="button" class="btn btn-danger btn-sm" title="Delete Question" onclick="deleteSingleAIMCQ(${idx})">🗑️</button>
                    </div>
                </div>
                <div class="q-item-opts">
                    <div style="${q.correct === "A" ? "color: var(--green); font-weight: 600;" : ""}">(A) ${escapeHTML(q.optA)} ${q.correct === "A" ? "✓" : ""}</div>
                    <div style="${q.correct === "B" ? "color: var(--green); font-weight: 600;" : ""}">(B) ${escapeHTML(q.optB)} ${q.correct === "B" ? "✓" : ""}</div>
                    <div style="${q.correct === "C" ? "color: var(--green); font-weight: 600;" : ""}">(C) ${escapeHTML(q.optC)} ${q.correct === "C" ? "✓" : ""}</div>
                    <div style="${q.correct === "D" ? "color: var(--green); font-weight: 600;" : ""}">(D) ${escapeHTML(q.optD)} ${q.correct === "D" ? "✓" : ""}</div>
                </div>
                <div class="badge-correct">[Correct Answer: ${escapeHTML(q.correct)}]</div>
            `;
        }

        container.appendChild(card);
    });
}

function addBlankAIMCQToPreview() {
    const subject = document.getElementById("ai-admin-subject").value;
    aiAdminGeneratedList.push({
        subject: subject,
        text: "",
        optA: "",
        optB: "",
        optC: "",
        optD: "",
        correct: "A"
    });
    aiAdminEditingIndex = aiAdminGeneratedList.length - 1;
    document.getElementById("ai-admin-preview-section").style.display = "block";
    renderAdminAIPreviewList();
}

function startInlineEditAIMCQ(idx) {
    aiAdminEditingIndex = idx;
    renderAdminAIPreviewList();
}

function cancelInlineAIMCQ() {
    aiAdminEditingIndex = -1;
    renderAdminAIPreviewList();
}

function saveInlineAIMCQ(idx) {
    const qText = document.getElementById(`ai-inline-q-${idx}`).value.trim();
    const optA = document.getElementById(`ai-inline-a-${idx}`).value.trim();
    const optB = document.getElementById(`ai-inline-b-${idx}`).value.trim();
    const optC = document.getElementById(`ai-inline-c-${idx}`).value.trim();
    const optD = document.getElementById(`ai-inline-d-${idx}`).value.trim();
    const correct = document.getElementById(`ai-inline-corr-${idx}`).value;

    if (!qText || !optA || !optB || !optC || !optD) {
        return showAlert("ai-admin-alert", "[!] Error: Question and all 4 options are required!", "error");
    }

    const uniqueOpts = new Set([optA.toLowerCase(), optB.toLowerCase(), optC.toLowerCase(), optD.toLowerCase()]);
    if (uniqueOpts.size !== 4) {
        return showAlert("ai-admin-alert", "[!] Error: Options A, B, C, and D must all be unique!", "error");
    }

    hideAlert("ai-admin-alert");
    aiAdminGeneratedList[idx] = {
        ...aiAdminGeneratedList[idx],
        text: qText,
        optA,
        optB,
        optC,
        optD,
        correct
    };
    aiAdminEditingIndex = -1;
    renderAdminAIPreviewList();
}

async function regenerateSingleAIMCQ(idx) {
    const subject = document.getElementById("ai-admin-subject").value;
    const topic = document.getElementById("ai-admin-topic").value.trim();
    const difficulty = document.getElementById("ai-admin-difficulty").value;
    const btn = document.getElementById(`btn-regen-single-${idx}`);

    if (btn) {
        btn.disabled = true;
        btn.textContent = "...";
    }

    try {
        const fresh = await fetchMCQsFromWebhook({
            mode: "admin-single",
            subject: subject,
            topic: topic,
            difficulty: difficulty,
            count: 1,
            avoid_question: aiAdminGeneratedList[idx].text
        });

        aiAdminGeneratedList[idx] = { ...fresh[0], subject: subject };
        renderAdminAIPreviewList();
    } catch (err) {
        if (btn) {
            btn.disabled = false;
            btn.textContent = "🔄";
        }
        showAlert("ai-admin-alert", "[!] Error regenerating single question. Please try again.", "error");
    }
}

function deleteSingleAIMCQ(idx) {
    aiAdminGeneratedList.splice(idx, 1);
    if (aiAdminEditingIndex === idx) aiAdminEditingIndex = -1;
    renderAdminAIPreviewList();
}

async function saveAllApprovedAIToSupabase() {
    if (aiAdminGeneratedList.length === 0) return;
    if (aiAdminEditingIndex !== -1) {
        return showAlert("ai-admin-alert", "[!] Please finish or cancel editing the open question before saving.", "error");
    }

    const subject = document.getElementById("ai-admin-subject").value;
    const saveBtn = document.getElementById("btn-save-all-ai-supabase");
    const origText = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving to Supabase...";
    hideAlert("ai-admin-alert");

    const rowsToInsert = aiAdminGeneratedList.map(q => ({
        subject: subject,
        question_text: q.text,
        opt_a: q.optA,
        opt_b: q.optB,
        opt_c: q.optC,
        opt_d: q.optD,
        correct_opt: q.correct
    }));

    try {
        const { error } = await db
            .from("custom_questions")
            .insert(rowsToInsert);

        if (error) throw error;

        cachedCustomQuestions = await fetchAllCustomQuestions();
        const savedCount = rowsToInsert.length;
        aiAdminGeneratedList = [];
        document.getElementById("ai-admin-preview-list").innerHTML = "";
        document.getElementById("ai-admin-preview-section").style.display = "none";

        saveBtn.disabled = false;
        saveBtn.textContent = origText;
        showAlert("ai-admin-alert", `[✓] ${savedCount} AI-generated questions saved live to ${subject} in Supabase!`, "success");
    } catch (err) {
        saveBtn.disabled = false;
        saveBtn.textContent = origText;
        showAlert("ai-admin-alert", "[!] Error saving questions to Supabase. Please check your internet connection.", "error");
    }
}
