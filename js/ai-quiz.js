// ==========================================
// 1. WEBHOOK CONFIGURATION & STUDENT AI QUIZ GENERATOR
// ==========================================
const WEBHOOK_URL = "https://make.com";

let aiStudentDifficulty = "Medium";
let aiAdminGeneratedList = [];
let aiAdminEditingIndex = -1;

function updateStudentAITimeBadge() {
    const countEl = document.getElementById("ai-student-count");
    const badgeEl = document.getElementById("ai-student-total-time");
    if (!countEl || !badgeEl) return;

    const count = Math.min(30, Math.max(5, parseInt(countEl.value, 10) || 10));
    const totalSecs = count * 45;
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const formatted = secs > 0 ? `${mins}m ${secs}s` : `${mins}m 00s`;
    badgeEl.textContent = `Total: ${formatted} (Max 30 MCQs)`;
}

document.addEventListener("DOMContentLoaded", () => {
    const aiCountSelect = document.getElementById("ai-student-count");
    if (aiCountSelect) {
        aiCountSelect.addEventListener("change", updateStudentAITimeBadge);
        updateStudentAITimeBadge();
    }
});

function openStudentAIGenerator() {
    hideAlert("subject-alert");
    hideAlert("ai-student-alert");

    const savedName = localStorage.getItem("cpp_quiz_student_name") || "";
    const nameInput = document.getElementById("ai-student-name");
    if (nameInput) nameInput.value = savedName;

    const topicInput = document.getElementById("ai-student-topic");
    if (topicInput) topicInput.value = "";

    const diffSelect = document.getElementById("ai-student-difficulty");
    if (diffSelect) diffSelect.value = "Medium";
    aiStudentDifficulty = "Medium";

    const langSelect = document.getElementById("ai-student-language");
    if (langSelect) langSelect.value = "English";

    const countSelect = document.getElementById("ai-student-count");
    if (countSelect) countSelect.value = "10";

    updateStudentAITimeBadge();
    showScreen("screen-ai-student");
}

function handleStudentAIQuizEntry() {
    openStudentAIGenerator();
}

function selectAIDifficulty(mode, level) {
    if (mode === "student") {
        aiStudentDifficulty = level || "Medium";
    }
}

