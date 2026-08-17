import type { SubscriptionCategory } from "@paytrack/shared-schemas";

export interface PopularService {
  name: string;
  domain: string;
  category: SubscriptionCategory;
}

export const POPULAR_SERVICES: PopularService[] = [
  { name: "Netflix", domain: "netflix.com", category: "entertainment" },
  { name: "Spotify", domain: "spotify.com", category: "entertainment" },
  { name: "YouTube Premium", domain: "youtube.com", category: "entertainment" },
  { name: "Disney+", domain: "disneyplus.com", category: "entertainment" },
  { name: "Max", domain: "max.com", category: "entertainment" },
  { name: "Amazon Prime", domain: "amazon.com", category: "shopping" },
  { name: "Apple Music", domain: "apple.com", category: "entertainment" },
  { name: "iCloud+", domain: "icloud.com", category: "utilities" },
  { name: "Google One", domain: "one.google.com", category: "utilities" },
  { name: "Dropbox", domain: "dropbox.com", category: "utilities" },
  { name: "Adobe Creative Cloud", domain: "adobe.com", category: "software" },
  { name: "Microsoft 365", domain: "microsoft.com", category: "software" },
  { name: "GitHub Copilot", domain: "github.com", category: "software" },
  { name: "Figma", domain: "figma.com", category: "software" },
  { name: "Notion", domain: "notion.so", category: "productivity" },
  { name: "Slack", domain: "slack.com", category: "productivity" },
  { name: "ChatGPT Plus", domain: "openai.com", category: "productivity" },
  { name: "LinkedIn Premium", domain: "linkedin.com", category: "productivity" },
  { name: "Strava", domain: "strava.com", category: "fitness" },
  { name: "Duolingo", domain: "duolingo.com", category: "education" },
];
