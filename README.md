# TaskFlow AI

AI-powered task management system built with **React**, **Django REST Framework**, **MySQL**, and **Google Gemini AI**.

---

## 1. Task Model and State Design

```python
class Task(models.Model):
    class State(models.TextChoices):
        NOT_STARTED = "Not Started"
        IN_PROGRESS = "In Progress"
        COMPLETED = "Completed"

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    state = models.CharField(choices=State.choices, default=State.NOT_STARTED)
    owner = models.ForeignKey(User, on_delete=models.CASCADE)
    priority = models.IntegerField(default=2)  # 1=High, 2=Medium, 3=Low
    due_date = models.DateTimeField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
```

---

## 2. State Transition Rules

```
┌─────────────┐       ┌─────────────┐       ┌─────────────┐
│ Not Started │ ────▶ │ In Progress │ ────▶ │  Completed  │
└─────────────┘       └─────────────┘       └─────────────┘
                                                   │
                                            Terminal State
```

**Rules enforced in `TaskService.change_state()`:**

```python
ALLOWED_TRANSITIONS = {
    "Not Started": ["In Progress"],
    "In Progress": ["Completed"],
    "Completed": [],  # Terminal - no transitions allowed
}
```

All state changes pass through this single function, ensuring consistent validation across API, AI, and UI.

---

## 3. Database Choice and Schema

**MySQL** - Chosen for ACID compliance, ENUM support for states, and production reliability.

```sql
CREATE TABLE tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    state ENUM('Not Started', 'In Progress', 'Completed') DEFAULT 'Not Started',
    owner_id INT NOT NULL REFERENCES users(id),
    priority INT DEFAULT 2,
    due_date DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME ON UPDATE CURRENT_TIMESTAMP,
    INDEX (state), INDEX (owner_id), INDEX (priority)
);
```

---

## 4. How AI Input is Processed and Validated

**Architecture Principle:** AI acts only as an input interpretation layer. It contains no business logic and is treated as untrusted input.

```
User Input ─▶ GeminiParser ─▶ Validation ─▶ TaskService ─▶ Database
    │              │              │              │
    │         (AI Layer)    (Schema Check)  (Business Logic)
    │              │              │              │
    └── Natural Language    Sanitize &      State Machine
                            Validate        Permissions
```

**Key points:**
- AI converts natural language → structured JSON
- Output is validated against strict schema before processing
- System works without AI via structured command API
- All operations route through `TaskService` for business rules

---

## 5. How AI Actions Map to Business Logic

| User Says | AI Action | Service Method |
|-----------|-----------|----------------|
| "Create task X" | `create` | `TaskService.create_task()` |
| "Start task X" | `change_state` → In Progress | `TaskService.change_state()` |
| "Complete task X" | `change_state` → Completed | `TaskService.change_state()` |
| "Show my tasks" | `list` | `TaskService.list_tasks()` |
| "Delete task X" | `delete` | `TaskService.delete_task()` |

The `AICommandHandler` routes parsed commands to the appropriate `TaskService` method. Business logic never lives in the AI layer.

---

## 6. Handling Ambiguous or Invalid Commands

| Scenario | Response |
|----------|----------|
| **No match** | `{ status: "not_found", suggested_actions: [...] }` |
| **Multiple matches** | `{ status: "ambiguous", candidates: [...] }` - User selects one |
| **Invalid transition** | `{ status: "error", hint: "Tasks must go Not Started → In Progress → Completed" }` |
| **Missing fields** | `{ status: "needs_more_info", missing_fields: [...] }` - Shows form |
| **AI unavailable** | Returns error; system still works via structured API |

---

## 7. Key Architectural Decisions

| Decision | Rationale |
|----------|-----------|
| **AI as input layer only** | System works without AI; no business logic in AI layer |
| **Centralized state machine** | Single source of truth in `TaskService` |
| **Server-side AI calls** | Protects API key; validates output before acting |
| **AI output = untrusted** | Full validation prevents hallucinations/injection |
| **Fuzzy title matching** | Better UX for natural language; handles typos |
| **JWT authentication** | Stateless, works well with SPA |

---

## Quick Start

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
# Set DB_*, GEMINI_API_KEY in .env
python manage.py migrate
python manage.py runserver

# Frontend
cd frontend
npm install
npm run dev
```

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18, Vite, TailwindCSS |
| Backend | Django 5, DRF |
| Database | MySQL |
| AI | Google Gemini 2.5 Flash |
| Auth | JWT (SimpleJWT) |
