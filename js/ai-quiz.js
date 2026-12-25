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
// =========================================================================
// AI QUESTION STUDIO UPGRADE (ADDED BELOW LINE 440) - PART 1
// =========================================================================
let aiAdminSourceMode = "topic";

// 1. Switch Source Tabs (By Topic / PDF Upload / Code Snippet)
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

// 2. PDF / TXT File Upload & Extraction using PDF.js
async function handleAiFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const notesEl = document.getElementById("ai-admin-notes");
    showAlert("ai-admin-alert", `Reading "${file.name}"...`, "info");

    try {
        if (file.name.toLowerCase().endsWith(".txt") || file.type === "text/plain") {
            const text = await file.text();
            notesEl.value = text.slice(0, 15000);
            showAlert("ai-admin-alert", `[✓] Loaded "${file.name}" successfully!`, "success");
        } else if (file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf") {
            if (typeof pdfjsLib === "undefined") {
                return showAlert("ai-admin-alert", "[!] PDF.js library not loaded in index.html.");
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
            showAlert("ai-admin-alert", "[!] Please select a valid .pdf or .txt file.");
        }
    } catch (err) {
        console.error("File Extraction Error:", err);
        showAlert("ai-admin-alert", "[!] Error reading file: " + err.message);
    }
}
// =========================================================================
// AI QUESTION STUDIO UPGRADE - PART 2 (GENERATION & DUPLICATE CHECK)
// =========================================================================

