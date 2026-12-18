import type {
  AssistantRequestDto,
  AssistantResponseDto,
  JournalEntryRequestDto,
  JournalEntryResponseDto,
  LoginRequestDto,
  LoginResponseDto,
  UserRequestDto,
  UserResponseDto,
} from '../types/api';

interface StoredUser extends UserResponseDto {
  password: string;
}

interface StoredEntry extends JournalEntryResponseDto {
  userId: number;
}

interface MockDatabase {
  users: StoredUser[];
  entries: StoredEntry[];
  nextUserId: number;
  nextEntryId: number;
}

const DB_KEY = 'cognify_demo_db_v1';

const DEMO_SEED_ENTRIES = (userId: number): StoredEntry[] => {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  return [
    {
      id: 1,
      userId,
      title: 'Evening Walk by the Lake',
      content:
        'Spent 40 minutes walking along the north trail after finishing the sprint review. No headphones today. Noticed my focus recovered quickly once I stepped away from the desk around 5:30 PM. Drank water after getting back and skipped late coffee.',
      createdAt: hoursAgo(4),
      updatedAt: hoursAgo(4),
    },
    {
      id: 2,
      userId,
      title: 'Deep Work Block & Morning Routine',
      content:
        'Started the morning at 7:15 AM with black coffee and 90 minutes of uninterrupted architecture planning before opening Slack or email. Completed the API schema draft before 10:00 AM. Energy dipped slightly around 2:30 PM after a heavy lunch.',
      createdAt: hoursAgo(28),
      updatedAt: hoursAgo(27),
    },
    {
      id: 3,
      userId,
      title: 'Sleep Log & Late Screen Time',
      content:
        'Slept at 12:40 AM after reading technical docs on my laptop in bed. Woke up at 7:10 AM feeling groggy for the first hour. Needed two cups of coffee before noon. Comparing this to Tuesday when I stopped screens at 10:30 PM and woke up alert at 6:45 AM.',
      createdAt: hoursAgo(54),
      updatedAt: hoursAgo(54),
    },
    {
      id: 4,
      userId,
      title: 'Park Loop & Weekly Review',
      content:
        'Walked two loops around the neighborhood park at lunch (35 minutes). Reviewed weekly goals on paper afterward: 4 out of 5 coding milestones shipped, and every day that included an outdoor walk had higher afternoon task completion.',
      createdAt: hoursAgo(96),
      updatedAt: hoursAgo(96),
    },
  ];
};

function loadDb(): MockDatabase {
  const raw = localStorage.getItem(DB_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as MockDatabase;
    } catch {
      // fall through to re-seed
    }
  }
  const now = new Date().toISOString();
  const seeded: MockDatabase = {
    users: [
      {
        id: 1,
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: 'password123',
        createdAt: now,
        updatedAt: now,
      },
    ],
    entries: DEMO_SEED_ENTRIES(1),
    nextUserId: 2,
    nextEntryId: 5,
  };
  saveDb(seeded);
  return seeded;
}

function saveDb(db: MockDatabase): void {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function delay(ms = 220): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeMockToken(email: string): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({ sub: email, iat: Math.floor(Date.now() / 1000), demo: true })
  );
  return `${header}.${payload}.demo-signature`;
}

function emailFromToken(token: string | null): string | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(atob(parts[1])) as { sub?: string };
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

function requireUser(db: MockDatabase, token: string | null): StoredUser {
  const email = emailFromToken(token);
  const user = db.users.find((u) => u.email.toLowerCase() === email?.toLowerCase());
  if (!user) {
    throw { status: 401, error: 'Unauthorized', message: 'Invalid or expired demo session.' };
  }
  return user;
}

