BEGIN;
CREATE SCHEMA IF NOT EXISTS styleloop;
REVOKE ALL ON SCHEMA styleloop FROM PUBLIC;
CREATE TABLE IF NOT EXISTS styleloop.closets (
 owner text PRIMARY KEY, version integer NOT NULL DEFAULT 1, data jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS styleloop.gallery (
 owner text NOT NULL, id text NOT NULL, metadata jsonb NOT NULL, image bytea NOT NULL,
 PRIMARY KEY(owner,id)
);
CREATE TABLE IF NOT EXISTS styleloop.usage (
 owner text NOT NULL, day date NOT NULL DEFAULT CURRENT_DATE, units integer NOT NULL DEFAULT 0,
 PRIMARY KEY(owner,day)
);
CREATE TABLE IF NOT EXISTS styleloop.jobs (
 owner text NOT NULL, fingerprint text NOT NULL, request_id text NOT NULL,
 task text, state text NOT NULL, result text, created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner,fingerprint)
);
CREATE TABLE IF NOT EXISTS styleloop.subscriptions (
 owner text PRIMARY KEY, customer text UNIQUE NOT NULL, subscription text, active boolean DEFAULT false, updated bigint DEFAULT 0
);
CREATE TABLE IF NOT EXISTS styleloop.metrics (
 day date NOT NULL DEFAULT CURRENT_DATE, event text NOT NULL, count integer DEFAULT 1, PRIMARY KEY(day,event)
);
CREATE INDEX IF NOT EXISTS jobs_created ON styleloop.jobs(created);
COMMIT;