// ==========================================
// 2. WEBHOOK FETCH & NORMALIZATION HELPER
// ==========================================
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

    const rawText = await res.text();
    let raw;

    try {
        const cleaned = rawText
            .replace(/^```json\s*/i, "")
            .replace(/^```\s*/i, "")
            .replace(/```\s*$/i, "")
            .trim();
        raw = JSON.parse(cleaned);
    } catch (parseErr) {
        const startIdx = rawText.indexOf("[");
        const endIdx = rawText.lastIndexOf("]");
        if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
            raw = JSON.parse(rawText.slice(startIdx, endIdx + 1));
        } else {
            console.error("Raw Webhook Response:", rawText);
            throw new Error("INVALID_JSON_FROM_WEBHOOK");
        }
    }

    const list = Array.isArray(raw) ? raw : (raw.questions || raw.mcqs || raw.data || []);

    if (!Array.isArray(list) || list.length === 0) {
        throw new Error("EMPTY_QUESTIONS_LIST");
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
    const nameInput = document.getElementById("ai-student-name");
    const nameVal = nameInput ? nameInput.value.trim() : "";
    const topic = document.getElementById("ai-student-topic").value.trim();
    const difficulty = document.getElementById("ai-student-difficulty")?.value || aiStudentDifficulty || "Medium";
    const language = document.getElementById("ai-student-language")?.value || "English";
    const count = Math.min(30, Math.max(5, parseInt(document.getElementById("ai-student-count").value, 10) || 10));

    if (!nameVal) {
        return showAlert("ai-student-alert", "[!] Please enter your name before starting the AI quiz!", "error");
    }

    if (!topic) {
        return showAlert("ai-student-alert", "[!] Please enter a Quiz Topic / Subject first!", "error");
    }

    studentName = nameVal;
    localStorage.setItem("cpp_quiz_student_name", studentName);
    aiStudentDifficulty = difficulty;

    hideAlert("ai-student-alert");
    const btn = document.getElementById("btn-generate-student-ai");
    const origHTML = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span style="display:inline-block; width:16px; height:16px; border:2px solid #0f172a; border-top-color:transparent; border-radius:50%; animation:spinAI 0.7s linear infinite;"></span> Generating ${count} AI Questions (${language})...`;

    injectAISpinnerStyle();

    const formattedTopic = language === "English"
        ? topic
        : `${topic} (Write all questions and options strictly in ${language} language)`;

    try {
        const generated = await fetchMCQsFromWebhook({
            mode: "student",
            subject: topic,
            topic: formattedTopic,
            raw_topic: topic,
            language: language,
            difficulty: difficulty,
            count: count
        });

        activeSubject = `AI: ${topic} (${language})`;
        isRetakeOverwrite = false;
        quizQuestions = generated.slice(0, count);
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
            showAlert("ai-student-alert", `[!] AI Quiz Error (${err.message}). Please try again.`, "error");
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
// 4. ADMIN AI QUESTION STUDIO - TABS, PDF.JS & GENERATION
// ==========================================
let aiAdminSourceMode = "topic";

function openAdminAIGenerator() {
    hideAlert("ai-admin-alert");
    const topicEl = document.getElementById("ai-admin-topic");
    const notesEl = document.getElementById("ai-admin-notes");
    const codeEl = document.getElementById("ai-admin-code");
    const fileEl = document.getElementById("ai-admin-file");

    if (topicEl) topicEl.value = "";
    if (notesEl) notesEl.value = "";
    if (codeEl) codeEl.value = "";
    if (fileEl) fileEl.value = "";

    document.getElementById("ai-admin-difficulty").value = "Medium";
    document.getElementById("ai-admin-count").value = "10";
    document.getElementById("ai-admin-preview-section").style.display = "none";
    document.getElementById("ai-admin-preview-list").innerHTML = "";
    aiAdminGeneratedList = [];
    aiAdminEditingIndex = -1;
    switchAiSourceMode("topic");
    showScreen("screen-ai-admin");
}

function switchAiSourceMode(mode) {
    aiAdminSourceMode = mode;
    ["topic", "pdf", "code"].forEach(m => {
        const tab = document.getElementById(`tab-src-${m}`);
        const box = document.getElementById(`box-src-${m}`);
        if (tab && box) {
            if (m === mode) {
                tab.classList.add("btn-primary");
                tab.style.background = "";
                box.style.display = "block";
            } else {
                tab.classList.remove("btn-primary");
                tab.style.background = "transparent";
                box.style.display = "none";
            }
        }
    });
}

async function handleAiFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const notesEl = document.getElementById("ai-admin-notes");
    showAlert("ai-admin-alert", `Reading "${file.name}"...`, "warning");

    try {
        if (file.name.toLowerCase().endsWith(".txt") || file.type === "text/plain") {
            const text = await file.text();
            notesEl.value = text.slice(0, 15000);
            showAlert("ai-admin-alert", `[✓] Loaded "${file.name}" successfully!`, "success");
        } else if (file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf") {
            if (typeof pdfjsLib === "undefined") {
                return showAlert("ai-admin-alert", "[!] PDF.js library not loaded in index.html.", "error");
            }
            const buffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
            let fullText = "";
            const maxPages = Math.min(pdf.numPages, 15);

            for (let i = 1; i <= maxPages; i++) {
                const page = await pdf.getPage(i);
                const content = await page.getTextContent();
                fullText += content.items.map(item => item.str).join(" ") + "\n";
            }

            notesEl.value = fullText.trim().slice(0, 15000);
            showAlert("ai-admin-alert", `[✓] Extracted text from ${maxPages} PDF page(s)!`, "success");
        } else {
            showAlert("ai-admin-alert", "[!] Please select a valid .pdf or .txt file.", "error");
        }
    } catch (err) {
        console.error("File Extraction Error:", err);
        showAlert("ai-admin-alert", "[!] Error reading file: " + err.message, "error");
    }
}

async function generateAdminAIMCQ() {
    const subject = document.getElementById("ai-admin-subject").value;
    const difficulty = document.getElementById("ai-admin-difficulty")?.value || "Medium";
    const style = document.getElementById("ai-admin-style")?.value || "Conceptual";
    const count = parseInt(document.getElementById("ai-admin-count")?.value || "10", 10);

    let inputLabel = "";
    let inputContent = "";

    if (aiAdminSourceMode === "topic") {
        const topic = document.getElementById("ai-admin-topic").value.trim();
        if (!topic) return showAlert("ai-admin-alert", "[!] Please enter a Topic Name first.", "error");
        inputLabel = `Topic: ${topic}`;
        inputContent = topic;
    } else if (aiAdminSourceMode === "pdf") {
        const notes = document.getElementById("ai-admin-notes").value.trim();
        if (!notes) return showAlert("ai-admin-alert", "[!] Please upload a PDF/TXT file or paste study notes.", "error");
        inputLabel = "Study Notes / Lecture PDF";
        inputContent = notes;
    } else if (aiAdminSourceMode === "code") {
        const code = document.getElementById("ai-admin-code").value.trim();
        if (!code) return showAlert("ai-admin-alert", "[!] Please paste a code snippet first.", "error");
        inputLabel = "Code Snippet";
        inputContent = code;
    }

    const genBtn = document.getElementById("btn-generate-admin-ai");
    const regenAllBtn = document.getElementById("btn-regen-all-ai");
    const origHTML = genBtn.innerHTML;

    genBtn.disabled = true;
    if (regenAllBtn) regenAllBtn.disabled = true;
    genBtn.textContent = "⏳ Generating MCQs with AI Studio...";
    hideAlert("ai-admin-alert");

    const studioPrompt = `Subject: ${subject}
Difficulty: ${difficulty}
Question Style: ${style}
Source (${inputLabel}):
${inputContent}

Generate ${count} high-quality MCQs strictly based on the above. Include a brief 1-2 sentence explanation for each question.`;

    try {
        let rawList = [];
        if (typeof callGeminiWebhook === "function") {
            rawList = await callGeminiWebhook(subject, studioPrompt, difficulty, count);
        } else if (typeof fetchAIQuestionsFromWebhook === "function") {
            rawList = await fetchAIQuestionsFromWebhook(subject, studioPrompt, difficulty, count);
        } else {
            const resp = await fetch(WEBHOOK_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    subject: subject,
                    topic: studioPrompt,
                    difficulty: difficulty,
                    style: style,
                    count: count
                })
            });
            if (!resp.ok) throw new Error(`Server Error (${resp.status})`);
            const data = await resp.json();
            rawList = Array.isArray(data) ? data : (data.questions || []);
        }

        if (!rawList || rawList.length === 0) {
            throw new Error("AI returned empty list. Please try again.");
        }

        aiAdminGeneratedList = rawList.map(q => ({
            text: q.text || q.question || q.question_text || "",
            optA: q.optA || q.opt_a || q.options?.[0] || "",
            optB: q.optB || q.opt_b || q.options?.[1] || "",
            optC: q.optC || q.opt_c || q.options?.[2] || "",
            optD: q.optD || q.opt_d || q.options?.[3] || "",
            correct: String(q.correct || q.correct_opt || "A").trim().toUpperCase().charAt(0),
            explanation: q.explanation || `Correct answer is option ${(q.correct || "A")}.`,
            difficulty: difficulty,
            style: style,
            approved: true
        }));

        aiAdminEditingIndex = -1;
        await checkStudioDuplicates(subject);
        document.getElementById("ai-admin-preview-section").style.display = "block";
        renderAdminAIPreviewList();
        showAlert("ai-admin-alert", `[✓] Generated ${aiAdminGeneratedList.length} MCQs for review!`, "success");
    } catch (err) {
        console.error("AI Studio Generation Error:", err);
        showAlert("ai-admin-alert", "[!] " + err.message, "error");
    } finally {
        genBtn.disabled = false;
        if (regenAllBtn) regenAllBtn.disabled = false;
        genBtn.innerHTML = origHTML;
    }
}

