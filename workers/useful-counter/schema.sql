-- count: all-time total. week: since the last Mattermost digest, reset when it is sent.
CREATE TABLE IF NOT EXISTS useful (
    slug TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 0,
    week INTEGER NOT NULL DEFAULT 0
);