function toUserDto(u: StoredUser): UserResponseDto {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function toEntryDto(e: StoredEntry): JournalEntryResponseDto {
  return {
    id: e.id,
    title: e.title,
    content: e.content,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

const STOP_WORDS = new Set([
  'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'why', 'how',
  'pattern', 'patterns', 'notice', 'notices', 'noticed', 'about', 'from',
  'with', 'that', 'this', 'these', 'those', 'have', 'has', 'had', 'does',
  'did', 'are', 'was', 'were', 'been', 'being', 'the', 'and', 'for', 'your',
  'you', 'any', 'can', 'could', 'show', 'tell', 'find', 'entries', 'journal',
  'my', 'in', 'on', 'of', 'to', 'or', 'is', 'do', 'me', 'there',
]);

function analyzeEntriesForQuery(entries: StoredEntry[], query: string): string {
  if (entries.length === 0) {
    return 'I could not find relevant patterns in your historical entries to answer this question.';
  }

  const terms = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  const scored = entries
    .map((entry) => {
      const text = `${entry.title} ${entry.content}`.toLowerCase();
      let score = 0;
      const matchedTerms: string[] = [];
      for (const term of terms) {
        const stem = term.slice(0, Math.max(3, term.length - 1));
        if (text.includes(term) || text.includes(stem)) {
          score += 1;
          matchedTerms.push(term);
        }
      }
      return { entry, score, matchedTerms };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  if (scored.length === 0) {
    return 'I could not find relevant patterns in your historical entries to answer this question.';
  }

  const bullets = scored.map(({ entry }) => {
    const dateLabel = new Date(entry.createdAt).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
    const firstSentence =
      entry.content.split(/(?<=[.!?])\s+/)[0] ?? entry.content.slice(0, 160);
    return `• "${entry.title}" (${dateLabel}): ${firstSentence}`;
  });

  const uniqueMatched = Array.from(new Set(scored.flatMap((s) => s.matchedTerms)));

  return [
    `[Demo RAG Simulation — mirrors local Ollama analytical output]`,
    `Based on ${scored.length} matching journal ${scored.length === 1 ? 'entry' : 'entries'} referencing ${uniqueMatched.join(', ')}:`,
    ...bullets,
    `Objective summary: The retrieved entries explicitly document these occurrences without additional extrapolation.`,
  ].join('\n\n');
}

export const mockApi = {
  async login(body: LoginRequestDto): Promise<LoginResponseDto> {
    await delay();
    const db = loadDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === body.email.trim().toLowerCase() && u.password === body.password
    );
    if (!user) {
      throw { status: 401, error: 'Unauthorized', message: 'Invalid email or password.' };
    }
    return { token: makeMockToken(user.email) };
  },

  async register(body: UserRequestDto): Promise<UserResponseDto> {
    await delay();
    const db = loadDb();
    const exists = db.users.some(
      (u) => u.email.toLowerCase() === body.email.trim().toLowerCase()
    );
    if (exists) {
      throw {
        status: 409,
        error: 'Conflict',
        message: 'An account with this email already exists.',
      };
    }
    const now = new Date().toISOString();
    const newUser: StoredUser = {
      id: db.nextUserId++,
      name: body.name.trim(),
      email: body.email.trim(),
      password: body.password,
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(newUser);
    saveDb(db);
    return toUserDto(newUser);
  },

  async getCurrentUser(token: string | null): Promise<UserResponseDto> {
    await delay(120);
    const db = loadDb();
    return toUserDto(requireUser(db, token));
  },

  async updateProfile(token: string | null, body: UserRequestDto): Promise<UserResponseDto> {
    await delay();
    const db = loadDb();
    const user = requireUser(db, token);
    const emailConflict = db.users.some(
      (u) => u.id !== user.id && u.email.toLowerCase() === body.email.trim().toLowerCase()
    );
    if (emailConflict) {
      throw { status: 409, error: 'Conflict', message: 'Email is already in use.' };
    }
    user.name = body.name.trim();
    user.email = body.email.trim();
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    return toUserDto(user);
  },

  async deleteAccount(token: string | null): Promise<void> {
    await delay();
    const db = loadDb();
    const user = requireUser(db, token);
    db.users = db.users.filter((u) => u.id !== user.id);
    db.entries = db.entries.filter((e) => e.userId !== user.id);
    saveDb(db);
  },

  async getMyJournals(token: string | null): Promise<JournalEntryResponseDto[]> {
    await delay(160);
    const db = loadDb();
    const user = requireUser(db, token);
    return db.entries.filter((e) => e.userId === user.id).map(toEntryDto);
  },

  async getJournalById(token: string | null, id: number): Promise<JournalEntryResponseDto> {
    await delay(100);
    const db = loadDb();
    const user = requireUser(db, token);
    const entry = db.entries.find((e) => e.id === id && e.userId === user.id);
    if (!entry) {
      throw { status: 404, error: 'Not Found', message: 'Journal entry not found' };
    }
    return toEntryDto(entry);
  },

  async createJournal(
    token: string | null,
    body: JournalEntryRequestDto
  ): Promise<JournalEntryResponseDto> {
    await delay();
    const db = loadDb();
    const user = requireUser(db, token);
    const now = new Date().toISOString();
    const entry: StoredEntry = {
      id: db.nextEntryId++,
      userId: user.id,
      title: body.title.trim(),
      content: body.content.trim(),
      createdAt: now,
      updatedAt: now,
    };
    db.entries.unshift(entry);
    saveDb(db);
    return toEntryDto(entry);
  },

  async updateJournal(
    token: string | null,
    id: number,
    body: JournalEntryRequestDto
  ): Promise<JournalEntryResponseDto> {
    await delay();
    const db = loadDb();
    const user = requireUser(db, token);
    const entry = db.entries.find((e) => e.id === id && e.userId === user.id);
    if (!entry) {
      throw { status: 404, error: 'Not Found', message: 'Journal entry not found' };
    }
    entry.title = body.title.trim();
    entry.content = body.content.trim();
    entry.updatedAt = new Date().toISOString();
    saveDb(db);
    return toEntryDto(entry);
  },

  async deleteJournal(token: string | null, id: number): Promise<void> {
    await delay();
    const db = loadDb();
    const user = requireUser(db, token);
    const exists = db.entries.some((e) => e.id === id && e.userId === user.id);
    if (!exists) {
      throw { status: 404, error: 'Not Found', message: 'Journal entry not found' };
    }
    db.entries = db.entries.filter((e) => !(e.id === id && e.userId === user.id));
    saveDb(db);
  },

  async queryAssistant(
    token: string | null,
    body: AssistantRequestDto
  ): Promise<AssistantResponseDto> {
    await delay(420);
    const db = loadDb();
    const user = requireUser(db, token);
    const userEntries = db.entries.filter((e) => e.userId === user.id);
    return {
      answer: analyzeEntriesForQuery(userEntries, body.query),
    };
  },
};
