// Public values only — this bundle runs in the browser.
export const SUPABASE_URL = "https://agzfmgsgcfngpzbcfsbh.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFnemZtZ3NnY2ZuZ3B6YmNmc2JoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA3MTk2NDgsImV4cCI6MjA3NjI5NTY0OH0.5l6VctZrU5RywuRNfEppbfGg-9vtvx-nNCBN-imdm3s";
export const SITE_URL = "https://www.mbd.studio";

/** The apps' sales page, on the main site (its own dev server when working locally). */
export const SALES_PAGE = `${import.meta.env.DEV ? "http://localhost:5173" : ""}/get-the-goods/brand-palette-remix`;

export const APPS_PRODUCT = {
  slug: "kit",
  name: "Brand Palette & Creative Remix Applications",
  price: "$10",
};

/** Firefly Builder is unannounced: hide the design-system prompt until Michelle flips this. */
export const SHOW_FIREFLY_BUILDER = false;
