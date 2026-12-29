CREATE TABLE recovery_email(owner TEXT PRIMARY KEY REFERENCES members(id),email TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE challenges(owner TEXT PRIMARY KEY REFERENCES members(id),kind TEXT NOT NULL,email TEXT NOT NULL,digest TEXT NOT NULL,expires INTEGER NOT NULL);
