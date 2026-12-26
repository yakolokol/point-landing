CREATE TABLE download_attempts (
  client TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  total INTEGER NOT NULL,
  PRIMARY KEY (client, bucket)
);
--> statement-breakpoint
CREATE INDEX download_attempts_expiration ON download_attempts (bucket);
