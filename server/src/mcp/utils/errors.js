/**
 * Structured error types and MCP tool response formatters for Seyal MCP Server.
 */

export class McpToolError extends Error {
  /**
   * @param {string} code - Machine-readable error code
   * @param {string} message - Safe human-readable error description
   * @param {number} statusCode - HTTP equivalent status code
   * @param {Record<string, unknown>} [details] - Non-sensitive structured metadata
   */
  constructor(code, message, statusCode = 400, details = undefined) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class ValidationError extends McpToolError {
  constructor(message, details = undefined) {
    super('VALIDATION_ERROR', message, 400, details);
  }
}

export class AuthenticationError extends McpToolError {
  constructor(message = 'Authentication is required or your session has expired. Please reconnect your Seyal account.') {
    super('AUTHENTICATION_ERROR', message, 401);
  }
}

export class AuthorizationError extends McpToolError {
  constructor(message = 'You do not have permission to access this Seyal resource.') {
    super('AUTHORIZATION_ERROR', message, 403);
  }
}

export class NotFoundError extends McpToolError {
  constructor(message = 'The requested Seyal resource was not found.') {
    super('NOT_FOUND', message, 404);
  }
}

export class BackendApiError extends McpToolError {
  constructor(message = 'Seyal backend service failed to process the request.', statusCode = 502, details = undefined) {
    super('BACKEND_API_ERROR', message, statusCode, details);
  }
}

/**
 * Format a successful MCP tool response with concise human-readable text
 * and structured JSON payload.
 * @param {string} summary
 * @param {Record<string, unknown>} [data]
 */
export function formatToolSuccess(summary, data = undefined) {
  const payload = data !== undefined ? { success: true, message: summary, data } : { success: true, message: summary };
  return {
    content: [
      {
        type: 'text',
        text: data !== undefined ? `${summary}\n\n${JSON.stringify(data, null, 2)}` : summary,
      },
    ],
    structuredContent: payload,
  };
}

/**
 * Format a confirmation-required response for destructive operations.
 * @param {string} actionLabel
 * @param {Record<string, unknown>} targetInfo
 */
export function formatConfirmationRequired(actionLabel, targetInfo) {
  const message = `Confirmation required before ${actionLabel}. Re-run this tool with confirm: true if the user explicitly confirms.`;
  return {
    content: [
      {
        type: 'text',
        text: `${message}\n\n${JSON.stringify({ confirmationRequired: true, target: targetInfo }, null, 2)}`,
      },
    ],
    structuredContent: {
      success: false,
      confirmationRequired: true,
      message,
      target: targetInfo,
    },
  };
}

/**
 * Convert any thrown error inside an MCP tool handler into a safe, non-leaking
 * CallToolResult with isError: true.
 * @param {unknown} error
 */
export function formatToolError(error) {
  if (error instanceof McpToolError) {
    const payload = {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    };
    return {
      isError: true,
      content: [{ type: 'text', text: `[${error.code}] ${error.message}` }],
      structuredContent: payload,
    };
  }

  const safeMessage =
    error instanceof Error && error.message
      ? error.message
      : 'An unexpected error occurred while executing this Seyal tool.';

  return {
    isError: true,
    content: [{ type: 'text', text: `[INTERNAL_ERROR] ${safeMessage}` }],
    structuredContent: {
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: safeMessage,
      },
    },
  };
}

/**
 * Wrap an MCP tool callback with consistent error handling.
 * @template TArgs
 * @param {(args: TArgs, extra: any) => Promise<any>} handler
 */
export function withToolErrorHandling(handler) {
  return async (args, extra) => {
    try {
      return await handler(args, extra);
    } catch (err) {
      return formatToolError(err);
    }
  };
}
