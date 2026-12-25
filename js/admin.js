// ==========================================
// 1. ADMIN LOGIN & ADD / VIEW QUESTIONS
// ==========================================
function openAdminLogin() {
    loginAttempts = 0;
    document.getElementById("admin-pass-input").value = "";
    hideAlert("login-alert");
    showScreen("screen-admin-login");
}

function verifyAdminLogin(e) {
    const pass = document.getElementById("admin-pass-input").value;
    if (pass === ADMIN_PASS) {
        loginAttempts = 0;
        showScreen("screen-admin-panel");
        return;
    }

    loginAttempts++;
    if (loginAttempts < MAX_ATTEMPTS) {
        const isCapsOn = e && typeof e.getModifierState === "function" && e.getModifierState("CapsLock");
        const msg = isCapsOn
            ? "[!] Caps Lock might be ON — please check your Caps Lock key and try again."
            : "[X] Incorrect password! Please check your password and try again.";
        showAlert("login-alert", msg, "error");
    } else {
        alert("[X] Access Denied! Maximum attempts reached.");
        showScreen("screen-main");
    }
}

function openAddQuestionForm(subject) {
    document.getElementById("add-q-header").textContent = `ADD NEW ${subject.toUpperCase()} QUESTION`;
    hideAlert("add-q-alert");
    document.getElementById("new-q-text").value = "";
    document.getElementById("new-opt-a").value = "";
    document.getElementById("new-opt-b").value = "";
    document.getElementById("new-opt-c").value = "";
    document.getElementById("new-opt-d").value = "";
    document.getElementById("new-correct").value = "";
    showScreen("screen-admin-add");
}

async function saveNewQuestion() {
    const qText = document.getElementById("new-q-text").value.trim();
    const optA = document.getElementById("new-opt-a").value.trim();
    const optB = document.getElementById("new-opt-b").value.trim();
    const optC = document.getElementById("new-opt-c").value.trim();
    const optD = document.getElementById("new-opt-d").value.trim();
    const correct = document.getElementById("new-correct").value;

    if (!qText) return showAlert("add-q-alert", "[!] Error: Question statement cannot be empty!", "error");
    if (!optA || !optB || !optC || !optD) return showAlert("add-q-alert", "[!] Error: All options (A, B, C, D) are required!", "error");

    const uniqueOpts = new Set([optA.toLowerCase(), optB.toLowerCase(), optC.toLowerCase(), optD.toLowerCase()]);
    if (uniqueOpts.size !== 4) {
        return showAlert("add-q-alert", "[!] Error: Duplicate option detected! Options A, B, C, and D must all be unique.", "error");
    }

    if (!correct) return showAlert("add-q-alert", "[!] Error: Please select the Correct Option (A/B/C/D).", "error");

    const btn = document.getElementById("btn-save-new-q");
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Saving Question...";

    try {
        const { error } = await db
            .from("custom_questions")
            .insert([{
                subject: activeSubject,
                question_text: qText,
                opt_a: optA,
                opt_b: optB,
                opt_c: optC,
                opt_d: optD,
                correct_opt: correct
            }]);

        if (error) throw error;

        btn.disabled = false;
        btn.textContent = origText;
        showAlert("add-q-alert", "[✓] Question saved successfully! Available globally for all students.", "success");
        document.getElementById("new-q-text").value = "";
        document.getElementById("new-opt-a").value = "";
        document.getElementById("new-opt-b").value = "";
        document.getElementById("new-opt-c").value = "";
        document.getElementById("new-opt-d").value = "";
        document.getElementById("new-correct").value = "";
    } catch (err) {
        btn.disabled = false;
        btn.textContent = origText;
        showAlert("add-q-alert", "[!] Error saving question. Check your internet connection.", "error");
    }
}

async function openViewQuestionsScreen(subject) {
    document.getElementById("view-q-header").textContent = `VIEW ${subject.toUpperCase()} QUESTIONS`;
    showScreen("screen-admin-view");
    await renderViewQuestions("default");
}

