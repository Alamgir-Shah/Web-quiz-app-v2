// ==========================================
// USER PRIVATE RECORDS (MY QUIZ RECORDS)
// ==========================================
async function openHighScores() {
    hideAlert("scores-alert");
    const tbody = document.getElementById("scores-tbody");
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--cyan);">Loading your records...</td></tr>`;
    showScreen("screen-scores");

    try {
        const { data, error } = await db
            .from("quiz_results")
            .select("*")
            .eq("user_token", USER_TOKEN)
            .order("created_at", { ascending: false });

        if (error) throw error;

        tbody.innerHTML = "";
        if (!data || data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--text-muted);">No quiz records found on this browser yet!</td></tr>`;
            document.getElementById("btn-clear-scores").style.display = "none";
        } else {
            document.getElementById("btn-clear-scores").style.display = "inline-flex";
            data.forEach(s => {
                const tr = document.createElement("tr");
                const gradeColor = s.grade === "A" ? "var(--cyan)" : "var(--text-main)";
                tr.innerHTML = `
                    <td>${escapeHTML(s.student_name)}</td>
                    <td>${escapeHTML(s.subject)}</td>
                    <td>${escapeHTML(s.marks)}</td>
                    <td>${escapeHTML(s.percentage)}</td>
                    <td style="color:${gradeColor}; font-weight:700;">${escapeHTML(s.grade)}</td>
                `;
                tbody.appendChild(tr);
            });
        }
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--red);">Failed to load records. Check internet connection.</td></tr>`;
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
