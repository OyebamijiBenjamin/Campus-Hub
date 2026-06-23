const unavailableMessages = [
  "failed to send a request to the edge function",
  "failed to fetch",
  "networkerror",
  "load failed",
];

export const formatFunctionError = (error: unknown, fallback: string) => {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : error
          ? JSON.stringify(error)
          : "";

  if (message && unavailableMessages.some((text) => message.toLowerCase().includes(text))) {
    return "The Supabase Edge Function is unavailable. Deploy the required functions to the configured Supabase project.";
  }

  return message || fallback;
};

export const formatFunctionInvokeError = async (error: unknown, fallback: string) => {
  const context = error && typeof error === "object" && "context" in error
    ? (error as { context?: unknown }).context
    : null;

  if (context instanceof Response) {
    try {
      const body = await context.clone().json() as { error?: unknown; message?: unknown };
      const bodyMessage = typeof body.error === "string"
        ? body.error
        : typeof body.message === "string"
          ? body.message
          : "";
      if (bodyMessage) return bodyMessage;
    } catch {
      try {
        const text = await context.clone().text();
        if (text) return text;
      } catch {
        // Fall through to the generic formatter.
      }
    }
  }

  return formatFunctionError(error, fallback);
};