async function renderViewQuestions(mode) {
    hideAlert("view-q-alert");
    const container = document.getElementById("view-q-container");
    container.innerHTML = "";

    document.getElementById("tab-default").style.borderColor = mode === "default" ? "var(--cyan)" : "var(--card-border)";
    document.getElementById("tab-custom").style.borderColor = mode === "custom" ? "var(--cyan)" : "var(--card-border)";

    if (mode === "default") {
        const note = document.createElement("p");
        note.style.color = "var(--text-muted)";
        note.style.marginBottom = "12px";
        note.style.fontSize = "0.9rem";
        note.textContent = "[Note: These built-in questions are read-only and cannot be edited or deleted]";
        container.appendChild(note);

        const list = DEFAULT_QUESTIONS[activeSubject] || [];
        list.forEach((q, i) => {
            container.innerHTML += `
                <div class="q-item-box">
                    <h4>Q${i + 1}. ${escapeHTML(q.text)}</h4>
                    <div class="q-item-opts">
                        <div>A) ${escapeHTML(q.optA)}</div>
                        <div>B) ${escapeHTML(q.optB)}</div>
                        <div>C) ${escapeHTML(q.optC)}</div>
                        <div>D) ${escapeHTML(q.optD)}</div>
                    </div>
                    <div class="badge-correct">Correct Answer: ${escapeHTML(q.correct)}</div>
                </div>`;
        });
    } else {
        container.innerHTML = `<p style="color: var(--cyan);">Loading custom questions...</p>`;
        const allCustom = await fetchAllCustomQuestions();
        cachedCustomQuestions = allCustom;
        const customList = allCustom.filter(q => q.subject === activeSubject);
        container.innerHTML = "";

        if (customList.length === 0) {
            container.innerHTML = `
                <div class="q-item-box" style="text-align:center;">
                    <p style="margin-bottom:8px;">[!] No custom saved questions found for <strong>${escapeHTML(activeSubject)}</strong>.</p>
                    <p style="color:var(--text-muted); font-size:0.88rem;">Tip: Go back to Admin Panel and select "Add New Question" to add questions to this bank.</p>
                </div>`;
            return;
        }

        customList.forEach((q, i) => {
            const box = document.createElement("div");
            box.className = "q-item-box";
            box.innerHTML = `
                <h4>Q${i + 1}. ${escapeHTML(q.text)}</h4>
                <div class="q-item-opts">
                    <div>A) ${escapeHTML(q.optA)}</div>
                    <div>B) ${escapeHTML(q.optB)}</div>
                    <div>C) ${escapeHTML(q.optC)}</div>
                    <div>D) ${escapeHTML(q.optD)}</div>
                </div>
                <div class="flex-between">
                    <span class="badge-correct">[Correct Answer: ${escapeHTML(q.correct)}]</span>
                    <div style="display:flex; gap:8px;">
                        <button class="btn btn-sm" onclick="openEditQuestion(${q.id})">Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteSingleCustomQuestion(${q.id}, 'view')">Delete</button>
                    </div>
                </div>`;
            container.appendChild(box);
        });
    }
}
// ==========================================
// 2. EDIT, DELETE & ALL STUDENTS RESULTS
// ==========================================
function openEditQuestion(id) {
    const q = cachedCustomQuestions.find(item => item.id === id);
    if (!q) return;

    editingQuestionId = id;
    hideAlert("edit-q-alert");
    document.getElementById("edit-q-text").value = q.text;
    document.getElementById("edit-opt-a").value = q.optA;
    document.getElementById("edit-opt-b").value = q.optB;
    document.getElementById("edit-opt-c").value = q.optC;
    document.getElementById("edit-opt-d").value = q.optD;
    document.getElementById("edit-correct").value = q.correct;
    showScreen("screen-admin-edit");
}

async function updateCustomQuestion() {
    const qText = document.getElementById("edit-q-text").value.trim();
    const optA = document.getElementById("edit-opt-a").value.trim();
    const optB = document.getElementById("edit-opt-b").value.trim();
    const optC = document.getElementById("edit-opt-c").value.trim();
    const optD = document.getElementById("edit-opt-d").value.trim();
    const correct = document.getElementById("edit-correct").value;

    if (!qText || !optA || !optB || !optC || !optD) {
        return showAlert("edit-q-alert", "[!] Error: Fields cannot be empty!", "error");
    }

    const uniqueOpts = new Set([optA.toLowerCase(), optB.toLowerCase(), optC.toLowerCase(), optD.toLowerCase()]);
    if (uniqueOpts.size !== 4) {
        return showAlert("edit-q-alert", "[!] Error: Duplicate option detected! Options A, B, C, and D must all be unique.", "error");
    }

    const btn = document.getElementById("btn-update-q");
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Updating...";

    try {
        const { error } = await db
            .from("custom_questions")
            .update({
                question_text: qText,
                opt_a: optA,
                opt_b: optB,
                opt_c: optC,
                opt_d: optD,
                correct_opt: correct
            })
            .eq("id", editingQuestionId);

        if (error) throw error;

        btn.disabled = false;
        btn.textContent = origText;
        showScreen("screen-admin-view");
        await renderViewQuestions("custom");
        showAlert("view-q-alert", "[✓] Question updated successfully!", "success");
    } catch (err) {
        btn.disabled = false;
        btn.textContent = origText;
        showAlert("edit-q-alert", "[!] Error updating question. Check your internet connection.", "error");
    }
}