// ==========================================
// 5. DUPLICATE CHECKER, PREVIEW CARDS & INLINE EDIT
// ==========================================
async function checkStudioDuplicates(subject) {
    const badge = document.getElementById("ai-dup-badge");
    if (!badge) return;

    try {
        const existingList = (typeof cachedCustomQuestions !== "undefined" && cachedCustomQuestions.length > 0)
            ? cachedCustomQuestions.filter(q => q.subject === subject)
            : (await db.from("custom_questions").select("question_text").eq("subject", subject)).data || [];

        const existingTexts = new Set(
            existingList.map(item => (item.question_text || "").trim().toLowerCase())
        );

        let dupCount = 0;
        aiAdminGeneratedList.forEach(q => {
            if (existingTexts.has(q.text.trim().toLowerCase())) {
                q.isDuplicate = true;
                q.approved = false;
                dupCount++;
            } else {
                q.isDuplicate = false;
            }
        });

        if (dupCount > 0) {
            badge.textContent = `⚠️ ${dupCount} Duplicate(s) Unchecked`;
            badge.style.background = "rgba(239,68,68,0.15)";
            badge.style.color = "#f87171";
        } else {
            badge.textContent = "✓ AI Duplicate Check: Passed";
            badge.style.background = "rgba(16,185,129,0.15)";
            badge.style.color = "#10b981";
        }
    } catch (e) {
        badge.textContent = "✓ Ready for Review";
    }
}