// 3. Upgraded Generate MCQs with AI Studio (Topic + PDF + Code + Style + Explanation)
async function generateAdminAIMCQ() {
    const subject = document.getElementById("ai-admin-subject").value;
    const difficulty = document.getElementById("ai-admin-difficulty")?.value || "Medium";
    const style = document.getElementById("ai-admin-style")?.value || "Conceptual";
    const count = parseInt(document.getElementById("ai-admin-count")?.value || "10", 10);

    let inputLabel = "";
    let inputContent = "";

    if (aiAdminSourceMode === "topic") {
        const topic = document.getElementById("ai-admin-topic").value.trim();
        if (!topic) return showAlert("ai-admin-alert", "[!] Please enter a Topic Name first.");
        inputLabel = `Topic: ${topic}`;
        inputContent = topic;
    } else if (aiAdminSourceMode === "pdf") {
        const notes = document.getElementById("ai-admin-notes").value.trim();
        if (!notes) return showAlert("ai-admin-alert", "[!] Please upload a PDF/TXT file or paste study notes.");
        inputLabel = "Study Notes / Lecture PDF";
        inputContent = notes;
    } else if (aiAdminSourceMode === "code") {
        const code = document.getElementById("ai-admin-code").value.trim();
        if (!code) return showAlert("ai-admin-alert", "[!] Please paste a code snippet first.");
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
            const webhookUrl = (typeof MAKE_WEBHOOK_URL !== "undefined") ? MAKE_WEBHOOK_URL : "";
            if (!webhookUrl) throw new Error("Webhook URL not found in config.js");
            const resp = await fetch(webhookUrl, {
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
        showAlert("ai-admin-alert", "[!] " + err.message);
    } finally {
        genBtn.disabled = false;
        if (regenAllBtn) regenAllBtn.disabled = false;
        genBtn.innerHTML = origHTML;
    }
}

// 4. Duplicate Checker against Supabase custom_questions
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
// =========================================================================
// AI QUESTION STUDIO UPGRADE - PART 3 (PREVIEW CARDS & EDIT UI)
// =========================================================================

// 5. Render Upgraded Preview Cards (Checkbox, Badges, Options, Explanation, Edit, Regen, Delete)
function renderAdminAIPreviewList() {
    const container = document.getElementById("ai-admin-preview-list");
    if (!container) return;

    updateStudioApprovedCount();

    if (aiAdminGeneratedList.length === 0) {
        container.innerHTML = `<div style="text-align:center; color:var(--muted); padding:15px;">No questions left. Generate new MCQs or click "+ Add Question".</div>`;
        return;
    }

    container.innerHTML = aiAdminGeneratedList.map((q, idx) => {
        if (aiAdminEditingIndex === idx) {
            return `
            <div style="background:rgba(15,23,42,0.85); border:1px solid var(--cyan); border-radius:10px; padding:14px; margin-bottom:12px;">
                <div style="color:var(--cyan); font-weight:600; margin-bottom:8px;">Editing Q${idx + 1}</div>
                <textarea id="studio-edit-q-${idx}" rows="2" style="width:100%; margin-bottom:8px;">${q.text}</textarea>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
                    <input type="text" id="studio-edit-a-${idx}" value="${q.optA}" placeholder="Option A">
                    <input type="text" id="studio-edit-b-${idx}" value="${q.optB}" placeholder="Option B">
                    <input type="text" id="studio-edit-c-${idx}" value="${q.optC}" placeholder="Option C">
                    <input type="text" id="studio-edit-d-${idx}" value="${q.optD}" placeholder="Option D">
                </div>
                <div style="display:flex; gap:8px; align-items:center; margin-bottom:10px; flex-wrap:wrap;">
                    <label style="margin:0;">Correct:</label>
                    <select id="studio-edit-corr-${idx}" style="width:auto;">
                        <option value="A" ${q.correct === "A" ? "selected" : ""}>A</option>
                        <option value="B" ${q.correct === "B" ? "selected" : ""}>B</option>
                        <option value="C" ${q.correct === "C" ? "selected" : ""}>C</option>
                        <option value="D" ${q.correct === "D" ? "selected" : ""}>D</option>
                    </select>
                    <input type="text" id="studio-edit-exp-${idx}" value="${q.explanation || ""}" placeholder="AI Explanation" style="flex:1; min-width:180px;">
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
                    : "background:rgba(255,255,255,0.03); color:var(--text);"
            }">${isRight ? "✓ " : ""}(${letter}) ${text}</div>`;
        };

        return `
        <div style="background:rgba(15,23,42,0.65); border:1px solid ${q.isDuplicate ? "#ef4444" : "rgba(56,189,248,0.25)"}; border-radius:10px; padding:14px; margin-bottom:12px;">
            <div class="flex-between" style="margin-bottom:8px; flex-wrap:wrap; gap:6px;">
                <label style="display:flex; align-items:center; gap:8px; cursor:pointer; margin:0; font-size:12px; color:var(--cyan);">
                    <input type="checkbox" ${q.approved ? "checked" : ""} onchange="toggleStudioApprove(${idx}, this.checked)" style="width:auto;">
                    <strong>Q${idx + 1}.</strong> ${q.difficulty || "Medium"} | ${q.style || "Conceptual"}
                    ${q.isDuplicate ? '<span style="color:#f87171; font-weight:bold;">(Duplicate)</span>' : ""}
                </label>
                <div style="display:flex; gap:6px;">
                    <button type="button" class="btn btn-sm" onclick="openStudioEdit(${idx})">✏️ Edit</button>
                    <button type="button" class="btn btn-sm" onclick="regenerateSingleStudioMCQ(${idx})">🔄 Regenerate</button>
                    <button type="button" class="btn btn-sm btn-danger" onclick="deleteSingleAIMCQ(${idx})">🗑️ Delete</button>
                </div>
            </div>
            <div style="font-weight:600; margin-bottom:10px; font-size:14px;">${q.text}</div>
            ${renderOpt("A", q.optA)}
            ${renderOpt("B", q.optB)}
            ${renderOpt("C", q.optC)}
            ${renderOpt("D", q.optD)}
            <details style="margin-top:8px; font-size:12px; color:#94a3b8; background:rgba(56,189,248,0.07); padding:6px 10px; border-radius:6px;">
                <summary style="cursor:pointer; color:#38bdf8; font-weight:500;">✨ View AI Explanation</summary>
                <p style="margin:6px 0 0 0;">${q.explanation || "No explanation available."}</p>
            </details>
        </div>`;
    }).join("");
}
// =========================================================================
// AI QUESTION STUDIO UPGRADE - PART 4 (TOOLBAR, EDIT & SUPABASE SAVE)
// =========================================================================

// 6. Selection, Toolbar Actions & Edit Helpers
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
    aiAdminEditingIndex = aiAdminGeneratedList.length - 1;
    renderAdminAIPreviewList();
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

async function regenerateSingleStudioMCQ(idx) {
    const oldQ = aiAdminGeneratedList[idx];
    if (!oldQ) return;
    const subject = document.getElementById("ai-admin-subject").value;
    showAlert("ai-admin-alert", `Regenerating Q${idx + 1}...`, "info");

    const prompt = `Subject: ${subject}. Generate 1 different replacement MCQ (Difficulty: ${oldQ.difficulty}, Style: ${oldQ.style}) not repeating: "${oldQ.text}"`;
    try {
        const webhookUrl = (typeof MAKE_WEBHOOK_URL !== "undefined") ? MAKE_WEBHOOK_URL : "";
        const resp = await fetch(webhookUrl, {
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
        showAlert("ai-admin-alert", "[!] Failed to regenerate: " + err.message);
    }
}

// 7. Save ONLY Checked (Approved) Questions to Supabase Live
async function saveAllApprovedAIToSupabase() {
    const approvedItems = aiAdminGeneratedList.filter(q => q.approved);
    if (approvedItems.length === 0) {
        return showAlert("ai-admin-alert", "[!] Please select at least one question checkbox to save.");
    }
    if (aiAdminEditingIndex !== -1) {
        return showAlert("ai-admin-alert", "[!] Please finish or cancel editing the open question first.");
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
        showAlert("ai-admin-alert", "[!] Error saving questions to Supabase. Please check connection.");
    }
}