async function backToCustomView() {
    showScreen("screen-admin-view");
    await renderViewQuestions("custom");
}

async function openDeleteQuestionsScreen(subject) {
    document.getElementById("del-q-header").textContent = `DELETE QUESTION (${subject})`;
    hideAlert("del-q-alert");
    const container = document.getElementById("del-q-container");
    container.innerHTML = `<p style="color: var(--cyan);">Loading questions...</p>`;
    document.getElementById("btn-delete-all").style.display = "none";
    showScreen("screen-admin-delete");

    const allCustom = await fetchAllCustomQuestions();
    const customList = allCustom.filter(q => q.subject === subject);
    container.innerHTML = "";
    document.getElementById("btn-delete-all").style.display = customList.length > 0 ? "inline-flex" : "none";

    if (customList.length === 0) {
        container.innerHTML = `<p style="color: var(--text-muted);">No saved custom questions found to delete for ${escapeHTML(subject)}.</p>`;
    } else {
        customList.forEach((q, i) => {
            const row = document.createElement("div");
            row.className = "q-item-box";
            row.innerHTML = `
                <div class="flex-between" style="margin-bottom: 8px;">
                    <h4 style="margin-bottom: 0;">Q${i + 1}. ${escapeHTML(q.text)}</h4>
                    <button class="btn btn-danger btn-sm" onclick="deleteSingleCustomQuestion(${q.id}, 'delete')">Delete</button>
                </div>
                <div class="q-item-opts">
                    <div>A) ${escapeHTML(q.optA)}</div>
                    <div>B) ${escapeHTML(q.optB)}</div>
                    <div>C) ${escapeHTML(q.optC)}</div>
                    <div>D) ${escapeHTML(q.optD)}</div>
                </div>
                <div class="badge-correct">[Correct Answer: ${escapeHTML(q.correct)}]</div>
            `;
            container.appendChild(row);
        });
    }
}

async function deleteSingleCustomQuestion(id, sourceScreen) {
    if (!confirm("Are you sure you want to delete this question?")) return;

    try {
        const { error } = await db
            .from("custom_questions")
            .delete()
            .eq("id", id);

        if (error) throw error;

        if (sourceScreen === "view") {
            await renderViewQuestions("custom");
            showAlert("view-q-alert", "[+] Question deleted successfully!", "success");
        } else {
            await openDeleteQuestionsScreen(activeSubject);
            showAlert("del-q-alert", "[+] Question deleted successfully!", "success");
        }
    } catch (err) {
        alert("[!] Error deleting question. Check your internet connection.");
    }
}

async function deleteAllSubjectQuestions() {
    if (!confirm(`Are you sure you want to delete ALL custom questions in ${activeSubject}?`)) return;

    try {
        const { error } = await db
            .from("custom_questions")
            .delete()
            .eq("subject", activeSubject);

        if (error) throw error;

        await openDeleteQuestionsScreen(activeSubject);
        showAlert("del-q-alert", `[+] All custom questions for ${activeSubject} deleted!`, "success");
    } catch (err) {
        showAlert("del-q-alert", "[!] Error deleting questions. Check your internet connection.", "error");
    }
}

async function openAdminAllResults() {
    document.getElementById("admin-subject-filter").value = "ALL";
    hideAlert("admin-res-alert");
    showScreen("screen-admin-results");
    await loadAdminAllResults();
}

