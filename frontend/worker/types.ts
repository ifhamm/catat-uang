export interface WorkerBindings {
  ASSETS: Fetcher;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_ANON_KEY?: string;
  DATABASE_URL?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  CORS_ORIGIN?: string;
  NODE_ENV?: string;
}

export interface WorkerVariables {
  userId: string;
}

export type AppEnv = {
  Bindings: WorkerBindings;
  Variables: WorkerVariables;
};
