declare global {
  namespace Express {
    interface Request {
      auth: {
        recentPassword?: boolean;
        userId: number;
        supabaseUserId: string;
        email: string | null;
      };
    }
  }
}

export {};