async function loadAdminAllResults() {
    const filterSub = document.getElementById("admin-subject-filter").value;
    const tbody = document.getElementById("admin-res-tbody");
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color: var(--cyan);">Loading all students results...</td></tr>`;

    try {
        let query = db
            .from("quiz_results")
            .select("*")
            .order("created_at", { ascending: false });

        if (filterSub !== "ALL") {
            query = query.eq("subject", filterSub);
        }

        const { data, error } = await query;
        if (error) throw error;

        tbody.innerHTML = "";
        if (!data || data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color: var(--text-muted);">No student records found!</td></tr>`;
            return;
        }

        data.forEach(row => {
            const tr = document.createElement("tr");
            const gradeColor = row.grade === "A" ? "var(--cyan)" : "var(--text-main)";
            const maskedToken = row.user_token ? `${escapeHTML(row.user_token.substring(0, 8))}...` : "N/A";
            tr.innerHTML = `
                <td style="font-family: monospace; color: var(--text-muted);">${maskedToken}</td>
                <td>${escapeHTML(row.student_name)}</td>
                <td>${escapeHTML(row.subject)}</td>
                <td>${escapeHTML(row.marks)}</td>
                <td>${escapeHTML(row.percentage)}</td>
                <td style="color:${gradeColor}; font-weight:700;">${escapeHTML(row.grade)}</td>
                <td style="font-size:0.82rem; color:var(--text-muted);">${formatDateTime(row.created_at)}</td>
                <td><button class="btn btn-danger btn-sm" onclick="adminDeleteStudentResult(${row.id})">Delete</button></td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color: var(--red);">Failed to load results. Check internet connection.</td></tr>`;
    }
}

async function adminDeleteStudentResult(recordId) {
    if (!confirm("Admin Action: Permanently delete this student's record from Supabase?")) return;

    try {
        const { error } = await db
            .from("quiz_results")
            .delete()
            .eq("id", recordId);

        if (error) throw error;

        await loadAdminAllResults();
        showAlert("admin-res-alert", "[+] Student record deleted from database!", "success");
    } catch (err) {
        showAlert("admin-res-alert", "[!] Error deleting record.", "error");
    }
}
// =========================================================================
// BULK SELECT & DELETE FOR ALL STUDENTS RESULTS
// =========================================================================
const _origLoadAdminAllResults = loadAdminAllResults;

loadAdminAllResults = async function() {
    await _origLoadAdminAllResults();
    const tbody = document.getElementById("admin-res-tbody");
    const masterCb = document.getElementById("admin-res-master-cb");
    if (masterCb) masterCb.checked = false;

    if (tbody) {
        const rows = tbody.querySelectorAll("tr");
        rows.forEach(tr => {
            const delBtn = tr.querySelector("button[onclick*='adminDeleteStudentResult']");
            if (delBtn) {
                const match = delBtn.getAttribute("onclick").match(/['"]([^'"]+)['"]|\((\d+)\)/);
                const rowId = match ? (match[1] || match[2]) : "";
                const td = document.createElement("td");
                td.style.textAlign = "center";
                td.innerHTML = `<input type="checkbox" class="admin-res-row-cb" value="${rowId}" onchange="updateSelectedResultsUI()" style="width:auto; cursor:pointer;">`;
                tr.insertBefore(td, tr.firstChild);
            } else {
                const emptyTd = tr.querySelector("td[colspan]");
                if (emptyTd) emptyTd.setAttribute("colspan", "9");
            }
        });
    }
    updateSelectedResultsUI();
};

function updateSelectedResultsUI() {
    const allCbs = document.querySelectorAll(".admin-res-row-cb");
    const checkedCbs = document.querySelectorAll(".admin-res-row-cb:checked");
    const delBtn = document.getElementById("btn-delete-selected-results");
    const countSpan = document.getElementById("selected-results-count");
    const masterCb = document.getElementById("admin-res-master-cb");

    if (countSpan) countSpan.textContent = checkedCbs.length;
    if (delBtn) delBtn.style.display = checkedCbs.length > 0 ? "inline-flex" : "none";
    if (masterCb) masterCb.checked = allCbs.length > 0 && checkedCbs.length === allCbs.length;
}

function toggleMasterResultCheckbox(isChecked) {
    document.querySelectorAll(".admin-res-row-cb").forEach(cb => (cb.checked = isChecked));
    updateSelectedResultsUI();
}

function toggleSelectAllAdminResults() {
    const allCbs = document.querySelectorAll(".admin-res-row-cb");
    if (allCbs.length === 0) return;
    const allSelected = Array.from(allCbs).every(cb => cb.checked);
    toggleMasterResultCheckbox(!allSelected);
}

async function deleteSelectedAdminResults() {
    const checkedCbs = Array.from(document.querySelectorAll(".admin-res-row-cb:checked"));
    if (checkedCbs.length === 0) return;

    const idsToDelete = checkedCbs.map(cb => (/^\d+$/.test(cb.value) ? Number(cb.value) : cb.value));
    if (!confirm(`Are you sure you want to permanently delete ${idsToDelete.length} selected student result(s)?`)) {
        return;
    }

    const delBtn = document.getElementById("btn-delete-selected-results");
    const origHTML = delBtn ? delBtn.innerHTML : "";
    if (delBtn) {
        delBtn.disabled = true;
        delBtn.textContent = "Deleting...";
    }

    try {

        const deletePromises = idsToDelete.map(id =>
            db.from("quiz_results").delete().eq("id", id)
        );
        const results = await Promise.all(deletePromises);
        const failed = results.find(res => res && res.error);
        if (failed) throw failed.error;
        showAlert("admin-res-alert", `[✓] Deleted ${idsToDelete.length} student result(s) successfully!`, "success");
        await loadAdminAllResults();
    } catch (err) {
        console.error("Bulk Delete Error:", err);
        showAlert("admin-res-alert", "[!] Failed to delete selected results: " + err.message);
    } finally {
        if (delBtn) {
            delBtn.disabled = false;
            delBtn.innerHTML = origHTML;
        }
        updateSelectedResultsUI();
    }
}