function renderAdminAIPreviewList() {
    const container = document.getElementById("ai-admin-preview-list");
    const countSpan = document.getElementById("ai-preview-count");
    if (countSpan) countSpan.textContent = aiAdminGeneratedList.length;
    if (!container) return;

    updateStudioApprovedCount();

    if (aiAdminGeneratedList.length === 0) {
        container.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:15px;">No questions left. Generate new MCQs or click "+ Add Question".</div>`;
        return;
    }

    container.innerHTML = aiAdminGeneratedList.map((q, idx) => {
        if (aiAdminEditingIndex === idx) {
            return `
            <div id="studio-card-${idx}" style="background:rgba(15,23,42,0.85); border:1px solid var(--cyan); border-radius:10px; padding:14px; margin-bottom:12px;">
                <div style="color:var(--cyan); font-weight:600; margin-bottom:8px;">Editing Q${idx + 1}</div>
                <textarea id="studio-edit-q-${idx}" rows="2" style="width:100%; margin-bottom:8px;">${escapeHTML(q.text)}</textarea>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
                    <input type="text" id="studio-edit-a-${idx}" value="${escapeHTML(q.optA)}" placeholder="Option A">
                    <input type="text" id="studio-edit-b-${idx}" value="${escapeHTML(q.optB)}" placeholder="Option B">
                    <input type="text" id="studio-edit-c-${idx}" value="${escapeHTML(q.optC)}" placeholder="Option C">
                    <input type="text" id="studio-edit-d-${idx}" value="${escapeHTML(q.optD)}" placeholder="Option D">
                </div>
                <div style="display:flex; gap:8px; align-items:center; margin-bottom:10px; flex-wrap:wrap;">
                    <label style="margin:0;">Correct:</label>
                    <select id="studio-edit-corr-${idx}" style="width:auto;">
                        <option value="A" ${q.correct === "A" ? "selected" : ""}>A</option>
                        <option value="B" ${q.correct === "B" ? "selected" : ""}>B</option>
                        <option value="C" ${q.correct === "C" ? "selected" : ""}>C</option>
                        <option value="D" ${q.correct === "D" ? "selected" : ""}>D</option>
                    </select>
                    <input type="text" id="studio-edit-exp-${idx}" value="${escapeHTML(q.explanation || "")}" placeholder="AI Explanation" style="flex:1; min-width:180px;">
                </div>
                <div style="display:flex; gap:8px;">
                    <button type="button" class="btn btn-sm btn-success" onclick="saveStudioEdit(${idx})">Save</button>
                    <button type="button" class="btn btn-sm" onclick="cancelStudioEdit()">Cancel</button>
                </div>
            </div>`;
        }

        const renderOpt = (letter, text) => {
            const isRight = q.correct === letter;
            return `<div style="padding:6px 10px; border-radius:6px; margin-bottom:5px; font-size:13px; ${
                isRight
                    ? "background:rgba(16,185,129,0.18); border:1px solid #10b981; color:#6ee7b7; font-weight:600;"
                    : "background:rgba(255,255,255,0.03); color:var(--text-main);"
            }">${isRight ? "✓ " : ""}(${letter}) ${escapeHTML(text)}</div>`;
        };

        return `
        <div id="studio-card-${idx}" style="background:rgba(15,23,42,0.65); border:1px solid ${q.isDuplicate ? "#ef4444" : "rgba(56,189,248,0.25)"}; border-radius:10px; padding:14px; margin-bottom:12px;">
            <div class="flex-between" style="margin-bottom:8px; flex-wrap:wrap; gap:6px;">
                <label style="display:flex; align-items:center; gap:8px; cursor:pointer; margin:0; font-size:12px; color:var(--cyan);">
                    <input type="checkbox" ${q.approved ? "checked" : ""} onchange="toggleStudioApprove(${idx}, this.checked)" style="width:auto;">
                    <strong>Q${idx + 1}.</strong> ${escapeHTML(q.difficulty || "Medium")} | ${escapeHTML(q.style || "Conceptual")}
                    ${q.isDuplicate ? '<span style="color:#f87171; font-weight:bold;">(Duplicate)</span>' : ""}
                </label>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm" onclick="openStudioEdit(${idx})">✏️ Edit</button>
                    <button type="button" class="btn btn-sm" onclick="regenerateSingleStudioMCQ(${idx})">🔄 Regenerate</button>
                    <button type="button" class="btn btn-sm btn-danger" onclick="deleteSingleAIMCQ(${idx})">🗑️ Delete</button>
                </div>
            </div>
            <div style="font-weight:600; margin-bottom:10px; font-size:14px;">${escapeHTML(q.text)}</div>
            ${renderOpt("A", q.optA)}
            ${renderOpt("B", q.optB)}
            ${renderOpt("C", q.optC)}
            ${renderOpt("D", q.optD)}
            <details style="margin-top:8px; font-size:12px; color:#94a3b8; background:rgba(56,189,248,0.07); padding:6px 10px; border-radius:6px;">
                <summary style="cursor:pointer; color:#38bdf8; font-weight:500;">✨ View AI Explanation</summary>
                <p style="margin:6px 0 0 0;">${escapeHTML(q.explanation || "No explanation available.")}</p>
            </details>
        </div>`;
    }).join("");
}

