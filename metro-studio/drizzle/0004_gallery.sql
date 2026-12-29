CREATE TABLE works(id TEXT PRIMARY KEY,author TEXT NOT NULL REFERENCES members(id),title TEXT NOT NULL,note TEXT NOT NULL,created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX works_recent ON works(created DESC);
--> statement-breakpoint
CREATE TABLE replies(id TEXT PRIMARY KEY,work TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,author TEXT NOT NULL REFERENCES members(id),body TEXT NOT NULL,created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX replies_work ON replies(work,created);
--> statement-breakpoint
CREATE TABLE likes(work TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,author TEXT NOT NULL,PRIMARY KEY(work,author));
