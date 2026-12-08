-- count: all-time total. week: since the last Mattermost digest, reset when it is sent.
CREATE TABLE IF NOT EXISTS useful (
    slug TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 0,
    week INTEGER NOT NULL DEFAULT 0
);

-- Visitor feedback on alternatives. alt is a catalogue slug or, for a service
-- without a fiche, the name typed. week: since the last digest, like useful.week.
CREATE TABLE IF NOT EXISTS alternative_votes (
    slug TEXT NOT NULL,
    alt TEXT NOT NULL,
    up INTEGER NOT NULL DEFAULT 0,
    down INTEGER NOT NULL DEFAULT 0,
    proposed INTEGER NOT NULL DEFAULT 0,
    week INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (slug, alt)
);