function addBlankAdminAIMCQ() {
    aiAdminGeneratedList.push({
        text: "Enter your custom question here?",
        optA: "Option A",
        optB: "Option B",
        optC: "Option C",
        optD: "Option D",
        correct: "A",
        explanation: "Custom question explanation.",
        difficulty: document.getElementById("ai-admin-difficulty")?.value || "Medium",
        style: document.getElementById("ai-admin-style")?.value || "Conceptual",
        approved: true
    });

    const newIdx = aiAdminGeneratedList.length - 1;
    aiAdminEditingIndex = newIdx;

    const previewSection = document.getElementById("ai-admin-preview-section");
    if (previewSection) previewSection.style.display = "block";

    renderAdminAIPreviewList();

    // Smooth-scroll to the newly added question card & auto-focus/select input
    requestAnimationFrame(() => {
        const newCard = document.getElementById(`studio-card-${newIdx}`);
        const qInput = document.getElementById(`studio-edit-q-${newIdx}`);
        if (newCard) {
            newCard.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (qInput) {
            qInput.focus();
            qInput.select();
        }
    });
}
// ==========================================
// 6. TOOLBAR ACTIONS, SINGLE REGEN & SUPABASE SAVE
// ==========================================
function updateStudioApprovedCount() {
    const el = document.getElementById("ai-approved-count");
    if (el) el.textContent = aiAdminGeneratedList.filter(q => q.approved).length;
}

function toggleStudioApprove(idx, checked) {
    if (aiAdminGeneratedList[idx]) {
        aiAdminGeneratedList[idx].approved = checked;
        updateStudioApprovedCount();
    }
}

function toggleSelectAllAdminAI() {
    const allChecked = aiAdminGeneratedList.every(q => q.approved);
    aiAdminGeneratedList.forEach(q => (q.approved = !allChecked));
    renderAdminAIPreviewList();
}

function toggleSelectAllAiMCQs() {
    toggleSelectAllAdminAI();
}

function exportAdminAIJSON() {
    if (aiAdminGeneratedList.length === 0) return;
    const blob = new Blob([JSON.stringify(aiAdminGeneratedList, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ai-studio-mcqs-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function exportAiMCQsJSON() {
    exportAdminAIJSON();
}

function openStudioEdit(idx) {
    aiAdminEditingIndex = idx;
    renderAdminAIPreviewList();
}

function cancelStudioEdit() {
    aiAdminEditingIndex = -1;
    renderAdminAIPreviewList();
}

function saveStudioEdit(idx) {
    const q = aiAdminGeneratedList[idx];
    if (!q) return;
    q.text = document.getElementById(`studio-edit-q-${idx}`).value.trim();
    q.optA = document.getElementById(`studio-edit-a-${idx}`).value.trim();
    q.optB = document.getElementById(`studio-edit-b-${idx}`).value.trim();
    q.optC = document.getElementById(`studio-edit-c-${idx}`).value.trim();
    q.optD = document.getElementById(`studio-edit-d-${idx}`).value.trim();
    q.correct = document.getElementById(`studio-edit-corr-${idx}`).value;
    q.explanation = document.getElementById(`studio-edit-exp-${idx}`).value.trim();
    aiAdminEditingIndex = -1;
    renderAdminAIPreviewList();
}

function deleteSingleAIMCQ(idx) {
    aiAdminGeneratedList.splice(idx, 1);
    if (aiAdminEditingIndex === idx) aiAdminEditingIndex = -1;
    renderAdminAIPreviewList();
}

async function regenerateSingleStudioMCQ(idx) {
    const oldQ = aiAdminGeneratedList[idx];
    if (!oldQ) return;
    const subject = document.getElementById("ai-admin-subject").value;
    showAlert("ai-admin-alert", `Regenerating Q${idx + 1}...`, "warning");

    const prompt = `Subject: ${subject}. Generate 1 different replacement MCQ (Difficulty: ${oldQ.difficulty}, Style: ${oldQ.style}) not repeating: "${oldQ.text}"`;
    try {
        const resp = await fetch(WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ subject, topic: prompt, difficulty: oldQ.difficulty, count: 1 })
        });
        const data = await resp.json();
        const arr = Array.isArray(data) ? data : (data.questions || []);
        if (arr[0]) {
            const nq = arr[0];
            aiAdminGeneratedList[idx] = {
                text: nq.text || nq.question || "",
                optA: nq.optA || nq.opt_a || "",
                optB: nq.optB || nq.opt_b || "",
                optC: nq.optC || nq.opt_c || "",
                optD: nq.optD || nq.opt_d || "",
                correct: String(nq.correct || "A").trim().toUpperCase().charAt(0),
                explanation: nq.explanation || "Regenerated by AI.",
                difficulty: oldQ.difficulty,
                style: oldQ.style,
                approved: true
            };
            renderAdminAIPreviewList();
            showAlert("ai-admin-alert", `[✓] Q${idx + 1} regenerated!`, "success");
        }
    } catch (err) {
        showAlert("ai-admin-alert", "[!] Failed to regenerate: " + err.message, "error");
    }
}

async function saveAllApprovedAIToSupabase() {
    const approvedItems = aiAdminGeneratedList.filter(q => q.approved);
    if (approvedItems.length === 0) {
        return showAlert("ai-admin-alert", "[!] Please select at least one question checkbox to save.", "error");
    }
    if (aiAdminEditingIndex !== -1) {
        return showAlert("ai-admin-alert", "[!] Please finish or cancel editing the open question first.", "error");
    }

    const subject = document.getElementById("ai-admin-subject").value;
    const saveBtn = document.getElementById("btn-save-all-ai-supabase");
    const origHTML = saveBtn.innerHTML;
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving to Supabase...";
    hideAlert("ai-admin-alert");

    const rowsToInsert = approvedItems.map(q => ({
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
        aiAdminGeneratedList = aiAdminGeneratedList.filter(q => !q.approved);

        if (aiAdminGeneratedList.length === 0) {
            document.getElementById("ai-admin-preview-list").innerHTML = "";
            document.getElementById("ai-admin-preview-section").style.display = "none";
        } else {
            renderAdminAIPreviewList();
        }

        saveBtn.disabled = false;
        saveBtn.innerHTML = origHTML;
        updateStudioApprovedCount();
        showAlert("ai-admin-alert", `[✓] ${savedCount} approved AI-generated questions saved live!`, "success");
    } catch (err) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = origHTML;
        updateStudioApprovedCount();
        showAlert("ai-admin-alert", "[!] Error saving questions to Supabase. Please check connection.", "error");
    }
}
