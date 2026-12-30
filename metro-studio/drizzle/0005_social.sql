CREATE TABLE IF NOT EXISTS social46(work TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,who TEXT NOT NULL,kind TEXT NOT NULL,reason TEXT,PRIMARY KEY(work,who,kind));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS follows46(who TEXT NOT NULL,creator TEXT NOT NULL,PRIMARY KEY(who,creator));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS info46(work TEXT PRIMARY KEY REFERENCES works(id) ON DELETE CASCADE,city TEXT,tracks INTEGER,stops INTEGER,share TEXT,credit TEXT,featured INTEGER DEFAULT 0);
