CREATE TABLE wechat_links (owner TEXT PRIMARY KEY REFERENCES members(id), subject TEXT NOT NULL UNIQUE);
--> statement-breakpoint
CREATE TABLE wechat_flow (state TEXT PRIMARY KEY, proof TEXT NOT NULL, session TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX wechat_expiry ON wechat_flow(expires);
