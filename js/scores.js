// ==========================================
// HIGH SCORES & LEADERBOARD + MY QUIZ RECORDS
// ==========================================
let cachedHighScoresData = [];

function parsePercentValue(percentStr) {
    if (!percentStr) return 0;
    const num = parseFloat(String(percentStr).replace("%", ""));
    return isNaN(num) ? 0 : num;
}

function getGradePillClass(grade) {
    const g = String(grade || "").toUpperCase();
    if (g === "A" || g === "B") return "grade-pill";
    if (g === "C" || g === "D") return "grade-pill grade-mid";
    return "grade-pill grade-fail";
}

function renderHighScoresTable() {
    const tbody = document.getElementById("scores-tbody");
    const filterEl = document.getElementById("scores-subject-filter");
    const selectedSubject = filterEl ? filterEl.value : "ALL";

    if (!tbody) return;
    tbody.innerHTML = "";

    let filtered = [...cachedHighScoresData];
    if (selectedSubject && selectedSubject !== "ALL") {
        filtered = filtered.filter(item => item.subject === selectedSubject);
    }

    // Sort highest percentage first for ranked leaderboard view
    filtered.sort((a, b) => parsePercentValue(b.percentage) - parsePercentValue(a.percentage));

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--text-muted);">No quiz records found for this selection yet!</td></tr>`;
        return;
    }

    filtered.forEach((s, index) => {
        const tr = document.createElement("tr");
        const rankNum = index + 1;
        const pillClass = getGradePillClass(s.grade);

        tr.innerHTML = `
            <td class="rank-badge">#${rankNum}</td>
            <td>${escapeHTML(s.student_name)}</td>
            <td>${escapeHTML(s.subject)}</td>
            <td>${escapeHTML(s.marks)}</td>
            <td>${escapeHTML(s.percentage)}</td>
            <td><span class="${pillClass}">${escapeHTML(s.grade)}</span></td>
        `;
        tbody.appendChild(tr);
    });
}

async function openHighScores() {
    hideAlert("scores-alert");
    const tbody = document.getElementById("scores-tbody");
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--cyan);">Loading leaderboard records...</td></tr>`;
    showScreen("screen-scores");

    try {
        const { data, error } = await db
            .from("quiz_results")
            .select("*")
            .eq("user_token", USER_TOKEN)
            .order("created_at", { ascending: false });

        if (error) throw error;

        cachedHighScoresData = data || [];

        const clearBtn = document.getElementById("btn-clear-scores");
        if (clearBtn) {
            clearBtn.style.display = cachedHighScoresData.length === 0 ? "none" : "inline-flex";
        }

        // Populate filter dropdown dynamically with any custom AI subjects too
        const filterEl = document.getElementById("scores-subject-filter");
        if (filterEl) {
            const baseSubjects = ["C++ Programming", "Computer Fundamentals", "Artificial Intelligence", "ICT", "All Subjects"];
            const extraSubjects = [...new Set(cachedHighScoresData.map(r => r.subject).filter(sub => sub && !baseSubjects.includes(sub)))];
            const prevVal = filterEl.value || "ALL";

            filterEl.innerHTML = `<option value="ALL">All Subjects</option>`;
            [...baseSubjects, ...extraSubjects].forEach(sub => {
                const opt = document.createElement("option");
                opt.value = sub;
                opt.textContent = sub;
                filterEl.appendChild(opt);
            });
            filterEl.value = [...filterEl.options].some(o => o.value === prevVal) ? prevVal : "ALL";
        }

        renderHighScoresTable();
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--red);">Failed to load records. Check internet connection.</td></tr>`;
    }
}

async function clearHighScores() {
    if (!confirm("Are you sure you want to permanently delete all your quiz records from this browser?")) return;

    const btn = document.getElementById("btn-clear-scores");
    btn.disabled = true;
    btn.textContent = "Deleting...";

    try {
        const { error } = await db
            .from("quiz_results")
            .delete()
            .eq("user_token", USER_TOKEN);

        if (error) throw error;

        btn.disabled = false;
        btn.textContent = "Clear My Records";
        await openHighScores();
        showAlert("scores-alert", "[✓] Your quiz records have been permanently deleted!", "success");
    } catch (err) {
        btn.disabled = false;
        btn.textContent = "Clear My Records";
        showAlert("scores-alert", "[!] Error deleting records. Please try again.", "error");
    }
}
