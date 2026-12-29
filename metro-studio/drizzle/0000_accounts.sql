CREATE TABLE members (id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, display TEXT NOT NULL, salt TEXT NOT NULL, verifier TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES members(id), expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX sessions_exp ON sessions(expires);
--> statement-breakpoint
CREATE TABLE attempts (bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, until_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX attempts_exp ON attempts(until_at);
--> statement-breakpoint
CREATE TABLE projects (owner TEXT NOT NULL REFERENCES members(id), id TEXT NOT NULL, title TEXT NOT NULL, revision TEXT NOT NULL, updated INTEGER NOT NULL, bytes INTEGER NOT NULL, PRIMARY KEY(owner,id));
