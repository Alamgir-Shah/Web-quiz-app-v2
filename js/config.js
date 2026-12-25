// ==========================================
// 1. SUPABASE CONNECTION & USER TOKEN SETUP
// ==========================================
const SUPABASE_URL = "https://ilxbufdadmxcxixkzjja.supabase.co";
const SUPABASE_KEY = "sb_publishable__B_sYi6PkIRiJzmJ5_HWCw_lHalO7Bt";

const db = {
    from(table) {
        const headers = {
            "apikey": SUPABASE_KEY,
            "Content-Type": "application/json",
            "Prefer": "return=representation"
        };
        let filters = [];
        let orderBy = "";
        let limitCount = "";

        const builder = {
            eq(col, val) { filters.push(`${col}=eq.${encodeURIComponent(val)}`); return builder; },
            order(col, opts = {}) { orderBy = `order=${col}.${opts.ascending === false ? "desc" : "asc"}`; return builder; },
            limit(n) { limitCount = `limit=${n}`; return builder; },
            select() { return builder; },
            async then(resolve) {
                const params = [...filters, orderBy, limitCount].filter(Boolean).join("&");
                const url = `${SUPABASE_URL}/rest/v1/${table}${params ? "?" + params : ""}`;
                try {
                    const res = await fetch(url, { method: "GET", headers });
                    const data = await res.json();
                    resolve({ data: res.ok ? data : null, error: res.ok ? null : data });
                } catch (err) { resolve({ data: null, error: err }); }
            },
            async insert(rows) {
                try {
                    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, { method: "POST", headers, body: JSON.stringify(rows) });
                    const data = await res.json();
                    return { data: res.ok ? data : null, error: res.ok ? null : data };
                } catch (err) { return { data: null, error: err }; }
            },
            update(values) {
                return {
                    async eq(col, val) {
                        try {
                            const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${col}=eq.${encodeURIComponent(val)}`, { method: "PATCH", headers, body: JSON.stringify(values) });
                            return { error: res.ok ? null : await res.json() };
                        } catch (err) { return { error: err }; }
                    }
                };
            },
            delete() {
                const delFilters = [];
                const delBuilder = {
                    eq(col, val) { delFilters.push(`${col}=eq.${encodeURIComponent(val)}`); return delBuilder; },
                    async then(resolve) {
                        const url = `${SUPABASE_URL}/rest/v1/${table}?${delFilters.join("&")}`;
                        try {
                            const res = await fetch(url, { method: "DELETE", headers });
                            resolve({ error: res.ok ? null : await res.json() });
                        } catch (err) { resolve({ error: err }); }
                    }
                };
                return delBuilder;
            }
        };
        return builder;
    }
};

// Generate or retrieve unique hidden token per browser
function getUserToken() {
    let token = localStorage.getItem("cpp_quiz_user_token");
    if (!token) {
        token = "usr_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 10);
        localStorage.setItem("cpp_quiz_user_token", token);
    }
    return token;
}

const USER_TOKEN = getUserToken();

// ==========================================
// 2. BUILT-IN SYSTEM DEFAULT QUESTIONS
// ==========================================
const DEFAULT_QUESTIONS = {
    "C++ Programming": [
        { subject: "C++ Programming", text: "Which language is used to build this Quiz System?", optA: "Python", optB: "C++", optC: "Java", optD: "HTML", correct: "B" },
        { subject: "C++ Programming", text: "Which symbol is used to end a statement in C++?", optA: ".", optB: ":", optC: ";", optD: ",", correct: "C" },
        { subject: "C++ Programming", text: "Which header file is required for cout and cin?", optA: "<math.h>", optB: "<string>", optC: "<iostream>", optD: "<stdio.h>", correct: "C" },
        { subject: "C++ Programming", text: "Which data type stores whole numbers in C++?", optA: "float", optB: "char", optC: "int", optD: "bool", correct: "C" }
    ],
    "Computer Fundamentals": [
        { subject: "Computer Fundamentals", text: "What is known as the brain of the computer?", optA: "Monitor", optB: "CPU", optC: "Keyboard", optD: "Mouse", correct: "B" },
        { subject: "Computer Fundamentals", text: "Which memory is temporary (volatile)?", optA: "ROM", optB: "Hard Disk", optC: "RAM", optD: "USB", correct: "C" },
        { subject: "Computer Fundamentals", text: "1 Byte is equal to how many bits?", optA: "4 bits", optB: "8 bits", optC: "16 bits", optD: "32 bits", correct: "B" },
        { subject: "Computer Fundamentals", text: "Which of the following is an input device?", optA: "Printer", optB: "Speaker", optC: "Monitor", optD: "Scanner", correct: "D" }
    ],
    "Artificial Intelligence": [
        { subject: "Artificial Intelligence", text: "What does AI stand for?", optA: "Automated Internet", optB: "Artificial Intelligence", optC: "Advanced Interface", optD: "Auto Input", correct: "B" },
        { subject: "Artificial Intelligence", text: "Which language is most popular for AI?", optA: "HTML", optB: "CSS", optC: "Python", optD: "SQL", correct: "C" },
        { subject: "Artificial Intelligence", text: "A program that chats like a human is called?", optA: "Compiler", optB: "Chatbot", optC: "Antivirus", optD: "Browser", correct: "B" },
        { subject: "Artificial Intelligence", text: "Who is known as the father of AI?", optA: "Charles Babbage", optB: "John McCarthy", optC: "Bill Gates", optD: "Elon Musk", correct: "B" }
    ],
    "ICT": [
        { subject: "ICT", text: "What does ICT stand for?", optA: "Information and Communication Technology", optB: "Internet and Computer Tools", optC: "Internal Control Technique", optD: "Input Code Transfer", correct: "A" },
        { subject: "ICT", text: "What is the full form of WWW?", optA: "World Web Window", optB: "World Wide Web", optC: "Wide World Web", optD: "Web World Wide", correct: "B" },
        { subject: "ICT", text: "Which device connects a computer to the Internet?", optA: "Printer", optB: "Router", optC: "Scanner", optD: "Projector", correct: "B" },
        { subject: "ICT", text: "Which of the following is a web browser?", optA: "MS Word", optB: "Google Chrome", optC: "Windows 10", optD: "VLC Player", correct: "B" }
    ]
};

const SUBJECTS = ["C++ Programming", "Computer Fundamentals", "Artificial Intelligence", "ICT"];

// ==========================================
// 3. SHARED GLOBAL STATE & HELPER FUNCTIONS
// ==========================================
let currentFlow = "";
let activeSubject = "";
let editingQuestionId = null;
let cachedCustomQuestions = [];

let quizQuestions = [];
let currentQIndex = 0;
let quizScore = 0;
let studentName = "";
let timerInterval = null;
let timeRemaining = 45;
let isRetakeOverwrite = false;
let pendingQuizSubject = "";

const ADMIN_PASS = "alamgirquiz@111";
let loginAttempts = 0;
const MAX_ATTEMPTS = 2;

function escapeHTML(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "'");
}

function formatDateTime(isoStr) {
    if (!isoStr) return "N/A";
    const d = new Date(isoStr);
    return d.toLocaleString("en-PK", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function showScreen(screenId) {
    clearInterval(timerInterval);
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.getElementById(screenId).classList.add("active");
}

function showAlert(elId, msg, type = "error") {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = "alert alert-" + type;
    el.textContent = msg;
    el.style.display = "block";
    el.scrollIntoView({ behavior: "smooth", block: "center" });
}

function hideAlert(elId) {
    const el = document.getElementById(elId);
    if (el) el.style.display = "none";
}

function exitSystem() {
    if (confirm("Are you sure you want to exit the Quiz System?")) {
        window.close();
        window.location.replace("about:blank");
    }
}

async function fetchAllCustomQuestions() {
    const { data, error } = await db
        .from("custom_questions")
        .select("*")
        .order("id", { ascending: true });

    if (error) {
        console.error("Error loading custom questions:", error);
        return [];
    }
    return (data || []).map(row => ({
        id: row.id,
        subject: row.subject,
        text: row.question_text,
        optA: row.opt_a,
        optB: row.opt_b,
        optC: row.opt_c,
        optD: row.opt_d,
        correct: row.correct_opt
    }));
}
