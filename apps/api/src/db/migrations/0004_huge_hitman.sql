CREATE TABLE "known_services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"domain" text,
	"category" text DEFAULT 'other' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "known_services_name_lower_idx" ON "known_services" USING btree (lower("name"));
--> statement-breakpoint
INSERT INTO "known_services" ("name", "domain", "category") VALUES
	('Netflix', 'netflix.com', 'entertainment'),
	('Spotify', 'spotify.com', 'entertainment'),
	('YouTube Premium', 'youtube.com', 'entertainment'),
	('Disney+', 'disneyplus.com', 'entertainment'),
	('Max', 'max.com', 'entertainment'),
	('Amazon Prime', 'amazon.com', 'shopping'),
	('Apple Music', 'apple.com', 'entertainment'),
	('iCloud+', 'icloud.com', 'utilities'),
	('Google One', 'one.google.com', 'utilities'),
	('Dropbox', 'dropbox.com', 'utilities'),
	('Adobe Creative Cloud', 'adobe.com', 'software'),
	('Microsoft 365', 'microsoft.com', 'software'),
	('GitHub Copilot', 'github.com', 'software'),
	('Figma', 'figma.com', 'software'),
	('Notion', 'notion.so', 'productivity'),
	('Slack', 'slack.com', 'productivity'),
	('ChatGPT Plus', 'openai.com', 'productivity'),
	('LinkedIn Premium', 'linkedin.com', 'productivity'),
	('Strava', 'strava.com', 'fitness'),
	('Duolingo', 'duolingo.com', 'education')
ON CONFLICT DO NOTHING;